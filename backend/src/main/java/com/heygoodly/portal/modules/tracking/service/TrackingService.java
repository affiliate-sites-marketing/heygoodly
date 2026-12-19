package com.heygoodly.portal.modules.tracking.service;

import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.setting.service.TelegramNotificationService;
import com.heygoodly.portal.modules.tracking.entity.AdPixelEntity;
import com.heygoodly.portal.modules.tracking.entity.AffiliateConversionEntity;
import com.heygoodly.portal.modules.tracking.entity.AffiliateTrackingClickEntity;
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
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@ApplicationScoped
public class TrackingService {

    public record PixelDto(
            Long id, String platform, String name, String pixelId, String testEventCode,
            String scope, Long storeId, String filterMode, String clickEventName,
            String conversionEventName, boolean active, Instant createdAt
    ) {}

    public record PixelRequest(
            String platform, String name, String pixelId, String accessToken, String testEventCode,
            String scope, Long storeId, String filterMode, String clickEventName,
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
        click.landingUrl = landingUrl;
        clickRepo.persist(click);

        if (socialPostId != null && socialAttribution.isResolvable()) {
            socialAttribution.get().incrementClick(socialPostId);
        }

        // Async fire click/view CAPI event (e.g. ViewContent / PageView) when ad attribution signals exist
        boolean hasMetaSignal = (fbclid != null && !fbclid.isBlank()) || (fbc != null && !fbc.isBlank()) || (fbp != null && !fbp.isBlank());
        boolean hasTikTokSignal = ttclid != null && !ttclid.isBlank();
        if (hasMetaSignal || hasTikTokSignal) {
            String targetPlatform = hasTikTokSignal ? "TIKTOK" : "META";
            List<AdPixelEntity> activePixels = pixelRepo.listActiveByPlatform(targetPlatform);
            if (!activePixels.isEmpty()) {
                AdPixelEntity pixel = activePixels.getFirst();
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

        if ("PENDING".equals(normStatus)) {
            conv.capiStatus = "SKIPPED";
        } else if ("APPROVED".equals(normStatus) && !"APPROVED".equals(previousStatus)) {
            dispatchConversionCapi(conv, click);
            if (conv.socialPostId != null && socialAttribution.isResolvable()) {
                socialAttribution.get().applyApprovedConversion(conv.socialPostId, conv.payout);
            }
        } else if ("REJECTED".equals(normStatus) && "APPROVED".equals(previousStatus)) {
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
                conversionRepo.countByCapiStatus("SENT"),
                conversionRepo.countByCapiStatus("FAILED"),
                lpTotal,
                lpBroken,
                alert
        );
    }

    public List<PixelDto> listPixels() {
        return pixelRepo.listOrdered().stream().map(this::toPixelDto).toList();
    }

    @Transactional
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
        p.storeId = req.storeId();
        p.filterMode = req.filterMode() != null ? req.filterMode().toUpperCase() : "ALL_CLICK_ID";
        p.clickEventName = req.clickEventName() != null && !req.clickEventName().isBlank() ? req.clickEventName() : "ViewContent";
        p.conversionEventName = req.conversionEventName() != null && !req.conversionEventName().isBlank() ? req.conversionEventName() : "Purchase";
        p.active = req.active();
        if (id == null) pixelRepo.persist(p);
        return toPixelDto(p);
    }

    @Transactional
    public void deletePixel(Long id) {
        pixelRepo.deleteById(id);
    }

    public List<AffiliateTrackingClickEntity> listClicks(int page, int size) {
        return clickRepo.listRecent(page, Math.min(size, 100));
    }

    public List<AffiliateConversionEntity> listConversions(int page, int size) {
        return conversionRepo.listRecent(page, Math.min(size, 100));
    }

    public Map<String, Object> getPostbackConfig() {
        String base = siteUrl.endsWith("/") ? siteUrl.substring(0, siteUrl.length() - 1) : siteUrl;
        return Map.of(
                "siteUrl", base,
                "trackJsUrl", base + "/track.js",
                "postbackTemplates", Map.of(
                        "impact", base + "/api/v1/postback/impact?secret=YOUR_SECRET&click_id={SubId1}&order_id={ActionId}&status={Status}&amount={Amount}&payout={Payout}&currency={Currency}",
                        "cj", base + "/api/v1/postback/cj?secret=YOUR_SECRET&click_id={sid}&order_id={orderId}&status={actionStatus}&amount={saleAmount}&payout={commissionAmount}",
                        "shareasale", base + "/api/v1/postback/shareasale?secret=YOUR_SECRET&click_id={afftrack}&order_id={transid}&status=approved&amount={amount}&payout={commission}"
                )
        );
    }

    private void dispatchConversionCapi(AffiliateConversionEntity conv, AffiliateTrackingClickEntity click) {
        String platform = click != null && click.platform != null ? click.platform : "META";
        List<AdPixelEntity> pixels = pixelRepo.listActiveByPlatform(platform);
        if (pixels.isEmpty()) {
            conv.capiStatus = "SKIPPED";
            conv.capiResponse = "No active " + platform + " pixel configured";
            return;
        }
        AdPixelEntity pixel = pixels.getFirst();
        String eventId = conv.network + "_" + conv.orderId;
        String url = click != null && click.landingUrl != null ? click.landingUrl : siteUrl;
        String ip = click != null ? click.clientIp : null;
        String ua = click != null ? click.userAgent : null;

        MetaCapiClient.CapiResult res = "TIKTOK".equalsIgnoreCase(platform)
                ? tikTokEapiClient.sendEvent(pixel, pixel.conversionEventName, eventId, url, ip, ua, click != null ? click.ttclid : null, conv.payout, conv.currency)
                : metaCapiClient.sendEvent(pixel, pixel.conversionEventName, eventId, url, ip, ua, click != null ? click.fbc : null, click != null ? click.fbp : null, conv.payout, conv.currency);

        conv.capiStatus = res.ok() ? "SENT" : "FAILED";
        conv.capiResponse = res.body() != null ? res.body().substring(0, Math.min(500, res.body().length())) : "HTTP " + res.httpStatus();
        conv.sentAt = Instant.now();
    }

    private String detectPlatform(String fbclid, String ttclid, String utmSource) {
        if (ttclid != null && !ttclid.isBlank()) return "TIKTOK";
        if (fbclid != null && !fbclid.isBlank()) return "META";
        if (utmSource != null && utmSource.toLowerCase().contains("tiktok")) return "TIKTOK";
        return "META";
    }

    private String normalizeOrderStatus(String raw) {
        if (raw == null || raw.isBlank()) return "APPROVED";
        String low = raw.trim().toLowerCase();
        if (low.contains("pend") || low.contains("new") || low.contains("hold")) return "PENDING";
        if (low.contains("rej") || low.contains("cancel") || low.contains("rev") || low.contains("void")) return "REJECTED";
        return "APPROVED";
    }

    private PixelDto toPixelDto(AdPixelEntity p) {
        return new PixelDto(p.id, p.platform, p.name, p.pixelId, p.testEventCode,
                p.scope, p.storeId, p.filterMode, p.clickEventName, p.conversionEventName, p.active, p.createdAt);
    }
}
