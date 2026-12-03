import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const year = new Date().getFullYear();
  const title = `Editorial Reviews, Buying Guides & Shopping News (${year}) | ${siteName}`;
  const description = `Read independent product reviews, hands-on brand evaluations, and money-saving shopping guides published by the ${siteName} editorial team.`;
  const url = `${origin}/posts`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function PostsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
