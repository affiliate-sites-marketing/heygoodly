package com.heygoodly.portal.modules.ai.service;


import com.heygoodly.portal.common.constants.AiPipelineConstants;
import com.heygoodly.portal.common.constants.AiPrompts;
import com.heygoodly.portal.common.http.SafeUrlValidator;
import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.automation.entity.AiPromptSettingsEntity;
import com.heygoodly.portal.modules.ai.automation.repository.AiPromptSettingsRepository;
import com.heygoodly.portal.modules.ai.enums.ImagePaletteStyle;
import com.heygoodly.portal.modules.ai.enums.ImageVisualPreset;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import com.heygoodly.portal.modules.media.entity.MediaItemEntity;
import com.heygoodly.portal.modules.media.repository.MediaItemRepository;
import com.heygoodly.portal.modules.post.entity.PostEntity;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.setting.entity.SystemSettingEntity;
import com.heygoodly.portal.modules.setting.repository.SystemSettingRepository;
import com.heygoodly.portal.modules.social.service.SocialImageNormalizer;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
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
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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

    @RegisterForReflection
    public record ExtractAdBlueprintRequest(
            String sourceUrl,
            Long postId,
            Long storeId,
            String customTitle
    ) {}

    @RegisterForReflection
    public record AdBlueprintResponse(
            String siteName,
            String siteLogoUrl,
            String brandName,
            String brandLogoUrl,
            String badgeText,
            String headlineLine1,
            String headlineLine2,
            String highlights,
            String ctaText,
            String accentColor,
            List<String> candidateImages,
            String suggestedPrompt
    ) {}

    public record ProxiedImage(byte[] bytes, String contentType) {}

    private static final Pattern META_OG_IMG = Pattern.compile("(?is)<meta[^>]+(?:property|name)=[\"'](?:og:image|twitter:image)[\"'][^>]+content=[\"']([^\"']+)[\"']");
    private static final Pattern META_OG_IMG_REV = Pattern.compile("(?is)<meta[^>]+content=[\"']([^\"']+)[\"'][^>]+(?:property|name)=[\"'](?:og:image|twitter:image)[\"']");
    private static final Pattern HTML_TITLE_PAT = Pattern.compile("(?is)<title[^>]*>([^<]+)</title>");
    private static final Pattern HTML_IMG_SRC = Pattern.compile("(?is)<img[^>]+src=[\"']([^\"']+)[\"']");

    private final MinioStorageService minioStorage;
    private final MediaItemRepository mediaRepo;
    private final PostRepository postRepo;
    private final StoreRepository storeRepo;
    private final SystemSettingRepository settingRepo;
    private final AiPromptSettingsRepository promptSettingsRepo;
    private final SocialImageNormalizer imageNormalizer;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String coreHubUrl;
    private final String siteApiKey;
    private final String minioBucket;
    private final String siteSlug;

    @Inject
    public AiImageService(
            MinioStorageService minioStorage,
            MediaItemRepository mediaRepo,
            PostRepository postRepo,
            StoreRepository storeRepo,
            SystemSettingRepository settingRepo,
            AiPromptSettingsRepository promptSettingsRepo,
            SocialImageNormalizer imageNormalizer,
            ObjectMapper objectMapper,
            @ConfigProperty(name = "app.corehub.base-url", defaultValue = "http://core-hub-backend:8084/v1") String coreHubUrl,
            @ConfigProperty(name = "app.corehub.site-api-key") Optional<String> siteApiKey,
            @ConfigProperty(name = "app.minio.bucket", defaultValue = "heygoodly-media") String minioBucket,
            @ConfigProperty(name = "app.site.slug", defaultValue = "heygoodly") String siteSlug
    ) {
        this.minioStorage = minioStorage;
        this.mediaRepo = mediaRepo;
        this.postRepo = postRepo;
        this.storeRepo = storeRepo;
        this.settingRepo = settingRepo;
        this.promptSettingsRepo = promptSettingsRepo;
        this.imageNormalizer = imageNormalizer;
        this.objectMapper = objectMapper;
        this.coreHubUrl = coreHubUrl.replaceAll("/+$", "");
        this.siteApiKey = siteApiKey.orElse("");
        this.minioBucket = minioBucket;
        this.siteSlug = siteSlug;
        this.httpClient = SharedHttpClient.redirectClient();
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
            boolean isAdDesign = "AD_DESIGN".equals(style) || "DEAL_BANNER".equals(style);
            String systemInstruction = isAdDesign
                    ? AiPrompts.IMAGE_PROMPT_ENHANCER_AD_DESIGN_SYSTEM
                    : AiPrompts.IMAGE_PROMPT_ENHANCER_EDITORIAL_SYSTEM;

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
                    .header("X-Action-Tag", AiPipelineConstants.AiActionTags.IMAGE_PROMPT_ENHANCER)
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

    public boolean isAutoImageFallbackEnabled() {
        try {
            AiPromptSettingsEntity ps = promptSettingsRepo.findFirst().orElse(null);
            if (ps == null || ps.pipelineConfig == null) return true;
            return !Boolean.FALSE.equals(ps.pipelineConfig.get(AiPipelineConstants.PipelineConfigKeys.AUTO_IMAGE_FALLBACK));
        } catch (Exception ignored) {
            return true;
        }
    }

    public GenerateImageResponse generateAndStoreImage(GenerateImageRequest req) {
        return generateAndStoreImage(req, isAutoImageFallbackEnabled());
    }

    public GenerateImageResponse generateAndStoreImage(GenerateImageRequest req, boolean allowMinioFallback) {
        if (req == null || req.prompt() == null || req.prompt().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "PROMPT_REQUIRED", "Vui lòng nhập mô tả ảnh cần tạo.");
        }

        String size = sanitizeSize(req.size());
        String aspectRatio = toAspectRatio(size);
        int[] targetDims = parseTargetDims(size);
        String style = req.style() != null ? req.style().trim().toUpperCase(Locale.ROOT) : "EDITORIAL";
        String mood = req.mood() != null ? req.mood().trim().toUpperCase(Locale.ROOT) : "BRIGHT";
        String overlayText = req.overlayText() != null ? req.overlayText().trim() : "";

        String finalPrompt = buildGuidedPrompt(req.prompt().trim(), style, mood, overlayText, aspectRatio);

        if (siteApiKey.isBlank()) {
            if (allowMinioFallback) {
                GenerateImageResponse fb = tryFallbackImageFromSiteOrMinio(req, size, finalPrompt);
                if (fb != null) return fb;
            }
            throw new AppException(Response.Status.SERVICE_UNAVAILABLE, "CORE_HUB_UNCONFIGURED",
                    "Chưa cấu hình kết nối Core Hub (app.corehub.site-api-key).");
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("prompt", finalPrompt);
        payload.put("n", 1);
        payload.put("size", size);
        payload.put("aspect_ratio", aspectRatio);

        try {
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl + "/images/generations"))
                    .timeout(Duration.ofSeconds(95))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .header("X-Action-Tag", AiPipelineConstants.AiActionTags.IMAGE_GENERATOR)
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

            // Enforce exact target aspect ratio & dimensions (e.g. 1024x1024 for 1:1) + crisp 90% JPEG.
            // In GraalVM Native without AWT/ImageIO, fall back cleanly to original Core Hub image bytes.
            byte[] finalBytes;
            String finalContentType;
            int finalW = targetDims[0];
            int finalH = targetDims[1];
            String ext = ".jpg";
            try {
                SocialImageNormalizer.NormalizedImage normalized = imageNormalizer.normalizeToExactSize(
                        rawBytes, targetDims[0], targetDims[1], 0.90f
                );
                finalBytes = normalized.bytes();
                finalContentType = normalized.contentType();
                if (normalized.width() > 0 && normalized.height() > 0) {
                    finalW = normalized.width();
                    finalH = normalized.height();
                }
            } catch (Throwable normErr) {
                LOG.warnf("Image normalizer skipped (native-safe fallback to raw bytes): %s", normErr.getMessage());
                finalBytes = rawBytes;
                if (rawBytes.length >= 8 && (rawBytes[0] & 0xFF) == 0x89 && rawBytes[1] == 0x50 && rawBytes[2] == 0x4E && rawBytes[3] == 0x47) {
                    finalContentType = "image/png";
                    ext = ".png";
                } else if (rawBytes.length >= 12 && rawBytes[0] == 'R' && rawBytes[1] == 'I' && rawBytes[8] == 'W' && rawBytes[9] == 'E') {
                    finalContentType = "image/webp";
                    ext = ".webp";
                } else {
                    finalContentType = "image/jpeg";
                    ext = ".jpg";
                }
            }
            String slugPart = toSeoSlug(req.slugHint() != null && !req.slugHint().isBlank() ? req.slugHint() : req.prompt());
            String fileName = slugPart + "-" + System.currentTimeMillis() + "-" + (Math.abs(UUID.randomUUID().hashCode()) % 1000) + ext;
            String objectKey = "ai-generated/" + fileName;

            String imageUrl = minioStorage.uploadBytes(objectKey, finalBytes, finalContentType);
            String dims = (finalW > 0 && finalH > 0) ? finalW + "x" + finalH : size;

            // Record in Media Library in its own short TX (never hold a DB transaction open during 30-90s AI HTTP call)
            final String fFileName = fileName;
            final String fObjectKey = objectKey;
            final String fImageUrl = imageUrl;
            final long fSizeBytes = finalBytes.length;
            final String fMimeType = finalContentType;
            final String fDims = dims;
            io.quarkus.narayana.jta.QuarkusTransaction.requiringNew().run(() -> {
                MediaItemEntity media = new MediaItemEntity();
                media.name = fFileName;
                media.objectKey = fObjectKey;
                media.bucket = minioBucket;
                media.url = fImageUrl;
                media.category = "ai-generated";
                media.sizeBytes = fSizeBytes;
                media.mimeType = fMimeType;
                media.dimensions = fDims;
                media.tags = List.of("ai-generated");
                mediaRepo.persist(media);
            });

            String altText = truncate(req.slugHint() != null && !req.slugHint().isBlank() ? req.slugHint().trim() : req.prompt().trim(), 125);
            return new GenerateImageResponse(
                    imageUrl,
                    objectKey,
                    size,
                    dims,
                    finalBytes.length,
                    creditsCharged,
                    creditsRemaining,
                    creditsQuota,
                    finalPrompt,
                    altText
            );
        } catch (AppException e) {
            if (allowMinioFallback) {
                LOG.warnf("AI image generation failed (%s) — autoImageFallback is ON, falling back to site/MinIO library", e.getMessage());
                GenerateImageResponse fb = tryFallbackImageFromSiteOrMinio(req, size, finalPrompt);
                if (fb != null) return fb;
            }
            throw e;
        } catch (Exception e) {
            if (allowMinioFallback) {
                LOG.warnf("AI image generation error (%s) — autoImageFallback is ON, falling back to site/MinIO library", e.getMessage());
                GenerateImageResponse fb = tryFallbackImageFromSiteOrMinio(req, size, finalPrompt);
                if (fb != null) return fb;
            }
            LOG.errorf(e, "AI image generation failed");
            throw new AppException(Response.Status.BAD_GATEWAY, "AI_IMAGE_ERROR",
                    "Lỗi khi gọi dịch vụ tạo ảnh AI: " + e.getMessage());
        }
    }

    private GenerateImageResponse tryFallbackImageFromSiteOrMinio(GenerateImageRequest req, String size, String finalPrompt) {
        try {
            String hint = req.slugHint() != null && !req.slugHint().isBlank() ? req.slugHint().trim() : req.prompt().trim();
            String slug = toSeoSlug(hint);
            String firstKeyword = slug.contains("-") ? slug.substring(0, slug.indexOf('-')) : slug;
            String pFull = "%" + slug + "%";
            String pKey = (firstKeyword.length() >= 3) ? "%" + firstKeyword + "%" : pFull;

            // 1. Match existing post hero image (from Affiliate link / Source review)
            PostEntity postMatch = postRepo.find(
                    "image IS NOT NULL AND image <> '' AND (LOWER(slug) LIKE ?1 OR LOWER(title) LIKE ?2) ORDER BY id DESC",
                    pFull, pKey
            ).firstResult();
            if (postMatch != null && postMatch.image != null && !postMatch.image.isBlank()) {
                return buildFallbackResponse(postMatch.image.trim(), "fallback/post", size, finalPrompt,
                        "[Dự phòng bài viết — 0 credit] " + truncate(hint, 95));
            }

            // 2. Match existing MinIO Media Library image by slug/keyword
            MediaItemEntity mediaMatch = mediaRepo.find(
                    "isDeleted = false AND LOWER(COALESCE(mimeType, '')) LIKE 'image/%' "
                            + "AND (LOWER(name) LIKE ?1 OR LOWER(objectKey) LIKE ?1 OR LOWER(name) LIKE ?2 OR LOWER(objectKey) LIKE ?2) "
                            + "ORDER BY id DESC",
                    pFull, pKey
            ).firstResult();
            if (mediaMatch != null && mediaMatch.url != null && !mediaMatch.url.isBlank()) {
                return buildFallbackResponse(mediaMatch.url.trim(), mediaMatch.objectKey, size, finalPrompt,
                        "[Dự phòng MinIO — 0 credit] " + truncate(hint, 95));
            }

            // 3. Match Store existing logo/image
            StoreEntity storeMatch = storeRepo.find(
                    "logo IS NOT NULL AND logo <> '' AND (LOWER(slug) LIKE ?1 OR LOWER(name) LIKE ?2) ORDER BY id DESC",
                    pFull, pKey
            ).firstResult();
            if (storeMatch != null && storeMatch.logo != null && !storeMatch.logo.isBlank()) {
                return buildFallbackResponse(storeMatch.logo.trim(), "fallback/store", size, finalPrompt,
                        "[Dự phòng Store — 0 credit] " + truncate(hint, 95));
            }

            // 4. Explicit "fallback" tagged image or latest valid image in MinIO Media Library
            List<MediaItemEntity> recent = mediaRepo.find(
                    "isDeleted = false AND LOWER(COALESCE(mimeType, '')) LIKE 'image/%' ORDER BY id DESC"
            ).page(0, 60).list();
            for (MediaItemEntity item : recent) {
                if (item.tags != null && item.url != null && !item.url.isBlank()) {
                    for (String t : item.tags) {
                        if (t != null && AiPipelineConstants.AiActionTags.FALLBACK_MEDIA_TAG.equalsIgnoreCase(t.trim())) {
                            return buildFallbackResponse(item.url.trim(), item.objectKey, size, finalPrompt,
                                    "[Dự phòng MinIO (tag fallback) — 0 credit] " + truncate(hint, 80));
                        }
                    }
                }
            }
            if (!recent.isEmpty() && recent.get(0).url != null && !recent.get(0).url.isBlank()) {
                MediaItemEntity latest = recent.get(0);
                return buildFallbackResponse(latest.url.trim(), latest.objectKey, size, finalPrompt,
                        "[Dự phòng MinIO — 0 credit] " + truncate(hint, 95));
            }
        } catch (Exception ex) {
            LOG.warnf("Fallback image lookup failed: %s", ex.getMessage());
        }
        return null;
    }

    private GenerateImageResponse buildFallbackResponse(String url, String objectKey, String size, String finalPrompt, String altText) {
        return new GenerateImageResponse(
                url,
                objectKey != null ? objectKey : "fallback/minio",
                size,
                size,
                0L,
                0,
                null,
                null,
                finalPrompt,
                altText
        );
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

    public AdBlueprintResponse extractAdBlueprint(ExtractAdBlueprintRequest req) {
        String siteName = resolveSetting("site_name", capitalizeSlug(siteSlug));
        String siteLogo = resolveSetting("site_logo", "/favicon.svg");
        String brandName = "";
        String brandLogo = "";
        String rawTitle = req != null && req.customTitle() != null ? req.customTitle().trim() : "";
        String sourceUrl = req != null && req.sourceUrl() != null ? req.sourceUrl().trim() : "";
        Set<String> images = new LinkedHashSet<>();

        boolean isInternalBridge = sourceUrl.contains("/r/");
        StoreEntity resolvedStore = null;

        if (req != null && req.postId() != null) {
            PostEntity post = postRepo.findById(req.postId());
            if (post != null) {
                if (rawTitle.isBlank() && post.title != null) rawTitle = post.title.trim();
                if (post.image != null && !post.image.isBlank()) images.add(post.image.trim());
                if (post.content != null) extractImgUrls(post.content, null, images, 6);
                if (post.storeId != null) {
                    resolvedStore = storeRepo.findById(post.storeId);
                }
            }
        }
        if (resolvedStore == null && req != null && req.storeId() != null) {
            resolvedStore = storeRepo.findById(req.storeId());
        }
        if (resolvedStore == null && isInternalBridge) {
            int idx = sourceUrl.indexOf("/r/");
            if (idx >= 0) {
                String slugPart = sourceUrl.substring(idx + 3).split("[/?#]", 2)[0].trim();
                if (!slugPart.isBlank()) {
                    resolvedStore = storeRepo.find("slug", slugPart).firstResult();
                }
            }
        }
        if (resolvedStore != null) {
            if (brandName.isBlank() && resolvedStore.name != null) brandName = resolvedStore.name.trim();
            if (brandLogo.isBlank() && resolvedStore.logo != null) brandLogo = resolvedStore.logo.trim();
            if (resolvedStore.socialCardImage != null && !resolvedStore.socialCardImage.isBlank()) {
                images.add(resolvedStore.socialCardImage.trim());
            }
            String officialBrandUrl = resolveOfficialBrandUrl(resolvedStore);
            if (!officialBrandUrl.isBlank() && (sourceUrl.isBlank() || isInternalBridge)) {
                sourceUrl = officialBrandUrl;
            }
            if (rawTitle.isBlank() && !brandName.isBlank()) {
                rawTitle = brandName + " Review: Is It Worth Buying?";
            }
        }

        List<String> extractedUsps = new ArrayList<>();
        if (!sourceUrl.isBlank() && (sourceUrl.startsWith("http://") || sourceUrl.startsWith("https://"))) {
            try {
                URI safeUri = SafeUrlValidator.assertPublicHttpUrl(sourceUrl);
                HttpRequest hReq = HttpRequest.newBuilder()
                        .uri(safeUri)
                        .timeout(Duration.ofSeconds(10))
                        .header("User-Agent", "Mozilla/5.0 (compatible; EditorialBot/1.0)")
                        .GET()
                        .build();
                HttpResponse<String> hResp = httpClient.send(hReq, HttpResponse.BodyHandlers.ofString());
                if (hResp.statusCode() >= 200 && hResp.statusCode() < 300 && hResp.body() != null) {
                    String html = hResp.body();
                    if (rawTitle.isBlank()) {
                        Matcher tm = HTML_TITLE_PAT.matcher(html);
                        if (tm.find()) rawTitle = tm.group(1).replaceAll("\\s+", " ").trim();
                    }
                    extractBrandUspsFromHtml(html, extractedUsps);
                    extractMetaImage(META_OG_IMG, html, sourceUrl, images);
                    extractMetaImage(META_OG_IMG_REV, html, sourceUrl, images);
                    extractImgUrls(html, sourceUrl, images, 8);
                }
            } catch (Exception e) {
                LOG.debugf("extractAdBlueprint URL scrape skipped (%s): %s", sourceUrl, e.getMessage());
            }
        }

        if (brandName.isBlank()) {
            brandName = !rawTitle.isBlank()
                    ? rawTitle.split("[:\\-–|]")[0].trim()
                    : "FEATURED BRAND";
        }
        String line1 = brandName.toUpperCase(Locale.ROOT) + " REVIEW";
        String line2 = extractedUsps.isEmpty()
                ? "IS IT WORTH BUYING?"
                : truncate(extractedUsps.get(0).toUpperCase(Locale.ROOT), 38);
        if (!rawTitle.isBlank()) {
            // Strip "Deal / Verified Deals" phrasing from auto-filled headlines to stay brand-compliant
            String cleanTitle = rawTitle.replaceAll("(?i)\\s*[&|,-]?\\s*(verified\\s+)?(deals?|coupons?|promo\\s*codes?)", "").trim();
            if (!cleanTitle.isBlank()) {
                String[] parts = cleanTitle.split("[:?\\-–|]", 2);
                if (parts.length == 2 && !parts[0].trim().isBlank() && !parts[1].trim().isBlank()) {
                    line1 = truncate(parts[0].trim().toUpperCase(Locale.ROOT), 34);
                    line2 = truncate(parts[1].trim().toUpperCase(Locale.ROOT), 38);
                } else {
                    line1 = truncate(cleanTitle.toUpperCase(Locale.ROOT), 34);
                }
            }
        }
        String badge = "BRAND REVIEW";
        String highlights = extractedUsps.size() >= 2
                ? String.join(" • ", extractedUsps.stream().limit(3).toList())
                : "Hands-On Test • Key Features • Real Value";
        String ctaText = "READ THE FULL REVIEW →";

        String suggestedPrompt = String.format(
                "Editorial product review poster for %s highlighting 3 key brand USPs (%s). Top clean co-branded header '%s | %s', orange rounded pill badge '%s', bold two-tone headline '%s' in white and '%s' in vibrant orange, clean USP subtitle '%s', dark gradient contrast over real product hero visual, and vibrant orange bottom pill CTA button '%s'. Strictly editorial review style — no discount or coupon text.",
                brandName, highlights, siteName, brandName.toUpperCase(Locale.ROOT), badge, line1, line2, highlights, ctaText
        );

        return new AdBlueprintResponse(
                siteName,
                siteLogo,
                brandName,
                brandLogo,
                badge,
                line1,
                line2,
                highlights,
                ctaText,
                "#EA580C",
                new ArrayList<>(images).stream().limit(10).toList(),
                suggestedPrompt
        );
    }

    public ProxiedImage proxyExternalImage(String rawUrl) {
        try {
            URI uri = SafeUrlValidator.assertPublicHttpUrl(rawUrl);
            HttpRequest imgReq = HttpRequest.newBuilder()
                    .uri(uri)
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "Mozilla/5.0 (compatible; EditorialBot/1.0)")
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(imgReq, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300 || resp.body() == null || resp.body().length == 0) {
                throw new AppException(Response.Status.BAD_GATEWAY, "IMAGE_FETCH_FAILED", "Could not fetch image (HTTP " + resp.statusCode() + ")");
            }
            if (resp.body().length > 10 * 1024 * 1024) {
                throw new AppException(Response.Status.BAD_REQUEST, "IMAGE_TOO_LARGE", "Image exceeds 10MB limit");
            }
            String ct = resp.headers().firstValue("Content-Type").orElse("image/jpeg");
            if (!ct.toLowerCase(Locale.ROOT).startsWith("image/")) {
                ct = "image/jpeg";
            }
            return new ProxiedImage(resp.body(), ct);
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "IMAGE_PROXY_ERROR", "Image proxy error: " + e.getMessage());
        }
    }

    private String buildGuidedPrompt(String basePrompt, String style, String mood, String overlayText) {
        return buildGuidedPrompt(basePrompt, style, mood, overlayText, "1:1");
    }

    private String buildGuidedPrompt(String basePrompt, String style, String mood, String overlayText, String aspectRatio) {
        String frameLock = switch (aspectRatio) {
            case "3:2" -> "strictly 3:2 horizontal landscape frame";
            case "2:3" -> "strictly 2:3 vertical portrait frame";
            default -> "strictly 1:1 square frame, balanced square composition";
        };

        ImagePaletteStyle paletteEnum = ImagePaletteStyle.fromString(mood);
        if ("AD_DESIGN".equals(style)) {
            String moodAd = paletteEnum != null
                    ? paletteEnum.adPalettePrompt()
                    : "bold commercial ad contrast, studio-grade color harmony, subtle vignette behind typography for crisp readability";
            String extraText = overlayText.isBlank()
                    ? ""
                    : ", prominently featuring exact bold legible text \"" + overlayText + "\"";
            return basePrompt + ". Commercial performance-marketing ad poster graphic design, " + frameLock + ", "
                    + moodAd + extraText
                    + ", crisp vector-sharp typography, clear visual hierarchy, high conversion social ad layout. "
                    + "CRITICAL RULE: NEVER draw empty/blank buttons, hollow orange/yellow pills, empty white bars, or placeholder boxes without readable text. "
                    + "Only render a button or badge when it contains complete, crisp, legible text; otherwise keep the area completely clean.";
        }

        // If already enhanced with detailed photography keywords, only ensure negative guardrails + frame lock
        String lower = basePrompt.toLowerCase(Locale.ROOT);
        boolean alreadyDetailed = basePrompt.length() > 160 && (lower.contains("50mm") || lower.contains("editorial") || lower.contains("daylight"));

        ImageVisualPreset presetEnum = ImageVisualPreset.fromString(style);
        String styleDesc = presetEnum != null
                ? presetEnum.prompt()
                : "authentic editorial lifestyle magazine photography, candid natural setting, shot on 50mm prime lens, shallow depth of field, subtle film grain";

        String moodDesc = paletteEnum != null
                ? paletteEnum.lightingPrompt()
                : "bright natural window daylight, true-to-life colors";

        String textGuard = overlayText.isBlank()
                ? "strictly zero text, no words, no letters, no fake brand logos, no watermarks"
                : "include ONLY the exact clean legible text \"" + overlayText + "\" in modern typography, no other random text or fake logos";

        String antiSlop = "photorealistic textures, not CGI, no plastic skin, no oversaturated HDR";

        if (alreadyDetailed) {
            return basePrompt + ". " + frameLock + ", " + textGuard + ", " + antiSlop + ".";
        }
        return basePrompt + ". " + frameLock + ", " + styleDesc + ", " + moodDesc + ", " + textGuard + ", " + antiSlop + ".";
    }

    private String toAspectRatio(String size) {
        return switch (size) {
            case "1536x1024" -> "3:2";
            case "1024x1536" -> "2:3";
            default -> "1:1";
        };
    }

    private int[] parseTargetDims(String size) {
        return switch (size) {
            case "1536x1024" -> new int[]{1536, 1024};
            case "1024x1536" -> new int[]{1024, 1536};
            default -> new int[]{1024, 1024};
        };
    }

    private String resolveSetting(String key, String fallback) {
        try {
            SystemSettingEntity e = settingRepo.find("settingKey", key).firstResult();
            if (e != null && e.settingValue != null && !e.settingValue.isBlank()) {
                return e.settingValue.trim();
            }
        } catch (Exception ignored) {}
        return fallback;
    }

    private String capitalizeSlug(String s) {
        if (s == null || s.isBlank()) return "Portal";
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private void extractMetaImage(Pattern pat, String html, String baseUrl, Set<String> out) {
        Matcher m = pat.matcher(html);
        if (m.find()) {
            String abs = resolveAbsoluteUrl(baseUrl, m.group(1).trim());
            if (abs != null) out.add(abs);
        }
    }

    private void extractImgUrls(String html, String baseUrl, Set<String> out, int maxAdd) {
        Matcher m = HTML_IMG_SRC.matcher(html);
        int added = 0;
        while (m.find() && added < maxAdd) {
            String src = m.group(1).trim();
            String low = src.toLowerCase(Locale.ROOT);
            if (src.isBlank() || low.startsWith("data:") || low.endsWith(".svg") || low.contains("pixel") || low.contains("icon") || low.contains("spinner")) {
                continue;
            }
            String abs = baseUrl != null ? resolveAbsoluteUrl(baseUrl, src) : src;
            if (abs != null && (abs.startsWith("http://") || abs.startsWith("https://") || abs.startsWith("/"))) {
                if (out.add(abs)) added++;
            }
        }
    }

    private String resolveAbsoluteUrl(String baseUrl, String candidate) {
        try {
            if (candidate.startsWith("http://") || candidate.startsWith("https://")) return candidate;
            if (candidate.startsWith("//")) return "https:" + candidate;
            if (baseUrl != null && !baseUrl.isBlank()) {
                return URI.create(baseUrl).resolve(candidate).toString();
            }
        } catch (Exception ignored) {}
        return null;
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

    private void extractBrandUspsFromHtml(String html, List<String> out) {
        if (html == null || html.isBlank() || out.size() >= 3) return;
        java.util.Set<String> seen = new java.util.HashSet<>();
        Pattern headingPat = Pattern.compile("(?is)<(?:h1|h2|h3)[^>]*>(.*?)</(?:h1|h2|h3)>");
        Matcher hm = headingPat.matcher(html);
        while (hm.find() && out.size() < 3) {
            String clean = hm.group(1).replaceAll("<[^>]+>", " ").replaceAll("&amp;", "&").replaceAll("&nbsp;", " ")
                    .replaceAll("\\s+", " ").trim();
            String low = clean.toLowerCase(Locale.ROOT);
            if (clean.length() < 8 || clean.length() > 52) continue;
            if (low.contains("cookie") || low.contains("cart") || low.contains("login") || low.contains("sign in")
                    || low.contains("menu") || low.contains("search") || low.contains("newsletter")
                    || low.contains("coupon") || low.contains("promo code")) continue;
            if (seen.add(low)) {
                out.add(truncate(clean, 36));
            }
        }
        if (out.size() < 3) {
            Pattern metaDescPat = Pattern.compile("(?is)<meta[^>]+name=[\"']description[\"'][^>]+content=[\"']([^\"']+)[\"']");
            Matcher dm = metaDescPat.matcher(html);
            if (dm.find()) {
                String desc = dm.group(1).replaceAll("\\s+", " ").trim();
                for (String seg : desc.split("[.|•;—–]")) {
                    if (out.size() >= 3) break;
                    String s = seg.trim();
                    String low = s.toLowerCase(Locale.ROOT);
                    if (s.length() >= 8 && s.length() <= 48 && !low.contains("coupon") && !low.contains("deal") && seen.add(low)) {
                        out.add(truncate(s, 36));
                    }
                }
            }
        }
    }

    private String resolveOfficialBrandUrl(StoreEntity st) {
        if (st == null) return "";
        if (st.displayDomain != null && !st.displayDomain.isBlank()) {
            String domain = st.displayDomain.trim();
            return (domain.startsWith("http://") || domain.startsWith("https://"))
                    ? domain
                    : "https://" + domain.replaceAll("^/+", "");
        }
        return st.afWebsite != null ? st.afWebsite.trim() : "";
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }
}
