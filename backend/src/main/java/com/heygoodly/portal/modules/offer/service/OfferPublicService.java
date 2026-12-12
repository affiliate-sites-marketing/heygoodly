package com.heygoodly.portal.modules.offer.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.affiliate.repository.AffiliateClickRepository;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class OfferPublicService {

    public record OfferResponse(
            Long id, Long storeId, String storeName, String storeSlug, String storeLogo,
            String image, String name, String discountValue, String code, String urlRef,
            String description, boolean isVerified, boolean isExclusive, boolean isActive,
            int sortOrder, boolean hasExpiration, Instant startAt, Instant expireAt,
            long usesCount, List<String> tags
    ) {}

    private final OfferRepository offerRepo;
    private final StoreRepository storeRepo;
    private final AffiliateClickRepository clickRepo;
    private final JsonUtils jsonUtils;

    @Inject
    public OfferPublicService(OfferRepository offerRepo, StoreRepository storeRepo, AffiliateClickRepository clickRepo, JsonUtils jsonUtils) {
        this.offerRepo = offerRepo;
        this.storeRepo = storeRepo;
        this.clickRepo = clickRepo;
        this.jsonUtils = jsonUtils;
    }

    public List<OfferResponse> getPublicOffersByStore(String storeSlug) {
        StoreEntity store = storeRepo.findPublicBySlug(storeSlug)
                .orElseThrow(() -> AppException.notFound("Store not found: " + storeSlug));

        List<OfferEntity> rows = offerRepo.list(
                "storeId = ?1 and isDeleted = false and isActive = true",
                Sort.by("sortOrder").and("isVerified", Sort.Direction.Descending).and("id", Sort.Direction.Descending),
                store.id
        );
        return toResponses(rows, Map.of(store.id, store));
    }

    public PageResponse<OfferResponse> searchPublicOffers(int page, int size, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));

        StringBuilder where = new StringBuilder("isDeleted = false and isActive = true");
        Parameters params = new Parameters();
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(description) like lower(:q) or lower(code) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        Sort sort = Sort.by("sortOrder").and("isVerified", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<OfferEntity> query = offerRepo.find(where.toString(), sort, params);
        long total = query.count();
        List<OfferEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(toResponses(rows, null), safePage, safeSize, total);
    }

    public OfferResponse getPublicOfferById(Long id) {
        OfferEntity o = offerRepo.find("id = ?1 and isDeleted = false and isActive = true", id)
                .firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Offer not found: " + id));
        return toResponses(List.of(o), null).getFirst();
    }

    public List<OfferResponse> toResponses(List<OfferEntity> rows, Map<Long, StoreEntity> preloadedStores) {
        if (rows.isEmpty()) return List.of();
        Map<Long, StoreEntity> storeMap = preloadedStores != null ? preloadedStores : new HashMap<>();
        if (preloadedStores == null) {
            List<Long> storeIds = rows.stream().map(o -> o.storeId).distinct().toList();
            storeRepo.findByIds(storeIds).forEach(s -> storeMap.put(s.id, s));
        }

        List<Long> offerIds = rows.stream().map(o -> o.id).toList();
        Map<Long, Long> clickCounts = clickRepo.countByOfferIds(offerIds);

        return rows.stream().map(o -> {
            StoreEntity st = storeMap.get(o.storeId);
            return new OfferResponse(
                    o.id, o.storeId,
                    st != null ? st.name : null,
                    st != null ? st.slug : null,
                    st != null ? st.logo : null,
                    o.image, o.name, o.discountValue, o.code, o.urlRef, o.description,
                    Boolean.TRUE.equals(o.isVerified), Boolean.TRUE.equals(o.isExclusive), Boolean.TRUE.equals(o.isActive),
                    o.sortOrder != null ? o.sortOrder : 0,
                    Boolean.TRUE.equals(o.hasExpiration), o.startAt, o.expireAt,
                    clickCounts.getOrDefault(o.id, 0L),
                    jsonUtils.parseStringList(o.tags)
            );
        }).toList();
    }
}
