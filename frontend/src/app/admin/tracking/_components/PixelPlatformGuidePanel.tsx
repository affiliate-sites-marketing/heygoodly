'use client';

import { BookOpen, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react';

interface PixelGuideDef {
  titleVi: string;
  titleEn: string;
  badgesVi: string[];
  badgesEn: string[];
  highlightsVi: { label: string; value: string }[];
  highlightsEn: { label: string; value: string }[];
  stepsVi: string[];
  stepsEn: string[];
  tipVi: string;
  tipEn: string;
  portalUrl: string;
  portalLabelVi: string;
  portalLabelEn: string;
}

const PIXEL_GUIDES: Record<'META' | 'TIKTOK', PixelGuideDef> = {
  META: {
    titleVi: 'Hướng dẫn lấy Meta Pixel & CAPI Token',
    titleEn: 'Meta Pixel & CAPI Setup Guide',
    badgesVi: ['Browser + Server CAPI', 'Tăng điểm EMQ', 'Tách theo Danh mục'],
    badgesEn: ['Browser + Server CAPI', 'High EMQ Score', 'Category Routing'],
    highlightsVi: [
      { label: '⚡ Click Ads', value: 'ViewContent (0.3s)' },
      { label: '💰 Có đơn', value: 'Purchase S2S' },
      { label: '🌐 Webcake', value: 'Hỗ trợ track.js' },
    ],
    highlightsEn: [
      { label: '⚡ Ad Click', value: 'ViewContent (0.3s)' },
      { label: '💰 Order', value: 'Purchase S2S' },
      { label: '🌐 Landing', value: 'Webcake track.js' },
    ],
    stepsVi: [
      'Lưu ý: Tài khoản quảng cáo cá nhân KHÔNG tạo được mã CAPI — bắt buộc tạo Tập dữ liệu trong BM (Cài đặt doanh nghiệp → Tập dữ liệu và pixel → + Thêm → Đặt tên → Tạo → Chỉ định bạn có quyền Quản lý đầy đủ).',
      'Bấm "Mở trong Trình quản lý sự kiện" (hoặc mở Events Manager và chọn đúng BM ở góc trên phải) → bấm vào Tập dữ liệu vừa tạo → chọn tab "Cài đặt (Settings)".',
      'Copy "ID tập dữ liệu (Dataset ID)" dán vào ô Pixel ID bên trái. Kéo xuống mục "API Chuyển đổi → Thiết lập tiện ích tích hợp trực tiếp" → tích "Thiết lập mà không dùng Dataset Quality API" → bấm "Tạo mã truy cập" → copy chuỗi EAA... dán vào Access Token.',
      'Chọn phạm vi (Toàn site / Theo Danh mục / Theo Brand) → bấm "+ Thêm Pixel" → bấm nút Test trong bảng dưới để kiểm tra HTTP 200 OK (để trống Test Code khi chạy Ads thật).',
    ],
    stepsEn: [
      'Note: Personal ad accounts cannot generate CAPI tokens — create a Dataset inside your Business Portfolio (Business Settings → Datasets & Pixels → + Add → Assign yourself Full Control).',
      'Click "Open in Events Manager" → select the Dataset → open the Settings tab.',
      'Copy Dataset ID into Pixel ID on the left. Under Conversions API → Direct integration → choose "Set up without Dataset Quality API" → click "Generate access token" → paste EAA... into Access Token.',
      'Pick Scope (Global / Category / Brand) → Add Pixel → click Test to verify HTTP 200 OK (leave Test Code empty for live ads).',
    ],
    tipVi: 'Mẹo: Nếu nút "Tạo mã truy cập" bị mờ, kiểm tra góc trên phải Events Manager đã chọn đúng BM (không phải tài khoản cá nhân) và đã chỉ định quyền Quản lý cho bạn chưa.',
    tipEn: 'Tip: If "Generate access token" is disabled, switch the top-right dropdown to your Business Portfolio and ensure you have Full Control on the Dataset.',
    portalUrl: 'https://business.facebook.com/settings/owned-pixels',
    portalLabelVi: 'Tạo Tập dữ liệu trong BM',
    portalLabelEn: 'Open BM Datasets',
  },
  TIKTOK: {
    titleVi: 'Hướng dẫn lấy TikTok Pixel & Events API',
    titleEn: 'TikTok Pixel & EAPI Setup Guide',
    badgesVi: ['TikTok EAPI v1.3', 'Chống mất đơn iOS', 'Tách theo Danh mục'],
    badgesEn: ['TikTok EAPI v1.3', 'iOS Resilient', 'Category Routing'],
    highlightsVi: [
      { label: '⚡ Click Ads', value: 'ViewContent + ttclid' },
      { label: '💰 Có đơn', value: 'CompletePayment' },
      { label: '🌐 Webcake', value: 'Hỗ trợ track.js' },
    ],
    highlightsEn: [
      { label: '⚡ Ad Click', value: 'ViewContent + ttclid' },
      { label: '💰 Order', value: 'CompletePayment' },
      { label: '🌐 Landing', value: 'Webcake track.js' },
    ],
    stepsVi: [
      'Mở TikTok Ads Manager → menu trên chọn "Tools → Events → Web Events" (Quản lý sự kiện Web).',
      'Chọn Pixel bạn đang chạy quảng cáo → copy mã "Pixel ID" dán vào ô Pixel ID bên trái.',
      'Vào tab "Settings" của Pixel đó → kéo xuống mục "Events API" → bấm "Generate Access Token" → copy dán vào ô Access Token.',
      '(Tùy chọn khi Test) Vào tab "Test Events" copy Test Code dán sang bên trái → bấm Thêm Pixel & Test. Khi thấy báo HTTP 200 OK thì xóa trống Test Code để ghi nhận đơn thật.',
    ],
    stepsEn: [
      'Open TikTok Ads Manager → Tools → Events → Web Events.',
      'Select your Pixel → copy Pixel ID into the left form.',
      'Open Settings → Events API → Generate Access Token → paste into Access Token.',
      '(Optional Test) Copy Test Code from Test Events → Add Pixel & Test. Clear Test Code after verifying HTTP 200 OK.',
    ],
    tipVi: 'Hệ thống tự bắt tham số ttclid khi khách bấm quảng cáo TikTok vào link /r/{slug} hoặc Webcake để gửi ngược lên TikTok EAPI chuẩn xác.',
    tipEn: 'Automatically captures ttclid from /r/{slug} or Webcake clicks and sends server-side conversions to TikTok EAPI.',
    portalUrl: 'https://ads.tiktok.com/i18n/events_manager',
    portalLabelVi: 'Mở TikTok Events Manager',
    portalLabelEn: 'Open TikTok Events Manager',
  },
};

interface Props {
  platform: string;
  isVi: boolean;
}

export default function PixelPlatformGuidePanel({ platform, isVi }: Props) {
  const key = (platform || 'META').toUpperCase() === 'TIKTOK' ? 'TIKTOK' : 'META';
  const g = PIXEL_GUIDES[key];
  const steps = isVi ? g.stepsVi : g.stepsEn;
  const badges = isVi ? g.badgesVi : g.badgesEn;
  const highlights = isVi ? g.highlightsVi : g.highlightsEn;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 h-full flex flex-col justify-between">
      <div className="space-y-2.5">
        <div className="pb-2 border-b border-slate-200/80 space-y-1.5">
          <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
            <BookOpen size={14} className="text-indigo-600 shrink-0" />
            {isVi ? g.titleVi : g.titleEn}
          </div>
          <div className="flex flex-wrap gap-1">
            {badges.map((b) => (
              <span
                key={b}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
              >
                <ShieldCheck size={10} /> {b}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          {highlights.map((h) => (
            <div key={h.label} className="p-1.5 rounded-lg bg-white border border-slate-200/80">
              <div className="font-bold text-slate-500">{h.label}</div>
              <div className="font-extrabold text-slate-800 mt-0.5 leading-tight">{h.value}</div>
            </div>
          ))}
        </div>

        <ol className="space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
          {steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="p-2 rounded-lg bg-white border border-slate-200/80 text-[10.5px] text-slate-600 flex items-start gap-1.5">
          <CheckCircle2 size={13} className="shrink-0 mt-0.5 text-emerald-600" />
          <span>{isVi ? g.tipVi : g.tipEn}</span>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5">
        <a
          href={g.portalUrl}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-[11px] font-bold ${
            key === 'TIKTOK' ? 'bg-cyan-700 hover:bg-cyan-800' : 'bg-[#1877F2] hover:opacity-90'
          }`}
        >
          <ExternalLink size={11} /> {isVi ? g.portalLabelVi : g.portalLabelEn}
        </a>
        {key === 'META' && (
          <a
            href="https://eventsmanager.facebook.com/events_manager2/overview"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold"
          >
            <ExternalLink size={11} /> {isVi ? 'Mở Events Manager' : 'Events Manager'}
          </a>
        )}
      </div>
    </div>
  );
}
