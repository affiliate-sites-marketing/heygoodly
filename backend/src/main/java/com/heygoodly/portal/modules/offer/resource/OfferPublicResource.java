package com.heygoodly.portal.modules.offer.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.offer.service.OfferPublicService;
import com.heygoodly.portal.modules.offer.service.OfferPublicService.OfferResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class OfferPublicResource {

    private final OfferPublicService offerPublicService;

    @Inject
    public OfferPublicResource(OfferPublicService offerPublicService) {
        this.offerPublicService = offerPublicService;
    }

    @GET @Path("/stores/{slug}/offers")
    public ApiResponse<List<OfferResponse>> byStore(@PathParam("slug") String slug) {
        return ApiResponse.ok(offerPublicService.getPublicOffersByStore(slug));
    }

    @GET @Path("/public/stores/{slug}/offers")
    public ApiResponse<List<OfferResponse>> byStorePublic(@PathParam("slug") String slug) {
        return ApiResponse.ok(offerPublicService.getPublicOffersByStore(slug));
    }

    @GET @Path("/offers")
    public ApiResponse<PageResponse<OfferResponse>> listOffers(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) {
        return ApiResponse.ok(offerPublicService.searchPublicOffers(page, size, search));
    }

    @GET @Path("/public/offers")
    public ApiResponse<PageResponse<OfferResponse>> listPublicOffers(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) {
        return ApiResponse.ok(offerPublicService.searchPublicOffers(page, size, search));
    }

    @GET @Path("/deals")
    public ApiResponse<PageResponse<OfferResponse>> listDeals(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) {
        return ApiResponse.ok(offerPublicService.searchPublicOffers(page, size, search));
    }

    @GET @Path("/public/deals")
    public ApiResponse<PageResponse<OfferResponse>> listPublicDeals(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) {
        return ApiResponse.ok(offerPublicService.searchPublicOffers(page, size, search));
    }

    @GET @Path("/coupons")
    public ApiResponse<PageResponse<OfferResponse>> listCoupons(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) {
        return ApiResponse.ok(offerPublicService.searchPublicOffers(page, size, search));
    }

    @GET @Path("/public/coupons")
    public ApiResponse<PageResponse<OfferResponse>> listPublicCoupons(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) {
        return ApiResponse.ok(offerPublicService.searchPublicOffers(page, size, search));
    }

    @GET @Path("/offers/{id}")
    public ApiResponse<OfferResponse> byId(@PathParam("id") Long id) {
        return ApiResponse.ok(offerPublicService.getPublicOfferById(id));
    }

    @GET @Path("/public/offers/{id}")
    public ApiResponse<OfferResponse> byIdPublic(@PathParam("id") Long id) {
        return ApiResponse.ok(offerPublicService.getPublicOfferById(id));
    }
}
