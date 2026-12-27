package com.heygoodly.portal.modules.ai.automation.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.modules.auth.security.RequirePermission;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.ai.automation.entity.AiAutomationJobEntity;
import com.heygoodly.portal.modules.ai.automation.entity.AiNewsSourceEntity;
import com.heygoodly.portal.modules.ai.automation.entity.AiPromptSettingsEntity;
import com.heygoodly.portal.modules.ai.automation.entity.AiWritingRuleEntity;
import com.heygoodly.portal.modules.ai.automation.service.AiAutomationService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;
import java.util.Map;

@Path("/api/v1/admin/ai/automation")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission({PermissionConstants.POST_CREATE, PermissionConstants.SETTING_GENERAL})
public class AiAutomationResource {

    private final AiAutomationService service;

    @Inject
    public AiAutomationResource(AiAutomationService service) {
        this.service = service;
    }

    @GET @Path("/health")
    public ApiResponse<Map<String, Object>> health() {
        return ApiResponse.ok(service.getResearchHealth());
    }

    @POST @Path("/brand")
    public ApiResponse<AiAutomationJobEntity> launchBrand(AiAutomationService.BrandLaunchRequest req) {
        return ApiResponse.created(service.launchBrand(req, "MANUAL"));
    }

    @POST @Path("/brand/batch")
    public ApiResponse<List<AiAutomationJobEntity>> launchBrandBatch(List<AiAutomationService.BrandLaunchRequest> rows) {
        return ApiResponse.created(service.launchBrandBatch(rows));
    }

    @POST @Path("/brand/batch/check")
    public ApiResponse<AiAutomationService.BatchCheckSummary> checkBrandBatch(List<AiAutomationService.BrandLaunchRequest> rows) {
        return ApiResponse.ok(service.checkBrandBatch(rows));
    }

    @POST @Path("/suggest-keywords")
    public ApiResponse<Map<String, Object>> suggestKeywords(AiAutomationService.SuggestKeywordsRequest req) {
        return ApiResponse.ok(service.suggestSeoKeywords(req));
    }

    @POST @Path("/import-sheet")
    public ApiResponse<Map<String, String>> importGoogleSheet(Map<String, String> req) {
        String url = req != null ? req.get("sheetUrl") : null;
        return ApiResponse.ok(Map.of("csv", service.fetchGoogleSheetCsv(url)));
    }

    @GET @Path("/jobs")
    public ApiResponse<PageResponse<AiAutomationJobEntity>> listJobs(
            @QueryParam("status") String status,
            @QueryParam("search") String search,
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("40") int size
    ) {
        return ApiResponse.ok(service.listJobsPage(status, search, page, size));
    }

    @POST @Path("/jobs/{id}/retry")
    public ApiResponse<AiAutomationJobEntity> retryJob(@PathParam("id") Long id) {
        return ApiResponse.ok(service.retryJob(id));
    }

    @DELETE @Path("/jobs/{id}")
    public ApiResponse<Void> deleteJob(@PathParam("id") Long id) {
        service.deleteJob(id);
        return ApiResponse.ok(null);
    }

    @GET @Path("/analytics")
    public ApiResponse<Map<String, Object>> analytics() {
        return ApiResponse.ok(service.getAnalytics());
    }

    @GET @Path("/settings")
    public ApiResponse<AiPromptSettingsEntity> getSettings() {
        return ApiResponse.ok(service.getPromptSettings());
    }

    @PUT @Path("/settings")
    public ApiResponse<AiPromptSettingsEntity> saveSettings(AiPromptSettingsEntity req) {
        return ApiResponse.ok(service.savePromptSettings(req));
    }

    @GET @Path("/writing-rules")
    public ApiResponse<List<AiWritingRuleEntity>> listRules() {
        return ApiResponse.ok(service.listWritingRules());
    }

    @POST @Path("/writing-rules")
    public ApiResponse<AiWritingRuleEntity> saveRule(AiWritingRuleEntity req) {
        return ApiResponse.ok(service.saveWritingRule(req));
    }
}
