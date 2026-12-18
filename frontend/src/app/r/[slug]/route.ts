import { NextRequest, NextResponse } from 'next/server';

function getBackendBaseUrl(): string {
  return (
    process.env.INTERNAL_API_URL ||
    process.env.BACKEND_INTERNAL_URL ||
    (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8080').replace(/\/api\/v1\/?$/, '')
  ).replace(/\/+$/, '');
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const targetSlug = slug.toLowerCase().trim().replace(/-store$/, '');
  const backendUrl = new URL(`/r/${encodeURIComponent(targetSlug)}`, getBackendBaseUrl());
  request.nextUrl.searchParams.forEach((value, key) => {
    backendUrl.searchParams.append(key, value);
  });

  const headers = new Headers();
  for (const h of ['user-agent', 'referer', 'cookie', 'x-forwarded-for', 'host', 'accept-language']) {
    const val = request.headers.get(h);
    if (val) headers.set(h, val);
  }

  try {
    const res = await fetch(backendUrl.toString(), {
      method: 'GET',
      headers,
      redirect: 'manual',
      cache: 'no-store',
    });
    const html = await res.text();
    return new NextResponse(html, {
      status: res.status,
      headers: {
        'Content-Type': 'text/html; charset=UTF-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow, noarchive',
      },
    });
  } catch {
    return NextResponse.redirect(new URL(`/go/${encodeURIComponent(targetSlug)}`, request.url), 307);
  }
}
