import { NextRequest, NextResponse } from 'next/server';
import { SITE_SLUG, SITE_URL } from '@/constants/site';
import { ROUTES } from '@/constants/routes';
import { verifyAdminRpcAuth } from '@/lib/server/verifyAdminRpcAuth';

const BACKEND_BASE = (
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://127.0.0.1:8080'
).replace(/\/api\/v1\/?$/, '');

function getIndexNowKey(): string {
  return SITE_SLUG === 'heyworthly'
    ? 'heyworthly2026indexnow8899ccdd'
    : 'heygoodly2026indexnow8899aabb';
}

async function fetchBackendJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BACKEND_BASE}${path}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.data ?? null) as T | null;
  } catch {
    return null;
  }
}

function unwrapItems<T>(raw: any): T[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.content)) return raw.content;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

export async function POST(request: NextRequest) {
  if (!(await verifyAdminRpcAuth(request))) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  }
  try {
    let customPaths: string[] = [];
    try {
      const body = await request.json();
      if (Array.isArray(body?.paths)) {
        customPaths = body.paths
          .map((p: unknown) => (typeof p === 'string' ? p.trim() : ''))
          .filter(Boolean);
      }
    } catch {
      // No JSON body provided -> full batch submission
    }

    const settingsRaw = await fetchBackendJson<any>('/api/v1/settings/public');
    const settings = settingsRaw?.settings || settingsRaw || {};
    const origin = ((settings.canonical_url || '').trim() || SITE_URL).replace(/\/+$/, '');
    const parsedOrigin = new URL(origin);
    const host = parsedOrigin.hostname;

    if (host === 'localhost' || host === '127.0.0.1') {
      return NextResponse.json(
        {
          ok: false,
          message:
            'IndexNow requires a public production domain (set Canonical URL in SEO settings or run on production).',
        },
        { status: 400 }
      );
    }

    const toUrl = (path: string) =>
      /^https?:\/\//i.test(path)
        ? path
        : `${origin}${path.startsWith('/') ? path : `/${path}`}`;

    const urls = new Set<string>();
    if (customPaths.length > 0) {
      for (const p of customPaths) {
        urls.add(toUrl(p));
      }
    } else {
      const [storesRaw, postsRaw, categoriesRaw] = await Promise.all([
        fetchBackendJson<any>('/api/v1/public/stores?page=0&size=500'),
        fetchBackendJson<any>('/api/v1/public/posts?page=0&size=500'),
        fetchBackendJson<any>('/api/v1/public/categories?type=post&page=0&size=500'),
      ]);

      urls.add(toUrl(ROUTES.PUBLIC.HOME));
      urls.add(toUrl(ROUTES.PUBLIC.STORES));
      urls.add(toUrl(ROUTES.PUBLIC.POSTS));
      urls.add(toUrl(ROUTES.PUBLIC.CATEGORIES));

      for (const s of unwrapItems<{ slug?: string }>(storesRaw)) {
        if (s?.slug) urls.add(toUrl(ROUTES.PUBLIC.STORE_DETAIL(s.slug)));
      }
      for (const p of unwrapItems<{ slug?: string }>(postsRaw)) {
        if (p?.slug) urls.add(toUrl(ROUTES.PUBLIC.POST_DETAIL(p.slug)));
      }
      for (const c of unwrapItems<{ slug?: string }>(categoriesRaw)) {
        if (c?.slug) urls.add(toUrl(ROUTES.PUBLIC.CATEGORY_DETAIL(c.slug)));
      }
    }

    const urlList = Array.from(urls).slice(0, 5000);
    const key = getIndexNowKey();
    const keyLocation = `${origin}/${key}.txt`;

    const indexNowRes = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const accepted = indexNowRes.status >= 200 && indexNowRes.status < 300;
    return NextResponse.json({
      ok: accepted,
      httpStatus: indexNowRes.status,
      submittedCount: urlList.length,
      host,
      sitemapUrl: `${origin}/sitemap.xml`,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        message: err?.message || 'Failed to submit URLs to IndexNow.',
      },
      { status: 500 }
    );
  }
}
