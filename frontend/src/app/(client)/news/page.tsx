import { Suspense } from 'react';
import type { Metadata } from 'next';
import PostsDirectoryView from '@/components/posts/PostsDirectoryView';
import {
  buildPageMetadata,
  buildPaginatedPath,
  fetchPostsDirectoryServerData,
  parsePageParam,
} from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [resolved, settings] = await Promise.all([searchParams, fetchPublicSettings()]);
  const page = parsePageParam(resolved?.page);
  const siteName = resolveSiteName(settings);
  const year = new Date().getFullYear();
  const pageSuffix = page > 1 ? ` — Page ${page}` : '';

  return buildPageMetadata({
    title: `Latest Consumer News, Trends & Insights (${year})${pageSuffix} | ${siteName}`,
    description: `Curated industry news, product launches, shopping trends, and consumer reports updated daily by the ${siteName} editorial desk.`,
    path: buildPaginatedPath(ROUTES.PUBLIC.NEWS, page),
  });
}

export default async function NewsDirectoryPage({ searchParams }: PageProps) {
  const resolved = await searchParams;
  const page = parsePageParam(resolved?.page);
  const { articles, categories, allTags, totalArticles, totalPages } =
    await fetchPostsDirectoryServerData('news', page);

  return (
    <Suspense fallback={<div className="bg-[#f8fafc] min-h-screen py-12" />}>
      <PostsDirectoryView
        lockedPostType="news"
        initialArticles={articles}
        initialCategories={categories}
        initialAllTags={allTags}
        initialTotalArticles={totalArticles}
        initialTotalPages={totalPages}
        initialPage={page}
      />
    </Suspense>
  );
}
