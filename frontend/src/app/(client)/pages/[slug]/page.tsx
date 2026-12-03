import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import StaticPageConfiguredView from '@/components/layout/StaticPageConfiguredView';
import { buildStaticPageMetadata, fetchStaticPageServerData } from '@/lib/seo/publicServer';
import { resolvePublicPageHref } from '@/services/pageService';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildStaticPageMetadata(slug, resolvePublicPageHref(slug));
}

export default async function DynamicStaticPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await fetchStaticPageServerData(slug);
  if (!page) {
    notFound();
  }
  return <StaticPageConfiguredView slug={slug} initialPage={page} hasInitialPage />;
}
