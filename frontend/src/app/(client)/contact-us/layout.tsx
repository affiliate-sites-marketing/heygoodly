import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicSettings, resolveSiteName, resolveSiteOrigin } from '@/lib/seo/ogServer';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const title = `Contact Us | ${siteName}`;
  const description = `Get in touch with the ${siteName} editorial and partnerships team for merchant submissions, coupon updates, or general inquiries.`;
  const url = `${origin}/contact-us`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function ContactUsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
