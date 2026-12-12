package com.heygoodly.portal.modules.store.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.store.dto.StoreDtos.RatingBreakdownDto;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreDetailResponse;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreFaqDto;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreSummaryResponse;
import com.heygoodly.portal.modules.store.entity.ReviewerProfileEntity;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.entity.StoreFaqTemplateEntity;
import com.heygoodly.portal.modules.store.entity.StoreReviewTemplateEntity;
import com.heygoodly.portal.modules.store.repository.ReviewerProfileRepository;
import com.heygoodly.portal.modules.store.repository.StoreFaqTemplateRepository;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.store.repository.StoreReviewTemplateRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.util.List;

@ApplicationScoped
public class StoreAdminService {

    public record StoreRequest(
            @NotBlank(message = "Store name is required") String name, String slug, Long categoryId, String logo, String socialCardImage,
            String socialTitle, String socialDescription, String aboutStore, Integer maxOffer,
            Boolean isActive, Boolean isSearchable, Boolean isFeatured, Integer sortOrder,
            BigDecimal ratingScore, Integer ratingCount, String afWebsite, String displayDomain,
            String afStatus, String afPortalUrl, String afAccount, String afCommission,
            String internalNote, String adsStatus, String adsAccount,
            String metaTitle, String metaKeywords, String metaDescription,
            List<String> popularSearches, List<StoreFaqDto> faqs, List<String> tags,
            RatingBreakdownDto ratingBreakdown
    ) {}

    public record ReviewerRequest(String name, String avatarUrl, Boolean isVerified) {}
    public record ReviewerResponse(Long id, String name, String avatarUrl, boolean isVerified) {}
    public record ReorderItem(Long id, Integer sortOrder) {}
    public record ReviewTemplateDto(Long id, String category, String title, String reviewerName, String reviewerAvatar, Integer rating, String reviewDateLabel, Boolean isVerified, String commentTemplate, Integer sortOrder) {}
    public record FaqTemplateDto(Long id, String category, String title, String questionTemplate, String answerTemplate, Boolean isDefault, Integer sortOrder) {}

    private final StoreRepository storeRepo;
    private final ReviewerProfileRepository reviewerRepo;
    private final StoreReviewTemplateRepository reviewTemplateRepo;
    private final StoreFaqTemplateRepository faqTemplateRepo;
    private final JsonUtils jsonUtils;
    private final StorePublicService storePublicService;

    @Inject
    public StoreAdminService(
            StoreRepository storeRepo,
            ReviewerProfileRepository reviewerRepo,
            StoreReviewTemplateRepository reviewTemplateRepo,
            StoreFaqTemplateRepository faqTemplateRepo,
            JsonUtils jsonUtils,
            StorePublicService storePublicService
    ) {
        this.storeRepo = storeRepo;
        this.reviewerRepo = reviewerRepo;
        this.reviewTemplateRepo = reviewTemplateRepo;
        this.faqTemplateRepo = faqTemplateRepo;
        this.jsonUtils = jsonUtils;
        this.storePublicService = storePublicService;
    }

    public PageResponse<StoreSummaryResponse> list(int page, int size, String search, Long categoryId, Boolean isActive, String afStatus) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder("isDeleted = false");
        Parameters params = new Parameters();
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(slug) like lower(:q) or lower(displayDomain) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        if (categoryId != null) { where.append(" and categoryId = :catId"); params.and("catId", categoryId); }
        if (isActive != null) { where.append(" and isActive = :isActive"); params.and("isActive", isActive); }
        if (afStatus != null && !afStatus.isBlank()) { where.append(" and lower(afStatus) = lower(:afStatus)"); params.and("afStatus", afStatus.trim()); }

        PanacheQuery<StoreEntity> query = storeRepo.find(where.toString(), Sort.by("sortOrder").and("id", Sort.Direction.Descending), params);
        long total = query.count();
        List<StoreEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(storePublicService.toSummaries(rows), safePage, safeSize, total);
    }

    public StoreDetailResponse getById(Long id) { return storePublicService.getStoreBySlug(findActive(id).slug); }

    @Transactional
    public StoreSummaryResponse create(StoreRequest req) {
        StoreEntity s = new StoreEntity();
        apply(s, req);
        storeRepo.persist(s);
        return storePublicService.toSummaries(List.of(s)).getFirst();
    }

    @Transactional
    public StoreSummaryResponse update(Long id, StoreRequest req) {
        StoreEntity s = findActive(id);
        apply(s, req);
        return storePublicService.toSummaries(List.of(s)).getFirst();
    }

    @Transactional
    public StoreSummaryResponse toggleStatus(Long id) {
        StoreEntity s = findActive(id);
        s.isActive = !Boolean.TRUE.equals(s.isActive);
        return storePublicService.toSummaries(List.of(s)).getFirst();
    }

    @Transactional
    public StoreSummaryResponse cloneStore(Long id) {
        StoreEntity src = findActive(id);
        StoreEntity copy = new StoreEntity();
        copy.name = src.name + " (Copy)";
        copy.slug = src.slug + "-copy-" + (System.currentTimeMillis() % 10000);
        copy.categoryId = src.categoryId;
        copy.logo = src.logo;
        copy.aboutStore = src.aboutStore;
        copy.maxOffer = src.maxOffer;
        copy.afWebsite = src.afWebsite;
        copy.displayDomain = src.displayDomain;
        copy.isActive = false;
        copy.tags = src.tags;
        copy.faqs = src.faqs;
        storeRepo.persist(copy);
        return storePublicService.toSummaries(List.of(copy)).getFirst();
    }

    @Transactional
    public void reorder(List<ReorderItem> items) {
        if (items == null) return;
        for (ReorderItem item : items) {
            StoreEntity s = storeRepo.findById(item.id());
            if (s != null && item.sortOrder() != null) s.sortOrder = item.sortOrder();
        }
    }

    @Transactional
    public void delete(Long id) { findActive(id).isDeleted = true; }

    public List<ReviewerResponse> listReviewers() {
        return reviewerRepo.list("isDeleted = false", Sort.by("name")).stream()
                .map(r -> new ReviewerResponse(r.id, r.name, r.avatarUrl, Boolean.TRUE.equals(r.isVerified))).toList();
    }

    @Transactional
    public ReviewerResponse createReviewer(ReviewerRequest req) {
        ReviewerProfileEntity r = new ReviewerProfileEntity();
        r.name = req.name().trim();
        r.avatarUrl = req.avatarUrl();
        r.isVerified = req.isVerified() != null ? req.isVerified() : true;
        reviewerRepo.persist(r);
        return new ReviewerResponse(r.id, r.name, r.avatarUrl, Boolean.TRUE.equals(r.isVerified));
    }

    @Transactional
    public ReviewerResponse updateReviewer(Long id, ReviewerRequest req) {
        ReviewerProfileEntity r = reviewerRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Reviewer not found: " + id));
        if (req.name() != null) r.name = req.name().trim();
        r.avatarUrl = req.avatarUrl();
        if (req.isVerified() != null) r.isVerified = req.isVerified();
        return new ReviewerResponse(r.id, r.name, r.avatarUrl, Boolean.TRUE.equals(r.isVerified));
    }

    @Transactional
    public void deleteReviewer(Long id) {
        ReviewerProfileEntity r = reviewerRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Reviewer not found: " + id));
        r.isDeleted = true;
    }

    public List<ReviewTemplateDto> listReviewTemplates() {
        return reviewTemplateRepo.list("isDeleted = false", Sort.by("sortOrder").and("id", Sort.Direction.Descending))
                .stream().map(this::toReviewDto).toList();
    }

    @Transactional
    public ReviewTemplateDto createReviewTemplate(ReviewTemplateDto req) {
        StoreReviewTemplateEntity t = new StoreReviewTemplateEntity();
        applyReviewTemplate(t, req);
        reviewTemplateRepo.persist(t);
        return toReviewDto(t);
    }

    @Transactional
    public ReviewTemplateDto updateReviewTemplate(Long id, ReviewTemplateDto req) {
        StoreReviewTemplateEntity t = reviewTemplateRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Review template not found: " + id));
        applyReviewTemplate(t, req);
        return toReviewDto(t);
    }

    @Transactional
    public void deleteReviewTemplate(Long id) {
        StoreReviewTemplateEntity t = reviewTemplateRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Review template not found: " + id));
        t.isDeleted = true;
    }

    public List<FaqTemplateDto> listFaqTemplates() {
        return faqTemplateRepo.list("isDeleted = false", Sort.by("sortOrder").and("id", Sort.Direction.Descending))
                .stream().map(this::toFaqDto).toList();
    }

    @Transactional
    public FaqTemplateDto createFaqTemplate(FaqTemplateDto req) {
        StoreFaqTemplateEntity t = new StoreFaqTemplateEntity();
        applyFaqTemplate(t, req);
        faqTemplateRepo.persist(t);
        return toFaqDto(t);
    }

    @Transactional
    public FaqTemplateDto updateFaqTemplate(Long id, FaqTemplateDto req) {
        StoreFaqTemplateEntity t = faqTemplateRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("FAQ template not found: " + id));
        applyFaqTemplate(t, req);
        return toFaqDto(t);
    }

    @Transactional
    public void deleteFaqTemplate(Long id) {
        StoreFaqTemplateEntity t = faqTemplateRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("FAQ template not found: " + id));
        t.isDeleted = true;
    }

    private StoreEntity findActive(Long id) {
        return storeRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("Store not found: " + id));
    }

    private void apply(StoreEntity s, StoreRequest req) {
        if (req == null) return;
        if (req.name() != null) s.name = req.name().trim();
        s.slug = (req.slug() != null && !req.slug().isBlank()) ? SlugUtils.toSlug(req.slug()) : SlugUtils.toSlug(s.name);
        s.categoryId = req.categoryId();
        s.logo = req.logo();
        s.socialCardImage = req.socialCardImage();
        s.socialTitle = req.socialTitle();
        s.socialDescription = req.socialDescription();
        s.aboutStore = req.aboutStore();
        if (req.maxOffer() != null) s.maxOffer = req.maxOffer();
        if (req.isActive() != null) s.isActive = req.isActive();
        if (req.isSearchable() != null) s.isSearchable = req.isSearchable();
        if (req.isFeatured() != null) s.isFeatured = req.isFeatured();
        if (req.sortOrder() != null) s.sortOrder = req.sortOrder();
        if (req.ratingScore() != null) s.ratingScore = req.ratingScore();
        if (req.ratingCount() != null) s.ratingCount = req.ratingCount();
        s.afWebsite = req.afWebsite();
        s.displayDomain = req.displayDomain();
        if (req.afStatus() != null) s.afStatus = req.afStatus();
        s.afPortalUrl = req.afPortalUrl();
        s.afAccount = req.afAccount();
        s.afCommission = req.afCommission();
        s.internalNote = req.internalNote();
        if (req.adsStatus() != null) s.adsStatus = req.adsStatus();
        s.adsAccount = req.adsAccount();
        s.metaTitle = req.metaTitle();
        s.metaKeywords = req.metaKeywords();
        s.metaDescription = req.metaDescription();
        if (req.popularSearches() != null) s.popularSearches = jsonUtils.toJson(req.popularSearches());
        if (req.faqs() != null) s.faqs = jsonUtils.toJson(req.faqs());
        if (req.tags() != null) s.tags = jsonUtils.toJson(req.tags());
        if (req.ratingBreakdown() != null) s.ratingBreakdown = jsonUtils.toJson(req.ratingBreakdown());
    }

    private void applyReviewTemplate(StoreReviewTemplateEntity t, ReviewTemplateDto req) {
        if (req.category() != null) t.category = req.category();
        if (req.title() != null) t.title = req.title();
        if (req.reviewerName() != null) t.reviewerName = req.reviewerName();
        t.reviewerAvatar = req.reviewerAvatar();
        if (req.rating() != null) t.rating = req.rating();
        t.reviewDateLabel = req.reviewDateLabel();
        if (req.isVerified() != null) t.isVerified = req.isVerified();
        if (req.commentTemplate() != null) t.commentTemplate = req.commentTemplate();
        if (req.sortOrder() != null) t.sortOrder = req.sortOrder();
    }

    private void applyFaqTemplate(StoreFaqTemplateEntity t, FaqTemplateDto req) {
        if (req.category() != null) t.category = req.category();
        if (req.title() != null) t.title = req.title();
        if (req.questionTemplate() != null) t.questionTemplate = req.questionTemplate();
        if (req.answerTemplate() != null) t.answerTemplate = req.answerTemplate();
        if (req.isDefault() != null) t.isDefault = req.isDefault();
        if (req.sortOrder() != null) t.sortOrder = req.sortOrder();
    }

    private ReviewTemplateDto toReviewDto(StoreReviewTemplateEntity t) {
        return new ReviewTemplateDto(t.id, t.category, t.title, t.reviewerName, t.reviewerAvatar, t.rating, t.reviewDateLabel, t.isVerified, t.commentTemplate, t.sortOrder);
    }

    private FaqTemplateDto toFaqDto(StoreFaqTemplateEntity t) {
        return new FaqTemplateDto(t.id, t.category, t.title, t.questionTemplate, t.answerTemplate, t.isDefault, t.sortOrder);
    }
}
