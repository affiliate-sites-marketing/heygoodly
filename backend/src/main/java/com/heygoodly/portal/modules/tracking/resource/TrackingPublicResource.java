package com.heygoodly.portal.modules.tracking.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.tracking.entity.AffiliateConversionEntity;
import com.heygoodly.portal.modules.tracking.service.TrackingService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.UriInfo;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class TrackingPublicResource {

    public record ViewEventRequest(
            Long socialPostId, Long storeId, Long offerId, Long categoryId, String sourceDomain,
            boolean landingPage, String utmSource, String utmMedium, String utmCampaign,
            String utmContent, String fbclid, String fbc, String fbp, String ttclid, String landingUrl
    ) {}

    private final TrackingService trackingService;

    @Inject
    public TrackingPublicResource(TrackingService trackingService) {
        this.trackingService = trackingService;
    }

    @POST
    @Path("/tracking/view")
    @Consumes(MediaType.APPLICATION_JSON)
    public ApiResponse<Map<String, String>> trackView(
            ViewEventRequest req,
            @HeaderParam("X-Forwarded-For") String xff,
            @HeaderParam("User-Agent") String userAgent
    ) {
        String ip = xff != null && !xff.isBlank() ? xff.split(",")[0].trim() : null;
        String clickId = trackingService.recordViewOrClick(
                req.socialPostId(), req.storeId(), req.offerId(), req.categoryId(), req.sourceDomain(),
                req.landingPage(), req.utmSource(), req.utmMedium(), req.utmCampaign(),
                req.utmContent(), req.fbclid(), req.fbc(), req.fbp(), req.ttclid(),
                ip, userAgent, req.landingUrl()
        );
        return ApiResponse.ok(Map.of("clickId", clickId));
    }

    @GET
    @Path("/postback/{network}")
    public ApiResponse<Map<String, Object>> postbackGet(
            @PathParam("network") String network,
            @QueryParam("secret") String secret,
            @QueryParam("click_id") String clickId,
            @QueryParam("SubId1") String impactSubId1,
            @QueryParam("sid") String cjSid,
            @QueryParam("afftrack") String sasAfftrack,
            @QueryParam("order_id") String orderId,
            @QueryParam("ActionId") String impactActionId,
            @QueryParam("orderId") String cjOrderId,
            @QueryParam("transid") String sasTransId,
            @QueryParam("status") String status,
            @QueryParam("Status") String impactStatus,
            @QueryParam("actionStatus") String cjStatus,
            @QueryParam("amount") String rawAmount,
            @QueryParam("Amount") String impactAmount,
            @QueryParam("saleAmount") String cjAmount,
            @QueryParam("payout") String rawPayout,
            @QueryParam("Payout") String impactPayout,
            @QueryParam("commissionAmount") String cjPayout,
            @QueryParam("commission") String sasPayout,
            @QueryParam("currency") String currency,
            @QueryParam("Currency") String impactCurrency,
            @QueryParam("test") String testFlag,
            @Context UriInfo uriInfo
    ) {
        String effClickId = firstNonBlank(clickId, impactSubId1, cjSid, sasAfftrack);
        String effOrderId = firstNonBlank(orderId, impactActionId, cjOrderId, sasTransId);
        String effStatus = firstNonBlank(status, impactStatus, cjStatus);
        String effAmountStr = firstNonBlank(rawAmount, impactAmount, cjAmount);
        String effPayoutStr = firstNonBlank(rawPayout, impactPayout, cjPayout, sasPayout);
        String effCurrency = firstNonBlank(currency, impactCurrency);

        // Handle Impact / CJ / ShareASale "Test Postback" pings gracefully with HTTP 200 OK
        boolean isTestPing = "1".equals(testFlag)
                || "true".equalsIgnoreCase(testFlag)
                || isPlaceholder(effOrderId)
                || effOrderId == null
                || effOrderId.isBlank();

        if (isTestPing) {
            trackingService.verifyPostbackSecretForTest(secret);
            Map<String, Object> ping = new LinkedHashMap<>();
            ping.put("test", true);
            ping.put("network", network != null ? network.toLowerCase() : "unknown");
            ping.put("status", "OK");
            ping.put("message", "Postback endpoint verified (HTTP 200 OK). Ready to receive live conversions.");
            return ApiResponse.ok(ping);
        }

        BigDecimal amount = parseDecimalSafe(effAmountStr);
        BigDecimal payout = parseDecimalSafe(effPayoutStr);
        String cleanClickId = isPlaceholder(effClickId) ? null : effClickId;
        String cleanStatus = isPlaceholder(effStatus) ? "PENDING" : effStatus;
        String cleanCurrency = isPlaceholder(effCurrency) ? "USD" : effCurrency;

        AffiliateConversionEntity conv = trackingService.handlePostback(
                network, secret, cleanClickId, effOrderId, cleanStatus, amount, payout, cleanCurrency,
                uriInfo.getRequestUri().getRawQuery()
        );
        return ApiResponse.ok(Map.of(
                "conversionId", conv.id,
                "orderStatus", conv.orderStatus,
                "capiStatus", conv.capiStatus
        ));
    }

    @POST
    @Path("/postback/{network}")
    public ApiResponse<Map<String, Object>> postbackPost(
            @PathParam("network") String network,
            @QueryParam("secret") String secret,
            @QueryParam("click_id") String clickId,
            @QueryParam("SubId1") String impactSubId1,
            @QueryParam("sid") String cjSid,
            @QueryParam("afftrack") String sasAfftrack,
            @QueryParam("order_id") String orderId,
            @QueryParam("ActionId") String impactActionId,
            @QueryParam("orderId") String cjOrderId,
            @QueryParam("transid") String sasTransId,
            @QueryParam("status") String status,
            @QueryParam("Status") String impactStatus,
            @QueryParam("actionStatus") String cjStatus,
            @QueryParam("amount") String rawAmount,
            @QueryParam("Amount") String impactAmount,
            @QueryParam("saleAmount") String cjAmount,
            @QueryParam("payout") String rawPayout,
            @QueryParam("Payout") String impactPayout,
            @QueryParam("commissionAmount") String cjPayout,
            @QueryParam("commission") String sasPayout,
            @QueryParam("currency") String currency,
            @QueryParam("Currency") String impactCurrency,
            @QueryParam("test") String testFlag,
            @Context UriInfo uriInfo
    ) {
        return postbackGet(
                network, secret, clickId, impactSubId1, cjSid, sasAfftrack,
                orderId, impactActionId, cjOrderId, sasTransId,
                status, impactStatus, cjStatus,
                rawAmount, impactAmount, cjAmount,
                rawPayout, impactPayout, cjPayout, sasPayout,
                currency, impactCurrency, testFlag, uriInfo
        );
    }

    private static String firstNonBlank(String... values) {
        if (values == null) return null;
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return null;
    }

    private static boolean isPlaceholder(String val) {
        if (val == null) return false;
        String t = val.trim();
        return (t.startsWith("{") && t.endsWith("}"))
                || (t.startsWith("{{") && t.endsWith("}}"))
                || t.equalsIgnoreCase("null")
                || t.equalsIgnoreCase("undefined");
    }

    private static BigDecimal parseDecimalSafe(String raw) {
        if (raw == null || raw.isBlank() || isPlaceholder(raw)) return BigDecimal.ZERO;
        try {
            String cleaned = raw.trim().replaceAll("[^0-9.\\-]", "");
            if (cleaned.isBlank() || "-".equals(cleaned) || ".".equals(cleaned)) return BigDecimal.ZERO;
            return new BigDecimal(cleaned);
        } catch (Exception e) {
            return BigDecimal.ZERO;
        }
    }
}
