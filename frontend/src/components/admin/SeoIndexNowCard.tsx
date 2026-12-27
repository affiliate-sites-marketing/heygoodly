'use client';

import { useState } from 'react';
import {
  Zap,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Rocket,
  Search,
  Share2,
  Link2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { SITE_DOMAIN, SITE_NAME } from '@/constants/site';
import { STORAGE_KEYS } from '@/constants/ui-constants';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { useToast } from '@/context/ToastContext';
import { copyToClipboard } from '@/lib/utils/clipboard';

interface SeoIndexNowCardProps {
  canonicalUrl?: string;
  hasGoogleMeta?: boolean;
  hasSocialLinks?: boolean;
  onGoToGeneral?: () => void;
}

export default function SeoIndexNowCard({
  canonicalUrl,
  hasGoogleMeta,
  hasSocialLinks,
  onGoToGeneral,
}: SeoIndexNowCardProps) {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const { toast } = useToast();

  const [pinging, setPinging] = useState(false);
  const [copiedSitemap, setCopiedSitemap] = useState(false);
  const [lastResult, setLastResult] = useState<{
    ok: boolean;
    submittedCount?: number;
    httpStatus?: number;
    message?: string;
  } | null>(null);

  const baseOrigin = (canonicalUrl?.trim() || `https://${SITE_DOMAIN}`).replace(/\/+$/, '');
  const sitemapUrl = `${baseOrigin}/sitemap.xml`;

  const handleCopySitemap = async () => {
    await copyToClipboard(sitemapUrl);
    setCopiedSitemap(true);
    toast.success(
      isVi ? 'Đã sao chép đường dẫn Sitemap XML!' : 'Copied Sitemap XML URL to clipboard!'
    );
    setTimeout(() => setCopiedSitemap(false), 2000);
  };

  const handlePingIndexNow = async () => {
    setPinging(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) : null;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/internal-rpc/seo/indexnow', { method: 'POST', headers });
      const data = await res.json();
      setLastResult(data);
      if (data?.ok) {
        toast.success(
          isVi
            ? `Đã đẩy tức thì ${data.submittedCount} URL lên IndexNow (Bing, Yahoo, DuckDuckGo & ChatGPT Search)!`
            : `Submitted ${data.submittedCount} URLs to IndexNow (Bing, Yahoo, DuckDuckGo & ChatGPT Search)!`
        );
      } else {
        toast.error(
          data?.message ||
            (isVi
              ? `IndexNow phản hồi HTTP ${data?.httpStatus || res.status}`
              : `IndexNow returned HTTP ${data?.httpStatus || res.status}`)
        );
      }
    } catch (err: any) {
      toast.error(
        err?.message ||
          (isVi ? 'Không thể kết nối IndexNow.' : 'Failed to ping IndexNow.')
      );
    } finally {
      setPinging(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 border border-emerald-200/80 rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900">
              <Rocket size={16} className="text-emerald-600" />
              <span>
                {isVi
                  ? `Tăng tốc Lên Top Thương hiệu "${SITE_NAME}" & IndexNow Tức thì`
                  : `"${SITE_NAME}" Brand Top-1 SEO & Instant IndexNow`}
              </span>
            </span>
            <Badge variant="success" className="text-[10px]">
              {isVi ? 'Organization + WebSite JSON-LD Đã bật' : 'Organization + WebSite JSON-LD Active'}
            </Badge>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isVi
              ? 'Hệ thống đã nhúng sẵn Schema Thực thể Thương hiệu (Organization + Sitelinks Searchbox) vào HTML gốc. Bấm nút bên phải mỗi khi thêm Store / Coupon / Bài review mới để báo công cụ tìm kiếm lập chỉ mục ngay.'
              : 'Server-rendered Organization & WebSite SearchAction JSON-LD is active on your root HTML. Click Ping IndexNow whenever you publish new stores, coupons, or editorial reviews.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handlePingIndexNow}
          disabled={pinging}
          className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer shrink-0"
        >
          {pinging ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
          <span>{isVi ? 'Đẩy IndexNow Ngay (1-Click)' : 'Ping IndexNow Now (1-Click)'}</span>
        </button>
      </div>

      {lastResult && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
            lastResult.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={14} className="shrink-0" />
            {lastResult.ok
              ? isVi
                ? `Thành công (HTTP ${lastResult.httpStatus}): Đã gửi toàn bộ ${lastResult.submittedCount} URL công khai tới mạng lưới IndexNow.`
                : `Success (HTTP ${lastResult.httpStatus}): Submitted all ${lastResult.submittedCount} public URLs to IndexNow.`
              : lastResult.message || `HTTP ${lastResult.httpStatus}`}
          </span>
        </div>
      )}

      {/* 3-Step Brand Top-1 Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Search size={13} className="text-brand-primary" />
                <span>{isVi ? '1. Google Search Console' : '1. Google Search Console'}</span>
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  hasGoogleMeta
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {hasGoogleMeta ? (isVi ? 'Đã gắn mã' : 'Verified tag') : isVi ? 'Cần dán mã' : 'Add tag below'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isVi
                ? 'Dán thẻ Google Meta ở ô bên dưới, bấm Lưu, sau đó nộp Sitemap XML vào Google Search Console.'
                : 'Paste your Google verification tag below, save, then submit your Sitemap XML in GSC.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={handleCopySitemap}
              className="flex-1 h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              {copiedSitemap ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
              <span>{isVi ? 'Copy Sitemap' : 'Copy Sitemap'}</span>
            </button>
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noopener noreferrer"
              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-brand-primary inline-flex items-center gap-1 transition"
            >
              <span>GSC</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Share2 size={13} className="text-brand-primary" />
                <span>{isVi ? '2. Xác thực Mạng xã hội (sameAs)' : '2. Brand Social Entity (sameAs)'}</span>
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  hasSocialLinks
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {hasSocialLinks ? (isVi ? 'Đã kết nối' : 'Connected') : isVi ? 'Tùy chọn' : 'Recommended'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isVi
                ? `Điền link Fanpage / X / YouTube / TikTok của ${SITE_NAME} để Google nhận diện thực thể thương hiệu chính chủ.`
                : `Add official ${SITE_NAME} social URLs so Google links them into your Organization Knowledge Graph.`}
            </p>
          </div>
          {onGoToGeneral && (
            <button
              type="button"
              onClick={onGoToGeneral}
              className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center justify-center gap-1.5 transition cursor-pointer self-start"
            >
              <span>{isVi ? 'Mở tab Thương hiệu & MXH →' : 'Open Brand & Socials →'}</span>
            </button>
          )}
        </div>

        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 space-y-2 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Link2 size={13} className="text-brand-primary" />
                <span>{isVi ? '3. Cụm Từ khóa Kèm Thương hiệu' : '3. Brand + Store Topic Clusters'}</span>
              </span>
              <Badge variant="secondary" className="text-[10px]">SSR Ready</Badge>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isVi
                ? 'Trang /store/[slug] đã chuyển 100% SSR và tự động nối chéo với các bài Review liên quan để kéo từ khóa "[Brand] coupon" lên Top.'
                : '/store/[slug] pages are 100% SSR and cross-linked with editorial reviews to rank "[Brand] coupon & review" queries.'}
            </p>
          </div>
          <a
            href="/stores"
            target="_blank"
            rel="noopener noreferrer"
            className="h-7 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1.5 transition self-start"
          >
            <span>{isVi ? 'Xem Danh bạ Store SSR' : 'View SSR Store Directory'}</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    </div>
  );
}
