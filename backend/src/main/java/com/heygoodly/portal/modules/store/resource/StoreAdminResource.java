package com.heygoodly.portal.modules.store.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreDetailResponse;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreSummaryResponse;
import com.heygoodly.portal.modules.store.service.StoreAdminService;
import com.heygoodly.portal.modules.store.service.StoreAdminService.ReorderItem;
import com.heygoodly.portal.modules.store.service.StoreAdminService.ReviewerRequest;
import com.heygoodly.portal.modules.store.service.StoreAdminService.ReviewerResponse;
import com.heygoodly.portal.modules.store.service.StoreAdminService.StoreRequest;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1/admin/stores")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RequirePermission(PermissionConstants.STORE_VIEW)
@RunOnVirtualThread
public class StoreAdminResource {

    public record ReorderRequest(List<ReorderItem> items) {}

    private final StoreAdminService storeAdminService;

    @Inject
    public StoreAdminResource(StoreAdminService storeAdminService) {
        this.storeAdminService = storeAdminService;
    }

    @GET
    public ApiResponse<PageResponse<StoreSummaryResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("search") String search, @QueryParam("categoryId") Long categoryId,
            @QueryParam("isActive") Boolean isActive, @QueryParam("afStatus") String afStatus
    ) { return ApiResponse.ok(storeAdminService.list(page, size, search, categoryId, isActive, afStatus)); }

    @GET @Path("/reviewers") public ApiResponse<List<ReviewerResponse>> listReviewers() { return ApiResponse.ok(storeAdminService.listReviewers()); }
    @POST @Path("/reviewers") public ApiResponse<ReviewerResponse> createReviewer(ReviewerRequest req) { return ApiResponse.created(storeAdminService.createReviewer(req)); }
    @PUT @Path("/reviewers/{id}") public ApiResponse<ReviewerResponse> updateReviewer(@PathParam("id") Long id, ReviewerRequest req) { return ApiResponse.ok(storeAdminService.updateReviewer(id, req)); }
    @DELETE @Path("/reviewers/{id}") public ApiResponse<Void> deleteReviewer(@PathParam("id") Long id) { storeAdminService.deleteReviewer(id); return ApiResponse.ok("Reviewer deleted", null); }

    @GET @Path("/{id}") public ApiResponse<StoreDetailResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(storeAdminService.getById(id)); }
    @POST @RequirePermission(PermissionConstants.STORE_CREATE) public ApiResponse<StoreSummaryResponse> create(@Valid StoreRequest req) { return ApiResponse.created(storeAdminService.create(req)); }
    @PUT @Path("/{id}") @RequirePermission(PermissionConstants.STORE_UPDATE) public ApiResponse<StoreSummaryResponse> update(@PathParam("id") Long id, @Valid StoreRequest req) { return ApiResponse.ok(storeAdminService.update(id, req)); }
    @PATCH @Path("/{id}/toggle-status") @RequirePermission(PermissionConstants.STORE_UPDATE) public ApiResponse<StoreSummaryResponse> toggleStatusPatch(@PathParam("id") Long id) { return ApiResponse.ok(storeAdminService.toggleStatus(id)); }
    @PUT @Path("/{id}/toggle-status") @RequirePermission(PermissionConstants.STORE_UPDATE) public ApiResponse<StoreSummaryResponse> toggleStatusPut(@PathParam("id") Long id) { return ApiResponse.ok(storeAdminService.toggleStatus(id)); }
    @POST @Path("/{id}/clone") @RequirePermission(PermissionConstants.STORE_CREATE) public ApiResponse<StoreSummaryResponse> cloneStore(@PathParam("id") Long id) { return ApiResponse.created(storeAdminService.cloneStore(id)); }
    @PATCH @Path("/reorder") @RequirePermission(PermissionConstants.STORE_UPDATE) public ApiResponse<Void> reorder(ReorderRequest req) { storeAdminService.reorder(req != null ? req.items() : null); return ApiResponse.ok("Reordered", null); }
    @DELETE @Path("/{id}") @RequirePermission(PermissionConstants.STORE_DELETE) public ApiResponse<Void> delete(@PathParam("id") Long id) { storeAdminService.delete(id); return ApiResponse.ok("Store deleted", null); }
}
