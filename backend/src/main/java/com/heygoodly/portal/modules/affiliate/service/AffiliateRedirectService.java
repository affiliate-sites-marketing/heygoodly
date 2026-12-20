package com.heygoodly.portal.modules.affiliate.service;

import com.heygoodly.portal.common.util.UrlUtils;
import com.heygoodly.portal.modules.affiliate.entity.AffiliateClickEntity;
import com.heygoodly.portal.modules.affiliate.repository.AffiliateClickRepository;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.tracking.service.AdsRedirectLinkService;
import com.heygoodly.portal.modules.tracking.service.TrackingService;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@ApplicationScoped
public class AffiliateRedirectService {

    public record ClickAttribution(
            Long socialPostId,
            String fbclid,
            String fbc,
            String fbp,
            String ttclid,
            String sourceDomain
    ) {}

    public record RedirectResolution(
            String targetUrl,
            Long storeId,
            Long categoryId
    ) {}

    @ConfigProperty(name = "app.affiliate.default-fallback-url", defaultValue = "https://heygoodly.com")
    String defaultFallbackUrl;

    private final StoreRepository storeRepo;
    private final OfferRepository offerRepo;
    private final AffiliateClickRepository clickRepo;
    private final TrackingService trackingService;
    private final AdsRedirectLinkService adsRedirectLinkService;

    @Inject
    public AffiliateRedirectService(
            StoreRepository storeRepo,
            OfferRepository offerRepo,
            AffiliateClickRepository clickRepo,
            TrackingService trackingService,
            AdsRedirectLinkService adsRedirectLinkService
    ) {
        this.storeRepo = storeRepo;
        this.offerRepo = offerRepo;
        this.clickRepo = clickRepo;
        this.trackingService = trackingService;
        this.adsRedirectLinkService = adsRedirectLinkService;
    }

    @Transactional
    public String resolveStoreRedirect(String slug, String xff, String ua, String ref,
                                       String src, String med, String camp, String term, String content,
                                       ClickAttribution attr) {
        return resolveStoreRedirectDetailed(slug, xff, ua, ref, src, med, camp, term, content, attr).targetUrl();
    }

    @Transactional
    public RedirectResolution resolveStoreRedirectDetailed(String slug, String xff, String ua, String ref,
                                                           String src, String med, String camp, String term, String content,
                                                           ClickAttribution attr) {
        // 1. Check custom Ads Redirect Links first (no Store required)
        AdsRedirectLinkService.AdsRedirectLinkDto customLink = adsRedirectLinkService
                .findBySlugAndIncrementClick(slug)
                .orElse(null);
        if (customLink != null && customLink.targetUrl() != null && !customLink.targetUrl().isBlank()) {
            String effectiveSrc = (src != null && !src.isBlank()) ? src : customLink.platform();
            String effectiveMed = (med != null && !med.isBlank()) ? med : "cpc";
            String effectiveCamp = (camp != null && !camp.isBlank()) ? camp : customLink.utmCampaign();
            String effectiveContent = (content != null && !content.isBlank()) ? content : customLink.utmContent();
            String target = UrlUtils.normalizeExternalUrl(customLink.targetUrl());
            target = appendUtms(target, effectiveSrc, effectiveMed, effectiveCamp, term, effectiveContent);
            String clickId = recordS2sClick(null, null, customLink.categoryId(), target, xff, ua, ref, effectiveSrc, effectiveMed, effectiveCamp, effectiveContent, attr);
            target = appendAffiliateSubId(target, clickId);
            logClick(null, null, target, xff, ua, ref, effectiveSrc, effectiveMed, effectiveCamp, term, effectiveContent, clickId);
            return new RedirectResolution(target, null, customLink.categoryId());
        }

        // 2. Fallback to Store slug redirect
        StoreEntity store = storeRepo.find("slug = ?1 and isDeleted = false", slug).firstResult();

        String target = (store != null && store.afWebsite != null && !store.afWebsite.isBlank())
                ? UrlUtils.normalizeExternalUrl(store.afWebsite)
                : defaultFallbackUrl;
        target = appendUtms(target, src, med, camp, term, content);
        if (store != null) {
            store.afVisitCount = (store.afVisitCount == null ? 0L : store.afVisitCount) + 1L;
            String clickId = recordS2sClick(store.id, null, store.categoryId, target, xff, ua, ref, src, med, camp, content, attr);
            target = appendAffiliateSubId(target, clickId);
            logClick(store.id, null, target, xff, ua, ref, src, med, camp, term, content, clickId);
            return new RedirectResolution(target, store.id, store.categoryId);
        }
        return new RedirectResolution(target, null, null);
    }

    @Transactional
    public String resolveOfferRedirect(Long offerId, String xff, String ua, String ref,
                                       String src, String med, String camp, String term, String content,
                                       ClickAttribution attr) {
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
            String clickId = recordS2sClick(offer.storeId, offer.id, null, target, xff, ua, ref, src, med, camp, content, attr);
            target = appendAffiliateSubId(target, clickId);
            logClick(offer.storeId, offer.id, target, xff, ua, ref, src, med, camp, term, content, clickId);
        }
        return target;
    }

    private String recordS2sClick(
            Long storeId, Long offerId, Long categoryId, String target, String xff, String ua, String ref,
            String src, String med, String camp, String content, ClickAttribution attr
    ) {
        String ip = (xff != null && !xff.isBlank()) ? xff.split(",")[0].trim() : null;
        return trackingService.recordViewOrClick(
                attr != null ? attr.socialPostId() : null,
                storeId,
                offerId,
                categoryId,
                attr != null ? attr.sourceDomain() : null,
                false,
                src, med, camp, content,
                attr != null ? attr.fbclid() : null,
                attr != null ? attr.fbc() : null,
                attr != null ? attr.fbp() : null,
                attr != null ? attr.ttclid() : null,
                ip, ua,
                ref != null && !ref.isBlank() ? ref : target
        );
    }

    private String appendAffiliateSubId(String url, String clickId) {
        if (clickId == null || clickId.isBlank() || url == null || url.isBlank()) {
            return url;
        }
        String lower = url.toLowerCase(Locale.ROOT);
        String paramName;
        if (lower.contains("partnerboost") || lower.contains("pboost") || lower.contains("pb.")) {
            paramName = "subid";
        } else if (lower.contains("shareasale")) {
            paramName = "afftrack";
        } else if (lower.contains("cj.com") || lower.contains("anrdoezrs") || lower.contains("dpbolvw") || lower.contains("tkqlhce")) {
            paramName = "sid";
        } else {
            // Impact (sjv.io / pxf.io / evyy.net / ojrq.net) & standard affiliate networks
            paramName = "subId1";
        }
        if (lower.contains(paramName.toLowerCase(Locale.ROOT) + "=")) {
            return url;
        }
        return UrlUtils.appendQueryParams(url, Map.of(paramName, clickId));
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
                          String src, String med, String camp, String term, String content, String clickId) {
        AffiliateClickEntity click = new AffiliateClickEntity();
        click.clickCode = (clickId != null && !clickId.isBlank())
                ? clickId
                : UUID.randomUUID().toString().replace("-", "");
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
