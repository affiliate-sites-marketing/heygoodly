package com.heygoodly.portal.modules.offer.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.offer.service.OfferAdminService;
import com.heygoodly.portal.modules.offer.service.OfferAdminService.OfferRequest;
import com.heygoodly.portal.modules.offer.service.OfferAdminService.ReorderItem;
import com.heygoodly.portal.modules.offer.service.OfferPublicService.OfferResponse;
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

@Path("/api/v1/admin/offers")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RequirePermission(PermissionConstants.OFFER_VIEW)
@RunOnVirtualThread
public class OfferAdminResource {

    public record ReorderRequest(List<ReorderItem> items) {}

    private final OfferAdminService offerAdminService;

    @Inject
    public OfferAdminResource(OfferAdminService offerAdminService) {
        this.offerAdminService = offerAdminService;
    }

    @GET
    public ApiResponse<PageResponse<OfferResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("storeId") Long storeId, @QueryParam("search") String search,
            @QueryParam("isActive") Boolean isActive, @QueryParam("isVerified") Boolean isVerified
    ) { return ApiResponse.ok(offerAdminService.list(page, size, storeId, search, isActive, isVerified)); }

    @GET @Path("/{id}") public ApiResponse<OfferResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(offerAdminService.getById(id)); }
    @POST @RequirePermission(PermissionConstants.OFFER_CREATE) public ApiResponse<OfferResponse> create(@Valid OfferRequest req) { return ApiResponse.created(offerAdminService.create(req)); }
    @PUT @Path("/{id}") @RequirePermission(PermissionConstants.OFFER_UPDATE) public ApiResponse<OfferResponse> update(@PathParam("id") Long id, @Valid OfferRequest req) { return ApiResponse.ok(offerAdminService.update(id, req)); }
    @PUT @Path("/{id}/verify") @RequirePermission(PermissionConstants.OFFER_VERIFY) public ApiResponse<OfferResponse> verifyPut(@PathParam("id") Long id) { return ApiResponse.ok(offerAdminService.toggleVerify(id)); }
    @PATCH @Path("/{id}/verify") @RequirePermission(PermissionConstants.OFFER_VERIFY) public ApiResponse<OfferResponse> verifyPatch(@PathParam("id") Long id) { return ApiResponse.ok(offerAdminService.toggleVerify(id)); }
    @PUT @Path("/{id}/toggle-status") @RequirePermission(PermissionConstants.OFFER_UPDATE) public ApiResponse<OfferResponse> togglePut(@PathParam("id") Long id) { return ApiResponse.ok(offerAdminService.toggleStatus(id)); }
    @PATCH @Path("/{id}/toggle-status") @RequirePermission(PermissionConstants.OFFER_UPDATE) public ApiResponse<OfferResponse> togglePatch(@PathParam("id") Long id) { return ApiResponse.ok(offerAdminService.toggleStatus(id)); }
    @POST @Path("/{id}/clone") @RequirePermission(PermissionConstants.OFFER_CLONE) public ApiResponse<OfferResponse> cloneOffer(@PathParam("id") Long id) { return ApiResponse.created(offerAdminService.cloneOffer(id)); }
    @PATCH @Path("/reorder") @RequirePermission(PermissionConstants.OFFER_UPDATE) public ApiResponse<Void> reorder(ReorderRequest req) { offerAdminService.reorder(req != null ? req.items() : null); return ApiResponse.ok("Reordered", null); }
    @DELETE @Path("/{id}") @RequirePermission(PermissionConstants.OFFER_DELETE) public ApiResponse<Void> delete(@PathParam("id") Long id) { offerAdminService.delete(id); return ApiResponse.ok("Offer deleted", null); }
}
