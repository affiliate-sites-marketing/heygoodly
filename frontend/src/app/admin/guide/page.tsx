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
    titleVi: 'Mạng Xã Hội & Postiz Hub',
    titleEn: 'Social Publishing & Postiz Hub',
    keywords: 'social postiz facebook instagram threads tiktok điện thoại preview lịch đăng timeline danh sách chống trùng',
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
          q: 'Kênh Facebook / Instagram trên Postiz báo hết hạn (EXPIRED) thì xử lý thế nào?',
          a: 'Vào Mạng Xã Hội (/admin/social) → bấm nút "Mở Postiz (Tự đăng nhập)" ở góc trên bên phải → kết nối lại kênh bị hết hạn → quay lại CMS bấm "Đồng bộ kênh". Các bài đang hẹn lịch sẽ tự động tiếp tục chạy.',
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
          q: 'A Postiz social channel shows EXPIRED — how do I reconnect?',
          a: 'Go to Social Publishing (/admin/social) → click "Open Postiz (Auto-Login)" → reconnect the channel → return and click Sync Channels.',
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
            ? 'Cẩm nang vận hành trọn gói: AI Viết bài & Import Excel 1 chạm, Trợ lý Chat AI & Cowork 10 công cụ, Mạng Xã Hội Postiz, và Chạy Ads Meta CAPI / Smart Bridge Redirect.'
            : 'Complete operations handbook: 1-Click AI Content & Excel Batch, Chat AI & 10-Tool Cowork Agent, Postiz Social Hub, and Meta CAPI / Smart Bridge Ads Tracking.'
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
                      ? 'Kết nối Postiz (FB, IG, Threads, TikTok), xem trước giao diện điện thoại và quản lý lịch Timeline.'
                      : 'Connect Postiz channels, preview authentic mobile mockups, and manage Timeline schedules.',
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
                    <li>• {isVi ? 'Chọn "Tạo Brand mới" hoặc "Chọn Brand có sẵn" từ danh bạ.' : 'Choose "New Brand" or pick an existing Store.'}</li>
                    <li>• {isVi ? 'Nhập Tên Brand + Link trang chủ/Affiliate (từ khóa SEO để trống AI tự nghiên cứu).' : 'Enter Brand Name + Affiliate URL (SEO keyword optional).'}</li>
                    <li>• {isVi ? 'Chọn số Coupon tự tạo (mặc định 3) và Dàn ý bài viết.' : 'Pick Coupon count (default 3) & Outline preset.'}</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <FileSpreadsheet size={14} className="text-emerald-600" />
                    {isVi ? '2. Chạy Hàng Loạt (Excel / Sheet)' : '2. Excel / Google Sheet Batch'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-600">
                    <li>• {isVi ? 'Bấm "Chạy Hàng Loạt (Excel / CSV)" → tải file mẫu .xlsx.' : 'Click "Batch Upload (Excel / CSV)" → download template.'}</li>
                    <li>• {isVi ? 'Nhiều dòng cùng 1 Brand tự gom thành 1 Job AI + nhiều Offer riêng (tiết kiệm Credit).' : 'Multiple rows with the same Brand auto-group into 1 AI job + separate Offers.'}</li>
                    <li>• {isVi ? 'Hoặc dán thẳng link Google Sheet (chế độ Viewer).' : 'Or paste a public Google Sheet link directly.'}</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                  <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                    <Share2 size={14} className="text-emerald-600" />
                    {isVi ? '3. Tự động tạo bài Social luôn' : '3. Auto-Create Social Posts'}
                  </div>
                  <ul className="space-y-1.5 text-[11.5px] text-slate-700">
                    <li>• {isVi ? 'Tích chọn "Tự động tạo bài Social luôn" (áp dụng cho cả từng bài & file Import).' : 'Enable "Auto-create Social posts" for single & CSV batch jobs.'}</li>
                    <li>• {isVi ? 'Chọn số bài Social / 1 Review (1 · 2 · 3 · 5 bài) + Văn phong + Lịch đăng.' : 'Pick 1/2/3/5 Social posts per review + angle + schedule mode.'}</li>
                    <li>• {isVi ? 'Hệ thống tự xoay góc viết và rải khung giờ trống không bao giờ trùng lịch!' : 'Auto-rotates angles and spaces posts into collision-free time slots.'}</li>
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
                      {isVi ? 'Mạng Xã Hội (Postiz Hub), Preview Điện Thoại & Timeline' : 'Social Publishing, Mobile Previews & Timeline'}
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
                    <li>• <strong>{isVi ? 'Hàng 1 (Cài đặt):' : 'Row 1 (Controls):'}</strong> {isVi ? 'Chọn Brand → bài Review → Văn phong → Kho ảnh (MinIO / Pixabay Stock) → bấm "AI Viết Nháp 4 Nền Tảng".' : 'Pick Brand → Review → Voice → Shared Media (MinIO/Stock) → click AI Draft.'}</li>
                    <li>• <strong>{isVi ? 'Hàng 2 (Preview thực tế):' : 'Row 2 (Live Mockups):'}</strong> {isVi ? 'Tự động chỉ hiển thị đúng các kênh đã kết nối & tick chọn trên Postiz với giao diện y hệt app Facebook, Instagram, Threads, TikTok trên điện thoại.' : 'Dynamically renders only selected Postiz channels in authentic FB, IG, Threads & TikTok phone frames.'}</li>
                    <li>• {isVi ? 'Chuyển nhanh 1-click giữa chế độ "Xem thực tế" và "Sửa chữ" ngay trên từng điện thoại.' : 'Toggle 1-click between Live Preview and Edit mode per phone.'}</li>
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
