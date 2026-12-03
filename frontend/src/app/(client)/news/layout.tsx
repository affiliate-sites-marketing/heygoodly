import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const year = new Date().getFullYear();
  const title = `Shopping News, Sale Alerts & Buying Guides (${year}) | ${siteName}`;
  const description = `Stay ahead of seasonal sales, product launches, and smart shopping tips from ${siteName}.`;
  const url = `${origin}/news`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function NewsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
