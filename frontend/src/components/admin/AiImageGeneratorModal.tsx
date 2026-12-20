'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Image as ImageIcon, X, Wand2, Check, Loader2, Coins } from 'lucide-react';
import { apiClient as api } from '@/lib/api/axios-client';

export type AiImageSize = '1024x1024' | '1536x1024' | '1024x1536';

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

interface AiImageGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  onSelectImage: (imageUrl: string, altText?: string) => void;
  initialIdea?: string;
  slugHint?: string;
  defaultSize?: AiImageSize;
  title?: string;
}

const SIZE_OPTIONS: { value: AiImageSize; label: string; desc: string }[] = [
  { value: '1024x1024', label: 'Vuông 1:1', desc: 'FB / IG / Threads' },
  { value: '1536x1024', label: 'Ngang 3:2', desc: 'Ảnh bìa Blog / Link FB' },
  { value: '1024x1536', label: 'Dọc 2:3', desc: 'IG Dọc / Story / TikTok' },
];

const STYLE_OPTIONS = [
  { value: 'EDITORIAL', label: 'Editorial Lifestyle' },
  { value: 'PRODUCT_STUDIO', label: 'Studio Sản phẩm' },
  { value: 'DEAL_BANNER', label: 'Banner Deal' },
  { value: 'MINIMAL', label: 'Tối giản hiện đại' },
];

const MOOD_OPTIONS = [
  { value: 'BRIGHT', label: 'Sáng tự nhiên' },
  { value: 'WARM', label: 'Ấm áp sang trọng' },
  { value: 'TECH', label: 'Sắc nét hiện đại' },
  { value: 'PASTEL', label: 'Pastel nhẹ nhàng' },
];

export default function AiImageGeneratorModal({
  open,
  onClose,
  onSelectImage,
  initialIdea = '',
  slugHint = '',
  defaultSize = '1024x1024',
  title = 'Tạo ảnh AI chuẩn SEO & Mạng Xã Hội',
}: AiImageGeneratorModalProps) {
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState<AiImageSize>(defaultSize);
  const [style, setStyle] = useState('EDITORIAL');
  const [mood, setMood] = useState('BRIGHT');
  const [overlayText, setOverlayText] = useState('');
  const [enhancing, setEnhancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateImageResp | null>(null);

  useEffect(() => {
    if (open) {
      setPrompt(initialIdea.trim());
      setSize(defaultSize);
      setErrorMsg(null);
      setResult(null);
    }
  }, [open, initialIdea, defaultSize]);

  if (!open) return null;

  async function handleEnhancePrompt() {
    if (!prompt.trim()) {
      setErrorMsg('Vui lòng nhập ý tưởng hoặc tiêu đề bài viết trước.');
      return;
    }
    setEnhancing(true);
    setErrorMsg(null);
    try {
      const res = await api.post('/api/v1/admin/ai/enhance-image-prompt', {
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

  async function handleGenerate() {
    if (!prompt.trim()) {
      setErrorMsg('Vui lòng nhập mô tả ảnh cần tạo.');
      return;
    }
    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await api.post(
        '/api/v1/admin/ai/generate-image',
        {
          prompt: prompt.trim(),
          size,
          style,
          mood,
          overlayText: overlayText.trim(),
          slugHint: slugHint || initialIdea || prompt.trim(),
        },
        { timeout: 110000 }
      );
      const data = res.data?.data as GenerateImageResp | undefined;
      if (!data?.imageUrl) {
        setErrorMsg('Không nhận được URL ảnh từ hệ thống.');
        return;
      }
      setResult(data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(msg || 'Tạo ảnh thất bại — kiểm tra lại cấu hình model IMAGE hoặc credit trên Core Hub.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <ImageIcon size={16} />
            </span>
            <div>
              <h3 className="text-sm font-black text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500">
                Lưu riêng vào MinIO <code className="font-mono text-purple-700">ai-generated/</code> · Nén JPEG 90% sắc nét · Tính vào Credit Core Hub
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
            <label className="text-xs font-bold text-slate-700">1. Chọn tỉ lệ ảnh theo nền tảng</label>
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
                    onClick={() => setStyle(s.value)}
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
                    onClick={() => setMood(m.value)}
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

          {/* Prompt + Enhance */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700">4. Mô tả ảnh (gõ tiếng Việt ngắn rồi bấm Tối ưu Prompt)</label>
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

          {/* Optional Overlay Text */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">
              Chữ in trên ảnh <span className="font-normal text-slate-400">(để trống = khóa KHÔNG vẽ chữ / logo giả)</span>
            </label>
            <input
              type="text"
              value={overlayText}
              onChange={(e) => setOverlayText(e.target.value)}
              placeholder="Để trống nếu muốn ảnh sạch không chữ, hoặc nhập chính xác vd: SAVE 20%"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Coins size={13} className="text-amber-500" />
              <span>Mỗi ảnh trừ theo định mức Credit trên Core Hub (lỗi = 0 credit)</span>
            </div>
            <button
              type="button"
              disabled={generating || !prompt.trim()}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 text-white hover:bg-purple-700 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {generating ? 'Đang vẽ ảnh (~15-20s)...' : result ? 'Tạo ảnh khác' : 'Tạo ảnh AI'}
            </button>
          </div>

          {/* Result Preview */}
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
