import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const year = new Date().getFullYear();
  const title = `All Stores & Verified Coupon Codes (${year}) | ${siteName}`;
  const description = `Browse our complete A–Z directory of verified partner stores, active promo codes, and exclusive discounts tested daily on ${siteName}.`;
  const url = `${origin}/stores`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function StoresLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
