package com.heygoodly.portal.modules.social.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.service.AiImageService;
import com.heygoodly.portal.modules.post.entity.PostEntity;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.setting.service.TelegramNotificationService;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.entity.SocialConnectionEntity;
import com.heygoodly.portal.modules.social.entity.SocialPostEntity;
import com.heygoodly.portal.modules.social.entity.SocialPostTargetEntity;
import com.heygoodly.portal.modules.social.entity.SocialShareRuleEntity;
import com.heygoodly.portal.modules.social.enums.SocialChannelStatus;
import com.heygoodly.portal.modules.social.enums.SocialDefaults;
import com.heygoodly.portal.modules.social.enums.SocialMediaType;
import com.heygoodly.portal.modules.social.enums.SocialPlatform;
import com.heygoodly.portal.modules.social.enums.SocialPostStatus;
import com.heygoodly.portal.modules.social.enums.SocialPublishMode;
import com.heygoodly.portal.modules.social.enums.SocialSourceType;
import com.heygoodly.portal.modules.social.enums.SocialTargetStatus;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import com.heygoodly.portal.modules.social.repository.SocialConnectionRepository;
import com.heygoodly.portal.modules.social.repository.SocialPostRepository;
import com.heygoodly.portal.modules.social.repository.SocialPostTargetRepository;
import com.heygoodly.portal.modules.social.repository.SocialShareRuleRepository;
import com.heygoodly.portal.modules.tracking.service.SocialAttributionPort;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.Optional;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class SocialService implements SocialAttributionPort {

    public record SocialOverviewDto(
            long totalPosts,
            long totalClicks,
            BigDecimal totalRevenueUsd,
            long activeChannels,
            long expiredChannels,
            long totalImpressions,
            long totalEngagements,
            List<SocialPostEntity> topPosts
    ) {}

    public record SocialPostWithTargetsDto(
            SocialPostEntity post,
            List<SocialPostTargetEntity> targets
    ) {}

    public record CreateSocialPostRequest(
            String sourceType,
            Long sourceId,
            String baseCaption,
            String tonePreset,
            String firstComment,
            Integer firstCommentDelayMinutes,
            List<String> threadParts,
            String mediaType,
            List<String> mediaUrls,
            String linkUrl,
            String publishMode, // NOW, QUEUE, SCHEDULE, DRAFT
            Instant scheduledAt,
            Boolean usePostizSlot,
            Boolean evergreenEnabled,
            Integer evergreenIntervalDays,
            List<Long> channelIds,
            Map<String, String> customCaptionsByPlatform,
            Map<String, List<String>> customMediaByPlatform
    ) {}

    public record GenerateCaptionsRequest(
            String title,
            String summary,
            String linkUrl,
            String tonePreset,
            String language,
            String hookStyle,
            String brief,
            List<String> platforms
    ) {}

    public record PostizAutoConnectResult(
            String dashboardUrl,
            String apiBaseUrl,
            String organizationId,
            String organizationName,
            String ssoAuthToken,
            int syncedChannels
    ) {}

    public record PostizProviderItem(
            String identifier,
            String name,
            String toolTip,
            String editor,
            boolean isExternal,
            List<Integer> analyticsDays
    ) {}

    public record PostizConnectUrlDto(
            String identifier,
            String oauthUrl,
            String ssoAuthToken,
            String organizationId,
            String organizationName,
            String dashboardUrl
    ) {}

    @RegisterForReflection
    public record FeedbackReviseRequest(
            String scope,            // SINGLE_PLATFORM | ALL_PLATFORMS
            List<String> platforms,
            String reviseTarget,     // CONTENT | IMAGE | BOTH
            String feedbackText,
            List<String> reasonTags,
            Map<String, String> currentCaptions,
            String title,
            String summary,
            String linkUrl,
            String tonePreset,
            String language,
            String hookStyle,
            String currentImagePrompt,
            String imageSize,
            String imageStyle
    ) {}

    private final SocialConnectionRepository connRepo;
    private final SocialChannelRepository channelRepo;
    private final SocialShareRuleRepository ruleRepo;
    private final SocialPostRepository postRepo;
    private final SocialPostTargetRepository targetRepo;
    private final PostRepository blogPostRepo;
    private final StoreRepository storeRepo;
    private final PostizClient postizClient;
    private final DirectMetaPublisher directMetaPublisher;
    private final SocialImageAdapterService imageAdapter;
    private final AiImageService aiImageService;
    private final TelegramNotificationService telegramService;
    private final ObjectMapper objectMapper;
    private final String coreHubUrl;
    private final String siteApiKey;
    private final String sitePublicUrl;
    private final String defaultPostizApiUrl;
    private final String aiCaptionModel;
    private final int defaultEvergreenDays;
    private final int defaultFirstCommentDelayMinutes;
    private final HttpClient httpClient;

    @Inject
    public SocialService(
            SocialConnectionRepository connRepo,
            SocialChannelRepository channelRepo,
            SocialShareRuleRepository ruleRepo,
            SocialPostRepository postRepo,
            SocialPostTargetRepository targetRepo,
            PostRepository blogPostRepo,
            StoreRepository storeRepo,
            PostizClient postizClient,
            DirectMetaPublisher directMetaPublisher,
            SocialImageAdapterService imageAdapter,
            AiImageService aiImageService,
            TelegramNotificationService telegramService,
            ObjectMapper objectMapper,
            @ConfigProperty(name = "app.corehub.base-url") String coreHubUrl,
            @ConfigProperty(name = "app.corehub.site-api-key") Optional<String> siteApiKey,
            @ConfigProperty(name = "app.affiliate.default-fallback-url", defaultValue = "https://heygoodly.com") String sitePublicUrl,
            @ConfigProperty(name = "app.social.postiz-default-api-url", defaultValue = "http://shared-postiz:5000/api/public/v1") String defaultPostizApiUrl,
            @ConfigProperty(name = "app.social.ai-caption-model", defaultValue = "gpt-6-luna") String aiCaptionModel,
            @ConfigProperty(name = "app.social.default-evergreen-days", defaultValue = "21") int defaultEvergreenDays,
            @ConfigProperty(name = "app.social.default-first-comment-delay-minutes", defaultValue = "2") int defaultFirstCommentDelayMinutes
    ) {
        this.connRepo = connRepo;
        this.channelRepo = channelRepo;
        this.ruleRepo = ruleRepo;
        this.postRepo = postRepo;
        this.targetRepo = targetRepo;
        this.blogPostRepo = blogPostRepo;
        this.storeRepo = storeRepo;
        this.postizClient = postizClient;
        this.directMetaPublisher = directMetaPublisher;
        this.imageAdapter = imageAdapter;
        this.aiImageService = aiImageService;
        this.telegramService = telegramService;
        this.objectMapper = objectMapper;
        this.coreHubUrl = coreHubUrl;
        this.siteApiKey = siteApiKey.orElse("");
        this.sitePublicUrl = sitePublicUrl;
        this.defaultPostizApiUrl = defaultPostizApiUrl;
        this.aiCaptionModel = aiCaptionModel;
        this.defaultEvergreenDays = Math.max(3, defaultEvergreenDays);
        this.defaultFirstCommentDelayMinutes = Math.max(0, defaultFirstCommentDelayMinutes);
        this.httpClient = SharedHttpClient.defaultClient();
    }

    // ---- SocialAttributionPort (called by modules/tracking) ----

    /**
     * Batch-summarizes linked social posts per Web Post ID:
     * returns Map<postId, int[]{total, published, scheduled, draft}>.
     */
    public Map<Long, int[]> summarizeSocialStatusByPostIds(List<Long> postIds) {
        if (postIds == null || postIds.isEmpty()) return Map.of();
        Map<Long, int[]> result = new LinkedHashMap<>();
        for (SocialPostEntity sp : postRepo.findBySourceIds(postIds)) {
            if (sp.sourceId == null) continue;
            int[] counts = result.computeIfAbsent(sp.sourceId, k -> new int[4]);
            counts[0]++; // total
            String st = sp.status != null ? sp.status.toUpperCase(java.util.Locale.ROOT) : "";
            if (SocialPostStatus.PUBLISHED.matches(st) || SocialPostStatus.PARTIAL.matches(st)) {
                counts[1]++;
            } else if (SocialPostStatus.SCHEDULED.matches(st)) {
                counts[2]++;
            } else if (SocialPostStatus.DRAFT.matches(st)) {
                counts[3]++;
            }
        }
        return result;
    }

    public PostizAutoConnectResult autoConnectPostizFromCoreHub() {
        if (siteApiKey == null || siteApiKey.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "SITE_KEY_MISSING", "SITE_API_KEY chưa được cấu hình để tự động kết nối Postiz qua Core Hub.");
        }
        try {
            String base = coreHubUrl.replaceAll("/+$", "");
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/social/postiz/sso-connect"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString("{}"))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                String errMsg = "Core Hub Postiz SSO failed (HTTP " + resp.statusCode() + ")";
                try {
                    JsonNode errNode = objectMapper.readTree(resp.body());
                    if (errNode.hasNonNull("message")) errMsg = errNode.get("message").asText();
                } catch (Exception ignored) {}
                throw new AppException(Response.Status.BAD_GATEWAY, "POSTIZ_AUTO_CONNECT_FAILED", errMsg);
            }
            JsonNode data = objectMapper.readTree(resp.body()).path("data");
            String dashboardUrl = data.path("dashboardUrl").asText("");
            String apiBaseUrl = data.path("apiBaseUrl").asText("");
            String orgId = data.path("organizationId").asText("");
            String orgName = data.path("organizationName").asText("");
            String apiKey = data.path("apiKey").asText("");
            String ssoAuthToken = data.path("ssoAuthToken").asText("");

            if (!apiBaseUrl.isBlank() && !apiKey.isBlank()) {
                saveConnection(apiBaseUrl, apiKey, null, null);
            }
            int syncedCount = 0;
            try {
                List<SocialChannelEntity> channels = syncChannels();
                syncedCount = channels != null ? channels.size() : 0;
            } catch (Exception ignored) {
                // Keep connection saved even if Postiz workspace currently has 0 channels
            }
            return new PostizAutoConnectResult(dashboardUrl, apiBaseUrl, orgId, orgName, ssoAuthToken, syncedCount);
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "POSTIZ_AUTO_CONNECT_ERROR", "Không thể tự kết nối Postiz: " + e.getMessage());
        }
    }

    public List<PostizProviderItem> listAvailablePostizProviders() {
        if (siteApiKey == null || siteApiKey.isBlank()) {
            return List.of();
        }
        try {
            String base = coreHubUrl.replaceAll("/+$", "");
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/social/postiz/providers"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return List.of();
            }
            JsonNode arr = objectMapper.readTree(resp.body()).path("data");
            List<PostizProviderItem> out = new ArrayList<>();
            if (arr.isArray()) {
                for (JsonNode n : arr) {
                    String id = n.path("identifier").asText("").trim();
                    if (id.isEmpty()) continue;
                    List<Integer> days = new ArrayList<>();
                    JsonNode dArr = n.path("analyticsDays");
                    if (dArr.isArray()) {
                        for (JsonNode d : dArr) {
                            if (d.isInt()) days.add(d.asInt());
                        }
                    }
                    out.add(new PostizProviderItem(
                            id,
                            n.path("name").asText(id),
                            n.path("toolTip").asText(""),
                            n.path("editor").asText("normal"),
                            n.path("isExternal").asBoolean(false),
                            days
                    ));
                }
            }
            return out;
        } catch (Exception ignored) {
            return List.of();
        }
    }

    public PostizConnectUrlDto requestPostizConnectUrl(String identifier) {
        if (siteApiKey == null || siteApiKey.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "SITE_KEY_MISSING",
                    "SITE_API_KEY chưa được cấu hình để lấy link kết nối OAuth qua Core Hub.");
        }
        try {
            String base = coreHubUrl.replaceAll("/+$", "");
            String payload = objectMapper.writeValueAsString(Map.of("identifier", identifier != null ? identifier : ""));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/social/postiz/connect-url"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                String errMsg = "Không thể khởi tạo OAuth cho nền tảng này (HTTP " + resp.statusCode() + ")";
                try {
                    JsonNode errNode = objectMapper.readTree(resp.body());
                    if (errNode.hasNonNull("message")) errMsg = errNode.get("message").asText();
                } catch (Exception ignored) {}
                throw new AppException(Response.Status.BAD_REQUEST, "POSTIZ_CONNECT_URL_FAILED", errMsg);
            }
            JsonNode data = objectMapper.readTree(resp.body()).path("data");
            return new PostizConnectUrlDto(
                    data.path("identifier").asText(identifier),
                    data.path("oauthUrl").asText(""),
                    data.path("ssoAuthToken").asText(""),
                    data.path("organizationId").asText(""),
                    data.path("organizationName").asText(""),
                    data.path("dashboardUrl").asText("")
            );
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "POSTIZ_CONNECT_URL_ERROR",
                    "Lỗi lấy link OAuth Postiz: " + e.getMessage());
        }
    }
    @Override
    @Transactional
    public void incrementClick(Long socialPostId) {
        SocialPostEntity p = postRepo.findById(socialPostId);
        if (p != null) p.clicksCount += 1;
    }

    @Override
    @Transactional
    public void applyApprovedConversion(Long socialPostId, BigDecimal payout) {
        SocialPostEntity p = postRepo.findById(socialPostId);
        if (p != null) {
            p.conversionsCount += 1;
            p.revenueAmount = p.revenueAmount.add(payout != null ? payout : BigDecimal.ZERO);
        }
    }

    @Override
    @Transactional
    public void revertRejectedConversion(Long socialPostId, BigDecimal payout) {
        SocialPostEntity p = postRepo.findById(socialPostId);
        if (p != null) {
            p.conversionsCount = Math.max(0, p.conversionsCount - 1);
            p.revenueAmount = p.revenueAmount.subtract(payout != null ? payout : BigDecimal.ZERO).max(BigDecimal.ZERO);
        }
    }

    // ---- Overview & Settings ----
    public SocialOverviewDto getOverview() {
        List<SocialChannelEntity> channels = channelRepo.listOrdered();
        long active = channels.stream().filter(c -> c.active && SocialChannelStatus.ACTIVE.matches(c.status)).count();
        long expired = channelRepo.countExpired();
        return new SocialOverviewDto(
                postRepo.count(),
                postRepo.sumClicks(),
                postRepo.sumRevenue(),
                active,
                expired,
                postRepo.sumImpressions(),
                postRepo.sumEngagements(),
                postRepo.topByRevenue(10)
        );
    }

    public SocialConnectionEntity getConnection() {
        return connRepo.findActive().orElse(null);
    }

    @Transactional
    public SocialConnectionEntity saveConnection(String apiBaseUrl, String apiKey, String timezone, List<String> slots) {
        SocialConnectionEntity conn = connRepo.findActive().orElseGet(SocialConnectionEntity::new);
        conn.apiBaseUrl = (apiBaseUrl != null && !apiBaseUrl.isBlank()) ? apiBaseUrl.trim() : defaultPostizApiUrl;
        if (apiKey != null && !apiKey.isBlank()) {
            conn.apiKey = apiKey.trim();
        } else if (conn.id == null) {
            throw new AppException(Response.Status.BAD_REQUEST, "POSTIZ_KEY_REQUIRED", "Postiz API Key is required");
        }
        if (timezone != null && !timezone.isBlank()) conn.defaultTimezone = timezone.trim();
        if (slots != null && !slots.isEmpty()) conn.queueTimeSlots = new ArrayList<>(slots);
        conn.active = true;
        if (conn.id == null) connRepo.persist(conn);
        return conn;
    }

    @Transactional
    public List<SocialChannelEntity> syncChannels() {
        SocialConnectionEntity conn = connRepo.findActive()
                .orElseThrow(() -> new AppException(Response.Status.BAD_REQUEST, "NO_POSTIZ_CONN", "Please configure Postiz connection first"));
        try {
            List<PostizClient.PostizChannel> fetched = postizClient.fetchIntegrations(conn.apiBaseUrl, conn.apiKey);
            java.util.Set<String> fetchedExternalIds = new java.util.HashSet<>();
            for (PostizClient.PostizChannel fc : fetched) {
                if (fc.externalId() != null && !fc.externalId().isBlank()) {
                    fetchedExternalIds.add(fc.externalId());
                }
                SocialChannelEntity ch = channelRepo.findByExternalId(conn.id, fc.externalId())
                        .orElseGet(SocialChannelEntity::new);
                boolean isNew = (ch.id == null);
                ch.connectionId = conn.id;
                ch.externalId = fc.externalId();
                ch.platform = fc.platform();
                ch.name = fc.name();
                ch.handle = fc.handle();
                ch.avatarUrl = fc.avatarUrl();
                if (SocialChannelStatus.DISCONNECTED.matches(ch.status)) {
                    ch.active = true;
                }
                ch.status = SocialChannelStatus.ACTIVE.name();
                if (isNew) {
                    ch.active = true;
                    channelRepo.persist(ch);
                }
            }
            // Mark or clean up Postiz channels that were removed on Postiz (never touch DIRECT_META channels)
            for (SocialChannelEntity existing : channelRepo.listOrdered()) {
                if (directMetaPublisher.isDirectChannel(existing)) {
                    continue;
                }
                if (conn.id.equals(existing.connectionId)
                        && existing.externalId != null
                        && !fetchedExternalIds.contains(existing.externalId)) {
                    existing.status = SocialChannelStatus.DISCONNECTED.name();
                    existing.active = false;
                }
            }
            conn.lastSyncedAt = Instant.now();
            conn.lastStatus = "OK";
            return listChannels();
        } catch (Exception e) {
            conn.lastSyncedAt = Instant.now();
            conn.lastStatus = "ERROR";
            throw new AppException(Response.Status.BAD_GATEWAY, "POSTIZ_SYNC_FAILED", e.getMessage());
        }
    }

    public List<SocialChannelEntity> listChannels() {
        return channelRepo.listOrdered().stream().map(this::sanitizeChannelForView).toList();
    }

    public SocialChannelEntity sanitizeChannelForView(SocialChannelEntity src) {
        if (src == null) return null;
        SocialChannelEntity copy = new SocialChannelEntity();
        copy.id = src.id;
        copy.connectionId = src.connectionId;
        copy.externalId = src.externalId;
        copy.platform = src.platform;
        copy.name = src.name;
        copy.handle = src.handle;
        copy.avatarUrl = src.avatarUrl;
        copy.status = src.status;
        copy.active = src.active;
        copy.defaultAutoShare = src.defaultAutoShare;
        copy.createdAt = src.createdAt;
        copy.updatedAt = src.updatedAt;
        Map<String, Object> safeSettings = new LinkedHashMap<>();
        if (src.platformSettings != null) {
            for (Map.Entry<String, Object> e : src.platformSettings.entrySet()) {
                if ("_encToken".equals(e.getKey()) || "_encRefreshToken".equals(e.getKey()) || "_repliedCommentIds".equals(e.getKey())) continue;
                safeSettings.put(e.getKey(), e.getValue());
            }
        }
        copy.platformSettings = safeSettings;
        return copy;
    }

    @Transactional
    public SocialChannelEntity saveChannelSettings(Long channelId, Map<String, Object> platformSettings) {
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social channel not found");
        Map<String, Object> merged = new LinkedHashMap<>();
        if (ch.platformSettings != null) {
            for (Map.Entry<String, Object> e : ch.platformSettings.entrySet()) {
                if (e.getKey().startsWith("_") || e.getKey().startsWith("autoReply")) {
                    merged.put(e.getKey(), e.getValue());
                }
            }
        }
        if (platformSettings != null) {
            for (Map.Entry<String, Object> e : platformSettings.entrySet()) {
                if (e.getKey() != null && !e.getKey().startsWith("_")) {
                    merged.put(e.getKey(), e.getValue());
                }
            }
        }
        ch.platformSettings = merged;
        return sanitizeChannelForView(ch);
    }

    @Transactional
    public SocialChannelEntity toggleChannelActive(Long channelId, boolean active) {
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social channel not found");
        ch.active = active;
        if (active && SocialChannelStatus.PAUSED.matches(ch.status)) {
            ch.status = SocialChannelStatus.ACTIVE.name();
        } else if (!active && SocialChannelStatus.ACTIVE.matches(ch.status)) {
            ch.status = SocialChannelStatus.PAUSED.name();
        }
        return ch;
    }

    @Transactional
    public void disconnectChannel(Long channelId) {
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social channel not found");
        channelRepo.delete(ch);
    }

    public List<Map<String, Object>> fetchChannelPlatformOptions(Long channelId, String methodName) {
        SocialConnectionEntity conn = connRepo.findActive()
                .orElseThrow(() -> new AppException(Response.Status.BAD_REQUEST, "NO_POSTIZ_CONN", "Please configure Postiz connection first"));
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social channel not found");
        String method = (methodName != null && !methodName.isBlank()) ? methodName : defaultLookupMethodForPlatform(ch.platform);
        if (method == null) return List.of();
        return postizClient.fetchPlatformOptions(conn.apiBaseUrl, conn.apiKey, ch.externalId, method, Map.of());
    }

    public Map<String, Object> findNextSlotForChannel(Long channelId) {
        SocialConnectionEntity conn = connRepo.findActive()
                .orElseThrow(() -> new AppException(Response.Status.BAD_REQUEST, "NO_POSTIZ_CONN", "Please configure Postiz connection first"));
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social channel not found");
        Instant slot = postizClient.findNextSlot(conn.apiBaseUrl, conn.apiKey, ch.externalId);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("channelId", ch.id);
        res.put("platform", ch.platform);
        res.put("nextSlotIso", slot != null ? slot.toString() : Instant.now().plusSeconds(3600).toString());
        res.put("fromPostiz", slot != null);
        return res;
    }

    public Map<String, Object> testChannelConnection(Long channelId) {
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) {
            throw new AppException(Response.Status.NOT_FOUND, "CHANNEL_NOT_FOUND", "Không tìm thấy kênh MXH.");
        }
        return directMetaPublisher.testChannelConnection(ch);
    }

    public Map<String, Object> getChannelAnalytics(Long channelId, int days) {
        SocialConnectionEntity conn = connRepo.findActive()
                .orElseThrow(() -> new AppException(Response.Status.BAD_REQUEST, "NO_POSTIZ_CONN", "Please configure Postiz connection first"));
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social channel not found");
        List<PostizClient.AnalyticsSeries> series = postizClient.fetchChannelAnalytics(conn.apiBaseUrl, conn.apiKey, ch.externalId, days);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("channelId", ch.id);
        res.put("channelName", ch.name);
        res.put("platform", ch.platform);
        res.put("days", days);
        res.put("series", series);
        return res;
    }

    private String defaultLookupMethodForPlatform(String platform) {
        if (platform == null) return null;
        String p = platform.toLowerCase();
        if (p.contains("pinterest")) return "getBoards";
        if (p.contains("reddit")) return "getSubreddits";
        if (p.contains("medium")) return "getPublications";
        if (p.contains("discord")) return "getChannels";
        return null;
    }

    public List<SocialShareRuleEntity> listRules() {
        return ruleRepo.listOrdered();
    }

    @Transactional
    public SocialShareRuleEntity saveRule(SocialShareRuleEntity req) {
        SocialShareRuleEntity r = req.id != null ? ruleRepo.findById(req.id) : new SocialShareRuleEntity();
        if (r == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Share rule not found");
        r.targetType = req.targetType != null ? req.targetType : "ALL";
        r.categoryId = req.categoryId;
        r.autoEnabled = req.autoEnabled;
        r.tonePreset = req.tonePreset != null ? req.tonePreset : "STORY";
        r.firstCommentTemplate = req.firstCommentTemplate;
        r.defaultChannelIds = req.defaultChannelIds != null ? req.defaultChannelIds : new ArrayList<>();
        r.utmCampaign = req.utmCampaign;
        r.useAiCaption = req.useAiCaption;
        if (r.id == null) ruleRepo.persist(r);
        return r;
    }

    // ---- AI Multi-Platform High-Engagement Caption Engine (Social Playbook 2026) ----
    public Map<String, Object> generateFourTones(GenerateCaptionsRequest req) {
        String lang = (req.language() != null && !req.language().isBlank()) ? req.language().trim().toUpperCase() : "EN";
        boolean isVi = "VI".equals(lang) || "VIETNAMESE".equals(lang);
        String tone = (req.tonePreset() != null && !req.tonePreset().isBlank()) ? req.tonePreset().trim().toUpperCase() : "STORY";
        String hookStyle = (req.hookStyle() != null && !req.hookStyle().isBlank()) ? req.hookStyle().trim().toUpperCase() : "AUTO";
        String brief = req.brief() != null ? req.brief().trim() : "";

        List<String> targetPlatforms = new ArrayList<>();
        if (req.platforms() != null && !req.platforms().isEmpty()) {
            for (String p : req.platforms()) {
                if (p != null && !p.isBlank()) {
                    String norm = p.trim().toLowerCase();
                    if (!targetPlatforms.contains(norm)) targetPlatforms.add(norm);
                }
            }
        }
        if (targetPlatforms.isEmpty()) {
            targetPlatforms = SocialDefaults.CORE_PLATFORMS;
        }

        if (siteApiKey == null || siteApiKey.isBlank()) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            String t = req.title() != null ? req.title().trim() : "Featured Review";
            String s = req.summary() != null ? req.summary().trim() : "";
            String link = req.linkUrl() != null ? req.linkUrl().trim() : "";
            for (String p : targetPlatforms) {
                fallback.put(p, buildDeterministicFallbackCaption(p, t, s, isVi));
            }
            fallback.put("first_comment", isVi
                    ? "Xem bài đánh giá chi tiết & mã giảm giá mới nhất tại đây: " + (link.isBlank() ? "{link}" : link)
                    : "Full honest breakdown & verified promo codes here: " + (link.isBlank() ? "{link}" : link));
            fallback.put("source", "fallback");
            return fallback;
        }

        try {
            StringBuilder platformSpec = new StringBuilder();
            for (String p : targetPlatforms) {
                platformSpec.append("- \"").append(p).append("\": ").append(platformPlaybookRule(p)).append("\n");
            }

            String hookGuidance = SocialDefaults.HOOK_INSTRUCTIONS.getOrDefault(
                    hookStyle,
                    "Pick the sharpest scroll-stopping hook for this product (pain point, surprising test detail, or honest verdict)."
            );

            String toneGuidance = SocialDefaults.TONE_INSTRUCTIONS.getOrDefault(
                    tone,
                    "Authentic first-person storyteller: warm, relatable, honest pros + 1 subtle caveat for credibility."
            );

            String systemPrompt = """
                    You are an elite US social media growth strategist & affiliate copywriter (2026 algorithm specialist).
                    Return ONLY a valid JSON object containing the exact platform keys requested PLUS "first_comment".

                    LANGUAGE REQUIREMENT:
                    - Write 100%% in %s. Sound like a sharp, trustworthy human creator — NEVER like a corporate brochure or generic AI.

                    STRICT ANTI-AI-SLOP RULES (MANDATORY):
                    - NEVER use clichés: "In today's fast-paced world", "Are you looking for", "Discover the ultimate", "Game-changer", "Elevate your", "Dive into", "Unlock", "Look no further", "Revolutionize", "Seamless", "Trong thế giới hiện đại".
                    - Use at most 2-4 purposeful emojis per post (never spam emojis on every line).
                    - Line 1 MUST be a scroll-stopping hook (<=105 chars) that makes people tap "See more" or stop scrolling.
                    - Use short 1-2 sentence paragraphs with blank lines between them so mobile feeds look airy and scannable.
                    - Ground every post in concrete details from the Title, Summary, and Brief (mention real savings/promo code if provided).
                    - NEVER put raw http/https URLs in the main captions of Facebook, Instagram, Threads, or TikTok (algorithms throttle outbound links). Keep the link ONLY inside "first_comment" using {link}.

                    HOOK & TONE DIRECTION:
                    - Hook Strategy (%s): %s
                    - Voice / Tone (%s): %s

                    PLATFORM PLAYBOOK (exact JSON keys to return):
                    %s- "first_comment": A compelling 1-2 line pinned comment that invites the click (mentioning full review / verified discount) and ends with {link}.
                    """.formatted(
                    isVi ? "natural Vietnamese (tiếng Việt tự nhiên, sắc sảo, không dịch máy)" : "natural US English (conversational, crisp, native American buyer voice)",
                    hookStyle, hookGuidance,
                    tone, toneGuidance,
                    platformSpec.toString()
            );

            StringBuilder userPrompt = new StringBuilder();
            userPrompt.append("Title: ").append(req.title() != null ? req.title() : "").append("\n");
            if (req.summary() != null && !req.summary().isBlank()) {
                userPrompt.append("Summary / Key Facts: ").append(req.summary()).append("\n");
            }
            if (!brief.isBlank()) {
                userPrompt.append("Extra Brief / Promo Code / Selling Points: ").append(brief).append("\n");
            }
            if (req.linkUrl() != null && !req.linkUrl().isBlank()) {
                userPrompt.append("Destination URL (for context only, put {link} in first_comment): ").append(req.linkUrl()).append("\n");
            }

            Map<String, Object> payload = Map.of(
                    "model", aiCaptionModel,
                    "reasoning_effort", "none",
                    "response_format", Map.of("type", "json_object"),
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", userPrompt.toString())
                    )
            );
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl.replaceAll("/+$", "") + "/chat/completions"))
                    .timeout(Duration.ofSeconds(45))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("X-Action-Tag", "social_4_tones")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();
            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 402) {
                throw new AppException(Response.Status.PAYMENT_REQUIRED, "OUT_OF_CREDITS", "Hết hạn mức Credit AI trên Core Hub");
            }
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new AppException(Response.Status.BAD_GATEWAY, "AI_CAPTION_FAILED", "Core Hub HTTP " + resp.statusCode());
            }
            JsonNode root = objectMapper.readTree(resp.body());
            String content = root.path("choices").path(0).path("message").path("content").asText("{}").trim();
            if (content.startsWith("```")) {
                content = content.replaceFirst("^```(?:json)?\\s*", "").replaceFirst("\\s*```$", "").trim();
            }
            int firstBrace = content.indexOf('{');
            int lastBrace = content.lastIndexOf('}');
            if (firstBrace >= 0 && lastBrace > firstBrace) {
                content = content.substring(firstBrace, lastBrace + 1);
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> parsed = objectMapper.readValue(content, Map.class);

            // Post-process: sanitize raw URLs from no-link feeds & normalize whitespace
            for (String p : targetPlatforms) {
                Object rawVal = parsed.get(p);
                if (rawVal instanceof String str && !str.isBlank()) {
                    parsed.put(p, sanitizeSocialCaption(p, str));
                }
            }
            if (parsed.get("first_comment") instanceof String fc && !fc.isBlank()) {
                String cleanFc = fc.trim();
                if (req.linkUrl() != null && !req.linkUrl().isBlank() && !cleanFc.contains("{link}") && !cleanFc.contains("http")) {
                    cleanFc = cleanFc + " {link}";
                }
                parsed.put("first_comment", cleanFc);
            }
            parsed.put("creditsCharged", resp.headers().firstValue("X-Credits-Charged").orElse("0"));
            parsed.put("creditsRemaining", resp.headers().firstValue("X-Credits-Remaining").orElse("0"));
            return parsed;
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "AI_CAPTION_FAILED", e.getMessage());
        }
    }

    public Map<String, Object> reviseWithFeedback(FeedbackReviseRequest req) {
        if (req == null) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_REQUEST", "Feedback request is required.");
        }
        String feedback = req.feedbackText() != null ? req.feedbackText().trim() : "";
        List<String> tags = req.reasonTags() != null ? req.reasonTags() : List.of();
        if (feedback.isBlank() && tags.isEmpty()) {
            throw new AppException(Response.Status.BAD_REQUEST, "FEEDBACK_REQUIRED", "Vui lòng chọn lý do hoặc nhập yêu cầu chỉnh sửa cho AI.");
        }

        String reviseTarget = req.reviseTarget() != null ? req.reviseTarget().trim().toUpperCase(Locale.ROOT) : SocialDefaults.REVISE_CONTENT;
        List<String> targetPlatforms = (req.platforms() != null && !req.platforms().isEmpty())
                ? req.platforms().stream().map(p -> p.trim().toLowerCase(Locale.ROOT)).filter(s -> !s.isBlank()).distinct().toList()
                : SocialDefaults.DEFAULT_TEXT_PLATFORMS;

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("scope", req.scope() != null ? req.scope() : (targetPlatforms.size() == 1 ? "SINGLE_PLATFORM" : "ALL_PLATFORMS"));
        out.put("platforms", targetPlatforms);
        out.put("reviseTarget", reviseTarget);

        StringBuilder fbContext = new StringBuilder();
        fbContext.append("CLIENT REVISION FEEDBACK (MUST FOLLOW STRICTLY): ");
        if (!tags.isEmpty()) {
            fbContext.append("[Issues: ").append(String.join(", ", tags)).append("] ");
        }
        if (!feedback.isBlank()) {
            fbContext.append(feedback);
        }
        if (req.currentCaptions() != null && !req.currentCaptions().isEmpty()) {
            fbContext.append("\nPREVIOUS DRAFT TO IMPROVE:");
            for (String p : targetPlatforms) {
                String prev = req.currentCaptions().get(p);
                if (prev != null && !prev.isBlank()) {
                    fbContext.append("\n- ").append(p).append(": ").append(prev.length() > 350 ? prev.substring(0, 350) : prev);
                }
            }
        }

        int totalCredits = 0;
        if (SocialDefaults.REVISE_CONTENT.equals(reviseTarget) || SocialDefaults.REVISE_BOTH.equals(reviseTarget)) {
            GenerateCaptionsRequest capReq = new GenerateCaptionsRequest(
                    req.title(),
                    req.summary(),
                    req.linkUrl(),
                    req.tonePreset() != null && !req.tonePreset().isBlank() ? req.tonePreset() : "AIDA_CONCISE",
                    req.language(),
                    req.hookStyle(),
                    fbContext.toString(),
                    targetPlatforms
            );
            Map<String, Object> capRes = generateFourTones(capReq);
            out.put("captions", capRes);
            try {
                totalCredits += Integer.parseInt(String.valueOf(capRes.getOrDefault("creditsCharged", "0")));
            } catch (Exception ignored) {}
        }

        if (SocialDefaults.REVISE_IMAGE.equals(reviseTarget) || SocialDefaults.REVISE_BOTH.equals(reviseTarget)) {
            String baseImgPrompt = (req.currentImagePrompt() != null && !req.currentImagePrompt().isBlank())
                    ? req.currentImagePrompt().trim()
                    : (req.title() != null ? req.title().trim() : "Product promotion visual");
            String revisedImgPrompt = baseImgPrompt + ". Revision instructions: "
                    + (!tags.isEmpty() ? String.join(", ", tags) + ". " : "")
                    + feedback;
            String defaultSize = (targetPlatforms.size() == 1 && (targetPlatforms.contains("tiktok") || targetPlatforms.contains("pinterest")))
                    ? "1024x1536"
                    : "1024x1024";
            String imgSize = (req.imageSize() != null && !req.imageSize().isBlank()) ? req.imageSize() : defaultSize;
            String imgStyle = (req.imageStyle() != null && !req.imageStyle().isBlank()) ? req.imageStyle() : "AD_DESIGN";

            AiImageService.GenerateImageResponse imgRes = aiImageService.generateAndStoreImage(
                    new AiImageService.GenerateImageRequest(
                            revisedImgPrompt,
                            imgSize,
                            imgStyle,
                            "BRIGHT",
                            "",
                            req.title()
                    )
            );
            out.put("image", imgRes);
            totalCredits += imgRes.creditsCharged();
        }

        out.put("creditsCharged", totalCredits);
        return out;
    }

    private String platformPlaybookRule(String platform) {
        String p = platform == null ? "" : platform.toLowerCase();
        if (p.contains("facebook")) {
            return "450-850 chars. Line 1 <=105 chars hook before 'See more'. 3-4 short airy paragraphs with clean line breaks & ✓/→ bullets highlighting real buyer value + 1 honest caveat. End with a conversation question + point to the first comment for the link. Max 0-2 hashtags. NO raw URL.";
        }
        if (p.contains("instagram")) {
            return "300-650 chars. Line 1 <=100 chars benefit hook. 3 ultra-scannable value bullets people want to SAVE. End with 'Save this before you buy 🔖' + bio/comment CTA. Separate 5-8 targeted niche hashtags at the very bottom after a blank line. NO raw URL.";
        }
        if (p.contains("threads")) {
            return "160-360 chars (strictly <480). Ultra-human casual hot take or surprising takeaway that sparks replies/debate. End with a short 1-line question. Max 0-1 hashtag. NO raw URL.";
        }
        if (p.contains("tiktok")) {
            return "120-280 chars. Punchy 3-second hook ('POV:', 'Stop buying X before knowing this:', or '30-day honest verdict:'), 2-3 snappy search-keyword lines, save/comment CTA, and 4-6 high-intent TikTok search hashtags. NO raw URL.";
        }
        if (p.equals("x") || p.contains("twitter") || p.contains("bluesky")) {
            return "140-255 chars (strictly <=260). Sharp 1-line insight + 2 ultra-short takeaways. Max 1-2 hashtags. NO raw URL (link goes in reply).";
        }
        if (p.contains("pinterest")) {
            return "200-420 chars. Search-SEO Pin description with primary buyer keyword in the first 60 chars, clear benefit, Save/Click CTA, and 3-5 descriptive hashtags.";
        }
        if (p.contains("linkedin")) {
            return "500-950 chars. Insightful professional breakdown: punchy 1-line hook, 3 short paragraphs on ROI/quality/productivity, thoughtful closing question. 3-4 industry hashtags. NO raw URL.";
        }
        if (p.contains("youtube")) {
            return "300-700 chars. Line 1 <=90 chars searchable YouTube title hook. Follow with concise buyer breakdown, key pros/cons, and 3 targeted hashtags.";
        }
        if (p.contains("reddit")) {
            return "250-650 chars. Authentic community tone — zero hype or salesy buzzwords. Share practical hands-on observations, 1 honest drawback, and invite real user feedback. NO hashtags.";
        }
        if (p.contains("telegram") || p.contains("discord")) {
            return "160-380 chars. Crisp Deal Alert format: bold headline, discount/value highlight, 2 quick bullet points, and clear CTA.";
        }
        if (p.contains("mastodon")) {
            return "180-420 chars (strictly <480). Conversational, transparent takeaway + 2-3 niche hashtags.";
        }
        if (p.contains("medium") || p.contains("devto") || p.contains("hashnode") || p.contains("wordpress")) {
            return "400-850 chars. Editorial intro with a compelling headline on line 1, structured value summary, and CTA to read the full breakdown.";
        }
        return "250-550 chars. Scroll-stopping line 1 hook, 2-3 scannable buyer takeaways, clear engagement CTA, 2-4 relevant hashtags. NO raw URL.";
    }

    private String sanitizeSocialCaption(String platform, String caption) {
        String cleaned = caption.replace("\r\n", "\n").replaceAll("\n{3,}", "\n\n").trim();
        String p = platform == null ? "" : platform.toLowerCase();
        if (p.contains("facebook") || p.contains("instagram") || p.contains("threads") || p.contains("tiktok") || p.equals("x") || p.contains("twitter")) {
            cleaned = cleaned.replaceAll("https?://\\S+", "").replaceAll(" {2,}", " ").replaceAll("\n +", "\n").trim();
        }
        return cleaned;
    }

    private static String cleanExcerptText(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String s = raw.trim();
        if (s.startsWith("{") || s.startsWith("```")) {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"excerpt\"\\s*:\\s*\"([^\"]{10,})").matcher(s);
            if (m.find()) return m.group(1).replace("\\\"", "\"").trim();
            return "";
        }
        return s;
    }

    private String buildDeterministicFallbackCaption(String platform, String title, String summary, boolean isVi) {
        String p = platform == null ? "" : platform.toLowerCase();
        String cleanSum = cleanExcerptText(summary);
        String shortSum = cleanSum.length() > 180 ? cleanSum.substring(0, 177) + "..." : cleanSum;
        if (p.contains("threads")) {
            return isVi
                    ? "Thật sự bất ngờ sau khi soi kỹ " + title + " — bạn nào từng dùng rồi thấy đáng tiền không? 👇"
                    : "Honest take after looking closely at " + title + " — worth the hype or skip? Full breakdown in replies 👇";
        }
        if (p.contains("instagram")) {
            return isVi
                    ? title + " — lưu lại trước khi mua 🔖\n\n" + shortSum + "\n\n#review #deals #shoppingtips"
                    : title + " — save this before you buy 🔖\n\n" + shortSum + "\n\n#honestreview #smartshopping #deals #worthit #buyersguide";
        }
        if (p.contains("tiktok")) {
            return isVi
                    ? "POV: Bạn đang cân nhắc " + title + " — xem nhanh 3 điểm cần biết trước khi chốt đơn!\n#review #deals #tips"
                    : "Stop scrolling if you're eyeing " + title + " — here's what actually matters before checkout!\n#review #smartbuy #deals #tiktokmademebuyit";
        }
        return isVi
                ? title + "\n\n" + shortSum + "\n\nBạn đã thử chưa? Xem bài đánh giá & mã ưu đãi ở bình luận đầu tiên 👇"
                : title + "\n\n" + shortSum + "\n\nHave you tried this yet? Full breakdown & verified deals in the first comment 👇";
    }

    // ---- Compose, Queue & Publish ----
    @Transactional
    public SocialPostEntity createPost(CreateSocialPostRequest req) {
        if (req == null || req.baseCaption() == null || req.baseCaption().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "CAPTION_REQUIRED",
                    "Vui lòng nhập nội dung bài đăng Mạng Xã Hội.");
        }
        SocialSourceType sourceType = SocialSourceType.fromString(req.sourceType(), SocialSourceType.MANUAL);
        SocialMediaType mediaType = SocialMediaType.fromString(req.mediaType(), SocialMediaType.IMAGE);
        SocialPublishMode publishMode = SocialPublishMode.fromString(req.publishMode(), SocialPublishMode.QUEUE);

        SocialPostEntity post = new SocialPostEntity();
        post.sourceType = sourceType.name();
        post.sourceId = req.sourceId();
        post.baseCaption = req.baseCaption();
        post.tonePreset = req.tonePreset() != null ? req.tonePreset() : "STORY";
        post.firstComment = req.firstComment();
        post.firstCommentDelayMinutes = req.firstCommentDelayMinutes() != null ? Math.max(0, Math.min(req.firstCommentDelayMinutes(), 60)) : 0;
        post.threadParts = req.threadParts() != null
                ? new ArrayList<>(req.threadParts().stream().filter(s -> s != null && !s.isBlank()).toList())
                : new ArrayList<>();
        post.mediaType = mediaType.name();
        post.mediaUrls = req.mediaUrls() != null
                ? new ArrayList<>(req.mediaUrls().stream().filter(s -> s != null && !s.isBlank()).toList())
                : new ArrayList<>();
        post.linkUrl = req.linkUrl();
        post.publishMode = publishMode.name();
        post.usePostizSlot = Boolean.TRUE.equals(req.usePostizSlot());
        post.evergreenEnabled = Boolean.TRUE.equals(req.evergreenEnabled());
        post.evergreenIntervalDays = req.evergreenIntervalDays() != null
                ? Math.max(3, Math.min(req.evergreenIntervalDays(), 180))
                : defaultEvergreenDays;

        Instant resolvedSchedule = null;
        if (publishMode == SocialPublishMode.SCHEDULE && req.scheduledAt() != null) {
            resolvedSchedule = ensureNonConflictingSchedule(req.scheduledAt());
        } else if (publishMode == SocialPublishMode.NOW) {
            resolvedSchedule = Instant.now();
        } else {
            // QUEUE (both Manual Auto-Queue and AI Auto-Publish): prefer Postiz slot, else configured queueTimeSlots, always collision-free!
            SocialConnectionEntity conn = connRepo.findActive().orElse(null);
            if (post.usePostizSlot && conn != null && req.channelIds() != null && !req.channelIds().isEmpty()) {
                SocialChannelEntity firstCh = channelRepo.findById(req.channelIds().get(0));
                if (firstCh != null) {
                    resolvedSchedule = postizClient.findNextSlot(conn.apiBaseUrl, conn.apiKey, firstCh.externalId);
                }
            }
            if (resolvedSchedule == null) {
                resolvedSchedule = resolveNextFreeQueueSlot(conn);
            } else {
                resolvedSchedule = ensureNonConflictingSchedule(resolvedSchedule);
            }
        }
        if (resolvedSchedule == null) {
            resolvedSchedule = ensureNonConflictingSchedule(Instant.now().plusSeconds(3600));
        }
        post.scheduledAt = resolvedSchedule;
        post.status = (publishMode == SocialPublishMode.DRAFT ? SocialPostStatus.DRAFT : SocialPostStatus.SCHEDULED).name();
        if (post.evergreenEnabled) {
            post.evergreenNextAt = resolvedSchedule.plusSeconds((long) post.evergreenIntervalDays * 86400L);
        }
        postRepo.persist(post);

        boolean isVideo = mediaType == SocialMediaType.VIDEO;
        if (req.channelIds() != null) {
            for (Long chId : req.channelIds()) {
                SocialChannelEntity ch = channelRepo.findById(chId);
                if (ch == null) continue;
                SocialPostTargetEntity target = new SocialPostTargetEntity();
                target.socialPostId = post.id;
                target.channelId = ch.id;
                target.platform = ch.platform;
                String channelKey = "ch:" + ch.id;
                String platformCaption = post.baseCaption;
                if (req.customCaptionsByPlatform() != null) {
                    String cap = req.customCaptionsByPlatform().get(channelKey);
                    if ((cap == null || cap.isBlank()) && ch.platform != null) {
                        cap = req.customCaptionsByPlatform().get(ch.platform.toLowerCase());
                        if (cap == null || cap.isBlank()) cap = req.customCaptionsByPlatform().get(ch.platform);
                    }
                    if (cap != null && !cap.isBlank()) platformCaption = cap;
                }
                target.customCaption = platformCaption;
                target.utmUrl = appendSpId(post.linkUrl, ch.platform, post.id);
                target.customFirstComment = post.firstComment != null && !post.firstComment.isBlank()
                        ? post.firstComment.replace("{link}", target.utmUrl != null ? target.utmUrl : "")
                        : target.utmUrl;
                List<String> effectiveMedia = post.mediaUrls;
                if (req.customMediaByPlatform() != null) {
                    List<String> platCustom = req.customMediaByPlatform().get(channelKey);
                    if ((platCustom == null || platCustom.isEmpty()) && ch.platform != null) {
                        platCustom = req.customMediaByPlatform().get(ch.platform.toLowerCase());
                        if (platCustom == null) platCustom = req.customMediaByPlatform().get(ch.platform);
                    }
                    if (platCustom != null) {
                        List<String> cleaned = platCustom.stream().filter(s -> s != null && !s.isBlank()).toList();
                        if (!cleaned.isEmpty()) effectiveMedia = cleaned;
                    }
                }
                boolean targetIsVideo = isVideo || effectiveMedia.stream().anyMatch(u -> {
                    String lu = u.toLowerCase();
                    return lu.endsWith(".mp4") || lu.endsWith(".mov") || lu.endsWith(".webm");
                });
                target.platformMediaUrls = targetIsVideo
                        ? new ArrayList<>(effectiveMedia)
                        : imageAdapter.adaptMediaForPlatform(ch.platform, effectiveMedia, post.baseCaption);
                target.status = SocialTargetStatus.PENDING.name();
                targetRepo.persist(target);
            }
        }

        if (publishMode == SocialPublishMode.NOW) {
            dispatchPostTargets(post);
        }
        return post;
    }

    /**
     * Auto-share a published blog/review post to all active social channels (with duplicate protection).
     */
    @Transactional
    public void autoSharePostIfNotExists(
            Long postId, String title, String excerpt, String slug, String featuredImage,
            String publishMode, String tonePreset
    ) {
        autoSharePostIfNotExists(postId, title, excerpt, slug, featuredImage, publishMode, tonePreset, null);
    }

    @Transactional
    public void autoSharePostIfNotExists(
            Long postId, String title, String excerpt, String slug, String featuredImage,
            String publishMode, String tonePreset, Map<String, String> customCaptionsByPlatform
    ) {
        autoSharePostIfNotExists(postId, title, excerpt, slug, featuredImage, publishMode, tonePreset, customCaptionsByPlatform, null);
    }

    @Transactional
    public void autoSharePostIfNotExists(
            Long postId, String title, String excerpt, String slug, String featuredImage,
            String publishMode, String tonePreset, Map<String, String> customCaptionsByPlatform,
            java.util.Set<String> allowedPlatforms
    ) {
        autoSharePostIfNotExists(postId, title, excerpt, slug, featuredImage, publishMode, tonePreset, customCaptionsByPlatform, allowedPlatforms, null);
    }

    @Transactional
    public void autoSharePostIfNotExists(
            Long postId, String title, String excerpt, String slug, String featuredImage,
            String publishMode, String tonePreset, Map<String, String> customCaptionsByPlatform,
            java.util.Set<String> allowedPlatforms,
            java.util.Set<Long> allowedChannelIds
    ) {
        if (postId == null) return;
        long existingCount = postRepo.count("sourceType = 'POST' and sourceId = ?1", postId);
        if (existingCount > 0) return;

        List<Long> activeChannelIds = channelRepo.listOrdered().stream()
                .filter(c -> c.active && SocialChannelStatus.ACTIVE.matches(c.status))
                .filter(c -> allowedChannelIds == null || allowedChannelIds.contains(c.id))
                .filter(c -> allowedPlatforms == null || allowedPlatforms.isEmpty()
                        || (c.platform != null && allowedPlatforms.stream().anyMatch(p -> c.platform.toLowerCase().contains(p))))
                .map(c -> c.id)
                .toList();
        if (activeChannelIds.isEmpty()) return;

        String postUrl = resolveSocialDestinationUrl(postId, slug);
        String caption = null;
        if (customCaptionsByPlatform != null && !customCaptionsByPlatform.isEmpty()) {
            caption = customCaptionsByPlatform.get("facebook");
            if (caption == null || caption.isBlank()) {
                caption = customCaptionsByPlatform.values().stream()
                        .filter(v -> v != null && !v.isBlank())
                        .findFirst().orElse(null);
            }
        }
        if (caption == null || caption.isBlank()) {
            caption = (excerpt != null && !excerpt.isBlank()) ? title + "\n\n" + excerpt : title;
        }
        List<String> media = (featuredImage != null && !featuredImage.isBlank()) ? List.of(featuredImage) : List.of();

        createPost(new CreateSocialPostRequest(
                SocialSourceType.POST.name(),
                postId,
                caption,
                tonePreset != null && !tonePreset.isBlank() ? tonePreset : "STORY",
                "Read full review & verified deals here: {link}",
                defaultFirstCommentDelayMinutes,
                List.of(),
                SocialMediaType.IMAGE.name(),
                media,
                postUrl,
                SocialPublishMode.fromString(publishMode, SocialPublishMode.QUEUE).name(),
                null,
                true,
                false,
                defaultEvergreenDays,
                activeChannelIds,
                customCaptionsByPlatform,
                null
        ));
    }

    /**
     * Auto-creates N social posts (1..5) for a newly generated review/news article,
     * rotating editorial angles and automatically spacing each post into the next
     * collision-free time slot (rolling to the next day if all slots today are full).
     * Uses a single-shot LLM batch call for extra variants to save 40-50% AI credits and avoid DB lockups.
     */
    @Transactional
    public int autoSharePostBatch(
            Long postId, String title, String excerpt, String slug, String featuredImage,
            int count, String publishMode, String primaryTone,
            Map<String, String> customCaptionsByPlatform,
            java.util.Set<String> allowedPlatforms,
            java.util.Set<Long> allowedChannelIds
    ) {
        return autoSharePostBatch(
                postId, title, excerpt, slug, featuredImage, count, publishMode, primaryTone,
                customCaptionsByPlatform, allowedPlatforms, allowedChannelIds, null
        );
    }

    @Transactional
    public int autoSharePostBatch(
            Long postId, String title, String excerpt, String slug, String featuredImage,
            int count, String publishMode, String primaryTone,
            Map<String, String> customCaptionsByPlatform,
            java.util.Set<String> allowedPlatforms,
            java.util.Set<Long> allowedChannelIds,
            String seoKeywordContext
    ) {
        if (postId == null) return 0;
        long existingCount = postRepo.count("sourceType = 'POST' and sourceId = ?1", postId);
        if (existingCount > 0) return 0;

        int safeCount = Math.min(5, Math.max(1, count));
        List<Long> activeChannelIds = channelRepo.listOrdered().stream()
                .filter(c -> c.active && SocialChannelStatus.ACTIVE.matches(c.status))
                .filter(c -> allowedChannelIds == null || allowedChannelIds.contains(c.id))
                .filter(c -> allowedPlatforms == null || allowedPlatforms.isEmpty()
                        || (c.platform != null && allowedPlatforms.stream().anyMatch(p -> c.platform.toLowerCase().contains(p))))
                .map(c -> c.id)
                .toList();

        String postUrl = resolveSocialDestinationUrl(postId, slug);
        List<String> media = (featuredImage != null && !featuredImage.isBlank()) ? List.of(featuredImage) : List.of();
        String normalizedMode = (publishMode != null && !publishMode.isBlank()) ? publishMode.trim().toUpperCase() : "QUEUE";

        List<String> toneCycle = new ArrayList<>();
        String firstTone = (primaryTone != null && !primaryTone.isBlank()) ? primaryTone.trim().toUpperCase() : "STORY";
        toneCycle.add(firstTone);
        for (String fallbackTone : SocialDefaults.FALLBACK_TONE_CYCLE) {
            if (!toneCycle.contains(fallbackTone)) toneCycle.add(fallbackTone);
        }

        List<String> activePlatforms = channelRepo.listOrdered().stream()
                .filter(c -> activeChannelIds.contains(c.id) && c.platform != null && !c.platform.isBlank())
                .map(c -> c.platform.trim().toLowerCase())
                .distinct()
                .toList();
        if (activePlatforms.isEmpty()) {
            activePlatforms = SocialDefaults.CORE_PLATFORMS;
        }

        boolean hasInitialSnippets = customCaptionsByPlatform != null && !customCaptionsByPlatform.isEmpty();
        int neededAiVariants = hasInitialSnippets ? Math.max(0, safeCount - 1) : safeCount;
        List<Map<String, String>> batchAiVariants = neededAiVariants > 0
                ? generateBatchSocialVariants(title, excerpt, postUrl, seoKeywordContext, activePlatforms, toneCycle, neededAiVariants, hasInitialSnippets ? 1 : 0)
                : List.of();

        String defaultBaseCaption = null;
        if (hasInitialSnippets) {
            defaultBaseCaption = customCaptionsByPlatform.get("facebook");
            if (defaultBaseCaption == null || defaultBaseCaption.isBlank()) {
                defaultBaseCaption = customCaptionsByPlatform.values().stream()
                        .filter(v -> v != null && !v.isBlank())
                        .findFirst().orElse(null);
            }
        }
        if (defaultBaseCaption == null || defaultBaseCaption.isBlank()) {
            defaultBaseCaption = (excerpt != null && !excerpt.isBlank()) ? title + "\n\n" + excerpt : title;
        }

        int created = 0;
        SocialConnectionEntity conn = getConnection();
        for (int i = 0; i < safeCount; i++) {
            String tone = toneCycle.get(i % toneCycle.size());
            Map<String, String> variantPlatformCaptions = null;
            String variantCaption = defaultBaseCaption;
            String variantFirstComment = (hasInitialSnippets && customCaptionsByPlatform.get("first_comment") != null && !customCaptionsByPlatform.get("first_comment").isBlank())
                    ? customCaptionsByPlatform.get("first_comment")
                    : "Full honest review & verified deals here: {link}";

            if (i == 0 && hasInitialSnippets) {
                variantPlatformCaptions = new LinkedHashMap<>(customCaptionsByPlatform);
                variantPlatformCaptions.remove("first_comment");
            } else {
                int variantIdx = hasInitialSnippets ? (i - 1) : i;
                if (variantIdx >= 0 && variantIdx < batchAiVariants.size()) {
                    Map<String, String> genMap = new LinkedHashMap<>(batchAiVariants.get(variantIdx));
                    String fc = genMap.remove("first_comment");
                    if (fc != null && !fc.isBlank()) variantFirstComment = fc;
                    if (!genMap.isEmpty()) {
                        variantPlatformCaptions = genMap;
                        variantCaption = genMap.getOrDefault("facebook", genMap.values().iterator().next());
                    }
                } else {
                    variantCaption = buildDeterministicFallbackCaption("facebook", title, excerpt != null ? excerpt : "", false);
                }
            }

            if (activeChannelIds.isEmpty() || SocialPublishMode.DRAFT.matches(normalizedMode)) {
                SocialPostEntity draft = new SocialPostEntity();
                draft.sourceType = SocialSourceType.POST.name();
                draft.sourceId = postId;
                draft.baseCaption = variantCaption;
                draft.tonePreset = tone;
                draft.firstComment = variantFirstComment;
                draft.firstCommentDelayMinutes = defaultFirstCommentDelayMinutes;
                draft.mediaType = SocialMediaType.IMAGE.name();
                draft.mediaUrls = new ArrayList<>(media);
                draft.linkUrl = postUrl;
                draft.publishMode = SocialPublishMode.DRAFT.matches(normalizedMode) ? SocialPublishMode.DRAFT.name() : SocialPublishMode.QUEUE.name();
                draft.scheduledAt = SocialPublishMode.DRAFT.matches(normalizedMode) ? null : resolveNextFreeQueueSlot(conn);
                draft.status = SocialPostStatus.DRAFT.name();
                postRepo.persist(draft);
                postRepo.flush();
                created++;
            } else {
                // First post can publish NOW if requested; subsequent posts in batch always QUEUE into next free slots
                SocialPublishMode itemMode = (SocialPublishMode.NOW.matches(normalizedMode) && i == 0)
                        ? SocialPublishMode.NOW
                        : SocialPublishMode.QUEUE;
                createPost(new CreateSocialPostRequest(
                        SocialSourceType.POST.name(),
                        postId,
                        variantCaption,
                        tone,
                        variantFirstComment,
                        defaultFirstCommentDelayMinutes,
                        List.of(),
                        SocialMediaType.IMAGE.name(),
                        media,
                        postUrl,
                        itemMode.name(),
                        null,
                        true,
                        false,
                        defaultEvergreenDays,
                        activeChannelIds,
                        variantPlatformCaptions,
                        null
                ));
                postRepo.flush();
                created++;
            }
        }
        return created;
    }

    /**
     * Single-Shot Batch Social AI Generator: creates N completely distinct Hook/Tone variations
     * across all selected platforms in ONE single LLM call (40-50% cheaper & 3-5x faster than N calls).
     */
    private List<Map<String, String>> generateBatchSocialVariants(
            String title,
            String excerpt,
            String postUrl,
            String seoKeywordContext,
            List<String> targetPlatforms,
            List<String> toneCycle,
            int variantCount,
            int startOffset
    ) {
        List<Map<String, String>> out = new ArrayList<>();
        if (siteApiKey == null || siteApiKey.isBlank() || variantCount <= 0) return out;
        try {
            List<String> hookCycle = SocialDefaults.DEFAULT_HOOK_CYCLE;
            StringBuilder variantSpec = new StringBuilder();
            for (int k = 0; k < variantCount; k++) {
                int idx = startOffset + k;
                variantSpec.append("- Variant ").append(k + 1)
                        .append(": Tone=").append(toneCycle.get(idx % toneCycle.size()))
                        .append(", Hook=").append(hookCycle.get(idx % hookCycle.size()))
                        .append(" (completely distinct opening line & angle)\n");
            }
            StringBuilder platSpec = new StringBuilder();
            for (String p : targetPlatforms) {
                platSpec.append("- \"").append(p).append("\": ").append(platformPlaybookRule(p)).append("\n");
            }

            String systemPrompt = """
                    You are an elite US social media growth & Social Search SEO strategist (2026 algorithm specialist).
                    Return ONLY a valid JSON object: {"variants": [ ... ]} with EXACTLY %d objects.
                    Each object in "variants" MUST contain these exact keys: %s, "first_comment".

                    MANDATORY RULES:
                    - Write 100%% in crisp, natural US English (human creator voice).
                    - STRICT ANTI-AI-SLOP: NEVER use "In today's fast-paced world", "Discover the ultimate", "Game-changer", "Elevate your", "Dive into", "Unlock", "Look no further".
                    - Social Search SEO: Naturally weave the Primary SEO Keyword (and 1-2 LSI terms if provided) into captions & hashtags for TikTok/Instagram/Pinterest/Facebook search discovery.
                    - Line 1 <=105 chars scroll-stopping hook before "See more". Max 2-4 emojis. NO raw http/https URLs in main captions of FB/IG/Threads/TikTok.
                    - "first_comment" MUST be a compelling 1-2 line pinned comment ending with {link}.

                    REQUIRED VARIANTS (every variant must have a totally different hook):
                    %s
                    PLATFORM SPECS:
                    %s
                    """.formatted(
                    variantCount,
                    String.join(", ", targetPlatforms.stream().map(p -> "\"" + p + "\"").toList()),
                    variantSpec.toString(),
                    platSpec.toString()
            );

            StringBuilder userPrompt = new StringBuilder();
            userPrompt.append("Article Title: ").append(title != null ? title : "").append("\n");
            if (excerpt != null && !excerpt.isBlank()) userPrompt.append("Summary: ").append(excerpt).append("\n");
            if (seoKeywordContext != null && !seoKeywordContext.isBlank()) {
                userPrompt.append("SEO Keywords (Primary & LSI for Social Search SEO): ").append(seoKeywordContext).append("\n");
            }
            userPrompt.append("Article Link (use {link} in first_comment): ").append(postUrl).append("\n");

            Map<String, Object> payload = Map.of(
                    "model", aiCaptionModel,
                    "reasoning_effort", "none",
                    "response_format", Map.of("type", "json_object"),
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", userPrompt.toString())
                    )
            );
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl.replaceAll("/+$", "") + "/chat/completions"))
                    .timeout(Duration.ofSeconds(50))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("X-Action-Tag", "social_batch_variants")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();
            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return out;

            String content = objectMapper.readTree(resp.body()).path("choices").path(0).path("message").path("content").asText("{}");
            JsonNode variantsNode = objectMapper.readTree(content).path("variants");
            if (variantsNode.isArray()) {
                for (JsonNode v : variantsNode) {
                    Map<String, String> map = new LinkedHashMap<>();
                    for (String p : targetPlatforms) {
                        String txt = v.path(p).asText("").trim();
                        if (!txt.isBlank()) map.put(p, sanitizeSocialCaption(p, txt));
                    }
                    String fc = v.path("first_comment").asText("").trim();
                    if (!fc.isBlank()) {
                        if (!fc.contains("{link}") && !fc.contains("http")) fc = fc + " {link}";
                        map.put("first_comment", fc);
                    }
                    if (!map.isEmpty()) out.add(map);
                }
            }
        } catch (Exception ignored) {
            // Graceful fallback to deterministic captions if Core Hub is temporarily unavailable
        }
        return out;
    }

    public List<SocialPostEntity> listPosts(String status, int page, int size) {
        return postRepo.listRecent(status, page, Math.min(size, 100));
    }

    public PageResponse<SocialPostWithTargetsDto> listPostsWithTargetsPage(String status, String search, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 200));
        StringBuilder where = new StringBuilder("1 = 1");
        io.quarkus.panache.common.Parameters params = new io.quarkus.panache.common.Parameters();
        if (status != null && !status.isBlank() && !SocialDefaults.FILTER_ALL.equalsIgnoreCase(status)) {
            where.append(" and UPPER(status) = :st");
            params.and("st", status.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (search != null && !search.isBlank()) {
            where.append(" and (LOWER(COALESCE(baseCaption, '')) LIKE :q OR LOWER(COALESCE(linkUrl, '')) LIKE :q)");
            params.and("q", "%" + search.trim().toLowerCase(java.util.Locale.ROOT) + "%");
        }
        var query = postRepo.find(where.toString(), io.quarkus.panache.common.Sort.descending("createdAt"), params);
        long total = query.count();
        List<SocialPostEntity> posts = query.page(io.quarkus.panache.common.Page.of(safePage, safeSize)).list();

        // Batch-fetch all targets in 1 query (0 N+1)
        Map<Long, List<SocialPostTargetEntity>> targetsByPostId = new LinkedHashMap<>();
        if (!posts.isEmpty()) {
            List<Long> postIds = posts.stream().map(p -> p.id).toList();
            for (SocialPostTargetEntity t : targetRepo.list("socialPostId in ?1", postIds)) {
                targetsByPostId.computeIfAbsent(t.socialPostId, k -> new ArrayList<>()).add(t);
            }
        }
        List<SocialPostWithTargetsDto> out = new ArrayList<>(posts.size());
        for (SocialPostEntity p : posts) {
            out.add(new SocialPostWithTargetsDto(p, targetsByPostId.getOrDefault(p.id, List.of())));
        }
        return PageResponse.of(out, safePage, safeSize, total);
    }

    public List<SocialPostWithTargetsDto> listPostsWithTargets(String status, int page, int size) {
        return listPostsWithTargetsPage(status, null, page, size).content();
    }

    @Transactional
    public void deletePost(Long id) {
        SocialConnectionEntity conn = connRepo.findActive().orElse(null);
        for (SocialPostTargetEntity t : targetRepo.listByPostId(id)) {
            if (conn != null && t.externalPostId != null && !t.externalPostId.isBlank()) {
                postizClient.deletePost(conn.apiBaseUrl, conn.apiKey, t.externalPostId);
            }
            targetRepo.delete(t);
        }
        postRepo.deleteById(id);
    }

    /**
     * 2-way sync: pull real post status, releaseURL, and per-post analytics from Postiz into local DB.
     */
    @Transactional
    public Map<String, Object> syncRemoteStatusesAndAnalytics() {
        SocialConnectionEntity conn = connRepo.findActive().orElse(null);
        if (conn == null) {
            return Map.of("syncedTargets", 0, "updatedPosts", 0, "message", "No active Postiz connection");
        }
        Instant now = Instant.now();
        Map<String, PostizClient.RemotePostStatus> remoteMap = postizClient.fetchPostsStatusMap(
                conn.apiBaseUrl, conn.apiKey, now.minusSeconds(30L * 86400L), now.plusSeconds(30L * 86400L)
        );
        List<SocialPostEntity> recent = postRepo.listRecent(null, 0, 60);
        int syncedTargets = 0;
        int updatedPosts = 0;
        for (SocialPostEntity post : recent) {
            List<SocialPostTargetEntity> targets = targetRepo.listByPostId(post.id);
            long totalImpressions = 0L;
            long totalEngagements = 0L;
            boolean postChanged = false;
            int pubCount = 0;
            int failCount = 0;
            for (SocialPostTargetEntity t : targets) {
                if (t.externalPostId != null && remoteMap.containsKey(t.externalPostId)) {
                    PostizClient.RemotePostStatus r = remoteMap.get(t.externalPostId);
                    if (r.releaseUrl() != null && !r.releaseUrl().isBlank() && !r.releaseUrl().equals(t.publishedUrl)) {
                        t.publishedUrl = r.releaseUrl();
                        postChanged = true;
                    }
                    if (SocialTargetStatus.PUBLISHED.matches(r.state())) {
                        t.status = SocialTargetStatus.PUBLISHED.name();
                        if (t.publishedAt == null) t.publishedAt = now;
                        t.errorMessage = null;
                    } else if ("ERROR".equalsIgnoreCase(r.state())) {
                        t.status = SocialTargetStatus.FAILED.name();
                        if (r.error() != null && !r.error().isBlank()) t.errorMessage = r.error();
                    }
                    syncedTargets++;
                }
                if (SocialTargetStatus.PUBLISHED.matches(t.status)) {
                    pubCount++;
                    if (t.externalPostId != null && !t.externalPostId.isBlank()) {
                        Map<String, Long> metrics = postizClient.fetchPostAnalyticsSummary(conn.apiBaseUrl, conn.apiKey, t.externalPostId, 30);
                        for (Map.Entry<String, Long> me : metrics.entrySet()) {
                            String k = me.getKey();
                            if (k.contains("impression") || k.contains("reach") || k.contains("view")) {
                                totalImpressions += me.getValue();
                            } else if (k.contains("like") || k.contains("comment") || k.contains("share") || k.contains("engage") || k.contains("click") || k.contains("save")) {
                                totalEngagements += me.getValue();
                            }
                        }
                    }
                } else if (SocialTargetStatus.FAILED.matches(t.status)) {
                    failCount++;
                }
            }
            if (totalImpressions > post.impressionsCount || totalEngagements > post.engagementsCount) {
                post.impressionsCount = Math.max(post.impressionsCount, totalImpressions);
                post.engagementsCount = Math.max(post.engagementsCount, totalEngagements);
                post.lastAnalyticsSyncAt = now;
                postChanged = true;
            }
            if (!targets.isEmpty()) {
                if (pubCount == targets.size() && !SocialPostStatus.PUBLISHED.matches(post.status)) {
                    post.status = SocialPostStatus.PUBLISHED.name();
                    postChanged = true;
                } else if (pubCount > 0 && failCount > 0 && !SocialPostStatus.PARTIAL.matches(post.status)) {
                    post.status = SocialPostStatus.PARTIAL.name();
                    postChanged = true;
                } else if (failCount == targets.size() && !SocialPostStatus.FAILED.matches(post.status)) {
                    post.status = SocialPostStatus.FAILED.name();
                    postChanged = true;
                }
            }
            if (postChanged) updatedPosts++;
        }
        return Map.of("syncedTargets", syncedTargets, "updatedPosts", updatedPosts);
    }

    @Transactional
    public SocialPostEntity toggleEvergreen(Long id, boolean enabled, Integer intervalDays) {
        SocialPostEntity post = postRepo.findById(id);
        if (post == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social post not found");
        post.evergreenEnabled = enabled;
        if (intervalDays != null) {
            post.evergreenIntervalDays = Math.max(3, Math.min(intervalDays, 180));
        }
        post.evergreenNextAt = enabled
                ? Instant.now().plusSeconds((long) post.evergreenIntervalDays * 86400L)
                : null;
        return post;
    }

    @Transactional
    public SocialPostEntity triggerEvergreenRepostNow(Long id) {
        SocialPostEntity orig = postRepo.findById(id);
        if (orig == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social post not found");
        List<SocialPostTargetEntity> targets = targetRepo.listByPostId(orig.id);
        List<Long> chIds = targets.stream().map(t -> t.channelId).distinct().toList();
        if (chIds.isEmpty()) {
            chIds = channelRepo.listOrdered().stream()
                    .filter(c -> c.active && SocialChannelStatus.ACTIVE.matches(c.status))
                    .map(c -> c.id).toList();
        }
        String freshCaption = rewriteEvergreenCaption(orig.baseCaption, orig.tonePreset);
        SocialPostEntity cloned = createPost(new CreateSocialPostRequest(
                "EVERGREEN",
                orig.id,
                freshCaption,
                orig.tonePreset,
                orig.firstComment,
                orig.firstCommentDelayMinutes,
                orig.threadParts,
                orig.mediaType,
                orig.mediaUrls,
                orig.linkUrl,
                "QUEUE",
                null,
                true,
                false,
                orig.evergreenIntervalDays,
                chIds,
                null,
                null
        ));
        orig.evergreenRepostCount += 1;
        if (orig.evergreenEnabled) {
            orig.evergreenNextAt = Instant.now().plusSeconds((long) orig.evergreenIntervalDays * 86400L);
        }
        return cloned;
    }

    @Transactional
    public int processDueEvergreenReposts() {
        List<SocialPostEntity> due = postRepo.findDueEvergreen(Instant.now());
        int count = 0;
        for (SocialPostEntity orig : due) {
            try {
                triggerEvergreenRepostNow(orig.id);
                count++;
            } catch (Exception ignored) {}
        }
        return count;
    }

    private String rewriteEvergreenCaption(String originalCaption, String tonePreset) {
        if (originalCaption == null || originalCaption.isBlank()) return "";
        if (siteApiKey != null && !siteApiKey.isBlank()) {
            try {
                Map<String, Object> payload = Map.of(
                        "model", aiCaptionModel,
                        "reasoning_effort", "none",
                        "messages", List.of(
                                Map.of("role", "system", "content",
                                        "Rewrite this social post with a fresh, scroll-stopping evergreen angle (completely new <=100-char line-1 hook, airy line breaks, zero AI clichés like 'game-changer'/'discover'/'in today's world', max 3 emojis, NO raw URLs). Preserve the original language and core facts."),
                                Map.of("role", "user", "content", "Tone: " + tonePreset + "\nOriginal:\n" + originalCaption)
                        )
                );
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(coreHubUrl.replaceAll("/+$", "") + "/chat/completions"))
                        .timeout(Duration.ofSeconds(25))
                        .header("Authorization", "Bearer " + siteApiKey)
                        .header("X-Action-Tag", "social_evergreen_rewrite")
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    String text = objectMapper.readTree(resp.body()).path("choices").path(0).path("message").path("content").asText("");
                    if (!text.isBlank()) return text.trim();
                }
            } catch (Exception ignored) {}
        }
        return "Quick reminder: " + originalCaption;
    }

    @Transactional
    public void processDuePosts() {
        List<SocialPostEntity> due = postRepo.findDueScheduled(Instant.now());
        for (SocialPostEntity post : due) {
            dispatchPostTargets(post);
        }
    }

    @Transactional
    public SocialPostEntity retryPost(Long id) {
        SocialPostEntity post = postRepo.findById(id);
        if (post == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Social post not found");

        List<SocialPostTargetEntity> targets = targetRepo.listByPostId(post.id);
        // Self-heal legacy/draft posts that were saved without target channels: attach all currently active channels
        if (targets.isEmpty()) {
            List<SocialChannelEntity> activeChannels = channelRepo.list("active = true");
            if (activeChannels.isEmpty()) {
                throw new AppException(Response.Status.BAD_REQUEST, "NO_ACTIVE_SOCIAL_CHANNEL",
                        "Bài viết chưa có kênh MXH đích và website chưa có kênh MXH nào đang bật. Vào Kênh MXH & Auto-Comment để kết nối trước.");
            }
            for (SocialChannelEntity ch : activeChannels) {
                SocialPostTargetEntity t = new SocialPostTargetEntity();
                t.socialPostId = post.id;
                t.channelId = ch.id;
                t.platform = ch.platform;
                t.customCaption = post.baseCaption;
                t.customFirstComment = post.firstComment;
                t.platformMediaUrls = post.mediaUrls != null ? new ArrayList<>(post.mediaUrls) : new ArrayList<>();
                t.status = SocialTargetStatus.PENDING.name();
                targetRepo.persist(t);
            }
            targetRepo.flush();
        } else {
            // Manual "Đăng" on a SCHEDULED or FAILED post must publish immediately instead of skipping SCHEDULED targets
            for (SocialPostTargetEntity t : targets) {
                if (!SocialTargetStatus.PUBLISHED.matches(t.status)) {
                    t.status = SocialTargetStatus.PENDING.name();
                    t.errorMessage = null;
                }
            }
        }

        post.publishMode = SocialPublishMode.NOW.name();
        dispatchPostTargets(post);
        return post;
    }

    private void dispatchPostTargets(SocialPostEntity post) {
        SocialConnectionEntity conn = connRepo.findActive().orElse(null);
        List<SocialPostTargetEntity> targets = targetRepo.listByPostId(post.id);
        if (targets.isEmpty()) {
            post.status = SocialPostStatus.FAILED.name();
            return;
        }

        int okCount = 0;
        int failCount = 0;
        Map<String, Integer> dispatchedPerPlatform = new LinkedHashMap<>();
        for (SocialPostTargetEntity t : targets) {
            if (SocialTargetStatus.PUBLISHED.matches(t.status) || SocialTargetStatus.SCHEDULED.matches(t.status)) {
                okCount++;
                continue;
            }
            SocialChannelEntity ch = channelRepo.findById(t.channelId);
            if (ch == null) continue;

            String platBucket = normalizePlatformBucket(ch.platform);
            int samePlatformIdx = dispatchedPerPlatform.getOrDefault(platBucket, 0);
            dispatchedPerPlatform.put(platBucket, samePlatformIdx + 1);
            if (samePlatformIdx > 0) {
                // Safe anti-burst stagger between multiple accounts on the same platform
                try {
                    Thread.sleep(3000L);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                }
            }

            if ((t.platformMediaUrls == null || t.platformMediaUrls.isEmpty()) && imageAdapter.requiresMedia(ch.platform)) {
                String fallbackCard = imageAdapter.generateTextCardForPlatform(ch.platform, post.baseCaption);
                if (fallbackCard != null && !fallbackCard.isBlank()) {
                    t.platformMediaUrls = new ArrayList<>(List.of(fallbackCard));
                }
            }

            String captionToSend = varyCaptionForMultiAccount(t.customCaption, samePlatformIdx);

            String scheduledIso = null;
            PostizClient.PublishResult res;
            if (directMetaPublisher.isDirectChannel(ch)) {
                res = directMetaPublisher.publishPost(
                        ch,
                        captionToSend,
                        t.customFirstComment,
                        t.platformMediaUrls
                );
            } else {
                if (conn == null) {
                    res = new PostizClient.PublishResult(false, 400, null, null, "No active Postiz connection", false);
                } else {
                    Map<String, Object> mergedSettings = new LinkedHashMap<>();
                    if (ch.platformSettings != null && !ch.platformSettings.isEmpty()) {
                        mergedSettings.putAll(ch.platformSettings);
                    }
                    String platLower = ch.platform != null ? ch.platform.toLowerCase() : "";
                    if ((platLower.contains("pinterest") || platLower.contains("reddit")) && t.utmUrl != null && !t.utmUrl.isBlank()) {
                        mergedSettings.putIfAbsent("link", t.utmUrl);
                    }
                    if ((platLower.contains("youtube") || platLower.contains("pinterest") || platLower.contains("reddit") || platLower.contains("medium") || platLower.contains("devto"))
                            && post.baseCaption != null && !post.baseCaption.isBlank()) {
                        String firstLine = post.baseCaption.replace("\r\n", "\n").split("\n")[0].trim();
                        if (!firstLine.isBlank()) {
                            mergedSettings.putIfAbsent("title", firstLine.length() > 95 ? firstLine.substring(0, 92) + "..." : firstLine);
                        }
                    }
                    if (post.usePostizSlot && !SocialPublishMode.NOW.matches(post.publishMode)) {
                        Instant slot = postizClient.findNextSlot(conn.apiBaseUrl, conn.apiKey, ch.externalId);
                        if (slot != null) scheduledIso = slot.toString();
                    }
                    res = postizClient.publishPost(
                            conn.apiBaseUrl,
                            conn.apiKey,
                            ch.externalId,
                            ch.platform,
                            t.customCaption,
                            t.customFirstComment,
                            post.firstCommentDelayMinutes,
                            post.threadParts,
                            t.platformMediaUrls,
                            scheduledIso,
                            mergedSettings
                    );
                }
            }
            if (res.ok()) {
                t.status = (scheduledIso != null ? SocialTargetStatus.SCHEDULED : SocialTargetStatus.PUBLISHED).name();
                t.externalPostId = res.externalPostId();
                if (res.releaseUrl() != null && !res.releaseUrl().isBlank()) {
                    t.publishedUrl = res.releaseUrl();
                }
                if (scheduledIso == null) t.publishedAt = Instant.now();
                t.errorMessage = null;
                okCount++;
            } else {
                t.status = SocialTargetStatus.FAILED.name();
                t.retryCount += 1;
                t.errorMessage = res.errorMessage();
                if (res.authExpired()) {
                    ch.status = SocialChannelStatus.EXPIRED.name();
                    telegramService.notifySocialChannelExpired(ch.id, ch.name, ch.platform);
                }
                failCount++;
            }
        }

        if (okCount > 0 && failCount == 0) {
            post.status = SocialPostStatus.PUBLISHED.name();
            telegramService.notifySocialPostResult(post.id, "PUBLISHED", post.baseCaption,
                    "Đã đăng thành công lên " + okCount + " kênh.", true);
        } else if (okCount > 0) {
            post.status = SocialPostStatus.PARTIAL.name();
            telegramService.notifySocialPostResult(post.id, "PARTIAL", post.baseCaption,
                    okCount + " kênh thành công, " + failCount + " kênh lỗi.", false);
        } else {
            post.status = SocialPostStatus.FAILED.name();
            String firstErr = targets.stream().map(t -> t.errorMessage).filter(m -> m != null && !m.isBlank()).findFirst().orElse("Unknown error");
            telegramService.notifySocialPostResult(post.id, "FAILED", post.baseCaption, firstErr, false);
        }

        if (okCount > 0) {
            scheduleDelayedReleaseUrlSync();
        }
    }

    /**
     * Postiz publishes asynchronously via Temporal (~3-12s), so releaseURL appears shortly after POST /posts.
     * Trigger two lightweight background syncs to pull live social post URLs automatically.
     */
    private void scheduleDelayedReleaseUrlSync() {
        Thread.startVirtualThread(() -> {
            for (long waitMs : new long[]{6000L, 12000L}) {
                try {
                    Thread.sleep(waitMs);
                    syncRemoteStatusesAndAnalytics();
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    return;
                } catch (Exception ignored) {
                    // Best-effort background refresh
                }
            }
        });
    }

    /**
     * Ensures no two SCHEDULED posts collide within ±30 minutes.
     * If a collision exists, automatically rolls forward +24h (same time next day) until free.
     */
    private Instant ensureNonConflictingSchedule(Instant desired) {
        if (desired == null) return null;
        List<Instant> occupied = postRepo.list("status = ?1 and scheduledAt >= ?2",
                        SocialPostStatus.SCHEDULED.name(), Instant.now().minusSeconds(3600))
                .stream()
                .map(p -> p.scheduledAt)
                .filter(java.util.Objects::nonNull)
                .toList();
        Instant candidate = desired;
        for (int day = 0; day < 60; day++) {
            final Instant check = candidate;
            boolean conflict = occupied.stream()
                    .anyMatch(occ -> Math.abs(occ.getEpochSecond() - check.getEpochSecond()) < 1800L);
            if (!conflict) {
                return candidate;
            }
            candidate = candidate.plusSeconds(86400L);
        }
        return candidate;
    }

    /**
     * Resolves the next collision-free slot from the site's configured queueTimeSlots (e.g. 09:00, 13:00, 20:00).
     * Used by both Manual Auto-Queue and AI Automation Auto-Post flows.
     */
    private Instant resolveNextFreeQueueSlot(SocialConnectionEntity conn) {
        List<String> slots = (conn != null && conn.queueTimeSlots != null && !conn.queueTimeSlots.isEmpty())
                ? conn.queueTimeSlots.stream().filter(s -> s != null && s.matches("^\\d{2}:\\d{2}$")).sorted().toList()
                : SocialDefaults.DEFAULT_QUEUE_SLOTS;
        if (slots.isEmpty()) slots = SocialDefaults.DEFAULT_QUEUE_SLOTS;

        java.time.ZoneId zone;
        try {
            zone = (conn != null && conn.defaultTimezone != null && !conn.defaultTimezone.isBlank())
                    ? java.time.ZoneId.of(conn.defaultTimezone.trim())
                    : java.time.ZoneOffset.UTC;
        } catch (Exception ignored) {
            zone = java.time.ZoneOffset.UTC;
        }

        Instant minFuture = Instant.now().plusSeconds(180);
        List<Instant> occupied = postRepo.list("status = ?1 and scheduledAt >= ?2",
                        SocialPostStatus.SCHEDULED.name(), Instant.now().minusSeconds(3600))
                .stream()
                .map(p -> p.scheduledAt)
                .filter(java.util.Objects::nonNull)
                .toList();

        java.time.LocalDate today = java.time.LocalDate.now(zone);
        for (int dayOffset = 0; dayOffset < 60; dayOffset++) {
            java.time.LocalDate d = today.plusDays(dayOffset);
            for (String slot : slots) {
                String[] parts = slot.split(":");
                java.time.LocalTime lt = java.time.LocalTime.of(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]));
                Instant cand = java.time.ZonedDateTime.of(d, lt, zone).toInstant();
                if (cand.isBefore(minFuture)) continue;
                boolean conflict = occupied.stream()
                        .anyMatch(occ -> Math.abs(occ.getEpochSecond() - cand.getEpochSecond()) < 1800L);
                if (!conflict) {
                    return cand;
                }
            }
        }
        return ensureNonConflictingSchedule(Instant.now().plusSeconds(3600));
    }

    /**
     * Resolves the destination URL for auto-published social posts:
     * - If the article is linked to a Partner Store with an affiliate/destination URL,
     *   routes through Smart Bridge `/r/{storeSlug}` so visitors get tracked (S2S click_id +
     *   Meta/TikTok Pixel & CAPI ViewContent + Social attribution) and redirected straight to Partner.
     * - Otherwise falls back to the article URL `/posts/{slug}`.
     */
    private String resolveSocialDestinationUrl(Long postId, String postSlug) {
        String base = sitePublicUrl.endsWith("/") ? sitePublicUrl.substring(0, sitePublicUrl.length() - 1) : sitePublicUrl;
        if (postId != null) {
            PostEntity blogPost = blogPostRepo.findById(postId);
            if (blogPost != null && blogPost.storeId != null) {
                StoreEntity st = storeRepo.findById(blogPost.storeId);
                if (st != null && st.slug != null && !st.slug.isBlank()) {
                    boolean hasPartnerUrl = (st.afWebsite != null && !st.afWebsite.isBlank())
                            || (st.displayDomain != null && !st.displayDomain.isBlank());
                    if (hasPartnerUrl) {
                        return base + "/r/" + st.slug.trim();
                    }
                }
            }
        }
        return (postSlug != null && !postSlug.isBlank()) ? base + "/posts/" + postSlug : base;
    }

    private String appendSpId(String url, String platform, Long socialPostId) {
        if (url == null || url.isBlank()) return null;
        String sep = url.contains("?") ? "&" : "?";
        return url + sep + "utm_source=" + platform + "&utm_medium=social&sp_id=" + socialPostId;
    }

    private String normalizePlatformBucket(String platform) {
        return SocialPlatform.normalizeBucket(platform);
    }

    /**
     * Zero-token subtle variation for 2nd/3rd/4th account on the same platform so Meta/TikTok
     * do not receive 100% byte-identical captions in the same dispatch burst.
     */
    private String varyCaptionForMultiAccount(String caption, int samePlatformIdx) {
        if (samePlatformIdx <= 0 || caption == null || caption.isBlank()) {
            return caption;
        }
        String trimmed = caption.trim();
        String[] prefixes = { "✨ ", "📌 ", "🔥 ", "💡 " };
        String prefix = prefixes[(samePlatformIdx - 1) % prefixes.length];
        if (trimmed.startsWith(prefix.trim())) {
            return trimmed + "\n.";
        }
        return prefix + trimmed;
    }
}
