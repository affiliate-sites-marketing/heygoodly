import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import {
  fetchPublicSettings,
  resolveSiteName,
  resolveSiteOrigin,
} from '@/lib/seo/ogServer';
import {
  fetchCategoryHubServerData,
  normalizeCategorySlug,
} from '@/lib/seo/categoryServer';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cleanSlug = normalizeCategorySlug(slug);

  const [hub, settings] = await Promise.all([
    fetchCategoryHubServerData(cleanSlug),
    fetchPublicSettings(),
  ]);

  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const year = new Date().getFullYear();

  if (!hub.category) {
    return {
      title: `Category Not Found | ${siteName}`,
      description: `The category you are looking for could not be found on ${siteName}.`,
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const cat = hub.category;
  const title =
    cat.metaTitle?.trim() ||
    `${cat.name} Coupons, Verified Stores & Reviews (${year}) | ${siteName}`;
  const description =
    cat.metaDescription?.trim() ||
    cat.description?.trim() ||
    `Explore ${hub.stores.length > 0 ? `${hub.stores.length} verified stores, ` : ''}active promo codes, editorial reviews, and buying guides for ${cat.name} on ${siteName}.`;
  const pageUrl = `${origin}/category/${encodeURIComponent(cat.slug || cleanSlug)}`;

  return {
    title,
    description,
    alternates: {
      canonical: pageUrl,
    },
    openGraph: {
      type: 'website',
      url: pageUrl,
      siteName,
      title,
      description,
      locale: 'en_US',
      ...(cat.image
        ? {
            images: [
              {
                url: cat.image,
                width: 1200,
                height: 630,
                alt: `${cat.name} — ${siteName}`,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(cat.image ? { images: [cat.image] } : {}),
    },
  };
}

export default function CategoryDetailLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
