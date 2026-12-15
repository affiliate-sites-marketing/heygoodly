package com.heygoodly.portal.modules.tracking.repository;

import com.heygoodly.portal.modules.tracking.entity.AffiliateTrackingClickEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class AffiliateTrackingClickRepository implements PanacheRepository<AffiliateTrackingClickEntity> {

    public Optional<AffiliateTrackingClickEntity> findByClickId(String clickId) {
        if (clickId == null || clickId.isBlank()) return Optional.empty();
        return find("clickId", clickId.trim()).firstResultOptional();
    }

    public List<AffiliateTrackingClickEntity> listRecent(int page, int size) {
        return findAll(Sort.descending("createdAt")).page(Page.of(page, size)).list();
    }

    public long countSince(Instant since) {
        return count("createdAt >= ?1", since);
    }

    public long countLandingPageBrokenSince(Instant since) {
        return count("landingPage = true and fbclid is null and ttclid is null and createdAt >= ?1", since);
    }

    public long countLandingPageTotalSince(Instant since) {
        return count("landingPage = true and createdAt >= ?1", since);
    }
}
