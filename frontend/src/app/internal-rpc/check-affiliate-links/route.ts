import { NextRequest, NextResponse } from 'next/server';

export interface LinkHealthResult {
  url: string;
  status: 'healthy' | 'protected' | 'broken';
  httpCode?: number;
  finalUrl?: string;
  error?: string;
}

function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function checkSingleUrl(rawUrl: string): Promise<LinkHealthResult> {
  const normalized = /^https?:\/\//i.test(rawUrl.trim())
    ? rawUrl.trim()
    : `https://${rawUrl.trim()}`;

  if (!isSafePublicHttpUrl(normalized)) {
    return {
      url: rawUrl,
      status: 'broken',
      error: 'Invalid or non-public URL',
    };
  }

  try {
    const res = await fetch(normalized, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(6500),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    // Cancel body stream immediately after reading status & final URL
    try {
      await res.body?.cancel();
    } catch {
      // Ignore stream cancel errors
    }

    const code = res.status;
    if (code >= 200 && code < 400) {
      return {
        url: rawUrl,
        status: 'healthy',
        httpCode: code,
        finalUrl: res.url || normalized,
      };
    }

    if (code === 401 || code === 403 || code === 429) {
      return {
        url: rawUrl,
        status: 'protected',
        httpCode: code,
        finalUrl: res.url || normalized,
      };
    }

    return {
      url: rawUrl,
      status: 'broken',
      httpCode: code,
      finalUrl: res.url || normalized,
      error: `HTTP ${code}`,
    };
  } catch (err: any) {
    return {
      url: rawUrl,
      status: 'broken',
      error: err?.name === 'TimeoutError' ? 'Connection timed out' : 'Unreachable / DNS error',
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawUrls: unknown = body?.urls;
    if (!Array.isArray(rawUrls)) {
      return NextResponse.json({ results: {} }, { status: 400 });
    }

    const uniqueUrls = Array.from(
      new Set(
        rawUrls
          .map((u) => (typeof u === 'string' ? u.trim() : ''))
          .filter(Boolean)
      )
    ).slice(0, 25);

    const checks = await Promise.all(uniqueUrls.map((u) => checkSingleUrl(u)));
    const resultsMap: Record<string, LinkHealthResult> = {};
    for (const item of checks) {
      resultsMap[item.url] = item;
    }

    return NextResponse.json({ results: resultsMap });
  } catch {
    return NextResponse.json({ results: {} }, { status: 400 });
  }
}
