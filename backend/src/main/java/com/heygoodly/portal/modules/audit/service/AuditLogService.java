package com.heygoodly.portal.modules.audit.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.audit.entity.AuditLogEntity;
import com.heygoodly.portal.modules.audit.repository.AuditLogRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class AuditLogService {

    public record AuditLogResponse(
            Long id, Long userId, String userEmail, String action, String module,
            String resourceId, String resourceName, String ipAddress, String device,
            Map<String, Object> changes, String status, Instant createdAt
    ) {}

    public record CreateAuditLogRequest(
            String action, String module, String resourceId, String resourceName,
            Map<String, Object> changes, String status
    ) {}

    private final AuditLogRepository auditRepo;
    private final JsonUtils jsonUtils;

    @Inject
    public AuditLogService(AuditLogRepository auditRepo, JsonUtils jsonUtils) {
        this.auditRepo = auditRepo;
        this.jsonUtils = jsonUtils;
    }

    public PageResponse<AuditLogResponse> list(int page, int size, String module, String action, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder("1 = 1");
        Parameters params = new Parameters();
        if (module != null && !module.isBlank()) { where.append(" and lower(module) = lower(:mod)"); params.and("mod", module.trim()); }
        if (action != null && !action.isBlank()) { where.append(" and lower(action) = lower(:act)"); params.and("act", action.trim()); }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(userEmail) like lower(:q) or lower(resourceName) like lower(:q) or lower(action) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        Sort sort = Sort.by("createdAt", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<AuditLogEntity> query = auditRepo.find(where.toString(), sort, params);
        long total = query.count();
        List<AuditLogResponse> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDto).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    public Map<String, Object> stats() {
        long total = auditRepo.count();
        long failed = auditRepo.count("status <> 'SUCCESS'");
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("totalLogs", total);
        map.put("failedLogs", failed);
        map.put("successLogs", total - failed);
        return map;
    }

    public AuditLogResponse getById(Long id) {
        AuditLogEntity a = auditRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Audit log not found: " + id));
        return toDto(a);
    }

    @Transactional
    public AuditLogResponse record(Long userId, String userEmail, CreateAuditLogRequest req) {
        AuditLogEntity a = new AuditLogEntity();
        a.userId = userId;
        a.userEmail = userEmail;
        a.action = req != null && req.action() != null ? req.action() : "CUSTOM";
        a.module = req != null && req.module() != null ? req.module() : "SYSTEM";
        a.resourceId = req != null ? req.resourceId() : null;
        a.resourceName = req != null ? req.resourceName() : null;
        a.changes = req != null ? jsonUtils.toJson(req.changes()) : null;
        a.status = req != null && req.status() != null ? req.status() : "SUCCESS";
        auditRepo.persist(a);
        return toDto(a);
    }

    private AuditLogResponse toDto(AuditLogEntity a) {
        return new AuditLogResponse(
                a.id, a.userId, a.userEmail, a.action, a.module,
                a.resourceId, a.resourceName, a.ipAddress, a.device,
                jsonUtils.parseMap(a.changes), a.status, a.createdAt
        );
    }
}
