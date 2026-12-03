import type { Metadata } from 'next';
import {
  buildPageMetadata,
  buildPaginatedPath,
  fetchStoresDirectoryServerData,
  parsePageParam,
} from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';
import JsonLd from '@/components/seo/JsonLd';
import StoresDirectoryClientView from './StoresDirectoryClientView';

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
    title: `All Partner Stores & Verified Coupon Codes (${year})${pageSuffix} | ${siteName}`,
    description: `Browse our complete directory of verified merchant stores, active promo codes, and hand-tested discounts updated daily on ${siteName}.`,
    path: buildPaginatedPath(ROUTES.PUBLIC.STORES, page),
  });
}

export default async function StoresDirectoryPage({ searchParams }: PageProps) {
  const resolved = await searchParams;
  const page = parsePageParam(resolved?.page);
  const [{ stores, categories, totalPages, totalCount }, settings] = await Promise.all([
    fetchStoresDirectoryServerData(page),
    fetchPublicSettings(),
  ]);

  const origin = resolveSiteOrigin(settings);
  const storesUrl = `${origin}${buildPaginatedPath(ROUTES.PUBLIC.STORES, page)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}${ROUTES.PUBLIC.HOME}` },
          { '@type': 'ListItem', position: 2, name: 'Stores', item: `${origin}${ROUTES.PUBLIC.STORES}` },
        ],
      },
      {
        '@type': 'CollectionPage',
        '@id': `${storesUrl}#collection`,
        url: storesUrl,
        name: page > 1 ? `All Partner Stores — Page ${page}` : 'All Partner Stores',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: totalCount,
          itemListElement: stores.slice(0, 20).map((store, idx) => ({
            '@type': 'ListItem',
            position: (page - 1) * 24 + idx + 1,
            name: store.name,
            url: `${origin}${ROUTES.PUBLIC.STORE_DETAIL(store.slug)}`,
          })),
        },
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <StoresDirectoryClientView
        initialStores={stores}
        initialCategories={categories}
        initialTotalPages={totalPages}
        initialTotalCount={totalCount}
        initialPage={page}
      />
    </>
  );
}
