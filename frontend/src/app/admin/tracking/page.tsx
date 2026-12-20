'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  SlidersHorizontal,
  Code2,
  AlertTriangle,
  Plus,
  Zap,
  Trash2,
  RotateCcw,
  RefreshCw,
  HelpCircle,
  Copy,
  MousePointerClick,
  DollarSign,
  CheckCircle2,
  XCircle,
  Info,
  Link2,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { SITE_URL } from '@/constants/site';
import { useAdminI18n } from '@/context/AdminI18nContext';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableShell from '@/components/admin/AdminTableShell';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';

interface TrackingOverview {
  clicksLast24h: number;
  totalClicks: number;
  totalConversions: number;
  approvedPayoutUsd: number;
  capiSentCount: number;
  capiFailedCount: number;
  lpTotalLast24h: number;
  lpBrokenLast24h: number;
  brokenTrackingAlert: boolean;
}
interface PixelRow {
  id: number;
  platform: string;
  name: string;
  pixelId: string;
  testEventCode?: string;
  scope?: string;
  storeId?: number | null;
  categoryIds?: number[];
  clickEventName: string;
  conversionEventName: string;
}
interface CategoryOption {
  id: number;
  name: string;
}
interface StoreOption {
  id: number;
  name: string;
}
interface ConversionRow {
  id: number;
  network: string;
  orderId: string;
  orderStatus: string;
  payout: number;
  currency: string;
  capiStatus: string;
  capiResponse?: string;
  socialPostId?: number;
}
interface ClickRow {
  id: number;
  clickId: string;
  platform?: string;
  utmSource?: string;
  utmCampaign?: string;
  fbclid?: string;
  ttclid?: string;
  landingUrl?: string;
  createdAt?: string;
}

interface RedirectLinkRow {
  id: string;
  slug: string;
  name: string;
  targetUrl: string;
  mode: 'bridge' | 'instant' | string;
  platform: 'meta' | 'tiktok' | 'google' | string;
  utmCampaign?: string;
  utmContent?: string;
  categoryId?: number | null;
  categoryName?: string;
  clicks: number;
  createdAt?: string;
}

export default function AdminTrackingHubPage() {
  const { t, locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [tab, setTab] = useState<'overview' | 'pixels' | 'redirect' | 'guide'>('overview');
  const [redirectLinks, setRedirectLinks] = useState<RedirectLinkRow[]>([]);
  const [redirectTargetUrl, setRedirectTargetUrl] = useState('');
  const [redirectName, setRedirectName] = useState('');
  const [redirectSlug, setRedirectSlug] = useState('');
  const [redirectMode, setRedirectMode] = useState<'bridge' | 'instant'>('bridge');
  const [redirectPlatform, setRedirectPlatform] = useState<'meta' | 'tiktok' | 'google'>('meta');
  const [redirectCampaign, setRedirectCampaign] = useState('');
  const [redirectContent, setRedirectContent] = useState('');
  const [redirectCategoryId, setRedirectCategoryId] = useState<string>('');
  const [creatingRedirect, setCreatingRedirect] = useState(false);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [overviewSubTab, setOverviewSubTab] = useState<'conversions' | 'clicks'>('conversions');
  const [overview, setOverview] = useState<TrackingOverview | null>(null);
  const [pixels, setPixels] = useState<PixelRow[]>([]);
  const [conversions, setConversions] = useState<ConversionRow[]>([]);
  const [recentClicks, setRecentClicks] = useState<ClickRow[]>([]);
  const [postbackCfg, setPostbackCfg] = useState<{ trackJsUrl?: string; postbackTemplates?: Record<string, string> }>({});
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [lastTestResult, setLastTestResult] = useState<{ pixelName: string; ok: boolean; httpStatus: number; detail?: string } | null>(null);

  const [form, setForm] = useState({
    platform: 'META',
    name: '',
    pixelId: '',
    accessToken: '',
    testEventCode: '',
    scope: 'GLOBAL',
    storeId: '' as string,
    categoryIds: [] as number[],
    filterMode: 'ALL_CLICK_ID',
    clickEventName: 'ViewContent',
    conversionEventName: 'Purchase',
    active: true,
  });

  function notify(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  async function loadAll() {
    const [oRes, pRes, cvRes, clkRes, cfgRes, rlRes, catRes, stRes] = await Promise.all([
      apiClient.get('/api/v1/admin/tracking/overview').catch(() => ({ data: { data: null } })),
      apiClient.get('/api/v1/admin/tracking/pixels').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/tracking/conversions?size=40').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/tracking/clicks?size=30').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/tracking/postback-config').catch(() => ({ data: { data: {} } })),
      apiClient.get('/api/v1/admin/tracking/redirect-links').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/categories?size=200').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/stores?size=200').catch(() => ({ data: { data: [] } })),
    ]);
    setOverview(oRes.data?.data ?? null);
    setPixels(Array.isArray(pRes.data?.data) ? pRes.data.data : []);
    setConversions(Array.isArray(cvRes.data?.data) ? cvRes.data.data : []);
    setRecentClicks(Array.isArray(clkRes.data?.data) ? clkRes.data.data : []);
    setPostbackCfg(cfgRes.data?.data ?? {});
    setRedirectLinks(Array.isArray(rlRes.data?.data) ? rlRes.data.data : []);
    const rawCats = catRes.data?.data?.content ?? catRes.data?.data?.items ?? catRes.data?.data ?? [];
    setCategories(Array.isArray(rawCats) ? rawCats.map((c: { id: number; name: string }) => ({ id: c.id, name: c.name })) : []);
    const rawStores = stRes.data?.data?.content ?? stRes.data?.data?.items ?? stRes.data?.data ?? [];
    setStores(Array.isArray(rawStores) ? rawStores.map((s: { id: number; name: string }) => ({ id: s.id, name: s.name })) : []);
  }

  async function createRedirectLink(e: FormEvent) {
    e.preventDefault();
    if (!redirectTargetUrl.trim()) {
      notify(isVi ? 'Vui lòng nhập Link đích của Brand (Link Ref/Affiliate).' : 'Please enter the Brand / Affiliate URL.', 'err');
      return;
    }
    setCreatingRedirect(true);
    try {
      const catIdNum = redirectCategoryId ? Number(redirectCategoryId) : null;
      const catObj = catIdNum ? categories.find((c) => c.id === catIdNum) : undefined;
      const res = await apiClient.post('/api/v1/admin/tracking/redirect-links', {
        targetUrl: redirectTargetUrl.trim(),
        name: redirectName.trim(),
        slug: redirectSlug.trim(),
        mode: redirectMode,
        platform: redirectPlatform,
        utmCampaign: redirectCampaign.trim(),
        utmContent: redirectContent.trim(),
        categoryId: catIdNum,
        categoryName: catObj?.name || '',
      });
      const created: RedirectLinkRow | undefined = res.data?.data;
      setRedirectTargetUrl('');
      setRedirectName('');
      setRedirectSlug('');
      setRedirectCampaign('');
      setRedirectContent('');
      setRedirectCategoryId('');
      if (created) {
        setRedirectLinks((prev) => [created, ...prev]);
        notify(isVi ? `Đã tạo link /${created.mode === 'instant' ? 'go' : 'r'}/${created.slug}!` : `Created /${created.mode === 'instant' ? 'go' : 'r'}/${created.slug}!`);
      } else {
        await loadAll();
      }
    } catch {
      notify(isVi ? 'Tạo link thất bại. Kiểm tra lại định dạng URL.' : 'Failed to create redirect link.', 'err');
    } finally {
      setCreatingRedirect(false);
    }
  }

  async function deleteRedirectLink(id: string) {
    try {
      await apiClient.delete(`/api/v1/admin/tracking/redirect-links/${encodeURIComponent(id)}`);
      setRedirectLinks((prev) => prev.filter((item) => item.id !== id));
      notify(isVi ? 'Đã xóa link redirect.' : 'Redirect link deleted.');
    } catch {
      notify(isVi ? 'Xóa link thất bại.' : 'Failed to delete link.', 'err');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function savePixel(e: FormEvent) {
    e.preventDefault();
    if (form.scope === 'CATEGORY' && form.categoryIds.length === 0) {
      notify(isVi ? 'Vui lòng chọn ít nhất 1 Danh mục cho Pixel này.' : 'Please select at least 1 category.', 'err');
      return;
    }
    if (form.scope === 'STORE' && !form.storeId) {
      notify(isVi ? 'Vui lòng chọn 1 Brand cho Pixel này.' : 'Please select a brand/store.', 'err');
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/api/v1/admin/tracking/pixels', {
        ...form,
        storeId: form.scope === 'STORE' && form.storeId ? Number(form.storeId) : null,
        categoryIds: form.scope === 'CATEGORY' ? form.categoryIds : [],
      });
      setForm({ ...form, name: '', pixelId: '', accessToken: '', testEventCode: '', storeId: '', categoryIds: [] });
      notify(isVi ? 'Đã lưu Pixel thành công!' : 'Pixel added successfully!');
      await loadAll();
    } catch {
      notify(isVi ? 'Lưu Pixel thất bại. Kiểm tra lại Pixel ID & Access Token.' : 'Failed to save Pixel. Please check your inputs.', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function testPixel(p: PixelRow) {
    setTestingId(p.id);
    try {
      const res = await apiClient.post(`/api/v1/admin/tracking/test-flow/${p.id}`);
      const d = res.data?.data;
      setLastTestResult({
        pixelName: `${p.name} (${p.platform})`,
        ok: Boolean(d?.ok),
        httpStatus: Number(d?.httpStatus ?? 0),
        detail: d?.body || d?.message || '',
      });
      notify(`Test CAPI: ${d?.ok ? 'OK' : 'FAILED'} (HTTP ${d?.httpStatus})`, d?.ok ? 'ok' : 'err');
    } catch {
      setLastTestResult({ pixelName: `${p.name} (${p.platform})`, ok: false, httpStatus: 0, detail: 'Network or server error' });
      notify(isVi ? 'Gửi sự kiện Test CAPI thất bại.' : 'Test CAPI request failed.', 'err');
    } finally {
      setTestingId(null);
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text);
    notify(isVi ? 'Đã sao chép vào bộ nhớ tạm!' : t('Copied to clipboard!'));
  }

  const publicOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : SITE_URL.replace(/\/+$/, '');
  const normalizePublicUrl = (raw?: string) => {
    if (!raw) return '';
    if (/^https?:\/\/(host\.docker\.internal|127\.0\.0\.1|localhost)(:\d+)?/i.test(raw)) {
      return raw.replace(/^https?:\/\/(host\.docker\.internal|127\.0\.0\.1|localhost)(:\d+)?/i, publicOrigin);
    }
    return raw;
  };
  const resolvedTrackJsUrl = normalizePublicUrl(postbackCfg.trackJsUrl) || `${publicOrigin}/track.js`;
  const trackSnippet = `<script src="${resolvedTrackJsUrl}" defer></script>`;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={Activity}
        title={isVi ? 'Quảng Cáo & S2S Tracking' : 'Ads & S2S Affiliate Tracking'}
        description={
          isVi
            ? 'Gắn Meta CAPI / TikTok EAPI (bắn cả ViewContent khi click & Purchase khi có đơn), nhận Postback S2S và tự cảnh báo lỗi track.js.'
            : 'Connect Meta CAPI / TikTok EAPI (fires ViewContent on click & Purchase on conversion), receive S2S postbacks, and detect broken tracking.'
        }
      >
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw size={13} /> {isVi ? 'Làm mới' : 'Refresh'}
        </button>
      </AdminPageHeader>

      {overview?.brokenTrackingAlert && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-semibold">
          <AlertTriangle size={16} />
          {isVi
            ? `Cảnh báo: ${overview.lpBrokenLast24h}/${overview.lpTotalLast24h} lượt truy cập Landing Page trong 24h qua bị thiếu fbclid/ttclid!`
            : `Alert: ${overview.lpBrokenLast24h}/${overview.lpTotalLast24h} LP visits in last 24h are missing fbclid/ttclid!`}
        </div>
      )}

      {/* Framed Main 3-Tab Work-First Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['overview', isVi ? `1. Đơn hàng & Link Ads (${conversions.length})` : `1. Conversions & Ads Links (${conversions.length})`, Activity],
              ['pixels', isVi ? `2. Cấu hình Pixel (${pixels.length})` : `2. Pixel Setup (${pixels.length})`, SlidersHorizontal],
              ['guide', isVi ? '3. Hướng dẫn Postback' : '3. Postback Guide', Code2],
            ] as const
          ).map(([k, label, Icon]) => {
            const isActive = k === 'overview' ? (tab === 'overview' || tab === 'redirect') : tab === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-brand-primary text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon size={15} /> {label}
              </button>
            );
          })}
        </div>

        {(tab === 'overview' || tab === 'redirect') && (
          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                tab === 'overview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity size={12} /> {isVi ? 'Đơn hàng & Clicks' : 'Orders & Clicks'}
            </button>
            <button
              type="button"
              onClick={() => setTab('redirect')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                tab === 'redirect' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 size={12} /> {isVi ? 'Link Redirect /r/' : 'Ads Redirect /r/'}
            </button>
          </div>
        )}
      </div>

      {/* Readiness Status Strip */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          ✓ {isVi ? 'Tracking Website chính: Đang hoạt động' : 'Main Site Tracking: Active'}
        </span>
        <button
          type="button"
          onClick={() => setTab('pixels')}
          className={`px-2.5 py-1 rounded-full border cursor-pointer ${
            pixels.length > 0 ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          {pixels.length > 0
            ? isVi ? `✓ Đã cấu hình ${pixels.length} Pixel` : `✓ ${pixels.length} Pixel(s) Configured`
            : isVi ? '! Chưa có Pixel — Bấm để thêm' : '! No Pixel Yet — Click to Add'}
        </button>
        <button
          type="button"
          onClick={() => setTab('guide')}
          className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 cursor-pointer"
        >
          ? {isVi ? 'Hướng dẫn Postback & Webcake' : 'Postback & Webcake Setup'}
        </button>
      </div>

      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold ${
            toast.type === 'err' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* TAB 1: OVERVIEW + CONVERSIONS + RECENT CLICKS */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* 4 Prominent KPI Cards with Large Circular Icons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
              <div>
                <div className="text-3xl font-black text-blue-600 leading-none">
                  {overview?.clicksLast24h ?? 0} <span className="text-base font-bold text-slate-400">/ {overview?.totalClicks ?? 0}</span>
                </div>
                <div className="text-xs font-bold text-slate-700 mt-2">{isVi ? 'Clicks 24h / Tổng' : 'Clicks 24h / Total'}</div>
              </div>
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <MousePointerClick size={22} />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
              <div>
                <div className="text-3xl font-black text-emerald-600 leading-none">
                  ${Number(overview?.approvedPayoutUsd ?? 0).toFixed(2)}
                </div>
                <div className="text-xs font-bold text-slate-700 mt-2">{isVi ? 'Hoa hồng Approved' : 'Approved Payout'}</div>
              </div>
              <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <DollarSign size={22} />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
              <div>
                <div className="text-3xl font-black text-sky-600 leading-none">{overview?.capiSentCount ?? 0}</div>
                <div className="text-xs font-bold text-slate-700 mt-2">{isVi ? 'CAPI Đã bắn thành công' : 'CAPI Events Sent'}</div>
              </div>
              <div className="w-12 h-12 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <CheckCircle2 size={22} />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
              <div>
                <div className="text-3xl font-black text-rose-600 leading-none">{overview?.capiFailedCount ?? 0}</div>
                <div className="text-xs font-bold text-slate-700 mt-2">{isVi ? 'CAPI Lỗi cần chạy lại' : 'CAPI Failed'}</div>
              </div>
              <div className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <XCircle size={22} />
              </div>
            </div>
          </div>

          {/* Sub-tab switcher: Postback Conversions vs Recent Clicks */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOverviewSubTab('conversions')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                overviewSubTab === 'conversions'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isVi ? `Đơn hàng Postback (${conversions.length})` : `Postback Conversions (${conversions.length})`}
            </button>
            <button
              type="button"
              onClick={() => setOverviewSubTab('clicks')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                overviewSubTab === 'clicks'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isVi ? `Click ghi nhận gần đây (${recentClicks.length})` : `Recent Clicks (${recentClicks.length})`}
            </button>
          </div>

          {overviewSubTab === 'conversions' ? (
            <AdminTableShell
              columns={[
                { label: isVi ? 'Network / Mã đơn' : 'Network / Order' },
                { label: isVi ? 'Trạng thái đơn' : 'Order Status' },
                { label: isVi ? 'Hoa hồng' : 'Payout' },
                { label: 'CAPI' },
                { label: isVi ? 'Chạy lại' : 'Retry', className: 'text-right' },
              ]}
              isEmpty={conversions.length === 0}
              emptyMessage={isVi ? 'Chưa có đơn hàng Postback nào được ghi nhận.' : 'No postback conversions recorded yet.'}
            >
              {conversions.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono font-bold">
                    {c.network.toUpperCase()} · {c.orderId}
                  </td>
                  <td className="py-2.5 px-4 font-bold">{c.orderStatus}</td>
                  <td className="py-2.5 px-4 font-bold text-emerald-700">${Number(c.payout).toFixed(2)}</td>
                  <td className="py-2.5 px-4 font-bold">{c.capiStatus}</td>
                  <td className="py-2.5 px-4 text-right">
                    {c.capiStatus !== 'SENT' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiClient.post(`/api/v1/admin/tracking/conversions/${c.id}/retry`);
                          await loadAll();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 cursor-pointer"
                      >
                        <RotateCcw size={12} /> {isVi ? 'Bắn lại' : 'Retry'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </AdminTableShell>
          ) : (
            <AdminTableShell
              columns={[
                { label: 'Click ID' },
                { label: isVi ? 'Nền tảng' : 'Platform' },
                { label: isVi ? 'Tín hiệu Ads / UTM' : 'Ads Signal / UTM' },
                { label: 'Landing URL' },
                { label: isVi ? 'Thời gian' : 'Time', className: 'text-right' },
              ]}
              isEmpty={recentClicks.length === 0}
              emptyMessage={isVi ? 'Chưa có lượt click tracking nào được ghi nhận.' : 'No tracking clicks recorded yet.'}
            >
              {recentClicks.map((clk) => (
                <tr key={clk.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-[11px] font-bold text-slate-800">{clk.clickId}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        clk.platform === 'TIKTOK'
                          ? 'bg-cyan-50 text-cyan-800 border border-cyan-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {clk.platform || 'META'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-[11px] text-slate-600">
                    {clk.fbclid && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px]">fbclid</span>}
                    {clk.ttclid && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 font-mono text-[10px]">ttclid</span>}
                    {clk.utmSource ? `utm: ${clk.utmSource}` : !clk.fbclid && !clk.ttclid ? 'Direct / Organic' : ''}
                  </td>
                  <td className="py-2.5 px-4 text-[11px] text-slate-500 max-w-xs truncate">{clk.landingUrl || '—'}</td>
                  <td className="py-2.5 px-4 text-right text-[11px] text-slate-400 whitespace-nowrap">
                    {clk.createdAt ? new Date(clk.createdAt).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </AdminTableShell>
          )}
        </div>
      )}

      {/* TAB 2: PIXELS */}
      {tab === 'pixels' && (
        <div className="space-y-4">
          <details className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 text-xs text-indigo-950">
            <summary className="font-black cursor-pointer flex items-center gap-1.5">
              <HelpCircle size={15} className="text-indigo-600" />
              {isVi
                ? 'Chưa biết lấy Pixel ID, Access Token & Test Code ở đâu? Bấm xem hướng dẫn chi tiết'
                : 'Need help finding Pixel ID, Access Token & Test Code? Click for step-by-step guide'}
            </summary>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] leading-relaxed">
              <div className="bg-white/90 rounded-xl p-3 border border-indigo-100 space-y-1">
                <div className="font-black text-indigo-900">A. Meta Pixel &amp; CAPI (Facebook / Instagram / Threads)</div>
                <div>1. {isVi ? 'Mở' : 'Open'} <strong>Meta Events Manager</strong> → <strong>Data Sources</strong> → {isVi ? 'chọn Pixel của bạn.' : 'select your Pixel.'}</div>
                <div>2. Copy <strong>Dataset ID / Pixel ID</strong> {isVi ? 'dán vào ô' : 'into'} <em>Pixel ID</em>.</div>
                <div>3. {isVi ? 'Vào' : 'Open'} <strong>Settings</strong> → <strong>Conversions API</strong> → <strong>Generate access token</strong> → {isVi ? 'dán vào ô' : 'paste into'} <em>Access Token</em>.</div>
                <div>4. ({isVi ? 'Tùy chọn' : 'Optional'}) {isVi ? 'Mở tab' : 'Open'} <strong>Test Events</strong>, copy mã <code>TESTxxxxx</code> {isVi ? 'dán vào' : 'into'} <em>Test Code</em> {isVi ? 'rồi bấm' : 'then click'} <strong>1-Click Test</strong>.</div>
              </div>
              <div className="bg-white/90 rounded-xl p-3 border border-indigo-100 space-y-1">
                <div className="font-black text-indigo-900">B. TikTok Events API (EAPI v1.3)</div>
                <div>1. {isVi ? 'Mở' : 'Open'} <strong>TikTok Ads Manager</strong> → <strong>Tools → Events → Web Events</strong>.</div>
                <div>2. {isVi ? 'Chọn Pixel → copy' : 'Select your Pixel → copy'} <strong>Pixel ID</strong>.</div>
                <div>3. {isVi ? 'Vào' : 'Open'} <strong>Settings → Events API</strong> → <strong>Generate Access Token</strong> → {isVi ? 'dán vào' : 'paste into'} <em>Access Token</em>.</div>
                <div>4. {isVi ? 'Sau khi test OK thì xóa Test Code để ghi nhận đơn chạy quảng cáo thật.' : 'Remove Test Code after verifying so live conversions are recorded.'}</div>
              </div>
            </div>
          </details>

          <form onSubmit={savePixel} autoComplete="off" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {isVi ? 'Nền tảng Ads' : 'Ad Platform'}
                </label>
                <AdminSearchableSelect
                  value={form.platform}
                  onChange={(val) => setForm({ ...form, platform: val })}
                  searchable={false}
                  options={[
                    { value: 'META', label: 'META (FB / IG)' },
                    { value: 'TIKTOK', label: 'TIKTOK EAPI' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {isVi ? 'Tên gợi nhớ *' : 'Pixel Name *'}
                </label>
                <input
                  required
                  name="pixel_friendly_name"
                  autoComplete="off"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={isVi ? 'vd: Meta Pixel Chính' : 'e.g. Main Meta Pixel'}
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Pixel ID *</label>
                <input
                  required
                  name="ad_pixel_dataset_id"
                  autoComplete="off"
                  value={form.pixelId}
                  onChange={(e) => setForm({ ...form, pixelId: e.target.value })}
                  placeholder="vd: 123456789012345"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {isVi ? 'Test Code (tùy chọn)' : 'Test Code (optional)'}
                </label>
                <input
                  name="ad_pixel_test_code"
                  autoComplete="off"
                  value={form.testEventCode}
                  onChange={(e) => setForm({ ...form, testEventCode: e.target.value })}
                  placeholder="TEST12345"
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                />
              </div>
            </div>

            {/* Pixel Routing Scope: GLOBAL / CATEGORY / STORE */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-black uppercase text-slate-700">
                  {isVi ? 'Phạm vi bắn Pixel & CAPI (Ưu tiên: Brand → Danh mục → Toàn site)' : 'Pixel & CAPI Scope (Priority: Store → Category → Global)'}
                </label>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      ['GLOBAL', isVi ? 'Toàn site (Dự phòng)' : 'Global (Fallback)'],
                      ['CATEGORY', isVi ? 'Theo Danh mục (Khuyên dùng)' : 'By Category'],
                      ['STORE', isVi ? 'Theo 1 Brand' : 'By Brand'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm({ ...form, scope: val })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        form.scope === val
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {form.scope === 'CATEGORY' && (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500">
                    {isVi
                      ? `Chọn 1 hoặc nhiều Danh mục (tải động từ website — đã chọn ${form.categoryIds.length}):`
                      : `Select 1 or more categories (${form.categoryIds.length} selected):`}
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                    {categories.length === 0 ? (
                      <span className="text-xs text-slate-400">{isVi ? 'Chưa có danh mục nào.' : 'No categories found.'}</span>
                    ) : (
                      categories.map((cat) => {
                        const checked = form.categoryIds.includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                categoryIds: checked
                                  ? prev.categoryIds.filter((id) => id !== cat.id)
                                  : [...prev.categoryIds, cat.id],
                              }))
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              checked
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-indigo-50'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {cat.name}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {form.scope === 'STORE' && (
                <div className="max-w-sm">
                  <AdminSearchableSelect
                    value={form.storeId}
                    onChange={(val) => setForm({ ...form, storeId: val })}
                    options={[
                      { value: '', label: isVi ? '-- Chọn Brand / Store --' : '-- Select Brand --' },
                      ...stores.map((s) => ({ value: String(s.id), label: s.name })),
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {isVi ? 'Sự kiện khi Click Ads (CAPI)' : 'Click CAPI Event'}
                </label>
                <AdminSearchableSelect
                  value={form.clickEventName}
                  onChange={(val) => setForm({ ...form, clickEventName: val })}
                  searchable={false}
                  options={[
                    { value: 'ViewContent', label: 'ViewContent (Khuyên dùng)' },
                    { value: 'PageView', label: 'PageView (Xem trang)' },
                    { value: 'InitiateCheckout', label: 'InitiateCheckout (Bấm mua)' },
                  ]}
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  {isVi ? 'Sự kiện khi có Đơn (Postback)' : 'Conversion Event'}
                </label>
                <AdminSearchableSelect
                  value={form.conversionEventName}
                  onChange={(val) => setForm({ ...form, conversionEventName: val })}
                  searchable={false}
                  options={[
                    { value: 'Purchase', label: 'Purchase (Mua hàng)' },
                    { value: 'Lead', label: 'Lead (Khách tiềm năng)' },
                  ]}
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Access Token (Meta CAPI / TikTok EAPI) *
                </label>
                <input
                  required
                  type="password"
                  name="ad_pixel_access_token"
                  autoComplete="new-password"
                  value={form.accessToken}
                  onChange={(e) => setForm({ ...form, accessToken: e.target.value })}
                  placeholder="EAA..."
                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  <Plus size={14} /> {busy ? (isVi ? 'Đang lưu...' : 'Saving...') : isVi ? 'Thêm Pixel' : 'Add Pixel'}
                </button>
              </div>
            </div>
          </form>

          {lastTestResult && (
            <div
              className={`p-4 rounded-2xl border text-xs space-y-1 ${
                lastTestResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div className="font-black">
                {lastTestResult.ok ? '✓' : '✕'} {lastTestResult.pixelName} — HTTP {lastTestResult.httpStatus}
              </div>
              {lastTestResult.detail && <div className="font-mono text-[11px] opacity-80 break-all">{lastTestResult.detail}</div>}
            </div>
          )}

          <AdminTableShell
            columns={[
              { label: 'Pixel' },
              { label: isVi ? 'Phạm vi (Ngành / Brand)' : 'Scope' },
              { label: 'Pixel ID' },
              { label: isVi ? 'Sự kiện Click → Đơn' : 'Click → Conv Events' },
              { label: isVi ? 'Thao tác' : 'Actions', className: 'text-right' },
            ]}
            isEmpty={pixels.length === 0}
            emptyMessage={isVi ? 'Chưa cấu hình Pixel nào.' : 'No pixels configured yet.'}
          >
            {pixels.map((p) => {
              const scope = (p.scope || 'GLOBAL').toUpperCase();
              const catNames = (p.categoryIds || [])
                .map((cid) => categories.find((c) => c.id === cid)?.name || `#${cid}`);
              const storeName = p.storeId ? stores.find((s) => s.id === p.storeId)?.name || `Store #${p.storeId}` : '';
              return (
              <tr key={p.id}>
                <td className="py-2.5 px-4 font-bold">
                  {p.name} <span className="text-[10px] text-brand-primary">({p.platform})</span>
                </td>
                <td className="py-2.5 px-4">
                  {scope === 'CATEGORY' ? (
                    <div className="flex flex-wrap gap-1">
                      {catNames.length > 0 ? catNames.map((cn) => (
                        <span key={cn} className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                          {cn}
                        </span>
                      )) : (
                        <span className="text-[11px] text-amber-600 font-bold">Chưa chọn danh mục</span>
                      )}
                    </div>
                  ) : scope === 'STORE' ? (
                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                      Brand: {storeName}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {isVi ? 'Toàn site (Global)' : 'Global'}
                    </span>
                  )}
                </td>
                <td className="py-2.5 px-4 font-mono">{p.pixelId}</td>
                <td className="py-2.5 px-4">
                  <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-bold mr-1">
                    {p.clickEventName || 'ViewContent'}
                  </span>
                  →
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold ml-1">
                    {p.conversionEventName || 'Purchase'}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    disabled={testingId === p.id}
                    onClick={() => testPixel(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-700 cursor-pointer disabled:opacity-50"
                  >
                    <Zap size={12} /> {testingId === p.id ? (isVi ? 'Đang test...' : 'Testing...') : '1-Click Test'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(`/api/v1/admin/tracking/pixels/${p.id}`);
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 cursor-pointer"
                  >
                    <Trash2 size={12} /> {isVi ? 'Xóa' : 'Delete'}
                  </button>
                </td>
              </tr>
              );
            })}
          </AdminTableShell>
        </div>
      )}

      {/* TAB 3: SIMPLE ADS REDIRECT LINK GENERATOR + SAVED LIST */}
      {tab === 'redirect' && (() => {
        const origin =
          typeof window !== 'undefined' && window.location.origin
            ? window.location.origin.replace(/\/+$/, '')
            : SITE_URL.replace(/\/+$/, '');

        const buildSiteUrl = (item: RedirectLinkRow) => {
          const prefix = item.mode === 'instant' ? 'go' : 'r';
          const params = new URLSearchParams();
          if (item.platform) params.set('utm_source', item.platform);
          params.set('utm_medium', 'cpc');
          if (item.utmCampaign) params.set('utm_campaign', item.utmCampaign);
          if (item.utmContent) params.set('utm_content', item.utmContent);
          const qs = params.toString();
          return `${origin}/${prefix}/${encodeURIComponent(item.slug)}${qs ? `?${qs}` : ''}`;
        };

        return (
          <div className="space-y-5">
            {/* Top: Create Redirect Link Form */}
            <form onSubmit={createRedirectLink} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
              <div className="pb-3 border-b border-slate-100">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Link2 size={16} className="text-brand-primary" />
                  {isVi ? 'Tạo Link Redirect chạy Ads (Ghi nhận Pixel + Postback)' : 'Create Ads Redirect Link (Pixel + Postback)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isVi
                    ? 'Dán Link Brand (Link Ref/Affiliate) và ấn Tạo → hệ thống sinh 1 link ngay trên site để chạy Ads, tự bắt fbclid/ttclid, gắn click_id nhận Postback & bắn CAPI.'
                    : 'Paste any Brand / Affiliate URL and click Create to generate a tracked redirect link on your domain.'}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-6">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {isVi ? 'Link Brand (Link Ref / Affiliate) *' : 'Brand Destination URL (Ref / Affiliate) *'}
                  </label>
                  <input
                    required
                    type="text"
                    value={redirectTargetUrl}
                    onChange={(e) => setRedirectTargetUrl(e.target.value)}
                    placeholder="https://brand.com/?ref=your_affiliate_id"
                    className="w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 font-mono"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    {isVi ? 'Tên gợi nhớ (tùy chọn)' : 'Label (optional)'}
                  </label>
                  <input
                    type="text"
                    value={redirectName}
                    onChange={(e) => setRedirectName(e.target.value)}
                    placeholder={isVi ? 'VD: Baseus Sale T12' : 'e.g. Baseus Winter Sale'}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900"
                  />
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    {isVi ? 'Đuôi link / Slug (tùy chọn)' : 'Custom Slug (optional)'}
                  </label>
                  <input
                    type="text"
                    value={redirectSlug}
                    onChange={(e) => setRedirectSlug(e.target.value)}
                    placeholder={isVi ? 'Tự sinh nếu để trống' : 'Auto-generated if blank'}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {isVi ? 'Chế độ Redirect' : 'Redirect Mode'}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRedirectMode('bridge')}
                      className={`h-9 px-2 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        redirectMode === 'bridge'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Bridge 0.3s (/r/)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRedirectMode('instant')}
                      className={`h-9 px-2 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                        redirectMode === 'instant'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      302 Fast (/go/)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {isVi ? 'Nền tảng Quảng cáo' : 'Ad Platform'}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['meta', 'tiktok', 'google'] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => setRedirectPlatform(plat)}
                        className={`h-9 rounded-xl text-[11px] font-black uppercase border transition cursor-pointer ${
                          redirectPlatform === plat
                            ? 'bg-brand-primary text-white border-brand-primary'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {plat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    {isVi ? 'Danh mục bắn Pixel CAPI (tùy chọn)' : 'Category for Pixel CAPI (optional)'}
                  </label>
                  <select
                    value={redirectCategoryId}
                    onChange={(e) => setRedirectCategoryId(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800"
                  >
                    <option value="">{isVi ? '-- Tự động / Pixel Toàn site --' : '-- Auto / Global Pixel --'}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    utm_campaign ({isVi ? 'tùy chọn' : 'optional'})
                  </label>
                  <input
                    value={redirectCampaign}
                    onChange={(e) => setRedirectCampaign(e.target.value)}
                    placeholder="sale_t12"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                    utm_content ({isVi ? 'tùy chọn' : 'optional'})
                  </label>
                  <input
                    value={redirectContent}
                    onChange={(e) => setRedirectContent(e.target.value)}
                    placeholder="video_hook_1"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end pt-1">
                <button
                  type="submit"
                  disabled={creatingRedirect}
                  className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Plus size={15} />
                  {creatingRedirect
                    ? isVi ? 'Đang tạo...' : 'Creating...'
                    : isVi ? 'Tạo Link Redirect' : 'Create Redirect Link'}
                </button>
              </div>
            </form>

            {/* Bottom: Saved Redirect Links Table */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                  {isVi ? `Danh sách Link đã tạo (${redirectLinks.length})` : `Created Redirect Links (${redirectLinks.length})`}
                </h4>
              </div>

              <AdminTableShell
                columns={[
                  { label: isVi ? 'Link trên Site (Chạy Ads)' : 'Site Redirect Link' },
                  { label: isVi ? 'Link đích (Brand / Ref)' : 'Destination URL' },
                  { label: 'Clicks', className: 'text-center' },
                  { label: isVi ? 'Ngày tạo' : 'Created' },
                  { label: isVi ? 'Thao tác' : 'Actions', className: 'text-right' },
                ]}
                isEmpty={redirectLinks.length === 0}
                emptyMessage={
                  isVi
                    ? 'Chưa có link nào. Nhập Link Brand ở trên và bấm "Tạo Link Redirect" để bắt đầu.'
                    : 'No redirect links yet. Paste a Brand URL above and click "Create Redirect Link".'
                }
              >
                {redirectLinks.map((item) => {
                  const fullUrl = buildSiteUrl(item);
                  return (
                    <tr key={item.id}>
                      <td className="py-3 px-4 max-w-[360px]">
                        <div className="flex items-center gap-1.5 flex-wrap mb-1">
                          <span className="font-bold text-slate-900 text-xs">{item.name || item.slug}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                              item.mode === 'instant'
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {item.mode === 'instant' ? '/go/' : '/r/'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-black uppercase">
                            {item.platform || 'meta'}
                          </span>
                          {(item.categoryName || item.categoryId) && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                              {item.categoryName || categories.find((c) => c.id === item.categoryId)?.name || `#${item.categoryId}`}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-emerald-700 break-all">{fullUrl}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <div className="font-mono text-[11px] text-slate-600 truncate" title={item.targetUrl}>
                          {item.targetUrl}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center justify-center min-w-[32px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-xs font-black">
                          {item.clicks ?? 0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => copyText(fullUrl)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Copy size={12} /> Copy
                        </button>
                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200"
                        >
                          <ExternalLink size={12} /> {isVi ? 'Test' : 'Test'}
                        </a>
                        <button
                          type="button"
                          onClick={() => deleteRedirectLink(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 size={12} /> {isVi ? 'Xóa' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </AdminTableShell>
            </div>
          </div>
        );
      })()}

      {/* TAB 4: GUIDE & SNIPPETS */}
      {tab === 'guide' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 text-xs max-w-4xl">
          {/* Clear FAQ Callout: 1 Postback serves ALL Pixels */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-emerald-950 flex items-start gap-2.5">
            <Info size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-black">
                {isVi
                  ? '1 link Postback dùng chung cho cả Website (không cần tạo riêng cho từng Pixel)'
                  : '1 Shared Postback URL serves all Pixels automatically'}
              </div>
              <div className="text-[11px] leading-relaxed">
                {isVi
                  ? 'Hệ thống tự động gắn mã click_id kèm nguồn quảng cáo (fbclid → META, ttclid → TIKTOK). Khi khách click từ Ads, CAPI tự bắn sự kiện ViewContent; khi Affiliate Network gửi Postback đơn APPROVED về, hệ thống tự tra ngược click_id và bắn Purchase về đúng Pixel của nền tảng đó.'
                  : 'Every ad visit gets a unique click_id tagged with META (fbclid) or TIKTOK (ttclid). Clicks fire ViewContent asynchronously, and APPROVED S2S postbacks automatically route Purchase events to the matching platform Pixel.'}
              </div>
            </div>
          </div>

          <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4 text-indigo-950 space-y-1.5">
            <div className="font-black flex items-center gap-1.5">
              <HelpCircle size={15} className="text-indigo-600" />
              {isVi ? 'Quy trình cài đặt 3 bước đơn giản:' : '3-Step Tracking Setup (Beginner-Friendly):'}
            </div>
            <div>
              • <strong>{isVi ? 'Website chính:' : 'Main Website:'}</strong>{' '}
              {isVi
                ? 'Đã tích hợp sẵn tự động bắt fbclid/ttclid & gắn subId1=clk_... khi chuyển hướng /go/... — không cần gắn thêm script.'
                : 'Built-in tracker already captures ad IDs & appends subId1=clk_... on /go/... — no extra script required.'}
            </div>
            <div>
              • <strong>{isVi ? 'Landing Page rời (Webcake / LadiPage):' : 'External Landing Pages (Webcake / LadiPage):'}</strong>{' '}
              {isVi ? 'Copy đoạn script track.js 1 dòng bên dưới dán vào thẻ <head>.' : 'Copy the 1-line track.js snippet below into <head>.'}
            </div>
            <div>
              • <strong>{isVi ? 'Mạng Affiliate (Impact / CJ / ShareASale):' : 'Affiliate Networks (Impact / CJ / ShareASale):'}</strong>{' '}
              {isVi
                ? 'Dán link Postback tương ứng bên dưới vào mục Event Notifications / Postback của Network. Vòng đời: PENDING (lưu chờ) → APPROVED (bắn Purchase CAPI + cộng doanh thu MXH) → REJECTED (tự hoàn trừ).'
                : 'Paste the Postback URL below into your network settings. Lifecycle: PENDING → APPROVED (fires Purchase CAPI + Social revenue) → REJECTED (reverts refund).'}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-slate-800">
              {isVi ? 'Bước 1: Script cho Landing Page rời (Webcake / LadiPage)' : 'Step 1: External Landing Page Script (Webcake / LadiPage)'}
            </div>
            <div className="p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] flex items-center justify-between gap-2">
              <span className="truncate">{trackSnippet}</span>
              <button type="button" onClick={() => copyText(trackSnippet)} className="p-1.5 rounded-lg bg-slate-800 text-white cursor-pointer shrink-0">
                <Copy size={13} />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="font-bold text-slate-800">
              {isVi ? 'Bước 2: Dán link S2S Postback vào Affiliate Network' : 'Step 2: Paste S2S Postback URLs into Affiliate Networks'}
            </div>
            {postbackCfg.postbackTemplates &&
              Object.entries(postbackCfg.postbackTemplates).map(([net, url]) => {
                const displayUrl = normalizePublicUrl(url);
                return (
                  <div key={net}>
                    <div className="font-bold uppercase text-[10px] text-slate-500 mb-1">Postback {net}</div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[11px] flex items-center justify-between gap-2">
                      <span className="break-all">{displayUrl}</span>
                      <button
                        type="button"
                        onClick={() => copyText(displayUrl)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 cursor-pointer shrink-0"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
