import { SITE_DOMAIN } from '@/constants/site';
import type { LinkHealthResult } from '@/app/internal-rpc/check-affiliate-links/route';

export type { LinkHealthResult };

/**
 * Checks whether a raw merchant/offer affiliate URL is a genuine external partner URL
 * (as opposed to blank, relative `/go/...` or `/out/...`, or pointing back to this portal).
 */
export function hasValidExternalAffiliateUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return false;

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const ownHost = (SITE_DOMAIN || '').toLowerCase().replace(/^www\./, '');
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      (ownHost && host === ownHost)
    ) {
      return false;
    }
    return host.includes('.');
  } catch {
    return false;
  }
}

import { STORAGE_KEYS } from '@/constants/ui-constants';

export async function checkAffiliateUrlsBatch(
  urls: string[]
): Promise<Record<string, LinkHealthResult>> {
  const clean = Array.from(
    new Set(urls.map((u) => u.trim()).filter((u) => hasValidExternalAffiliateUrl(u)))
  );
  if (clean.length === 0) return {};

  const token = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch('/internal-rpc/check-affiliate-links', {
    method: 'POST',
    headers,
    body: JSON.stringify({ urls: clean }),
  });

  if (!res.ok) return {};
  const data = await res.json();
  return data?.results || {};
}
