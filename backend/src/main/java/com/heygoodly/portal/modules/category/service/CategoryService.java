package com.heygoodly.portal.modules.category.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.category.entity.CategoryEntity;
import com.heygoodly.portal.modules.category.repository.CategoryRepository;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.Map;

@ApplicationScoped
public class CategoryService {

    public record CategoryResponse(
            Long id, String name, String slug, String type, Long parentId, String parentName,
            String image, boolean isActive, boolean showOnHome, int sortOrder,
            String description, String metaTitle, String metaKeywords, String metaDescription,
            long postCount, long storeCount
    ) {}

    public record CategoryRequest(
            @NotBlank(message = "Category name is required") String name, String slug, String type, Long parentId, String image,
            Boolean isActive, Boolean showOnHome, Integer sortOrder,
            String description, String metaTitle, String metaKeywords, String metaDescription
    ) {}

    public record ReorderItem(Long id, Integer sortOrder) {}

    private final CategoryRepository categoryRepo;
    private final PostRepository postRepo;
    private final StoreRepository storeRepo;

    @Inject
    public CategoryService(CategoryRepository categoryRepo, PostRepository postRepo, StoreRepository storeRepo) {
        this.categoryRepo = categoryRepo;
        this.postRepo = postRepo;
        this.storeRepo = storeRepo;
    }

    public PageResponse<CategoryResponse> listPublic(int page, int size, String type, String search) {
        return queryPage(page, size, type, search, true);
    }

    public PageResponse<CategoryResponse> listAdmin(int page, int size, String type, String search) {
        return queryPage(page, size, type, search, false);
    }

    public List<CategoryResponse> listHome() {
        return mapWithCounts(categoryRepo.findHomeCategories());
    }

    public CategoryResponse getPublicBySlug(String slug) {
        CategoryEntity c = categoryRepo.findPublicBySlug(slug)
                .orElseThrow(() -> AppException.notFound("Category not found: " + slug));
        return mapWithCounts(List.of(c)).getFirst();
    }

    public CategoryResponse getById(Long id) { return mapWithCounts(List.of(findActive(id))).getFirst(); }

    @Transactional
    public CategoryResponse create(CategoryRequest req) {
        CategoryEntity c = new CategoryEntity();
        apply(c, req);
        categoryRepo.persist(c);
        return mapWithCounts(List.of(c)).getFirst();
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest req) {
        CategoryEntity c = findActive(id);
        apply(c, req);
        return mapWithCounts(List.of(c)).getFirst();
    }

    @Transactional
    public void delete(Long id) { findActive(id).isDeleted = true; }

    @Transactional
    public void reorder(List<ReorderItem> items) {
        if (items == null) return;
        for (ReorderItem item : items) {
            CategoryEntity c = categoryRepo.findById(item.id());
            if (c != null && item.sortOrder() != null) c.sortOrder = item.sortOrder();
        }
    }

    private PageResponse<CategoryResponse> queryPage(int page, int size, String type, String search, boolean onlyActive) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder(onlyActive ? "isDeleted = false and isActive = true" : "isDeleted = false");
        Parameters params = new Parameters();
        if (type != null && !type.isBlank() && !"all".equalsIgnoreCase(type)) {
            where.append(" and lower(type) = lower(:type)");
            params.and("type", type.trim());
        }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(slug) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        PanacheQuery<CategoryEntity> query = categoryRepo.find(where.toString(), Sort.by("sortOrder").and("id", Sort.Direction.Descending), params);
        long total = query.count();
        List<CategoryEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(mapWithCounts(rows), safePage, safeSize, total);
    }

    private CategoryEntity findActive(Long id) {
        return categoryRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("Category not found: " + id));
    }

    private void apply(CategoryEntity c, CategoryRequest req) {
        if (req == null) return;
        if (req.name() != null) c.name = req.name().trim();
        c.slug = (req.slug() != null && !req.slug().isBlank()) ? SlugUtils.toSlug(req.slug()) : SlugUtils.toSlug(c.name);
        if (req.type() != null && !req.type().isBlank()) c.type = req.type().trim();
        c.parentId = req.parentId();
        c.image = req.image();
        if (req.isActive() != null) c.isActive = req.isActive();
        if (req.showOnHome() != null) c.showOnHome = req.showOnHome();
        if (req.sortOrder() != null) c.sortOrder = req.sortOrder();
        c.description = req.description();
        c.metaTitle = req.metaTitle();
        c.metaKeywords = req.metaKeywords();
        c.metaDescription = req.metaDescription();
    }

    private List<CategoryResponse> mapWithCounts(List<CategoryEntity> rows) {
        if (rows.isEmpty()) return List.of();
        List<Long> ids = rows.stream().map(c -> c.id).toList();
        Map<Long, Long> postCounts = postRepo.countActiveByCategoryIds(ids);
        Map<Long, Long> storeCounts = storeRepo.countActiveByCategoryIds(ids);
        return rows.stream().map(c -> new CategoryResponse(
                c.id, c.name, c.slug, c.type, c.parentId, null, c.image,
                Boolean.TRUE.equals(c.isActive), Boolean.TRUE.equals(c.showOnHome),
                c.sortOrder != null ? c.sortOrder : 0, c.description, c.metaTitle, c.metaKeywords, c.metaDescription,
                postCounts.getOrDefault(c.id, 0L), storeCounts.getOrDefault(c.id, 0L)
        )).toList();
    }
}
