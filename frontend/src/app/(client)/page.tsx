import { fetchBackendData } from '@/lib/seo/ogServer';
import { mapBackendPostToArticle } from '@/services/postService';
import { mapBackendCategory } from '@/services/categoryService';
import HomePageClientView from './HomePageClientView';

export const dynamic = 'force-dynamic';

function unwrapList<T>(raw: any): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.content)) return raw.content;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

export default async function EditorialArticlesOnlyHomePage() {
  const [featuredPage, latestPage, categoriesPage] = await Promise.all([
    fetchBackendData<any>(
      '/api/v1/public/posts?page=0&size=5&featured=true&sortBy=publishedAt&direction=desc'
    ),
    fetchBackendData<any>(
      '/api/v1/public/posts?page=0&size=6&sortBy=publishedAt&direction=desc'
    ),
    fetchBackendData<any>('/api/v1/public/categories?type=post&page=0&size=24'),
  ]);

  const featuredItems = unwrapList<any>(featuredPage).map(mapBackendPostToArticle);
  const latestItems = unwrapList<any>(latestPage).map(mapBackendPostToArticle);
  const categories = unwrapList<Record<string, unknown>>(categoriesPage).map((c) =>
    mapBackendCategory(c, false)
  );

  const leadArticle = featuredItems[0] || latestItems[0] || null;
  const editorPicks =
    featuredItems.length > 1
      ? featuredItems.slice(1, 5)
      : latestItems.filter((a) => !leadArticle || a.id !== leadArticle.id).slice(0, 4);
  const spotlightArticles = latestItems.slice(0, 3);
  const streamArticles = latestItems.slice(0, 6);

  return (
    <HomePageClientView
      initialLeadArticle={leadArticle}
      initialEditorPicks={editorPicks}
      initialSpotlightArticles={spotlightArticles}
      initialStreamArticles={streamArticles}
      initialCategories={categories}
    />
  );
}
