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
    title: `Editorial Reviews, Buying Guides & News (${year})${pageSuffix} | ${siteName}`,
    description: `Read unbiased product reviews, hands-on buying guides, and consumer news published by the ${siteName} editorial team.`,
    path: buildPaginatedPath(ROUTES.PUBLIC.POSTS, page),
  });
}

export default async function PostsDirectoryPage({ searchParams }: PageProps) {
  const resolved = await searchParams;
  const page = parsePageParam(resolved?.page);
  const { articles, categories, allTags, totalArticles, totalPages } =
    await fetchPostsDirectoryServerData(undefined, page);

  return (
    <Suspense fallback={<div className="bg-[#f8fafc] min-h-screen py-12" />}>
      <PostsDirectoryView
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
