package com.heygoodly.portal.common.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Path("/api/v1/health")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class HealthResource {

    @ConfigProperty(name = "app.site.slug", defaultValue = "heygoodly")
    String siteSlug;

    @GET
    public ApiResponse<Map<String, Object>> apiHealth() {
        return ApiResponse.ok(buildStatus());
    }

    public Map<String, Object> buildStatus() {
        Runtime rt = Runtime.getRuntime();
        long usedMb = (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024);
        long maxMb = rt.maxMemory() / (1024 * 1024);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("status", "UP");
        map.put("engine", "quarkus-native-3.17.6");
        map.put("javaVersion", System.getProperty("java.version"));
        map.put("siteSlug", siteSlug);
        map.put("heapUsedMb", usedMb);
        map.put("heapMaxMb", maxMb);
        map.put("timestamp", Instant.now().toString());
        return map;
    }
}
