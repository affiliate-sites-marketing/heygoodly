import type { MetadataRoute } from 'next';
import { fetchPublicSettings, resolveSiteName } from '@/lib/seo/ogServer';
import { resolveBrandPalette } from '@/lib/brandTheme';

export const revalidate = 300;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const settings = await fetchPublicSettings();
  const siteName = resolveSiteName(settings);
  const description =
    (settings.meta_description || '').trim() ||
    `Independent product reviews, buying guides, and verified promo codes on ${siteName}.`;
  const palette = resolveBrandPalette(
    settings.brand_theme_preset,
    settings.brand_primary_color,
    settings.brand_hover_color
  );

  return {
    name: siteName,
    short_name: siteName,
    description,
    start_url: '/',
    display: 'standalone',
    background_color: '#F8F8F6',
    theme_color: palette.primary || '#171717',
    icons: [
      {
        src: settings.site_favicon || '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
