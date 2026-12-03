import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  buildPageMetadata,
  buildPaginatedPath,
  fetchTagArchiveServerData,
  parsePageParam,
} from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';
import JsonLd from '@/components/seo/JsonLd';
import TagArchiveClientView from './TagArchiveClientView';

export const dynamic = 'force-dynamic';

interface TagPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}

export async function generateMetadata({ params, searchParams }: TagPageProps): Promise<Metadata> {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const page = parsePageParam(resolvedSearch?.page);
  const [{ tagData, totalArticles, matchedStores }, settings] = await Promise.all([
    fetchTagArchiveServerData(slug, page),
    fetchPublicSettings(),
  ]);
  const siteName = resolveSiteName(settings);
  const displayName = tagData?.name || decodeURIComponent(slug).replace(/-/g, ' ').trim();
  const isEmpty = !tagData && totalArticles === 0 && matchedStores.length === 0;

  if (isEmpty) {
    return buildPageMetadata({
      title: `Topic Not Found | ${siteName}`,
      description: `The requested topic archive could not be found on ${siteName}.`,
      path: ROUTES.PUBLIC.TAG_DETAIL(slug),
      noIndex: true,
      follow: false,
    });
  }

  const pageSuffix = page > 1 ? ` — Page ${page}` : '';
  const title = `#${displayName} Articles, Reviews & Deals${pageSuffix} | ${siteName}`;
  const description =
    tagData?.description?.trim() ||
    `Browse curated articles, independent reviews, and verified merchant deals tagged #${displayName} on ${siteName}.`;

  return buildPageMetadata({
    title,
    description,
    path: buildPaginatedPath(ROUTES.PUBLIC.TAG_DETAIL(tagData?.slug || slug), page),
  });
}

export default async function TagArchivePage({ params, searchParams }: TagPageProps) {
  const [{ slug }, resolvedSearch] = await Promise.all([params, searchParams]);
  const page = parsePageParam(resolvedSearch?.page);
  const [{ tagData, allTags, articles, totalArticles, totalPages, matchedStores }, settings] =
    await Promise.all([
      fetchTagArchiveServerData(slug, page),
      fetchPublicSettings(),
    ]);

  if (!tagData && totalArticles === 0 && matchedStores.length === 0) {
    notFound();
  }

  const origin = resolveSiteOrigin(settings);
  const tagName = tagData?.name || decodeURIComponent(slug).replace(/-/g, ' ').trim();
  const baseTagPath = ROUTES.PUBLIC.TAG_DETAIL(tagData?.slug || slug);
  const tagUrl = `${origin}${buildPaginatedPath(baseTagPath, page)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}${ROUTES.PUBLIC.HOME}` },
          { '@type': 'ListItem', position: 2, name: 'Topics', item: `${origin}${ROUTES.PUBLIC.POSTS}` },
          { '@type': 'ListItem', position: 3, name: `#${tagName}`, item: `${origin}${baseTagPath}` },
        ],
      },
      {
        '@type': 'CollectionPage',
        '@id': `${tagUrl}#collection`,
        url: tagUrl,
        name: page > 1 ? `#${tagName} — Page ${page}` : `#${tagName}`,
        description: tagData?.description || undefined,
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <TagArchiveClientView
        slug={slug}
        initialTagData={tagData}
        initialAllTags={allTags}
        initialArticles={articles}
        initialTotalArticles={totalArticles}
        initialTotalPages={totalPages}
        initialMatchedStores={matchedStores}
        initialPage={page}
      />
    </>
  );
}
