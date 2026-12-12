package com.heygoodly.portal.modules.tag.repository;

import com.heygoodly.portal.modules.tag.entity.TagEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class TagRepository implements PanacheRepository<TagEntity> {

    public List<TagEntity> findActive(boolean onlyFeatured) {
        String query = onlyFeatured ? "isDeleted = false and isActive = true and isFeatured = true" : "isDeleted = false and isActive = true";
        return list(query, Sort.by("isFeatured", Sort.Direction.Descending).and("name"));
    }

    public List<TagEntity> findTrending(int limit) {
        return find("isDeleted = false and isActive = true", Sort.by("isFeatured", Sort.Direction.Descending).and("id", Sort.Direction.Descending))
                .page(Page.of(0, limit))
                .list();
    }

    public Optional<TagEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public Optional<TagEntity> findPublicBySlug(String slug) {
        return find("slug = ?1 and isDeleted = false and isActive = true", slug).firstResultOptional();
    }
}
