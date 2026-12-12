package com.heygoodly.portal.modules.category.repository;

import com.heygoodly.portal.modules.category.entity.CategoryEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class CategoryRepository implements PanacheRepository<CategoryEntity> {

    public long countAllNotDeleted() {
        return count("isDeleted = false");
    }

    public Optional<CategoryEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public Optional<CategoryEntity> findPublicBySlug(String slug) {
        return find("slug = ?1 and isDeleted = false and isActive = true", slug).firstResultOptional();
    }

    public List<CategoryEntity> findHomeCategories() {
        return list("isDeleted = false and isActive = true and showOnHome = true", Sort.by("sortOrder").and("id"));
    }

    public List<CategoryEntity> findByIds(java.util.Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        return list("id in ?1", ids);
    }

    public List<Long> findIdsBySlug(String slug) {
        return list("slug = ?1 and isDeleted = false", slug).stream().map(c -> c.id).toList();
    }
}
