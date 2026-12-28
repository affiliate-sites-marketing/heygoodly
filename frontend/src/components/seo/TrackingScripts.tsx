import Script from 'next/script';
import GtmAffiliateTracker from './GtmAffiliateTracker';

interface TrackingScriptsProps {
  settings: Record<string, string>;
}

function extractGtmId(raw?: string): string {
  if (!raw) return '';
  const match = raw.trim().match(/GTM-[A-Z0-9]{4,12}/i);
  return match ? match[0].toUpperCase() : '';
}

function extractGtagId(raw?: string): string {
  if (!raw) return '';
  const match = raw.trim().match(/(?:G|AW|GT|DC)-[A-Z0-9]{4,16}/i);
  return match ? match[0].toUpperCase() : '';
}

function extractNumericId(raw?: string): string {
  if (!raw) return '';
  const match = raw.trim().match(/\d{5,20}/);
  return match ? match[0] : '';
}

function extractPixelIdList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,\s;]+/)
    .map((s) => s.trim())
    .filter((s) => /^[A-Za-z0-9_-]{5,40}$/.test(s));
}

/**
 * Server-rendered analytics & tag manager injector (GTM, GA4/gtag, Meta Pixel, Cloudflare).
 * Guarantees Google Tag Manager ("Kiểm thử" / Tag Assistant) detects the container
 * immediately on every page load without React 19 raw <script> warnings.
 */
export default function TrackingScripts({ settings }: TrackingScriptsProps) {
  const gtmId = extractGtmId(settings.gtm_id);
  const gtagId = extractGtagId(settings.gtag_id);
  const singleFbPixelId = extractNumericId(settings.facebook_pixel);
  const activeMetaPixelIds = extractPixelIdList(settings.active_meta_pixel_ids).filter((id) =>
    /^\d{5,25}$/.test(id)
  );
  const allMetaPixelIds = Array.from(
    new Set([singleFbPixelId, ...activeMetaPixelIds].filter(Boolean))
  );
  const activeTikTokPixelIds = Array.from(
    new Set(extractPixelIdList(settings.active_tiktok_pixel_ids))
  );
  const cfToken = (settings.cloudflare_token || '').trim();
  const customHead = (settings.custom_head_code || '').toLowerCase();

  const hasGtmInCustomHead = Boolean(
    gtmId && customHead.includes(`gtm.js?id=${gtmId.toLowerCase()}`)
  );
  const hasGtagInCustomHead = Boolean(
    gtagId && customHead.includes(`gtag/js?id=${gtagId.toLowerCase()}`)
  );

  return (
    <>
      <GtmAffiliateTracker />
      {/* Google Tag Manager (official bootstrap + noscript fallback) */}
      {gtmId && !hasGtmInCustomHead && (
        <Script id="google-tag-manager" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      )}
      {gtmId && (
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>
      )}

      {/* Google Analytics 4 (gtag.js) */}
      {gtagId && !hasGtagInCustomHead && (
        <>
          <Script
            id="google-analytics-src"
            src={`https://www.googletagmanager.com/gtag/js?id=${gtagId}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gtagId}');`}
          </Script>
        </>
      )}

      {/* Meta / Facebook Pixels (auto-synced from General Settings + active S2S Tracking Pixels) */}
      {allMetaPixelIds.length > 0 && (
        <>
          <Script id="facebook-pixel-init" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');${allMetaPixelIds.map((id) => `fbq('init','${id}');`).join('')}fbq('track','PageView');`}
          </Script>
          <noscript>
            {allMetaPixelIds.map((id) => (
              <img
                key={id}
                height="1"
                width="1"
                style={{ display: 'none' }}
                alt=""
                src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`}
              />
            ))}
          </noscript>
        </>
      )}

      {/* TikTok Pixels (auto-synced from active S2S Tracking Pixels) */}
      {activeTikTokPixelIds.length > 0 && (
        <Script id="tiktok-pixel-init" strategy="afterInteractive">
          {`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};${activeTikTokPixelIds.map((id) => `ttq.load('${id}');`).join('')}ttq.page();}(window,document,'ttq');`}
        </Script>
      )}

      {/* Cloudflare Web Analytics */}
      {cfToken && (
        <Script
          id="cloudflare-web-analytics"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: cfToken })}
          strategy="afterInteractive"
        />
      )}
    </>
  );
}
