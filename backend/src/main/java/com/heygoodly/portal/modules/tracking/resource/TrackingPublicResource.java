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
            @QueryParam("order_id") String orderId,
            @QueryParam("status") String status,
            @QueryParam("amount") BigDecimal amount,
            @QueryParam("payout") BigDecimal payout,
            @QueryParam("currency") String currency,
            @Context UriInfo uriInfo
    ) {
        AffiliateConversionEntity conv = trackingService.handlePostback(
                network, secret, clickId, orderId, status, amount, payout, currency,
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
            @QueryParam("order_id") String orderId,
            @QueryParam("status") String status,
            @QueryParam("amount") BigDecimal amount,
            @QueryParam("payout") BigDecimal payout,
            @QueryParam("currency") String currency,
            @Context UriInfo uriInfo
    ) {
        return postbackGet(network, secret, clickId, orderId, status, amount, payout, currency, uriInfo);
    }
}
