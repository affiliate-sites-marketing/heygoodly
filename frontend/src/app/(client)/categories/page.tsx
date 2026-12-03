import type { Metadata } from 'next';
import {
  buildPageMetadata,
  buildPaginatedPath,
  fetchCategoriesDirectoryServerData,
  parsePageParam,
} from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';
import CategoriesDirectoryClientView from './CategoriesDirectoryClientView';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ page?: string | string[] }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [resolved, settings] = await Promise.all([searchParams, fetchPublicSettings()]);
  const page = parsePageParam(resolved?.page);
  const siteName = resolveSiteName(settings);
  const pageSuffix = page > 1 ? ` — Page ${page}` : '';

  return buildPageMetadata({
    title: `Article Categories & Editorial Topics${pageSuffix} | ${siteName}`,
    description: `Explore independent product reviews, buying guides, and consumer insights organized by editorial category on ${siteName}.`,
    path: buildPaginatedPath(ROUTES.PUBLIC.CATEGORIES, page),
  });
}

export default async function CategoriesDirectoryPage({ searchParams }: PageProps) {
  const resolved = await searchParams;
  const page = parsePageParam(resolved?.page);
  const { categories, totalPages, totalCount } =
    await fetchCategoriesDirectoryServerData(page);

  return (
    <CategoriesDirectoryClientView
      initialCategories={categories}
      initialTotalPages={totalPages}
      initialTotalCount={totalCount}
      initialPage={page}
    />
  );
}
