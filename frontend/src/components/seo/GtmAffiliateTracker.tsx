'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  GTM_CLASS_VISIT_PARTNER,
  GTM_EVENT_VISIT_PARTNER,
  captureSessionAttribution,
  pushGtmEvent,
} from '@/lib/deals/affiliateAction';

const trackedNativeEvents = new WeakSet<Event>();

function isAffiliateOutboundHref(href: string): boolean {
  if (!href) return false;
  return (
    href.startsWith('/go/') ||
    href.startsWith('/out/') ||
    /\/(?:go|out)\/[^/?#]+/i.test(href)
  );
}

/**
 * Global capture-phase GTM listener that guarantees every outbound partner click
 * (Store sidebar, CouponModal CTA, Review CTA, or inline RichTextEditor /go/ & /out/ links)
 * carries the static `.gtm-visit-partner` class and pushes `visit_partner_click` once to dataLayer.
 */
export default function GtmAffiliateTracker() {
  const pathname = usePathname();

  useEffect(() => {
    captureSessionAttribution();
  }, [pathname]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (trackedNativeEvents.has(event)) return;
      if (window.location.pathname.startsWith('/admin')) return;

      const target = event.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;

      const anchor = target.closest('a') as HTMLAnchorElement | null;
      if (!anchor) return;

      const rawHref = anchor.getAttribute('href') || '';
      const hasStaticClass = anchor.classList.contains(GTM_CLASS_VISIT_PARTNER);
      if (!hasStaticClass && !isAffiliateOutboundHref(rawHref)) return;

      trackedNativeEvents.add(event);

      if (!hasStaticClass) {
        anchor.classList.add(GTM_CLASS_VISIT_PARTNER);
      }
      if (!anchor.hasAttribute('data-gtm-action')) {
        anchor.setAttribute('data-gtm-action', GTM_EVENT_VISIT_PARTNER);
      }

      let storeSlug = anchor.getAttribute('data-store-slug') || '';
      let offerId = anchor.getAttribute('data-offer-id') || '';
      let placement = anchor.getAttribute('data-gtm-placement') || '';

      try {
        const parsed = new URL(rawHref, window.location.origin);
        const goMatch = parsed.pathname.match(/^\/go\/([^/?#]+)/i);
        const outMatch = parsed.pathname.match(/^\/out\/([^/?#]+)/i);
        if (!storeSlug && goMatch) storeSlug = decodeURIComponent(goMatch[1]);
        if (!offerId && outMatch) offerId = decodeURIComponent(outMatch[1]);
        if (!placement) placement = parsed.searchParams.get('utm_medium') || 'outbound_link';
      } catch {
        if (!placement) placement = 'outbound_link';
      }

      pushGtmEvent(GTM_EVENT_VISIT_PARTNER, {
        store_slug: storeSlug,
        offer_id: offerId,
        placement,
        destination_url: rawHref,
      });
    };

    window.addEventListener('click', handleDocumentClick, { capture: true });
    return () => {
      window.removeEventListener('click', handleDocumentClick, { capture: true });
    };
  }, []);

  return null;
}
