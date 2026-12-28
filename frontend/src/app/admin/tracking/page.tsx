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
  Pencil,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import {
  CapiStatus,
  ConversionOrderStatus,
  TrackingAdPlatform,
  TrackingPixelScope,
} from '@/constants/enums';
import {
  TRACKING_CLICK_EVENT_OPTIONS,
  TRACKING_CONVERSION_EVENT_OPTIONS,
  TRACKING_PIXEL_PLATFORM_OPTIONS,
  TRACKING_PIXEL_SCOPE_OPTIONS,
} from '@/constants/social';
import { SITE_URL } from '@/constants/site';
import { useAdminI18n } from '@/context/AdminI18nContext';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableShell from '@/components/admin/AdminTableShell';
import PixelPlatformGuidePanel from './_components/PixelPlatformGuidePanel';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';
import Pagination from '@/components/admin/Pagination';
import SocialBrandLogo from '@/components/admin/SocialBrandLogo';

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

  const [editingPixelId, setEditingPixelId] = useState<number | null>(null);
  const [editingRedirectId, setEditingRedirectId] = useState<string | null>(null);
  const [testingPostbackNet, setTestingPostbackNet] = useState<string | null>(null);
  const [postbackTestResult, setPostbackTestResult] = useState<{ net: string; ok: boolean; status: number; detail: string } | null>(null);
  const [guidePlatform, setGuidePlatform] = useState<'impact' | 'cj' | 'shareasale' | 'webcake'>('impact');

  // Server-side pagination states for Clicks & Conversions + client pagination for Pixels & Redirects
  const [convPage, setConvPage] = useState(1);
  const [convPageSize, setConvPageSize] = useState(10);
  const [convTotal, setConvTotal] = useState(0);
  const [convTotalPages, setConvTotalPages] = useState(1);
  const [convSearch, setConvSearch] = useState('');
  const [clickPage, setClickPage] = useState(1);
  const [clickPageSize, setClickPageSize] = useState(10);
  const [clickTotal, setClickTotal] = useState(0);
  const [clickTotalPages, setClickTotalPages] = useState(1);
  const [clickSearch, setClickSearch] = useState('');
  const [pixelPage, setPixelPage] = useState(1);
  const [pixelPageSize, setPixelPageSize] = useState(10);
  const [redirectPage, setRedirectPage] = useState(1);
  const [redirectPageSize, setRedirectPageSize] = useState(10);

  const [form, setForm] = useState({
    platform: TrackingAdPlatform.META as string,
    name: '',
    pixelId: '',
    accessToken: '',
    testEventCode: '',
    scope: TrackingPixelScope.GLOBAL as string,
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

  async function loadConversionsPage(pageNum = convPage, sizeNum = convPageSize, q = convSearch) {
    const qs = new URLSearchParams({ page: String(Math.max(0, pageNum - 1)), size: String(sizeNum) });
    if (q.trim()) qs.set('search', q.trim());
    const cvRes = await apiClient.get(`${API_ENDPOINTS.ADMIN.TRACKING_CONVERSIONS}?${qs.toString()}`).catch(() => ({ data: { data: null } }));
    const raw = cvRes.data?.data;
    if (raw && Array.isArray(raw.content)) {
      setConversions(raw.content);
      setConvTotal(Number(raw.totalElements ?? raw.content.length));
      setConvTotalPages(Math.max(1, Number(raw.totalPages ?? 1)));
    } else if (Array.isArray(raw)) {
      setConversions(raw);
      setConvTotal(raw.length);
      setConvTotalPages(Math.max(1, Math.ceil(raw.length / sizeNum)));
    }
  }

  async function loadClicksPage(pageNum = clickPage, sizeNum = clickPageSize, q = clickSearch) {
    const qs = new URLSearchParams({ page: String(Math.max(0, pageNum - 1)), size: String(sizeNum) });
    if (q.trim()) qs.set('search', q.trim());
    const clkRes = await apiClient.get(`${API_ENDPOINTS.ADMIN.TRACKING_CLICKS}?${qs.toString()}`).catch(() => ({ data: { data: null } }));
    const raw = clkRes.data?.data;
    if (raw && Array.isArray(raw.content)) {
      setRecentClicks(raw.content);
      setClickTotal(Number(raw.totalElements ?? raw.content.length));
      setClickTotalPages(Math.max(1, Number(raw.totalPages ?? 1)));
    } else if (Array.isArray(raw)) {
      setRecentClicks(raw);
      setClickTotal(raw.length);
      setClickTotalPages(Math.max(1, Math.ceil(raw.length / sizeNum)));
    }
  }

  async function loadAll() {
    const [oRes, pRes, cfgRes, rlRes, catRes, stRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.ADMIN.TRACKING_OVERVIEW).catch(() => ({ data: { data: null } })),
      apiClient.get(API_ENDPOINTS.ADMIN.TRACKING_PIXELS).catch(() => ({ data: { data: [] } })),
      apiClient.get(API_ENDPOINTS.ADMIN.TRACKING_POSTBACK_CONFIG).catch(() => ({ data: { data: {} } })),
      apiClient.get(API_ENDPOINTS.ADMIN.TRACKING_REDIRECT_LINKS).catch(() => ({ data: { data: [] } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.CATEGORIES}?size=200`).catch(() => ({ data: { data: [] } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.STORES}?size=200`).catch(() => ({ data: { data: [] } })),
    ]);
    await Promise.all([loadConversionsPage(convPage, convPageSize, convSearch), loadClicksPage(clickPage, clickPageSize, clickSearch)]);
    setOverview(oRes.data?.data ?? null);
    setPixels(Array.isArray(pRes.data?.data) ? pRes.data.data : []);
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
      const payload = {
        targetUrl: redirectTargetUrl.trim(),
        name: redirectName.trim(),
        slug: redirectSlug.trim(),
        mode: redirectMode,
        platform: redirectPlatform,
        utmCampaign: redirectCampaign.trim(),
        utmContent: redirectContent.trim(),
        categoryId: catIdNum,
        categoryName: catObj?.name || '',
      };
      const res = editingRedirectId
        ? await apiClient.put(API_ENDPOINTS.ADMIN.TRACKING_REDIRECT_LINK_BY_ID(editingRedirectId), payload)
        : await apiClient.post(API_ENDPOINTS.ADMIN.TRACKING_REDIRECT_LINKS, payload);
      const saved: RedirectLinkRow | undefined = res.data?.data;
      setRedirectTargetUrl('');
      setRedirectName('');
      setRedirectSlug('');
      setRedirectCampaign('');
      setRedirectContent('');
      setRedirectCategoryId('');
      const wasEditing = Boolean(editingRedirectId);
      setEditingRedirectId(null);
      if (saved) {
        setRedirectLinks((prev) =>
          wasEditing ? prev.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...prev]
        );
        notify(
          wasEditing
            ? (isVi ? `Đã cập nhật link /${saved.mode === 'instant' ? 'go' : 'r'}/${saved.slug}!` : `Updated /${saved.mode === 'instant' ? 'go' : 'r'}/${saved.slug}!`)
            : (isVi ? `Đã tạo link /${saved.mode === 'instant' ? 'go' : 'r'}/${saved.slug}!` : `Created /${saved.mode === 'instant' ? 'go' : 'r'}/${saved.slug}!`)
        );
      } else {
        await loadAll();
      }
    } catch {
      notify(isVi ? 'Lưu link thất bại. Kiểm tra lại định dạng URL.' : 'Failed to save redirect link.', 'err');
    } finally {
      setCreatingRedirect(false);
    }
  }

  function startEditRedirectLink(item: RedirectLinkRow) {
    setEditingRedirectId(item.id);
    setRedirectTargetUrl(item.targetUrl || '');
    setRedirectName(item.name || '');
    setRedirectSlug(item.slug || '');
    setRedirectMode(item.mode === 'instant' ? 'instant' : 'bridge');
    setRedirectPlatform((item.platform === 'tiktok' || item.platform === 'google' ? item.platform : 'meta'));
    setRedirectCampaign(item.utmCampaign || '');
    setRedirectContent(item.utmContent || '');
    setRedirectCategoryId(item.categoryId ? String(item.categoryId) : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditRedirectLink() {
    setEditingRedirectId(null);
    setRedirectTargetUrl('');
    setRedirectName('');
    setRedirectSlug('');
    setRedirectCampaign('');
    setRedirectContent('');
    setRedirectCategoryId('');
  }

  async function deleteRedirectLink(id: string) {
    try {
      await apiClient.delete(API_ENDPOINTS.ADMIN.TRACKING_REDIRECT_LINK_BY_ID(id));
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
      const payload = {
        ...form,
        storeId: form.scope === 'STORE' && form.storeId ? Number(form.storeId) : null,
        categoryIds: form.scope === 'CATEGORY' ? form.categoryIds : [],
      };
      if (editingPixelId) {
        await apiClient.put(API_ENDPOINTS.ADMIN.TRACKING_PIXEL_BY_ID(editingPixelId), payload);
      } else {
        await apiClient.post(API_ENDPOINTS.ADMIN.TRACKING_PIXELS, payload);
      }
      const wasEditing = Boolean(editingPixelId);
      setEditingPixelId(null);
      setForm({ ...form, name: '', pixelId: '', accessToken: '', testEventCode: '', storeId: '', categoryIds: [] });
      notify(
        wasEditing
          ? (isVi ? 'Đã cập nhật thông số Pixel thành công!' : 'Pixel updated successfully!')
          : (isVi ? 'Đã lưu Pixel thành công!' : 'Pixel added successfully!')
      );
      await loadAll();
    } catch {
      notify(isVi ? 'Lưu Pixel thất bại. Kiểm tra lại Pixel ID & Access Token.' : 'Failed to save Pixel. Please check your inputs.', 'err');
    } finally {
      setBusy(false);
    }
  }

  function startEditPixel(p: PixelRow) {
    setEditingPixelId(p.id);
    setForm({
      platform: (p.platform || 'META').toUpperCase(),
      name: p.name || '',
      pixelId: p.pixelId || '',
      accessToken: '',
      testEventCode: p.testEventCode || '',
      scope: (p.scope || 'GLOBAL').toUpperCase(),
      storeId: p.storeId ? String(p.storeId) : '',
      categoryIds: Array.isArray(p.categoryIds) ? p.categoryIds : [],
      filterMode: 'ALL_CLICK_ID',
      clickEventName: p.clickEventName || 'ViewContent',
      conversionEventName: p.conversionEventName || 'Purchase',
      active: true,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEditPixel() {
    setEditingPixelId(null);
    setForm({ ...form, name: '', pixelId: '', accessToken: '', testEventCode: '', storeId: '', categoryIds: [] });
  }

  async function testPostbackEndpoint(net: string, rawTemplateUrl: string) {
    setTestingPostbackNet(net);
    setPostbackTestResult(null);
    try {
      const normalized = normalizePublicUrl(rawTemplateUrl);
      const urlObj = new URL(normalized, window.location.origin);
      // Replace raw {Macro} placeholders with URL-safe sample values (prevents RFC 3986 HTTP 400 from unencoded braces)
      const params = new URLSearchParams();
      urlObj.searchParams.forEach((val, key) => {
        if (/^\{.+\}$/.test(val)) {
          const k = key.toLowerCase();
          if (k.includes('click')) params.set(key, 'test_click_001');
          else if (k.includes('order')) params.set(key, 'TEST_ORD_001');
          else if (k.includes('status')) params.set(key, 'APPROVED');
          else if (k.includes('amount') || k.includes('payout')) params.set(key, '10.00');
          else if (k.includes('currency')) params.set(key, 'USD');
          else params.set(key, 'test');
        } else {
          params.set(key, val);
        }
      });
      params.set('test', '1');
      const relativeWithQuery = `${urlObj.pathname}?${params.toString()}`;
      const res = await fetch(relativeWithQuery, { method: 'GET' });
      const text = await res.text();
      setPostbackTestResult({
        net: net.toUpperCase(),
        ok: res.ok,
        status: res.status,
        detail: text.slice(0, 260),
      });
      notify(
        res.ok
          ? (isVi ? `Test Postback ${net.toUpperCase()} thành công (HTTP ${res.status})!` : `Postback ${net.toUpperCase()} OK (HTTP ${res.status})`)
          : (isVi ? `Test Postback ${net.toUpperCase()} lỗi HTTP ${res.status}` : `Postback ${net.toUpperCase()} failed HTTP ${res.status}`),
        res.ok ? 'ok' : 'err'
      );
    } catch {
      setPostbackTestResult({ net: net.toUpperCase(), ok: false, status: 0, detail: 'Network error' });
      notify(isVi ? 'Không gọi được endpoint Postback.' : 'Postback request failed.', 'err');
    } finally {
      setTestingPostbackNet(null);
    }
  }

  async function testPixel(p: PixelRow) {
    setTestingId(p.id);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.TRACKING_TEST_FLOW(p.id));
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
              ['overview', isVi ? `1. Đơn hàng & Link Ads (${convTotal || conversions.length})` : `1. Conversions & Ads Links (${convTotal || conversions.length})`, Activity],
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

          {/* Sub-tab switcher: Postback Conversions vs Recent Clicks + Server Search */}
          <div className="flex flex-wrap items-center justify-between gap-2">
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
                {isVi ? `Đơn hàng Postback (${convTotal || conversions.length})` : `Postback Conversions (${convTotal || conversions.length})`}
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
                {isVi ? `Click ghi nhận gần đây (${clickTotal || recentClicks.length})` : `Recent Clicks (${clickTotal || recentClicks.length})`}
              </button>
            </div>
            {overviewSubTab === 'conversions' ? (
              <input
                value={convSearch}
                onChange={(e) => {
                  const v = e.target.value;
                  setConvSearch(v);
                  setConvPage(1);
                  loadConversionsPage(1, convPageSize, v);
                }}
                placeholder={isVi ? 'Tìm theo mã đơn, network...' : 'Search order ID, network...'}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 w-56"
              />
            ) : (
              <input
                value={clickSearch}
                onChange={(e) => {
                  const v = e.target.value;
                  setClickSearch(v);
                  setClickPage(1);
                  loadClicksPage(1, clickPageSize, v);
                }}
                placeholder={isVi ? 'Tìm Click ID, UTM, URL...' : 'Search Click ID, UTM, URL...'}
                className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 w-56"
              />
            )}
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
              footer={
                convTotal > 0 ? (
                  <Pagination
                    currentPage={convPage}
                    totalPages={convTotalPages}
                    totalItems={convTotal}
                    pageSize={convPageSize}
                    onPageChange={(p) => {
                      setConvPage(p);
                      loadConversionsPage(p, convPageSize, convSearch);
                    }}
                    onPageSizeChange={(sz) => {
                      setConvPageSize(sz);
                      setConvPage(1);
                      loadConversionsPage(1, sz, convSearch);
                    }}
                    itemName={isVi ? 'đơn hàng' : 'orders'}
                  />
                ) : undefined
              }
            >
              {conversions.map((c) => {
                const orderUpper = (c.orderStatus || '').toUpperCase();
                const orderBadge =
                  orderUpper === ConversionOrderStatus.APPROVED || orderUpper === ConversionOrderStatus.PAID
                    ? { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', label: isVi ? 'Đã duyệt' : 'Approved' }
                    : orderUpper === ConversionOrderStatus.REJECTED || orderUpper === ConversionOrderStatus.REVERSED || orderUpper === ConversionOrderStatus.DECLINED
                      ? { cls: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500', label: isVi ? 'Từ chối' : 'Rejected' }
                      : { cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500', label: isVi ? 'Chờ duyệt' : orderUpper || 'Pending' };

                const capiUpper = (c.capiStatus || '').toUpperCase();
                const capiBadge =
                  capiUpper === CapiStatus.SENT
                    ? { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', label: isVi ? 'Đã bắn' : 'Sent' }
                    : capiUpper === CapiStatus.FAILED
                      ? { cls: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500', label: isVi ? 'Lỗi CAPI' : 'Failed' }
                      : capiUpper === CapiStatus.SKIPPED
                        ? { cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400', label: isVi ? 'Bỏ qua' : 'Skipped' }
                        : { cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500', label: isVi ? 'Chờ bắn' : capiUpper || 'Pending' };

                return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black uppercase">
                        {c.network.toUpperCase()}
                      </span>
                      <span className="font-mono text-xs font-bold">{c.orderId}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${orderBadge.cls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${orderBadge.dot}`} />
                      {orderBadge.label}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-bold text-emerald-600">${Number(c.payout).toFixed(2)}</td>
                  <td className="py-2.5 px-4" title={c.capiResponse || ''}>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${capiBadge.cls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${capiBadge.dot}`} />
                      {capiBadge.label}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {c.capiStatus !== 'SENT' && (() => {
                      const isRejected = ['REJECTED', 'REVERSED', 'DECLINED'].includes((c.orderStatus || '').toUpperCase());
                      return (
                        <button
                          type="button"
                          disabled={isRejected}
                          title={
                            isRejected
                              ? isVi
                                ? 'Không bắn CAPI Purchase cho đơn đã bị từ chối/hủy'
                                : 'Cannot send CAPI Purchase for rejected/cancelled orders'
                              : isVi
                                ? 'Thử gửi lại sự kiện CAPI cho đơn này'
                                : 'Retry CAPI dispatch for this order'
                          }
                          onClick={async () => {
                            if (isRejected) return;
                            await apiClient.post(API_ENDPOINTS.ADMIN.TRACKING_CONVERSION_RETRY(c.id));
                            await loadAll();
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                            isRejected
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                              : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 cursor-pointer'
                          }`}
                        >
                          <RotateCcw size={12} /> {isVi ? 'Bắn lại' : 'Retry'}
                        </button>
                      );
                    })()}
                  </td>
                </tr>
                );
              })}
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
              footer={
                clickTotal > 0 ? (
                  <Pagination
                    currentPage={clickPage}
                    totalPages={clickTotalPages}
                    totalItems={clickTotal}
                    pageSize={clickPageSize}
                    onPageChange={(p) => {
                      setClickPage(p);
                      loadClicksPage(p, clickPageSize, clickSearch);
                    }}
                    onPageSizeChange={(sz) => {
                      setClickPageSize(sz);
                      setClickPage(1);
                      loadClicksPage(1, sz, clickSearch);
                    }}
                    itemName="clicks"
                  />
                ) : undefined
              }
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

      {/* TAB 2: PIXELS (Split-View: Left Form · Right Live Guide Panel) */}
      {tab === 'pixels' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form onSubmit={savePixel} autoComplete="off" className="lg:col-span-7 space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                  {isVi ? 'Chọn nền tảng Ads' : 'Select Ad Platform'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {TRACKING_PIXEL_PLATFORM_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setForm({ ...form, platform: opt.value })}
                      className={`h-9 rounded-xl text-[11px] font-black border cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                        form.platform === opt.value
                          ? `${opt.activeCls} text-white shadow-xs`
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <SocialBrandLogo
                        platform={opt.value === 'TIKTOK' ? 'tiktok' : 'facebook'}
                        size={13}
                        colored={form.platform !== opt.value}
                      />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                    placeholder={form.platform === 'TIKTOK' ? 'vd: TikTok Pixel Chính' : 'vd: Meta Pixel Chính'}
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    {form.platform === 'TIKTOK' ? 'TikTok Pixel ID *' : 'Meta Pixel / Dataset ID *'}
                  </label>
                  <input
                    required
                    name="ad_pixel_dataset_id"
                    autoComplete="off"
                    value={form.pixelId}
                    onChange={(e) => setForm({ ...form, pixelId: e.target.value.replace(/\s+/g, '') })}
                    placeholder="vd: 1722775379541022"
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
                    onChange={(e) => setForm({ ...form, testEventCode: e.target.value.trim() })}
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
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {TRACKING_PIXEL_SCOPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setForm({ ...form, scope: opt.value })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          form.scope === opt.value
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isVi ? opt.labelVi : opt.labelEn}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    {isVi ? 'Sự kiện khi Click Ads (CAPI)' : 'Click CAPI Event'}
                  </label>
                  <AdminSearchableSelect
                    value={form.clickEventName}
                    onChange={(val) => setForm({ ...form, clickEventName: val })}
                    searchable={false}
                    options={[...TRACKING_CLICK_EVENT_OPTIONS]}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    {isVi ? 'Sự kiện khi có Đơn (Postback)' : 'Conversion Event'}
                  </label>
                  <AdminSearchableSelect
                    value={form.conversionEventName}
                    onChange={(val) => setForm({ ...form, conversionEventName: val })}
                    searchable={false}
                    options={[...TRACKING_CONVERSION_EVENT_OPTIONS]}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    {form.platform === 'TIKTOK' ? 'TikTok Events API Access Token' : 'Meta CAPI Access Token'}
                    {editingPixelId ? (isVi ? ' (để trống = giữ nguyên Token cũ)' : ' (blank = keep existing)') : ' *'}
                  </label>
                  <input
                    required={!editingPixelId}
                    type="password"
                    name="ad_pixel_access_token"
                    autoComplete="new-password"
                    value={form.accessToken}
                    onChange={(e) => setForm({ ...form, accessToken: e.target.value.trim() })}
                    placeholder={
                      editingPixelId
                        ? (isVi ? 'Để trống nếu không đổi Token...' : 'Leave blank to keep existing token...')
                        : (form.platform === 'TIKTOK' ? 'Dán TikTok Access Token...' : 'EAA...')
                    }
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {editingPixelId && (
                    <button
                      type="button"
                      onClick={cancelEditPixel}
                      className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      <X size={13} /> {isVi ? 'Hủy' : 'Cancel'}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {editingPixelId ? <Pencil size={13} /> : <Plus size={14} />}
                    {busy
                      ? (isVi ? 'Đang lưu...' : 'Saving...')
                      : editingPixelId
                        ? (isVi ? 'Lưu cập nhật' : 'Save Changes')
                        : (isVi ? 'Thêm Pixel' : 'Add Pixel')}
                  </button>
                </div>
              </div>
            </form>

            {/* Right column: Fixed Live Side-by-Side Pixel Guide */}
            <div className="lg:col-span-5">
              <PixelPlatformGuidePanel platform={form.platform} isVi={isVi} />
            </div>
          </div>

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
            footer={
              pixels.length > 0 ? (
                <Pagination
                  currentPage={pixelPage}
                  totalPages={Math.max(1, Math.ceil(pixels.length / pixelPageSize))}
                  totalItems={pixels.length}
                  pageSize={pixelPageSize}
                  onPageChange={setPixelPage}
                  onPageSizeChange={(sz) => {
                    setPixelPageSize(sz);
                    setPixelPage(1);
                  }}
                  itemName="pixels"
                />
              ) : undefined
            }
          >
            {pixels.slice((pixelPage - 1) * pixelPageSize, pixelPage * pixelPageSize).map((p) => {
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
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold mr-1">
                    {p.clickEventName || 'ViewContent'}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold ml-1">
                    {p.conversionEventName || 'Purchase'}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => startEditPixel(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer transition-colors"
                  >
                    <Pencil size={12} /> {isVi ? 'Sửa' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    disabled={testingId === p.id}
                    onClick={() => testPixel(p)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    <Zap size={12} /> {testingId === p.id ? (isVi ? 'Đang test...' : 'Testing...') : '1-Click Test'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.delete(API_ENDPOINTS.ADMIN.TRACKING_PIXEL_BY_ID(p.id));
                      if (editingPixelId === p.id) cancelEditPixel();
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer transition-colors"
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
                  <AdminSearchableSelect
                    value={redirectCategoryId}
                    onChange={setRedirectCategoryId}
                    placeholder={isVi ? '-- Tự động / Pixel Toàn site --' : '-- Auto / Global Pixel --'}
                    options={[
                      { value: '', label: isVi ? '-- Tự động / Pixel Toàn site --' : '-- Auto / Global Pixel --' },
                      ...categories.map((c) => ({ value: String(c.id), label: c.name })),
                    ]}
                  />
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

              <div className="flex items-center justify-end gap-2 pt-1">
                {editingRedirectId && (
                  <button
                    type="button"
                    onClick={cancelEditRedirectLink}
                    className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <X size={14} /> {isVi ? 'Hủy sửa' : 'Cancel'}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={creatingRedirect}
                  className="inline-flex items-center gap-2 px-5 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {editingRedirectId ? <Pencil size={14} /> : <Plus size={15} />}
                  {creatingRedirect
                    ? (isVi ? 'Đang lưu...' : 'Saving...')
                    : editingRedirectId
                      ? (isVi ? 'Lưu cập nhật Link' : 'Update Redirect Link')
                      : (isVi ? 'Tạo Link Redirect' : 'Create Redirect Link')}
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
                footer={
                  redirectLinks.length > 0 ? (
                    <Pagination
                      currentPage={redirectPage}
                      totalPages={Math.max(1, Math.ceil(redirectLinks.length / redirectPageSize))}
                      totalItems={redirectLinks.length}
                      pageSize={redirectPageSize}
                      onPageChange={setRedirectPage}
                      onPageSizeChange={(sz) => {
                        setRedirectPageSize(sz);
                        setRedirectPage(1);
                      }}
                      itemName="links"
                    />
                  ) : undefined
                }
              >
                {redirectLinks.slice((redirectPage - 1) * redirectPageSize, redirectPage * redirectPageSize).map((item) => {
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
                        <span className="inline-flex items-center justify-center min-w-[32px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-black">
                          {item.clicks ?? 0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500 whitespace-nowrap">
                        {item.createdAt ? new Date(item.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => startEditRedirectLink(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 cursor-pointer"
                        >
                          <Pencil size={12} /> {isVi ? 'Sửa' : 'Edit'}
                        </button>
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

      {/* TAB 4: GUIDE & SNIPPETS (Split-View: Left URLs & Self-Test · Right Step-by-Step Guide) */}
      {tab === 'guide' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start text-xs">
          <div className="lg:col-span-7 space-y-5">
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
                    ? 'Hệ thống tự động gắn click_id kèm nguồn (fbclid → META, ttclid → TIKTOK). Khi Affiliate Network gửi Postback (hỗ trợ cả GET & POST, tự trả HTTP 200 OK cho nút Kiểm tra Postback của Impact), hệ thống tự tra ngược click_id và bắn Purchase về đúng Pixel.'
                    : 'Every ad visit gets a unique click_id tagged with META or TIKTOK. S2S postbacks (GET/POST, HTTP 200 OK on Test Ping) automatically route Purchase events to the matching Pixel.'}
                </div>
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

            <div className="space-y-3">
              <div className="font-bold text-slate-800">
                {isVi ? 'Bước 2: Copy & Test thử Link S2S Postback trước khi dán lên Network' : 'Step 2: Copy & Self-Test S2S Postback URLs'}
              </div>
              {postbackCfg.postbackTemplates &&
                Object.entries(postbackCfg.postbackTemplates).map(([net, url]) => {
                  const displayUrl = normalizePublicUrl(url);
                  return (
                    <div key={net} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-black uppercase text-[10px] text-slate-500">Postback {net}</span>
                        <button
                          type="button"
                          disabled={testingPostbackNet === net}
                          onClick={() => testPostbackEndpoint(net, displayUrl)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          <Zap size={11} />
                          {testingPostbackNet === net
                            ? (isVi ? 'Đang kiểm tra...' : 'Testing...')
                            : (isVi ? 'Test thử Postback ngay (200 OK)' : 'Self-Test Postback')}
                        </button>
                      </div>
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

              {postbackTestResult && (
                <div
                  className={`p-3 rounded-xl border text-[11px] space-y-1 ${
                    postbackTestResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <div className="font-black">
                    {postbackTestResult.ok ? '✓' : '✕'} Postback {postbackTestResult.net} — HTTP {postbackTestResult.status}
                  </div>
                  <div className="font-mono text-[10px] opacity-85 break-all">{postbackTestResult.detail}</div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Fixed Step-by-Step Attachment Guide */}
          <div className="lg:col-span-5 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3">
            <div className="font-black text-indigo-950 flex items-center gap-1.5">
              <HelpCircle size={15} className="text-indigo-600" />
              {isVi ? 'Hướng dẫn gắn chi tiết từng nền tảng' : 'Step-by-Step Platform Setup Guide'}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['impact', 'cj', 'shareasale', 'webcake'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setGuidePlatform(k)}
                  className={`py-1.5 rounded-lg text-[10px] font-black uppercase border cursor-pointer transition ${
                    guidePlatform === k
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            {guidePlatform === 'impact' && (
              <ol className="space-y-2 text-[11px] text-slate-700 leading-relaxed list-decimal list-inside">
                <li>Đăng nhập <strong>Impact.com</strong> → bấm biểu tượng <strong>Cài đặt (⚙️)</strong> góc dưới trái → chọn <strong>Event Notifications (Thông báo sự kiện / Postback)</strong>.</li>
                <li>Tạo 2 thông báo (hoặc bật cả 2 sự kiện): <strong>Action Created (PENDING)</strong> và <strong>Action Updated / Approved</strong>.</li>
                <li>Copy nguyên đường dẫn <strong>Postback IMPACT</strong> ở cột bên trái dán vào ô <strong>URL</strong> (không cần sửa tham số <code>{'{SubId1}'}</code>, <code>{'{ActionId}'}</code>, <code>{'{Amount}'}</code>, <code>{'{Payout}'}</code>).</li>
                <li>Chọn phương thức <strong>GET</strong> (hoặc POST đều hỗ trợ) → bấm <strong>Bắt đầu kiểm tra (Test Postback)</strong> → thấy hiện <strong>Mã HTTP: 200</strong> là thành công 100%!</li>
                <li>Bấm <strong>Lưu (Save)</strong>. Từ giờ mọi đơn phát sinh từ link <code>/r/</code> hoặc <code>/go/</code> trên web/Webcake sẽ tự động trả về đây và bắn <strong>Purchase</strong> lên Pixel.</li>
              </ol>
            )}
            {guidePlatform === 'cj' && (
              <ol className="space-y-2 text-[11px] text-slate-700 leading-relaxed list-decimal list-inside">
                <li>Đăng nhập <strong>CJ Affiliate</strong> → <strong>Account → Webhooks / Event Notifications</strong> (hoặc cấu hình Server-to-Server Tracking).</li>
                <li>Copy đường dẫn <strong>Postback CJ</strong> ở cột bên trái dán vào ô Webhook URL.</li>
                <li>Đảm bảo các link affiliate CJ trên web đi qua <code>/r/</code> hoặc <code>/go/</code> để hệ thống tự gắn <code>sid=clk_...</code>.</li>
                <li>Bấm Test → nhận <strong>HTTP 200 OK</strong> → Lưu.</li>
              </ol>
            )}
            {guidePlatform === 'shareasale' && (
              <ol className="space-y-2 text-[11px] text-slate-700 leading-relaxed list-decimal list-inside">
                <li>Đăng nhập <strong>ShareASale</strong> → <strong>Tools → Affiliate API / Transaction Callback (Postback)</strong>.</li>
                <li>Dán đường dẫn <strong>Postback SHAREASALE</strong> ở cột bên trái vào ô Callback URL.</li>
                <li>Hệ thống tự gắn <code>afftrack=clk_...</code> khi khách bấm link Affiliate trên web → bấm Test ra <strong>HTTP 200 OK</strong> → Lưu.</li>
              </ol>
            )}
            {guidePlatform === 'webcake' && (
              <ol className="space-y-2 text-[11px] text-slate-700 leading-relaxed list-decimal list-inside">
                <li>Mở trang chỉnh sửa trên <strong>Webcake</strong> → bấm menu <strong>☰ góc trên trái → Cài đặt → HTML/JavaScript</strong>.</li>
                <li>Dán dòng script <code>track.js</code> ở Bước 1 (dùng domain HTTPS thật của web) vào ô <strong>Trước &lt;/head&gt;</strong> (chọn <em>Tất cả trang</em>) → bấm <strong>Lưu</strong>.</li>
                <li>Trên các nút <strong>Mua ngay / Shop Now</strong>: chọn tab <strong>Sự kiện (👆)</strong> → <strong>Mở liên kết</strong> → dán link <code>https://domain/r/ten-brand</code> (tạo ở Tab 1 → <em>Link Redirect /r/</em>).</li>
                <li>Bấm <strong>Xuất bản (Publish)</strong> là xong!</li>
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
