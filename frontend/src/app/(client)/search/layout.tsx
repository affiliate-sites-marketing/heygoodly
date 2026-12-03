import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const siteName = resolveSiteName(settings);
  return {
    title: `Search Deals, Stores & Reviews | ${siteName}`,
    description: `Search verified coupon codes, partner stores, and editorial reviews on ${siteName}.`,
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default function SearchLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
