import { cache } from 'react';
import type { Metadata } from 'next';
import {
  fetchBackendData,
  fetchPublicSettings,
  resolveSiteName,
  resolveSiteOrigin,
} from '@/lib/seo/ogServer';
import { mapBackendPostToArticle } from '@/services/postService';
import { mapBackendStoreToStore } from '@/services/storeService';
import { mapBackendOfferToCoupon } from '@/services/dealService';
import { mapBackendCategory, type CategoryItem } from '@/services/categoryService';
import type { StaticPageData } from '@/app/admin/pages/_lib/data';
import type { TagItem } from '@/services/tagService';
import type { Article, Coupon, Store } from '@/types/deals';

function unwrapList<T = any>(raw: any): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.content)) return raw.content;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

function normalizeSlug(raw?: string): string {
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).trim().toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export interface PostDetailServerPayload {
  article: Article | null;
  matchedStore: Store | null;
  storeCoupons: Coupon[];
  relatedArticles: Article[];
}

export const fetchPostDetailServerData = cache(
  async (rawSlug: string): Promise<PostDetailServerPayload> => {
    const cleanSlug = normalizeSlug(rawSlug);
    if (!cleanSlug) {
      return { article: null, matchedStore: null, storeCoupons: [], relatedArticles: [] };
    }

    const rawPost = await fetchBackendData<any>(`/api/v1/public/posts/${encodeURIComponent(cleanSlug)}`);
    if (!rawPost) {
      return { article: null, matchedStore: null, storeCoupons: [], relatedArticles: [] };
    }

    const article = mapBackendPostToArticle(rawPost);
    const linkedStoreSlug = article.storeSlug ? article.storeSlug.trim() : '';
    const postIsReview = Boolean(linkedStoreSlug || article.storeId);

    const relatedParams = new URLSearchParams({
      page: '0',
      size: '6',
      sortBy: 'publishedAt',
      direction: 'desc',
      postType: postIsReview ? 'review' : 'news',
    });
    if (article.categorySlug) {
      relatedParams.set('categorySlug', article.categorySlug);
    }

    const [rawStore, rawOffers, rawRelated] = await Promise.all([
      linkedStoreSlug
        ? fetchBackendData<any>(`/api/v1/public/stores/${encodeURIComponent(linkedStoreSlug)}`)
        : Promise.resolve(null),
      linkedStoreSlug
        ? fetchBackendData<any[]>(`/api/v1/public/stores/${encodeURIComponent(linkedStoreSlug)}/offers`)
        : Promise.resolve(null),
      fetchBackendData<any>(`/api/v1/public/posts?${relatedParams.toString()}`),
    ]);

    const matchedStore = rawStore ? mapBackendStoreToStore(rawStore) : null;
    const storeCoupons = Array.isArray(rawOffers)
      ? rawOffers.map(mapBackendOfferToCoupon).slice(0, 3)
      : [];
    const relatedArticles = unwrapList(rawRelated)
      .map(mapBackendPostToArticle)
      .filter((a) => a.id !== article.id)
      .slice(0, 4);

    return {
      article,
      matchedStore,
      storeCoupons,
      relatedArticles,
    };
  }
);

export interface HomeServerPayload {
  leadArticle: Article | null;
  editorPicks: Article[];
  spotlightArticles: Article[];
  streamArticles: Article[];
  categories: CategoryItem[];
}

export const fetchHomeServerData = cache(async (): Promise<HomeServerPayload> => {
  const [featuredRes, latestRes, popularRes, streamRes, catsRes] = await Promise.all([
    fetchBackendData<any>('/api/v1/public/posts?page=0&size=1&featured=true&sortBy=publishedAt&direction=desc'),
    fetchBackendData<any>('/api/v1/public/posts?page=0&size=3&sortBy=publishedAt&direction=desc'),
    fetchBackendData<any>('/api/v1/public/posts?page=0&size=4&sortBy=viewCount&direction=desc'),
    fetchBackendData<any>('/api/v1/public/posts?page=0&size=24&sortBy=publishedAt&direction=desc'),
    fetchBackendData<any>('/api/v1/public/categories?type=post'),
  ]);

  const featuredItems = unwrapList(featuredRes).map(mapBackendPostToArticle);
  const latestItems = unwrapList(latestRes).map(mapBackendPostToArticle);
  const leadArticle = featuredItems[0] || latestItems[0] || null;
  const editorPicks = unwrapList(popularRes).map(mapBackendPostToArticle);
  const streamArticles = unwrapList(streamRes).map(mapBackendPostToArticle);
  const categories = unwrapList<Record<string, unknown>>(catsRes).map((c) =>
    mapBackendCategory(c, false)
  );

  return {
    leadArticle,
    editorPicks,
    spotlightArticles: latestItems,
    streamArticles,
    categories,
  };
});

export function parsePageParam(raw?: string | string[]): number {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number.parseInt(val || '1', 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 500);
}

export function buildPaginatedPath(basePath: string, page: number): string {
  return page > 1 ? `${basePath}?page=${page}` : basePath;
}

export interface CategoryArchiveServerPayload {
  category: CategoryItem | null;
  allTags: TagItem[];
  articles: Article[];
  totalArticles: number;
  totalPages: number;
}

export const fetchCategoryArchiveServerData = cache(
  async (rawSlug: string, page = 1): Promise<CategoryArchiveServerPayload> => {
    const cleanSlug = normalizeSlug(rawSlug);
    if (!cleanSlug) {
      return { category: null, allTags: [], articles: [], totalArticles: 0, totalPages: 1 };
    }

    const encoded = encodeURIComponent(cleanSlug);
    const pageIndex = Math.max(0, page - 1);
    const [rawCategory, rawTags, rawPosts] = await Promise.all([
      fetchBackendData<Record<string, unknown>>(`/api/v1/public/categories/${encoded}`),
      fetchBackendData<TagItem[]>('/api/v1/public/tags'),
      fetchBackendData<any>(
        `/api/v1/public/posts?page=${pageIndex}&size=6&categorySlug=${encoded}&sortBy=publishedAt&direction=desc`
      ),
    ]);

    if (!rawCategory) {
      return { category: null, allTags: [], articles: [], totalArticles: 0, totalPages: 1 };
    }

    const category = mapBackendCategory(rawCategory, false);
    const allTags = Array.isArray(rawTags) ? rawTags : [];
    const articles = unwrapList(rawPosts).map(mapBackendPostToArticle);
    const totalArticles = Number(rawPosts?.totalElements ?? rawPosts?.total ?? articles.length);
    const totalPages = Math.max(1, Number(rawPosts?.totalPages ?? 1));

    return {
      category,
      allTags,
      articles,
      totalArticles,
      totalPages,
    };
  }
);

export interface TagArchiveServerPayload {
  tagData: TagItem | null;
  allTags: TagItem[];
  articles: Article[];
  totalArticles: number;
  totalPages: number;
  matchedStores: Store[];
}

export const fetchTagArchiveServerData = cache(
  async (rawSlug: string, page = 1): Promise<TagArchiveServerPayload> => {
    const decoded = (() => {
      try {
        return decodeURIComponent(rawSlug || '');
      } catch {
        return rawSlug || '';
      }
    })();
    const cleanSlug = decoded.trim().toLowerCase();
    const rawTag = decoded.replace(/-/g, ' ').trim();

    if (!cleanSlug) {
      return {
        tagData: null,
        allTags: [],
        articles: [],
        totalArticles: 0,
        totalPages: 1,
        matchedStores: [],
      };
    }

    const pageIndex = Math.max(0, page - 1);
    const [tagData, rawTags, rawPosts, rawStores] = await Promise.all([
      fetchBackendData<TagItem>(`/api/v1/public/tags/${encodeURIComponent(cleanSlug)}`),
      fetchBackendData<TagItem[]>('/api/v1/public/tags'),
      fetchBackendData<any>(
        `/api/v1/public/posts?page=${pageIndex}&size=6&tag=${encodeURIComponent(rawTag)}&sortBy=publishedAt&direction=desc`
      ),
      fetchBackendData<any>(
        `/api/v1/public/stores?page=0&size=8&tag=${encodeURIComponent(rawTag)}`
      ),
    ]);

    const allTags = Array.isArray(rawTags) ? rawTags : [];
    const articles = unwrapList(rawPosts).map(mapBackendPostToArticle);
    const totalArticles = Number(rawPosts?.totalElements ?? rawPosts?.total ?? articles.length);
    const totalPages = Math.max(1, Number(rawPosts?.totalPages ?? 1));
    const matchedStores = unwrapList(rawStores).map(mapBackendStoreToStore);

    return {
      tagData,
      allTags,
      articles,
      totalArticles,
      totalPages,
      matchedStores,
    };
  }
);

export interface StoresDirectoryServerPayload {
  stores: Store[];
  categories: CategoryItem[];
  totalPages: number;
  totalCount: number;
}

export const fetchStoresDirectoryServerData = cache(
  async (page = 1): Promise<StoresDirectoryServerPayload> => {
    const pageIndex = Math.max(0, page - 1);
    const [rawStores, rawCategories] = await Promise.all([
      fetchBackendData<any>(`/api/v1/public/stores?page=${pageIndex}&size=24`),
      fetchBackendData<any>('/api/v1/public/categories?type=store'),
    ]);

    const stores = unwrapList(rawStores).map(mapBackendStoreToStore);
    const totalCount = Number(rawStores?.totalElements ?? rawStores?.total ?? stores.length);
    const totalPages = Math.max(1, Number(rawStores?.totalPages ?? 1));
    const categories = unwrapList<Record<string, unknown>>(rawCategories).map((c) =>
      mapBackendCategory(c, true)
    );

    return { stores, categories, totalPages, totalCount };
  }
);

export interface CategoriesDirectoryServerPayload {
  categories: CategoryItem[];
  totalPages: number;
  totalCount: number;
}

export const fetchCategoriesDirectoryServerData = cache(
  async (page = 1): Promise<CategoriesDirectoryServerPayload> => {
    const pageIndex = Math.max(0, page - 1);
    const raw = await fetchBackendData<any>(`/api/v1/public/categories?type=post&page=${pageIndex}&size=12`);
    const categories = unwrapList<Record<string, unknown>>(raw).map((c) =>
      mapBackendCategory(c, false)
    );
    const totalCount = Number(raw?.totalElements ?? raw?.total ?? categories.length);
    const totalPages = Math.max(1, Number(raw?.totalPages ?? 1));
    return { categories, totalPages, totalCount };
  }
);

export interface PostsDirectoryServerPayload {
  articles: Article[];
  categories: CategoryItem[];
  allTags: TagItem[];
  totalArticles: number;
  totalPages: number;
}

export const fetchPostsDirectoryServerData = cache(
  async (lockedPostType?: 'review' | 'news', page = 1): Promise<PostsDirectoryServerPayload> => {
    const pageIndex = Math.max(0, page - 1);
    const params = new URLSearchParams({
      page: String(pageIndex),
      size: '9',
      sortBy: 'publishedAt',
      direction: 'desc',
    });
    if (lockedPostType) {
      params.set('postType', lockedPostType);
    }

    const [rawPosts, rawCategories, rawTags] = await Promise.all([
      fetchBackendData<any>(`/api/v1/public/posts?${params.toString()}`),
      fetchBackendData<any>('/api/v1/public/categories?type=post'),
      fetchBackendData<TagItem[]>('/api/v1/public/tags'),
    ]);

    const articles = unwrapList(rawPosts).map(mapBackendPostToArticle);
    const totalArticles = Number(rawPosts?.totalElements ?? rawPosts?.total ?? articles.length);
    const totalPages = Math.max(1, Number(rawPosts?.totalPages ?? 1));
    const categories = unwrapList<Record<string, unknown>>(rawCategories).map((c) =>
      mapBackendCategory(c, false)
    );
    const allTags = Array.isArray(rawTags) ? rawTags : [];

    return { articles, categories, allTags, totalArticles, totalPages };
  }
);

export async function buildPageMetadata(options: {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  follow?: boolean;
}): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const ogImage = (settings.og_image || '').trim() || `${origin}/opengraph-image`;
  const canonicalUrl = `${origin}${options.path.startsWith('/') ? options.path : `/${options.path}`}`;

  return {
    title: options.title,
    description: options.description,
    ...(options.noIndex
      ? { robots: { index: false, follow: options.follow ?? true } }
      : {}),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName,
      title: options.title,
      description: options.description,
      locale: 'en_US',
      alternateLocale: ['en_CA', 'en_GB'],
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630, alt: options.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: options.title,
      description: options.description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export const fetchStaticPageServerData = cache(
  async (slug: string): Promise<StaticPageData | null> => {
    const cleanSlug = normalizeSlug(slug);
    if (!cleanSlug) return null;

    const data = await fetchBackendData<any>(`/api/v1/pages/${encodeURIComponent(cleanSlug)}`);
    if (!data || (!data.id && !data.title)) return null;

    return {
      id: Number(data.id),
      title: String(data.title || ''),
      slug: String(data.slug || cleanSlug),
      content: String(data.content || ''),
      metaTitle: String(data.metaTitle || ''),
      metaDescription: String(data.metaDescription || ''),
      updatedAt: data.updatedAt
        ? new Date(data.updatedAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : '',
      sortOrder: Number(data.sortOrder ?? 1),
      isActive: data.isActive !== false,
    };
  }
);

export async function buildStaticPageMetadata(
  slug: string,
  path: string,
  fallbackTitle?: string
): Promise<Metadata> {
  const cleanSlug = normalizeSlug(slug);
  const [page, settings] = await Promise.all([
    fetchStaticPageServerData(cleanSlug),
    fetchPublicSettings(),
  ]);
  const siteName = resolveSiteName(settings);

  if (!page && !fallbackTitle) {
    return buildPageMetadata({
      title: `Page Not Found | ${siteName}`,
      description: `The requested page could not be found on ${siteName}.`,
      path,
      noIndex: true,
      follow: false,
    });
  }

  const pageTitle = (page?.title || fallbackTitle || cleanSlug.replace(/-/g, ' ')).trim();
  const title = (page?.metaTitle || '').trim() || `${pageTitle} | ${siteName}`;
  const description =
    (page?.metaDescription || '').trim() ||
    `Read ${pageTitle} on ${siteName}.`;

  return buildPageMetadata({
    title,
    description,
    path,
  });
}

