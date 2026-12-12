package com.heygoodly.portal.modules.affiliate.service;

import com.heygoodly.portal.common.util.UrlUtils;
import com.heygoodly.portal.modules.affiliate.entity.AffiliateClickEntity;
import com.heygoodly.portal.modules.affiliate.repository.AffiliateClickRepository;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@ApplicationScoped
public class AffiliateRedirectService {

    @ConfigProperty(name = "app.affiliate.default-fallback-url", defaultValue = "https://heygoodly.com")
    String defaultFallbackUrl;

    private final StoreRepository storeRepo;
    private final OfferRepository offerRepo;
    private final AffiliateClickRepository clickRepo;

    @Inject
    public AffiliateRedirectService(StoreRepository storeRepo, OfferRepository offerRepo, AffiliateClickRepository clickRepo) {
        this.storeRepo = storeRepo;
        this.offerRepo = offerRepo;
        this.clickRepo = clickRepo;
    }

    @Transactional
    public String resolveStoreRedirect(String slug, String xff, String ua, String ref,
                                       String src, String med, String camp, String term, String content) {
        StoreEntity store = storeRepo.find("slug = ?1 and isDeleted = false", slug).firstResult();

        String target = (store != null && store.afWebsite != null && !store.afWebsite.isBlank())
                ? UrlUtils.normalizeExternalUrl(store.afWebsite)
                : defaultFallbackUrl;
        target = appendUtms(target, src, med, camp, term, content);
        if (store != null) {
            store.afVisitCount = (store.afVisitCount == null ? 0L : store.afVisitCount) + 1L;
            logClick(store.id, null, target, xff, ua, ref, src, med, camp, term, content);
        }
        return target;
    }

    @Transactional
    public String resolveOfferRedirect(Long offerId, String xff, String ua, String ref,
                                       String src, String med, String camp, String term, String content) {
        OfferEntity offer = offerRepo.findActiveById(offerId).orElse(null);

        String target = defaultFallbackUrl;
        if (offer != null) {
            if (offer.urlRef != null && !offer.urlRef.isBlank()) {
                target = UrlUtils.normalizeExternalUrl(offer.urlRef);
            } else if (offer.storeId != null) {
                StoreEntity st = storeRepo.findById(offer.storeId);
                if (st != null && st.afWebsite != null && !st.afWebsite.isBlank()) {
                    target = UrlUtils.normalizeExternalUrl(st.afWebsite);
                }
            }
            target = appendUtms(target, src, med, camp, term, content);
            logClick(offer.storeId, offer.id, target, xff, ua, ref, src, med, camp, term, content);
        }
        return target;
    }

    private String appendUtms(String url, String src, String med, String camp, String term, String content) {
        Map<String, String> params = new LinkedHashMap<>();
        if (src != null && !src.isBlank()) params.put("utm_source", src);
        if (med != null && !med.isBlank()) params.put("utm_medium", med);
        if (camp != null && !camp.isBlank()) params.put("utm_campaign", camp);
        if (term != null && !term.isBlank()) params.put("utm_term", term);
        if (content != null && !content.isBlank()) params.put("utm_content", content);
        return UrlUtils.appendQueryParams(url, params);
    }

    private void logClick(Long storeId, Long offerId, String target, String xff, String ua, String ref,
                          String src, String med, String camp, String term, String content) {
        AffiliateClickEntity click = new AffiliateClickEntity();
        click.clickCode = UUID.randomUUID().toString().replace("-", "");
        click.storeId = storeId;
        click.offerId = offerId;
        click.targetUrl = target;
        click.userIp = (xff != null && !xff.isBlank()) ? xff.split(",")[0].trim() : null;
        click.userAgent = ua;
        click.refererUrl = ref;
        click.utmSource = src;
        click.utmMedium = med;
        click.utmCampaign = camp;
        click.utmTerm = term;
        click.utmContent = content;
        clickRepo.persist(click);
    }
}
