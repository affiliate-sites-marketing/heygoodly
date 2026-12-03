import type { Metadata } from 'next';
import StaticPageConfiguredView from '@/components/layout/StaticPageConfiguredView';
import { buildStaticPageMetadata, fetchStaticPageServerData } from '@/lib/seo/publicServer';
import { ROUTES } from '@/constants/routes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticPageMetadata('about-us', ROUTES.PUBLIC.ABOUT_US, 'About Us');
}

export default async function AboutUsPage() {
  const page = await fetchStaticPageServerData('about-us');
  return <StaticPageConfiguredView slug="about-us" initialPage={page} hasInitialPage />;
}
