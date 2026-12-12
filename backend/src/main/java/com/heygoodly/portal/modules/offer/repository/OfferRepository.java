package com.heygoodly.portal.modules.offer.repository;

import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class OfferRepository implements PanacheRepository<OfferEntity> {

    public long countAllNotDeleted() {
        return count("isDeleted = false");
    }

    public long countActive() {
        return count("isDeleted = false and isActive = true");
    }

    public long countActiveCouponCodes() {
        return count("isDeleted = false and isActive = true and code is not null and trim(code) <> ''");
    }

    public long countVerified() {
        return count("isDeleted = false and isVerified = true");
    }

    public long countExclusive() {
        return count("isDeleted = false and isExclusive = true");
    }

    public Optional<OfferEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public List<OfferEntity> findTopActive(int limit) {
        return find("isDeleted = false and isActive = true", Sort.by("sortOrder").and("id", Sort.Direction.Descending))
                .page(Page.of(0, limit))
                .list();
    }

    public Map<Long, Long> countActiveByStoreIds() {
        Map<Long, Long> map = new HashMap<>();
        List<Object[]> rows = getEntityManager().createQuery(
                "SELECT o.storeId, COUNT(o) FROM OfferEntity o WHERE o.isDeleted = false AND o.isActive = true GROUP BY o.storeId",
                Object[].class).getResultList();
        for (Object[] r : rows) {
            map.put((Long) r[0], (Long) r[1]);
        }
        return map;
    }
}
