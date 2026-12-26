'use client';

import { useEffect } from 'react';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { usePathname } from 'next/navigation';

function getCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const host = window.location.hostname;
  if (host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return '';
  const parts = host.split('.');
  if (parts.length >= 2) {
    return `; domain=.${parts.slice(-2).join('.')}`;
  }
  return '';
}

function setCookie(name: string, value: string, days = 30) {
  if (!value) return;
  const maxAge = days * 86400;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax${getCookieDomain()}`;
}

function getCookie(name: string): string {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function ensureFbp(): string {
  let fbp = getCookie('_fbp');
  if (!fbp) {
    fbp = `fb.1.${Date.now()}.${Math.floor(Math.random() * 1e10)}`;
    setCookie('_fbp', fbp, 90);
  }
  return fbp;
}

export default function AdAttributionTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (pathname?.startsWith('/admin')) return;

    const params = new URLSearchParams(window.location.search);
    const fbclid = params.get('fbclid') || getCookie('hg_fbclid');
    const ttclid = params.get('ttclid') || getCookie('hg_ttclid');
    const spIdRaw = params.get('sp_id') || getCookie('hg_sp_id');
    const utmSource = params.get('utm_source') || getCookie('hg_utm_source');
    const utmMedium = params.get('utm_medium') || getCookie('hg_utm_medium');
    const utmCampaign = params.get('utm_campaign') || getCookie('hg_utm_campaign');
    const utmContent = params.get('utm_content') || '';

    if (params.get('fbclid')) {
      setCookie('hg_fbclid', params.get('fbclid')!);
      setCookie('_fbc', `fb.1.${Date.now()}.${params.get('fbclid')!}`, 90);
    }
    if (params.get('ttclid')) setCookie('hg_ttclid', params.get('ttclid')!);
    if (params.get('sp_id')) setCookie('hg_sp_id', params.get('sp_id')!);
    if (params.get('utm_source')) setCookie('hg_utm_source', params.get('utm_source')!);
    if (params.get('utm_medium')) setCookie('hg_utm_medium', params.get('utm_medium')!);
    if (params.get('utm_campaign')) setCookie('hg_utm_campaign', params.get('utm_campaign')!);

    const fbp = ensureFbp();
    const fbc = getCookie('_fbc');
    const spId = spIdRaw && /^\d+$/.test(spIdRaw) ? Number(spIdRaw) : null;

    // Fire server-side view tracking when coming from Ads or Social post
    if (fbclid || ttclid || spId || utmSource) {
      const payload = JSON.stringify({
        socialPostId: spId,
        sourceDomain: window.location.hostname,
        landingPage: false,
        utmSource: utmSource || null,
        utmMedium: utmMedium || null,
        utmCampaign: utmCampaign || null,
        utmContent: utmContent || null,
        fbclid: fbclid || null,
        fbc: fbc || null,
        fbp: fbp || null,
        ttclid: ttclid || null,
        landingUrl: window.location.href,
      });
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(API_ENDPOINTS.PUBLIC.TRACKING_VIEW, new Blob([payload], { type: 'application/json' }));
        } else {
          fetch(API_ENDPOINTS.PUBLIC.TRACKING_VIEW, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Non-blocking attribution ping
      }
    }

    // Automatically attach attribution params to outbound /go/ & /out/ links on click
    function handleLinkClick(ev: MouseEvent) {
      const target = (ev.target as HTMLElement | null)?.closest?.('a');
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href || (!href.startsWith('/go/') && !href.startsWith('/out/') && !href.includes('/go/') && !href.includes('/out/'))) {
        return;
      }
      try {
        const u = new URL(href, window.location.origin);
        const curSp = getCookie('hg_sp_id');
        const curFb = getCookie('hg_fbclid');
        const curTt = getCookie('hg_ttclid');
        const curSrc = getCookie('hg_utm_source');
        const curMed = getCookie('hg_utm_medium');
        const curCamp = getCookie('hg_utm_campaign');
        if (curSp && !u.searchParams.has('sp_id')) u.searchParams.set('sp_id', curSp);
        if (curFb && !u.searchParams.has('fbclid')) u.searchParams.set('fbclid', curFb);
        if (curTt && !u.searchParams.has('ttclid')) u.searchParams.set('ttclid', curTt);
        if (curSrc && !u.searchParams.has('utm_source')) u.searchParams.set('utm_source', curSrc);
        if (curMed && !u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', curMed);
        if (curCamp && !u.searchParams.has('utm_campaign')) u.searchParams.set('utm_campaign', curCamp);
        target.setAttribute('href', u.pathname + u.search + u.hash);
      } catch {
        // Keep original href
      }
    }

    document.addEventListener('click', handleLinkClick, true);
    return () => document.removeEventListener('click', handleLinkClick, true);
  }, [pathname]);

  return null;
}
