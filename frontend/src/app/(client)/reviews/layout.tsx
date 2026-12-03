import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const year = new Date().getFullYear();
  const title = `Independent Product & Brand Reviews (${year}) | ${siteName}`;
  const description = `Honest, hands-on brand and product reviews tested by ${siteName} editors to help you shop smarter and unlock verified savings.`;
  const url = `${origin}/reviews`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function ReviewsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
