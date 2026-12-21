'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Rocket,
  Bot,
  Share2,
  Activity,
  ShieldCheck,
  HelpCircle,
  Search,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileSpreadsheet,
  Wrench,
  Smartphone,
  Link2,
  ChevronDown,
  ChevronUp,
  Layers,
  Coins,
  Globe,
  Clock,
  Zap,
} from 'lucide-react';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { SITE_NAME } from '@/constants/site';

interface GuideSectionMeta {
  id: string;
  badge: string;
  titleVi: string;
  titleEn: string;
  keywords: string;
  Icon: typeof Rocket;
  colorCls: string;
  href?: string;
}

const SECTIONS: GuideSectionMeta[] = [
  {
    id: 'quickstart',
    badge: '01',
    titleVi: 'Bắt đầu nhanh (5 phút)',
    titleEn: 'Quick Start (5-Min Setup)',
    keywords: 'quick start bắt đầu nhanh quy trình tổng quan brand review social ads',
    Icon: Zap,
    colorCls: 'bg-indigo-50 text-indigo-600 border-indigo-200',
    href: '/admin/dashboard',
  },
  {
    id: 'ai-automation',
    badge: '02',
    titleVi: 'AI Viết bài & Import Excel 1-Click',
    titleEn: 'AI Content & 1-Click Excel Batch',
    keywords: 'ai automation viết review import excel csv google sheet coupon credit social tự động',
    Icon: Rocket,
    colorCls: 'bg-blue-50 text-blue-600 border-blue-200',
    href: '/admin/ai-automation',
  },
  {
    id: 'ai-chat-cowork',
    badge: '03',
    titleVi: 'Trợ lý AI: Chat AI vs Cowork',
    titleEn: 'AI Assistant: Chat AI vs Cowork',
    keywords: 'chat ai cowork pro agent tools lệnh nhanh slash /help /health-score /revenue-gaps /store-audit /create-review /audit-seo /clean-coupons /social-post /analytics artifacts ngôn ngữ vi en vision dán ảnh',
    Icon: Bot,
    colorCls: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    href: '/admin/ai-chat',
  },
  {
    id: 'social-hub',
    badge: '04',
    titleVi: 'Mạng Xã Hội & Auto-Comment',
    titleEn: 'Social Hub & Auto-Comment',
    keywords: 'social facebook instagram threads tiktok bình luận comment auto reply điện thoại preview lịch đăng timeline danh sách chống trùng',
    Icon: Share2,
    colorCls: 'bg-cyan-50 text-cyan-600 border-cyan-200',
    href: '/admin/social',
  },
  {
    id: 'ads-tracking',
    badge: '05',
    titleVi: 'Quảng cáo, Meta CAPI & Redirect',
    titleEn: 'Ads Tracking, CAPI & Redirects',
    keywords: 'tracking quảng cáo meta facebook tiktok pixel capi eapi postback impact cj shareasale redirect /r/ /go/ purchase emq',
    Icon: Activity,
    colorCls: 'bg-violet-50 text-violet-600 border-violet-200',
    href: '/admin/tracking',
  },
  {
    id: 'cms-security',
    badge: '06',
    titleVi: 'Quản lý CMS, Phân quyền & 2FA',
    titleEn: 'CMS Catalog, RBAC & 2FA Security',
    keywords: 'store offer coupon bài viết seo media minio rbac phân quyền nhân viên 2fa audit log',
    Icon: ShieldCheck,
    colorCls: 'bg-amber-50 text-amber-600 border-amber-200',
    href: '/admin/roles',
  },
  {
    id: 'faq',
    badge: '07',
    titleVi: 'Xử lý lỗi & Câu hỏi thường gặp',
    titleEn: 'Troubleshooting & FAQ',
    keywords: 'lỗi faq credit hết capi không lên chuyển đổi test event code postiz token google sheet',
    Icon: HelpCircle,
    colorCls: 'bg-rose-50 text-rose-600 border-rose-200',
  },
];

export default function AdminUserGuidePage() {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState('quickstart');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [postizPlatformTab, setPostizPlatformTab] = useState<'facebook' | 'instagram' | 'threads' | 'tiktok' | 'x' | 'pinterest'>('facebook');

  const visibleSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      (s) =>
        s.titleVi.toLowerCase().includes(q) ||
        s.titleEn.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q)
    );
  }, [search]);

  const isVisible = (id: string) => visibleSections.some((s) => s.id === id);

  const jumpTo = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(`guide-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const faqItems = isVi
    ? [
        {
          q: 'Tại sao đã test CAPI báo OK (HTTP 200) nhưng Facebook Ads Manager chưa thấy lên chuyển đổi thật?',
          a: 'Kiểm tra 2 điểm: (1) Trong Tab 2 (Cấu hình Pixel), bạn đã XÓA TRỐNG ô "Test Event Code" chưa? Nếu vẫn để mã Test, Meta chỉ hiện trong mục Test Events chứ không tính vào báo cáo Ads Manager thật. (2) Đơn hàng Postback phải ở trạng thái APPROVED mới bắn sự kiện Purchase (đơn PENDING chỉ lưu chờ).',
        },
        {
          q: 'Có cần tạo Custom Event riêng cho từng Brand trên Facebook Ads không?',
          a: 'KHÔNG cần. Bạn nên dùng luôn sự kiện chuẩn Purchase mặc định cho toàn bộ Pixel để AI của Meta/TikTok gom đủ dữ liệu và thoát Learning Phase nhanh nhất. Mỗi sự kiện Purchase đã kèm sẵn hoa hồng (value), tiền tệ (USD) và URL chứa tên Brand. Nếu muốn tách báo cáo theo từng Brand, chỉ cần tạo Custom Conversion trên Meta lọc theo URL chứa "/r/ten-brand" hoặc "/go/ten-brand".',
        },
        {
          q: 'Luồng A (/r/ten-brand) và Luồng B (/stores/ten-brand) khác nhau thế nào?',
          a: 'Luồng A (/r/ten-brand) là link trung gian Smart Bridge 0.3s: khách bấm quảng cáo sẽ nạp nhanh Browser Pixel (_fbp + ViewContent), lưu click_id nhận Postback rồi nhảy thẳng sang web Brand. Luồng B (/stores/ten-brand) đưa khách vào trang Store/Mã giảm giá trên web bạn trước, sau đó khi khách bấm lấy mã mới chuyển sang Brand. Nên chạy song song 2 nhóm Ads để so sánh ROAS.',
        },
        {
          q: 'Import file Google Sheet báo lỗi không đọc được?',
          a: 'Hãy mở Google Sheet → bấm Chia sẻ (Share) → chọn "Bất kỳ ai có đường liên kết → Người xem (Anyone with the link → Viewer)", sau đó copy link dán vào ô Option A.',
        },
        {
          q: 'Làm sao để ra lệnh cho AI bằng tiếng Việt nhưng AI vẫn viết bài Review bằng tiếng Anh?',
          a: 'Trong trang Trợ lý AI (/admin/ai-chat), nhìn lên góc trên bên phải có nút ngôn ngữ 🌐 [Auto | VI | EN]. Chọn "EN" — từ lúc đó bạn có thể chat/ra lệnh bằng tiếng Việt thoải mái, AI & Cowork vẫn tự động viết bài Review, Meta SEO và Caption Social bằng tiếng Anh chuẩn bản ngữ.',
        },
        {
          q: 'Tôi đặt nhiều bài Social cùng khung giờ (hoặc import file Excel 10 Brand × 3 bài Social) có bị đăng đè lên nhau không?',
          a: 'Không bao giờ bị trùng. Hệ thống tự động kiểm tra lịch đã đặt (±30 phút) trong PostgreSQL — nếu khung giờ 09:00 hôm nay đã có bài, hệ thống tự đẩy sang khung giờ trống tiếp theo (13:00, 20:00) hoặc tự động sang 09:00 ngày hôm sau.',
        },
        {
          q: 'Ví Credit AI dùng chung cho những tính năng nào? Hết Credit thì sao?',
          a: 'Ví Credit dùng chung 1 ví duy nhất cho cả "AI Viết Bài & Automation" lẫn "Trợ lý AI (Chat AI & Cowork)". Khi hết Credit, các job đang chạy sẽ tạm dừng an toàn (PAUSED_OUT_OF_CREDITS) không mất dữ liệu; bạn chỉ cần nạp thêm gói Credit tại Tab 3 của trang AI Viết Bài & Credit rồi bấm Chạy lại.',
        },
        {
          q: 'Kênh Facebook / Instagram / Threads / TikTok báo hết hạn (EXPIRED) thì xử lý thế nào?',
          a: 'Vào Mạng Xã Hội (/admin/social) → Tab 3 (Kênh & Cài đặt) → bấm nút "Kết nối Kênh" cạnh App tương ứng để cấp quyền lại trong 5 giây. (Riêng Facebook Page Token là vĩnh viễn; IG Standalone, Threads & TikTok được hệ thống tự gia hạn ngầm mỗi 12 giờ).',
        },
      ]
    : [
        {
          q: 'CAPI Test returned HTTP 200 OK, why are live conversions not showing in Meta Ads Manager?',
          a: 'Check 2 things: (1) Clear the "Test Event Code" field in Tab 2 (Pixel Setup) once testing is done — leaving a test code routes events to Test Events only. (2) S2S Postbacks only fire Purchase when status is APPROVED (PENDING orders are stored awaiting approval).',
        },
        {
          q: 'Do I need separate Custom Events per Brand in Meta/TikTok Ads?',
          a: 'No. Always optimize on the standard Purchase event so Meta/TikTok exit the Learning Phase faster. Each Purchase already includes payout value, currency, and brand URL. To segment reporting per brand, create a Custom Conversion filtering URL contains "/r/brand-slug" or "/go/brand-slug".',
        },
        {
          q: 'What is the difference between Flow A (/r/slug) and Flow B (/stores/slug)?',
          a: 'Flow A (/r/slug) is a 0.3s Smart Bridge that fires Browser Pixel (_fbp + ViewContent), records S2S click_id for Postback, and redirects straight to the Brand website. Flow B (/stores/slug) lands visitors on your Store/Coupons page first. Run both in parallel to compare ROAS.',
        },
        {
          q: 'Google Sheet import says it cannot read the spreadsheet?',
          a: 'Open your Google Sheet → Share → set General Access to "Anyone with the link → Viewer", then paste the URL into Option A.',
        },
        {
          q: 'How can I prompt AI in Vietnamese while having it write English reviews?',
          a: 'In AI Assistant (/admin/ai-chat), toggle the 🌐 [Auto | VI | EN] language switch in the top-right bar to "EN". You can prompt in Vietnamese and AI/Cowork will output native English articles, SEO metadata, and social captions.',
        },
        {
          q: 'Will batch-creating 10 Brands × 3 Social posts cause schedule collisions?',
          a: 'Never. The scheduler checks existing posts within ±30 minutes in PostgreSQL and automatically spaces each post into the next free slot or rolls to the same slot on the next day.',
        },
        {
          q: 'What does the AI Credit Wallet cover, and what happens when credits run out?',
          a: 'One unified Credit Wallet powers both AI Automation and AI Assistant (Chat AI & Cowork). If balance reaches 0, queued jobs pause safely (PAUSED_OUT_OF_CREDITS) with zero data loss until you top up.',
        },
        {
          q: 'A social channel shows EXPIRED — how do I reconnect?',
          a: 'Go to Social Hub (/admin/social) → Tab 3 → click "Connect Channel" on the matching Direct App to re-authorize in 5 seconds.',
        },
      ];

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        icon={BookOpen}
        title={isVi ? `Hướng Dẫn Sử Dụng ${SITE_NAME} CMS` : `${SITE_NAME} CMS User Manual`}
        badge={isVi ? 'Tài liệu chi tiết A → Z' : 'Complete A → Z Guide'}
        description={
          isVi
            ? 'Cẩm nang vận hành trọn gói: AI Viết bài & Import Excel 1 chạm, Trợ lý Chat AI & Cowork 10 công cụ, Mạng Xã Hội Direct Multi-App & Auto-Comment, và Chạy Ads Meta CAPI / Link Redirect /r/.'
            : 'Complete operations handbook: 1-Click AI Content & Excel Batch, Chat AI & 10-Tool Cowork Agent, Direct Multi-App Social & Auto-Comment, and Meta CAPI / Redirect Links.'
        }
      >
        <div className="relative w-full sm:w-72">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isVi ? 'Tìm nhanh: pixel, cowork, excel, social...' : 'Quick search: pixel, cowork, excel...'}
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
          />
        </div>
      </AdminPageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sticky Left Table of Contents */}
        <aside className="lg:col-span-3 lg:sticky lg:top-6 bg-white border border-slate-200 rounded-2xl p-3 space-y-1.5 shadow-2xs">
          <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
            {isVi ? 'Mục lục hướng dẫn' : 'Table of Contents'}
          </div>
          {SECTIONS.map((s) => {
            const Icon = s.Icon;
            const active = activeId === s.id;
            const matched = isVisible(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => jumpTo(s.id)}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-brand-primary text-white shadow-xs'
                    : matched
                      ? 'text-slate-700 hover:bg-slate-100'
                      : 'text-slate-400 opacity-50'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : s.colorCls
                  }`}
                >
                  <Icon size={13} />
                </span>
                <span className="truncate">{isVi ? s.titleVi : s.titleEn}</span>
              </button>
            );
          })}

          <div className="pt-2 mt-2 border-t border-slate-100 px-2.5 space-y-1.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              {isVi ? 'Lối tắt nhanh' : 'Quick Links'}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'AI Viết Bài', href: '/admin/ai-automation' },
                { label: 'Chat & Cowork', href: '/admin/ai-chat' },
                { label: 'Social Hub', href: '/admin/social' },
                { label: 'Ads Tracking', href: '/admin/tracking' },
              ].map((lnk) => (
                <Link
                  key={lnk.href}
                  href={lnk.href}
                  className="px-2 py-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-[11px] font-bold text-slate-700 hover:text-indigo-700 text-center transition"
                >
                  {lnk.label}
                </Link>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Detailed Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* ==================== 01. QUICK START ==================== */}
          {isVisible('quickstart') && (
            <section id="guide-quickstart" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-2xs scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
                    <Zap size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                      {isVi ? 'Chương 01 · Tổng quan' : 'Chapter 01 · Overview'}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">
                      {isVi ? 'Bắt đầu nhanh trong 5 phút (Quy trình chuẩn A → Z)' : '5-Minute Quick Start Workflow'}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold hover:bg-indigo-100"
                >
                  <span>{isVi ? 'Mở Dashboard' : 'Open Dashboard'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                {isVi
                  ? `${SITE_NAME} CMS được thiết kế theo dây chuyền khép kín cho Affiliate Marketing: chỉ cần nhập tên Brand hoặc tải lên 1 file Excel, hệ thống sẽ tự nghiên cứu sản phẩm, tạo trang Thương hiệu + Mã giảm giá + Bài Review chuẩn SEO, tự rải bài lên 4 mạng xã hội và theo dõi đơn hàng bắn chuyển đổi Purchase ngược về Facebook / TikTok Ads.`
                  : `${SITE_NAME} CMS provides an end-to-end Affiliate Marketing pipeline: upload a Brand or Excel sheet, let AI generate the Store, verified Coupons, SEO Review, and multi-platform Social queue, then drive Ads with S2S Postback & Meta/TikTok CAPI tracking.`}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {[
                  {
                    step: 'Bước 1',
                    title: isVi ? 'Tạo nội dung AI' : 'Generate AI Content',
                    desc: isVi
                      ? 'Vào AI Viết Bài → nhập Brand hoặc Import Excel để tạo Store + Review + Coupon + bài Social.'
                      : 'Use AI Content or Excel Batch to create Store + Review + Coupons + Social queue.',
                    href: '/admin/ai-automation',
                  },
                  {
                    step: 'Bước 2',
                    title: isVi ? 'Duyệt & Tối ưu Cowork' : 'Audit with Cowork',
                    desc: isVi
                      ? 'Mở Trợ lý AI → tab Cowork để quét & tự sửa Meta SEO, tắt Coupon hết hạn và duyệt đăng bài.'
                      : 'Open AI Assistant → Cowork tab to auto-fix SEO, clean expired deals, and publish drafts.',
                    href: '/admin/ai-chat',
                  },
                  {
                    step: 'Bước 3',
                    title: isVi ? 'Lên lịch Mạng Xã Hội' : 'Schedule Social Hub',
                    desc: isVi
                      ? 'Kết nối trực tiếp đa App (FB, IG, Threads, TikTok), xem trước điện thoại & Auto-Reply bình luận.'
                      : 'Direct Multi-App connect (FB, IG, Threads, TikTok), mobile previews & keyword Auto-Reply comments.',
                    href: '/admin/social',
                  },
                  {
                    step: 'Bước 4',
                    title: isVi ? 'Gắn Pixel & Bơm Ads' : 'Connect Pixel & Run Ads',
                    desc: isVi
                      ? 'Gắn Meta/TikTok Pixel, dán Postback, copy link Redirect /r/{slug} để chạy Ads tối ưu Purchase.'
                      : 'Add Meta/TikTok Pixel, paste Postback URL, and copy /r/{slug} redirect links for Ads.',
                    href: '/admin/tracking',
                  },
                ].map((item, i) => (
                  <Link
                    key={i}
                    href={item.href}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-brand-primary/40 hover:shadow-xs transition space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-md bg-brand-primary text-white text-[10px] font-black uppercase">
                        {item.step}
                      </span>
                      <ArrowRight size={13} className="text-slate-400 group-hover:text-brand-primary transition" />
                    </div>
                    <div className="text-xs font-black text-slate-900">{item.title}</div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{item.desc}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* ==================== 02. AI AUTOMATION & EXCEL 1-CLICK ==================== */}
          {isVisible('ai-automation') && (
            <section id="guide-ai-automation" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-2xs scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center">
                    <Rocket size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-600">
                      {isVi ? 'Chương 02 · Sản xuất nội dung tự động' : 'Chapter 02 · AI Content Engine'}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">
                      {isVi ? 'AI Viết Bài, Tạo Coupon & Import Excel 1-Click' : 'AI Reviews, Coupons & 1-Click Excel Batch'}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/admin/ai-automation"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold hover:bg-blue-100"
                >
                  <span>{isVi ? 'Mở AI Viết Bài' : 'Open AI Content'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-blue-600" />
                    {isVi ? '1. Viết Review 1 Brand' : '1. Single Brand Review'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-600">
                    <li>• {isVi ? 'Chọn 1 trong 3 nút Preset 1 chạm (⚡ Autopilot · 📝 Nháp kiểm duyệt · 🎯 Thuần SEO Web) — hệ thống tự ghi nhớ cho các lần sau.' : 'Pick a 1-Click Preset (⚡ Autopilot · 📝 Draft Review · 🎯 SEO Web Only) — auto-remembered across sessions.'}</li>
                    <li>• {isVi ? 'Chỉ cần nhập Tên Brand + Link Affiliate (từ khóa SEO để trống AI tự nghiên cứu 1 Primary + 6–10 LSI, hoặc bấm "✨ AI Gợi ý Từ khóa SEO").' : 'Enter Brand Name + Affiliate URL (leave keyword blank for AI auto-research, or click "AI Suggest Keywords").'}</li>
                    <li>• {isVi ? 'Bài tạo ra chuẩn Google SEO 2026 + CRO: tự điền Meta Title/Desc/Keywords, SEO Slug ngắn, Rating, FAQPage Schema, ảnh SEO gắn link Affiliate tùy bài & chấm điểm SEO /100.' : 'Outputs Google SEO 2026 + CRO: Meta Title/Desc/Keywords, clean SEO slug, Rating, FAQPage Schema, optional linked SEO images & 0-100 SEO Score.'}</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <FileSpreadsheet size={14} className="text-emerald-600" />
                    {isVi ? '2. Chạy Hàng Loạt (Excel 3 Sheet / Sheet)' : '2. 3-Sheet Excel / Google Sheet Batch'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-600">
                    <li>• {isVi ? 'Tải file mẫu .xlsx 3 Sheet (Brands & Offers 6 cột siêu gọn chỉ bắt buộc A+B, Huong_Dan chi tiết, Categories_List nuôi Dropdown Category thật từ DB).' : 'Download 3-Sheet .xlsx template (lean 6-col input, in-file Guide, live DB Categories dropdown + Date/URL validation).'}</li>
                    <li>• {isVi ? '1 ô Coupon Codes nhập nhiều mã (vd: SAVE20, VIP20, NEW20, PRO20) tự tách thành 4 Offer riêng bật Verified; để trống ngày hết hạn = vô thời hạn; dòng dưới để trống tên Store tự gom vào Store trên.' : 'Multi-code cells (e.g. SAVE20, VIP20, NEW20, PRO20) auto-split into 4 Verified Offers; blank Expire Date = ongoing; blank Store Name inherits row above.'}</li>
                    <li>• {isVi ? 'Chống trùng 2 lớp (Store theo slug/domain, Offer theo mã/tên) + nút 1-click "Chỉ chạy Brand chưa có bài Review".' : '2-layer dedup (Store by slug/domain, Offer by code/name) + 1-click "Only Brands Without Review" filter.'}</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                  <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                    <Share2 size={14} className="text-emerald-600" />
                    {isVi ? '3. Tự động tạo bài Social & Chọn kênh MXH' : '3. Auto-Social & Channel Picker'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-700">
                    <li>• {isVi ? 'Tích chọn "Tự động tạo bài Social luôn" (áp dụng cho cả bài lẻ, Xào tin & lô Excel) và bấm chọn trực tiếp các kênh MXH cần đăng.' : 'Enable "Auto-create Social posts" and toggle exact social channels per job or Excel batch.'}</li>
                    <li>• {isVi ? 'Chọn số bài Social / 1 Review (1 · 2 · 3 · 5 bài) + Văn phong + Lịch đăng.' : 'Pick 1/2/3/5 Social posts per review + angle + schedule mode.'}</li>
                    <li>• {isVi ? 'AI gộp 1 lần gọi duy nhất (tiết kiệm 40–50% Credit) để sinh N biến thể Hook hoàn toàn khác nhau, lồng từ khóa SEO và tự rải khung giờ trống!' : 'Single-shot batch AI (40-50% fewer credits) creates N distinct hooks with Social Search SEO in collision-free slots.'}</li>
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-2.5 text-xs text-slate-700">
                <Coins size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-900">{isVi ? 'Mẹo tiết kiệm & Quản lý Credit:' : 'Credit Wallet Tip:'}</strong>{' '}
                  {isVi
                    ? 'Trước khi chạy hàng loạt, hệ thống luôn hiển thị bảng ước tính Credit và báo trước Brand/Coupon bị trùng. Bạn có thể tùy chỉnh giọng văn mặc định (ChatGPT / Claude style) và số ảnh/bài ở Tab 4 (Cài Đặt Giọng Văn).'
                    : 'Before running a batch, the preview estimates total Credits and flags duplicate brands/coupons. Customize default voice presets and images/post in Tab 4.'}
                </div>
              </div>
            </section>
          )}

          {/* ==================== 03. CHAT AI VS COWORK ==================== */}
          {isVisible('ai-chat-cowork') && (
            <section id="guide-ai-chat-cowork" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-2xs scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
                    <Bot size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600">
                      {isVi ? 'Chương 03 · Trợ lý thông minh' : 'Chapter 03 · AI Workspace'}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">
                      {isVi ? 'Trợ lý AI: Phân biệt Chat AI & Cowork (CMS Agent)' : 'AI Assistant: Chat AI vs Cowork (CMS Agent)'}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/admin/ai-chat"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-100"
                >
                  <span>{isVi ? 'Mở Trợ lý AI' : 'Open AI Assistant'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px]">TAB 1</span>
                    <span>Chat AI — {isVi ? 'Hỏi đáp & Biên tập nhanh' : 'Fast Q&A & Copywriting'}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isVi
                      ? 'Dùng để brainstorm ý tưởng, lên dàn ý Review, tạo 5 tiêu đề CTR cao, so sánh sản phẩm, dịch EN ↔ VI, tóm tắt URL hoặc ảnh đính kèm. Chế độ này KHÔNG đụng vào dữ liệu CMS.'
                      : 'Ideal for brainstorming, outlines, high-CTR titles, comparisons, EN ↔ VI translation, and URL/image summaries. Read-only — never modifies CMS records.'}
                  </p>
                  <div className="text-[11px] text-slate-600 space-y-1">
                    <div>• {isVi ? 'Chọn 5 vai trò chuyên sâu (Tổng hợp, Review, SEO, Tin tức, Dịch thuật).' : 'Pick from 5 specialized personas (General, Review, SEO, News, Translator).'}</div>
                    <div>• {isVi ? 'Bấm "Mở & Điền vào Form Tạo Bài Viết" dưới câu trả lời để đưa thẳng vào trình soạn thảo.' : 'Click "Fill into Post Editor" under any reply to import it as a draft.'}</div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-black text-emerald-900">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px]">TAB 2</span>
                    <span>Cowork Pro — {isVi ? 'Chuyên gia phân tích & Thực thi thật trên CMS' : 'Pro Growth Strategist & Live CMS Agent'}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {isVi
                      ? 'Tự nạp Website DNA (số liệu sống của web), sở hữu 14 công cụ thao tác trực tiếp PostgreSQL, đọc được ảnh chụp màn hình (dán Ctrl+V / Cmd+V) & file CSV/TXT, hiển thị Timeline từng bước và trả thẻ kết quả sang cột Artifacts.'
                      : 'Auto-injects live Website DNA, runs 14 PostgreSQL tools, analyzes pasted screenshots (Ctrl+V / Cmd+V) & CSV/TXT files, logs every step, and populates the Artifacts panel.'}
                  </p>
                  <div className="text-[11px] text-slate-700 space-y-1">
                    <div>• {isVi ? 'Gõ "/" để chọn nhanh lệnh dạng thẻ màu (/create-review, /audit-seo, /analytics, /inquiries...).' : 'Type "/" for color-coded command pills (/create-review, /audit-seo, /analytics...).'}</div>
                    <div>• {isVi ? 'Dùng nút 🌐 [Auto | VI | EN] ở góc phải để ép AI viết bài tiếng Anh kể cả khi bạn ra lệnh tiếng Việt.' : 'Use 🌐 [Auto | VI | EN] in the top bar to force English or Vietnamese output.'}</div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Wrench size={14} className="text-emerald-600" />
                  {isVi ? '14 Công cụ thực thi & Chẩn đoán thật của Cowork Pro:' : '14 Live CMS & Diagnostic Tools Powered by Cowork Pro:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px] text-slate-700">
                  {(isVi
                    ? [
                        '1. Website DNA + Chấm điểm Sức khỏe Website (/100) 4 trụ cột',
                        '2. Tìm điểm rò rỉ doanh thu Affiliate & lỗ hổng Chuyên mục',
                        '3. Soi sâu 1 Brand & Phân tích hiệu suất Ads CAPI / Social ROAS',
                        '4. Đọc ảnh chụp (Ctrl+V / tải ảnh) & phân tích file CSV / TXT',
                        '5. Tự viết & lưu bài Review Nháp chuẩn SEO vào PostgreSQL',
                        '6. Quét bài viết thiếu Meta Title / Description / Ảnh',
                        '7. Tự động điền & lưu lại Meta SEO chuẩn vào DB',
                        '8. Duyệt & Xuất bản bài Nháp 1-click từ Artifacts',
                        '9. Quét & tự động tắt toàn bộ Coupon đã hết hạn',
                        '10. Lấy thống kê CMS + Top Store + Deal hết hạn 72h',
                        '11. Tìm Brand nhiều traffic chưa có bài Review',
                        '12. Tạo & lưu mã giảm giá / Offer mới cho Brand',
                        '13. Tạo bài Social từ bài Review vào hàng chờ MXH',
                        '14. Đọc hộp thư liên hệ chưa xem & soạn email trả lời',
                      ]
                    : [
                        '1. Website DNA + 100-Point Website Health Audit (4 pillars)',
                        '2. Detect Affiliate Revenue Leaks & Category Gaps',
                        '3. Deep-Dive Store Audit & Ads CAPI / Social ROAS Diagnosis',
                        '4. Vision Screenshot Analysis (Ctrl+V) & CSV/TXT Parsing',
                        '5. Auto-write & save Review Drafts into PostgreSQL',
                        '6. Audit posts missing Meta Title / Description / Image',
                        '7. Auto-fix & persist optimized SEO metadata',
                        '8. 1-click Publish approved Drafts from Artifacts',
                        '9. Auto-deactivate expired Coupons / Offers',
                        '10. Live CMS Analytics + Top Stores + 72h Expiring Deals',
                        '11. Discover high-traffic unreviewed Stores',
                        '12. Create & persist new Store Offers / Promo Codes',
                        '13. Queue Social Hub posts from existing Reviews',
                        '14. Summarize unread customer inquiries & draft replies',
                      ]
                  ).map((item, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Slash Commands Usage Guide & Reference Table */}
              <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-indigo-900">
                    {isVi ? 'Hướng dẫn sử dụng Lệnh Nhanh (/) — Tìm kiếm & Chạy 1 chạm' : 'Quick Slash Commands (/) — Search & 1-Tap Execution'}
                  </div>
                  <span className="text-[10px] font-bold text-indigo-700 bg-white border border-indigo-200 px-2 py-0.5 rounded-full">
                    {isVi ? 'Gõ "/" hoặc bấm nút Lệnh nhanh (/)' : 'Type "/" or click Slash Prompts button'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] text-slate-700">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <strong className="text-indigo-700">1. {isVi ? 'Mở & Tìm lệnh:' : 'Open & Search:'}</strong>{' '}
                    {isVi
                      ? 'Gõ "/" hoặc bấm nút Lệnh nhanh → gõ từ khóa không dấu (vd: seo, coupon, suc khoe, help) để lọc tức thì.'
                      : 'Type "/" or click the Slash button → search any keyword (e.g. seo, coupon, health, help).'}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <strong className="text-emerald-700">2. {isVi ? 'Chọn thẻ pill màu:' : 'Pick Color Pill:'}</strong>{' '}
                    {isVi
                      ? 'Lệnh Cowork hiện thẻ xanh lá (tự bật Cowork Pro), Chat AI thẻ xanh tím, Hướng dẫn thẻ vàng cam — không làm rối ô nhập.'
                      : 'Cowork commands show an emerald pill (auto-switches to Cowork Pro), Chat AI indigo, Guide amber.'}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <strong className="text-amber-700">3. {isVi ? 'Chạy ngay / Thêm tham số:' : 'Run or Add Args:'}</strong>{' '}
                    {isVi
                      ? 'Nhấn Enter để chạy luôn, hoặc gõ thêm tên Brand / câu hỏi (vd: /store-audit podium hoặc /help pixel).'
                      : 'Hit Enter immediately, or append a Brand/question (e.g. /store-audit podium or /help pixel).'}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {[
                    { cmd: '/health-score', grp: 'Cowork', desc: isVi ? 'Chấm điểm Sức khỏe Website (/100) + kế hoạch P0/P1/P2' : '100-Point Website Health Audit + P0/P1/P2 plan' },
                    { cmd: '/revenue-gaps', grp: 'Cowork', desc: isVi ? 'Tìm bài nhiều view chưa gắn Store & Brand thiếu Offer' : 'Find unlinked high-view posts & stores missing offers' },
                    { cmd: '/store-audit', grp: 'Cowork', desc: isVi ? 'Soi sâu hồ sơ, Coupon, Review & góc Ads cho 1 Brand' : 'Deep-dive profile, offers, reviews & Ads angle for 1 Brand' },
                    { cmd: '/create-review', grp: 'Cowork', desc: isVi ? 'Tự viết & lưu bài Review Nháp chuẩn SEO vào DB' : 'Auto-write & save full SEO Review DRAFT to PostgreSQL' },
                    { cmd: '/audit-seo', grp: 'Cowork', desc: isVi ? 'Quét & tự động sửa bài thiếu Meta Title/Description/Ảnh' : 'Scan & auto-fix posts missing Meta SEO or featured image' },
                    { cmd: '/clean-coupons', grp: 'Cowork', desc: isVi ? 'Quét & tự động tắt toàn bộ mã giảm giá đã hết hạn' : 'Auto-deactivate all expired offers/coupons' },
                    { cmd: '/social-post', grp: 'Cowork', desc: isVi ? 'Viết caption & đẩy sẵn bài từ Review vào Social Hub' : 'Draft & queue a Social Hub post from an article' },
                    { cmd: '/analytics', grp: 'Cowork', desc: isVi ? 'Xem thống kê CMS trực tiếp & Deal sắp hết hạn 72h' : 'Live CMS metrics & deals expiring within 72h' },
                    { cmd: '/auto-drafts', grp: 'Cowork', desc: isVi ? 'Tìm các Brand nhiều traffic chưa có bài Review' : 'List top high-traffic unreviewed stores' },
                    { cmd: '/add-offer', grp: 'Cowork', desc: isVi ? 'Thêm mã giảm giá / Offer mới cho Brand' : 'Create a new active coupon/offer for a store' },
                    { cmd: '/inquiries', grp: 'Cowork', desc: isVi ? 'Đọc liên hệ khách chưa xem & soạn email trả lời' : 'Summarize unread customer inquiries & draft replies' },
                    { cmd: '/help', grp: 'Guide', desc: isVi ? 'Hỏi cách dùng bất kỳ tính năng nào (vd: /help pixel)' : 'Ask step-by-step how to use any CMS feature' },
                    { cmd: '/review · /seo · /compare', grp: 'Chat AI', desc: isVi ? 'Viết dàn ý Review, 5 tiêu đề CTR cao, bảng so sánh' : 'Write review outlines, high-CTR titles, comparisons' },
                    { cmd: '/rewrite · /faq · /translate · /plan', grp: 'Chat AI', desc: isVi ? 'Xào tin, tạo 6 FAQ, dịch EN↔VI, lập lịch 7 ngày' : 'Rewrite news, 6 buyer FAQs, translate EN↔VI, 7-day plan' },
                    { cmd: '/search', grp: 'Chat AI', desc: isVi ? 'Tìm kiếm Internet trực tiếp (SearXNG) & trích dẫn nguồn thật' : 'Live Internet web search (SearXNG) with source citations' },
                  ].map((row) => (
                    <div key={row.cmd} className="flex items-start gap-2 p-2 rounded-xl bg-white border border-slate-200/80">
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-black shrink-0 ${
                          row.grp === 'Guide'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : row.grp === 'Cowork'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        {row.cmd}
                      </span>
                      <span className="text-slate-600 leading-snug">{row.desc}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-[11px] text-slate-700">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <strong className="text-indigo-700">{isVi ? '🌐 Bật/tắt Search Web & Ảnh MinIO:' : '🌐 Live Web Search & MinIO Vision:'}</strong>{' '}
                    {isVi
                      ? 'Dán ảnh (Ctrl+V) hoặc đính kèm file/CSV — ảnh tự lưu vĩnh viễn vào MinIO & PostgreSQL (F5 không mất). Bật nút Search Web khi cần tra cứu giá/tin mới ngoài Internet.'
                      : 'Paste/upload images (saved permanently to MinIO + DB) or CSV files. Toggle Web Search for live Internet lookups.'}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <strong className="text-emerald-700">{isVi ? '⭕ Vòng tròn Context (kiểu Kiro):' : '⭕ Kiro-Style Context Ring:'}</strong>{' '}
                    {isVi
                      ? 'Theo dõi % dung lượng hội thoại (~20k token tối ưu). Khi đầy, bấm vào vòng tròn chọn "Mở phiên mới & Giữ ngữ cảnh" (0 Credit) hoặc "Mở phiên mới hoàn toàn".'
                      : 'Tracks optimal ~20k token window. Click the ring to start a new session with 0-credit context handoff or a fresh slate.'}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                    <strong className="text-amber-700">{isVi ? '⌨️ Phím tắt nhanh Cmd+K / Ctrl+K:' : '⌨️ Global Cmd+K / Ctrl+K:'}</strong>{' '}
                    {isVi
                      ? 'Bấm Cmd+K ở bất kỳ trang nào để nhảy ngay tới Trợ lý AI, AI Viết Bài, Social Hub, Ads Tracking, Hướng dẫn hoặc tải nhanh file mẫu Excel 3 Sheet!'
                      : 'Press Cmd+K anywhere to jump to AI Chat, AI Content, Social Hub, Ads Tracking, Guide, or download the 3-sheet Excel template.'}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ==================== 04. SOCIAL PUBLISHING & POSTIZ ==================== */}
          {isVisible('social-hub') && (
            <section id="guide-social-hub" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-2xs scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 border border-cyan-200 flex items-center justify-center">
                    <Share2 size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-600">
                      {isVi ? 'Chương 04 · Phân phối đa kênh' : 'Chapter 04 · Multi-Channel Social'}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">
                      {isVi ? 'Mạng Xã Hội Trực Tiếp (Multi-App), Auto-Comment & Timeline' : 'Direct Multi-App Social Hub, Auto-Comment & Timeline'}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/admin/social"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-50 text-cyan-700 border border-cyan-200 text-xs font-bold hover:bg-cyan-100"
                >
                  <span>{isVi ? 'Mở Mạng Xã Hội' : 'Open Social Hub'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Smartphone size={14} className="text-cyan-600" />
                    {isVi ? 'Tab 1: Soạn & Xem trước trên 4 Điện thoại thật' : 'Tab 1: Compose & Authentic Mobile Previews'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-600">
                    <li>• <strong>{isVi ? 'Hàng 1 (Social Playbook 2026):' : 'Row 1 (Social Playbook 2026):'}</strong> {isVi ? 'Chọn Brand → bài Review → Văn phong → Kiểu Hook mở đầu (Nỗi đau / Bất ngờ / Chốt thẳng / Deal gấp / Tranh luận) → Ngôn ngữ (🇺🇸 EN mặc định / 🇻🇳 VI) → Brief/Mã giảm giá → bấm "AI Viết Nháp Chuẩn MXH".' : 'Pick Brand → Review → Voice → Hook Style → Language (EN/VI) → Brief/Promo → click AI Draft.'}</li>
                    <li>• <strong>{isVi ? 'Hàng 2 (Preview & Chấm điểm chuẩn thuật toán):' : 'Row 2 (Live Mockups & Readiness Bar):'}</strong> {isVi ? 'Hiển thị đúng các kênh MXH đã chọn kèm thanh kiểm tra Hook dòng 1 (≤105 ký tự trước "Xem thêm"), cảnh báo nếu lỡ dính URL thô, bộ đếm #hashtag chuẩn từng mạng và nút "🔄 Viết lại" riêng từng điện thoại.' : 'Renders selected social channels with Line-1 Hook check, raw-URL warning, hashtag meter, and 1-click per-platform Rewrite.'}</li>
                    <li>• {isVi ? 'Tự động bỏ link thô khỏi caption FB/IG/Threads/TikTok và đặt link gọn trong First Comment kèm lời mời hấp dẫn để không bị bóp reach.' : 'Automatically keeps outbound links in First Comment (no raw URLs in FB/IG/Threads/TikTok captions) to protect reach.'}</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Clock size={14} className="text-indigo-600" />
                    {isVi ? 'Chống trùng khung giờ & Xem Lịch Timeline' : 'Anti-Collision Queue & Timeline View'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-600">
                    <li>• <strong>{isVi ? '3 chế độ đăng:' : '3 Publish Modes:'}</strong> {isVi ? 'Đăng ngay | Hẹn lịch tự động | Lưu nháp.' : 'Publish Now | Auto-Schedule | Save Draft.'}</li>
                    <li>• <strong>{isVi ? 'Chống trùng lịch thông minh:' : 'Smart Anti-Collision:'}</strong> {isVi ? 'Chọn nhiều khung giờ vàng (09:00, 13:00, 20:00) & số lượng bài (1/2/3/5). Nếu giờ hôm nay đã có bài (±30 phút), tự động đẩy sang đúng giờ đó ngày hôm sau.' : 'Pick peak slots & batch count; occupied slots (±30m) automatically roll to the next day.'}</li>
                    <li>• <strong>{isVi ? 'Tab 2 (Lịch đăng):' : 'Tab 2 (Queue):'}</strong> {isVi ? 'Chuyển linh hoạt giữa chế độ "Danh sách" (bảng đầy đủ) và "Timeline" (gom bài theo từng ngày Hôm nay / Ngày mai theo trục giờ).' : 'Switch between List View and chronological Timeline View grouped by day.'}</li>
                  </ul>
                </div>
              </div>

              {/* Step-by-step Direct Multi-App Social Connection & Auto-Comment Guide */}
              <div className="p-4 rounded-2xl border border-cyan-200 bg-cyan-50/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <Link2 size={14} className="text-cyan-600" />
                    {isVi
                      ? 'Hướng dẫn Kết nối Trực tiếp Multi-App & Auto-Reply Bình luận (3 bước — 2 phút)'
                      : 'How to Connect Direct Multi-App Social & Auto-Reply Comments (3 Steps — 2 Mins)'}
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                    {isVi ? '100% Trên Web · Không cần BM' : '100% On-Site · No BM'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11.5px] text-slate-700">
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                    <div className="font-black text-cyan-700">
                      {isVi ? 'Bước 1 · Thêm App MXH trên Web' : 'Step 1 · Add Social App on Web'}
                    </div>
                    <p>
                      {isVi
                        ? 'Vào Mạng Xã Hội (/admin/social) → Tab 3 (Kênh & Cài đặt) → bấm "+ Thêm App MXH". Nhập App ID & App Secret (thêm được nhiều cặp App FB/IG/Threads/TikTok cùng lúc, mã hóa AES-256, không cần restart) và bấm "Copy URI" dán vào cổng Developer.'
                        : 'Go to Social Hub → Tab 3 → click "+ Add Social App". Enter App ID & Secret (supports multiple Apps per site, AES-256 encrypted, zero restart) and paste the copied Redirect URI into your Developer App.'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                    <div className="font-black text-indigo-700">
                      {isVi ? 'Bước 2 · Kết nối Kênh (5 giây)' : 'Step 2 · Connect Channels (5s)'}
                    </div>
                    <ul className="space-y-1">
                      <li>• <strong>Facebook + IG:</strong> {isVi ? 'Bấm "Kết nối Kênh" → chọn nhiều Fanpage & IG ngay trên Modal web → tự lưu Page Token vĩnh viễn.' : 'Click Connect → pick Pages & IG in the modal → permanent Page Token saved.'}</li>
                      <li>• <strong>IG Riêng / Threads / TikTok:</strong> {isVi ? 'Đăng nhập thẳng tài khoản Creator/Business, tự gia hạn token mỗi 12 giờ.' : 'Direct OAuth login with automatic 12h token refresh.'}</li>
                    </ul>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                    <div className="font-black text-emerald-700">
                      {isVi ? 'Bước 3 · Auto-Reply CMT & Hộp thư' : 'Step 3 · Auto-Reply & Comment Inbox'}
                    </div>
                    <p>
                      {isVi
                        ? 'Trên mỗi thẻ kênh, bấm "Auto CMT" để bật tự trả lời bình luận khi khách hỏi link/giá/mã (quét 5 phút/lần). Ở Tab 2, bấm "💬 Bình luận" trên từng bài để xem, bấm AI gợi ý trả lời hoặc Ẩn spam!'
                        : 'Click "Auto CMT" on any channel to enable keyword auto-replies. In Tab 2, click "Comments" on any post to view, AI-suggest replies, or hide spam!'}
                    </p>
                  </div>
                </div>

                {/* Detailed 4-Platform Interactive Connection Tabs (Facebook, Instagram, Threads, TikTok) */}
                <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                  <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 border-b border-slate-200">
                    {(
                      [
                        { id: 'facebook', label: 'Facebook Page', activeCls: 'bg-[#1877F2] text-white border-[#1877F2]' },
                        { id: 'instagram', label: 'Instagram', activeCls: 'bg-pink-600 text-white border-pink-600' },
                        { id: 'threads', label: 'Threads', activeCls: 'bg-slate-900 text-white border-slate-900' },
                        { id: 'tiktok', label: 'TikTok', activeCls: 'bg-cyan-600 text-white border-cyan-600' },
                        { id: 'x', label: 'X (Twitter)', activeCls: 'bg-neutral-950 text-white border-neutral-950' },
                        { id: 'pinterest', label: 'Pinterest', activeCls: 'bg-red-600 text-white border-red-600' },
                      ] as const
                    ).map((pt) => (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => setPostizPlatformTab(pt.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                          postizPlatformTab === pt.id
                            ? pt.activeCls
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {pt.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-3.5 text-[11.5px] text-slate-700 space-y-2.5">
                    {postizPlatformTab === 'facebook' && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-slate-900">
                            {isVi ? 'Hướng dẫn kết nối Facebook Fanpage (An toàn — Không cần BM)' : 'Facebook Page Connection Steps (Safe — No BM Required)'}
                          </div>
                          <a
                            href="https://developers.facebook.com/apps"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1877F2] text-white text-[11px] font-bold hover:opacity-90"
                          >
                            {isVi ? 'Mở Meta Developers lấy App Key ↗' : 'Open Meta Developers ↗'}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                          <strong className="text-slate-900">{isVi ? 'Điều kiện & An toàn:' : 'Prerequisites & Safety:'}</strong>{' '}
                          {isVi
                            ? 'Nick Facebook phải có quyền Quản trị viên (Full Control) của Fanpage. KHÔNG cần gắn Business Manager (BM), tách hoàn toàn với BM chạy Ads và tự động lấy Page Token vĩnh viễn.'
                            : 'Your Facebook account must have Full Control (Admin) on the Page. No BM required — keeps your Pages isolated from ad accounts and fetches permanent Page Tokens.'}
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside">
                          <li>
                            {isVi
                              ? 'Tạo App Meta mới: Vào developers.facebook.com/apps → bấm "Tạo ứng dụng" → nhập Tên App & Email → bước Trường hợp sử dụng chọn lọc "Quản lý nội dung" → tích "Quản lý mọi thứ trên Trang" → bước Doanh nghiệp chọn "Tôi chưa muốn kết nối danh mục đầu tư kinh doanh" (không dính BM) → bấm "Tạo ứng dụng".'
                              : 'Create a Meta App: developers.facebook.com/apps → Create App → Use Case: Content Management → "Manage everything on your Page" → Business: select "I don\'t want to connect a business portfolio yet" (no BM) → Create App.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Bật 4 quyền Fanpage: Trong trang App → Trường hợp sử dụng → Tùy chỉnh ("Quản lý mọi thứ trên Trang") → bấm "+ Thêm" ở 4 dòng: pages_manage_posts, pages_read_engagement, pages_manage_engagement và pages_read_user_content (quyền pages_show_list đã có sẵn).'
                              : 'Enable 4 Page permissions: Use Cases → Customize ("Manage everything on your Page") → click "+ Add" on: pages_manage_posts, pages_read_engagement, pages_manage_engagement, and pages_read_user_content (pages_show_list is pre-added).'}
                          </li>
                          <li>
                            {isVi
                              ? 'Dán Redirect URI: Ở menu trái bấm "Đăng nhập bằng Facebook cho doanh nghiệp → Cài đặt" → copy link Redirect URI từ web (dạng https://domain-cua-ban/api/v1/social/oauth/callback/facebook) dán vào ô "URI chuyển hướng OAuth hợp lệ" → bấm "Lưu thay đổi".'
                              : 'Set Redirect URI: Left menu → Facebook Login for Business → Settings → paste your site Redirect URI into "Valid OAuth Redirect URIs" → Save Changes.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Lấy Key & Lưu App: Menu trái dưới cùng bấm "⚙️ Cài đặt ứng dụng → Cơ bản" → copy ID ứng dụng (App ID) và bấm Hiển thị để copy Khóa bí mật (App Secret). Vào /admin/social → Tab 3 → "+ Thêm App MXH" → chọn "Facebook" → dán App ID & App Secret → bấm "Lưu App".'
                              : 'Copy App ID & Secret: Left menu bottom → App Settings → Basic → copy App ID & App Secret → paste into /admin/social → Tab 3 → "+ Add Social App" → Facebook → Save App.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Kết nối Fanpage: Bấm nút "Kết nối Kênh" trên thẻ Facebook vừa tạo → đăng nhập Facebook → tích chọn các Fanpage muốn kết nối trên Modal web → bấm Kết nối để lưu Page Token vĩnh viễn.'
                              : 'Connect Pages: Click "Connect Channel" on the saved Facebook card → authorize on Facebook → select your Pages in the modal → Connect for permanent Page Tokens.'}
                          </li>
                        </ol>
                        <div className="text-[11px] text-amber-700 font-semibold">
                          {isVi
                            ? '⚠️ Lưu ý: Nếu báo "Invalid Scopes" → kiểm tra lại Bước 2 đã bấm "+ Thêm" đủ cả 4 quyền (đặc biệt là pages_read_user_content). Mỗi Fanpage nên có tối thiểu 2 nick Admin dự phòng.'
                            : '⚠️ Note: If you see "Invalid Scopes", verify all 4 permissions in Step 2 (especially pages_read_user_content) are added.'}
                        </div>
                      </>
                    )}

                    {postizPlatformTab === 'instagram' && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-slate-900">
                            {isVi ? 'Hướng dẫn kết nối Instagram Độc lập (Không BM cho nick IG — Token vĩnh viễn)' : 'Standalone Instagram Connection Steps (No BM Lock — Permanent Token)'}
                          </div>
                          <a
                            href="https://developers.facebook.com/apps"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-600 text-white text-[11px] font-bold hover:opacity-90"
                          >
                            {isVi ? 'Mở Meta Developers lấy Token ↗' : 'Open Meta Developers ↗'}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                          <strong className="text-slate-900">{isVi ? 'Điều kiện & An toàn:' : 'Prerequisites & Safety:'}</strong>{' '}
                          {isVi
                            ? '(1) Chuyển nick IG sang Tài khoản chuyên nghiệp — Business (App Instagram → Cài đặt → Loại tài khoản → Business). (2) Cách dán Token dưới đây giúp nick IG độc lập 100%, KHÔNG cần liên kết Fanpage Facebook và KHÔNG bị nhét vào BM chạy Ads. Nên thao tác bằng Chrome hoặc Safari (tránh Brave bật khiên chặn cookie dễ lặp reCAPTCHA).'
                            : '(1) Switch IG to a Business account. (2) Token connect keeps your IG 100% independent — no Facebook Page link and no ad-account BM lock. Use Chrome or Safari to avoid reCAPTCHA loops.'}
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside">
                          <li>
                            {isVi
                              ? 'Tạo App Meta riêng cho Instagram: Vào developers.facebook.com/apps → "Tạo ứng dụng" → đặt tên (VD: MySite IG) → Trường hợp sử dụng: lọc "Quản lý nội dung" → tích "Quản lý hoạt động nhắn tin và nội dung trên Instagram" → bước Doanh nghiệp chọn 1 BM sạch (Meta chỉ yêu cầu BM cho App để mở khóa Mục tạo Token, nick IG không bị gắn vào BM) → bấm "Tạo ứng dụng".'
                              : 'Create a dedicated Meta App for Instagram: developers.facebook.com/apps → Create App → Use Case: "Manage messaging and content on Instagram" → select a clean BM for the App (Meta requires it to unlock Token generation; your IG stays independent) → Create App.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Thêm nick IG làm Người dùng thử: Menu trái góc dưới cùng bấm "Vai trò trong ứng dụng → Vai trò" → "+ Thêm người" → chọn dòng cuối "📷 Người dùng thử Instagram" → nhập username nick IG → bấm "Thêm".'
                              : 'Add IG as Tester: Bottom-left menu → App Roles → Roles → Add People → select "Instagram Tester" → enter IG username → Add.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Chấp nhận lời mời trên Instagram: Đăng nhập sẵn nick IG đó tại instagram.com/accounts/manage_access → chọn tab "Lời mời thử nghiệm (Tester Invites)" → bấm "Chấp nhận (Accept)".'
                              : 'Accept invite: Log into that IG account at instagram.com/accounts/manage_access → Tester Invites tab → Accept.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Tạo cấu hình & Lấy Token vĩnh viễn + ID 1784...: Quay lại App → Trường hợp sử dụng → Tùy chỉnh (API Instagram) → "API setup with Unified login". Ở Mục 1 bấm "Tạo cấu hình mới → Tạo từ mẫu" (mã không bao giờ hết hạn). Bấm mở dòng "2. Tạo mã truy cập" → bấm chữ xanh "Tạo mã" cạnh nick IG → chọn "📷 Tiếp tục bằng Instagram" → Continue → quay lại tab Meta tích "☑ Tôi hiểu" → bấm "Sao chép" mã (EAA...) và copy dòng số ID màu xanh (1784...) nằm ngay dưới tên username.'
                              : 'Generate Permanent Token & 1784... ID: App → Use Cases → Customize (Instagram API) → Unified login → Step 1 "Create from template" → expand Step 2 → click "Generate token" → "Continue with Instagram" → Continue → tick "I understand" → copy Token (EAA...) and the blue 1784... ID directly under your username.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Dán Token trực tiếp lên web: Vào /admin/social → Tab 3 → bấm "+ Thêm App MXH" → chọn tab "IG Riêng (Không BM)" → dán mã EAA... vào ô Access Token và dán dòng số ID 1784... vào ô ID Tài khoản Instagram → bấm nút hồng "🔑 Kết nối Instagram ngay" là lên kênh ngay (bấm nút Kiểm tra để xác nhận xanh)!'
                              : 'Paste Token directly on Web: /admin/social → Tab 3 → "+ Add Social App" → "IG Riêng (No BM)" → paste Token & 1784... ID → click "Connect Instagram"!'}
                          </li>
                        </ol>
                        <div className="text-[11px] text-amber-700 font-semibold">
                          {isVi
                            ? '⚠️ Lưu ý: Nếu dùng Brave nhớ tắt khiên màu cam (Shields) trên developers.facebook.com để hộp "Đã tạo mã" hiển thị đầy đủ. Bài đăng Instagram bắt buộc có ít nhất 1 ảnh (1:1 / 4:5) hoặc Video/Reel.'
                            : '⚠️ Note: Turn off Brave Shields on developers.facebook.com if the token dialog does not pop up. Instagram posts require at least 1 image (1:1 / 4:5) or Video/Reel.'}
                        </div>
                      </>
                    )}

                    {postizPlatformTab === 'threads' && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-slate-900">
                            {isVi ? 'Hướng dẫn kết nối Threads Độc lập (An toàn — Không cần BM)' : 'Threads Connection Steps (Safe — No BM Required)'}
                          </div>
                          <a
                            href="https://developers.facebook.com/apps"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:opacity-90"
                          >
                            {isVi ? 'Mở Meta Developers (Threads API) ↗' : 'Open Meta Developers ↗'}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                          <strong className="text-slate-900">{isVi ? 'Điều kiện bắt buộc:' : 'Prerequisites:'}</strong>{' '}
                          {isVi
                            ? 'Hồ sơ Threads công khai (Public), KHÔNG cần gắn BM. Bắt buộc chạy trên domain HTTPS (https://domain-cua-ban/api/v1/social/oauth/callback/threads — Meta Threads không nhận http://localhost).'
                            : 'Public Threads profile, no BM required. HTTPS domain callback is required by Meta Threads.'}
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside">
                          <li>
                            {isVi
                              ? 'Tạo App Threads không BM: Vào developers.facebook.com/apps → "Tạo ứng dụng" → chọn trường hợp sử dụng "Truy cập vào API Threads" → bước Doanh nghiệp chọn "Tôi chưa muốn kết nối danh mục đầu tư kinh doanh" → Tạo ứng dụng.'
                              : 'Create a no-BM Threads App: developers.facebook.com/apps → Create App → Use Case: "Access the Threads API" → Business: "I don\'t want to connect a business portfolio yet" → Create App.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Bật 4 quyền & dán Redirect URI: Trường hợp sử dụng → Tùy chỉnh (API Threads) → bấm "+ Thêm" các quyền: threads_content_publish, threads_manage_replies, threads_read_replies (threads_basic có sẵn). Sau đó vào mục "Cài đặt" của API Threads → dán Redirect URI (https://domain/api/v1/social/oauth/callback/threads) → Lưu.'
                              : 'Enable permissions & Redirect URI: Use Cases → Customize (Threads API) → add threads_content_publish, threads_manage_replies, threads_read_replies → go to Threads API Settings → paste HTTPS Redirect URI → Save.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Copy đúng Threads App ID & Secret: Ngay tại mục "Cài đặt" của API Threads, copy "ID ứng dụng Threads" và "Khóa bí mật ứng dụng Threads" (KHÔNG dùng App ID chính ở mục Cơ bản).'
                              : 'Copy Threads App ID & Secret right inside Threads API Settings (do NOT use the main Meta App ID/Secret).'}
                          </li>
                          <li>
                            {isVi
                              ? 'Thêm Tester & Chấp nhận: Menu trái "Vai trò trong ứng dụng → Vai trò" → "+ Thêm người" → chọn "Người dùng thử Threads" → nhập username Threads. Sau đó mở threads.net → Cài đặt → Tài khoản → Quyền trang web → Lời mời → bấm Chấp nhận.'
                              : 'Add Threads Tester: App Roles → Roles → Add People → Threads Tester → accept invite in Threads → Settings → Account → Website permissions → Invites.'}
                          </li>
                          <li>
                            {isVi
                              ? 'Lưu App & Kết nối trên Web: Vào /admin/social → Tab 3 → "+ Thêm App MXH" → chọn tab "Threads (Không BM)" → dán Threads App ID & Secret → Lưu App → bấm "Kết nối Kênh" là xong (tự gia hạn Token ngầm).'
                              : 'Save & Connect: /admin/social → Tab 3 → "+ Add Social App" → "Threads (No BM)" → paste Threads App ID & Secret → Save App → Connect Channel!'}
                          </li>
                        </ol>
                        <div className="text-[11px] text-amber-700 font-semibold">
                          {isVi
                            ? '⚠️ Lưu ý: Giữ bài Threads ngắn 160–360 ký tự (tối đa 500 ký tự), 0–1 hashtag và luôn thả link ở Reply đầu tiên để đạt reach cao nhất.'
                            : '⚠️ Reach tip: Keep posts 160–360 chars (max 500), 0–1 hashtag, and place links in the First Reply.'}
                        </div>
                      </>
                    )}

                    {postizPlatformTab === 'tiktok' && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-slate-900">
                            {isVi ? 'Hướng dẫn chi tiết liên kết TikTok' : 'TikTok Connection Steps'}
                          </div>
                          <a
                            href="https://developers.tiktok.com/apps"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600 text-white text-[11px] font-bold hover:opacity-90"
                          >
                            {isVi ? 'Mở TikTok Developers lấy Key ↗' : 'Open TikTok Developers ↗'}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                          <strong className="text-slate-900">{isVi ? 'Điều kiện bắt buộc:' : 'Prerequisites:'}</strong>{' '}
                          {isVi
                            ? 'Tài khoản TikTok đang ở chế độ Công khai (Public), đã xác minh email/SĐT (khuyến nghị Business hoặc Creator).'
                            : 'Public TikTok account with verified email/phone (Business or Creator recommended).'}
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside">
                          <li>{isVi ? 'Mở developers.tiktok.com → tạo App, bật Login Kit & Content Posting API → dán Redirect URI (https://domain-cua-ban/api/v1/social/oauth/callback/tiktok) → lấy Client Key & Client Secret.' : 'In developers.tiktok.com, enable Login Kit & Content Posting API, add your Redirect URI, and copy Client Key & Client Secret.'}</li>
                          <li>{isVi ? 'Vào /admin/social → Tab 3 → bấm "+ Thêm App MXH" → chọn TikTok → dán Client Key & Client Secret → Lưu App.' : 'Go to /admin/social → Tab 3 → click "+ Add Social App" → choose TikTok → enter Client Key & Secret → Save App.'}</li>
                          <li>{isVi ? 'Bấm "Kết nối Kênh" → quét mã QR bằng App TikTok hoặc đăng nhập Email/SĐT → bấm Ủy quyền (Authorize).' : 'Click "Connect Channel" → scan QR or sign in → Authorize.'}</li>
                          <li>{isVi ? 'Chọn tài khoản TikTok hiện trên Modal web → bấm Kết nối để hoàn tất (hệ thống tự động gia hạn refresh_token mỗi 12 giờ).' : 'Select your TikTok account in the modal → Connect (refresh_token auto-renews every 12h).'}</li>
                        </ol>
                        <div className="text-[11px] text-amber-700 font-semibold">
                          {isVi
                            ? '⚠️ Lưu ý: TikTok bắt buộc phải có Video (.mp4) hoặc Ảnh (Photo Carousel). Nếu tài khoản ở chế độ Riêng tư (Private), bài đăng sẽ chỉ hiện ở mục nháp/riêng tư.'
                            : '⚠️ Note: TikTok requires Video (.mp4) or Photo Carousel. Private accounts cannot publish publicly.'}
                        </div>
                      </>
                    )}

                    {postizPlatformTab === 'x' && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-slate-900">
                            {isVi ? 'Hướng dẫn kết nối X / Twitter (Không BM — Gói Free OK)' : 'X (Twitter) Connection Steps (No BM — Free Tier OK)'}
                          </div>
                          <a
                            href="https://developer.x.com/en/portal/dashboard"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-950 text-white text-[11px] font-bold hover:opacity-90"
                          >
                            {isVi ? 'Mở X Developer Portal ↗' : 'Open X Developer Portal ↗'}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                          <strong className="text-slate-900">{isVi ? 'Điều kiện & An toàn:' : 'Prerequisites & Safety:'}</strong>{' '}
                          {isVi
                            ? 'Không có BM. Gói Free của X API v2 hỗ trợ đăng ~500 Tweet/tháng kèm tối đa 4 ảnh (media.write) và tự động thả link /r/{slug} ở Reply đầu tiên.'
                            : 'No BM. X API v2 Free tier supports ~500 tweets/month with up to 4 images (media.write) and auto First Reply.'}
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside">
                          <li>{isVi ? 'Mở developer.x.com → tạo Project & App (gói Free).' : 'Open developer.x.com → create Project & App (Free tier).'}</li>
                          <li>{isVi ? 'Vào User authentication settings → Set up → chọn "Read and write", loại App: "Web App, Automated App or Bot".' : 'User authentication settings → Set up → Permissions: Read and write → Web App, Automated App or Bot.'}</li>
                          <li>{isVi ? 'Dán Redirect URI (https://domain-cua-ban/api/v1/social/oauth/callback/x) vào Callback URI và trang chủ web vào Website URL → Save.' : 'Paste Redirect URI into Callback URI and your site URL into Website URL → Save.'}</li>
                          <li>{isVi ? 'Copy OAuth 2.0 Client ID & Client Secret → vào /admin/social → Tab 3 → "+ Thêm App MXH" → chọn X (Twitter) → bấm "Lưu & Kết nối ngay" (tự gia hạn token tự động).' : 'Copy OAuth 2.0 Client ID & Client Secret → /admin/social → Tab 3 → X (Twitter) → Save & Connect Now.'}</li>
                        </ol>
                      </>
                    )}

                    {postizPlatformTab === 'pinterest' && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-black text-slate-900">
                            {isVi ? 'Hướng dẫn kết nối Pinterest (Không BM — Chọn Board · Link /r/)' : 'Pinterest Connection Steps (No BM — Board Picker + /r/ Link)'}
                          </div>
                          <a
                            href="https://developers.pinterest.com/apps/"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold hover:opacity-90"
                          >
                            {isVi ? 'Mở Pinterest Developers ↗' : 'Open Pinterest Developers ↗'}
                          </a>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                          <strong className="text-slate-900">{isVi ? 'Điều kiện & An toàn:' : 'Prerequisites & Safety:'}</strong>{' '}
                          {isVi
                            ? 'Tài khoản Pinterest Business (miễn phí, không có BM khóa kênh) và đã tạo sẵn ít nhất 1 Board. Mỗi Pin đăng lên tự gắn link /r/{slug} dẫn thẳng sang Partner + đếm S2S Click.'
                            : 'Free Pinterest Business account with at least 1 Board. Every Pin links directly to /r/{slug} for S2S click tracking.'}
                        </div>
                        <ol className="space-y-1.5 list-decimal list-inside">
                          <li>{isVi ? 'Mở developers.pinterest.com/apps → Connect App → đặt tên và tạo App.' : 'Open developers.pinterest.com/apps → Connect App.'}</li>
                          <li>{isVi ? 'Trong trang App → dán Redirect URI (https://domain-cua-ban/api/v1/social/oauth/callback/pinterest) vào Redirect URIs → Save.' : 'Paste Redirect URI under Redirect URIs → Save.'}</li>
                          <li>{isVi ? 'Copy App ID & App secret key → vào /admin/social → Tab 3 → "+ Thêm App MXH" → chọn Pinterest → bấm "Lưu & Kết nối ngay".' : 'Copy App ID & App secret key → /admin/social → Tab 3 → Pinterest → Save & Connect Now.'}</li>
                          <li>{isVi ? 'Tích chọn các Board hiện ra trên Modal web → Kết nối là xong! (App Trial chạy Sandbox qua SOCIAL_PINTEREST_API_URL; xin Standard Access để đăng Pin Public).' : 'Select your Pinterest Boards in the modal → Connect! (Request Standard Access for Public Pins).'}</li>
                        </ol>
                      </>
                    )}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-amber-200 text-[11px] text-slate-700">
                  <strong className="text-amber-700">{isVi ? 'Lưu ý quan trọng:' : 'Important Tips:'}</strong>{' '}
                  {isVi
                    ? '• Toàn bộ token IG Riêng, Threads & TikTok được hệ thống tự động gia hạn ngầm mỗi 12 giờ. • Nếu kênh báo EXPIRED (do bạn đổi mật khẩu): chỉ cần vào Tab 3 bấm "Kết nối Kênh" lại trong 5 giây.'
                    : '• IG Standalone, Threads & TikTok tokens auto-refresh every 12h. • If a channel shows EXPIRED, simply click "Connect Channel" in Tab 3 to re-authorize in 5 seconds.'}
                </div>
              </div>
            </section>
          )}

          {/* ==================== 05. ADS TRACKING, CAPI & REDIRECT ==================== */}
          {isVisible('ads-tracking') && (
            <section id="guide-ads-tracking" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-2xs scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 border border-violet-200 flex items-center justify-center">
                    <Activity size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-violet-600">
                      {isVi ? 'Chương 05 · Performance Marketing & Tracking' : 'Chapter 05 · Ads Tracking & Attribution'}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">
                      {isVi ? 'Quảng cáo, Meta CAPI / TikTok EAPI, Postback & Link Redirect' : 'Meta CAPI / TikTok EAPI, S2S Postback & Ads Redirects'}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/admin/tracking"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 text-violet-700 border border-violet-200 text-xs font-bold hover:bg-violet-100"
                >
                  <span>{isVi ? 'Mở Quảng cáo & Tracking' : 'Open Ads & Tracking'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {/* 4-step Visual Attribution Flow */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-black text-slate-800">
                  {isVi ? 'Luồng ghi nhận chuyển đổi & bắn Purchase ngược lên Facebook / TikTok Ads:' : 'End-to-End Conversion & Purchase Attribution Flow:'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-[11px]">
                  {[
                    { n: '1', t: isVi ? 'Khách bấm Ads' : 'Ad Click', d: isVi ? 'Meta/TikTok gắn fbclid hoặc ttclid vào link /r/{slug}.' : 'Ad platform appends fbclid / ttclid to /r/{slug}.' },
                    { n: '2', t: isVi ? 'Server bắt tín hiệu' : 'Capture & ViewContent', d: isVi ? 'Lưu click_id + bắn ViewContent (CAPI + Browser Pixel 0.3s) → nhảy sang Brand.' : 'Logs click_id, fires ViewContent (CAPI + 0.3s Pixel) → redirects to Brand.' },
                    { n: '3', t: isVi ? 'Network báo Postback' : 'S2S Postback', d: isVi ? 'Khách mua hàng → Impact/CJ/ShareASale gửi đơn + hoa hồng theo click_id.' : 'Buyer converts → Network calls Postback URL with click_id & payout.' },
                    { n: '4', t: isVi ? 'Bắn Purchase về Ads' : 'Purchase to Meta/TikTok', d: isVi ? 'Đơn APPROVED → tự bắn Purchase (value + fbc/fbp) lên Facebook/TikTok Ads.' : 'APPROVED order fires Purchase (value + fbc/fbp) back to Ads Manager.' },
                  ].map((s) => (
                    <div key={s.n} className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                      <div className="font-black text-violet-700">Bước {s.n} · {s.t}</div>
                      <div className="text-slate-600 leading-relaxed">{s.d}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                  <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                    <Link2 size={14} className="text-emerald-600" />
                    {isVi ? 'Chạy A/B Test song song 2 luồng (Tab 3)' : 'Run Parallel A/B Tests (Tab 3)'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-700">
                    <li>• <strong>{isVi ? 'Luồng A — Smart Bridge 0.3s (/r/{slug}):' : 'Flow A — Smart Bridge (/r/{slug}):'}</strong> {isVi ? 'Chạy Ads thẳng về web Brand qua link trung gian (nạp thêm _fbp giúp EMQ đạt 8–9/10). Có thêm tùy chọn 302 Fast (/go/{slug}) ~20ms.' : 'Direct-to-Brand bridge (loads _fbp for 8–9/10 EMQ) or instant 302 (/go/{slug}).'}</li>
                    <li>• <strong>{isVi ? 'Luồng B — Trang web mình (/stores/{slug}):' : 'Flow B — On-Site Store (/stores/{slug}):'}</strong> {isVi ? 'Khách xem Review & Coupon trước rồi mới bấm sang Brand.' : 'Warm up visitors on your Store/Coupons page first.'}</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 space-y-2">
                  <div className="text-xs font-black text-indigo-900 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-indigo-600" />
                    {isVi ? 'Sự kiện Purchase mặc định vs Custom Event' : 'Standard Purchase vs Custom Events'}
                  </div>
                  <p className="text-[11.5px] text-slate-700 leading-relaxed">
                    {isVi
                      ? 'Khuyên dùng 100% sự kiện Purchase mặc định (KHÔNG cần tạo Custom Event riêng từng Brand). Thuật toán Meta/TikTok tối ưu Purchase nhanh hơn rất nhiều; muốn tách số liệu từng Brand chỉ cần lọc Custom Conversion theo URL chứa /r/ten-brand.'
                      : 'Always optimize on standard Purchase (no per-brand Custom Events needed). Segment by brand via Custom Conversions filtering URL contains /r/brand-slug.'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-900">
                <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <strong>{isVi ? 'Lưu ý quan trọng trước khi bơm tiền Ads thật:' : 'Critical Pre-Launch Checklist:'}</strong>{' '}
                  {isVi
                    ? 'Sau khi bấm "Test CAPI" thấy báo xanh OK (HTTP 200) trong Tab 2, nhớ XÓA TRỐNG ô "Test Event Code" trước khi bật chiến dịch Ads thật để Facebook tính chuyển đổi vào báo cáo Ads Manager!'
                    : 'After verifying HTTP 200 OK via "Test CAPI" in Tab 2, clear the "Test Event Code" field before launching live ads so conversions count in Ads Manager!'}
                </div>
              </div>
            </section>
          )}

          {/* ==================== 06. CMS, RBAC & SECURITY ==================== */}
          {isVisible('cms-security') && (
            <section id="guide-cms-security" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xs scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-600">
                      {isVi ? 'Chương 06 · Quản trị & Bảo mật' : 'Chapter 06 · CMS & Security'}
                    </span>
                    <h2 className="text-lg font-black text-slate-900">
                      {isVi ? 'Quản lý Thương hiệu, Phân quyền Nhân viên (RBAC) & 2FA' : 'Catalog Management, Staff RBAC & 2FA'}
                    </h2>
                  </div>
                </div>
                <Link
                  href="/admin/roles"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100"
                >
                  <span>{isVi ? 'Mở Phân quyền' : 'Open Roles'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11.5px] text-slate-600">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <div className="font-black text-slate-900 flex items-center gap-1.5">
                    <Layers size={13} className="text-amber-600" />
                    {isVi ? 'Thương hiệu & Mã giảm giá' : 'Stores & Offers'}
                  </div>
                  <p className="leading-relaxed">
                    {isVi
                      ? 'Mỗi Store cần điền đúng "Affiliate Website URL" để link chuyển hướng /r/{slug} và /go/{slug} hoạt động chuẩn xác.'
                      : 'Ensure every Store has a valid Affiliate Website URL so /r/{slug} and /go/{slug} redirects route accurately.'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <div className="font-black text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-indigo-600" />
                    {isVi ? 'Ma trận Phân quyền RBAC' : 'RBAC Permission Matrix'}
                  </div>
                  <p className="leading-relaxed">
                    {isVi
                      ? 'Phân tách chi tiết quyền xem/tạo/sửa/xóa cho từng module (AI, Social, Tracking, Bài viết, Store) theo từng nhân viên.'
                      : 'Granular view/create/edit/delete permissions across AI, Social, Tracking, Articles, and Stores per staff role.'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <div className="font-black text-slate-900 flex items-center gap-1.5">
                    <Globe size={13} className="text-emerald-600" />
                    {isVi ? 'Bảo mật 2FA & Audit Log' : '2FA & Audit Logs'}
                  </div>
                  <p className="leading-relaxed">
                    {isVi
                      ? 'Bật Google Authenticator 2FA tại góc trên bên phải ("2FA & Hồ sơ"). Mọi thao tác đều lưu vết trong Nhật ký hoạt động.'
                      : 'Enable Google Authenticator 2FA under "2FA & Profile". All admin changes are logged in Action Tracing.'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-sky-200 bg-sky-50/50 text-[11.5px] text-slate-700 space-y-1">
                <div className="font-black text-slate-900">
                  {isVi ? '📣 Cấu hình Thông báo Telegram riêng cho từng Website (/admin/settings?tab=telegram)' : '📣 Per-Site Telegram Alerts (/admin/settings?tab=telegram)'}
                </div>
                <p>
                  {isVi
                    ? 'Vào Cài đặt Hệ thống → tab Telegram Alerts → điền Bot Token (từ @BotFather) + Chat/Group ID (từ @userinfobot) → bấm "Gửi tin nhắn Test Telegram" → Lưu. Tự động báo kênh MXH EXPIRED, bài đăng FAILED, đơn hàng Postback, Job AI/Credit, Liên hệ khách hàng & Báo cáo tổng hợp 08:00 sáng.'
                    : 'Go to System Settings → Telegram Alerts → enter your Bot Token & Chat/Group ID → click Test → Save. Automatically alerts on social channel EXPIRED/FAILED, S2S conversions, AI/Credits, inquiries & 08:00 daily briefing.'}
                </p>
              </div>
            </section>
          )}

          {/* ==================== 07. TROUBLESHOOTING & FAQ ==================== */}
          {isVisible('faq') && (
            <section id="guide-faq" className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xs scroll-mt-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
                  <HelpCircle size={20} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-rose-600">
                    {isVi ? 'Chương 07 · Giải đáp nhanh' : 'Chapter 07 · Quick Answers'}
                  </span>
                  <h2 className="text-lg font-black text-slate-900">
                    {isVi ? 'Xử lý lỗi & Câu hỏi thường gặp (FAQ)' : 'Troubleshooting & Frequently Asked Questions'}
                  </h2>
                </div>
              </div>

              <div className="space-y-2">
                {faqItems.map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left text-xs font-bold text-slate-800 hover:bg-slate-100/70 transition cursor-pointer"
                      >
                        <span>{item.q}</span>
                        {isOpen ? (
                          <ChevronUp size={15} className="text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown size={15} className="text-slate-400 shrink-0" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-3.5 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-200/70 bg-white">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
