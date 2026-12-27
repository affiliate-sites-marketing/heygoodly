package com.heygoodly.portal.modules.ai.knowledge.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.modules.auth.security.RequirePermission;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.ai.knowledge.entity.AiFeedbackLogEntity;
import com.heygoodly.portal.modules.ai.knowledge.entity.AiKnowledgeDocEntity;
import com.heygoodly.portal.modules.ai.knowledge.service.AiKnowledgeService;
import com.heygoodly.portal.modules.ai.knowledge.service.AiQualityGateService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;
import java.util.Map;

@Path("/api/v1/admin/ai/knowledge")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission(PermissionConstants.SETTING_GENERAL)
public class AiKnowledgeAdminResource {

    private final AiKnowledgeService kbService;
    private final AiQualityGateService qualityGate;

    @Inject
    public AiKnowledgeAdminResource(AiKnowledgeService kbService, AiQualityGateService qualityGate) {
        this.kbService = kbService;
        this.qualityGate = qualityGate;
    }

    @GET
    @Path("/stats")
    public ApiResponse<Map<String, Object>> stats() {
        return ApiResponse.ok(kbService.getStats());
    }

    @GET
    @Path("/docs")
    public ApiResponse<List<AiKnowledgeDocEntity>> listDocs(
            @QueryParam("docType") String docType,
            @QueryParam("activeOnly") Boolean activeOnly
    ) {
        return ApiResponse.ok(kbService.listDocs(docType, activeOnly));
    }

    @POST
    @Path("/docs")
    public ApiResponse<AiKnowledgeDocEntity> saveDoc(AiKnowledgeDocEntity req) {
        return ApiResponse.ok(kbService.saveDoc(req, "admin"));
    }

    @DELETE
    @Path("/docs/{id}")
    public ApiResponse<Void> deleteDoc(@PathParam("id") Long id) {
        kbService.deleteDoc(id);
        return ApiResponse.ok(null);
    }

    @GET
    @Path("/search-preview")
    public ApiResponse<Map<String, Object>> searchPreview(
            @QueryParam("q") String query,
            @QueryParam("limit") @DefaultValue("5") int limit
    ) {
        return ApiResponse.ok(Map.of(
                "chunks", kbService.searchRelevantChunks(query, limit),
                "compiledContext", kbService.buildPromptContext(query, null, null)
        ));
    }

    @GET
    @Path("/feedback")
    public ApiResponse<List<AiFeedbackLogEntity>> listFeedback(@QueryParam("limit") @DefaultValue("30") int limit) {
        return ApiResponse.ok(kbService.listRecentFeedback(limit));
    }

    @POST
    @Path("/feedback")
    public ApiResponse<AiFeedbackLogEntity> recordFeedback(AiFeedbackLogEntity req) {
        return ApiResponse.created(kbService.recordFeedback(req, "admin"));
    }

    @POST
    @Path("/quality-check")
    public ApiResponse<Map<String, Object>> checkQuality(Map<String, String> body) {
        String title = body != null ? body.getOrDefault("title", "") : "";
        String content = body != null ? body.getOrDefault("content", "") : "";
        return ApiResponse.ok(qualityGate.evaluatePost(title, content, kbService.getCachedPromptSettings()));
    }
}
