'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  Sparkles,
  Tag,
  ExternalLink,
  Layers,
  CheckCircle2,
  Database,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { Card, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { copyToClipboard } from '@/lib/utils/clipboard';
import { useAdminI18n } from '@/context/AdminI18nContext';
import GtmEventSetupModal from '@/components/admin/GtmEventSetupModal';
import {
  GTM_CLASS_GET_COUPON,
  GTM_CLASS_VISIT_PARTNER,
  GTM_EVENT_GET_COUPON,
  GTM_EVENT_VISIT_PARTNER,
} from '@/lib/deals/affiliateAction';

interface DataLayerVarDoc {
  name: string;
  example: string;
  usedIn: string;
  descVi: string;
  descEn: string;
}

const DATA_LAYER_VAR_DOCS: DataLayerVarDoc[] = [
  {
    name: 'store_slug',
    example: '"key-nutrients"',
    usedIn: 'get_coupon_click, visit_partner_click',
    descVi: 'Định danh slug của thương hiệu (Store) mà khách vừa tương tác.',
    descEn: 'Slug identifier of the merchant store interacted with.',
  },
  {
    name: 'offer_id',
    example: '"9"',
    usedIn: 'get_coupon_click, visit_partner_click',
    descVi: 'ID của ưu đãi / coupon cụ thể trong hệ thống (rỗng nếu khách bấm nút Visit chung của Store).',
    descEn: 'Database ID of the specific offer/coupon (empty on general store-level Visit clicks).',
  },
  {
    name: 'coupon_code',
    example: '"SAVE25"',
    usedIn: 'get_coupon_click',
    descVi: 'Chuỗi mã giảm giá đã tự động copy vào bộ nhớ tạm của khách (rỗng nếu là Direct Deal không cần mã).',
    descEn: 'Promo code string copied to clipboard (empty for code-less Direct Deals).',
  },
  {
    name: 'has_code',
    example: 'true / false',
    usedIn: 'get_coupon_click',
    descVi: 'Cho biết offer có mã nhập tay (true = Get Code) hay ưu đãi giảm trực tiếp (false = Activate Deal).',
    descEn: 'Boolean flag indicating Promo Code (true) vs. Direct Deal (false).',
  },
  {
    name: 'placement',
    example: '"coupon_modal" | "store_sidebar"',
    usedIn: 'get_coupon_click, visit_partner_click',
    descVi: 'Vị trí nút khách đã bấm: offer_card (thẻ ưu đãi), coupon_modal (nút trong popup), store_sidebar, review_sidebar, outbound_link.',
    descEn: 'UI slot clicked: offer_card, coupon_modal, store_sidebar, review_sidebar, or outbound_link.',
  },
  {
    name: 'destination_url',
    example: '"/out/9?utm_source=..."',
    usedIn: 'visit_partner_click',
    descVi: 'Đường dẫn điều hướng affiliate (/out/{id} hoặc /go/{slug}) dẫn sang trang đối tác.',
    descEn: 'Cloaked outbound affiliate path (/out/{id} or /go/{slug}) redirecting to the partner.',
  },
  {
    name: 'page_path',
    example: '"/store/key-nutrients"',
    usedIn: 'get_coupon_click, visit_partner_click',
    descVi: 'Đường dẫn trang hiện tại nơi khách thực hiện hành vi click.',
    descEn: 'Pathname of the current page where the click occurred.',
  },
  {
    name: 'gclid',
    example: '"EAIaIQobChMI..."',
    usedIn: 'get_coupon_click, visit_partner_click',
    descVi: 'Google Click ID tự động lưu giữ từ lúc khách bấm quảng cáo Google Ads vào web (giữ nguyên kể cả khi khách chuyển trang).',
    descEn: 'Persisted Google Ads Click ID captured on landing across the entire visitor session.',
  },
  {
    name: 'ad_term',
    example: '"key nutrients promo code"',
    usedIn: 'get_coupon_click, visit_partner_click',
    descVi: 'Từ khóa quảng cáo (utm_term) khách đã tìm trên Google Ads trước khi vào trang.',
    descEn: 'Paid search keyword (utm_term) persisted from the initial landing URL.',
  },
];

function CopyCodePill({ value, highlight = false }: { value: string; highlight?: boolean }) {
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
      title="Click to copy"
      className={`inline-flex items-center gap-1.5 font-mono text-xs font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer active:scale-95 shrink-0 ${
        copied
          ? 'bg-emerald-600 border-emerald-600 text-white'
          : highlight
            ? 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800'
            : 'bg-white border-slate-200 text-slate-800 hover:border-brand-primary hover:text-brand-primary'
      }`}
    >
      <span>{value}</span>
      {copied ? <Check size={12} className="stroke-[3]" /> : <Copy size={12} className="opacity-75" />}
    </button>
  );
}

export default function GtmConversionGuideCard() {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  return (
    <>
      <GtmEventSetupModal
        isOpen={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
      />
    <Card className="p-6 sm:p-7 space-y-6 rounded-2xl border-slate-200/90">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="text-brand-primary shrink-0" size={19} />
              <span>
                {isVi
                  ? 'Bảng Mã Định Danh & Hướng Dẫn Cài Đặt Google Tag Manager (GTM)'
                  : 'Google Tag Manager (GTM) Static Selectors & Conversion Reference'}
              </span>
            </CardTitle>
            <Badge variant="success" className="text-[10px] rounded-full">
              {isVi ? 'Độc quyền • Cài 1 lần cho mọi Brand' : 'Exclusive • One-Time Setup for All Brands'}
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-500 leading-relaxed">
            {isVi
              ? 'Mỗi mã dưới đây được gắn độc quyền cho đúng 1 hành vi chuyển đổi duy nhất trên toàn bộ Store hiện tại và các Store tạo mới về sau (tuyệt đối không trùng với nút menu, tìm kiếm, đóng popup hay trang /admin).'
              : 'Each identifier below is strictly exclusive to its conversion action across all current and future stores (never shared with navigation, search, modal close, or /admin preview elements).'}
          </CardDescription>
        </div>

        <button
          type="button"
          onClick={() => setGuideModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 transition active:scale-95"
        >
          <BookOpen size={14} />
          <span>{isVi ? 'Mở Popup Hướng Dẫn Từng Bước' : 'Open Visual Setup Popup'}</span>
        </button>
      </div>

      {/* Detailed Breakdown of the 4 Core Codes (2 Actions x 2 Methods) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Action 1: Get Coupon */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-brand-primary/10 text-brand-primary flex items-center justify-center shrink-0 mt-0.5">
              <Tag size={16} />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs sm:text-sm font-black text-slate-900">
                {isVi ? 'Nhóm 1: Hành vi Bấm Lấy Mã Coupon / Mở Popup' : 'Group 1: Get Coupon / Reveal Offer Action'}
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {isVi
                  ? 'Áp dụng cho tất cả nút "Get Code" & "Activate Deal" của mọi Offer (trang Store, trang Search, khối Coupon ở Sidebar bài Review). Lúc này hệ thống tự copy mã và mở Popup, chưa chuyển sang web đối tác.'
                  : 'Applies exclusively to all public "Get Code" & "Activate Deal" offer buttons (Store page, Search page, Review sidebar coupons). Copies promo code and opens the popup without leaving the site.'}
              </p>
            </div>
          </div>

          <div className="space-y-3 bg-white rounded-xl border border-slate-200/80 p-3.5 text-xs">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                  {isVi ? 'Mã 1A — Tên Custom Event (Khuyên dùng):' : 'Code 1A — Custom Event Name (Recommended):'}
                </span>
                <CopyCodePill value={GTM_EVENT_GET_COUPON} highlight />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pl-5">
                {isVi
                  ? 'Sự kiện đẩy thẳng vào window.dataLayer ngay khi bấm nút lấy mã. Trong GTM chọn loại Trigger: "Custom Event" → Event name điền chính xác chuỗi này.'
                  : 'Pushed directly to window.dataLayer on coupon button click. In GTM use Trigger Type: "Custom Event" with this exact Event name.'}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-brand-primary shrink-0" />
                  {isVi ? 'Mã 1B — CSS Class tĩnh trên nút:' : 'Code 1B — Static Button CSS Class:'}
                </span>
                <CopyCodePill value={GTM_CLASS_GET_COUPON} />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pl-5">
                {isVi
                  ? 'Class HTML gắn độc quyền trên thẻ <button> lấy coupon (không nơi nào khác trên web dùng class này). Trong GTM chọn Trigger: "Click - All Elements" → Click Classes contains gtm-get-coupon.'
                  : 'Exclusive HTML class on public coupon <button> elements (unused anywhere else). In GTM use Trigger: "Click - All Elements" → Click Classes contains gtm-get-coupon.'}
              </p>
            </div>
          </div>
        </div>

        {/* Action 2: Visit Partner Site */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <ExternalLink size={16} />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs sm:text-sm font-black text-slate-900">
                {isVi ? 'Nhóm 2: Hành vi Bấm Sang Trang Đối Tác (Chuyển đổi chính)' : 'Group 2: Visit Partner Site (Primary Outbound Conversion)'}
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {isVi
                  ? 'Áp dụng cho nút "Visit {Brand}" / "Get Deal" bên trong Popup Coupon, nút "Visit Official {Brand}" ở Sidebar trang Store/Review, và mọi link affiliate (/go/*, /out/*) chèn trong bài viết.'
                  : 'Applies to "Visit {Brand}" / "Get Deal" inside the Coupon Popup, "Visit Official {Brand}" on Store/Review sidebars, and any inline /go/* or /out/* affiliate links in articles.'}
              </p>
            </div>
          </div>

          <div className="space-y-3 bg-white rounded-xl border border-slate-200/80 p-3.5 text-xs">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                  {isVi ? 'Mã 2A — Tên Custom Event (Khuyên dùng):' : 'Code 2A — Custom Event Name (Recommended):'}
                </span>
                <CopyCodePill value={GTM_EVENT_VISIT_PARTNER} highlight />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pl-5">
                {isVi
                  ? 'Sự kiện đẩy vào window.dataLayer đúng thời điểm khách bấm nút mở sang website đối tác. Đây là chuyển đổi giá trị cao nhất để tối ưu Google Ads Smart Bidding.'
                  : 'Pushed to window.dataLayer the moment a visitor clicks through to the merchant website. Ideal primary conversion signal for Google Ads Smart Bidding.'}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                  {isVi ? 'Mã 2B — CSS Class tĩnh trên nút:' : 'Code 2B — Static Link CSS Class:'}
                </span>
                <CopyCodePill value={GTM_CLASS_VISIT_PARTNER} />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pl-5">
                {isVi
                  ? 'Class HTML gắn độc quyền cho các nút/link đi ra trang đối tác (tách biệt hoàn toàn với gtm-get-coupon). Trong GTM chọn Trigger: "Click - All Elements" hoặc "Just Links" → Click Classes contains gtm-visit-partner.'
                  : 'Exclusive HTML class on outbound partner CTA links (completely separate from gtm-get-coupon). In GTM use "Click - All Elements" or "Just Links" → Click Classes contains gtm-visit-partner.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Data Layer Variables Dictionary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5">
        <div className="space-y-0.5">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <Database size={15} className="text-brand-primary" />
            <span>
              {isVi
                ? 'Giải thích chi tiết các Biến Data Layer đi kèm (Tùy chọn nâng cao)'
                : 'Detailed Data Layer Variables Reference (Optional Advanced Parameters)'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-500">
            {isVi
              ? 'Không bắt buộc phải cài nếu bạn chỉ cần đếm lượt chuyển đổi tổng. Chỉ tạo trong GTM (Variables → New → Data Layer Variable) khi muốn xem báo cáo tách theo từng Brand hoặc vị trí nút:'
              : 'Not required for standard Google Ads conversion counting. Create these in GTM (Variables → New → Data Layer Variable) only if you want granular per-store or per-slot reporting in GA4:'}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3">{isVi ? 'Tên biến (Copy)' : 'Variable Name'}</th>
                <th className="py-2.5 px-3">{isVi ? 'Ví dụ giá trị' : 'Example Value'}</th>
                <th className="py-2.5 px-3">{isVi ? 'Có trong Event' : 'Present In'}</th>
                <th className="py-2.5 px-3">{isVi ? 'Ý nghĩa chi tiết' : 'Description'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {DATA_LAYER_VAR_DOCS.map((item) => (
                <tr key={item.name} className="hover:bg-slate-50/60">
                  <td className="py-2.5 px-3 align-top whitespace-nowrap">
                    <CopyCodePill value={item.name} />
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    {item.example}
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono text-[11px] text-emerald-700 whitespace-nowrap">
                    {item.usedIn}
                  </td>
                  <td className="py-2.5 px-3 align-top text-[11px] text-slate-600 leading-relaxed min-w-[240px]">
                    {isVi ? item.descVi : item.descEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3-Step Quick Setup Instructions */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
          <Layers size={15} className="text-brand-primary" />
          <span>
            {isVi ? '3 bước cài đặt nhanh trong Google Tag Manager' : '3-Step Quick Setup in Google Tag Manager'}
          </span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
          <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-1.5">
            <div className="font-black text-slate-900">
              {isVi ? 'Bước 1: Tạo Trigger (Trình kích hoạt)' : 'Step 1: Create GTM Trigger'}
            </div>
            <p className="leading-relaxed">
              {isVi ? (
                <>
                  Vào <strong>Triggers → New → Custom Event</strong>, dán{' '}
                  <code className="font-mono font-bold text-slate-900">get_coupon_click</code> (hoặc{' '}
                  <code className="font-mono font-bold text-slate-900">visit_partner_click</code>) và giữ nguyên{' '}
                  <em>All Custom Events</em>.
                </>
              ) : (
                <>
                  Open <strong>Triggers → New → Custom Event</strong>, paste{' '}
                  <code className="font-mono font-bold text-slate-900">get_coupon_click</code> (or{' '}
                  <code className="font-mono font-bold text-slate-900">visit_partner_click</code>), and keep{' '}
                  <em>All Custom Events</em>.
                </>
              )}
            </p>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-1.5">
            <div className="font-black text-slate-900">
              {isVi ? 'Bước 2: Gắn Tag Google Ads / GA4' : 'Step 2: Attach Google Ads / GA4 Tag'}
            </div>
            <p className="leading-relaxed">
              {isVi ? (
                <>
                  Vào <strong>Tags → New → Google Ads Conversion Tracking</strong> (điền Conversion ID &amp; Label từ Google Ads), chọn Trigger vừa tạo ở Bước 1 rồi bấm <strong>Submit / Publish</strong>.
                </>
              ) : (
                <>
                  Open <strong>Tags → New → Google Ads Conversion Tracking</strong> (enter your Conversion ID &amp; Label), attach the Trigger from Step 1, then click <strong>Submit / Publish</strong>.
                </>
              )}
            </p>
          </div>

          <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 space-y-1.5">
            <div className="font-black text-slate-900">
              {isVi ? 'Bước 3: Kiểm thử bằng Tag Assistant' : 'Step 3: Verify in Preview Mode'}
            </div>
            <p className="leading-relaxed">
              {isVi ? (
                <>
                  Bấm <strong>Preview</strong> trong GTM, mở trang Store bất kỳ và click nút lấy mã / xem site để thấy sự kiện nhảy ngay trên Tag Assistant. <em>(Thao tác trong /admin tự động được loại trừ).</em>
                </>
              ) : (
                <>
                  Click <strong>Preview</strong> in GTM, open any public Store page, and test clicking both buttons in Tag Assistant. <em>(Clicks inside /admin are automatically excluded).</em>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </Card>
    </>
  );
}
