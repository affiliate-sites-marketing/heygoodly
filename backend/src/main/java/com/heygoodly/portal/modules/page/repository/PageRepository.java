package com.heygoodly.portal.modules.page.repository;

import com.heygoodly.portal.modules.page.entity.PageEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class PageRepository implements PanacheRepository<PageEntity> {

    public long countAllNotDeleted() {
        return count("isDeleted = false");
    }

    public List<PageEntity> findPublicActive() {
        return list("isDeleted = false and isActive = true", Sort.by("sortOrder").and("id"));
    }

    public Optional<PageEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public Optional<PageEntity> findPublicBySlug(String slug) {
        return find("slug = ?1 and isDeleted = false and isActive = true", slug).firstResultOptional();
    }
}
