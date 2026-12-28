import DOMPurify from 'isomorphic-dompurify';

/**
 * Enterprise-grade, SSR + Client HTML sanitizer powered by cure53/DOMPurify
 * (via isomorphic-dompurify) for editorial / CMS rich text content.
 *
 * - Strictly allowlists safe editorial HTML tags & attributes.
 * - Forbids <script>, <style>, <object>, <embed>, <form>, <svg>, <math>, and all on* handlers.
 * - Restricts <iframe> embeds exclusively to trusted YouTube / Vimeo embed URLs with sandbox.
 * - Hardens target="_blank" links with rel="noopener noreferrer".
 * - Strips dangerous CSS expressions/urls inside inline style attributes.
 */

const ALLOWED_IFRAME_HOST_RE =
  /^https:\/\/(?:www\.)?(?:youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)/i;

const DANGEROUS_STYLE_RE =
  /expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|@import/i;

const ALLOWED_TAGS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr', 'div', 'span',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'strong', 'b', 'em', 'i', 'u', 's', 'del', 'ins', 'mark', 'small', 'sub', 'sup',
  'blockquote', 'pre', 'code', 'kbd', 'abbr', 'cite',
  'a', 'img', 'picture', 'source', 'figure', 'figcaption',
  'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col',
  'details', 'summary', 'iframe',
];

const ALLOWED_ATTR = [
  'href', 'src', 'srcset', 'sizes', 'alt', 'title', 'class', 'id', 'style',
  'target', 'rel', 'width', 'height', 'loading', 'decoding',
  'colspan', 'rowspan', 'scope', 'open',
  'allowfullscreen', 'referrerpolicy', 'sandbox', 'frameborder',
];

const FORBID_TAGS = [
  'script', 'style', 'object', 'embed', 'applet', 'noscript', 'template',
  'svg', 'math', 'form', 'input', 'button', 'select', 'option', 'textarea',
  'base', 'meta', 'link', 'frame', 'frameset', 'title',
];

const FORBID_ATTR = ['srcdoc', 'formaction', 'xlink:href'];

let hooksRegistered = false;

function ensureHooksRegistered() {
  if (hooksRegistered) return;
  hooksRegistered = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    // 1. Restrict <iframe> exclusively to trusted YouTube / Vimeo embeds
    if (node.tagName === 'IFRAME') {
      const src = (node.getAttribute('src') || '').trim();
      if (!ALLOWED_IFRAME_HOST_RE.test(src)) {
        node.parentNode?.removeChild(node);
        return;
      }
      node.setAttribute('loading', 'lazy');
      node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      node.setAttribute('allowfullscreen', '');
      node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      if (!node.getAttribute('class')) {
        node.setAttribute('class', 'w-full aspect-video rounded-xl border-0');
      }
    }

    // 2. Harden external links opened in a new tab
    if (node.tagName === 'A' && node.getAttribute('target') === '_blank') {
      const existingRel = (node.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
      const relSet = new Set(existingRel.map((r) => r.toLowerCase()));
      relSet.add('noopener');
      relSet.add('noreferrer');
      node.setAttribute('rel', Array.from(relSet).join(' '));
    }

    // 3. Strip dangerous CSS directives in inline style attributes
    if (node.hasAttribute('style')) {
      const styleVal = node.getAttribute('style') || '';
      if (DANGEROUS_STYLE_RE.test(styleVal)) {
        node.removeAttribute('style');
      }
    }
  });
}

export function sanitizeHtml(dirty: string | null | undefined): string {
  if (!dirty) return '';
  ensureHooksRegistered();

  return DOMPurify.sanitize(String(dirty), {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS,
    FORBID_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });
}
