package com.heygoodly.portal.modules.affiliate.resource;

import com.heygoodly.portal.modules.affiliate.service.AffiliateRedirectService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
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
            @QueryParam("utm_source") String utmSource,
            @QueryParam("utm_medium") String utmMedium,
            @QueryParam("utm_campaign") String utmCampaign,
            @QueryParam("utm_term") String utmTerm,
            @QueryParam("utm_content") String utmContent
    ) {
        String target = affiliateRedirectService.resolveStoreRedirect(slug, xff, userAgent, referer, utmSource, utmMedium, utmCampaign, utmTerm, utmContent);
        return cloakedRedirect(target);
    }

    @GET @Path("/out/{offerId}")
    public Response redirectOffer(
            @PathParam("offerId") Long offerId,
            @HeaderParam("X-Forwarded-For") String xff,
            @HeaderParam("User-Agent") String userAgent,
            @HeaderParam("Referer") String referer,
            @QueryParam("utm_source") String utmSource,
            @QueryParam("utm_medium") String utmMedium,
            @QueryParam("utm_campaign") String utmCampaign,
            @QueryParam("utm_term") String utmTerm,
            @QueryParam("utm_content") String utmContent
    ) {
        String target = affiliateRedirectService.resolveOfferRedirect(offerId, xff, userAgent, referer, utmSource, utmMedium, utmCampaign, utmTerm, utmContent);
        return cloakedRedirect(target);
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
