'use client';

import { useState } from 'react';
import { Check, Code2, Copy, Download, Eye, ExternalLink } from 'lucide-react';
import VideoCanvasStudio, { type VideoCanvasSpec } from './VideoCanvasStudio';

interface VisualCodeBlockProps {
  lang: string;
  body: string;
}

/**
 * Interactive Visual Canvas for SVG & HTML blocks returned by Chat AI / Cowork Pro.
 * Renders directly in visual mode by default (no raw code wall!) with 1-click Export PNG & Code toggle.
 */
export function VisualCodeCanvas({ lang, body }: VisualCodeBlockProps) {
  const lowerLang = (lang || '').toLowerCase();
  const trimmed = (body || '').trim();
  const isVideoCanvas = lowerLang === 'video-canvas' || lowerLang === 'videocanvas';
  if (isVideoCanvas) {
    try {
      const parsed = JSON.parse(trimmed) as VideoCanvasSpec;
      if (parsed && Array.isArray(parsed.scenes)) {
        return <VideoCanvasStudio spec={parsed} />;
      }
    } catch {}
  }
  const isSvg =
    lowerLang === 'svg' ||
    trimmed.startsWith('<svg') ||
    (lowerLang === 'xml' && trimmed.includes('<svg'));
  const isHtml =
    !isSvg &&
    (lowerLang === 'html' || trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html'));

  const [viewMode, setViewMode] = useState<'preview' | 'code'>(isSvg || isHtml ? 'preview' : 'code');
  const [copied, setCopied] = useState(false);

  if (!isSvg && !isHtml) {
    return null;
  }

  function handleCopy() {
    navigator.clipboard?.writeText(body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function handleExportPng() {
    if (!isSvg) return;
    try {
      const svgBlob = new Blob([trimmed], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const w = Math.max(800, img.naturalWidth || 1080);
        const h = Math.max(800, img.naturalHeight || 1080);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const a = document.createElement('a');
          a.href = canvas.toDataURL('image/png');
          a.download = `ai-canvas-${Date.now()}.png`;
          a.click();
        }
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } catch {}
  }

  const safeSvgSrc = isSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`
    : '';

  return (
    <div className="rounded-2xl overflow-hidden border border-indigo-200 bg-white shadow-xs my-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 text-slate-200 text-[11px]">
        <div className="flex items-center gap-2 font-black">
          <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] uppercase">
            Canvas · {isSvg ? 'SVG Graphic' : 'HTML Preview'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'preview' ? 'code' : 'preview')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold cursor-pointer"
          >
            {viewMode === 'preview' ? <Code2 size={12} /> : <Eye size={12} />}
            {viewMode === 'preview' ? 'Xem Code' : 'Xem Canvas'}
          </button>
          {isSvg && (
            <button
              type="button"
              onClick={handleExportPng}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              <Download size={12} /> Tải PNG
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold cursor-pointer"
          >
            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            {copied ? 'Đã copy' : 'Copy'}
          </button>
        </div>
      </div>

      {viewMode === 'preview' ? (
        isSvg ? (
          <div className="p-4 bg-slate-100 flex items-center justify-center">
            <img
              src={safeSvgSrc}
              alt="AI Visual Canvas Graphic"
              className="max-w-full max-h-[460px] rounded-xl shadow-md bg-white object-contain"
            />
          </div>
        ) : (
          <iframe
            title="AI HTML Canvas Preview"
            sandbox="allow-scripts"
            srcDoc={trimmed}
            className="w-full h-[380px] border-0 bg-white"
          />
        )
      ) : (
        <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed bg-slate-950 text-slate-100 max-h-[360px]">
          <code>{body}</code>
        </pre>
      )}
    </div>
  );
}

interface ArtifactCardItem {
  type: string;
  id?: number | null;
  title: string;
  subtitle?: string;
  status?: string;
  editUrl?: string | null;
  publicUrl?: string | null;
}

/**
 * Renders rich visual cards for AI-generated Images, Web Search citations, and Cowork Navigation actions.
 */
export function VisualArtifactExtra({ art }: { art: ArtifactCardItem }) {
  if (art.type === 'VIDEO_CANVAS' && art.subtitle) {
    try {
      const parsed = JSON.parse(art.subtitle) as VideoCanvasSpec;
      if (parsed && Array.isArray(parsed.scenes)) {
        return <VideoCanvasStudio spec={parsed} />;
      }
    } catch {}
  }

  if (art.type === 'IMAGE' && art.publicUrl) {
    return (
      <div className="space-y-2">
        <a href={art.publicUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <img src={art.publicUrl} alt={art.title} className="w-full max-h-56 object-cover" />
        </a>
        <div className="flex items-center justify-between gap-2">
          <a
            href={art.publicUrl}
            download
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black"
          >
            <Download size={11} /> Mở / Tải ảnh gốc
          </a>
        </div>
      </div>
    );
  }

  if (art.type === 'WEB_SOURCE' && art.publicUrl) {
    return (
      <a
        href={art.publicUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 break-all"
      >
        <ExternalLink size={11} className="shrink-0" /> {art.publicUrl}
      </a>
    );
  }

  if (art.type === 'NAVIGATE' && art.editUrl) {
    return (
      <a
        href={art.editUrl}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black"
      >
        <ExternalLink size={12} /> Mở ngay {art.editUrl}
      </a>
    );
  }

  return null;
}
