package com.heygoodly.portal.modules.offer.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.offer.service.OfferPublicService.OfferResponse;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;

@ApplicationScoped
public class OfferAdminService {

    public record OfferRequest(
            @NotNull(message = "Store ID is required") Long storeId,
            @NotBlank(message = "Offer name is required") String name,
            @NotBlank(message = "Discount value is required") String discountValue,
            String code,
            @NotBlank(message = "Affiliate URL is required") String urlRef,
            String description, String image, Boolean isVerified, Boolean isExclusive,
            Boolean isActive, Integer sortOrder, Boolean hasExpiration,
            Instant startAt, Instant expireAt, List<String> tags
    ) {}

    public record ReorderItem(Long id, Integer sortOrder) {}

    private final OfferRepository offerRepo;
    private final JsonUtils jsonUtils;
    private final OfferPublicService offerPublicService;

    @Inject
    public OfferAdminService(OfferRepository offerRepo, JsonUtils jsonUtils, OfferPublicService offerPublicService) {
        this.offerRepo = offerRepo;
        this.jsonUtils = jsonUtils;
        this.offerPublicService = offerPublicService;
    }

    public PageResponse<OfferResponse> list(int page, int size, Long storeId, String search, Boolean isActive, Boolean isVerified) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder("isDeleted = false");
        Parameters params = new Parameters();
        if (storeId != null) { where.append(" and storeId = :storeId"); params.and("storeId", storeId); }
        if (isActive != null) { where.append(" and isActive = :isActive"); params.and("isActive", isActive); }
        if (isVerified != null) { where.append(" and isVerified = :isVerified"); params.and("isVerified", isVerified); }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(code) like lower(:q) or lower(description) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        PanacheQuery<OfferEntity> query = offerRepo.find(where.toString(), Sort.by("sortOrder").and("id", Sort.Direction.Descending), params);
        long total = query.count();
        List<OfferEntity> rows = query.page(Page.of(safePage, safeSize)).list();
        return PageResponse.of(offerPublicService.toResponses(rows, null), safePage, safeSize, total);
    }

    public OfferResponse getById(Long id) { return offerPublicService.toResponses(List.of(findActive(id)), null).getFirst(); }

    @Transactional
    public OfferResponse create(OfferRequest req) {
        OfferEntity o = new OfferEntity();
        apply(o, req);
        offerRepo.persist(o);
        return offerPublicService.toResponses(List.of(o), null).getFirst();
    }

    @Transactional
    public OfferResponse update(Long id, OfferRequest req) {
        OfferEntity o = findActive(id);
        apply(o, req);
        return offerPublicService.toResponses(List.of(o), null).getFirst();
    }

    @Transactional
    public OfferResponse toggleVerify(Long id) {
        OfferEntity o = findActive(id);
        o.isVerified = !Boolean.TRUE.equals(o.isVerified);
        return offerPublicService.toResponses(List.of(o), null).getFirst();
    }

    @Transactional
    public OfferResponse toggleStatus(Long id) {
        OfferEntity o = findActive(id);
        o.isActive = !Boolean.TRUE.equals(o.isActive);
        return offerPublicService.toResponses(List.of(o), null).getFirst();
    }

    @Transactional
    public OfferResponse cloneOffer(Long id) {
        OfferEntity src = findActive(id);
        OfferEntity copy = new OfferEntity();
        copy.storeId = src.storeId;
        copy.name = src.name + " (Copy)";
        copy.discountValue = src.discountValue;
        copy.code = src.code;
        copy.urlRef = src.urlRef;
        copy.description = src.description;
        copy.image = src.image;
        copy.isActive = false;
        copy.tags = src.tags;
        offerRepo.persist(copy);
        return offerPublicService.toResponses(List.of(copy), null).getFirst();
    }

    @Transactional
    public void reorder(List<ReorderItem> items) {
        if (items == null) return;
        for (ReorderItem item : items) {
            OfferEntity o = offerRepo.findById(item.id());
            if (o != null && item.sortOrder() != null) o.sortOrder = item.sortOrder();
        }
    }

    @Transactional
    public void delete(Long id) { findActive(id).isDeleted = true; }

    private OfferEntity findActive(Long id) {
        return offerRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("Offer not found: " + id));
    }

    private void apply(OfferEntity o, OfferRequest req) {
        if (req == null) return;
        if (req.storeId() != null) o.storeId = req.storeId();
        if (req.name() != null) o.name = req.name().trim();
        if (req.discountValue() != null) o.discountValue = req.discountValue().trim();
        o.code = req.code();
        if (req.urlRef() != null) o.urlRef = req.urlRef().trim();
        o.description = req.description();
        o.image = req.image();
        if (req.isVerified() != null) o.isVerified = req.isVerified();
        if (req.isExclusive() != null) o.isExclusive = req.isExclusive();
        if (req.isActive() != null) o.isActive = req.isActive();
        if (req.sortOrder() != null) o.sortOrder = req.sortOrder();
        if (req.hasExpiration() != null) o.hasExpiration = req.hasExpiration();
        o.startAt = req.startAt();
        o.expireAt = req.expireAt();
        if (req.tags() != null) o.tags = jsonUtils.toJson(req.tags());
    }
}
