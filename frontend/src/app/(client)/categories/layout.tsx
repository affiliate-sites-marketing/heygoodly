import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const title = `Shop by Category — Verified Stores, Coupons & Reviews | ${siteName}`;
  const description = `Explore curated shopping categories on ${siteName}. Find top stores, active coupon codes, and expert product reviews organized by topic.`;
  const url = `${origin}/categories`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function CategoriesLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
