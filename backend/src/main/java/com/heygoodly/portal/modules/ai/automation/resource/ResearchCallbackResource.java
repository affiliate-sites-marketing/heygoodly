package com.heygoodly.portal.modules.ai.automation.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.ai.automation.service.AiAutomationService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.Map;

@Path("/api/v1/webhooks")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class ResearchCallbackResource {

    private final AiAutomationService service;

    @Inject
    public ResearchCallbackResource(AiAutomationService service) {
        this.service = service;
    }

    @POST
    @Path("/research-callback")
    public ApiResponse<Map<String, String>> receiveCallback(
            @HeaderParam("X-Research-Signature") String signature,
            String rawBody
    ) {
        service.handleResearchCallback(signature, rawBody);
        return ApiResponse.ok(Map.of("received", "ok"));
    }
}
