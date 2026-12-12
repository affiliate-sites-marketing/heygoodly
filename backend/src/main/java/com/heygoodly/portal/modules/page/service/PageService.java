package com.heygoodly.portal.modules.page.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.page.entity.PageEntity;
import com.heygoodly.portal.modules.page.repository.PageRepository;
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
public class PageService {

    public record PageSummaryDto(Long id, String title, String slug, String image, boolean isActive, int sortOrder, Instant createdAt, Instant updatedAt) {}
    public record PageDetailDto(Long id, String title, String slug, String image, String content, boolean isActive, int sortOrder, String metaTitle, String metaDescription, Instant createdAt, Instant updatedAt) {}
    public record PageRequest(@NotBlank(message = "Page title is required") String title, String slug, String image, @NotBlank(message = "Page content is required") String content, Boolean isActive, Integer sortOrder, String metaTitle, String metaDescription) {}
    public record ReorderItem(Long id, Integer sortOrder) {}

    private final PageRepository pageRepo;

    @Inject
    public PageService(PageRepository pageRepo) {
        this.pageRepo = pageRepo;
    }

    public List<PageSummaryDto> listPublic() {
        return pageRepo.findPublicActive().stream()
                .map(p -> new PageSummaryDto(p.id, p.title, p.slug, p.image, Boolean.TRUE.equals(p.isActive), p.sortOrder != null ? p.sortOrder : 0, p.createdAt, p.updatedAt))
                .toList();
    }

    public PageDetailDto getPublicBySlug(String slug) {
        return toDetail(pageRepo.findPublicBySlug(slug)
                .orElseThrow(() -> AppException.notFound("Page not found: " + slug)));
    }

    public PageResponse<PageDetailDto> listAdmin(int page, int size, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        Sort sort = Sort.by("sortOrder").and("id", Sort.Direction.Descending);
        PanacheQuery<PageEntity> query = (search != null && !search.isBlank())
                ? pageRepo.find("isDeleted = false and (lower(title) like lower(?1) or lower(slug) like lower(?1))", sort, "%" + search.trim() + "%")
                : pageRepo.find("isDeleted = false", sort);
        long total = query.count();
        List<PageDetailDto> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDetail).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    public PageDetailDto getById(Long id) { return toDetail(findActive(id)); }

    @Transactional
    public PageDetailDto create(PageRequest req) {
        PageEntity p = new PageEntity();
        apply(p, req);
        pageRepo.persist(p);
        return toDetail(p);
    }

    @Transactional
    public PageDetailDto update(Long id, PageRequest req) {
        PageEntity p = findActive(id);
        apply(p, req);
        return toDetail(p);
    }

    @Transactional
    public void delete(Long id) { findActive(id).isDeleted = true; }

    @Transactional
    public void reorder(List<ReorderItem> items) {
        if (items == null) return;
        for (ReorderItem item : items) {
            PageEntity p = pageRepo.findById(item.id());
            if (p != null && item.sortOrder() != null) p.sortOrder = item.sortOrder();
        }
    }

    private PageEntity findActive(Long id) {
        return pageRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("Page not found: " + id));
    }

    private void apply(PageEntity p, PageRequest req) {
        if (req == null) return;
        if (req.title() != null) p.title = req.title().trim();
        p.slug = (req.slug() != null && !req.slug().isBlank()) ? SlugUtils.toSlug(req.slug()) : SlugUtils.toSlug(p.title);
        p.image = req.image();
        if (req.content() != null) p.content = req.content();
        if (req.isActive() != null) p.isActive = req.isActive();
        if (req.sortOrder() != null) p.sortOrder = req.sortOrder();
        p.metaTitle = req.metaTitle();
        p.metaDescription = req.metaDescription();
    }

    private PageDetailDto toDetail(PageEntity p) {
        return new PageDetailDto(p.id, p.title, p.slug, p.image, p.content, Boolean.TRUE.equals(p.isActive), p.sortOrder != null ? p.sortOrder : 0, p.metaTitle, p.metaDescription, p.createdAt, p.updatedAt);
    }
}
