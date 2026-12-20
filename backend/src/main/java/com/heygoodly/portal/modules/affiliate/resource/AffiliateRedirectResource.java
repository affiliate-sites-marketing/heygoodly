package com.heygoodly.portal.modules.affiliate.resource;

import com.heygoodly.portal.modules.affiliate.service.AffiliateRedirectService;
import com.heygoodly.portal.modules.tracking.entity.AdPixelEntity;
import com.heygoodly.portal.modules.tracking.service.TrackingService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.CookieParam;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.net.URI;
import java.util.List;

@Path("/")
@RunOnVirtualThread
public class AffiliateRedirectResource {

    private final AffiliateRedirectService affiliateRedirectService;
    private final TrackingService trackingService;

    @Inject
    public AffiliateRedirectResource(
            AffiliateRedirectService affiliateRedirectService,
            TrackingService trackingService
    ) {
        this.affiliateRedirectService = affiliateRedirectService;
        this.trackingService = trackingService;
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

    /**
     * Smart Bridge Redirect (/r/{slug}):
     * Records S2S click + click_id + async CAPI/EAPI ViewContent, then serves a lightweight
     * 280ms HTML bridge page that initializes active Meta/TikTok browser pixels (_fbp + PageView)
     * before redirecting cleanly to the Brand destination URL.
     */
    @GET
    @Path("/r/{slug}")
    @Produces(MediaType.TEXT_HTML)
    public Response smartBridgeRedirectStore(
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
        AffiliateRedirectService.RedirectResolution resolved = affiliateRedirectService.resolveStoreRedirectDetailed(
                slug, xff, userAgent, referer,
                firstNonBlank(utmSource, cUtmSource),
                firstNonBlank(utmMedium, cUtmMedium),
                firstNonBlank(utmCampaign, cUtmCampaign),
                utmTerm, utmContent, attr
        );

        List<AdPixelEntity> metaPixels = trackingService.resolvePixelsForContext("META", resolved.storeId(), resolved.categoryId());
        List<AdPixelEntity> tiktokPixels = trackingService.resolvePixelsForContext("TIKTOK", resolved.storeId(), resolved.categoryId());
        String html = buildSmartBridgeHtml(resolved.targetUrl(), metaPixels, tiktokPixels);

        return Response.ok(html, MediaType.TEXT_HTML + "; charset=UTF-8")
                .header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
                .header("X-Robots-Tag", "noindex, nofollow")
                .header("Referrer-Policy", "no-referrer-when-downgrade")
                .build();
    }

    private String buildSmartBridgeHtml(String targetUrl, List<AdPixelEntity> metaPixels, List<AdPixelEntity> tiktokPixels) {
        String safeAttrUrl = targetUrl.replace("&", "&amp;").replace("\"", "&quot;").replace("<", "&lt;").replace(">", "&gt;");
        String safeJsUrl = targetUrl.replace("\\", "\\\\").replace("\"", "\\\"").replace("<", "\\u003c");
        StringBuilder scripts = new StringBuilder();

        if (metaPixels != null && !metaPixels.isEmpty()) {
            scripts.append("<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');");
            for (AdPixelEntity p : metaPixels) {
                if (p.pixelId != null && p.pixelId.matches("[A-Za-z0-9_-]{4,64}")) {
                    scripts.append("fbq('init','").append(p.pixelId).append("');");
                }
            }
            scripts.append("fbq('track','PageView');fbq('track','ViewContent');</script>");
        }
        if (tiktokPixels != null && !tiktokPixels.isEmpty()) {
            scripts.append("<script>!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=['page','track','identify','instances','debug','on','off','once','ready','alias','group','enableCookie','disableCookie'];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e,n){var i='https://analytics.tiktok.com/i18n/pixel/events.js';ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=d.createElement('script');o.type='text/javascript';o.async=!0;o.src=i+'?sdkid='+e+'&lib='+t;var a=d.getElementsByTagName('script')[0];a.parentNode.insertBefore(o,a)};");
            for (AdPixelEntity p : tiktokPixels) {
                if (p.pixelId != null && p.pixelId.matches("[A-Za-z0-9_-]{4,64}")) {
                    scripts.append("ttq.load('").append(p.pixelId).append("');");
                }
            }
            scripts.append("ttq.page();}(window,document,'ttq');</script>");
        }

        return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
                + "<meta name=\"robots\" content=\"noindex,nofollow\">"
                + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<meta http-equiv=\"refresh\" content=\"1;url=" + safeAttrUrl + "\">"
                + "<title>Redirecting...</title>"
                + scripts
                + "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#f8fafc;color:#334155}"
                + ".box{text-align:center;padding:24px}.spin{width:28px;height:28px;border:3px solid #e2e8f0;border-top-color:#2563eb;border-radius:50%;animation:s .7s linear infinite;margin:0 auto 12px}@keyframes s{to{transform:rotate(360deg)}}a{color:#2563eb;font-size:13px;text-decoration:none}</style>"
                + "</head><body><div class=\"box\"><div class=\"spin\"></div><div style=\"font-size:14px;font-weight:600;margin-bottom:6px\">Redirecting to official store...</div>"
                + "<a href=\"" + safeAttrUrl + "\">Continue now &rarr;</a></div>"
                + "<script>setTimeout(function(){window.location.replace(\"" + safeJsUrl + "\");},280);</script>"
                + "</body></html>";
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
