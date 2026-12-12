package com.heygoodly.portal.modules.store.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreDetailResponse;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreSummaryResponse;
import com.heygoodly.portal.modules.store.service.StorePublicService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class StorePublicResource {

    private final StorePublicService storePublicService;

    @Inject
    public StorePublicResource(StorePublicService storePublicService) {
        this.storePublicService = storePublicService;
    }

    @GET @Path("/stores")
    public ApiResponse<PageResponse<StoreSummaryResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search,
            @QueryParam("letter") String letter,
            @QueryParam("category") String category,
            @QueryParam("featured") Boolean featured
    ) {
        return ApiResponse.ok(storePublicService.getPublicStores(page, size, search, letter, category, featured));
    }

    @GET @Path("/public/stores")
    public ApiResponse<PageResponse<StoreSummaryResponse>> listPublic(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search,
            @QueryParam("letter") String letter,
            @QueryParam("category") String category,
            @QueryParam("featured") Boolean featured
    ) {
        return ApiResponse.ok(storePublicService.getPublicStores(page, size, search, letter, category, featured));
    }

    @GET @Path("/stores/{slug}")
    public ApiResponse<StoreDetailResponse> bySlug(@PathParam("slug") String slug) {
        return ApiResponse.ok(storePublicService.getStoreBySlug(slug));
    }

    @GET @Path("/public/stores/{slug}")
    public ApiResponse<StoreDetailResponse> bySlugPublic(@PathParam("slug") String slug) {
        return ApiResponse.ok(storePublicService.getStoreBySlug(slug));
    }
}
