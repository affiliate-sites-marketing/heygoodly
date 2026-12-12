package com.heygoodly.portal.modules.store.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.category.entity.CategoryEntity;
import com.heygoodly.portal.modules.category.repository.CategoryRepository;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.store.dto.StoreDtos.RatingBreakdownDto;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreDetailResponse;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreFaqDto;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreReviewDto;
import com.heygoodly.portal.modules.store.dto.StoreDtos.StoreSummaryResponse;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.store.repository.StoreReviewRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class StorePublicService {

    private final StoreRepository storeRepo;
    private final CategoryRepository categoryRepo;
    private final OfferRepository offerRepo;
    private final StoreReviewRepository reviewRepo;
    private final JsonUtils jsonUtils;

    @Inject
    public StorePublicService(
            StoreRepository storeRepo,
            CategoryRepository categoryRepo,
            OfferRepository offerRepo,
            StoreReviewRepository reviewRepo,
            JsonUtils jsonUtils
    ) {
        this.storeRepo = storeRepo;
        this.categoryRepo = categoryRepo;
        this.offerRepo = offerRepo;
        this.reviewRepo = reviewRepo;
        this.jsonUtils = jsonUtils;
    }

    public PageResponse<StoreSummaryResponse> getPublicStores(
            int page, int size, String search, String letter, String categorySlug, Boolean featured
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));

        StringBuilder where = new StringBuilder("isDeleted = false and isActive = true");
        Parameters params = new Parameters();

        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(slug) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        if (letter != null && !letter.isBlank()) {
            String l = letter.trim().toUpperCase();
            if ("0-9".equals(l) || "#".equals(l)) {
                where.append(" and substring(upper(name), 1, 1) between '0' and '9'");
            } else {
                where.append(" and upper(name) like :letter");
                params.and("letter", l + "%");
            }
        }
        if (categorySlug != null && !categorySlug.isBlank()) {
            List<Long> catIds = categoryRepo.findIdsBySlug(categorySlug.trim());
            if (catIds.isEmpty()) return PageResponse.of(List.of(), safePage, safeSize, 0);
            where.append(" and categoryId in (:catIds)");
            params.and("catIds", catIds);
        }
        if (Boolean.TRUE.equals(featured)) {
            where.append(" and isFeatured = true");
        }

        Sort sort = Sort.by("sortOrder").and("isFeatured", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<StoreEntity> query = storeRepo.find(where.toString(), sort, params);
        long total = query.count();
        List<StoreEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(toSummaries(rows), safePage, safeSize, total);
    }

    public StoreDetailResponse getStoreBySlug(String slug) {
        StoreEntity s = storeRepo.findPublicBySlug(slug)
                .orElseThrow(() -> AppException.notFound("Store not found: " + slug));

        String catName = null;
        if (s.categoryId != null) {
            CategoryEntity cat = categoryRepo.findById(s.categoryId);
            if (cat != null) catName = cat.name;
        }

        List<StoreReviewDto> reviews = reviewRepo.list(
                        "storeId = ?1 and isDeleted = false and isActive = true",
                        Sort.by("sortOrder").and("id", Sort.Direction.Descending),
                        s.id)
                .stream()
                .map(r -> new StoreReviewDto(
                        r.id, r.reviewerProfileId, r.reviewerName, r.reviewerAvatar,
                        Boolean.TRUE.equals(r.isVerified), r.rating, r.reviewDateLabel,
                        r.comment, r.sortOrder, Boolean.TRUE.equals(r.isActive)
                ))
                .toList();

        return new StoreDetailResponse(
                s.id, s.name, s.slug, s.logo, s.socialCardImage, s.socialTitle, s.socialDescription,
                s.aboutStore, s.categoryId, catName, s.maxOffer,
                Boolean.TRUE.equals(s.isActive), Boolean.TRUE.equals(s.isSearchable), Boolean.TRUE.equals(s.isFeatured),
                s.ratingScore, s.ratingCount, s.afWebsite, s.displayDomain, s.afStatus, s.afVisitCount,
                s.afPortalUrl, s.afAccount, s.afCommission, null, s.adsStatus, null,
                s.metaTitle, s.metaKeywords, s.metaDescription,
                jsonUtils.parseStringList(s.popularSearches),
                jsonUtils.parseList(s.faqs, new TypeReference<List<StoreFaqDto>>() {}),
                jsonUtils.parseStringList(s.tags),
                jsonUtils.parseObject(s.ratingBreakdown, RatingBreakdownDto.class),
                reviews
        );
    }

    public List<StoreSummaryResponse> toSummaries(List<StoreEntity> rows) {
        if (rows.isEmpty()) return List.of();
        List<Long> catIds = rows.stream().map(s -> s.categoryId).filter(id -> id != null).distinct().toList();

        Map<Long, String> catNames = new HashMap<>();
        categoryRepo.findByIds(catIds).forEach(c -> catNames.put(c.id, c.name));

        Map<Long, Long> offerCounts = offerRepo.countActiveByStoreIds();

        return rows.stream().map(s -> new StoreSummaryResponse(
                s.id, s.name, s.slug, s.logo, s.socialDescription, s.aboutStore,
                s.categoryId, s.categoryId != null ? catNames.get(s.categoryId) : null,
                s.maxOffer, s.ratingScore, s.ratingCount, s.afWebsite, s.displayDomain,
                s.afVisitCount, s.afCommission, s.afStatus, s.adsStatus,
                Boolean.TRUE.equals(s.isActive), Boolean.TRUE.equals(s.isFeatured),
                offerCounts.getOrDefault(s.id, 0L),
                jsonUtils.parseStringList(s.tags),
                s.sortOrder != null ? s.sortOrder : 0
        )).toList();
    }
}
