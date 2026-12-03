import type { Metadata } from 'next';
import StaticPageConfiguredView from '@/components/layout/StaticPageConfiguredView';
import { buildStaticPageMetadata, fetchStaticPageServerData } from '@/lib/seo/publicServer';
import { ROUTES } from '@/constants/routes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticPageMetadata(
    'editorial-guidelines',
    ROUTES.PUBLIC.EDITORIAL_GUIDELINES,
    'Editorial Guidelines'
  );
}

export default async function EditorialGuidelinesPage() {
  const page = await fetchStaticPageServerData('editorial-guidelines');
  return <StaticPageConfiguredView slug="editorial-guidelines" initialPage={page} hasInitialPage />;
}
