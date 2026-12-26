package com.heygoodly.portal.modules.social.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@ApplicationScoped
public class PostizClient {

    public record PostizChannel(String externalId, String platform, String name, String handle, String avatarUrl) {}

    public record PublishResult(
            boolean ok,
            int httpStatus,
            String externalPostId,
            String releaseUrl,
            String errorMessage,
            boolean authExpired
    ) {}

    public record RemotePostStatus(
            String externalPostId,
            String state,
            String releaseUrl,
            String publishDate,
            String error
    ) {}

    public record AnalyticsSeries(
            String label,
            long total,
            List<Map<String, Object>> points
    ) {}

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String mediaInternalBaseUrl;
    private final String minioPublicUrl;
    private final int maxMediaPerPost;

    @Inject
    public PostizClient(
            ObjectMapper objectMapper,
            @ConfigProperty(name = "app.social.postiz-media-internal-base-url", defaultValue = "http://shared-minio:9000") String mediaInternalBaseUrl,
            @ConfigProperty(name = "app.minio.public-url", defaultValue = "/media") String minioPublicUrl,
            @ConfigProperty(name = "app.social.max-media-per-post", defaultValue = "10") int maxMediaPerPost
    ) {
        this.objectMapper = objectMapper;
        this.mediaInternalBaseUrl = normalize(mediaInternalBaseUrl);
        this.minioPublicUrl = normalize(minioPublicUrl);
        this.maxMediaPerPost = Math.max(1, maxMediaPerPost);
        this.httpClient = SharedHttpClient.defaultClient();
    }

    public List<PostizChannel> fetchIntegrations(String baseUrl, String apiKey) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(normalize(baseUrl) + "/integrations"))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", apiKey)
                .GET()
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new IllegalStateException("Postiz integrations HTTP " + resp.statusCode() + ": " + resp.body());
        }
        JsonNode root = objectMapper.readTree(resp.body());
        List<PostizChannel> out = new ArrayList<>();
        if (root.isArray()) {
            for (JsonNode n : root) {
                out.add(new PostizChannel(
                        n.path("id").asText(""),
                        n.path("identifier").asText(n.path("providerIdentifier").asText("facebook")).toLowerCase(),
                        n.path("name").asText("Unnamed Channel"),
                        n.path("profile").asText(""),
                        n.path("picture").asText("")
                ));
            }
        }
        return out;
    }

    /**
     * Backward-compatible overload.
     */
    public PublishResult publishPost(
            String baseUrl,
            String apiKey,
            String integrationId,
            String platform,
            String caption,
            String firstComment,
            List<String> mediaUrls,
            String scheduledIso
    ) {
        return publishPost(baseUrl, apiKey, integrationId, platform, caption, firstComment, 0, null, mediaUrls, scheduledIso, null);
    }

    /**
     * Full Postiz Public API v1 publisher supporting:
     * - Multi-image Carousels & Video URLs (up to 10 media items)
     * - Multi-part Threads (threadParts)
     * - Delayed First Comment (firstCommentDelayMinutes)
     * - Platform-specific Settings (Pinterest board/link, Reddit subreddit/title, Medium publication, YouTube title, etc.)
     */
    public PublishResult publishPost(
            String baseUrl,
            String apiKey,
            String integrationId,
            String platform,
            String caption,
            String firstComment,
            int firstCommentDelayMinutes,
            List<String> threadParts,
            List<String> mediaUrls,
            String scheduledIso,
            Map<String, Object> platformSettings
    ) {
        try {
            List<Map<String, Object>> uploadedMedia = new ArrayList<>();
            if (mediaUrls != null) {
                int maxMedia = Math.min(mediaUrls.size(), maxMediaPerPost);
                for (int i = 0; i < maxMedia; i++) {
                    String url = mediaUrls.get(i);
                    if (url == null || url.isBlank()) continue;
                    Map<String, Object> uploaded = uploadFromUrl(baseUrl, apiKey, url);
                    if (uploaded != null) {
                        uploadedMedia.add(uploaded);
                    }
                }
            }

            Map<String, Object> mainValue = new LinkedHashMap<>();
            mainValue.put("content", caption != null ? caption : "");
            mainValue.put("image", uploadedMedia);

            List<Map<String, Object>> values = new ArrayList<>();
            values.add(mainValue);

            if (threadParts != null) {
                for (String part : threadParts) {
                    if (part != null && !part.isBlank()) {
                        Map<String, Object> partVal = new LinkedHashMap<>();
                        partVal.put("content", part.trim());
                        partVal.put("image", List.of());
                        values.add(partVal);
                    }
                }
            }

            if (firstComment != null && !firstComment.isBlank()) {
                Map<String, Object> commentVal = new LinkedHashMap<>();
                commentVal.put("content", firstComment.trim());
                commentVal.put("image", List.of());
                if (firstCommentDelayMinutes > 0) {
                    commentVal.put("delay", firstCommentDelayMinutes);
                }
                values.add(commentVal);
            }

            String normPlat = platform != null ? platform.toLowerCase() : "facebook";
            Map<String, Object> settings = new LinkedHashMap<>();
            settings.put("__type", normPlat);
            if (platformSettings != null && !platformSettings.isEmpty()) {
                for (Map.Entry<String, Object> entry : platformSettings.entrySet()) {
                    if (entry.getKey() != null && !entry.getKey().isBlank() && entry.getValue() != null) {
                        String valStr = entry.getValue().toString();
                        if (!valStr.isBlank()) {
                            settings.put(entry.getKey(), entry.getValue());
                        }
                    }
                }
            }
            applyDefaultPlatformSettings(normPlat, caption, settings);

            Map<String, Object> postObj = new LinkedHashMap<>();
            postObj.put("integration", Map.of("id", integrationId));
            postObj.put("value", values);
            postObj.put("settings", settings);

            Map<String, Object> payload = new LinkedHashMap<>();
            boolean isScheduled = scheduledIso != null && !scheduledIso.isBlank();
            payload.put("type", isScheduled ? "schedule" : "now");
            payload.put("date", isScheduled ? scheduledIso : Instant.now().toString());
            payload.put("shortLink", false);
            payload.put("tags", List.of());
            payload.put("posts", List.of(postObj));

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/posts"))
                    .timeout(Duration.ofSeconds(30))
                    .header("Authorization", apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());

            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                String extId = "";
                String releaseUrl = null;
                try {
                    JsonNode root = objectMapper.readTree(resp.body());
                    JsonNode first = (root.isArray() && !root.isEmpty()) ? root.get(0) : root;
                    extId = first.path("postId").asText(first.path("id").asText(""));
                    String rUrl = first.path("releaseURL").asText(first.path("releaseUrl").asText(""));
                    if (!rUrl.isBlank()) releaseUrl = rUrl;
                } catch (Exception ignored) {}
                return new PublishResult(true, resp.statusCode(), extId, releaseUrl, null, false);
            }
            boolean expired = resp.statusCode() == 401 || resp.body().toLowerCase().contains("expired");
            return new PublishResult(false, resp.statusCode(), null, null, "HTTP " + resp.statusCode() + ": " + resp.body(), expired);
        } catch (Exception e) {
            return new PublishResult(false, 0, null, null, e.getMessage(), false);
        }
    }

    /**
     * 2-way delete: cancel/remove a scheduled or queued post on Postiz (DELETE /posts/{id}).
     */
    public boolean deletePost(String baseUrl, String apiKey, String externalPostId) {
        if (externalPostId == null || externalPostId.isBlank()) return false;
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/posts/" + URLEncoder.encode(externalPostId, StandardCharsets.UTF_8)))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", apiKey)
                    .DELETE()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return resp.statusCode() >= 200 && resp.statusCode() < 300;
        } catch (Exception ignored) {
            return false;
        }
    }

    /**
     * 2-way status sync: fetch recent posts & their real releaseURL/state from Postiz (GET /posts).
     */
    public Map<String, RemotePostStatus> fetchPostsStatusMap(String baseUrl, String apiKey, Instant start, Instant end) {
        Map<String, RemotePostStatus> out = new LinkedHashMap<>();
        try {
            String qs = "?startDate=" + URLEncoder.encode(start.toString(), StandardCharsets.UTF_8)
                    + "&endDate=" + URLEncoder.encode(end.toString(), StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/posts" + qs))
                    .timeout(Duration.ofSeconds(20))
                    .header("Authorization", apiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return out;
            JsonNode root = objectMapper.readTree(resp.body());
            JsonNode arr = root.isArray() ? root : root.path("posts");
            if (arr.isArray()) {
                for (JsonNode n : arr) {
                    String id = n.path("id").asText("");
                    if (id.isBlank()) continue;
                    out.put(id, new RemotePostStatus(
                            id,
                            n.path("state").asText("QUEUE").toUpperCase(),
                            n.path("releaseURL").asText(n.path("releaseUrl").asText("")),
                            n.path("publishDate").asText(""),
                            n.path("error").asText("")
                    ));
                }
            }
        } catch (Exception ignored) {}
        return out;
    }

    /**
     * Auto-find next available optimal publishing slot on Postiz (GET /find-slot/{integrationId}).
     */
    public Instant findNextSlot(String baseUrl, String apiKey, String integrationId) {
        if (integrationId == null || integrationId.isBlank()) return null;
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/find-slot/" + URLEncoder.encode(integrationId, StandardCharsets.UTF_8)))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", apiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String dateStr = root.isTextual() ? root.asText() : root.path("date").asText("");
                if (!dateStr.isBlank()) {
                    return Instant.parse(dateStr);
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    /**
     * Fetch channel-level social analytics from Postiz (GET /analytics/{integrationId}?date={days}).
     */
    public List<AnalyticsSeries> fetchChannelAnalytics(String baseUrl, String apiKey, String integrationId, int days) {
        List<AnalyticsSeries> out = new ArrayList<>();
        if (integrationId == null || integrationId.isBlank()) return out;
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/analytics/" + URLEncoder.encode(integrationId, StandardCharsets.UTF_8) + "?date=" + Math.max(7, Math.min(days, 90))))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", apiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return out;
            JsonNode root = objectMapper.readTree(resp.body());
            if (root.isArray()) {
                for (JsonNode series : root) {
                    String label = series.path("label").asText("Metric");
                    long total = 0L;
                    List<Map<String, Object>> pts = new ArrayList<>();
                    JsonNode data = series.path("data");
                    if (data.isArray()) {
                        for (JsonNode pt : data) {
                            long val = pt.path("total").asLong(0L);
                            total += val;
                            pts.add(Map.of(
                                    "date", pt.path("date").asText(""),
                                    "total", val
                            ));
                        }
                    }
                    out.add(new AnalyticsSeries(label, total, pts));
                }
            }
        } catch (Exception ignored) {}
        return out;
    }

    /**
     * Fetch post-level analytics from Postiz (GET /analytics/post/{postId}?date={days}).
     */
    public Map<String, Long> fetchPostAnalyticsSummary(String baseUrl, String apiKey, String externalPostId, int days) {
        Map<String, Long> summary = new LinkedHashMap<>();
        if (externalPostId == null || externalPostId.isBlank()) return summary;
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/analytics/post/" + URLEncoder.encode(externalPostId, StandardCharsets.UTF_8) + "?date=" + Math.max(7, Math.min(days, 90))))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", apiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return summary;
            JsonNode root = objectMapper.readTree(resp.body());
            if (root.isArray()) {
                for (JsonNode series : root) {
                    String label = series.path("label").asText("").toLowerCase();
                    long total = 0L;
                    JsonNode data = series.path("data");
                    if (data.isArray()) {
                        for (JsonNode pt : data) {
                            total += pt.path("total").asLong(0L);
                        }
                    }
                    if (!label.isBlank()) summary.put(label, total);
                }
            }
        } catch (Exception ignored) {}
        return summary;
    }

    /**
     * Trigger platform integration lookup (e.g. Pinterest boards, Reddit subreddits, Medium publications)
     * via POST /integration-trigger/{integrationId}.
     */
    public List<Map<String, Object>> fetchPlatformOptions(String baseUrl, String apiKey, String integrationId, String methodName, Map<String, Object> extraData) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (integrationId == null || integrationId.isBlank() || methodName == null || methodName.isBlank()) return out;
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("methodName", methodName);
            body.put("data", extraData != null ? extraData : Map.of());
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/integration-trigger/" + URLEncoder.encode(integrationId, StandardCharsets.UTF_8)))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return out;
            JsonNode root = objectMapper.readTree(resp.body());
            JsonNode arr = root.isArray() ? root : root.path("output");
            if (arr.isArray()) {
                for (JsonNode item : arr) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> m = objectMapper.convertValue(item, Map.class);
                    out.add(m);
                }
            }
        } catch (Exception ignored) {}
        return out;
    }

    private Map<String, Object> uploadFromUrl(String baseUrl, String apiKey, String url) {
        // 1. Prefer direct multipart POST /upload (works for local MinIO, private URLs, and public HTTPS alike)
        Map<String, Object> multipartRes = uploadViaMultipart(baseUrl, apiKey, url);
        if (multipartRes != null) return multipartRes;

        // 2. Fallback to POST /upload-from-url for public HTTPS URLs
        try {
            String resolvedUrl = resolveDockerReachableUrl(url);
            if (!resolvedUrl.startsWith("https://")) return null;
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/upload-from-url"))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(Map.of("url", resolvedUrl))))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(resp.body());
                String id = node.path("id").asText(null);
                String path = node.path("path").asText(resolvedUrl);
                if (id != null && !id.isBlank()) {
                    return Map.of("id", id, "path", path);
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private Map<String, Object> uploadViaMultipart(String baseUrl, String apiKey, String rawUrl) {
        try {
            if (rawUrl == null || rawUrl.isBlank()) return null;
            String fetchUrl = rawUrl.trim();
            if (fetchUrl.startsWith("/media/") && !mediaInternalBaseUrl.isBlank()) {
                fetchUrl = mediaInternalBaseUrl + "/" + fetchUrl.substring("/media/".length());
            }
            if (!fetchUrl.startsWith("http://") && !fetchUrl.startsWith("https://")) return null;

            HttpRequest dlReq = HttpRequest.newBuilder()
                    .uri(URI.create(fetchUrl))
                    .timeout(Duration.ofSeconds(20))
                    .GET()
                    .build();
            HttpResponse<byte[]> dlResp = httpClient.send(dlReq, HttpResponse.BodyHandlers.ofByteArray());
            if (dlResp.statusCode() < 200 || dlResp.statusCode() >= 300 || dlResp.body() == null || dlResp.body().length == 0) {
                return null;
            }

            String contentType = dlResp.headers().firstValue("content-type").orElse("image/jpeg");
            if (contentType.contains(";")) contentType = contentType.substring(0, contentType.indexOf(';')).trim();
            String ext = contentType.contains("png") ? ".png"
                    : contentType.contains("webp") ? ".webp"
                    : contentType.contains("mp4") ? ".mp4"
                    : ".jpg";
            String filename = "social-" + UUID.randomUUID().toString().substring(0, 8) + ext;

            String boundary = "----PostizBoundary" + UUID.randomUUID().toString().replace("-", "");
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            baos.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\n").getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Type: " + contentType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            baos.write(dlResp.body());
            baos.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

            HttpRequest upReq = HttpRequest.newBuilder()
                    .uri(URI.create(normalize(baseUrl) + "/upload"))
                    .timeout(Duration.ofSeconds(30))
                    .header("Authorization", apiKey)
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(baos.toByteArray()))
                    .build();
            HttpResponse<String> upResp = httpClient.send(upReq, HttpResponse.BodyHandlers.ofString());
            if (upResp.statusCode() >= 200 && upResp.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(upResp.body());
                String id = node.path("id").asText(null);
                String path = node.path("path").asText("");
                if (id != null && !id.isBlank()) {
                    return Map.of("id", id, "path", path);
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String resolveDockerReachableUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) return "";
        String u = rawUrl.trim();
        if (mediaInternalBaseUrl.isBlank()) return u;
        if (!minioPublicUrl.isBlank() && u.startsWith(minioPublicUrl + "/")) {
            return mediaInternalBaseUrl + u.substring(minioPublicUrl.length());
        }
        if (u.startsWith("/media/")) {
            return mediaInternalBaseUrl + "/" + u.substring("/media/".length());
        }
        return u;
    }

    private void applyDefaultPlatformSettings(String platform, String caption, Map<String, Object> settings) {
        String derivedTitle = extractFirstLineTitle(caption, 95);
        if (platform.contains("facebook") || platform.contains("instagram")) {
            settings.putIfAbsent("post_type", "post");
        } else if (platform.contains("tiktok")) {
            settings.putIfAbsent("privacy_level", "PUBLIC_TO_EVERYONE");
            settings.putIfAbsent("duet", false);
            settings.putIfAbsent("stitch", false);
            settings.putIfAbsent("comment", true);
            settings.putIfAbsent("autoAddMusic", "no");
            settings.putIfAbsent("brand_content_toggle", false);
            settings.putIfAbsent("brand_organic_toggle", false);
            settings.putIfAbsent("content_posting_method", "DIRECT_POST");
        } else if (platform.contains("youtube")) {
            settings.putIfAbsent("title", derivedTitle);
            settings.putIfAbsent("type", "public");
            settings.putIfAbsent("selfDeclaredMadeForKids", "no");
        } else if (platform.contains("pinterest")) {
            settings.putIfAbsent("title", derivedTitle);
        } else if (platform.contains("reddit")) {
            Object rawSub = settings.get("subreddit");
            if (rawSub instanceof String subStr && !subStr.isBlank()) {
                String cleanSub = subStr.trim().replaceFirst("^r/", "");
                String titleVal = settings.get("title") instanceof String ts && !ts.isBlank() ? ts : derivedTitle;
                String linkVal = settings.get("link") instanceof String ls ? ls.trim() : "";
                Map<String, Object> subObj = new LinkedHashMap<>();
                subObj.put("subreddit", cleanSub);
                subObj.put("title", titleVal);
                subObj.put("type", linkVal.startsWith("http") ? "link" : "self");
                if (linkVal.startsWith("http")) {
                    subObj.put("url", linkVal);
                }
                settings.put("subreddit", List.of(Map.of("value", subObj)));
            }
        } else if (platform.contains("linkedin")) {
            settings.putIfAbsent("post_as_images_carousel", false);
        } else if (platform.equals("x") || platform.contains("twitter")) {
            settings.putIfAbsent("who_can_reply_post", "everyone");
        } else if (platform.contains("medium") || platform.contains("devto") || platform.contains("hashnode") || platform.contains("wordpress")) {
            settings.putIfAbsent("title", extractFirstLineTitle(caption, 120));
        }
        // Clean internal helper keys not expected by non-link platforms
        if (!platform.contains("pinterest") && !platform.contains("reddit")) {
            settings.remove("_internal_title");
        }
    }

    private String extractFirstLineTitle(String caption, int maxLen) {
        if (caption == null || caption.isBlank()) return "Featured Deal & Review";
        String firstLine = caption.replace("\r\n", "\n").split("\n")[0].trim();
        if (firstLine.isBlank()) firstLine = caption.trim();
        return firstLine.length() > maxLen ? firstLine.substring(0, maxLen - 3).trim() + "..." : firstLine;
    }

    private String normalize(String baseUrl) {
        String s = baseUrl.trim();
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        return s;
    }
}
