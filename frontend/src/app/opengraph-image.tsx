import { ImageResponse } from 'next/og';
import {
  fetchPublicSettings,
  resolveSiteDomain,
  resolveSiteName,
  resolveSiteOrigin,
} from '@/lib/seo/ogServer';
import { resolveBrandPalette } from '@/lib/brandTheme';

export const runtime = 'nodejs';
export const alt = 'Independent Product Reviews & Verified Deals';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpenGraphImage() {
  const settings = await fetchPublicSettings();
  const siteName = resolveSiteName(settings);
  const origin = resolveSiteOrigin(settings);
  const domain = resolveSiteDomain(origin);
  const tagline =
    (settings.meta_description || '').trim() ||
    'Independent Product Reviews, Buying Guides & Hand-Tested Promo Codes';
  const palette = resolveBrandPalette(
    settings.brand_theme_preset,
    settings.brand_primary_color,
    settings.brand_hover_color
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 55%, #0f172a 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 18,
              height: 18,
              borderRadius: 999,
              backgroundColor: palette.primary || '#f97316',
            }}
          />
          <span
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#cbd5e1',
            }}
          >
            {domain}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 900,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
            }}
          >
            {siteName}
          </div>
          <div
            style={{
              fontSize: 30,
              lineHeight: 1.4,
              color: '#cbd5e1',
              maxWidth: 960,
            }}
          >
            {tagline.slice(0, 150)}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.16)',
            paddingTop: 24,
            fontSize: 22,
            color: '#94a3b8',
          }}
        >
          <span>Verified Coupons • Editorial Reviews • Independent Lab Testing</span>
          <span style={{ color: palette.primary || '#f97316', fontWeight: 800 }}>
            {new Date().getFullYear()} Edition
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
