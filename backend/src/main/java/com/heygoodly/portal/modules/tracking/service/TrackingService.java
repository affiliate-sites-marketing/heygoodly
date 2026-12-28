package com.heygoodly.portal.modules.tracking.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.setting.entity.SystemSettingEntity;
import com.heygoodly.portal.modules.setting.repository.SystemSettingRepository;
import com.heygoodly.portal.modules.setting.service.TelegramNotificationService;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.tracking.entity.AdPixelEntity;
import com.heygoodly.portal.modules.tracking.entity.AffiliateConversionEntity;
import com.heygoodly.portal.modules.tracking.entity.AffiliateTrackingClickEntity;
import com.heygoodly.portal.modules.tracking.enums.CapiStatus;
import com.heygoodly.portal.modules.tracking.enums.ConversionOrderStatus;
import com.heygoodly.portal.modules.social.enums.SocialDefaults;
import com.heygoodly.portal.modules.tracking.repository.AdPixelRepository;
import com.heygoodly.portal.modules.tracking.repository.AffiliateConversionRepository;
import com.heygoodly.portal.modules.tracking.repository.AffiliateTrackingClickRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@ApplicationScoped
public class TrackingService {

    public static final String PIXEL_CATEGORY_MAP_KEY = "ad_pixel_category_map";
    private static final Pattern LANDING_CAT_PATTERN = Pattern.compile("[?&]_hg_cat=(\\d+)");

    public record PixelDto(
            Long id, String platform, String name, String pixelId, String testEventCode,
            String scope, Long storeId, List<Long> categoryIds, String filterMode, String clickEventName,
            String conversionEventName, boolean active, Instant createdAt
    ) {}

    public record PixelRequest(
            String platform, String name, String pixelId, String accessToken, String testEventCode,
            String scope, Long storeId, List<Long> categoryIds, String filterMode, String clickEventName,
            String conversionEventName, boolean active
    ) {}

    public record TrackingOverviewDto(
            long clicksLast24h,
            long totalClicks,
            long totalConversions,
            BigDecimal approvedPayoutUsd,
            long capiSentCount,
            long capiFailedCount,
            long lpTotalLast24h,
            long lpBrokenLast24h,
            boolean brokenTrackingAlert
    ) {}

    private final AdPixelRepository pixelRepo;
    private final AffiliateTrackingClickRepository clickRepo;
    private final AffiliateConversionRepository conversionRepo;
    private final StoreRepository storeRepo;
    private final OfferRepository offerRepo;
    private final SystemSettingRepository settingRepo;
    private final ObjectMapper objectMapper;
    private final MetaCapiClient metaCapiClient;
    private final TikTokEapiClient tikTokEapiClient;
    private final Instance<SocialAttributionPort> socialAttribution;
    private final TelegramNotificationService telegramService;
    private final String postbackSecret;
    private final String siteUrl;

    @Inject
    public TrackingService(
            AdPixelRepository pixelRepo,
            AffiliateTrackingClickRepository clickRepo,
            AffiliateConversionRepository conversionRepo,
            StoreRepository storeRepo,
            OfferRepository offerRepo,
            SystemSettingRepository settingRepo,
            ObjectMapper objectMapper,
            MetaCapiClient metaCapiClient,
            TikTokEapiClient tikTokEapiClient,
            Instance<SocialAttributionPort> socialAttribution,
            TelegramNotificationService telegramService,
            @ConfigProperty(name = "app.tracking.postback-secret") String postbackSecret,
            @ConfigProperty(name = "app.site.url") String siteUrl
    ) {
        this.pixelRepo = pixelRepo;
        this.clickRepo = clickRepo;
        this.conversionRepo = conversionRepo;
        this.storeRepo = storeRepo;
        this.offerRepo = offerRepo;
        this.settingRepo = settingRepo;
        this.objectMapper = objectMapper;
        this.metaCapiClient = metaCapiClient;
        this.tikTokEapiClient = tikTokEapiClient;
        this.socialAttribution = socialAttribution;
        this.telegramService = telegramService;
        this.postbackSecret = postbackSecret;
        this.siteUrl = siteUrl;
    }

    @Transactional
    public String recordViewOrClick(
            Long socialPostId, Long storeId, Long offerId, String sourceDomain,
            boolean isLandingPage, String utmSource, String utmMedium, String utmCampaign,
            String utmContent, String fbclid, String fbc, String fbp, String ttclid,
            String clientIp, String userAgent, String landingUrl
    ) {
        return recordViewOrClick(
                socialPostId, storeId, offerId, null, sourceDomain,
                isLandingPage, utmSource, utmMedium, utmCampaign,
                utmContent, fbclid, fbc, fbp, ttclid,
                clientIp, userAgent, landingUrl
        );
    }

    @Transactional
    public String recordViewOrClick(
            Long socialPostId, Long storeId, Long offerId, Long explicitCategoryId, String sourceDomain,
            boolean isLandingPage, String utmSource, String utmMedium, String utmCampaign,
            String utmContent, String fbclid, String fbc, String fbp, String ttclid,
            String clientIp, String userAgent, String landingUrl
    ) {
        Long resolvedCategoryId = resolveCategoryId(storeId, offerId, explicitCategoryId, landingUrl);
        String persistedLandingUrl = landingUrl;
        if (storeId == null && resolvedCategoryId != null && persistedLandingUrl != null && !persistedLandingUrl.isBlank()
                && !persistedLandingUrl.contains("_hg_cat=")) {
            persistedLandingUrl = persistedLandingUrl + (persistedLandingUrl.contains("?") ? "&" : "?") + "_hg_cat=" + resolvedCategoryId;
        }

        String clickId = "clk_" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        AffiliateTrackingClickEntity click = new AffiliateTrackingClickEntity();
        click.clickId = clickId;
        click.socialPostId = socialPostId;
        click.storeId = storeId;
        click.offerId = offerId;
        click.sourceDomain = sourceDomain;
        click.landingPage = isLandingPage || (sourceDomain != null && sourceDomain.toLowerCase().startsWith("lp."));
        click.platform = detectPlatform(fbclid, ttclid, utmSource);
        click.utmSource = utmSource;
        click.utmMedium = utmMedium;
        click.utmCampaign = utmCampaign;
        click.utmContent = utmContent;
        click.fbclid = fbclid;
        click.fbc = fbc;
        click.fbp = fbp;
        click.ttclid = ttclid;
        click.clientIp = clientIp;
        click.userAgent = userAgent;
        click.landingUrl = persistedLandingUrl;
        clickRepo.persist(click);

        if (socialPostId != null && socialAttribution.isResolvable()) {
            socialAttribution.get().incrementClick(socialPostId);
        }

        // Async fire click/view CAPI event routed to matching STORE -> CATEGORY -> GLOBAL pixel
        boolean hasMetaSignal = (fbclid != null && !fbclid.isBlank()) || (fbc != null && !fbc.isBlank()) || (fbp != null && !fbp.isBlank());
        boolean hasTikTokSignal = ttclid != null && !ttclid.isBlank();
        if (hasMetaSignal || hasTikTokSignal) {
            String targetPlatform = hasTikTokSignal ? "TIKTOK" : "META";
            AdPixelEntity pixel = resolveBestPixel(targetPlatform, storeId, resolvedCategoryId);
            if (pixel != null) {
                String eventName = (pixel.clickEventName != null && !pixel.clickEventName.isBlank())
                        ? pixel.clickEventName
                        : "ViewContent";
                String eventId = "view_" + clickId;
                String targetUrl = (landingUrl != null && !landingUrl.isBlank()) ? landingUrl : siteUrl;
                Thread.startVirtualThread(() -> {
                    try {
                        if ("TIKTOK".equalsIgnoreCase(targetPlatform)) {
                            tikTokEapiClient.sendEvent(pixel, eventName, eventId, targetUrl, clientIp, userAgent, ttclid, null, "USD");
                        } else {
                            metaCapiClient.sendEvent(pixel, eventName, eventId, targetUrl, clientIp, userAgent, fbc, fbp, null, "USD");
                        }
                    } catch (Exception ignored) {
                        // Non-blocking telemetry: never disrupt user click/redirect
                    }
                });
            }
        }
        return clickId;
    }

    /**
     * S2S Postback state transition machine (UNIQUE(network, order_id)):
     * PENDING -> SKIPPED
     * PENDING/NEW -> APPROVED: fire Purchase CAPI once + attribute social_post revenue
     * APPROVED -> REJECTED: revert social_post revenue (never re-fire CAPI)
     */
    public void verifyPostbackSecretForTest(String providedSecret) {
        if (postbackSecret != null && !postbackSecret.isBlank()
                && (providedSecret == null || !postbackSecret.equals(providedSecret))) {
            throw new AppException(Response.Status.UNAUTHORIZED, "INVALID_POSTBACK_SECRET", "Invalid postback secret");
        }
    }

    @Transactional
    public AffiliateConversionEntity handlePostback(
            String network,
            String providedSecret,
            String clickId,
            String orderId,
            String rawStatus,
            BigDecimal amount,
            BigDecimal payout,
            String currency,
            String rawQuery
    ) {
        if (postbackSecret != null && !postbackSecret.isBlank()
                && (providedSecret == null || !postbackSecret.equals(providedSecret))) {
            throw new AppException(Response.Status.UNAUTHORIZED, "INVALID_POSTBACK_SECRET", "Invalid postback secret");
        }
        if (orderId == null || orderId.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "MISSING_ORDER_ID", "order_id is required");
        }

        String normStatus = normalizeOrderStatus(rawStatus);
        AffiliateTrackingClickEntity click = clickRepo.findByClickId(clickId).orElse(null);

        Optional<AffiliateConversionEntity> existingOpt = conversionRepo.findByNetworkAndOrderId(network, orderId);
        AffiliateConversionEntity conv = existingOpt.orElseGet(AffiliateConversionEntity::new);
        String previousStatus = existingOpt.map(c -> c.orderStatus).orElse(null);

        conv.network = network.toLowerCase();
        conv.orderId = orderId.trim();
        conv.clickId = clickId;
        conv.socialPostId = click != null ? click.socialPostId : conv.socialPostId;
        conv.orderStatus = normStatus;
        conv.amount = amount != null ? amount : BigDecimal.ZERO;
        conv.payout = payout != null ? payout : BigDecimal.ZERO;
        conv.currency = (currency != null && !currency.isBlank()) ? currency.toUpperCase() : "USD";
        conv.rawQuery = rawQuery;

        if (ConversionOrderStatus.PENDING.matches(normStatus)) {
            conv.capiStatus = CapiStatus.SKIPPED.name();
        } else if (ConversionOrderStatus.APPROVED.matches(normStatus) && !ConversionOrderStatus.APPROVED.matches(previousStatus)) {
            dispatchConversionCapi(conv, click);
            if (conv.socialPostId != null && socialAttribution.isResolvable()) {
                socialAttribution.get().applyApprovedConversion(conv.socialPostId, conv.payout);
            }
        } else if (ConversionOrderStatus.REJECTED.matches(normStatus) && ConversionOrderStatus.APPROVED.matches(previousStatus)) {
            if (conv.socialPostId != null && socialAttribution.isResolvable()) {
                socialAttribution.get().revertRejectedConversion(conv.socialPostId, conv.payout);
            }
        }

        if (existingOpt.isEmpty()) {
            conversionRepo.persist(conv);
        }
        if (existingOpt.isEmpty() || !normStatus.equals(previousStatus)) {
            String brandHint = (click != null && click.storeId != null) ? ("Store #" + click.storeId) : null;
            telegramService.notifyPostbackConversion(conv.network, conv.orderId, conv.orderStatus, conv.payout, brandHint, conv.capiStatus);
        }
        return conv;
    }

    @Transactional
    public AffiliateConversionEntity retryConversionCapi(Long id) {
        AffiliateConversionEntity conv = conversionRepo.findById(id);
        if (conv == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Conversion not found");
        AffiliateTrackingClickEntity click = clickRepo.findByClickId(conv.clickId).orElse(null);
        conv.retryCount += 1;
        dispatchConversionCapi(conv, click);
        return conv;
    }

    public Map<String, Object> runTestFlow(Long pixelId) {
        AdPixelEntity pixel = pixelRepo.findById(pixelId);
        if (pixel == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Pixel not found");
        String eventId = "test_" + System.currentTimeMillis();
        MetaCapiClient.CapiResult res = "TIKTOK".equalsIgnoreCase(pixel.platform)
                ? tikTokEapiClient.sendEvent(pixel, pixel.conversionEventName, eventId, siteUrl, "127.0.0.1", "HeyGoodly-Test/1.0", "test_ttclid", new BigDecimal("19.99"), "USD")
                : metaCapiClient.sendEvent(pixel, pixel.conversionEventName, eventId, siteUrl, "127.0.0.1", "HeyGoodly-Test/1.0", "fb.1.1700000000.test", "fb.1.1700000000.1234", new BigDecimal("19.99"), "USD");
        return Map.of("ok", res.ok(), "httpStatus", res.httpStatus(), "eventId", eventId, "response", res.body() != null ? res.body() : "");
    }

    public TrackingOverviewDto getOverview() {
        Instant since24h = Instant.now().minus(24, ChronoUnit.HOURS);
        long lpTotal = clickRepo.countLandingPageTotalSince(since24h);
        long lpBroken = clickRepo.countLandingPageBrokenSince(since24h);
        boolean alert = lpTotal >= 5 && (lpBroken * 100.0 / lpTotal) >= 30.0;
        return new TrackingOverviewDto(
                clickRepo.countSince(since24h),
                clickRepo.count(),
                conversionRepo.count(),
                conversionRepo.sumApprovedPayout(),
                conversionRepo.countByCapiStatus(CapiStatus.SENT.name()),
                conversionRepo.countByCapiStatus(CapiStatus.FAILED.name()),
                lpTotal,
                lpBroken,
                alert
        );
    }

    public List<PixelDto> listPixels() {
        return pixelRepo.listOrdered().stream().map(this::toPixelDto).toList();
    }

    @Transactional
    @io.quarkus.cache.CacheInvalidateAll(cacheName = "public-settings")
    public PixelDto savePixel(Long id, PixelRequest req) {
        AdPixelEntity p = id != null ? pixelRepo.findById(id) : new AdPixelEntity();
        if (p == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Pixel not found");
        p.platform = req.platform().trim().toUpperCase();
        p.name = req.name().trim();
        p.pixelId = req.pixelId().trim();
        if (req.accessToken() != null && !req.accessToken().isBlank()) {
            p.accessToken = req.accessToken().trim();
        } else if (id == null) {
            throw new AppException(Response.Status.BAD_REQUEST, "TOKEN_REQUIRED", "Access token is required");
        }
        p.testEventCode = req.testEventCode();
        p.scope = req.scope() != null ? req.scope().toUpperCase() : "GLOBAL";
        p.storeId = "STORE".equals(p.scope) ? req.storeId() : null;
        p.filterMode = req.filterMode() != null ? req.filterMode().toUpperCase() : "ALL_CLICK_ID";
        p.clickEventName = req.clickEventName() != null && !req.clickEventName().isBlank() ? req.clickEventName() : "ViewContent";
        p.conversionEventName = req.conversionEventName() != null && !req.conversionEventName().isBlank() ? req.conversionEventName() : "Purchase";
        p.active = req.active();
        if (id == null) {
            pixelRepo.persist(p);
            pixelRepo.flush();
        }
        savePixelCategoryIds(p.id, "CATEGORY".equals(p.scope) ? req.categoryIds() : List.of());
        return toPixelDto(p);
    }

    @Transactional
    @io.quarkus.cache.CacheInvalidateAll(cacheName = "public-settings")
    public void deletePixel(Long id) {
        pixelRepo.deleteById(id);
        savePixelCategoryIds(id, List.of());
    }

    public PageResponse<AffiliateTrackingClickEntity> listClicksPage(int page, int size, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        if (search != null && !search.isBlank()) {
            String q = "%" + search.trim().toLowerCase(java.util.Locale.ROOT) + "%";
            var query = clickRepo.find(
                    "LOWER(clickId) LIKE ?1 OR LOWER(COALESCE(landingUrl, '')) LIKE ?1 OR LOWER(COALESCE(utmSource, '')) LIKE ?1 OR LOWER(COALESCE(platform, '')) LIKE ?1",
                    io.quarkus.panache.common.Sort.descending("createdAt"),
                    q
            );
            long total = query.count();
            List<AffiliateTrackingClickEntity> rows = query.page(io.quarkus.panache.common.Page.of(safePage, safeSize)).list();
            return PageResponse.of(rows, safePage, safeSize, total);
        }
        long total = clickRepo.count();
        List<AffiliateTrackingClickEntity> rows = clickRepo.listRecent(safePage, safeSize);
        return PageResponse.of(rows, safePage, safeSize, total);
    }

    public PageResponse<AffiliateConversionEntity> listConversionsPage(int page, int size, String status, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        StringBuilder where = new StringBuilder("1 = 1");
        io.quarkus.panache.common.Parameters params = new io.quarkus.panache.common.Parameters();
        if (status != null && !status.isBlank() && !SocialDefaults.FILTER_ALL.equalsIgnoreCase(status)) {
            where.append(" and UPPER(orderStatus) = :st");
            params.and("st", status.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (search != null && !search.isBlank()) {
            where.append(" and (LOWER(orderId) LIKE :q OR LOWER(network) LIKE :q)");
            params.and("q", "%" + search.trim().toLowerCase(java.util.Locale.ROOT) + "%");
        }
        var query = conversionRepo.find(where.toString(), io.quarkus.panache.common.Sort.descending("createdAt"), params);
        long total = query.count();
        List<AffiliateConversionEntity> rows = query.page(io.quarkus.panache.common.Page.of(safePage, safeSize)).list();
        return PageResponse.of(rows, safePage, safeSize, total);
    }

    public Map<String, Object> getPostbackConfig() {
        String base = siteUrl.endsWith("/") ? siteUrl.substring(0, siteUrl.length() - 1) : siteUrl;
        String secretPart = (postbackSecret != null && !postbackSecret.isBlank())
                ? "secret=" + postbackSecret + "&"
                : "";
        return Map.of(
                "siteUrl", base,
                "trackJsUrl", base + "/track.js",
                "secretConfigured", postbackSecret != null && !postbackSecret.isBlank(),
                "postbackTemplates", Map.of(
                        "impact", base + "/api/v1/postback/impact?" + secretPart + "click_id={SubId1}&order_id={ActionId}&status={Status}&amount={Amount}&payout={Payout}&currency={Currency}&campaign={CampaignName}",
                        "cj", base + "/api/v1/postback/cj?" + secretPart + "click_id={sid}&order_id={orderId}&status={actionStatus}&amount={saleAmount}&payout={commissionAmount}",
                        "shareasale", base + "/api/v1/postback/shareasale?" + secretPart + "click_id={afftrack}&order_id={transid}&status=approved&amount={amount}&payout={commission}"
                )
        );
    }

    public List<AdPixelEntity> resolvePixelsForContext(String platform, Long storeId, Long categoryId) {
        List<AdPixelEntity> active = pixelRepo.listActiveByPlatform(platform);
        if (active.isEmpty()) return List.of();

        if (storeId != null) {
            List<AdPixelEntity> storeMatches = active.stream()
                    .filter(p -> "STORE".equalsIgnoreCase(p.scope) && storeId.equals(p.storeId))
                    .toList();
            if (!storeMatches.isEmpty()) return storeMatches;
        }

        if (categoryId != null) {
            Map<Long, List<Long>> catMap = readPixelCategoryMap();
            List<AdPixelEntity> catMatches = active.stream()
                    .filter(p -> "CATEGORY".equalsIgnoreCase(p.scope)
                            && catMap.getOrDefault(p.id, List.of()).contains(categoryId))
                    .toList();
            if (!catMatches.isEmpty()) return catMatches;
        }

        return active.stream()
                .filter(p -> p.scope == null || "GLOBAL".equalsIgnoreCase(p.scope))
                .toList();
    }

    public AdPixelEntity resolveBestPixel(String platform, Long storeId, Long categoryId) {
        List<AdPixelEntity> matched = resolvePixelsForContext(platform, storeId, categoryId);
        return matched.isEmpty() ? null : matched.getFirst();
    }

    private Long resolveCategoryId(Long storeId, Long offerId, Long explicitCategoryId, String landingUrl) {
        if (explicitCategoryId != null && explicitCategoryId > 0) {
            return explicitCategoryId;
        }
        Long resolvedStoreId = storeId;
        if (resolvedStoreId == null && offerId != null) {
            OfferEntity offer = offerRepo.findById(offerId);
            if (offer != null) resolvedStoreId = offer.storeId;
        }
        if (resolvedStoreId != null) {
            StoreEntity store = storeRepo.findById(resolvedStoreId);
            if (store != null && store.categoryId != null) {
                return store.categoryId;
            }
        }
        if (landingUrl != null && !landingUrl.isBlank()) {
            Matcher m = LANDING_CAT_PATTERN.matcher(landingUrl);
            if (m.find()) {
                try {
                    return Long.parseLong(m.group(1));
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return null;
    }

    private void dispatchConversionCapi(AffiliateConversionEntity conv, AffiliateTrackingClickEntity click) {
        String platform = click != null && click.platform != null ? click.platform : "META";
        Long storeId = click != null ? click.storeId : null;
        Long offerId = click != null ? click.offerId : null;
        Long categoryId = resolveCategoryId(storeId, offerId, null, click != null ? click.landingUrl : null);
        AdPixelEntity pixel = resolveBestPixel(platform, storeId, categoryId);
        if (pixel == null) {
            conv.capiStatus = CapiStatus.SKIPPED.name();
            conv.capiResponse = "No matching " + platform + " pixel for store=" + storeId + ", category=" + categoryId;
            return;
        }
        String eventId = conv.network + "_" + conv.orderId;
        String url = click != null && click.landingUrl != null ? click.landingUrl : siteUrl;
        String ip = click != null ? click.clientIp : null;
        String ua = click != null ? click.userAgent : null;

        MetaCapiClient.CapiResult res = "TIKTOK".equalsIgnoreCase(platform)
                ? tikTokEapiClient.sendEvent(pixel, pixel.conversionEventName, eventId, url, ip, ua, click != null ? click.ttclid : null, conv.payout, conv.currency)
                : metaCapiClient.sendEvent(pixel, pixel.conversionEventName, eventId, url, ip, ua, click != null ? click.fbc : null, click != null ? click.fbp : null, conv.payout, conv.currency);

        conv.capiStatus = res.ok() ? CapiStatus.SENT.name() : CapiStatus.FAILED.name();
        String bodyText = res.body() != null ? res.body() : "HTTP " + res.httpStatus();
        String tagged = "[Pixel: " + pixel.name + " (" + pixel.scope + ")] " + bodyText;
        conv.capiResponse = tagged.substring(0, Math.min(500, tagged.length()));
        conv.sentAt = Instant.now();
    }

    private Map<Long, List<Long>> readPixelCategoryMap() {
        try {
            Optional<SystemSettingEntity> opt = settingRepo.findByKey(PIXEL_CATEGORY_MAP_KEY);
            if (opt.isEmpty() || opt.get().settingValue == null || opt.get().settingValue.isBlank()) {
                return Map.of();
            }
            Map<String, List<Long>> raw = objectMapper.readValue(
                    opt.get().settingValue, new TypeReference<Map<String, List<Long>>>() {});
            Map<Long, List<Long>> out = new LinkedHashMap<>();
            if (raw != null) {
                for (Map.Entry<String, List<Long>> e : raw.entrySet()) {
                    try {
                        out.put(Long.parseLong(e.getKey()), e.getValue() != null ? e.getValue() : List.of());
                    } catch (NumberFormatException ignored) {
                    }
                }
            }
            return out;
        } catch (Exception e) {
            return Map.of();
        }
    }

    private void savePixelCategoryIds(Long pixelId, List<Long> categoryIds) {
        if (pixelId == null) return;
        try {
            Map<Long, List<Long>> current = new LinkedHashMap<>(readPixelCategoryMap());
            List<Long> clean = categoryIds == null ? List.of() : categoryIds.stream()
                    .filter(id -> id != null && id > 0)
                    .distinct()
                    .toList();
            if (clean.isEmpty()) {
                current.remove(pixelId);
            } else {
                current.put(pixelId, clean);
            }
            Map<String, List<Long>> serialized = new LinkedHashMap<>();
            for (Map.Entry<Long, List<Long>> e : current.entrySet()) {
                serialized.put(String.valueOf(e.getKey()), e.getValue());
            }
            String json = objectMapper.writeValueAsString(serialized);
            Optional<SystemSettingEntity> opt = settingRepo.findByKey(PIXEL_CATEGORY_MAP_KEY);
            Instant now = Instant.now();
            if (opt.isPresent()) {
                opt.get().settingValue = json;
                opt.get().updatedAt = now;
            } else if (!serialized.isEmpty()) {
                SystemSettingEntity s = new SystemSettingEntity();
                s.settingKey = PIXEL_CATEGORY_MAP_KEY;
                s.settingValue = json;
                s.createdAt = now;
                s.updatedAt = now;
                settingRepo.persist(s);
            }
        } catch (Exception ignored) {
        }
    }

    private String detectPlatform(String fbclid, String ttclid, String utmSource) {
        if (ttclid != null && !ttclid.isBlank()) return "TIKTOK";
        if (fbclid != null && !fbclid.isBlank()) return "META";
        if (utmSource != null && utmSource.toLowerCase().contains("tiktok")) return "TIKTOK";
        return "META";
    }

    private String normalizeOrderStatus(String raw) {
        if (raw == null || raw.isBlank()) return ConversionOrderStatus.APPROVED.name();
        String low = raw.trim().toLowerCase();
        if (low.contains("pend") || low.contains("new") || low.contains("hold")) return ConversionOrderStatus.PENDING.name();
        if (low.contains("rej") || low.contains("cancel") || low.contains("rev") || low.contains("void")) return ConversionOrderStatus.REJECTED.name();
        return ConversionOrderStatus.APPROVED.name();
    }

    private PixelDto toPixelDto(AdPixelEntity p) {
        List<Long> catIds = "CATEGORY".equalsIgnoreCase(p.scope)
                ? readPixelCategoryMap().getOrDefault(p.id, List.of())
                : List.of();
        return new PixelDto(p.id, p.platform, p.name, p.pixelId, p.testEventCode,
                p.scope, p.storeId, catIds, p.filterMode, p.clickEventName, p.conversionEventName, p.active, p.createdAt);
    }
}
