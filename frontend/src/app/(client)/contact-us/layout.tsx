import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { buildPageMetadata } from '@/lib/seo/publicServer';
import { fetchPublicSettings, resolveSiteName } from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await fetchPublicSettings();
  const siteName = resolveSiteName(settings);

  return buildPageMetadata({
    title: `Contact Us | ${siteName}`,
    description: `Get in touch with the ${siteName} editorial and partnerships team for inquiries, merchant submissions, or coupon feedback.`,
    path: ROUTES.PUBLIC.CONTACT_US,
  });
}

export default function ContactUsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
