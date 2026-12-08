import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';

export interface MediaItem {
  id: string | number;
  name: string;
  objectKey?: string;
  bucket?: string;
  url: string;
  category: 'stores' | 'articles' | 'banners' | 'icons' | string;
  sizeBytes?: number;
  size: string;
  mimeType?: string;
  dimensions: string;
  format: string;
  createdAt: string;
  isDeleted?: boolean;
  deletedAt?: string;
  tags: string[];
}

export interface MediaQueryOptions {
  search?: string;
  category?: string;
  tag?: string;
  format?: string;
  sortBy?: 'newest' | 'oldest' | 'size-desc' | 'name-asc';
  deleted?: boolean;
  page?: number;
  size?: number;
}

export interface MediaUsageItem {
  module: string;
  resourceId: string;
  title: string;
  field: string;
}

export interface MediaUsageResponse {
  mediaId: number | string;
  mediaName: string;
  url: string;
  totalUsages: number;
  usages: MediaUsageItem[];
}

export interface MediaPageResult {
  content: MediaItem[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  isFirst: boolean;
  isLast: boolean;
}

export interface PixabayImageItem {
  id: number;
  pageUrl: string;
  type: string;
  tags: string[];
  previewUrl: string;
  webformatUrl: string;
  largeImageUrl: string;
  imageWidth: number;
  imageHeight: number;
  imageSize: number;
  views: number;
  downloads: number;
  likes: number;
  user: string;
  userImageUrl: string;
}

export interface PixabaySearchResult {
  total: number;
  totalHits: number;
  page: number;
  perPage: number;
  totalPages: number;
  hits: PixabayImageItem[];
}

export interface ImportPixabayImagePayload {
  imageUrl: string;
  pixabayId?: number;
  fileName?: string;
  category?: string;
  tags?: string[];
  dimensions?: string;
  forceUpload?: boolean;
}

export type StockProvider = 'pixabay' | 'unsplash' | 'openverse';

export interface StockImageItem {
  provider: StockProvider | string;
  id: string;
  title: string;
  pageUrl: string;
  tags: string[];
  previewUrl: string;
  regularUrl: string;
  fullUrl: string;
  downloadTrackUrl?: string;
  width: number;
  height: number;
  author: string;
  authorUrl?: string;
  license: string;
}

export interface StockSearchResult {
  provider: StockProvider | string;
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
  hits: StockImageItem[];
}

export interface ImportStockImagePayload {
  provider: StockProvider | string;
  externalId?: string;
  imageUrl: string;
  downloadTrackUrl?: string;
  fileName?: string;
  category?: string;
  tags?: string[];
  dimensions?: string;
  forceUpload?: boolean;
}

class MediaService {
  private cachedTagCounts: Record<string, number> | null = null;
  private tagCountsPromise: Promise<Record<string, number>> | null = null;

  async getMedia(options: MediaQueryOptions = {}): Promise<MediaPageResult> {
    const res = await apiClient.get(API_ENDPOINTS.ADMIN.MEDIA, { params: options });
    return res.data?.data;
  }

  async uploadMedia(
    file: File,
    category: string = 'articles',
    tags: string[] = [],
    dimensions?: string,
    forceUpload: boolean = false
  ): Promise<MediaItem> {
    this.clearTagCountsCache();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    if (tags && tags.length > 0) {
      tags.forEach((t) => formData.append('tags', t));
    }
    if (dimensions) {
      formData.append('dimensions', dimensions);
    }
    if (forceUpload) {
      formData.append('forceUpload', 'true');
    }

    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.MEDIA_UPLOAD, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data?.data;
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { code?: string; data?: MediaItem } } };
      if (
        !forceUpload &&
        axiosErr?.response?.status === 409 &&
        axiosErr?.response?.data?.code === 'MEDIA_DUPLICATE' &&
        axiosErr?.response?.data?.data
      ) {
        const existing = axiosErr.response.data.data;
        const shouldUploadNew =
          typeof window !== 'undefined' &&
          window.confirm(
            `Ảnh này đã tồn tại trong thư viện ("${existing.name || existing.url}").\n\n` +
              `• Bấm [Cancel] để dùng lại ảnh có sẵn (khuyên dùng).\n` +
              `• Bấm [OK] để vẫn tải lên bản mới.`
          );
        if (shouldUploadNew) {
          return this.uploadMedia(file, category, tags, dimensions, true);
        }
        return existing;
      }
      throw err;
    }
  }

  async updateTags(id: string | number, tags: string[]): Promise<MediaItem> {
    this.clearTagCountsCache();
    const res = await apiClient.put(API_ENDPOINTS.ADMIN.MEDIA_TAGS(id), { tags });
    return res.data?.data;
  }

  async getMediaUsage(id: string | number): Promise<MediaUsageResponse> {
    try {
      const res = await apiClient.get(API_ENDPOINTS.ADMIN.MEDIA_USAGE(id));
      const data = res.data?.data;
      if (data) {
        return {
          mediaId: data.mediaId ?? id,
          mediaName: data.mediaName ?? '',
          url: data.url ?? '',
          totalUsages: Number(data.totalUsages ?? (Array.isArray(data.usages) ? data.usages.length : 0)),
          usages: Array.isArray(data.usages) ? data.usages : [],
        };
      }
    } catch (err) {
      console.warn('Failed to fetch media usage:', err);
    }
    return { mediaId: id, mediaName: '', url: '', totalUsages: 0, usages: [] };
  }

  async replaceMedia(
    id: string | number,
    file: File,
    dimensions?: string
  ): Promise<MediaItem> {
    this.clearTagCountsCache();
    const formData = new FormData();
    formData.append('file', file);
    if (dimensions) {
      formData.append('dimensions', dimensions);
    }
    const res = await apiClient.post(API_ENDPOINTS.ADMIN.MEDIA_REPLACE(id), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data;
  }

  async deleteMedia(id: string | number): Promise<void> {
    this.clearTagCountsCache();
    await apiClient.delete(API_ENDPOINTS.ADMIN.MEDIA_DETAIL(id));
  }

  async purgeMedia(id: string | number): Promise<void> {
    this.clearTagCountsCache();
    await apiClient.delete(API_ENDPOINTS.ADMIN.MEDIA_PURGE(id));
  }

  async getAllTags(): Promise<string[]> {
    const res = await apiClient.get(API_ENDPOINTS.ADMIN.MEDIA_ALL_TAGS);
    return res.data?.data || [];
  }

  async getTagCounts(forceRefresh = false): Promise<Record<string, number>> {
    if (!forceRefresh && this.cachedTagCounts) {
      return this.cachedTagCounts;
    }
    if (this.tagCountsPromise) {
      return this.tagCountsPromise;
    }
    this.tagCountsPromise = apiClient
      .get(API_ENDPOINTS.ADMIN.MEDIA_TAG_COUNTS)
      .then((res) => {
        const counts = res.data?.data || {};
        this.cachedTagCounts = counts;
        return counts;
      })
      .catch(() => ({}))
      .finally(() => {
        this.tagCountsPromise = null;
      });
    return this.tagCountsPromise;
  }

  clearTagCountsCache(): void {
    this.cachedTagCounts = null;
  }

  async searchPixabay(options: {
    q?: string;
    page?: number;
    perPage?: number;
    orientation?: 'all' | 'horizontal' | 'vertical';
    imageType?: 'all' | 'photo' | 'illustration' | 'vector';
  } = {}): Promise<PixabaySearchResult> {
    const res = await apiClient.get(API_ENDPOINTS.ADMIN.MEDIA_PIXABAY_SEARCH, {
      params: {
        q: options.q ?? '',
        page: options.page ?? 1,
        perPage: options.perPage ?? 18,
        orientation: options.orientation ?? 'all',
        imageType: options.imageType ?? 'photo',
      },
    });
    return res.data?.data;
  }

  async importPixabayImage(payload: ImportPixabayImagePayload): Promise<MediaItem> {
    this.clearTagCountsCache();
    const res = await apiClient.post(API_ENDPOINTS.ADMIN.MEDIA_PIXABAY_IMPORT, payload);
    return res.data?.data;
  }

  async searchStockMedia(options: {
    provider?: StockProvider;
    q?: string;
    page?: number;
    perPage?: number;
    orientation?: 'all' | 'horizontal' | 'vertical';
    imageType?: 'all' | 'photo' | 'illustration' | 'vector';
  } = {}): Promise<StockSearchResult> {
    const res = await apiClient.get(API_ENDPOINTS.ADMIN.MEDIA_STOCK_SEARCH, {
      params: {
        provider: options.provider ?? 'pixabay',
        q: options.q ?? '',
        page: options.page ?? 1,
        perPage: options.perPage ?? 18,
        orientation: options.orientation ?? 'all',
        imageType: options.imageType ?? 'photo',
      },
    });
    return res.data?.data;
  }

  async importStockImage(payload: ImportStockImagePayload): Promise<MediaItem> {
    this.clearTagCountsCache();
    const res = await apiClient.post(API_ENDPOINTS.ADMIN.MEDIA_STOCK_IMPORT, payload);
    return res.data?.data;
  }
}

export const mediaService = new MediaService();

