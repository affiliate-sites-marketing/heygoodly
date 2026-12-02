'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Check,
  Copy,
  BookOpen,
  Tag,
  ExternalLink,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Rocket,
} from 'lucide-react';
import { copyToClipboard } from '@/lib/utils/clipboard';
import { useAdminI18n } from '@/context/AdminI18nContext';
import {
  GTM_CLASS_GET_COUPON,
  GTM_CLASS_VISIT_PARTNER,
  GTM_EVENT_GET_COUPON,
  GTM_EVENT_VISIT_PARTNER,
} from '@/lib/deals/affiliateAction';

interface GtmEventSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function InlineCopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer active:scale-95 shrink-0 ${
        copied
          ? 'bg-emerald-600 border-emerald-600 text-white'
          : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
      }`}
    >
      <span>{label || value}</span>
      {copied ? <Check size={12} className="stroke-[3]" /> : <Copy size={12} />}
    </button>
  );
}

/**
 * Visual replica of Google Tag Manager's Trigger Configuration screen
 * so marketers can match every field 1-to-1 without confusion.
 */
function GtmTriggerVisualMockup({
  triggerTitle,
  eventName,
  isVi,
}: {
  triggerTitle: string;
  eventName: string;
  isVi: boolean;
}) {
  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-[#f8f9fa] overflow-hidden shadow-xs">
      {/* Fake GTM Top Bar */}
      <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-slate-400 font-bold text-sm">✕</span>
          <span className="font-semibold text-sm text-slate-800 truncate">{triggerTitle}</span>
        </div>
        <span className="px-3.5 py-1 rounded bg-[#1a73e8] text-white text-xs font-bold shadow-2xs">
          {isVi ? 'Lưu' : 'Save'}
        </span>
      </div>

      {/* Fake GTM Card Body */}
      <div className="p-4 sm:p-5">
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
          <div className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-2.5">
            {isVi ? 'Cấu hình điều kiện kích hoạt' : 'Trigger Configuration'}
          </div>

          {/* Trigger Type */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-500 font-medium">
              {isVi ? 'Loại trình kích hoạt' : 'Trigger Type'}
            </div>
            <div className="rounded-lg border border-slate-200 px-3.5 py-2.5 flex items-center gap-2.5 bg-slate-50/60">
              <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                {'<>'}
              </span>
              <span className="text-xs font-bold text-slate-800">
                {isVi ? 'Sự kiện tùy chỉnh (Custom Event)' : 'Custom Event'}
              </span>
            </div>
          </div>

          {/* Event Name + Regex Unchecked */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-[#1a73e8] font-bold">
              {isVi ? 'Tên sự kiện * (Điền chính xác mã dưới đây)' : 'Event name * (Paste exact code below)'}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[210px] rounded-lg border-2 border-[#1a73e8] bg-blue-50/20 px-3 py-2 flex items-center justify-between gap-2">
                <code className="font-mono text-xs sm:text-sm font-black text-slate-900 select-all">
                  {eventName}
                </code>
                <InlineCopyButton value={eventName} label={isVi ? 'Copy mã' : 'Copy'} />
              </div>

              <div className="inline-flex items-center gap-2 text-xs text-slate-600 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg">
                <span className="w-4 h-4 rounded border-2 border-slate-400 bg-white inline-block shrink-0" />
                <span className="font-semibold text-rose-800">
                  {isVi ? 'Sử dụng so khớp regex (BỎ TÍCH)' : 'Use regex matching (LEAVE UNCHECKED)'}
                </span>
              </div>
            </div>
          </div>

          {/* This trigger fires on: All Custom Events */}
          <div className="space-y-2 pt-1">
            <div className="text-[11px] text-slate-500 font-medium">
              {isVi ? 'Trình kích hoạt này kích hoạt trên' : 'This trigger fires on'}
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs">
              <div className="inline-flex items-center gap-2 font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-3 py-1.5 rounded-lg">
                <span className="w-4 h-4 rounded-full border-2 border-[#1a73e8] flex items-center justify-center shrink-0">
                  <span className="w-2 h-2 rounded-full bg-[#1a73e8]" />
                </span>
                <span>{isVi ? 'Tất cả sự kiện tùy chỉnh (CHỌN Ô NÀY)' : 'All Custom Events (SELECT THIS)'}</span>
              </div>

              <div className="inline-flex items-center gap-2 text-slate-400 line-through">
                <span className="w-4 h-4 rounded-full border-2 border-slate-300 inline-block shrink-0" />
                <span>{isVi ? 'Một số sự kiện tùy chỉnh' : 'Some Custom Events'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function GtmEventSetupModal({ isOpen, onClose }: GtmEventSetupModalProps) {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const steps = [
    {
      id: 1 as const,
      shortTitle: isVi ? '1. Sự kiện Lấy Coupon' : '1. Get Coupon Trigger',
      icon: Tag,
    },
    {
      id: 2 as const,
      shortTitle: isVi ? '2. Sự kiện Sang Đối Tác' : '2. Visit Partner Trigger',
      icon: ExternalLink,
    },
    {
      id: 3 as const,
      shortTitle: isVi ? '3. Gắn Thẻ Google Ads' : '3. Google Ads Tag',
      icon: Rocket,
    },
    {
      id: 4 as const,
      shortTitle: isVi ? '4. Bảng Mã & Class Tĩnh' : '4. All Static Codes',
      icon: Layers,
    },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl sm:rounded-3xl max-w-3xl w-full max-h-[92dvh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-brand-primary/25 border border-white/15 flex items-center justify-center shrink-0">
              <BookOpen size={19} className="text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-black text-sm sm:text-base text-white truncate">
                  {isVi
                    ? 'Hướng Dẫn Cài Đặt Sự Kiện Google Tag Manager (GTM)'
                    : 'Step-by-Step GTM Conversion Event Setup Guide'}
                </h2>
                <span className="text-[10px] font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                  {isVi ? 'Cài 1 lần cho mọi Brand' : 'One-Time Setup'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                {isVi
                  ? 'Làm theo đúng hình minh họa từng bước dưới đây rồi bấm Lưu & Xuất bản trong GTM'
                  : 'Match your Google Tag Manager screen to the visual guide below, then Save & Publish'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close guide"
          >
            <X size={17} />
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {steps.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-brand-primary text-white border-brand-primary shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon size={14} />
                <span>{s.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <Sparkles size={16} className="text-brand-primary shrink-0" />
                  <span>
                    {isVi
                      ? 'Bước 1: Tạo Trình kích hoạt cho nút Lấy Coupon (Get Code / Activate Deal)'
                      : 'Step 1: Create Trigger for Coupon Button Clicks (Get Code / Activate Deal)'}
                  </span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isVi
                    ? 'Trong Google Tag Manager, vào menu Trình kích hoạt (Triggers) → bấm Mới (New) → đặt tên tiêu đề là "Get Coupon" và điền giống hệt khung minh họa dưới đây:'
                    : 'In Google Tag Manager, open Triggers → New → name it "Get Coupon" and match the exact fields shown below:'}
                </p>
              </div>

              <GtmTriggerVisualMockup
                triggerTitle="Get Coupon"
                eventName={GTM_EVENT_GET_COUPON}
                isVi={isVi}
              />

              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1 leading-relaxed">
                  <div className="font-black">
                    {isVi ? '3 lưu ý tránh nhầm lẫn phổ biến:' : '3 Common Pitfalls to Avoid:'}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>
                      {isVi ? (
                        <>
                          Ô <strong>Tên sự kiện</strong> phải điền chính xác chữ{' '}
                          <code className="font-mono font-bold">get_coupon_click</code> (không điền chữ "Get Coupon" vào ô này).
                        </>
                      ) : (
                        <>
                          Paste <code className="font-mono font-bold">get_coupon_click</code> directly into <strong>Event name</strong> (not the trigger title).
                        </>
                      )}
                    </li>
                    <li>
                      {isVi
                        ? 'Nhớ BỎ TÍCH ô "Sử dụng so khớp regex".'
                        : 'Leave "Use regex matching" UNCHECKED.'}
                    </li>
                    <li>
                      {isVi
                        ? 'Chọn "Tất cả sự kiện tùy chỉnh" (không cần chọn Một số sự kiện / Click Element vì mã get_coupon_click đã lọc độc quyền cho nút lấy coupon rồi).'
                        : 'Select "All Custom Events" — no extra Click Element filter is needed because get_coupon_click is already exclusive to coupon buttons.'}
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <ExternalLink size={16} className="text-emerald-600 shrink-0" />
                  <span>
                    {isVi
                      ? 'Bước 2: Tạo Trình kích hoạt cho nút Sang Web Đối Tác (Chuyển đổi quan trọng nhất)'
                      : 'Step 2: Create Trigger for Outbound Partner Visits (Primary Conversion)'}
                  </span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isVi
                    ? 'Tiếp tục bấm Mới (New) trong mục Trình kích hoạt → đặt tên là "Visit Partner" và điền giống hệt hình dưới đây. Sự kiện này kích hoạt khi khách bấm nút "Visit Store" / "Get Deal" trong Popup hoặc ở Sidebar để sang trang hãng:'
                    : 'Create a second Trigger named "Visit Partner" matching the fields below. This fires whenever a visitor clicks through to the merchant partner website:'}
                </p>
              </div>

              <GtmTriggerVisualMockup
                triggerTitle="Visit Partner"
                eventName={GTM_EVENT_VISIT_PARTNER}
                isVi={isVi}
              />

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  {isVi ? (
                    <>
                      <strong>Mẹo tối ưu Google Ads:</strong> Nên đặt <strong>Visit Partner</strong> (<code className="font-mono font-bold">visit_partner_click</code>) làm chuyển đổi <em>Chính (Primary)</em> để Google Ads ưu tiên phân phối tới khách thực sự sang trang đối tác mua hàng, còn <strong>Get Coupon</strong> có thể đặt làm chuyển đổi <em>Phụ (Secondary)</em> để theo dõi tỷ lệ mở mã.
                    </>
                  ) : (
                    <>
                      <strong>Google Ads Tip:</strong> Set <strong>Visit Partner</strong> (<code className="font-mono font-bold">visit_partner_click</code>) as your <em>Primary</em> conversion action for Smart Bidding, and <strong>Get Coupon</strong> as <em>Secondary</em> to monitor funnel engagement.
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <Rocket size={16} className="text-brand-primary shrink-0" />
                  <span>
                    {isVi
                      ? 'Bước 3: Gắn Trình kích hoạt vào Thẻ Google Ads & Xuất Bản (Publish)'
                      : 'Step 3: Attach Triggers to Google Ads Conversion Tag & Publish'}
                  </span>
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isVi
                    ? 'Sau khi lưu xong 2 Trình kích hoạt, làm tiếp 4 thao tác ngắn dưới đây để hoàn tất:'
                    : 'Once both Triggers are saved, complete these 4 quick steps in GTM:'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                  <div className="font-black text-slate-900">
                    {isVi ? '1. Đảm bảo đã điền GTM ID trên Web' : '1. Save GTM Container ID in Admin'}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {isVi
                      ? 'Copy mã GTM-XXXXXXX trên góc phải GTM dán vào ô "Google Tag Manager Container ID" ngay tại trang Cấu hình này rồi bấm Lưu Cấu Hình.'
                      : 'Paste your GTM-XXXXXXX ID into the Google Tag Manager field on this Settings page and click Save.'}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                  <div className="font-black text-slate-900">
                    {isVi ? '2. Tạo thẻ Trình liên kết chuyển đổi' : '2. Add Conversion Linker Tag'}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {isVi
                      ? 'Trong GTM vào Thẻ (Tags) → Mới → chọn "Trình liên kết chuyển đổi" (Conversion Linker) → Kích hoạt trên All Pages (chỉ cần tạo 1 lần cho toàn container).'
                      : 'In GTM go to Tags → New → "Conversion Linker" → Trigger on All Pages (required once per GTM container).'}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5">
                  <div className="font-black text-slate-900">
                    {isVi ? '3. Tạo thẻ Chuyển đổi Google Ads' : '3. Create Google Ads Conversion Tag'}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {isVi
                      ? 'Vào Thẻ (Tags) → Mới → "Theo dõi lượt chuyển đổi trên Google Ads", điền ID chuyển đổi & Nhãn chuyển đổi lấy từ Google Ads → mục Kích hoạt bên dưới chọn "Visit Partner" (hoặc "Get Coupon") → Lưu.'
                      : 'Go to Tags → New → "Google Ads Conversion Tracking", enter Conversion ID & Label from Google Ads, select your "Visit Partner" (or "Get Coupon") Trigger, and Save.'}
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5">
                  <div className="font-black text-emerald-950">
                    {isVi ? '4. Xem trước (Test) & Xuất bản (Publish)' : '4. Preview Test & Submit / Publish'}
                  </div>
                  <p className="text-emerald-900 leading-relaxed">
                    {isVi
                      ? 'Bấm "Xem trước" (Preview) để mở Tag Assistant test thử click ngoài trang Store. Khi thấy thẻ đã báo Succeeded (Fired), quay lại GTM bấm nút xanh "Gửi" (Submit) → "Xuất bản" (Publish)!'
                      : 'Click "Preview" to verify firing in Tag Assistant on any public Store page, then click "Submit" → "Publish" in GTM to go live!'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  {isVi
                    ? 'Bảng Tổng Hợp Tất Cả Mã Tĩnh & Biến DataLayer'
                    : 'Complete Static Identifiers & DataLayer Reference'}
                </h3>
                <p className="text-xs text-slate-500">
                  {isVi
                    ? 'Tự động áp dụng cho toàn bộ Store & Offer hiện tại lẫn tạo mới sau này (tách biệt độc quyền 100%, tự động loại trừ /admin):'
                    : 'Automatically active across all current and future Stores & Offers (100% exclusive selectors, /admin excluded):'}
                </p>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-3">{isVi ? 'Hành vi' : 'Action'}</th>
                      <th className="py-2.5 px-3">{isVi ? 'Custom Event (Khuyên dùng)' : 'Custom Event'}</th>
                      <th className="py-2.5 px-3">{isVi ? 'Click Classes (Dự phòng)' : 'Click Classes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 px-3 font-bold text-slate-800">
                        {isVi ? 'Bấm nút Lấy mã / Mở Popup Coupon' : 'Click Get Code / Activate Deal'}
                      </td>
                      <td className="py-3 px-3">
                        <InlineCopyButton value={GTM_EVENT_GET_COUPON} />
                      </td>
                      <td className="py-3 px-3">
                        <InlineCopyButton value={GTM_CLASS_GET_COUPON} />
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3 font-bold text-slate-800">
                        {isVi ? 'Bấm nút Sang trang Đối tác (Visit Store)' : 'Click Visit Partner Site (Outbound)'}
                      </td>
                      <td className="py-3 px-3">
                        <InlineCopyButton value={GTM_EVENT_VISIT_PARTNER} />
                      </td>
                      <td className="py-3 px-3">
                        <InlineCopyButton value={GTM_CLASS_VISIT_PARTNER} />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev))}
            disabled={step === 1}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition"
          >
            <ChevronLeft size={14} />
            <span>{isVi ? 'Bước trước' : 'Previous'}</span>
          </button>

          <div className="text-[11px] font-bold text-slate-400">
            {isVi ? `Bước ${step} / 4` : `Step ${step} of 4`}
          </div>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => ((prev + 1) as 1 | 2 | 3 | 4))}
              className="px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition"
            >
              <span>{isVi ? 'Bước tiếp theo' : 'Next Step'}</span>
              <ChevronRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition"
            >
              <Check size={14} />
              <span>{isVi ? 'Đã hiểu, đóng hướng dẫn' : 'Done'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
