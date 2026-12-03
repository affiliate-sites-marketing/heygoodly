import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const siteName = resolveSiteName(settings);

  return buildPageMetadata({
    title: `Search Stores, Promo Codes & Reviews | ${siteName}`,
    description: `Search verified merchant stores, active coupon codes, and independent product reviews on ${siteName}.`,
    path: ROUTES.PUBLIC.SEARCH,
    noIndex: true,
    follow: true,
  });
}

export default function SearchLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
