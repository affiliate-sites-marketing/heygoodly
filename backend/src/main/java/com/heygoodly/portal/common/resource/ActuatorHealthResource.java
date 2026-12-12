package com.heygoodly.portal.common.resource;

import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.Map;

@Path("/actuator/health")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class ActuatorHealthResource {

    @Inject
    HealthResource healthResource;

    @GET
    public Map<String, Object> actuatorHealth() {
        return healthResource.buildStatus();
    }
}
