package com.heygoodly.portal.modules.audit.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.audit.service.AuditLogService;
import com.heygoodly.portal.modules.audit.service.AuditLogService.AuditLogResponse;
import com.heygoodly.portal.modules.audit.service.AuditLogService.CreateAuditLogRequest;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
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

import java.util.Map;

@Path("/api/v1/admin")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RequirePermission(PermissionConstants.AUDIT_VIEW)
@RunOnVirtualThread
public class AuditLogAdminResource {

    private final AuditLogService auditLogService;
    private final AuthContext authContext;

    @Inject
    public AuditLogAdminResource(AuditLogService auditLogService, AuthContext authContext) {
        this.auditLogService = auditLogService;
        this.authContext = authContext;
    }

    @GET @Path("/audit")
    public ApiResponse<PageResponse<AuditLogResponse>> listAudit(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("25") int size,
            @QueryParam("module") String module, @QueryParam("action") String action, @QueryParam("search") String search
    ) { return ApiResponse.ok(auditLogService.list(page, size, module, action, search)); }

    @GET @Path("/tracing")
    public ApiResponse<PageResponse<AuditLogResponse>> listTracing(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("25") int size,
            @QueryParam("module") String module, @QueryParam("action") String action, @QueryParam("search") String search
    ) { return ApiResponse.ok(auditLogService.list(page, size, module, action, search)); }

    @GET @Path("/audit/stats") public ApiResponse<Map<String, Object>> statsAudit() { return ApiResponse.ok(auditLogService.stats()); }
    @GET @Path("/tracing/stats") public ApiResponse<Map<String, Object>> statsTracing() { return ApiResponse.ok(auditLogService.stats()); }
    @GET @Path("/audit/{id}") public ApiResponse<AuditLogResponse> getAudit(@PathParam("id") Long id) { return ApiResponse.ok(auditLogService.getById(id)); }
    @GET @Path("/tracing/{id}") public ApiResponse<AuditLogResponse> getTracing(@PathParam("id") Long id) { return ApiResponse.ok(auditLogService.getById(id)); }

    @POST @Path("/audit")
    public ApiResponse<AuditLogResponse> createAudit(CreateAuditLogRequest req) {
        return ApiResponse.created(auditLogService.record(authContext.getUserId(), authContext.getEmail(), req));
    }

    @POST @Path("/tracing")
    public ApiResponse<AuditLogResponse> createTracing(CreateAuditLogRequest req) {
        return ApiResponse.created(auditLogService.record(authContext.getUserId(), authContext.getEmail(), req));
    }
}
