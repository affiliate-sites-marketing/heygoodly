import type { Metadata } from 'next';
import StaticPageConfiguredView from '@/components/layout/StaticPageConfiguredView';
import { buildStaticPageMetadata, fetchStaticPageServerData } from '@/lib/seo/publicServer';
import { ROUTES } from '@/constants/routes';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildStaticPageMetadata(
    'privacy-policy',
    ROUTES.PUBLIC.PRIVACY_POLICY,
    'Privacy Policy'
  );
}

export default async function PrivacyPolicyPage() {
  const page = await fetchStaticPageServerData('privacy-policy');
  return <StaticPageConfiguredView slug="privacy-policy" initialPage={page} hasInitialPage />;
}
