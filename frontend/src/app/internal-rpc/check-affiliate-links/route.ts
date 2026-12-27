import { NextRequest, NextResponse } from 'next/server';
import dns from 'node:dns/promises';
import net from 'node:net';
import { verifyAdminRpcAuth } from '@/lib/server/verifyAdminRpcAuth';

export interface LinkHealthResult {
  url: string;
  status: 'healthy' | 'protected' | 'broken';
  httpCode?: number;
  finalUrl?: string;
  error?: string;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  const low = ip.toLowerCase();
  return low === '::1' || low === '::' || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80');
}

async function isSafePublicHttpUrl(rawUrl: string): Promise<boolean> {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('shared-') ||
      host.startsWith('core-hub')
    ) {
      return false;
    }
    if (net.isIP(host)) {
      return !isPrivateIp(host);
    }
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) return false;
    return records.every((r) => !isPrivateIp(r.address));
  } catch {
    return false;
  }
}

async function checkSingleUrl(rawUrl: string): Promise<LinkHealthResult> {
  let currentUrl = /^https?:\/\//i.test(rawUrl.trim())
    ? rawUrl.trim()
    : `https://${rawUrl.trim()}`;

  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= 3; hop++) {
      if (!(await isSafePublicHttpUrl(currentUrl))) {
        return {
          url: rawUrl,
          status: 'broken',
          error: 'Invalid or non-public URL',
        };
      }
      res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(6500),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      try {
        await res.body?.cancel();
      } catch {}

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      break;
    }

    if (!res) {
      return { url: rawUrl, status: 'broken', error: 'No response' };
    }
    const code = res.status;
    if (code >= 200 && code < 400) {
      return {
        url: rawUrl,
        status: 'healthy',
        httpCode: code,
        finalUrl: currentUrl,
      };
    }

    if (code === 401 || code === 403 || code === 429) {
      return {
        url: rawUrl,
        status: 'protected',
        httpCode: code,
        finalUrl: currentUrl,
      };
    }

    return {
      url: rawUrl,
      status: 'broken',
      httpCode: code,
      finalUrl: currentUrl,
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
  if (!(await verifyAdminRpcAuth(request))) {
    return NextResponse.json({ results: {}, error: 'Unauthorized' }, { status: 401 });
  }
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
