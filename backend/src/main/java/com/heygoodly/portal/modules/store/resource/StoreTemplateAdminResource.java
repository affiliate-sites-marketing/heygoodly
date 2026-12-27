package com.heygoodly.portal.modules.store.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.modules.auth.security.RequirePermission;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.store.service.StoreAdminService;
import com.heygoodly.portal.modules.store.service.StoreAdminService.FaqTemplateDto;
import com.heygoodly.portal.modules.store.service.StoreAdminService.ReviewTemplateDto;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1/admin/store-templates")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission({PermissionConstants.STORE_UPDATE, PermissionConstants.STORE_VIEW})
public class StoreTemplateAdminResource {

    private final StoreAdminService storeAdminService;

    @Inject
    public StoreTemplateAdminResource(StoreAdminService storeAdminService) {
        this.storeAdminService = storeAdminService;
    }

    @GET @Path("/review-templates") public ApiResponse<List<ReviewTemplateDto>> listReviews() { return ApiResponse.ok(storeAdminService.listReviewTemplates()); }
    @POST @Path("/review-templates") public ApiResponse<ReviewTemplateDto> createReview(ReviewTemplateDto req) { return ApiResponse.created(storeAdminService.createReviewTemplate(req)); }
    @PUT @Path("/review-templates/{id}") public ApiResponse<ReviewTemplateDto> updateReview(@PathParam("id") Long id, ReviewTemplateDto req) { return ApiResponse.ok(storeAdminService.updateReviewTemplate(id, req)); }
    @DELETE @Path("/review-templates/{id}") public ApiResponse<Void> deleteReview(@PathParam("id") Long id) { storeAdminService.deleteReviewTemplate(id); return ApiResponse.ok("Deleted", null); }

    @GET @Path("/faq-templates") public ApiResponse<List<FaqTemplateDto>> listFaqs() { return ApiResponse.ok(storeAdminService.listFaqTemplates()); }
    @POST @Path("/faq-templates") public ApiResponse<FaqTemplateDto> createFaq(FaqTemplateDto req) { return ApiResponse.created(storeAdminService.createFaqTemplate(req)); }
    @PUT @Path("/faq-templates/{id}") public ApiResponse<FaqTemplateDto> updateFaq(@PathParam("id") Long id, FaqTemplateDto req) { return ApiResponse.ok(storeAdminService.updateFaqTemplate(id, req)); }
    @DELETE @Path("/faq-templates/{id}") public ApiResponse<Void> deleteFaq(@PathParam("id") Long id) { storeAdminService.deleteFaqTemplate(id); return ApiResponse.ok("Deleted", null); }
}
