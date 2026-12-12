package com.heygoodly.portal.common.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.Map;

@Path("/api/v1/public/health")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class PublicHealthResource {

    private final HealthResource healthResource;

    @Inject
    public PublicHealthResource(HealthResource healthResource) {
        this.healthResource = healthResource;
    }

    @GET
    public ApiResponse<Map<String, Object>> publicHealth() {
        return ApiResponse.ok(healthResource.buildStatus());
    }
}
