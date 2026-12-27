/**
 * Lightweight, SSR-safe HTML sanitizer for editorial / CMS rich text content.
 * Strips dangerous tags (<script>, <object>, <embed>, <form>, <meta>, <base>,
 * <link>, <style>, <svg>/<math> script vectors, untrusted <iframe>), inline JS
 * event handlers (on*=), srcdoc attributes, and javascript:/vbscript:/data:text/html URLs.
 */

const ALLOWED_IFRAME_HOST_RE =
  /^https:\/\/(?:www\.)?(?:youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/i;

export function sanitizeHtml(dirty: string | null | undefined): string {
  if (!dirty) return '';
  let html = String(dirty);

  // 1. Remove paired dangerous blocks completely (including their inner content)
  html = html.replace(
    /<\s*(script|style|object|embed|applet|noscript|template|svg|math|textarea|title)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ''
  );

  // 2. Remove standalone / unclosed dangerous tags
  html = html.replace(
    /<\s*\/?\s*(script|style|object|embed|applet|base|meta|link|form|input|button|select|option|frame|frameset|svg|math)\b[^>]*>/gi,
    ''
  );

  // 3. Filter <iframe> — only allow trusted YouTube / Vimeo embeds, strip all others
  html = html.replace(
    /<\s*iframe\b([^>]*)>([\s\S]*?)<\s*\/\s*iframe\s*>/gi,
    (_match, attrs: string) => {
      const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const src = (srcMatch?.[1] || srcMatch?.[2] || srcMatch?.[3] || '').trim();
      if (!ALLOWED_IFRAME_HOST_RE.test(src)) {
        return '';
      }
      const safeSrc = src.replace(/"/g, '&quot;');
      return `<iframe src="${safeSrc}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen sandbox="allow-scripts allow-same-origin allow-presentation" class="w-full aspect-video rounded-xl border-0"></iframe>`;
    }
  );
  // Strip any unclosed <iframe ...>
  html = html.replace(/<\s*iframe\b[^>]*>/gi, '');

  // 4. Strip inline event handlers (onclick=, onerror=, onload=, etc.) and srcdoc=
  html = html.replace(
    /\s+(?:on[a-z0-9_-]+|srcdoc)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    ''
  );

  // 5. Neutralize dangerous URI schemes in href, src, action, formaction, poster, xlink:href
  html = html.replace(
    /(\b(?:href|src|action|formaction|poster|xlink:href)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (_m, prefix: string, dq?: string, sq?: string, bare?: string) => {
      const raw = (dq ?? sq ?? bare ?? '').trim();
      // Remove control chars & whitespace before checking scheme (defeats "java\nscript:")
      const normalized = raw.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
      if (
        normalized.startsWith('javascript:') ||
        normalized.startsWith('vbscript:') ||
        normalized.startsWith('data:text/html') ||
        normalized.startsWith('data:application/') ||
        normalized.startsWith('data:image/svg')
      ) {
        return `${prefix}"#"`;
      }
      const quote = dq !== undefined ? '"' : sq !== undefined ? "'" : '"';
      return `${prefix}${quote}${raw}${quote}`;
    }
  );

  // 6. Strip CSS expression() / url(javascript:) inside inline style attributes
  html = html.replace(
    /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (full, dq?: string, sq?: string) => {
      const val = dq ?? sq ?? '';
      if (/expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|@import/i.test(val)) {
        return '';
      }
      return full;
    }
  );

  return html;
}
