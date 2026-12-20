package com.heygoodly.portal.modules.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import com.heygoodly.portal.modules.media.entity.MediaItemEntity;
import com.heygoodly.portal.modules.media.repository.MediaItemRepository;
import com.heygoodly.portal.modules.social.service.SocialImageNormalizer;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.text.Normalizer;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Generates high-clarity editorial & social images via Core Hub (/v1/images/generations),
 * meters credits through Core Hub, compresses to crisp 90% JPEG (~200-300KB),
 * and persists exclusively into MinIO folder "ai-generated/" + Media Library (internal Admin tag only).
 */
@ApplicationScoped
public class AiImageService {

    private static final Logger LOG = Logger.getLogger(AiImageService.class);

    @RegisterForReflection
    public record EnhancePromptRequest(
            String idea,
            String style,
            String mood,
            String size,
            String overlayText
    ) {}

    @RegisterForReflection
    public record EnhancePromptResponse(
            String enhancedPrompt,
            String altText,
            boolean usedAi
    ) {}

    @RegisterForReflection
    public record GenerateImageRequest(
            String prompt,
            String size,        // 1024x1024 | 1536x1024 | 1024x1536
            String style,       // PRODUCT_STUDIO | EDITORIAL | DEAL_BANNER | MINIMAL
            String mood,        // BRIGHT | WARM | TECH | PASTEL
            String overlayText, // optional exact text to print; empty = strict clean visual
            String slugHint     // optional title/slug for SEO filename
    ) {}

    @RegisterForReflection
    public record GenerateImageResponse(
            String imageUrl,
            String objectKey,
            String size,
            String dimensions,
            long sizeBytes,
            int creditsCharged,
            Integer creditsRemaining,
            Integer creditsQuota,
            String finalPrompt,
            String altText
    ) {}

    private final MinioStorageService minioStorage;
    private final MediaItemRepository mediaRepo;
    private final SocialImageNormalizer imageNormalizer;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String coreHubUrl;
    private final String siteApiKey;
    private final String minioBucket;

    @Inject
    public AiImageService(
            MinioStorageService minioStorage,
            MediaItemRepository mediaRepo,
            SocialImageNormalizer imageNormalizer,
            ObjectMapper objectMapper,
            @ConfigProperty(name = "app.corehub.base-url", defaultValue = "http://core-hub-backend:8084/v1") String coreHubUrl,
            @ConfigProperty(name = "app.corehub.site-api-key") Optional<String> siteApiKey,
            @ConfigProperty(name = "app.minio.bucket", defaultValue = "heygoodly-media") String minioBucket
    ) {
        this.minioStorage = minioStorage;
        this.mediaRepo = mediaRepo;
        this.imageNormalizer = imageNormalizer;
        this.objectMapper = objectMapper;
        this.coreHubUrl = coreHubUrl.replaceAll("/+$", "");
        this.siteApiKey = siteApiKey.orElse("");
        this.minioBucket = minioBucket;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public EnhancePromptResponse enhanceImagePrompt(EnhancePromptRequest req) {
        String rawIdea = req != null && req.idea() != null ? req.idea().trim() : "";
        if (rawIdea.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "PROMPT_REQUIRED", "Vui lòng nhập ý tưởng hoặc tiêu đề bài viết.");
        }
        String style = req.style() != null ? req.style().trim().toUpperCase(Locale.ROOT) : "EDITORIAL";
        String mood = req.mood() != null ? req.mood().trim().toUpperCase(Locale.ROOT) : "BRIGHT";
        String overlayText = req.overlayText() != null ? req.overlayText().trim() : "";

        String fallbackPrompt = buildGuidedPrompt(rawIdea, style, mood, overlayText);
        String fallbackAlt = truncate(rawIdea, 120);

        if (siteApiKey.isBlank()) {
            return new EnhancePromptResponse(fallbackPrompt, fallbackAlt, false);
        }

        try {
            String systemInstruction = """
                    You are an editorial art director specializing in Google Discover and high-converting social media photography.
                    Convert the user's brief (Vietnamese or English) into ONE concise, realistic English photography prompt (55-85 words).
                    Rules:
                    - Focus on authentic real-world editorial photography (50mm lens, natural lighting, realistic textures, subtle film grain, clear focal subject).
                    - NEVER make it look like glossy CGI, 3D plastic render, or oversaturated AI art.
                    - NEVER invent fake brand logos, watermarks, or random gibberish text.
                    - If overlayText is empty, explicitly require zero text and clean visual composition.
                    - If overlayText is provided, integrate ONLY that exact text cleanly on a minimal editorial badge.
                    Return strict JSON only: {"prompt":"...","altText":"..."} (altText <= 120 chars, natural SEO description with NO mention of AI).
                    """;

            String userMsg = "Brief: " + rawIdea
                    + "\nStyle preset: " + style
                    + "\nLighting/Mood: " + mood
                    + "\nTarget size: " + (req.size() != null ? req.size() : "1024x1024")
                    + "\nOverlay text: " + (overlayText.isBlank() ? "(NONE — strictly zero text)" : overlayText);

            Map<String, Object> body = Map.of(
                    "messages", List.of(
                            Map.of("role", "system", "content", systemInstruction),
                            Map.of("role", "user", "content", userMsg)
                    ),
                    "temperature", 0.5,
                    "max_tokens", 280
            );

            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl + "/chat/completions"))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .header("X-Action-Tag", "image_prompt_enhancer")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String content = root.path("choices").path(0).path("message").path("content").asText("").trim();
                String jsonSlice = extractJsonObject(content);
                if (jsonSlice != null) {
                    JsonNode parsed = objectMapper.readTree(jsonSlice);
                    String enhanced = parsed.path("prompt").asText("").trim();
                    String alt = parsed.path("altText").asText("").trim();
                    if (!enhanced.isBlank()) {
                        return new EnhancePromptResponse(enhanced, alt.isBlank() ? fallbackAlt : truncate(alt, 125), true);
                    }
                }
            }
        } catch (Exception e) {
            LOG.debugf("enhanceImagePrompt fallback: %s", e.getMessage());
        }

        return new EnhancePromptResponse(fallbackPrompt, fallbackAlt, false);
    }

    @Transactional
    public GenerateImageResponse generateAndStoreImage(GenerateImageRequest req) {
        if (req == null || req.prompt() == null || req.prompt().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "PROMPT_REQUIRED", "Vui lòng nhập mô tả ảnh cần tạo.");
        }
        if (siteApiKey.isBlank()) {
            throw new AppException(Response.Status.SERVICE_UNAVAILABLE, "CORE_HUB_UNCONFIGURED",
                    "Chưa cấu hình kết nối Core Hub (app.corehub.site-api-key).");
        }

        String size = sanitizeSize(req.size());
        String style = req.style() != null ? req.style().trim().toUpperCase(Locale.ROOT) : "EDITORIAL";
        String mood = req.mood() != null ? req.mood().trim().toUpperCase(Locale.ROOT) : "BRIGHT";
        String overlayText = req.overlayText() != null ? req.overlayText().trim() : "";

        String finalPrompt = buildGuidedPrompt(req.prompt().trim(), style, mood, overlayText);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("prompt", finalPrompt);
        payload.put("n", 1);
        payload.put("size", size);

        try {
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl + "/images/generations"))
                    .timeout(Duration.ofSeconds(95))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .header("X-Action-Tag", "image_generator")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            int status = resp.statusCode();

            if (status == 402) {
                throw new AppException(Response.Status.PAYMENT_REQUIRED, "INSUFFICIENT_CREDITS",
                        "Hết credit AI trên Core Hub — vui lòng nạp thêm credit để tiếp tục tạo ảnh.");
            }
            if (status < 200 || status >= 300) {
                String detail = parseCoreHubError(resp.body(), status);
                if (detail.contains("NO_ACTIVE_MODEL") || detail.contains("for type IMAGE")) {
                    throw new AppException(Response.Status.BAD_GATEWAY, "NO_IMAGE_MODEL",
                            "Chưa bật Model Tạo Ảnh (IMAGE) trên Core Hub. Vào Core Hub → Models để kích hoạt key ảnh.");
                }
                throw new AppException(Response.Status.BAD_GATEWAY, "AI_IMAGE_FAILED",
                        "Không thể tạo ảnh AI (" + detail + ").");
            }

            int creditsCharged = parseIntHeader(resp, "X-Credits-Charged", 10);
            Integer creditsRemaining = parseNullableIntHeader(resp, "X-Credits-Remaining");
            Integer creditsQuota = parseNullableIntHeader(resp, "X-Credits-Quota");

            JsonNode root = objectMapper.readTree(resp.body());
            JsonNode first = root.path("data").path(0);
            byte[] rawBytes = extractImageBytes(first);
            if (rawBytes == null || rawBytes.length == 0) {
                throw new AppException(Response.Status.BAD_GATEWAY, "EMPTY_IMAGE_DATA",
                        "Model tạo ảnh trả về thành công nhưng không có dữ liệu ảnh.");
            }

            // Compress crisp 90% JPEG (~200-300KB) for fast PageSpeed & reliable social publishing
            SocialImageNormalizer.NormalizedImage normalized = imageNormalizer.compressHighQualityJpeg(rawBytes);
            String slugPart = toSeoSlug(req.slugHint() != null && !req.slugHint().isBlank() ? req.slugHint() : req.prompt());
            String fileName = slugPart + "-" + System.currentTimeMillis() + "-" + (Math.abs(UUID.randomUUID().hashCode()) % 1000) + ".jpg";
            String objectKey = "ai-generated/" + fileName;

            String imageUrl = minioStorage.uploadBytes(objectKey, normalized.bytes(), normalized.contentType());
            String dims = (normalized.width() > 0 && normalized.height() > 0)
                    ? normalized.width() + "x" + normalized.height()
                    : size;

            // Record in Media Library under internal "ai-generated" category (admin-only distinction, never shown on public reviews)
            MediaItemEntity media = new MediaItemEntity();
            media.name = fileName;
            media.objectKey = objectKey;
            media.bucket = minioBucket;
            media.url = imageUrl;
            media.category = "ai-generated";
            media.sizeBytes = (long) normalized.bytes().length;
            media.mimeType = normalized.contentType();
            media.dimensions = dims;
            media.tags = List.of("ai-generated");
            mediaRepo.persist(media);

            String altText = truncate(req.slugHint() != null && !req.slugHint().isBlank() ? req.slugHint().trim() : req.prompt().trim(), 125);
            return new GenerateImageResponse(
                    imageUrl,
                    objectKey,
                    size,
                    dims,
                    normalized.bytes().length,
                    creditsCharged,
                    creditsRemaining,
                    creditsQuota,
                    finalPrompt,
                    altText
            );
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            LOG.errorf(e, "AI image generation failed");
            throw new AppException(Response.Status.BAD_GATEWAY, "AI_IMAGE_ERROR",
                    "Lỗi khi gọi dịch vụ tạo ảnh AI: " + e.getMessage());
        }
    }

    private byte[] extractImageBytes(JsonNode first) throws Exception {
        String b64 = first.path("b64_json").asText("");
        if (!b64.isBlank()) {
            return Base64.getDecoder().decode(b64.trim());
        }
        String url = first.path("url").asText("");
        if (!url.isBlank()) {
            HttpRequest imgReq = HttpRequest.newBuilder()
                    .uri(URI.create(url.trim()))
                    .timeout(Duration.ofSeconds(30))
                    .GET()
                    .build();
            HttpResponse<byte[]> imgResp = httpClient.send(imgReq, HttpResponse.BodyHandlers.ofByteArray());
            if (imgResp.statusCode() >= 200 && imgResp.statusCode() < 300) {
                return imgResp.body();
            }
        }
        return null;
    }

    private String buildGuidedPrompt(String basePrompt, String style, String mood, String overlayText) {
        // If already enhanced with detailed photography keywords, only ensure negative guardrails
        String lower = basePrompt.toLowerCase(Locale.ROOT);
        boolean alreadyDetailed = basePrompt.length() > 160 && (lower.contains("50mm") || lower.contains("editorial") || lower.contains("daylight"));

        String styleDesc = switch (style) {
            case "PRODUCT_STUDIO" -> "authentic tabletop studio product photography, clean foreground subject, realistic reflections and shadows";
            case "DEAL_BANNER" -> "clean modern editorial promotional layout, balanced negative space, crisp visual hierarchy";
            case "MINIMAL" -> "minimalist Scandinavian aesthetic photography, uncluttered neutral background, crisp focal point";
            default -> "authentic editorial lifestyle magazine photography, candid natural setting, shot on 50mm prime lens, shallow depth of field, subtle film grain";
        };

        String moodDesc = switch (mood) {
            case "WARM" -> "warm golden-hour sunlight, inviting luxury tones";
            case "TECH" -> "crisp studio daylight, sharp contrast, sleek modern tones";
            case "PASTEL" -> "soft airy pastel daylight, gentle diffused shadows";
            default -> "bright natural window daylight, true-to-life colors";
        };

        String textGuard = overlayText.isBlank()
                ? "strictly zero text, no words, no letters, no fake brand logos, no watermarks"
                : "include ONLY the exact clean legible text \"" + overlayText + "\" in modern typography, no other random text or fake logos";

        String antiSlop = "photorealistic textures, not CGI, no plastic skin, no oversaturated HDR";

        if (alreadyDetailed) {
            return basePrompt + ". " + textGuard + ", " + antiSlop + ".";
        }
        return basePrompt + ". " + styleDesc + ", " + moodDesc + ", " + textGuard + ", " + antiSlop + ".";
    }

    private String sanitizeSize(String raw) {
        if ("1536x1024".equals(raw) || "1024x1536".equals(raw) || "1024x1024".equals(raw)) {
            return raw;
        }
        return "1024x1024";
    }

    private String toSeoSlug(String text) {
        if (text == null || text.isBlank()) return "editorial-image";
        String normalized = Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (normalized.isBlank()) return "editorial-image";
        return normalized.length() > 48 ? normalized.substring(0, 48).replaceAll("-+$", "") : normalized;
    }

    private String parseCoreHubError(String body, int status) {
        try {
            JsonNode root = objectMapper.readTree(body);
            String code = root.path("code").asText("");
            String msg = root.path("message").asText(root.path("error").path("message").asText(""));
            if (!code.isBlank() && !msg.isBlank()) return code + ": " + msg;
            if (!msg.isBlank()) return msg;
        } catch (Exception ignored) {
        }
        return "HTTP " + status;
    }

    private int parseIntHeader(HttpResponse<?> resp, String name, int fallback) {
        try {
            return resp.headers().firstValue(name).map(Integer::parseInt).orElse(fallback);
        } catch (Exception e) {
            return fallback;
        }
    }

    private Integer parseNullableIntHeader(HttpResponse<?> resp, String name) {
        try {
            return resp.headers().firstValue(name).map(Integer::parseInt).orElse(null);
        } catch (Exception e) {
            return null;
        }
    }

    private String extractJsonObject(String text) {
        int s = text.indexOf('{');
        int e = text.lastIndexOf('}');
        return (s >= 0 && e > s) ? text.substring(s, e + 1) : null;
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }
}
