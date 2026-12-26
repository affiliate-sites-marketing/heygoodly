package com.heygoodly.portal.modules.social.repository;

import com.heygoodly.portal.modules.social.entity.SocialPostEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@ApplicationScoped
public class SocialPostRepository implements PanacheRepository<SocialPostEntity> {

    public List<SocialPostEntity> listRecent(String status, int page, int size) {
        if (status != null && !status.isBlank()) {
            return find("status = ?1", Sort.descending("createdAt"), status.toUpperCase())
                    .page(Page.of(page, size)).list();
        }
        return findAll(Sort.descending("createdAt")).page(Page.of(page, size)).list();
    }

    public List<SocialPostEntity> findDueScheduled(Instant now) {
        return list("status = 'SCHEDULED' and scheduledAt is not null and scheduledAt <= ?1", now);
    }

    public List<SocialPostEntity> findDueEvergreen(Instant now) {
        return list("evergreenEnabled = true and status = 'PUBLISHED' and evergreenNextAt is not null and evergreenNextAt <= ?1", now);
    }

    public List<SocialPostEntity> findBySourceIds(List<Long> sourceIds) {
        if (sourceIds == null || sourceIds.isEmpty()) return List.of();
        return list("sourceId in ?1", sourceIds);
    }

    public long sumImpressions() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(p.impressionsCount), 0) FROM SocialPostEntity p")
                .getSingleResult();
        return res instanceof Number n ? n.longValue() : 0L;
    }

    public long sumEngagements() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(p.engagementsCount), 0) FROM SocialPostEntity p")
                .getSingleResult();
        return res instanceof Number n ? n.longValue() : 0L;
    }

    public List<SocialPostEntity> topByRevenue(int limit) {
        return findAll(Sort.descending("revenueAmount", "clicksCount")).page(Page.of(0, limit)).list();
    }

    public BigDecimal sumRevenue() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(p.revenueAmount), 0) FROM SocialPostEntity p")
                .getSingleResult();
        if (res instanceof BigDecimal bd) return bd;
        return res instanceof Number n ? BigDecimal.valueOf(n.doubleValue()) : BigDecimal.ZERO;
    }

    public long sumClicks() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(p.clicksCount), 0) FROM SocialPostEntity p")
                .getSingleResult();
        return res instanceof Number n ? n.longValue() : 0L;
    }
}
