package com.heygoodly.portal.modules.ai.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.modules.auth.security.RequirePermission;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.ai.service.AiAdminService;
import com.heygoodly.portal.modules.ai.service.AiImageService;
import com.heygoodly.portal.modules.ai.service.VideoRenderService;
import com.heygoodly.portal.modules.ai.service.AiAdminService.ChatMessageDto;
import com.heygoodly.portal.modules.ai.service.AiAdminService.ChatRequest;
import com.heygoodly.portal.modules.ai.service.AiAdminService.ChatResponse;
import com.heygoodly.portal.modules.ai.service.AiAdminService.ChatSessionDto;
import com.heygoodly.portal.modules.ai.service.AiAdminService.ProviderConfigDto;
import com.heygoodly.portal.modules.ai.service.AiAdminService.ProviderConfigRequest;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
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
import java.util.Map;

@Path("/api/v1/admin/ai")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission({PermissionConstants.POST_CREATE, PermissionConstants.POST_UPDATE})
public class AiAdminResource {

    private final AiAdminService aiAdminService;
    private final AiImageService aiImageService;
    private final VideoRenderService videoRenderService;
    private final AuthContext authContext;
    private final ObjectMapper objectMapper;

    @Inject
    public AiAdminResource(AiAdminService aiAdminService, AiImageService aiImageService, VideoRenderService videoRenderService, AuthContext authContext, ObjectMapper objectMapper) {
        this.aiAdminService = aiAdminService;
        this.aiImageService = aiImageService;
        this.videoRenderService = videoRenderService;
        this.authContext = authContext;
        this.objectMapper = objectMapper;
    }

    @GET @Path("/status") public ApiResponse<Map<String, Object>> status() { return ApiResponse.ok(aiAdminService.getStatus()); }
    @GET @Path("/configs") public ApiResponse<List<ProviderConfigDto>> listConfigs() { return ApiResponse.ok(aiAdminService.listConfigs()); }
    @POST @Path("/configs") public ApiResponse<ProviderConfigDto> createConfig(ProviderConfigRequest req) { return ApiResponse.created(aiAdminService.createConfig(req)); }
    @PUT @Path("/configs/{id}") public ApiResponse<ProviderConfigDto> updateConfig(@PathParam("id") Long id, ProviderConfigRequest req) { return ApiResponse.ok(aiAdminService.updateConfig(id, req)); }
    @POST @Path("/configs/{id}/set-default") public ApiResponse<ProviderConfigDto> setDefault(@PathParam("id") Long id) { return ApiResponse.ok(aiAdminService.setDefault(id)); }
    @POST @Path("/configs/{id}/toggle-fallback") public ApiResponse<ProviderConfigDto> toggleFallback(@PathParam("id") Long id) { return ApiResponse.ok(aiAdminService.toggleFallback(id)); }
    @DELETE @Path("/configs/{id}") public ApiResponse<Void> deleteConfig(@PathParam("id") Long id) { aiAdminService.deleteConfig(id); return ApiResponse.ok("Config deleted", null); }

    @GET @Path("/models")
    public ApiResponse<List<String>> listModels(@QueryParam("configId") Long configId) {
        return ApiResponse.ok(aiAdminService.fetchModels(configId, null, null));
    }

    @POST @Path("/models")
    public ApiResponse<List<String>> probeModels(Map<String, Object> body) {
        Long cfgId = body != null && body.get("configId") instanceof Number n ? n.longValue() : null;
        String baseUrl = body != null && body.get("baseUrl") instanceof String s ? s : null;
        String apiKey = body != null && body.get("apiKey") instanceof String s ? s : null;
        return ApiResponse.ok(aiAdminService.fetchModels(cfgId, baseUrl, apiKey));
    }

    @POST @Path("/test")
    public ApiResponse<Map<String, Object>> testConnection(Map<String, Object> body) {
        Long cfgId = body != null && body.get("configId") instanceof Number n ? n.longValue() : null;
        String baseUrl = body != null && body.get("baseUrl") instanceof String s ? s : null;
        String apiKey = body != null && body.get("apiKey") instanceof String s ? s : null;
        String model = body != null && body.get("model") instanceof String s ? s : null;
        return ApiResponse.ok(aiAdminService.testConnection(cfgId, baseUrl, apiKey, model));
    }

    @POST @Path("/chat")
    public ApiResponse<ChatResponse> chat(ChatRequest req) {
        return ApiResponse.ok(aiAdminService.chat(authContext.getEmail(), req));
    }

    @POST @Path("/chat/stream")
    @Produces(MediaType.SERVER_SENT_EVENTS)
    public String chatStream(ChatRequest req) {
        try {
            ChatResponse res = aiAdminService.chat(authContext.getEmail(), req);
            String chunkJson = objectMapper.writeValueAsString(Map.of("content", res.reply() != null ? res.reply() : ""));
            String doneJson = objectMapper.writeValueAsString(res);
            return "event: chunk\ndata: " + chunkJson + "\n\nevent: done\ndata: " + doneJson + "\n\n";
        } catch (Exception ex) {
            try {
                String errJson = objectMapper.writeValueAsString(Map.of("error", ex.getMessage() != null ? ex.getMessage() : "AI chat error"));
                return "event: error\ndata: " + errJson + "\n\n";
            } catch (Exception ignored) {
                return "event: error\ndata: {\"error\":\"AI chat failed\"}\n\n";
            }
        }
    }

    @GET @Path("/chat/sessions") public ApiResponse<List<ChatSessionDto>> listSessions() { return ApiResponse.ok(aiAdminService.listSessions(authContext.getEmail())); }
    @PATCH @Path("/chat/sessions/{id}") public ApiResponse<ChatSessionDto> updateSession(@PathParam("id") Long id, Map<String, Object> body) { return ApiResponse.ok(aiAdminService.updateSession(id, body)); }
    @GET @Path("/chat/sessions/{id}/messages") public ApiResponse<List<ChatMessageDto>> listMessages(@PathParam("id") Long id) { return ApiResponse.ok(aiAdminService.listMessages(id)); }
    @DELETE @Path("/chat/sessions/{id}") public ApiResponse<Void> deleteSession(@PathParam("id") Long id) { aiAdminService.deleteSession(id); return ApiResponse.ok("Session deleted", null); }

    @POST @Path("/generate-post")
    public ApiResponse<Map<String, Object>> generatePost(Map<String, Object> body) {
        return ApiResponse.ok(aiAdminService.generatePostDraft(authContext.getEmail(), body));
    }

    @POST @Path("/posts/{id}/rewrite")
    public ApiResponse<Map<String, Object>> rewritePost(@PathParam("id") Long id, Map<String, Object> body) {
        return ApiResponse.ok(aiAdminService.rewritePostWithFeedback(id, authContext.getEmail(), body));
    }

    @POST @Path("/enhance-image-prompt")
    public ApiResponse<AiImageService.EnhancePromptResponse> enhanceImagePrompt(AiImageService.EnhancePromptRequest req) {
        return ApiResponse.ok(aiImageService.enhanceImagePrompt(req));
    }

    @POST @Path("/generate-image")
    public ApiResponse<AiImageService.GenerateImageResponse> generateImage(AiImageService.GenerateImageRequest req) {
        return ApiResponse.ok(aiImageService.generateAndStoreImage(req));
    }

    @POST @Path("/extract-ad-blueprint")
    public ApiResponse<AiImageService.AdBlueprintResponse> extractAdBlueprint(AiImageService.ExtractAdBlueprintRequest req) {
        return ApiResponse.ok(aiImageService.extractAdBlueprint(req));
    }

    @GET @Path("/image-proxy")
    @Produces(MediaType.WILDCARD)
    public jakarta.ws.rs.core.Response proxyImage(@jakarta.ws.rs.QueryParam("url") String url) {
        AiImageService.ProxiedImage img = aiImageService.proxyExternalImage(url);
        return jakarta.ws.rs.core.Response.ok(img.bytes(), img.contentType())
                .header("Cache-Control", "private, max-age=600")
                .build();
    }

    @POST @Path("/video/render")
    public ApiResponse<VideoRenderService.VideoRenderJobDto> renderVideo(VideoRenderService.VideoRenderRequest req) {
        return ApiResponse.created(videoRenderService.startRenderJob(req));
    }

    @GET @Path("/video/jobs/{jobId}")
    public ApiResponse<VideoRenderService.VideoRenderJobDto> getVideoRenderJob(@PathParam("jobId") String jobId) {
        return ApiResponse.ok(videoRenderService.getJob(jobId));
    }

    @POST @Path("/auto-publish/run")
    public ApiResponse<Map<String, Object>> autoPublish() {
        return ApiResponse.ok(aiAdminService.triggerAutoPublish());
    }
}
