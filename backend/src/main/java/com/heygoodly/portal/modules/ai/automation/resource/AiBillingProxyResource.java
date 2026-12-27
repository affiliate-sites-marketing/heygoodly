package com.heygoodly.portal.modules.ai.automation.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.modules.auth.security.RequirePermission;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.heygoodly.portal.common.dto.ApiResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

/**
 * Server-to-server proxy forwarding /api/v1/admin/ai-billing/* to core-hub with hidden SITE_API_KEY.
 */
@Path("/api/v1/admin/ai-billing")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission(PermissionConstants.SETTING_GENERAL)
public class AiBillingProxyResource {

    private final String coreHubUrl;
    private final String siteApiKey;
    private final HttpClient httpClient;

    @Inject
    public AiBillingProxyResource(
            @ConfigProperty(name = "app.corehub.base-url") String coreHubUrl,
            @ConfigProperty(name = "app.corehub.site-api-key") java.util.Optional<String> siteApiKey
    ) {
        this.coreHubUrl = coreHubUrl.replaceAll("/+$", "");
        this.siteApiKey = siteApiKey.orElse("");
        this.httpClient = SharedHttpClient.defaultClient();
    }

    @GET @Path("/quota")
    public Response quota() {
        return forwardGet("/quota");
    }

    @GET @Path("/plans")
    public Response plans() {
        return forwardGet("/billing/plans");
    }

    @GET @Path("/orders")
    public Response orders(
            @QueryParam("includeCancelled") @DefaultValue("true") boolean includeCancelled,
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("20") int size
    ) {
        return forwardGet("/billing/orders?includeCancelled=" + includeCancelled + "&page=" + page + "&size=" + size);
    }

    @POST @Path("/orders")
    public Response createOrder(String body) {
        return forwardPost("/billing/orders", body);
    }

    @GET @Path("/orders/{code}/status")
    public Response orderStatus(@PathParam("code") String code) {
        return forwardGet("/billing/orders/" + code + "/status");
    }

    @POST @Path("/orders/{code}/cancel")
    public Response cancelOrder(@PathParam("code") String code) {
        return forwardPost("/billing/orders/" + code + "/cancel", "{}");
    }

    @GET @Path("/usage")
    public Response usage(
            @QueryParam("actionTag") String actionTag,
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("30") int size
    ) {
        String qs = "/billing/usage?page=" + page + "&size=" + size;
        if (actionTag != null && !actionTag.isBlank()) {
            qs += "&actionTag=" + java.net.URLEncoder.encode(actionTag.trim(), java.nio.charset.StandardCharsets.UTF_8);
        }
        return forwardGet(qs);
    }

    @GET @Path("/usage-summary")
    public Response usageSummary() {
        return forwardGet("/billing/usage-summary");
    }

    private Response forwardGet(String path) {
        if (siteApiKey == null || siteApiKey.isBlank()) {
            return Response.ok(ApiResponse.ok(Map.of("configured", false, "message", "SITE_API_KEY chưa được cấu hình"))).build();
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl + path))
                    .timeout(Duration.ofSeconds(8))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return Response.status(resp.statusCode()).type(MediaType.APPLICATION_JSON).entity(resp.body()).build();
        } catch (Exception e) {
            return Response.status(502).type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error("CORE_HUB_UNREACHABLE", e.getMessage())).build();
        }
    }

    private Response forwardPost(String path, String body) {
        if (siteApiKey == null || siteApiKey.isBlank()) {
            return Response.status(400).type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error("SITE_KEY_MISSING", "SITE_API_KEY chưa được cấu hình")).build();
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubUrl + path))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body != null ? body : "{}"))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return Response.status(resp.statusCode()).type(MediaType.APPLICATION_JSON).entity(resp.body()).build();
        } catch (Exception e) {
            return Response.status(502).type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error("CORE_HUB_UNREACHABLE", e.getMessage())).build();
        }
    }
}
