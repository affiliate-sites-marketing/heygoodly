import { cache } from 'react';
import { fetchBackendData } from '@/lib/seo/ogServer';
import { mapBackendPostToArticle } from '@/services/postService';
import { mapBackendStoreToStore } from '@/services/storeService';
import { mapBackendOfferToCoupon } from '@/services/dealService';
import type { Article, Coupon, Store } from '@/types/deals';

export interface PostHubServerPayload {
  rawPost: Record<string, any> | null;
  article: Article | null;
  matchedStore: Store | null;
  storeCoupons: Coupon[];
  relatedArticles: Article[];
}

export function normalizePostSlug(rawSlug?: string): string {
  if (!rawSlug) return '';
  try {
    return decodeURIComponent(rawSlug).trim();
  } catch {
    return rawSlug.trim();
  }
}

function unwrapList<T>(raw: any): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.content)) return raw.content;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

/**
 * Request-memoized SSR fetcher for `/post/[slug]`.
 * Shared between `layout.tsx` (`generateMetadata`) and `page.tsx` in the same request.
 */
export const fetchPostHubServerData = cache(
  async (rawSlug: string): Promise<PostHubServerPayload> => {
    const cleanSlug = normalizePostSlug(rawSlug);
    if (!cleanSlug) {
      return {
        rawPost: null,
        article: null,
        matchedStore: null,
        storeCoupons: [],
        relatedArticles: [],
      };
    }

    const encoded = encodeURIComponent(cleanSlug);
    const rawPost = await fetchBackendData<Record<string, any>>(`/api/v1/public/posts/${encoded}`);
    if (!rawPost) {
      return {
        rawPost: null,
        article: null,
        matchedStore: null,
        storeCoupons: [],
        relatedArticles: [],
      };
    }

    const article = mapBackendPostToArticle(rawPost);
    const linkedStoreSlug = article.storeSlug ? article.storeSlug.trim() : '';
    const isReview = Boolean(linkedStoreSlug || article.storeId);

    const relatedParams = new URLSearchParams({
      page: '0',
      size: '6',
      postType: isReview ? 'review' : 'news',
      sortBy: 'publishedAt',
      direction: 'desc',
    });
    if (article.categorySlug) {
      relatedParams.set('categorySlug', article.categorySlug);
    }

    const [rawStore, rawOffers, rawRelatedPage] = await Promise.all([
      linkedStoreSlug
        ? fetchBackendData<any>(`/api/v1/public/stores/${encodeURIComponent(linkedStoreSlug)}`)
        : Promise.resolve(null),
      linkedStoreSlug
        ? fetchBackendData<any[]>(`/api/v1/public/stores/${encodeURIComponent(linkedStoreSlug)}/offers`)
        : Promise.resolve([]),
      fetchBackendData<any>(`/api/v1/public/posts?${relatedParams.toString()}`),
    ]);

    const matchedStore = rawStore ? mapBackendStoreToStore(rawStore) : null;
    const storeCoupons = Array.isArray(rawOffers)
      ? rawOffers.map(mapBackendOfferToCoupon).slice(0, 3)
      : [];
    const relatedArticles = unwrapList<any>(rawRelatedPage)
      .map(mapBackendPostToArticle)
      .filter((a) => a.id !== article.id)
      .slice(0, 4);

    return {
      rawPost,
      article,
      matchedStore,
      storeCoupons,
      relatedArticles,
    };
  }
);
