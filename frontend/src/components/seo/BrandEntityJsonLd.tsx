import { SITE_DOMAIN, SITE_NAME, SITE_URL } from '@/constants/site';

interface BrandEntityJsonLdProps {
  settings: Record<string, string>;
}

function cleanExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '#') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Server-rendered Organization + WebSite (Sitelinks Searchbox) JSON-LD.
 * Establishes authoritative Brand Entity identity + social `sameAs` graph for Google Search.
 */
export default function BrandEntityJsonLd({ settings }: BrandEntityJsonLdProps) {
  const siteName = (settings.site_name || '').trim() || SITE_NAME;
  const origin = ((settings.canonical_url || '').trim() || SITE_URL).replace(/\/+$/, '');
  const domain = SITE_DOMAIN || origin.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const description =
    (settings.meta_description || '').trim() ||
    `Verified promo codes, discount coupons, and independent product reviews on ${siteName}.`;

  const rawLogo = (settings.site_logo || settings.site_favicon || '').trim();
  const logoUrl = rawLogo
    ? rawLogo.startsWith('/')
      ? `${origin}${rawLogo}`
      : rawLogo
    : undefined;

  const sameAs = [
    settings.social_facebook,
    settings.social_twitter,
    settings.social_youtube,
    settings.social_tiktok,
    settings.social_pinterest,
    settings.social_linkedin,
    settings.social_instagram,
  ]
    .map(cleanExternalUrl)
    .filter((u): u is string => Boolean(u));

  const contactEmail = (settings.contact_email || '').trim();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: siteName,
        alternateName: [
          `${siteName} Coupons`,
          `${siteName} Promo Codes`,
          `${siteName} Reviews`,
          domain,
        ],
        url: origin,
        description,
        ...(logoUrl
          ? {
              logo: {
                '@type': 'ImageObject',
                url: logoUrl,
              },
            }
          : {}),
        ...(contactEmail ? { email: contactEmail } : {}),
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: origin,
        name: siteName,
        alternateName: [domain, `${siteName} — Verified Deals & Editorial Reviews`],
        description,
        inLanguage: 'en-US',
        publisher: {
          '@id': `${origin}/#organization`,
        },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${origin}/search?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
      }}
    />
  );
}
