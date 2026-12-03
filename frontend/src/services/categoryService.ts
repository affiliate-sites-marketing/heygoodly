import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { TtlCache } from '@/lib/utils/ttlCache';

export interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  type: string;
  count: number;
  postCount: number;
  storeCount: number;
  image?: string;
  icon: string;
  subtitle: string;
  description: string;
  descriptionHtml?: string;
  metaTitle?: string;
  metaDescription?: string;
}

function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapBackendCategory(c: Record<string, unknown>, preferStoreCount = false): CategoryItem {
  const postCount = Number(c.postCount ?? c.count ?? 0);
  const storeCount = Number(c.storeCount ?? 0);
  const name = String(c.name || '');
  const metaTitle = typeof c.metaTitle === 'string' && c.metaTitle.trim() ? c.metaTitle.trim() : undefined;
  const rawDescription = typeof c.description === 'string' ? c.description.trim() : '';
  const cleanDescription = stripHtml(rawDescription);

  return {
    id: Number(c.id),
    name,
    slug: String(c.slug || ''),
    type: String(c.type || 'post'),
    count: preferStoreCount ? storeCount : postCount,
    postCount,
    storeCount,
    image: typeof c.image === 'string' && c.image.trim() ? c.image.trim() : undefined,
    icon: String(c.icon || ''),
    subtitle: metaTitle || '',
    description: cleanDescription,
    descriptionHtml: rawDescription || undefined,
    metaTitle,
    metaDescription: c.metaDescription ? String(c.metaDescription) : undefined,
  };
}

class CategoryService {
  private readonly publicCache = new TtlCache();
  private static readonly CACHE_TTL_MS = 45_000;

  /**
   * Fetch categories directly from PostgreSQL via backend API (with 45s client cache).
   */
  async getCategories(type: 'post' | 'store' | 'all' = 'post'): Promise<CategoryItem[]> {
    const cacheKey = `cats:${type}`;
    const cached = this.publicCache.get<CategoryItem[]>(cacheKey);
    if (cached) return cached;

    try {
      const res = await apiClient.get(API_ENDPOINTS.PUBLIC.CATEGORIES, {
        params: { type },
        timeout: 6000,
      });

      const pageData = res.data?.data;
      const list = pageData?.content || pageData?.items || (Array.isArray(pageData) ? pageData : null);

      if (list && Array.isArray(list)) {
        const mapped = (list as Array<Record<string, unknown>>).map((c) =>
          mapBackendCategory(c, type === 'store')
        );
        this.publicCache.set(cacheKey, mapped, CategoryService.CACHE_TTL_MS);
        return mapped;
      }
    } catch (err) {
      console.warn('Failed to fetch public categories from backend:', err);
    }
    return [];
  }

  /**
   * Fetch homepage highlighted categories (`showOnHome = true`).
   */
  async getHomeCategories(): Promise<CategoryItem[]> {
    const cacheKey = 'cats:home';
    const cached = this.publicCache.get<CategoryItem[]>(cacheKey);
    if (cached) return cached;

    try {
      const res = await apiClient.get(API_ENDPOINTS.PUBLIC.CATEGORY_HOME, { timeout: 6000 });
      const list = res.data?.data;
      if (Array.isArray(list) && list.length > 0) {
        const mapped = (list as Array<Record<string, unknown>>).map((c) => mapBackendCategory(c, false));
        this.publicCache.set(cacheKey, mapped, CategoryService.CACHE_TTL_MS);
        return mapped;
      }
    } catch {
      // Fallback to active post categories
    }
    return this.getCategories('post');
  }

  /**
   * Fetch paginated categories from backend API.
   */
  async getPaginatedCategories(params?: {
    page?: number;
    size?: number;
    search?: string;
    type?: 'post' | 'store' | 'all';
  }): Promise<{ content: CategoryItem[]; totalElements: number; totalPages: number; pageNumber: number }> {
    const page = params?.page ?? 0;
    const size = params?.size ?? 12;
    const type = params?.type ?? 'post';

    try {
      const res = await apiClient.get(API_ENDPOINTS.PUBLIC.CATEGORIES, {
        params: {
          page,
          size,
          search: params?.search || undefined,
          type,
        },
      });

      const pageData = res.data?.data;
      if (pageData && Array.isArray(pageData.content)) {
        return {
          content: pageData.content.map((c: Record<string, unknown>) =>
            mapBackendCategory(c, type === 'store')
          ),
          totalElements: Number(pageData.totalElements ?? pageData.content.length),
          totalPages: Math.max(1, Number(pageData.totalPages ?? 1)),
          pageNumber: Number(pageData.pageNumber ?? page),
        };
      }
    } catch (err) {
      console.warn('Backend public categories API error:', err);
    }

    return {
      content: [],
      totalElements: 0,
      totalPages: 1,
      pageNumber: page,
    };
  }

  /**
   * Fetch category detail by slug
   */
  async getCategoryBySlug(slug: string): Promise<CategoryItem | null> {
    if (!slug || !slug.trim()) return null;
    const normalized = slug.toLowerCase().trim();
    try {
      const res = await apiClient.get(API_ENDPOINTS.PUBLIC.CATEGORY_DETAIL(normalized), {
        timeout: 6000,
      });
      if (res.data?.data) {
        return mapBackendCategory(res.data.data as Record<string, unknown>, false);
      }
    } catch {
      // 404 or offline -> return null cleanly
    }
    return null;
  }
}

export const categoryService = new CategoryService();
export default categoryService;
