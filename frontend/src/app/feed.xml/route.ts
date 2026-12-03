import { NextResponse } from 'next/server';
import {
  fetchBackendData,
  fetchPublicSettings,
  resolveSiteName,
  resolveSiteOrigin,
  stripHtmlToText,
} from '@/lib/seo/ogServer';
import { ROUTES } from '@/constants/routes';

export const revalidate = 300;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822(raw?: string | null): string {
  const parsed = raw ? new Date(raw) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date().toUTCString() : parsed.toUTCString();
}

export async function GET() {
  const [settings, postsRaw] = await Promise.all([
    fetchPublicSettings(),
    fetchBackendData<any>('/api/v1/public/posts?page=0&size=30&sortBy=publishedAt&direction=desc'),
  ]);

  const origin = resolveSiteOrigin(settings);
  const siteName = resolveSiteName(settings);
  const siteDescription =
    (settings.meta_description || '').trim() ||
    `Independent product reviews, buying guides, and verified deals on ${siteName}.`;

  const items: any[] = Array.isArray(postsRaw)
    ? postsRaw
    : Array.isArray(postsRaw?.content)
      ? postsRaw.content
      : Array.isArray(postsRaw?.items)
        ? postsRaw.items
        : [];

  const feedUrl = `${origin}/feed.xml`;
  const lastBuildDate = items[0]?.updatedAt || items[0]?.publishedAt || new Date().toISOString();

  const itemNodes = items
    .filter((post) => Boolean(post?.slug && post?.title))
    .map((post) => {
      const link = `${origin}${ROUTES.PUBLIC.POST_DETAIL(String(post.slug))}`;
      const description =
        stripHtmlToText(post.metaDescription || post.excerpt || post.content, 300) ||
        String(post.title);
      const category = post.categoryName || post.category;
      return [
        '    <item>',
        `      <title>${escapeXml(String(post.title))}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${toRfc822(post.publishedAt || post.updatedAt)}</pubDate>`,
        ...(category ? [`      <category>${escapeXml(String(category))}</category>`] : []),
        `      <description>${escapeXml(description)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(siteName)}</title>
    <link>${escapeXml(origin)}</link>
    <description>${escapeXml(siteDescription)}</description>
    <language>en-us</language>
    <lastBuildDate>${toRfc822(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemNodes}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}
