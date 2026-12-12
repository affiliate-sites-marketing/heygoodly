package com.heygoodly.portal.modules.store.repository;

import com.heygoodly.portal.modules.store.entity.StoreEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class StoreRepository implements PanacheRepository<StoreEntity> {

    public long countActive() {
        return count("isDeleted = false and isActive = true");
    }

    public long countAllNotDeleted() {
        return count("isDeleted = false");
    }

    public long countFeatured() {
        return count("isDeleted = false and isFeatured = true");
    }

    public Optional<StoreEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public Optional<StoreEntity> findPublicBySlug(String slug) {
        return find("slug = ?1 and isDeleted = false and isActive = true", slug).firstResultOptional();
    }

    public List<StoreEntity> findTopByVisits(int limit) {
        return find("isDeleted = false", Sort.by("afVisitCount", Sort.Direction.Descending).and("id", Sort.Direction.Descending))
                .page(Page.of(0, limit))
                .list();
    }

    public List<StoreEntity> findAllNotDeleted() {
        return list("isDeleted = false");
    }

    public List<StoreEntity> findByIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        return list("id in ?1", ids);
    }

    public List<Long> findIdsBySlug(String slug) {
        return list("slug = ?1 and isDeleted = false", slug).stream().map(s -> s.id).toList();
    }

    public java.util.Map<Long, Long> countActiveByCategoryIds(java.util.Collection<Long> categoryIds) {
        java.util.Map<Long, Long> map = new java.util.HashMap<>();
        if (categoryIds == null || categoryIds.isEmpty()) return map;
        getEntityManager()
                .createQuery("SELECT s.categoryId, COUNT(s) FROM StoreEntity s WHERE s.isDeleted = false AND s.isActive = true AND s.categoryId IN :ids GROUP BY s.categoryId", Object[].class)
                .setParameter("ids", categoryIds).getResultList()
                .forEach(r -> map.put((Long) r[0], (Long) r[1]));
        return map;
    }
}
