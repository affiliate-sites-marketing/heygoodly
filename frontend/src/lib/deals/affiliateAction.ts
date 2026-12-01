import { copyToClipboard } from '@/lib/utils/clipboard';

export const GTM_CLASS_GET_COUPON = 'gtm-get-coupon';
export const GTM_CLASS_VISIT_PARTNER = 'gtm-visit-partner';
export const GTM_EVENT_GET_COUPON = 'get_coupon_click';
export const GTM_EVENT_VISIT_PARTNER = 'visit_partner_click';

const AD_ATTRIBUTION_STORAGE_KEY = 'affiliate_ad_attribution_v1';

const INTERNAL_PORTAL_SOURCES = new Set([
  'store_page',
  'review_article',
  'homepage',
  'category_page',
  'tag_page',
  'search_page',
  'coupon_popup',
  'direct',
  'other',
]);

export interface SessionAdAttribution {
  gclid?: string;
  wbraid?: string;
  gbraid?: string;
  msclkid?: string;
  fbclid?: string;
  adSource?: string;
  adMedium?: string;
  adCampaign?: string;
  adTerm?: string;
  adContent?: string;
  landingPath?: string;
  capturedAt?: number;
}

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/**
 * Normalizes a promo code string and filters out code-less placeholder text
 * (such as "NO COUPON CODE", "NO CODE", "NONE", "N/A") so Direct Deals never
 * copy fake placeholder words onto the shopper's clipboard.
 */
export function normalizePromoCode(rawCode?: unknown): string | undefined {
  if (rawCode === null || rawCode === undefined) return undefined;
  const trimmed = String(rawCode).trim();
  if (!trimmed) return undefined;

  if (
    /^(?:no\s*coupon(?:\s*code)?|no\s*code(?:\s*needed|\s*required)?|no\s*promo(?:\s*code)?|none|n\/a|null|undefined|auto(?:\s*applied)?|direct\s*deal|-+)$/i.test(
      trimmed
    )
  ) {
    return undefined;
  }

  return trimmed;
}

/**
 * Captures paid-search & external campaign parameters (gclid, wbraid, gbraid, msclkid,
 * fbclid, utm_source, utm_campaign, utm_term) on landing and persists them in sessionStorage
 * so multi-page reader journeys never lose Google Ads attribution.
 */
export function captureSessionAttribution(): SessionAdAttribution {
  if (typeof window === 'undefined') return {};
  try {
    const existingRaw = window.sessionStorage.getItem(AD_ATTRIBUTION_STORAGE_KEY);
    const existing: SessionAdAttribution = existingRaw ? JSON.parse(existingRaw) : {};

    const params = new URLSearchParams(window.location.search);
    const gclid = params.get('gclid')?.trim() || undefined;
    const wbraid = params.get('wbraid')?.trim() || undefined;
    const gbraid = params.get('gbraid')?.trim() || undefined;
    const msclkid = params.get('msclkid')?.trim() || undefined;
    const fbclid = params.get('fbclid')?.trim() || undefined;

    const rawUtmSource = params.get('utm_source')?.trim();
    const isExternalUtm =
      rawUtmSource && !INTERNAL_PORTAL_SOURCES.has(rawUtmSource.toLowerCase());

    const hasIncomingPaidSignal = Boolean(
      gclid || wbraid || gbraid || msclkid || fbclid || isExternalUtm
    );

    if (!hasIncomingPaidSignal) {
      return existing;
    }

    const updated: SessionAdAttribution = {
      ...existing,
      ...(gclid ? { gclid } : {}),
      ...(wbraid ? { wbraid } : {}),
      ...(gbraid ? { gbraid } : {}),
      ...(msclkid ? { msclkid } : {}),
      ...(fbclid ? { fbclid } : {}),
      ...(isExternalUtm ? { adSource: rawUtmSource } : {}),
      ...(isExternalUtm && params.get('utm_medium')?.trim()
        ? { adMedium: params.get('utm_medium')!.trim() }
        : {}),
      ...(isExternalUtm && params.get('utm_campaign')?.trim()
        ? { adCampaign: params.get('utm_campaign')!.trim() }
        : {}),
      ...(params.get('utm_term')?.trim()
        ? { adTerm: params.get('utm_term')!.trim() }
        : {}),
      ...(isExternalUtm && params.get('utm_content')?.trim()
        ? { adContent: params.get('utm_content')!.trim() }
        : {}),
      landingPath: existing.landingPath || window.location.pathname || '/',
      capturedAt: Date.now(),
    };

    window.sessionStorage.setItem(AD_ATTRIBUTION_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return {};
  }
}

export function getSessionAttribution(): SessionAdAttribution {
  return captureSessionAttribution();
}

export function pushGtmEvent(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  try {
    const ad = getSessionAttribution();
    const clickId = ad.gclid || ad.wbraid || ad.gbraid || ad.msclkid || '';

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event,
      page_path: window.location.pathname,
      gclid: clickId,
      ad_source: ad.adSource || '',
      ad_campaign: ad.adCampaign || '',
      ad_term: ad.adTerm || '',
      landing_path: ad.landingPath || '',
      ...params,
    });
  } catch {
    // Ignore dataLayer errors in restricted environments
  }
}

export interface AffiliateTrackingContext {
  /** Logical page source (auto-detected from window.location.pathname if omitted) */
  source?: 'store_page' | 'review_article' | 'homepage' | 'category_page' | 'tag_page' | 'search_page' | 'coupon_popup' | string;
  /** UI placement (e.g. offer_card, coupon_modal, store_sidebar, review_sidebar) */
  medium?: string;
  /** Source page slug (auto-detected article/store/category slug if omitted) */
  campaign?: string;
  /** Granular SubID / coupon code / slot identifier for affiliate network reconciliation */
  subid?: string;
}

export interface TriggerCouponOptions {
  /** Optional promo / coupon code to auto-copy */
  code?: string;
  /** Merchant store slug used for /go/[slug] redirect */
  storeSlug: string;
  /** Offer or Deal identifier */
  offerId?: string | number;
  /** Direct or custom affiliate URL if available */
  customUrl?: string;
  /** Optional explicit attribution overrides */
  tracking?: AffiliateTrackingContext;
  /** Callback to open the CouponModal dialog in the current tab */
  onOpenModal?: () => void;
}

function detectPageAttribution(): { source: string; campaign?: string } {
  if (typeof window === 'undefined') {
    return { source: 'direct' };
  }

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const carriedSource = urlParams.get('utm_source')?.trim();
    const carriedCampaign = urlParams.get('utm_campaign')?.trim();
    if (carriedSource) {
      return {
        source: carriedSource,
        campaign: carriedCampaign || undefined,
      };
    }
  } catch {
    // Ignore malformed query string
  }

  const pathname = window.location.pathname || '/';
  const clean = pathname.replace(/^\/+|\/+$/g, '');
  if (!clean) {
    return { source: 'homepage', campaign: 'homepage' };
  }
  const parts = clean.split('/');
  const first = parts[0].toLowerCase();
  const second = parts[1] ? decodeURIComponent(parts[1]) : undefined;

  switch (first) {
    case 'post':
    case 'posts':
    case 'article':
    case 'articles':
      return { source: 'review_article', campaign: second };
    case 'store':
    case 'stores':
      return { source: 'store_page', campaign: second };
    case 'category':
    case 'categories':
      return { source: 'category_page', campaign: second };
    case 'tag':
    case 'tags':
      return { source: 'tag_page', campaign: second };
    case 'search':
      return { source: 'search_page' };
    default:
      return { source: 'other', campaign: second || first };
  }
}

/**
 * Appends standardized utm_source, utm_medium, utm_campaign, utm_term, subid, sharedid & gclid
 * parameters onto cloaked affiliate URLs (`/go/...` or `/out/...`) so the backend
 * records exact source + Google Ads attribution and forwards SubID to Impact/CJ/ShareASale.
 */
export function appendAffiliateTracking(
  rawUrl: string,
  context: AffiliateTrackingContext = {}
): string {
  if (!rawUrl) return rawUrl;
  try {
    const isRelative = rawUrl.startsWith('/');
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
    const parsed = new URL(rawUrl, base);

    const detected = detectPageAttribution();
    const ad = typeof window !== 'undefined' ? getSessionAttribution() : {};
    const clickId = ad.gclid || ad.wbraid || ad.gbraid || ad.msclkid || '';

    const source = (context.source || ad.adSource || detected.source || 'direct').trim();
    const campaign = (context.campaign || ad.adCampaign || detected.campaign || '').trim();
    const medium = (context.medium || 'offer_card').trim();
    const rawSubId =
      context.subid ||
      [source, campaign, medium].filter(Boolean).join('_');
    const cleanSubId = rawSubId
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 80);

    if (source && !parsed.searchParams.has('utm_source')) {
      parsed.searchParams.set('utm_source', source);
    }
    if (medium && !parsed.searchParams.has('utm_medium')) {
      parsed.searchParams.set('utm_medium', medium);
    }
    if (campaign && !parsed.searchParams.has('utm_campaign')) {
      parsed.searchParams.set('utm_campaign', campaign);
    }
    if (ad.adTerm && !parsed.searchParams.has('utm_term')) {
      parsed.searchParams.set('utm_term', ad.adTerm.slice(0, 100));
    }
    if (cleanSubId && !parsed.searchParams.has('subid')) {
      parsed.searchParams.set('subid', cleanSubId);
    }
    if (clickId) {
      if (!parsed.searchParams.has('gclid')) {
        parsed.searchParams.set('gclid', clickId);
      }
      // Forward click attribution into Impact.com `sharedid` for network-level ROAS reconciliation
      if (!parsed.searchParams.has('sharedid')) {
        const sharedIdVal = `${cleanSubId || 'aff'}__${clickId}`.slice(0, 96);
        parsed.searchParams.set('sharedid', sharedIdVal);
      }
    }

    return isRelative ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Executes the popup-first coupon reveal flow:
 * 1. Normalizes promo code (ignoring placeholders like "NO COUPON CODE").
 * 2. Copies real promo codes to clipboard while current tab retains focus.
 * 3. Fires GTM `get_coupon_click` event (with persisted gclid & ad keyword).
 * 4. Opens the CouponModal in the current tab.
 */
export function triggerDualActionCoupon({
  code,
  storeSlug,
  offerId,
  tracking,
  onOpenModal,
}: TriggerCouponOptions) {
  const realCode = normalizePromoCode(code);

  pushGtmEvent(GTM_EVENT_GET_COUPON, {
    store_slug: storeSlug || '',
    offer_id: offerId ? String(offerId) : '',
    coupon_code: realCode || '',
    has_code: Boolean(realCode),
    placement: tracking?.medium || 'offer_card',
  });

  if (realCode) {
    copyToClipboard(realCode);
  }

  if (onOpenModal) {
    onOpenModal();
  }
}
