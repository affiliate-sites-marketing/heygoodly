import { cache } from 'react';
import { fetchBackendData } from '@/lib/seo/ogServer';
import { mapBackendCategory, type CategoryItem } from '@/services/categoryService';
import { mapBackendStoreToStore } from '@/services/storeService';
import { mapBackendPostToArticle } from '@/services/postService';
import { mapBackendOfferToCoupon } from '@/services/dealService';
import type { Article, Coupon, Store } from '@/types/deals';

export interface CategoryHubServerPayload {
  category: CategoryItem | null;
  stores: Store[];
  coupons: Coupon[];
  articles: Article[];
  totalArticles: number;
  siblingCategories: CategoryItem[];
}

export function normalizeCategorySlug(rawSlug?: string): string {
  if (!rawSlug) return '';
  try {
    return decodeURIComponent(rawSlug).trim().toLowerCase();
  } catch {
    return rawSlug.trim().toLowerCase();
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
 * Request-memoized SSR fetcher for `/category/[slug]` SEO Hub.
 * Aggregates Category metadata + Stores + Active Coupons + Reviews & News + Sibling Categories.
 */
export const fetchCategoryHubServerData = cache(
  async (rawSlug: string): Promise<CategoryHubServerPayload> => {
    const cleanSlug = normalizeCategorySlug(rawSlug);
    if (!cleanSlug) {
      return {
        category: null,
        stores: [],
        coupons: [],
        articles: [],
        totalArticles: 0,
        siblingCategories: [],
      };
    }

    const encoded = encodeURIComponent(cleanSlug);
    const [rawCategory, rawStoresPage, rawPostsPage, rawCategoriesPage] = await Promise.all([
      fetchBackendData<Record<string, unknown>>(`/api/v1/public/categories/${encoded}`),
      fetchBackendData<any>(
        `/api/v1/public/stores?page=0&size=24&category=${encoded}&sortBy=sortOrder&direction=asc`
      ),
      fetchBackendData<any>(
        `/api/v1/public/posts?page=0&size=24&categorySlug=${encoded}&sortBy=publishedAt&direction=desc`
      ),
      fetchBackendData<any>('/api/v1/public/categories?type=post&page=0&size=24'),
    ]);

    if (!rawCategory) {
      return {
        category: null,
        stores: [],
        coupons: [],
        articles: [],
        totalArticles: 0,
        siblingCategories: [],
      };
    }

    const category = mapBackendCategory(rawCategory, false);
    const stores = unwrapList<any>(rawStoresPage).map(mapBackendStoreToStore);
    const articles = unwrapList<any>(rawPostsPage).map(mapBackendPostToArticle);
    const totalArticles = Number(
      rawPostsPage?.totalElements ?? rawPostsPage?.total ?? articles.length
    );

    const siblingCategories = unwrapList<Record<string, unknown>>(rawCategoriesPage)
      .map((c) => mapBackendCategory(c, false))
      .filter((c) => c.slug && c.slug.toLowerCase() !== cleanSlug)
      .slice(0, 8);

    // Fetch active coupons from top stores in this category so the Hub showcases live offers
    const topStoresForCoupons = stores.slice(0, 6);
    let coupons: Coupon[] = [];
    if (topStoresForCoupons.length > 0) {
      const offerLists = await Promise.all(
        topStoresForCoupons.map((s) =>
          fetchBackendData<any[]>(`/api/v1/public/stores/${encodeURIComponent(s.slug)}/offers`)
        )
      );
      const merged: Coupon[] = [];
      for (let i = 0; i < offerLists.length; i++) {
        const list = offerLists[i];
        const store = topStoresForCoupons[i];
        if (!Array.isArray(list)) continue;
        for (const rawOffer of list.slice(0, 3)) {
          const mapped = mapBackendOfferToCoupon(rawOffer);
          if (!mapped.storeName) mapped.storeName = store.name;
          if (!mapped.storeSlug) mapped.storeSlug = store.slug;
          merged.push(mapped);
        }
      }
      coupons = merged.slice(0, 12);
    }

    return {
      category,
      stores,
      coupons,
      articles,
      totalArticles,
      siblingCategories,
    };
  }
);
