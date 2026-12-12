package com.heygoodly.portal.modules.audit.repository;

import com.heygoodly.portal.modules.audit.entity.AuditLogEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class AuditLogRepository implements PanacheRepository<AuditLogEntity> {

    public List<AuditLogEntity> findRecent(int limit) {
        return findAll(Sort.by("createdAt", Sort.Direction.Descending).and("id", Sort.Direction.Descending))
                .page(Page.of(0, limit))
                .list();
    }
}
