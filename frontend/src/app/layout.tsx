import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Inter, Newsreader } from 'next/font/google';
import './globals.css';
import QueryProvider from '@/components/providers/QueryProvider';
import { ThemeProvider } from '@/context/ThemeContext';

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

import { SITE_SLUG, SITE_URL } from '@/constants/site';
import { parseCustomHeadHtml } from '@/components/seo/parseCustomHeadHtml';
import TrackingScripts from '@/components/seo/TrackingScripts';
import AdAttributionTracker from '@/components/seo/AdAttributionTracker';
import BrandEntityJsonLd from '@/components/seo/BrandEntityJsonLd';
import { getBrandCssVariablesStyle, resolveBrandPalette } from '@/lib/brandTheme';

function extractVerificationToken(raw?: string): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  const contentMatch = trimmed.match(/content=["']([^"']+)["']/i);
  if (contentMatch && contentMatch[1].trim()) {
    return contentMatch[1].trim();
  }
  if (!trimmed.startsWith('<')) {
    return trimmed;
  }
  return undefined;
}

const BACKEND_BASE = (
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:8080'
).replace(/\/api\/v1\/?$/, '');

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

async function fetchPublicSettingsMap(): Promise<Record<string, string>> {
  try {
    const res = await fetch(`${BACKEND_BASE}/api/v1/settings/public`, {
      next: { revalidate: 5 },
    });
    if (res.ok) {
      const json = await res.json();
      return json?.data?.settings || json?.data || {};
    }
  } catch {
    // Fallback gracefully if backend is temporarily unreachable during build
  }
  return {};
}

export async function generateMetadata(): Promise<Metadata> {
  const map = await fetchPublicSettingsMap();

  const siteName = map.site_name || 'HeyGoodly';
  const title = map.meta_title || map.default_meta_title || `${siteName} — Independent Product Reviews & Smart Deals Journal`;
  const description =
    map.meta_description ||
    map.default_meta_description ||
    'Unbiased laboratory product evaluations, vetted shopping discounts, and independent technology reviews to help consumers save wisely.';
  const canonicalBase = map.canonical_url || SITE_URL;
  const favicon = map.site_favicon || undefined;
  const ogImage = (map.og_image || '').trim() || `${canonicalBase.replace(/\/+$/, '')}/opengraph-image`;
  const noIndex = map.no_index === 'true';
  const googleVerify = extractVerificationToken(map.google_meta);
  const bingVerify = extractVerificationToken(map.bing_meta);
  const impactVerify = extractVerificationToken(map.impact_meta_tag);
  const partnerboostVerify = extractVerificationToken(map.partnerboost_meta_tag);

  return {
    title,
    description,
    applicationName: siteName,
    metadataBase: new URL(canonicalBase),
    alternates: {
      canonical: './',
      types: {
        'application/rss+xml': `${canonicalBase.replace(/\/+$/, '')}/feed.xml`,
      },
    },
    ...(googleVerify ? { verification: { google: googleVerify } } : {}),
    icons: {
      icon: favicon || '/favicon.svg',
      shortcut: favicon || '/favicon.svg',
      apple: favicon || '/favicon.svg',
    },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title,
      description,
      url: canonicalBase,
      siteName,
      locale: 'en_US',
      alternateLocale: ['en_CA', 'en_GB'],
      type: 'website',
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630, alt: title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    other: {
      'pinterest-rich-pin': 'true',
      ...(bingVerify ? { 'msvalidate.01': bingVerify } : {}),
      ...(impactVerify ? { 'ir-site-verification-token': impactVerify } : {}),
      ...(partnerboostVerify ? { 'partnerboost-verification': partnerboostVerify } : {}),
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [map, cookieStore] = await Promise.all([
    fetchPublicSettingsMap(),
    cookies(),
  ]);
  const isDarkTheme = cookieStore.get(`${SITE_SLUG}_theme`)?.value === 'dark';
  const customHeadNodes = parseCustomHeadHtml(map.custom_head_code);
  const brandPalette = resolveBrandPalette(
    map.brand_theme_preset,
    map.brand_primary_color,
    map.brand_hover_color
  );

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme={isDarkTheme ? 'dark' : 'light'}
      className={`${inter.variable} ${newsreader.variable}${isDarkTheme ? ' dark' : ''}`}
      style={{
        ...getBrandCssVariablesStyle(brandPalette),
        colorScheme: isDarkTheme ? 'dark' : 'light',
      }}
    >
      <body className={`${inter.className} min-h-screen bg-[#F8F8F6] text-[#171717] antialiased selection:bg-brand-primary selection:text-white transition-colors duration-200`}>
        <BrandEntityJsonLd settings={map} />
        <TrackingScripts settings={map} />
        <AdAttributionTracker />
        {customHeadNodes}
        <ThemeProvider initialSettings={map} initialTheme={isDarkTheme ? 'dark' : 'light'}>
          <QueryProvider>
            {children}
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
