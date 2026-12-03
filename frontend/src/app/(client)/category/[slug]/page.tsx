import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  buildPageMetadata,
  buildPaginatedPath,
  fetchCategoryArchiveServerData,
  parsePageParam,
} from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';
import JsonLd from '@/components/seo/JsonLd';
import CategoryArchiveClientView from './CategoryArchiveClientView';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const page = parsePageParam(resolvedSearch?.page);
  const [{ category }, settings] = await Promise.all([
    fetchCategoryArchiveServerData(slug, page),
    fetchPublicSettings(),
  ]);
  const siteName = resolveSiteName(settings);

  if (!category) {
    return buildPageMetadata({
      title: `Category Not Found | ${siteName}`,
      description: `The requested editorial category could not be found on ${siteName}.`,
      path: ROUTES.PUBLIC.CATEGORY_DETAIL(slug),
      noIndex: true,
      follow: false,
    });
  }

  const pageSuffix = page > 1 ? ` — Page ${page}` : '';
  const baseTitle = category.metaTitle || `${category.name} Reviews, Guides & News`;
  const title = baseTitle.includes(siteName)
    ? `${baseTitle}${pageSuffix}`
    : `${baseTitle}${pageSuffix} | ${siteName}`;
  const description =
    category.metaDescription ||
    category.description ||
    `Explore independent ${category.name} reviews, buying guides, and curated deals on ${siteName}.`;

  return buildPageMetadata({
    title,
    description,
    path: buildPaginatedPath(ROUTES.PUBLIC.CATEGORY_DETAIL(category.slug), page),
  });
}

export default async function NewsCategoryArchivePage({ params, searchParams }: PageProps) {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const page = parsePageParam(resolvedSearch?.page);
  const [{ category, allTags, articles, totalArticles, totalPages }, settings] = await Promise.all([
    fetchCategoryArchiveServerData(slug, page),
    fetchPublicSettings(),
  ]);

  if (!category) {
    notFound();
  }

  const origin = resolveSiteOrigin(settings);
  const categoryUrl = `${origin}${buildPaginatedPath(ROUTES.PUBLIC.CATEGORY_DETAIL(category.slug), page)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}${ROUTES.PUBLIC.HOME}` },
          { '@type': 'ListItem', position: 2, name: 'Categories', item: `${origin}${ROUTES.PUBLIC.CATEGORIES}` },
          { '@type': 'ListItem', position: 3, name: category.name, item: `${origin}${ROUTES.PUBLIC.CATEGORY_DETAIL(category.slug)}` },
        ],
      },
      {
        '@type': 'CollectionPage',
        '@id': `${categoryUrl}#collection`,
        url: categoryUrl,
        name: page > 1 ? `${category.name} — Page ${page}` : category.name,
        description: category.metaDescription || category.description || undefined,
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <CategoryArchiveClientView
        normalizedSlug={category.slug}
        initialCategory={category}
        initialTags={allTags}
        initialArticles={articles}
        initialTotalArticles={totalArticles}
        initialTotalPages={totalPages}
        initialPage={page}
      />
    </>
  );
}
