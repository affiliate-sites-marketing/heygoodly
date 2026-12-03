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
  categoryHub: { name: string; slug: string } | null;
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
      return { store: null, coupons: [], reviewPosts: [], categoryHub: null };
    }

    const encoded = encodeURIComponent(cleanSlug);
    const [rawStore, rawOffers, rawPostsPage, rawCategoriesPage] = await Promise.all([
      fetchBackendData<any>(`/api/v1/public/stores/${encoded}`),
      fetchBackendData<any[]>(`/api/v1/public/stores/${encoded}/offers`),
      fetchBackendData<any>(
        `/api/v1/public/posts?page=0&size=6&storeSlug=${encoded}&sortBy=publishedAt&direction=desc`
      ),
      fetchBackendData<any>('/api/v1/public/categories?type=post&page=0&size=50'),
    ]);

    if (!rawStore) {
      return { store: null, coupons: [], reviewPosts: [], categoryHub: null };
    }

    const store = mapBackendStoreToStore(rawStore);
    const rawCats =
      rawCategoriesPage?.content ||
      rawCategoriesPage?.items ||
      (Array.isArray(rawCategoriesPage) ? rawCategoriesPage : []);
    let categoryHub: { name: string; slug: string } | null = null;
    if (Array.isArray(rawCats) && (store.categoryId || store.category)) {
      const matched = rawCats.find((c: any) => {
        if (store.categoryId && Number(c?.id) === Number(store.categoryId)) return true;
        if (
          store.category &&
          store.category.toLowerCase() !== 'uncategorized' &&
          String(c?.name || '').trim().toLowerCase() === store.category.trim().toLowerCase()
        ) {
          return true;
        }
        return false;
      });
      if (matched?.slug) {
        categoryHub = {
          name: String(matched.name || store.category),
          slug: String(matched.slug),
        };
      }
    }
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
      categoryHub,
    };
  }
);
