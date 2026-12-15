package com.heygoodly.portal.modules.tracking.repository;

import com.heygoodly.portal.modules.tracking.entity.AffiliateConversionEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class AffiliateConversionRepository implements PanacheRepository<AffiliateConversionEntity> {

    public Optional<AffiliateConversionEntity> findByNetworkAndOrderId(String network, String orderId) {
        return find("LOWER(network) = ?1 and orderId = ?2", network.toLowerCase(), orderId).firstResultOptional();
    }

    public List<AffiliateConversionEntity> listRecent(int page, int size) {
        return findAll(Sort.descending("createdAt")).page(Page.of(page, size)).list();
    }

    public BigDecimal sumApprovedPayout() {
        Object res = getEntityManager()
                .createQuery("SELECT COALESCE(SUM(c.payout), 0) FROM AffiliateConversionEntity c WHERE c.orderStatus = 'APPROVED'")
                .getSingleResult();
        if (res instanceof BigDecimal bd) return bd;
        return res instanceof Number n ? BigDecimal.valueOf(n.doubleValue()) : BigDecimal.ZERO;
    }

    public long countByCapiStatus(String status) {
        return count("capiStatus = ?1", status);
    }
}
