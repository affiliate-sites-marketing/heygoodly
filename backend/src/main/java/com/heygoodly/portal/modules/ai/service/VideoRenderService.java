package com.heygoodly.portal.modules.ai.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.enums.VideoRenderStatus;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * Asynchronous 0-token MP4 video renderer (FFmpeg + Edge TTS).
 * - Production/VPS: delegates rendering to shared-research (/v1/video/render) so all 4 sites share 1 lightweight worker.
 * - Local dev fallback: runs local ffmpeg + edge-tts directly via ProcessBuilder if shared-research does not expose /v1/video/render yet.
 * - Uploads final H.264/AAC .mp4 directly to site MinIO storage.
 * 100% GraalVM-Native-Safe (no java.awt dependencies).
 */
@ApplicationScoped
public class VideoRenderService {

    @RegisterForReflection
    public record VideoSceneInput(
            String badge,
            String headline,
            String subtext,
            String narration,
            Double durationSec,
            String imageUrl,
            String urlBar,
            String uiMockup,
            String clickLabel,
            Double cursorX,
            Double cursorY
    ) {}

    @RegisterForReflection
    public record VideoRenderRequest(
            String videoType,
            String title,
            String brandName,
            String aspectRatio,
            String accentColor,
            String ctaText,
            String voice,
            String musicPreset,
            List<VideoSceneInput> scenes
    ) {}

    @RegisterForReflection
    public record VideoRenderJobDto(
            String jobId,
            String status, // QUEUED | RENDERING | UPLOADING | COMPLETED | FAILED
            int progress,
            String stage,
            String videoUrl,
            Double durationSec,
            Long fileSizeBytes,
            Integer sceneCount,
            String error,
            String createdAt
    ) {}

    private static final class JobState {
        final String jobId;
        final Instant createdAt = Instant.now();
        volatile String status = "QUEUED";
        volatile int progress = 5;
        volatile String stage = "Đang xếp hàng render MP4...";
        volatile String videoUrl;
        volatile Double durationSec;
        volatile Long fileSizeBytes;
        volatile Integer sceneCount;
        volatile String error;

        JobState(String jobId, int sceneCount) {
            this.jobId = jobId;
            this.sceneCount = sceneCount;
        }

        VideoRenderJobDto toDto() {
            return new VideoRenderJobDto(
                    jobId, status, progress, stage, videoUrl,
                    durationSec, fileSizeBytes, sceneCount, error, createdAt.toString()
            );
        }
    }

    private final ConcurrentHashMap<String, JobState> jobs = new ConcurrentHashMap<>();
    private final java.util.concurrent.Semaphore renderPermits = new java.util.concurrent.Semaphore(1);
    private final HttpClient httpClient = SharedHttpClient.defaultClient();

    private final MinioStorageService minioStorageService;
    private final ObjectMapper objectMapper;

    @ConfigProperty(name = "app.research.url", defaultValue = "http://127.0.0.1:8090")
    Optional<String> sharedResearchUrl;

    @Inject
    public VideoRenderService(MinioStorageService minioStorageService, ObjectMapper objectMapper) {
        this.minioStorageService = minioStorageService;
        this.objectMapper = objectMapper;
    }

    public VideoRenderJobDto startRenderJob(VideoRenderRequest req) {
        if (req == null || req.scenes() == null || req.scenes().isEmpty()) {
            throw AppException.badRequest("Video render requires at least 1 scene.");
        }
        if (req.scenes().size() > 40) {
            throw AppException.badRequest("Maximum 40 scenes per video render job.");
        }

        pruneExpiredJobs();
        String jobId = "vid-" + UUID.randomUUID().toString().substring(0, 10);
        JobState state = new JobState(jobId, req.scenes().size());
        jobs.put(jobId, state);

        Thread.startVirtualThread(() -> executeJob(state, req));
        return state.toDto();
    }

    public VideoRenderJobDto getJob(String jobId) {
        if (jobId == null || jobId.isBlank()) {
            throw AppException.badRequest("Missing jobId");
        }
        JobState state = jobs.get(jobId.trim());
        if (state == null) {
            throw AppException.notFound("Video render job not found or expired: " + jobId);
        }
        return state.toDto();
    }

    private void executeJob(JobState state, VideoRenderRequest req) {
        RenderedVideo rendered = null;
        boolean acquired = false;
        try {
            state.status = VideoRenderStatus.QUEUED.name();
            state.progress = 8;
            state.stage = "Đang chờ luồng dựng video trống...";
            renderPermits.acquire();
            acquired = true;

            state.status = VideoRenderStatus.RENDERING.name();
            state.progress = 18;
            state.stage = "Đang tạo giọng đọc AI (Edge TTS) & dựng hình FFmpeg (" + req.scenes().size() + " phân đoạn)...";

            rendered = tryRemoteSharedResearchRender(state, req);
            if (rendered == null) {
                rendered = renderLocallyWithFfmpeg(state, req);
            }

            state.status = VideoRenderStatus.UPLOADING.name();
            state.progress = 92;
            state.stage = "Đang lưu file MP4 lên MinIO...";

            String objectKey = "ai-generated/video-" + state.jobId + ".mp4";
            long sizeBytes = Files.size(rendered.file());
            String publicUrl = minioStorageService.uploadFile(objectKey, rendered.file(), "video/mp4");

            state.videoUrl = publicUrl;
            state.durationSec = rendered.durationSec();
            state.fileSizeBytes = sizeBytes;
            state.progress = 100;
            state.status = VideoRenderStatus.COMPLETED.name();
            state.stage = "Hoàn tất xuất MP4 1080p!";
        } catch (Exception ex) {
            state.status = VideoRenderStatus.FAILED.name();
            state.error = ex.getMessage() != null ? ex.getMessage() : "Video render failed";
            state.stage = "Xuất video thất bại";
        } finally {
            if (rendered != null && rendered.file() != null) {
                try { Files.deleteIfExists(rendered.file()); } catch (Exception ignored) {}
            }
            if (acquired) {
                renderPermits.release();
            }
        }
    }

    private record RenderedVideo(Path file, double durationSec) {}

    private RenderedVideo tryRemoteSharedResearchRender(JobState state, VideoRenderRequest req) {
        String base = sharedResearchUrl.orElse("").trim();
        if (base.isEmpty()) return null;
        String endpoint = base.endsWith("/") ? base + "v1/video/render" : base + "/v1/video/render";
        Path tmpMp4 = null;
        try {
            tmpMp4 = Files.createTempFile("portal_remote_" + state.jobId + "_", ".mp4");
            String json = objectMapper.writeValueAsString(req);
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .version(HttpClient.Version.HTTP_1_1)
                    .timeout(Duration.ofSeconds(300))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<Path> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofFile(tmpMp4));
            if (resp.statusCode() == 200 && Files.exists(tmpMp4) && Files.size(tmpMp4) > 4096) {
                double dur = resp.headers().firstValue("X-Video-Duration-Sec")
                        .map(s -> {
                            try { return Double.parseDouble(s); } catch (Exception e) { return 0.0; }
                        }).orElse(0.0);
                return new RenderedVideo(tmpMp4, dur);
            }
            Files.deleteIfExists(tmpMp4);
        } catch (Exception ignored) {
            if (tmpMp4 != null) {
                try { Files.deleteIfExists(tmpMp4); } catch (Exception ignored2) {}
            }
            // Fall back to local ffmpeg + edge-tts below
        }
        return null;
    }

    private RenderedVideo renderLocallyWithFfmpeg(JobState state, VideoRenderRequest req) throws Exception {
        String ffmpegBin = findExecutable("ffmpeg", "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg");
        if (ffmpegBin == null) {
            throw new IllegalStateException("FFmpeg chưa được cài đặt trên máy chủ và shared-research /v1/video/render chưa sẵn sàng.");
        }
        String ffprobeBin = findExecutable("ffprobe", "/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe", "/usr/bin/ffprobe");
        String edgeTtsBin = findExecutable("edge-tts", "/opt/homebrew/bin/edge-tts", "/usr/local/bin/edge-tts", "/usr/bin/edge-tts");

        String ratio = req.aspectRatio() != null ? req.aspectRatio().trim() : "16:9";
        int w = "9:16".equals(ratio) ? 720 : ("1:1".equals(ratio) ? 1080 : 1280);
        int h = "9:16".equals(ratio) ? 1280 : ("1:1".equals(ratio) ? 1080 : 720);
        String voice = req.voice() != null && !req.voice().isBlank() ? req.voice().trim() : "vi-VN-HoaiMyNeural";
        String musicPreset = req.musicPreset() != null ? req.musicPreset().trim().toUpperCase() : "LOFI";
        String accentHex = (req.accentColor() != null && req.accentColor().matches("^#[0-9a-fA-F]{6}$"))
                ? req.accentColor().substring(1) : "2563EB";
        String fontPath = findFontFile();

        Path workDir = Files.createTempDirectory("portal_vid_" + state.jobId + "_");
        try {
            List<Path> segments = new ArrayList<>();
            int totalScenes = req.scenes().size();
            double totalDuration = 0.0;

            for (int i = 0; i < totalScenes; i++) {
                VideoSceneInput sc = req.scenes().get(i);
                int pct = 20 + (int) Math.round(((i + 0.5) / totalScenes) * 60.0);
                state.progress = Math.min(82, pct);
                state.stage = "Đang dựng phân đoạn " + (i + 1) + "/" + totalScenes + " (Giọng đọc + FFmpeg)...";

                // 1. Free 0-token TTS voiceover (Tier 1: Edge TTS -> Tier 2: Google TTS chunked HTTP fallback)
                Path ttsMp3 = workDir.resolve("tts_" + i + ".mp3");
                boolean hasTts = false;
                String spoken = firstNonBlank(sc.narration(), joinText(sc.headline(), sc.subtext()));
                if (!"OFF".equalsIgnoreCase(voice) && !spoken.isBlank()) {
                    if (edgeTtsBin != null) {
                        hasTts = runCommandOk(List.of(edgeTtsBin, "--voice", voice, "--text", spoken, "--write-media", ttsMp3.toString()), 25);
                        if (hasTts && (!Files.exists(ttsMp3) || Files.size(ttsMp3) < 200)) {
                            hasTts = false;
                        }
                    }
                    if (!hasTts) {
                        hasTts = synthGoogleTtsFallback(spoken, voice, ttsMp3);
                    }
                }

                double dur = sc.durationSec() != null ? Math.max(2.2, Math.min(45.0, sc.durationSec())) : 3.5;
                if (hasTts && ffprobeBin != null) {
                    dur = Math.max(dur, probeDuration(ffprobeBin, ttsMp3) + 0.45);
                }
                totalDuration += dur;

                // 2. Optional scene image download (SSRF safe)
                Path imgPath = downloadSafeImage(sc.imageUrl(), workDir.resolve("img_" + i + ".jpg"));

                // 3. Write UTF-8 text files (avoids FFmpeg drawtext escaping issues with Vietnamese accents!)
                Path badgeFile = workDir.resolve("badge_" + i + ".txt");
                Path titleFile = workDir.resolve("title_" + i + ".txt");
                Path subFile = workDir.resolve("sub_" + i + ".txt");
                Files.writeString(badgeFile, (firstNonBlank(sc.badge(), "PHẦN " + (i + 1))).toUpperCase(), StandardCharsets.UTF_8);
                Files.writeString(titleFile, wrapText(firstNonBlank(sc.headline(), req.title()), w < 900 ? 24 : 34, 3), StandardCharsets.UTF_8);
                Files.writeString(subFile, wrapText(firstNonBlank(sc.subtext(), sc.narration()), w < 900 ? 34 : 52, 3), StandardCharsets.UTF_8);

                String fontArg = fontPath != null ? ":fontfile='" + fontPath + "'" : "";
                int titleSize = w >= 1000 ? 44 : 34;
                int subSize = w >= 1000 ? 25 : 21;
                int badgeY = (int) (h * 0.24);
                int titleY = (int) (h * 0.34);
                int subY = (int) (h * 0.60);
                int padX = (int) (w * 0.08);

                StringBuilder vf = new StringBuilder();
                if (imgPath != null) {
                    vf.append("scale=").append(w).append(":").append(h)
                            .append(":force_original_aspect_ratio=increase,crop=").append(w).append(":").append(h)
                            .append(",drawbox=x=0:y=0:w=iw:h=ih:color=0x090D1A@0.58:t=fill");
                } else {
                    vf.append("drawbox=x=").append(padX - 18).append(":y=").append(badgeY - 22)
                            .append(":w=").append(w - (padX - 18) * 2).append(":h=").append((int) (h * 0.56))
                            .append(":color=0x1E293B@0.72:t=fill");
                }
                vf.append(",drawbox=x=0:y=0:w=").append((int) (w * ((i + 1.0) / totalScenes)))
                        .append(":h=7:color=0x").append(accentHex).append(":t=fill");
                vf.append(",drawtext=textfile='").append(badgeFile).append("'").append(fontArg)
                        .append(":fontcolor=0x").append(accentHex).append(":fontsize=24:x=").append(padX).append(":y=").append(badgeY);
                vf.append(",drawtext=textfile='").append(titleFile).append("'").append(fontArg)
                        .append(":fontcolor=white:fontsize=").append(titleSize).append(":line_spacing=10:x=").append(padX).append(":y=").append(titleY);
                vf.append(",drawtext=textfile='").append(subFile).append("'").append(fontArg)
                        .append(":fontcolor=0xCBD5E1:fontsize=").append(subSize).append(":line_spacing=8:x=").append(padX).append(":y=").append(subY);
                vf.append(",format=yuv420p");

                Path segMp4 = workDir.resolve("seg_" + i + ".mp4");
                List<String> cmd = new ArrayList<>();
                cmd.add(ffmpegBin);
                cmd.add("-y");
                cmd.add("-hide_banner");
                cmd.add("-loglevel");
                cmd.add("error");
                if (imgPath != null) {
                    cmd.addAll(List.of("-loop", "1", "-i", imgPath.toString()));
                } else {
                    cmd.addAll(List.of("-f", "lavfi", "-i", "color=c=0x0B1120:s=" + w + "x" + h + ":r=25"));
                }
                if (hasTts) {
                    cmd.addAll(List.of("-i", ttsMp3.toString()));
                } else {
                    cmd.addAll(List.of("-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"));
                }
                cmd.addAll(List.of(
                        "-vf", vf.toString(),
                        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-r", "25",
                        "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
                        "-t", String.format(java.util.Locale.US, "%.2f", dur),
                        segMp4.toString()
                ));
                runCommandOrThrow(cmd, 120);
                segments.add(segMp4);
            }

            state.progress = 85;
            state.stage = "Đang ghép " + totalScenes + " phân đoạn & trộn nhạc nền FFmpeg...";

            Path concatTxt = workDir.resolve("concat.txt");
            StringBuilder concatContent = new StringBuilder();
            for (Path p : segments) {
                concatContent.append("file '").append(p.toAbsolutePath()).append("'\n");
            }
            Files.writeString(concatTxt, concatContent.toString(), StandardCharsets.UTF_8);

            Path mergedMp4 = workDir.resolve("merged.mp4");
            runCommandOrThrow(List.of(
                    ffmpegBin, "-y", "-hide_banner", "-loglevel", "error",
                    "-f", "concat", "-safe", "0", "-i", concatTxt.toString(),
                    "-c", "copy", mergedMp4.toString()
            ), 180);

            Path finalMp4 = workDir.resolve("final.mp4");
            if (!"OFF".equals(musicPreset)) {
                String expr = "LOFI".equals(musicPreset)
                        ? "0.04*sin(2*PI*220*t)+0.03*sin(2*PI*330*t)+0.02*sin(2*PI*440*t)"
                        : "0.04*sin(2*PI*261.6*t)+0.03*sin(2*PI*329.6*t)+0.02*sin(2*PI*392*t)";
                runCommandOrThrow(List.of(
                        ffmpegBin, "-y", "-hide_banner", "-loglevel", "error",
                        "-i", mergedMp4.toString(),
                        "-f", "lavfi", "-t", String.format(java.util.Locale.US, "%.2f", totalDuration),
                        "-i", "aevalsrc=" + expr + ":s=44100",
                        "-filter_complex", "[0:a]volume=1.0[v];[1:a]volume=0.14[m];[v][m]amix=inputs=2:duration=first:dropout_transition=2[aout]",
                        "-map", "0:v", "-map", "[aout]",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "128k",
                        "-movflags", "+faststart",
                        finalMp4.toString()
                ), 180);
            } else {
                runCommandOrThrow(List.of(
                        ffmpegBin, "-y", "-hide_banner", "-loglevel", "error",
                        "-i", mergedMp4.toString(), "-c", "copy", "-movflags", "+faststart",
                        finalMp4.toString()
                ), 120);
            }

            double finalDur = ffprobeBin != null ? probeDuration(ffprobeBin, finalMp4) : totalDuration;
            Path outMp4 = Files.createTempFile("portal_out_" + state.jobId + "_", ".mp4");
            Files.move(finalMp4, outMp4, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            return new RenderedVideo(outMp4, finalDur);
        } finally {
            deleteDirectoryQuietly(workDir);
        }
    }

    private boolean synthGoogleTtsFallback(String text, String voice, Path outMp3) {
        try {
            String lang = (voice != null && voice.toLowerCase().startsWith("en-")) ? "en" : "vi";
            String clean = text.trim().replaceAll("\\s+", " ");
            List<String> chunks = new ArrayList<>();
            StringBuilder cur = new StringBuilder();
            for (String w : clean.split(" ")) {
                if (cur.length() + w.length() + 1 > 175 && !cur.isEmpty()) {
                    chunks.add(cur.toString());
                    cur = new StringBuilder(w);
                } else {
                    if (!cur.isEmpty()) cur.append(' ');
                    cur.append(w);
                }
            }
            if (!cur.isEmpty()) chunks.add(cur.toString());

            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            for (String ch : chunks) {
                String q = java.net.URLEncoder.encode(ch, StandardCharsets.UTF_8);
                String url = "https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=" + lang + "&client=tw-ob&q=" + q;
                HttpRequest r = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(15))
                        .header("User-Agent", "Mozilla/5.0")
                        .GET()
                        .build();
                HttpResponse<byte[]> resp = httpClient.send(r, HttpResponse.BodyHandlers.ofByteArray());
                if (resp.statusCode() == 200 && resp.body() != null && resp.body().length > 200) {
                    baos.write(resp.body());
                }
            }
            byte[] bytes = baos.toByteArray();
            if (bytes.length > 200) {
                Files.write(outMp3, bytes);
                return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    private Path downloadSafeImage(String url, Path target) {
        if (url == null || url.isBlank()) return null;
        String u = url.trim();
        if (!u.startsWith("http://") && !u.startsWith("https://")) return null;
        String low = u.toLowerCase();
        if (low.contains("localhost") || low.contains("127.0.0.1") || low.contains("169.254.")
                || low.contains("://10.") || low.contains("://192.168.") || low.contains(".internal")) {
            return null;
        }
        try {
            HttpRequest r = HttpRequest.newBuilder().uri(URI.create(u)).timeout(Duration.ofSeconds(10)).GET().build();
            HttpResponse<byte[]> resp = httpClient.send(r, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() == 200 && resp.body() != null && resp.body().length > 512 && resp.body().length < 10_000_000) {
                Files.write(target, resp.body());
                return target;
            }
        } catch (Exception ignored) {}
        return null;
    }

    private double probeDuration(String ffprobeBin, Path media) {
        try {
            Process p = new ProcessBuilder(
                    ffprobeBin, "-v", "error", "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1", media.toString()
            ).start();
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            p.waitFor(10, TimeUnit.SECONDS);
            return Math.max(1.0, Double.parseDouble(out));
        } catch (Exception e) {
            return 3.5;
        }
    }

    private boolean runCommandOk(List<String> cmd, int timeoutSec) {
        try {
            Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
            p.getInputStream().readAllBytes();
            boolean finished = p.waitFor(timeoutSec, TimeUnit.SECONDS);
            if (!finished) {
                p.destroyForcibly();
                return false;
            }
            return p.exitValue() == 0;
        } catch (Exception e) {
            return false;
        }
    }

    private void runCommandOrThrow(List<String> cmd, int timeoutSec) throws Exception {
        Process p = new ProcessBuilder(cmd).redirectErrorStream(true).start();
        String output = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        boolean finished = p.waitFor(timeoutSec, TimeUnit.SECONDS);
        if (!finished) {
            p.destroyForcibly();
            throw new IllegalStateException("FFmpeg timeout after " + timeoutSec + "s");
        }
        if (p.exitValue() != 0) {
            throw new IllegalStateException("FFmpeg error: " + (output.length() > 300 ? output.substring(0, 300) : output));
        }
    }

    private String findExecutable(String... candidates) {
        for (String c : candidates) {
            if (c.startsWith("/")) {
                if (Files.isExecutable(Path.of(c))) return c;
            } else {
                try {
                    Process p = new ProcessBuilder("which", c).start();
                    String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
                    if (p.waitFor(3, TimeUnit.SECONDS) && p.exitValue() == 0 && !out.isBlank()) {
                        return out;
                    }
                } catch (Exception ignored) {}
            }
        }
        return null;
    }

    private String findFontFile() {
        List<String> fonts = List.of(
                "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
                "/System/Library/Fonts/SFNS.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
        );
        for (String f : fonts) {
            if (Files.exists(Path.of(f))) return f;
        }
        return null;
    }

    private String wrapText(String input, int maxChars, int maxLines) {
        if (input == null || input.isBlank()) return "";
        String[] words = input.trim().replaceAll("\\s+", " ").split(" ");
        List<String> lines = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        for (String w : words) {
            if (cur.length() + w.length() + 1 > maxChars && !cur.isEmpty()) {
                lines.add(cur.toString());
                cur = new StringBuilder(w);
                if (lines.size() >= maxLines) break;
            } else {
                if (!cur.isEmpty()) cur.append(' ');
                cur.append(w);
            }
        }
        if (!cur.isEmpty() && lines.size() < maxLines) lines.add(cur.toString());
        return String.join("\n", lines);
    }

    private String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a.trim();
        return b != null ? b.trim() : "";
    }

    private String joinText(String a, String b) {
        String s1 = a != null ? a.trim() : "";
        String s2 = b != null ? b.trim() : "";
        if (s1.isEmpty()) return s2;
        if (s2.isEmpty()) return s1;
        return s1 + ". " + s2;
    }

    private void pruneExpiredJobs() {
        Instant cutoff = Instant.now().minusSeconds(7200);
        jobs.entrySet().removeIf(e -> e.getValue().createdAt.isBefore(cutoff));
    }

    private void deleteDirectoryQuietly(Path dir) {
        try (var stream = Files.walk(dir)) {
            stream.sorted((a, b) -> b.compareTo(a)).forEach(p -> {
                try { Files.deleteIfExists(p); } catch (Exception ignored) {}
            });
        } catch (Exception ignored) {}
    }
}
