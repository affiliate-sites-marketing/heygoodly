import { cache } from 'react';
import { fetchBackendData } from '@/lib/seo/ogServer';
import { mapBackendStoreToStore } from '@/services/storeService';
import { mapBackendOfferToCoupon } from '@/services/dealService';
import { mapBackendPostToArticle } from '@/services/postService';
import type { Article, Coupon, Store } from '@/types/deals';

export interface StoreHubServerPayload {
  store: Store | null;
  coupons: Coupon[];
  reviewPosts: Article[];
}

export function normalizeStoreRouteSlug(rawSlug?: string): string {
  if (!rawSlug) return '';
  try {
    return decodeURIComponent(rawSlug).trim().replace(/-store$/i, '').toLowerCase();
  } catch {
    return rawSlug.trim().replace(/-store$/i, '').toLowerCase();
  }
}

/**
 * Request-memoized SSR fetcher for `/store/[slug]`.
 * Deduplicated automatically within the same React Server render pass
 * between `layout.tsx` (`generateMetadata`) and `page.tsx`.
 */
export const fetchStoreHubServerData = cache(
  async (rawSlug: string): Promise<StoreHubServerPayload> => {
    const cleanSlug = normalizeStoreRouteSlug(rawSlug);
    if (!cleanSlug) {
      return { store: null, coupons: [], reviewPosts: [] };
    }

    const encoded = encodeURIComponent(cleanSlug);
    const [rawStore, rawOffers, rawPostsPage] = await Promise.all([
      fetchBackendData<any>(`/api/v1/public/stores/${encoded}`),
      fetchBackendData<any[]>(`/api/v1/public/stores/${encoded}/offers`),
      fetchBackendData<any>(
        `/api/v1/public/posts?page=0&size=6&storeSlug=${encoded}&sortBy=publishedAt&direction=desc`
      ),
    ]);

    if (!rawStore) {
      return { store: null, coupons: [], reviewPosts: [] };
    }

    const store = mapBackendStoreToStore(rawStore);
    const coupons = Array.isArray(rawOffers)
      ? rawOffers.map(mapBackendOfferToCoupon)
      : [];

    const rawPostItems =
      rawPostsPage?.content ||
      rawPostsPage?.items ||
      (Array.isArray(rawPostsPage) ? rawPostsPage : []);
    const reviewPosts = Array.isArray(rawPostItems)
      ? rawPostItems.map(mapBackendPostToArticle)
      : [];

    return {
      store,
      coupons,
      reviewPosts,
    };
  }
);
