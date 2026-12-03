'use client';

import { useEffect } from 'react';
import { useSiteSettings } from '@/lib/admin/useSiteSettings';

/**
 * Synchronizes the live browser favicon with PostgreSQL `site_favicon` when updated from Admin.
 * Verification meta tags and `robots` directives are rendered server-side in `app/layout.tsx`
 * to prevent duplicate `<meta>` tags in `<head>`.
 */
export default function SiteHeadTelemetry() {
  const { settings } = useSiteSettings();

  useEffect(() => {
    if (!settings.faviconUrl || typeof document === 'undefined') return;
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    if (iconLink.href !== settings.faviconUrl) {
      iconLink.href = settings.faviconUrl;
    }
  }, [settings.faviconUrl]);

  return null;
}
