package com.heygoodly.portal.modules.post.repository;

import com.heygoodly.portal.modules.post.entity.PostEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Optional;

@ApplicationScoped
public class PostRepository implements PanacheRepository<PostEntity> {

    public long countAllNotDeleted() {
        return count("isDeleted = false");
    }

    public long countPublished() {
        return count("isDeleted = false and isActive = true");
    }

    public long countFeatured() {
        return count("isDeleted = false and isFeatured = true");
    }

    public long sumTotalViews() {
        Long sum = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(p.viewCount), 0) FROM PostEntity p WHERE p.isDeleted = false", Long.class)
                .getSingleResult();
        return sum != null ? sum : 0L;
    }

    public Optional<PostEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public Optional<PostEntity> findPublicBySlug(String slug) {
        return find("slug = ?1 and isDeleted = false and isActive = true", slug).firstResultOptional();
    }

    public java.util.Map<Long, Long> countActiveByCategoryIds(java.util.Collection<Long> categoryIds) {
        java.util.Map<Long, Long> map = new java.util.HashMap<>();
        if (categoryIds == null || categoryIds.isEmpty()) return map;
        getEntityManager()
                .createQuery("SELECT p.categoryId, COUNT(p) FROM PostEntity p WHERE p.isDeleted = false AND p.isActive = true AND p.categoryId IN :ids GROUP BY p.categoryId", Object[].class)
                .setParameter("ids", categoryIds).getResultList()
                .forEach(r -> map.put((Long) r[0], (Long) r[1]));
        return map;
    }
}
