import type { Metadata } from 'next';
import StaticPageConfiguredView from '@/components/layout/StaticPageConfiguredView';
import { buildStaticPageMetadata, fetchStaticPageServerData } from '@/lib/seo/publicServer';
import { ROUTES } from '@/constants/routes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticPageMetadata('terms', ROUTES.PUBLIC.TERMS, 'Terms of Service');
}

export default async function TermsPage() {
  const page = await fetchStaticPageServerData('terms');
  return <StaticPageConfiguredView slug="terms" initialPage={page} hasInitialPage />;
}
