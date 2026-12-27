'use client';

import { useEffect, useState } from 'react';
import {
  Sparkles,
  Image as ImageIcon,
  X,
  Wand2,
  Check,
  Loader2,
  Coins,
  Globe,
  Palette,
  MessageSquarePlus,
} from 'lucide-react';
import { apiClient as api } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import {
  AD_POSTER_ACCENT_PRESETS,
  AI_IMAGE_MOOD_OPTIONS,
  AI_IMAGE_SIZE_OPTIONS,
  AI_IMAGE_STYLE_OPTIONS,
  AI_IMAGE_STYLE_PREF_KEY,
  type AiImageSize,
} from '@/constants/ai-image';
import AdPosterCanvasComposer, { type AdPosterLayoutData } from './AdPosterCanvasComposer';

export type { AiImageSize };

interface EnhancePromptResp {
  enhancedPrompt: string;
  altText: string;
  usedAi: boolean;
}

interface GenerateImageResp {
  imageUrl: string;
  objectKey: string;
  size: string;
  dimensions: string;
  sizeBytes: number;
  creditsCharged: number;
  creditsRemaining: number | null;
  creditsQuota: number | null;
  finalPrompt: string;
  altText: string;
}

interface AdBlueprintResp {
  siteName: string;
  siteLogoUrl: string;
  brandName: string;
  brandLogoUrl: string;
  badgeText: string;
  headlineLine1: string;
  headlineLine2: string;
  highlights: string;
  ctaText: string;
  accentColor: string;
  candidateImages: string[];
  suggestedPrompt: string;
}

interface AiImageGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  onSelectImage: (imageUrl: string, altText?: string) => void;
  initialIdea?: string;
  slugHint?: string;
  defaultSize?: AiImageSize;
  title?: string;
  sourceUrl?: string;
  postId?: number | null;
  storeId?: number | null;
}

const SIZE_OPTIONS = AI_IMAGE_SIZE_OPTIONS;
const STYLE_OPTIONS = AI_IMAGE_STYLE_OPTIONS;
const MOOD_OPTIONS = AI_IMAGE_MOOD_OPTIONS;
const ACCENT_PRESETS = AD_POSTER_ACCENT_PRESETS;

export default function AiImageGeneratorModal({
  open,
  onClose,
  onSelectImage,
  initialIdea = '',
  slugHint = '',
  defaultSize = '1024x1024',
  title = 'Tạo ảnh AI chuẩn SEO & Mạng Xã Hội',
  sourceUrl = '',
  postId = null,
  storeId = null,
}: AiImageGeneratorModalProps) {
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState<AiImageSize>(defaultSize);
  const [style, setStyle] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = JSON.parse(localStorage.getItem(AI_IMAGE_STYLE_PREF_KEY) || '{}');
        if (typeof saved.style === 'string' && saved.style) return saved.style;
      } catch {}
    }
    return 'EDITORIAL';
  });
  const [mood, setMood] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = JSON.parse(localStorage.getItem(AI_IMAGE_STYLE_PREF_KEY) || '{}');
        if (typeof saved.mood === 'string' && saved.mood) return saved.mood;
      } catch {}
    }
    return 'BRIGHT';
  });

  function persistImageStylePref(nextStyle: string, nextMood: string, nextAdRenderMode?: 'CANVAS' | 'AI_POSTER') {
    const effectiveRenderMode = nextAdRenderMode ?? adRenderMode;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          AI_IMAGE_STYLE_PREF_KEY,
          JSON.stringify({ style: nextStyle, mood: nextMood, adRenderMode: effectiveRenderMode })
        );
      } catch {}
    }
    // Sync silently to backend pipelineConfig so Auto-Pipeline & Excel also inherit the last-used style/mood
    api
      .get(API_ENDPOINTS.ADMIN.AI_AUTOMATION_SETTINGS)
      .then((res) => {
        const cur = res.data?.data;
        if (!cur) return;
        const nextPipe = {
          ...(cur.pipelineConfig || {}),
          defaultImageStyle: nextStyle,
          defaultImageMood: nextMood,
        };
        return api.put(API_ENDPOINTS.ADMIN.AI_AUTOMATION_SETTINGS, {
          ...cur,
          pipelineConfig: nextPipe,
        });
      })
      .catch(() => {
        // Non-blocking background preference sync
      });
  }
  const [overlayText, setOverlayText] = useState('');
  const [enhancing, setEnhancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateImageResp | null>(null);

  // Ad Design mode states (persisted in localStorage so switching to AI_POSTER sticks across articles)
  const [adRenderMode, setAdRenderMode] = useState<'CANVAS' | 'AI_POSTER'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = JSON.parse(localStorage.getItem(AI_IMAGE_STYLE_PREF_KEY) || '{}');
        if (saved.adRenderMode === 'AI_POSTER' || saved.adRenderMode === 'CANVAS') {
          return saved.adRenderMode;
        }
      } catch {}
    }
    return 'CANVAS';
  });
  const [scanUrl, setScanUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [candidateImages, setCandidateImages] = useState<string[]>([]);
  const [adLayout, setAdLayout] = useState<AdPosterLayoutData>({
    siteName: 'HeyGoodly',
    siteLogoUrl: '/favicon.svg',
    brandName: 'FEATURED BRAND',
    brandLogoUrl: '',
    badgeText: 'BRAND REVIEW',
    headlineLine1: 'PRODUCT REVIEW',
    headlineLine2: 'IS IT WORTH BUYING?',
    highlights: 'Hands-On Test • Key Features • Real Value',
    ctaText: 'READ THE FULL REVIEW →',
    accentColor: '#EA580C',
    baseImageUrl: '',
  });
  const [quickFeedback, setQuickFeedback] = useState('');

  useEffect(() => {
    if (open) {
      setPrompt(initialIdea.trim());
      setSize(defaultSize);
      setScanUrl(sourceUrl || '');
      setErrorMsg(null);
      setResult(null);
      setQuickFeedback('');
    }
  }, [open, initialIdea, defaultSize, sourceUrl]);

  if (!open) return null;

  async function handleExtractBlueprint() {
    setScanning(true);
    setErrorMsg(null);
    try {
      const res = await api.post(API_ENDPOINTS.ADMIN.AI_EXTRACT_AD_BLUEPRINT, {
        sourceUrl: scanUrl.trim() || undefined,
        postId: postId || undefined,
        storeId: storeId || undefined,
        customTitle: prompt.trim() || initialIdea.trim() || undefined,
      });
      const bp = res.data?.data as AdBlueprintResp | undefined;
      if (bp) {
        const imgs = Array.isArray(bp.candidateImages) ? bp.candidateImages : [];
        setCandidateImages(imgs);
        setAdLayout({
          siteName: bp.siteName || 'HeyGoodly',
          siteLogoUrl: bp.siteLogoUrl || '/favicon.svg',
          brandName: bp.brandName || 'BRAND',
          brandLogoUrl: bp.brandLogoUrl || '',
          badgeText: bp.badgeText || 'BRAND REVIEW',
          headlineLine1: bp.headlineLine1 || 'PRODUCT REVIEW',
          headlineLine2: bp.headlineLine2 || 'IS IT WORTH BUYING?',
          highlights: bp.highlights || 'Hands-On Test • Features • Value',
          ctaText: bp.ctaText || 'READ THE FULL REVIEW →',
          accentColor: bp.accentColor || '#EA580C',
          baseImageUrl: imgs[0] || '',
        });
        if (bp.suggestedPrompt) {
          setPrompt(bp.suggestedPrompt);
        }
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg || 'Không thể quét dữ liệu từ URL / bài viết này.');
    } finally {
      setScanning(false);
    }
  }

  async function handleEnhancePrompt() {
    if (!prompt.trim()) {
      setErrorMsg('Vui lòng nhập ý tưởng hoặc tiêu đề bài viết trước.');
      return;
    }
    setEnhancing(true);
    setErrorMsg(null);
    try {
      const res = await api.post(API_ENDPOINTS.ADMIN.AI_ENHANCE_IMAGE_PROMPT, {
        idea: prompt.trim(),
        style,
        mood,
        size,
        overlayText: overlayText.trim(),
      });
      const data = res.data?.data as EnhancePromptResp | undefined;
      if (data?.enhancedPrompt) {
        setPrompt(data.enhancedPrompt);
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg || 'Không thể tối ưu prompt lúc này.');
    } finally {
      setEnhancing(false);
    }
  }

  async function handleGenerate(overrideFeedback?: string) {
    const basePrompt = prompt.trim();
    if (!basePrompt) {
      setErrorMsg('Vui lòng nhập mô tả ảnh cần tạo.');
      return;
    }
    const finalPromptToSend = overrideFeedback?.trim()
      ? `${basePrompt}. Revision instructions: ${overrideFeedback.trim()}`
      : basePrompt;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await api.post(
        API_ENDPOINTS.ADMIN.AI_GENERATE_IMAGE,
        {
          prompt: finalPromptToSend,
          size,
          style,
          mood,
          overlayText: overlayText.trim(),
          slugHint: slugHint || initialIdea || basePrompt,
        },
        { timeout: 110000 }
      );
      const data = res.data?.data as GenerateImageResp | undefined;
      if (!data?.imageUrl) {
        setErrorMsg('Không nhận được URL ảnh từ hệ thống.');
        return;
      }
      setResult(data);
      setQuickFeedback('');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg || 'Tạo ảnh thất bại — kiểm tra lại cấu hình model IMAGE hoặc credit trên Core Hub.');
    } finally {
      setGenerating(false);
    }
  }

  const isAdDesign = style === 'AD_DESIGN';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <ImageIcon size={16} />
            </span>
            <div>
              <h3 className="text-sm font-black text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500">
                Khóa chuẩn tỉ lệ 1:1 / 3:2 / 2:3 · Hỗ trợ Thiết kế Poster Quảng cáo từ ảnh thật trên web · Lưu MinIO <code className="font-mono text-purple-700">ai-generated/</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Aspect Ratio Presets */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700">1. Chọn tỉ lệ ảnh (khóa chuẩn pixel 100%)</label>
            <div className="grid grid-cols-3 gap-2">
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSize(opt.value)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    size === opt.value
                      ? 'bg-purple-50 border-purple-500 ring-1 ring-purple-500'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className={`text-xs font-black ${size === opt.value ? 'text-purple-800' : 'text-slate-800'}`}>
                    {opt.label}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Style & Mood */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">2. Phong cách ảnh</label>
              <div className="flex flex-wrap gap-1.5">
                {STYLE_OPTIONS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => {
                      setStyle(s.value);
                      persistImageStylePref(s.value, mood);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      style === s.value
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">3. Tông ánh sáng / Màu sắc</label>
              <div className="flex flex-wrap gap-1.5">
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => {
                      setMood(m.value);
                      persistImageStylePref(style, m.value);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      mood === m.value
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* AD DESIGN STUDIO: Website Scan + Canvas / AI Poster Switch */}
          {isAdDesign && (
            <div className="p-4 rounded-2xl border border-orange-200 bg-orange-50/40 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-orange-950 dark:text-orange-100 flex items-center gap-1.5">
                  <Palette size={14} className="text-orange-600 dark:text-orange-400" />
                  Bố cục Thiết Kế Ảnh Quảng Cáo (Review Poster · Co-Brand · Badge · CTA)
                </div>
                <div className="inline-flex rounded-lg bg-white border border-orange-200 p-0.5 text-[10px] font-black">
                  <button
                    type="button"
                    onClick={() => {
                      setAdRenderMode('CANVAS');
                      persistImageStylePref(style, mood, 'CANVAS');
                    }}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      adRenderMode === 'CANVAS' ? 'bg-orange-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    ⚡ Ghép ảnh thật (0 Credit)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdRenderMode('AI_POSTER');
                      persistImageStylePref(style, mood, 'AI_POSTER');
                    }}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      adRenderMode === 'AI_POSTER' ? 'bg-purple-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    ✨ AI vẽ mới
                  </button>
                </div>
              </div>

              {/* Website / Article Scanner */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={scanUrl}
                  onChange={(e) => setScanUrl(e.target.value)}
                  placeholder="Dán link Website Brand / Bài viết để quét ảnh sản phẩm thật (hoặc để trống để lấy từ bài đang chọn)..."
                  className="flex-1 rounded-xl border border-orange-200 bg-white px-3 py-2 text-xs text-slate-800"
                />
                <button
                  type="button"
                  disabled={scanning}
                  onClick={handleExtractBlueprint}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-orange-600 hover:bg-orange-700 text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {scanning ? <Loader2 size={13} className="animate-spin" /> : <Globe size={13} />}
                  {scanning ? 'Đang quét...' : 'Quét dữ liệu Web'}
                </button>
              </div>

              {adRenderMode === 'CANVAS' && (
                <div className="space-y-3">
                  {/* Candidate Images Picker */}
                  {candidateImages.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-bold text-slate-600">Chọn ảnh sản phẩm nền quét được ({candidateImages.length}):</div>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {candidateImages.map((imgUrl) => (
                          <button
                            key={imgUrl}
                            type="button"
                            onClick={() => setAdLayout((prev) => ({ ...prev, baseImageUrl: imgUrl }))}
                            className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                              adLayout.baseImageUrl === imgUrl ? 'border-orange-600 ring-2 ring-orange-300' : 'border-slate-200'
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Editable Poster Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      value={adLayout.brandName}
                      onChange={(e) => setAdLayout({ ...adLayout, brandName: e.target.value })}
                      placeholder="Tên Brand (góc trên phải)"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={adLayout.badgeText}
                      onChange={(e) => setAdLayout({ ...adLayout, badgeText: e.target.value })}
                      placeholder="Nhãn Badge (VD: GEAR REVIEW)"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={adLayout.headlineLine1}
                      onChange={(e) => setAdLayout({ ...adLayout, headlineLine1: e.target.value })}
                      placeholder="Tiêu đề dòng 1 (Trắng in đậm)"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                    <input
                      value={adLayout.headlineLine2}
                      onChange={(e) => setAdLayout({ ...adLayout, headlineLine2: e.target.value })}
                      placeholder="Tiêu đề dòng 2 (Màu nhấn)"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                    <input
                      value={adLayout.highlights}
                      onChange={(e) => setAdLayout({ ...adLayout, highlights: e.target.value })}
                      placeholder="3 điểm nổi bật (VD: Rack attachment • Features • Value)"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={adLayout.ctaText}
                      onChange={(e) => setAdLayout({ ...adLayout, ctaText: e.target.value })}
                      placeholder="Chữ nút CTA (VD: READ THE FULL REVIEW →)"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={adLayout.baseImageUrl}
                      onChange={(e) => setAdLayout({ ...adLayout, baseImageUrl: e.target.value })}
                      placeholder="URL ảnh nền sản phẩm (dán trực tiếp hoặc bấm Quét dữ liệu Web)"
                      className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>

                  {/* Accent Color Swatches */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600">Màu nhấn:</span>
                    {ACCENT_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAdLayout({ ...adLayout, accentColor: hex })}
                        className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                          adLayout.accentColor === hex ? 'border-slate-900 scale-110' : 'border-white'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>

                  {/* Live HTML5 Canvas Poster Preview & Export */}
                  <AdPosterCanvasComposer
                    size={size}
                    layout={adLayout}
                    slugHint={slugHint || adLayout.brandName}
                    onExportedUrl={(url) => {
                      onSelectImage(url, `${adLayout.brandName} - ${adLayout.headlineLine1}`);
                      onClose();
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Prompt + Enhance (shown for Photo styles OR AI_POSTER mode) */}
          {(!isAdDesign || adRenderMode === 'AI_POSTER') && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">
                    4. Mô tả ảnh {isAdDesign ? '(Prompt Thiết kế Quảng cáo 5 tầng)' : '(gõ tiếng Việt ngắn rồi bấm Tối ưu Prompt)'}
                  </label>
                  <button
                    type="button"
                    disabled={enhancing || !prompt.trim()}
                    onClick={handleEnhancePrompt}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                  >
                    {enhancing ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                    {enhancing ? 'Đang tối ưu...' : 'AI Tối ưu Prompt'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ví dụ: Chai serum vitamin C đặt trên bàn đá marble có ánh nắng buổi sáng, phong cách tối giản sang trọng..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">
                  Chữ in trên ảnh <span className="font-normal text-slate-400">(để trống = khóa KHÔNG vẽ chữ / logo giả ở chế độ ảnh chụp)</span>
                </label>
                <input
                  type="text"
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  placeholder="Để trống nếu muốn ảnh sạch không chữ, hoặc nhập chính xác vd: SAVE 20%"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Coins size={13} className="text-amber-500" />
                  <span>Mỗi ảnh trừ theo định mức Credit trên Core Hub (lỗi = 0 credit)</span>
                </div>
                <button
                  type="button"
                  disabled={generating || !prompt.trim()}
                  onClick={() => handleGenerate()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 text-white hover:bg-purple-700 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {generating ? 'Đang vẽ ảnh (~15-20s)...' : result ? 'Tạo ảnh khác' : 'Tạo ảnh AI'}
                </button>
              </div>
            </>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Result Preview + Quick AI Feedback Revise */}
          {result && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-black text-emerald-900">
                  Đã tạo xong ({result.dimensions} · {Math.round(result.sizeBytes / 1024)} KB)
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                  <Coins size={11} className="text-amber-500" />
                  Đã trừ {result.creditsCharged} credit
                  {result.creditsRemaining !== null ? ` · Còn lại ${result.creditsRemaining.toLocaleString()}` : ''}
                </span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.imageUrl}
                alt={result.altText || 'Generated preview'}
                className="w-full max-h-80 object-contain rounded-xl border border-slate-200 bg-white"
              />
              {/* Quick Feedback to Revise Image */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={quickFeedback}
                  onChange={(e) => setQuickFeedback(e.target.value)}
                  placeholder="Chưa ưng ảnh này? Nhập feedback để AI sửa lại (vd: đổi nền tối hơn, làm nổi sản phẩm hơn)..."
                  className="flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                />
                <button
                  type="button"
                  disabled={generating || !quickFeedback.trim()}
                  onClick={() => handleGenerate(quickFeedback)}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <MessageSquarePlus size={13} /> Sửa ảnh theo Feedback
                </button>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectImage(result.imageUrl, result.altText);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Check size={14} /> Dùng ảnh này
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
