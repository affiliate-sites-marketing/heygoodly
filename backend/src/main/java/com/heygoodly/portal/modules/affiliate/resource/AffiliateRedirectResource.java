package com.heygoodly.portal.modules.affiliate.resource;

import com.heygoodly.portal.modules.affiliate.service.AffiliateRedirectService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.CookieParam;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Response;

import java.net.URI;

@Path("/")
@RunOnVirtualThread
public class AffiliateRedirectResource {

    private final AffiliateRedirectService affiliateRedirectService;

    @Inject
    public AffiliateRedirectResource(AffiliateRedirectService affiliateRedirectService) {
        this.affiliateRedirectService = affiliateRedirectService;
    }

    @GET @Path("/go/{slug}")
    public Response redirectStore(
            @PathParam("slug") String slug,
            @HeaderParam("X-Forwarded-For") String xff,
            @HeaderParam("User-Agent") String userAgent,
            @HeaderParam("Referer") String referer,
            @HeaderParam("Host") String host,
            @QueryParam("utm_source") String utmSource,
            @QueryParam("utm_medium") String utmMedium,
            @QueryParam("utm_campaign") String utmCampaign,
            @QueryParam("utm_term") String utmTerm,
            @QueryParam("utm_content") String utmContent,
            @QueryParam("sp_id") Long spId,
            @QueryParam("fbclid") String fbclid,
            @QueryParam("fbc") String fbc,
            @QueryParam("fbp") String fbp,
            @QueryParam("ttclid") String ttclid,
            @CookieParam("hg_sp_id") String cSpId,
            @CookieParam("hg_fbclid") String cFbclid,
            @CookieParam("_fbc") String cFbc,
            @CookieParam("_fbp") String cFbp,
            @CookieParam("hg_ttclid") String cTtclid,
            @CookieParam("hg_utm_source") String cUtmSource,
            @CookieParam("hg_utm_medium") String cUtmMedium,
            @CookieParam("hg_utm_campaign") String cUtmCampaign
    ) {
        AffiliateRedirectService.ClickAttribution attr = new AffiliateRedirectService.ClickAttribution(
                spId != null ? spId : parseLong(cSpId),
                firstNonBlank(fbclid, cFbclid),
                firstNonBlank(fbc, cFbc),
                firstNonBlank(fbp, cFbp),
                firstNonBlank(ttclid, cTtclid),
                host
        );
        String target = affiliateRedirectService.resolveStoreRedirect(
                slug, xff, userAgent, referer,
                firstNonBlank(utmSource, cUtmSource),
                firstNonBlank(utmMedium, cUtmMedium),
                firstNonBlank(utmCampaign, cUtmCampaign),
                utmTerm, utmContent, attr
        );
        return cloakedRedirect(target);
    }

    @GET @Path("/out/{offerId}")
    public Response redirectOffer(
            @PathParam("offerId") Long offerId,
            @HeaderParam("X-Forwarded-For") String xff,
            @HeaderParam("User-Agent") String userAgent,
            @HeaderParam("Referer") String referer,
            @HeaderParam("Host") String host,
            @QueryParam("utm_source") String utmSource,
            @QueryParam("utm_medium") String utmMedium,
            @QueryParam("utm_campaign") String utmCampaign,
            @QueryParam("utm_term") String utmTerm,
            @QueryParam("utm_content") String utmContent,
            @QueryParam("sp_id") Long spId,
            @QueryParam("fbclid") String fbclid,
            @QueryParam("fbc") String fbc,
            @QueryParam("fbp") String fbp,
            @QueryParam("ttclid") String ttclid,
            @CookieParam("hg_sp_id") String cSpId,
            @CookieParam("hg_fbclid") String cFbclid,
            @CookieParam("_fbc") String cFbc,
            @CookieParam("_fbp") String cFbp,
            @CookieParam("hg_ttclid") String cTtclid,
            @CookieParam("hg_utm_source") String cUtmSource,
            @CookieParam("hg_utm_medium") String cUtmMedium,
            @CookieParam("hg_utm_campaign") String cUtmCampaign
    ) {
        AffiliateRedirectService.ClickAttribution attr = new AffiliateRedirectService.ClickAttribution(
                spId != null ? spId : parseLong(cSpId),
                firstNonBlank(fbclid, cFbclid),
                firstNonBlank(fbc, cFbc),
                firstNonBlank(fbp, cFbp),
                firstNonBlank(ttclid, cTtclid),
                host
        );
        String target = affiliateRedirectService.resolveOfferRedirect(
                offerId, xff, userAgent, referer,
                firstNonBlank(utmSource, cUtmSource),
                firstNonBlank(utmMedium, cUtmMedium),
                firstNonBlank(utmCampaign, cUtmCampaign),
                utmTerm, utmContent, attr
        );
        return cloakedRedirect(target);
    }

    private static String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a.trim();
        if (b != null && !b.isBlank()) return b.trim();
        return null;
    }

    private static Long parseLong(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return Long.parseLong(s.trim());
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private Response cloakedRedirect(String targetUrl) {
        return Response.status(Response.Status.TEMPORARY_REDIRECT)
                .location(URI.create(targetUrl))
                .header("X-Robots-Tag", "noindex, nofollow")
                .header("Referrer-Policy", "no-referrer-when-downgrade")
                .header("Cache-Control", "no-store, no-cache, must-revalidate")
                .build();
    }
}
