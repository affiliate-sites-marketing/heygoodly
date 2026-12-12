package com.heygoodly.portal.modules.affiliate.repository;

import com.heygoodly.portal.modules.affiliate.entity.AffiliateClickEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

@ApplicationScoped
public class AffiliateClickRepository implements PanacheRepository<AffiliateClickEntity> {

    public Map<Long, Long> countByOfferIds(Collection<Long> offerIds) {
        Map<Long, Long> map = new HashMap<>();
        if (offerIds == null || offerIds.isEmpty()) return map;
        getEntityManager()
                .createQuery("SELECT c.offerId, COUNT(c) FROM AffiliateClickEntity c WHERE c.offerId IN :ids GROUP BY c.offerId", Object[].class)
                .setParameter("ids", offerIds).getResultList()
                .forEach(r -> map.put((Long) r[0], (Long) r[1]));
        return map;
    }
}
