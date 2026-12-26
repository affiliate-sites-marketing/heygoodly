package com.heygoodly.portal.modules.post.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.post.entity.PostEntity;
import com.heygoodly.portal.modules.post.enums.PostStatus;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostDetailResponse;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostSummaryResponse;
import com.heygoodly.portal.modules.social.service.SocialService;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class PostAdminService {

    public record SocialShareOption(Boolean enabled, String publishMode, String tonePreset) {}

    public record PostRequest(
            @NotBlank(message = "Post title is required") String title, String slug, Long categoryId, Long storeId, String authorName, String authorRole,
            String image, String excerpt, @NotBlank(message = "Post content is required") String content, String readTime, BigDecimal rating,
            String status, Boolean isFeatured, Boolean isHero, Boolean isActive, Integer sortOrder,
            Instant publishedAt, List<String> tags, Map<String, Object> sidebarConfig,
            String metaTitle, String metaKeywords, String metaDescription, String canonicalUrl,
            SocialShareOption socialShare
    ) {}

    private final PostRepository postRepo;
    private final JsonUtils jsonUtils;
    private final PostPublicService postPublicService;
    private final SocialService socialService;

    @Inject
    public PostAdminService(PostRepository postRepo, JsonUtils jsonUtils, PostPublicService postPublicService, SocialService socialService) {
        this.postRepo = postRepo;
        this.jsonUtils = jsonUtils;
        this.postPublicService = postPublicService;
        this.socialService = socialService;
    }

    public Map<String, Object> stats() {
        long total = postRepo.countAllNotDeleted();
        long published = postRepo.countPublished();
        long featured = postRepo.countFeatured();
        long totalViews = postRepo.sumTotalViews();
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("totalPosts", total);
        map.put("publishedPosts", published);
        map.put("draftPosts", total - published);
        map.put("featuredPosts", featured);
        map.put("totalViews", totalViews);
        return map;
    }

    public PageResponse<PostSummaryResponse> list(int page, int size, Long categoryId, Long storeId, String status, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder("isDeleted = false");
        Parameters params = new Parameters();
        if (categoryId != null) { where.append(" and categoryId = :catId"); params.and("catId", categoryId); }
        if (storeId != null) { where.append(" and storeId = :storeId"); params.and("storeId", storeId); }
        if (status != null && !status.isBlank()) { where.append(" and upper(status) = upper(:status)"); params.and("status", status.trim()); }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(title) like lower(:q) or lower(slug) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        Sort sort = Sort.by("sortOrder").and("createdAt", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<PostEntity> query = postRepo.find(where.toString(), sort, params);
        long total = query.count();
        List<PostEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(postPublicService.toSummaries(rows), safePage, safeSize, total);
    }

    public PostDetailResponse getById(Long id) { return postPublicService.getPostBySlug(findActive(id).slug); }

    @Transactional
    public PostSummaryResponse create(Long authorId, PostRequest req) {
        PostEntity p = new PostEntity();
        p.authorId = authorId;
        apply(p, req);
        if (p.publishedAt == null) p.publishedAt = Instant.now();
        postRepo.persist(p);
        triggerSocialAutoShare(p, req);
        return postPublicService.toSummaries(List.of(p)).getFirst();
    }

    @Transactional
    public PostSummaryResponse update(Long id, PostRequest req) {
        PostEntity p = findActive(id);
        apply(p, req);
        triggerSocialAutoShare(p, req);
        return postPublicService.toSummaries(List.of(p)).getFirst();
    }

    private void triggerSocialAutoShare(PostEntity p, PostRequest req) {
        if (req == null || req.socialShare() == null || !Boolean.TRUE.equals(req.socialShare().enabled())) {
            return;
        }
        if (!PostStatus.PUBLISHED.matches(p.status)) {
            return;
        }
        socialService.autoSharePostIfNotExists(
                p.id, p.title, p.excerpt, p.slug, p.image,
                req.socialShare().publishMode(), req.socialShare().tonePreset()
        );
    }

    @Transactional
    public PostSummaryResponse clonePost(Long id, Long authorId) {
        PostEntity src = findActive(id);
        PostEntity copy = new PostEntity();
        copy.title = src.title + " (Copy)";
        copy.slug = src.slug + "-copy-" + (System.currentTimeMillis() % 10000);
        copy.categoryId = src.categoryId;
        copy.storeId = src.storeId;
        copy.authorId = authorId;
        copy.authorName = src.authorName;
        copy.authorRole = src.authorRole;
        copy.image = src.image;
        copy.excerpt = src.excerpt;
        copy.content = src.content;
        copy.readTime = src.readTime;
        copy.rating = src.rating;
        copy.status = PostStatus.DRAFT.name();
        copy.isActive = false;
        copy.publishedAt = Instant.now();
        copy.tags = src.tags;
        postRepo.persist(copy);
        return postPublicService.toSummaries(List.of(copy)).getFirst();
    }

    @Transactional
    public void delete(Long id) { findActive(id).isDeleted = true; }

    private PostEntity findActive(Long id) {
        return postRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("Post not found: " + id));
    }

    private void apply(PostEntity p, PostRequest req) {
        if (req == null) return;
        if (req.title() != null) p.title = req.title().trim();
        p.slug = (req.slug() != null && !req.slug().isBlank()) ? SlugUtils.toSlug(req.slug()) : SlugUtils.toSlug(p.title);
        p.categoryId = req.categoryId();
        p.storeId = req.storeId();
        p.authorName = req.authorName();
        p.authorRole = req.authorRole();
        p.image = req.image();
        p.excerpt = req.excerpt();
        if (req.content() != null) p.content = req.content();
        p.readTime = req.readTime();
        p.rating = req.rating();
        if (req.status() != null) p.status = req.status();
        if (req.isFeatured() != null) p.isFeatured = req.isFeatured();
        if (req.isHero() != null) p.isHero = req.isHero();
        if (req.isActive() != null) p.isActive = req.isActive();
        if (req.sortOrder() != null) p.sortOrder = req.sortOrder();
        if (req.publishedAt() != null) p.publishedAt = req.publishedAt();
        if (req.tags() != null) p.tags = jsonUtils.toJson(req.tags());
        if (req.sidebarConfig() != null) p.sidebarConfig = jsonUtils.toJson(req.sidebarConfig());
        p.metaTitle = req.metaTitle();
        p.metaKeywords = req.metaKeywords();
        p.metaDescription = req.metaDescription();
        p.canonicalUrl = req.canonicalUrl();
    }
}
