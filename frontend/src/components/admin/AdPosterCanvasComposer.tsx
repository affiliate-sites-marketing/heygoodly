'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Loader2, Sparkles } from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';

export interface AdPosterLayoutData {
  siteName: string;
  siteLogoUrl?: string;
  brandName: string;
  brandLogoUrl?: string;
  badgeText: string;
  headlineLine1: string;
  headlineLine2: string;
  highlights: string;
  ctaText: string;
  accentColor: string;
  baseImageUrl: string;
}

interface AdPosterCanvasComposerProps {
  size: '1024x1024' | '1536x1024' | '1024x1536';
  layout: AdPosterLayoutData;
  slugHint?: string;
  onExportedUrl: (url: string, dims: string) => void;
}

function parseDims(size: '1024x1024' | '1536x1024' | '1024x1536'): [number, number] {
  if (size === '1536x1024') return [1536, 1024];
  if (size === '1024x1536') return [1024, 1536];
  return [1024, 1024];
}

function toSameOriginUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') || trimmed.startsWith('data:')) return trimmed;
  if (typeof window !== 'undefined' && trimmed.startsWith(window.location.origin)) {
    return trimmed;
  }
  return API_ENDPOINTS.ADMIN.AI_IMAGE_PROXY(trimmed);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export default function AdPosterCanvasComposer({
  size,
  layout,
  slugHint = 'ad-poster',
  onExportedUrl,
}: AdPosterCanvasComposerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [w, h] = parseDims(size);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      setRendering(true);
      setErr(null);

      const [bgImg, siteLogoImg] = await Promise.all([
        loadImage(toSameOriginUrl(layout.baseImageUrl)),
        loadImage(toSameOriginUrl(layout.siteLogoUrl)),
      ]);
      if (cancelled) return;

      canvas.width = w;
      canvas.height = h;
      const scale = Math.min(w, h) / 1024;
      const padX = Math.round(58 * scale);
      const accent = layout.accentColor || '#EA580C';

      // 1. Background cover image or sleek dark gradient fallback
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);

      if (bgImg && bgImg.naturalWidth > 0 && bgImg.naturalHeight > 0) {
        const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
        const canvasRatio = w / h;
        let sx = 0, sy = 0, sw = bgImg.naturalWidth, sh = bgImg.naturalHeight;
        if (imgRatio > canvasRatio) {
          sw = bgImg.naturalHeight * canvasRatio;
          sx = (bgImg.naturalWidth - sw) / 2;
        } else {
          sh = bgImg.naturalWidth / canvasRatio;
          sy = (bgImg.naturalHeight - sh) * 0.45;
        }
        ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, w, h);
      } else {
        const fallbackGrad = ctx.createLinearGradient(0, 0, w, h);
        fallbackGrad.addColorStop(0, '#1E293B');
        fallbackGrad.addColorStop(1, '#020617');
        ctx.fillStyle = fallbackGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Top white-fade header band + dark editorial scrim for crisp text legibility
      const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.58);
      topScrim.addColorStop(0, 'rgba(255,255,255,0.94)');
      topScrim.addColorStop(0.16, 'rgba(255,255,255,0.82)');
      topScrim.addColorStop(0.28, 'rgba(15,23,42,0.72)');
      topScrim.addColorStop(0.75, 'rgba(15,23,42,0.52)');
      topScrim.addColorStop(1, 'rgba(15,23,42,0.08)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, w, h * 0.62);

      const bottomScrim = ctx.createLinearGradient(0, h * 0.68, 0, h);
      bottomScrim.addColorStop(0, 'rgba(15,23,42,0)');
      bottomScrim.addColorStop(1, 'rgba(2,6,23,0.82)');
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);

      // 3. Top Co-Brand Header (Site Logo + Site Name | Brand Name)
      const headerY = Math.round(52 * scale);
      let cursorX = padX;
      if (siteLogoImg && siteLogoImg.naturalWidth > 0) {
        const logoH = Math.round(44 * scale);
        const logoW = Math.min(Math.round(52 * scale), Math.round((siteLogoImg.naturalWidth / siteLogoImg.naturalHeight) * logoH));
        ctx.drawImage(siteLogoImg, cursorX, headerY - Math.round(logoH * 0.72), logoW, logoH);
        cursorX += logoW + Math.round(12 * scale);
      }

      ctx.font = `900 ${Math.round(34 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#0F172A';
      const siteLabel = (layout.siteName || 'HeyGoodly').trim();
      ctx.fillText(siteLabel, cursorX, headerY);
      cursorX += ctx.measureText(siteLabel).width + Math.round(22 * scale);

      // Vertical divider
      ctx.strokeStyle = 'rgba(15,23,42,0.35)';
      ctx.lineWidth = Math.max(2, Math.round(2.5 * scale));
      ctx.beginPath();
      ctx.moveTo(cursorX, headerY - Math.round(30 * scale));
      ctx.lineTo(cursorX, headerY + Math.round(8 * scale));
      ctx.stroke();
      cursorX += Math.round(22 * scale);

      ctx.font = `800 italic ${Math.round(28 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#1E293B';
      ctx.fillText((layout.brandName || 'BRAND').toUpperCase().slice(0, 26), cursorX, headerY);

      // 4. Pill Badge (e.g. GEAR REVIEW)
      const badgeText = (layout.badgeText || 'GEAR REVIEW').toUpperCase();
      const badgeY = Math.round(128 * scale);
      ctx.font = `800 ${Math.round(24 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
      const badgeW = ctx.measureText(badgeText).width + Math.round(44 * scale);
      const badgeH = Math.round(48 * scale);
      drawRoundedRect(ctx, padX, badgeY, badgeW, badgeH, Math.round(10 * scale));
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(badgeText, padX + Math.round(22 * scale), badgeY + Math.round(33 * scale));

      // 5. Bold 2-Tone Headline
      const h1 = (layout.headlineLine1 || 'PRODUCT REVIEW').toUpperCase();
      const h2 = (layout.headlineLine2 || 'IS IT WORTH BUYING?').toUpperCase();
      const maxTextW = w - padX * 2;

      let h1Size = Math.round(78 * scale);
      ctx.font = `900 italic ${h1Size}px Inter, system-ui, -apple-system, sans-serif`;
      while (ctx.measureText(h1).width > maxTextW && h1Size > 34) {
        h1Size -= 4;
        ctx.font = `900 italic ${h1Size}px Inter, system-ui, -apple-system, sans-serif`;
      }
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.round(12 * scale);
      ctx.fillStyle = '#FFFFFF';
      const h1Y = badgeY + badgeH + Math.round(78 * scale);
      ctx.fillText(h1, padX, h1Y);

      let h2Size = Math.round(66 * scale);
      ctx.font = `900 italic ${h2Size}px Inter, system-ui, -apple-system, sans-serif`;
      while (ctx.measureText(h2).width > maxTextW && h2Size > 30) {
        h2Size -= 4;
        ctx.font = `900 italic ${h2Size}px Inter, system-ui, -apple-system, sans-serif`;
      }
      ctx.fillStyle = accent;
      const h2Y = h1Y + Math.round((h2Size + 14) * 1.0);
      ctx.fillText(h2, padX, h2Y);
      ctx.shadowBlur = 0;

      // Curved accent swoosh underline
      const swooshY = h2Y + Math.round(18 * scale);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(4, Math.round(5 * scale));
      ctx.beginPath();
      ctx.moveTo(padX, swooshY + Math.round(10 * scale));
      ctx.quadraticCurveTo(padX + Math.round(260 * scale), swooshY - Math.round(10 * scale), padX + Math.round(520 * scale), swooshY + Math.round(6 * scale));
      ctx.stroke();

      // 6. Sub-highlights line
      if (layout.highlights?.trim()) {
        ctx.font = `600 italic ${Math.round(30 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = '#F8FAFC';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = Math.round(8 * scale);
        ctx.fillText(layout.highlights.trim().slice(0, 64), padX, swooshY + Math.round(56 * scale));
        ctx.shadowBlur = 0;
      }

      // 7. Bottom CTA Pill Button
      const ctaLabel = (layout.ctaText || 'READ THE FULL REVIEW →').toUpperCase();
      ctx.font = `900 ${Math.round(28 * scale)}px Inter, system-ui, -apple-system, sans-serif`;
      const ctaW = Math.min(maxTextW, ctx.measureText(ctaLabel).width + Math.round(76 * scale));
      const ctaH = Math.round(74 * scale);
      const ctaY = h - ctaH - Math.round(48 * scale);

      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.round(16 * scale);
      drawRoundedRect(ctx, padX, ctaY, ctaW, ctaH, ctaH / 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(ctaLabel, padX + Math.round(38 * scale), ctaY + Math.round(48 * scale));

      setRendering(false);
    }

    render();
    return () => {
      cancelled = true;
    };
  }, [w, h, layout]);

  async function handleSaveToMinio() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setUploading(true);
    setErr(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
      );
      if (!blob) throw new Error('Không thể xuất ảnh từ Canvas.');
      const cleanSlug = (slugHint || layout.brandName || 'ad-poster')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'ad-poster';
      const file = new File([blob], `${cleanSlug}-${size}-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'ai-generated');
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.MEDIA_UPLOAD, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.url || res.data?.url;
      if (!url) throw new Error('Upload thành công nhưng không nhận được URL.');
      onExportedUrl(url, `${w}x${h}`);
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message || 'Lưu ảnh thất bại.';
      setErr(msg);
    } finally {
      setUploading(false);
    }
  }

  function handleDownloadLocal() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${(layout.brandName || 'ad-poster').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${size}.jpg`;
    link.href = canvas.toDataURL('image/jpeg', 0.92);
    link.click();
  }

  return (
    <div className="space-y-2.5">
      <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-950 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="w-full max-h-72 object-contain block"
          style={{ aspectRatio: `${w}/${h}` }}
        />
        {rendering && (
          <div className="absolute inset-0 bg-slate-950/50 flex items-center justify-center text-white text-xs font-bold gap-1.5">
            <Loader2 size={14} className="animate-spin" /> Đang vẽ preview...
          </div>
        )}
      </div>

      {err && (
        <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
          {err}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-emerald-700">
          ⚡ Chuẩn {w}×{h}px · 0 Credit AI · 100% ảnh thật &amp; chữ sắc nét
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadLocal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            <Download size={12} /> Tải JPG
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={handleSaveToMinio}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[11px] font-black bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
          >
            {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
            {uploading ? 'Đang lưu...' : 'Lưu & Dùng Poster này'}
          </button>
        </div>
      </div>
    </div>
  );
}
