package com.heygoodly.portal.modules.ai.automation.repository;

import com.heygoodly.portal.modules.ai.automation.entity.AiAutomationJobEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class AiAutomationJobRepository implements PanacheRepository<AiAutomationJobEntity> {

    public List<AiAutomationJobEntity> listRecent(String status, int page, int size) {
        if (status != null && !status.isBlank()) {
            return find("status = ?1", Sort.descending("createdAt"), status.toUpperCase())
                    .page(Page.of(page, size)).list();
        }
        return findAll(Sort.descending("createdAt")).page(Page.of(page, size)).list();
    }

    public List<AiAutomationJobEntity> listFailedOrPaused(int size) {
        return find("status in ('FAILED','PAUSED_OUT_OF_CREDITS','NEEDS_MANUAL_INPUT')", Sort.descending("updatedAt"))
                .page(Page.of(0, size)).list();
    }

    public long sumCreditsUsed() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(j.creditsUsed), 0) FROM AiAutomationJobEntity j")
                .getSingleResult();
        return res instanceof Number n ? n.longValue() : 0L;
    }

    public long sumTokensUsed() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(j.tokensUsed), 0) FROM AiAutomationJobEntity j")
                .getSingleResult();
        return res instanceof Number n ? n.longValue() : 0L;
    }
}
