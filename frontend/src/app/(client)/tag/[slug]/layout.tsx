import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import {
  fetchBackendData,
  fetchPublicSettings,
  resolveSiteName,
  resolveSiteOrigin,
} from '@/lib/seo/ogServer';

interface PublicTagDto {
  slug?: string;
  name?: string;
  description?: string;
  totalUsageCount?: number;
  postsCount?: number;
  storesCount?: number;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase();

  const [tagsRaw, settings] = await Promise.all([
    fetchBackendData<any>('/api/v1/public/tags'),
    fetchPublicSettings(),
  ]);

  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const tagList: PublicTagDto[] = Array.isArray(tagsRaw)
    ? tagsRaw
    : Array.isArray(tagsRaw?.content)
      ? tagsRaw.content
      : Array.isArray(tagsRaw?.items)
        ? tagsRaw.items
        : [];

  const matched = tagList.find(
    (t) =>
      String(t?.slug || '').toLowerCase() === cleanSlug ||
      String(t?.name || '').toLowerCase().replace(/\s+/g, '-') === cleanSlug
  );

  const usage = matched
    ? Number(matched.totalUsageCount ?? 0) +
      Number(matched.postsCount ?? 0) +
      Number(matched.storesCount ?? 0)
    : 0;

  const displayName = (matched?.name || cleanSlug.replace(/-/g, ' ')).trim();
  const title = `#${displayName} Deals, Stores & Reviews | ${siteName}`;
  const description =
    matched?.description?.trim() ||
    `Browse verified stores, promo codes, and editorial reviews tagged #${displayName} on ${siteName}.`;
  const url = `${origin}/tag/${encodeURIComponent(cleanSlug)}`;

  // Prevent Thin Content Index Bloat: only index tags with >= 3 linked items
  const isIndexable = usage >= 3;

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: {
      index: isIndexable,
      follow: true,
    },
    openGraph: { type: 'website', url, siteName, title, description },
  };
}

export default function TagDetailLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
