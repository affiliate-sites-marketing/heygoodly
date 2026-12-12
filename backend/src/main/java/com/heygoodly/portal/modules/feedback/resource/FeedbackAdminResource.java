package com.heygoodly.portal.modules.feedback.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.feedback.service.FeedbackService;
import com.heygoodly.portal.modules.feedback.service.FeedbackService.FeedbackResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

@Path("/api/v1/admin/feedbacks")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class FeedbackAdminResource {

    private final FeedbackService feedbackService;

    @Inject
    public FeedbackAdminResource(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @GET
    @RequirePermission(PermissionConstants.FEEDBACK_VIEW)
    public ApiResponse<PageResponse<FeedbackResponse>> listAdmin(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("isRead") Boolean isRead,
            @QueryParam("type") String type,
            @QueryParam("search") String search
    ) { return ApiResponse.ok(feedbackService.listAdmin(page, size, isRead, type, search)); }

    @PATCH @Path("/{id}/read")
    @RequirePermission(PermissionConstants.FEEDBACK_VIEW)
    public ApiResponse<FeedbackResponse> markRead(@PathParam("id") Long id) { return ApiResponse.ok(feedbackService.markRead(id)); }

    @DELETE @Path("/{id}")
    @RequirePermission(PermissionConstants.FEEDBACK_DELETE)
    public ApiResponse<Void> delete(@PathParam("id") Long id) { feedbackService.delete(id); return ApiResponse.ok("Feedback deleted", null); }
}
