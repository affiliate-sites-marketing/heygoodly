import type { Metadata } from 'next';
import StaticPageConfiguredView from '@/components/layout/StaticPageConfiguredView';
import { buildStaticPageMetadata, fetchStaticPageServerData } from '@/lib/seo/publicServer';
import { ROUTES } from '@/constants/routes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticPageMetadata(
    'affiliate-disclosure',
    ROUTES.PUBLIC.AFFILIATE_DISCLOSURE,
    'Affiliate Disclosure'
  );
}

export default async function AffiliateDisclosurePage() {
  const page = await fetchStaticPageServerData('affiliate-disclosure');
  return <StaticPageConfiguredView slug="affiliate-disclosure" initialPage={page} hasInitialPage />;
}
