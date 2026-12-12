package com.heygoodly.portal.modules.post.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.category.entity.CategoryEntity;
import com.heygoodly.portal.modules.category.repository.CategoryRepository;
import com.heygoodly.portal.modules.post.entity.PostEntity;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.user.entity.UserEntity;
import com.heygoodly.portal.modules.user.repository.UserRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class PostPublicService {

    public record PostSummaryResponse(
            Long id, String title, String slug, String image, String excerpt,
            Long categoryId, String categoryName, String categorySlug,
            Long storeId, String storeSlug, String storeName,
            String authorName, String authorAvatar, String authorRole,
            String readTime, BigDecimal rating, List<String> tags,
            boolean isFeatured, boolean isHero, boolean isActive,
            Instant publishedAt, long viewCount, String status, int sortOrder
    ) {}

    public record PostDetailResponse(
            Long id, String title, String slug, String image, String excerpt, String content,
            Long categoryId, String categoryName, String categorySlug,
            Long storeId, String storeSlug, String storeName,
            String authorName, String authorAvatar, String authorRole, String authorBio,
            String readTime, BigDecimal rating, List<String> tags,
            Map<String, Object> sidebarConfig,
            boolean isFeatured, boolean isHero, boolean isActive,
            Instant publishedAt, long viewCount,
            String metaTitle, String metaKeywords, String metaDescription, String canonicalUrl,
            String status, Integer sortOrder
    ) {}

    private final PostRepository postRepo;
    private final CategoryRepository categoryRepo;
    private final StoreRepository storeRepo;
    private final UserRepository userRepo;
    private final JsonUtils jsonUtils;

    @Inject
    public PostPublicService(
            PostRepository postRepo,
            CategoryRepository categoryRepo,
            StoreRepository storeRepo,
            UserRepository userRepo,
            JsonUtils jsonUtils
    ) {
        this.postRepo = postRepo;
        this.categoryRepo = categoryRepo;
        this.storeRepo = storeRepo;
        this.userRepo = userRepo;
        this.jsonUtils = jsonUtils;
    }

    public List<PostSummaryResponse> getHomeFeatured() {
        List<PostEntity> rows = postRepo.find(
                        "isDeleted = false and isActive = true and (isHero = true or isFeatured = true)",
                        Sort.by("isHero", Sort.Direction.Descending).and("sortOrder").and("publishedAt", Sort.Direction.Descending))
                .page(Page.of(0, 8))
                .list();
        return toSummaries(rows);
    }

    public List<PostSummaryResponse> getEditorPicks() {
        List<PostEntity> rows = postRepo.find(
                        "isDeleted = false and isActive = true and isFeatured = true",
                        Sort.by("sortOrder").and("publishedAt", Sort.Direction.Descending))
                .page(Page.of(0, 8))
                .list();
        return toSummaries(rows);
    }

    public PageResponse<PostSummaryResponse> getPublicPosts(
            int page, int size, Long categoryId, String categorySlug, String storeSlug, String search, Boolean featured
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));

        StringBuilder where = new StringBuilder("isDeleted = false and isActive = true");
        Parameters params = new Parameters();

        if (categoryId != null) {
            where.append(" and categoryId = :catId");
            params.and("catId", categoryId);
        }
        if (categorySlug != null && !categorySlug.isBlank()) {
            List<Long> catIds = categoryRepo.findIdsBySlug(categorySlug.trim());
            if (catIds.isEmpty()) return PageResponse.of(List.of(), safePage, safeSize, 0);
            where.append(" and categoryId in (:catIds)");
            params.and("catIds", catIds);
        }
        if (storeSlug != null && !storeSlug.isBlank()) {
            List<Long> storeIds = storeRepo.findIdsBySlug(storeSlug.trim());
            if (storeIds.isEmpty()) return PageResponse.of(List.of(), safePage, safeSize, 0);
            where.append(" and storeId in (:storeIds)");
            params.and("storeIds", storeIds);
        }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(title) like lower(:q) or lower(excerpt) like lower(:q) or lower(slug) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        if (Boolean.TRUE.equals(featured)) {
            where.append(" and isFeatured = true");
        }

        Sort sort = Sort.by("sortOrder").and("publishedAt", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<PostEntity> query = postRepo.find(where.toString(), sort, params);
        long total = query.count();
        List<PostEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(toSummaries(rows), safePage, safeSize, total);
    }

    @Transactional
    public PostDetailResponse getPostBySlug(String slug) {
        PostEntity p = postRepo.findPublicBySlug(slug)
                .orElseThrow(() -> AppException.notFound("Post not found: " + slug));

        p.viewCount = (p.viewCount == null ? 0L : p.viewCount) + 1L;

        CategoryEntity cat = p.categoryId != null ? categoryRepo.findById(p.categoryId) : null;
        StoreEntity st = p.storeId != null ? storeRepo.findById(p.storeId) : null;
        UserEntity author = p.authorId != null ? userRepo.findById(p.authorId) : null;

        String resolvedAuthorName = (p.authorName != null && !p.authorName.isBlank())
                ? p.authorName : (author != null ? author.fullName : "Editorial Team");
        String resolvedAuthorRole = (p.authorRole != null && !p.authorRole.isBlank())
                ? p.authorRole : (author != null && author.department != null ? author.department : "Senior Editor");

        return new PostDetailResponse(
                p.id, p.title, p.slug, p.image, p.excerpt, p.content,
                p.categoryId, cat != null ? cat.name : null, cat != null ? cat.slug : null,
                p.storeId, st != null ? st.slug : null, st != null ? st.name : null,
                resolvedAuthorName, author != null ? author.avatar : null,
                resolvedAuthorRole, author != null ? author.bio : null,
                p.readTime, p.rating, jsonUtils.parseStringList(p.tags),
                jsonUtils.parseMap(p.sidebarConfig),
                Boolean.TRUE.equals(p.isFeatured), Boolean.TRUE.equals(p.isHero), Boolean.TRUE.equals(p.isActive),
                p.publishedAt, p.viewCount,
                p.metaTitle, p.metaKeywords, p.metaDescription, p.canonicalUrl,
                p.status, p.sortOrder
        );
    }

    public List<PostSummaryResponse> toSummaries(List<PostEntity> rows) {
        if (rows.isEmpty()) return List.of();
        List<Long> catIds = rows.stream().map(p -> p.categoryId).filter(id -> id != null).distinct().toList();
        List<Long> storeIds = rows.stream().map(p -> p.storeId).filter(id -> id != null).distinct().toList();
        List<Long> authorIds = rows.stream().map(p -> p.authorId).filter(id -> id != null).distinct().toList();

        Map<Long, CategoryEntity> cats = new HashMap<>();
        categoryRepo.findByIds(catIds).forEach(c -> cats.put(c.id, c));
        Map<Long, StoreEntity> stores = new HashMap<>();
        storeRepo.findByIds(storeIds).forEach(s -> stores.put(s.id, s));
        Map<Long, UserEntity> authors = new HashMap<>();
        userRepo.findByIds(authorIds).forEach(u -> authors.put(u.id, u));

        return rows.stream().map(p -> {
            CategoryEntity cat = p.categoryId != null ? cats.get(p.categoryId) : null;
            StoreEntity st = p.storeId != null ? stores.get(p.storeId) : null;
            UserEntity author = p.authorId != null ? authors.get(p.authorId) : null;
            String authorName = (p.authorName != null && !p.authorName.isBlank())
                    ? p.authorName : (author != null ? author.fullName : "Editorial Team");
            String authorRole = (p.authorRole != null && !p.authorRole.isBlank())
                    ? p.authorRole : (author != null ? author.department : null);
            return new PostSummaryResponse(
                    p.id, p.title, p.slug, p.image, p.excerpt,
                    p.categoryId, cat != null ? cat.name : null, cat != null ? cat.slug : null,
                    p.storeId, st != null ? st.slug : null, st != null ? st.name : null,
                    authorName, author != null ? author.avatar : null, authorRole,
                    p.readTime, p.rating, jsonUtils.parseStringList(p.tags),
                    Boolean.TRUE.equals(p.isFeatured), Boolean.TRUE.equals(p.isHero), Boolean.TRUE.equals(p.isActive),
                    p.publishedAt, p.viewCount != null ? p.viewCount : 0L,
                    p.status, p.sortOrder != null ? p.sortOrder : 0
            );
        }).toList();
    }
}
