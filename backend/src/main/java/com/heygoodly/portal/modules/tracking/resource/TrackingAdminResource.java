package com.heygoodly.portal.modules.tracking.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.tracking.entity.AffiliateConversionEntity;
import com.heygoodly.portal.modules.tracking.entity.AffiliateTrackingClickEntity;
import com.heygoodly.portal.modules.tracking.service.AdsRedirectLinkService;
import com.heygoodly.portal.modules.tracking.service.TrackingService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;
import java.util.Map;

@Path("/api/v1/admin/tracking")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class TrackingAdminResource {

    private final TrackingService trackingService;
    private final AdsRedirectLinkService adsRedirectLinkService;

    @Inject
    public TrackingAdminResource(TrackingService trackingService, AdsRedirectLinkService adsRedirectLinkService) {
        this.trackingService = trackingService;
        this.adsRedirectLinkService = adsRedirectLinkService;
    }

    @GET @Path("/overview")
    public ApiResponse<TrackingService.TrackingOverviewDto> overview() {
        return ApiResponse.ok(trackingService.getOverview());
    }

    @GET @Path("/pixels")
    public ApiResponse<List<TrackingService.PixelDto>> listPixels() {
        return ApiResponse.ok(trackingService.listPixels());
    }

    @POST @Path("/pixels")
    public ApiResponse<TrackingService.PixelDto> createPixel(TrackingService.PixelRequest req) {
        return ApiResponse.created(trackingService.savePixel(null, req));
    }

    @PUT @Path("/pixels/{id}")
    public ApiResponse<TrackingService.PixelDto> updatePixel(@PathParam("id") Long id, TrackingService.PixelRequest req) {
        return ApiResponse.ok(trackingService.savePixel(id, req));
    }

    @DELETE @Path("/pixels/{id}")
    public ApiResponse<Void> deletePixel(@PathParam("id") Long id) {
        trackingService.deletePixel(id);
        return ApiResponse.ok("Pixel deleted", null);
    }

    @POST @Path("/test-flow/{pixelId}")
    public ApiResponse<Map<String, Object>> testFlow(@PathParam("pixelId") Long pixelId) {
        return ApiResponse.ok(trackingService.runTestFlow(pixelId));
    }

    @GET @Path("/clicks")
    public ApiResponse<List<AffiliateTrackingClickEntity>> listClicks(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("40") int size
    ) {
        return ApiResponse.ok(trackingService.listClicks(page, size));
    }

    @GET @Path("/conversions")
    public ApiResponse<List<AffiliateConversionEntity>> listConversions(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("40") int size
    ) {
        return ApiResponse.ok(trackingService.listConversions(page, size));
    }

    @POST @Path("/conversions/{id}/retry")
    public ApiResponse<AffiliateConversionEntity> retryConversion(@PathParam("id") Long id) {
        return ApiResponse.ok(trackingService.retryConversionCapi(id));
    }

    @GET @Path("/postback-config")
    public ApiResponse<Map<String, Object>> postbackConfig() {
        return ApiResponse.ok(trackingService.getPostbackConfig());
    }

    @GET @Path("/redirect-links")
    public ApiResponse<List<AdsRedirectLinkService.AdsRedirectLinkDto>> listRedirectLinks() {
        return ApiResponse.ok(adsRedirectLinkService.listLinks());
    }

    @POST @Path("/redirect-links")
    public ApiResponse<AdsRedirectLinkService.AdsRedirectLinkDto> createRedirectLink(AdsRedirectLinkService.CreateRedirectLinkRequest req) {
        return ApiResponse.created(adsRedirectLinkService.createLink(req));
    }

    @DELETE @Path("/redirect-links/{id}")
    public ApiResponse<Void> deleteRedirectLink(@PathParam("id") String id) {
        adsRedirectLinkService.deleteLink(id);
        return ApiResponse.ok("Redirect link deleted", null);
    }
}
