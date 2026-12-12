package com.heygoodly.portal.modules.tag.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.tag.entity.TagEntity;
import com.heygoodly.portal.modules.tag.repository.TagRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.List;

@ApplicationScoped
public class TagService {

    public record TagResponse(
            Long id, String name, String slug, String description, String color,
            Boolean isFeatured, Boolean isActive,
            Long postsCount, Long storesCount, Long offersCount, Long mediaCount, Long totalUsageCount,
            Instant createdAt, Instant updatedAt
    ) {}

    public record TagRequest(@NotBlank(message = "Tag name is required") String name, String slug, String description, String color, Boolean isFeatured, Boolean isActive) {}

    private final TagRepository tagRepo;

    @Inject
    public TagService(TagRepository tagRepo) {
        this.tagRepo = tagRepo;
    }

    public List<TagResponse> listActive(boolean onlyFeatured) {
        return tagRepo.findActive(onlyFeatured).stream().map(this::toDto).toList();
    }

    public List<String> listTrending() {
        return tagRepo.findTrending(12).stream().map(t -> t.name).toList();
    }

    public TagResponse getPublicBySlug(String slug) {
        return toDto(tagRepo.findPublicBySlug(slug)
                .orElseThrow(() -> AppException.notFound("Tag not found: " + slug)));
    }

    public PageResponse<TagResponse> listAdmin(int page, int size, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        Sort sort = Sort.by("isFeatured", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<TagEntity> query = (search != null && !search.isBlank())
                ? tagRepo.find("isDeleted = false and (lower(name) like lower(?1) or lower(slug) like lower(?1))", sort, "%" + search.trim() + "%")
                : tagRepo.find("isDeleted = false", sort);
        long total = query.count();
        List<TagResponse> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDto).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    public TagResponse getById(Long id) { return toDto(findActive(id)); }

    @Transactional
    public TagResponse create(TagRequest req) {
        TagEntity t = new TagEntity();
        apply(t, req);
        tagRepo.persist(t);
        return toDto(t);
    }

    @Transactional
    public TagResponse update(Long id, TagRequest req) {
        TagEntity t = findActive(id);
        apply(t, req);
        return toDto(t);
    }

    @Transactional
    public void delete(Long id) { findActive(id).isDeleted = true; }

    private TagEntity findActive(Long id) {
        return tagRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("Tag not found: " + id));
    }

    private void apply(TagEntity t, TagRequest req) {
        if (req == null) return;
        if (req.name() != null) t.name = req.name().trim();
        t.slug = (req.slug() != null && !req.slug().isBlank()) ? SlugUtils.toSlug(req.slug()) : SlugUtils.toSlug(t.name);
        t.description = req.description();
        t.color = req.color();
        if (req.isFeatured() != null) t.isFeatured = req.isFeatured();
        if (req.isActive() != null) t.isActive = req.isActive();
    }

    private TagResponse toDto(TagEntity t) {
        return new TagResponse(t.id, t.name, t.slug, t.description, t.color, t.isFeatured, t.isActive, 0L, 0L, 0L, 0L, 0L, t.createdAt, t.updatedAt);
    }
}
