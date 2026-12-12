package com.heygoodly.portal.modules.feedback.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.feedback.service.FeedbackService;
import com.heygoodly.portal.modules.feedback.service.FeedbackService.FeedbackRequest;
import com.heygoodly.portal.modules.feedback.service.FeedbackService.FeedbackResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class FeedbackResource {

    private final FeedbackService feedbackService;

    @Inject
    public FeedbackResource(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @POST @Path("/feedbacks")
    public Response submit(@Valid FeedbackRequest req) {
        FeedbackResponse res = feedbackService.submit(req);
        return Response.status(Response.Status.CREATED).entity(ApiResponse.success(res, "Thank you for contacting us. We will get back to you shortly.")).build();
    }

    @POST @Path("/public/feedbacks")
    public Response submitPublic(@Valid FeedbackRequest req) {
        FeedbackResponse res = feedbackService.submit(req);
        return Response.status(Response.Status.CREATED).entity(ApiResponse.success(res, "Thank you for contacting us. We will get back to you shortly.")).build();
    }
}
