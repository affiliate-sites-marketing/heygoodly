'use client';
// Synced with backend PageResponse & schema 021-022

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Rocket,
  Newspaper,
  ListChecks,
  Wallet,
  Settings,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Coins,
  CreditCard,
  Save,
  Upload,
  RefreshCw,
  HelpCircle,
  ExternalLink,
  Share2,
  FileSpreadsheet,
  Download,
  Trash2,
  Copy,
  QrCode,
  ShieldCheck,
  Clock,
  X,
  LayoutDashboard,
  Store,
  AlertTriangle,
  FileText,
  SlidersHorizontal,
  ArrowRight,
  Image as ImageIcon,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { AI_JOB_ERROR_STATUSES } from '@/constants/enums';
import {
  SOCIAL_SCHEDULE_MODE_OPTIONS,
  SOCIAL_TONE_PRESET_OPTIONS,
  WRITING_RULE_LABELS_VI,
} from '@/constants/social';
import { AI_AUTOMATION_STORAGE_KEY } from '@/constants/ai-image';
import { CORE_HUB_PUBLIC_URL } from '@/constants/site';
import { useAdminI18n } from '@/context/AdminI18nContext';
import {
  downloadBatchTemplateXlsx,
  parsePastedBatchText,
  parseSpreadsheetFile,
  type BatchBrandRow,
} from '@/lib/excelParser';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableShell from '@/components/admin/AdminTableShell';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';
import ClientCreditUsagePanel from '@/components/admin/ClientCreditUsagePanel';
import AiKnowledgeBasePanel from '@/components/admin/AiKnowledgeBasePanel';
import AiJobReviewDrawer from '@/components/admin/AiJobReviewDrawer';
import Pagination from '@/components/admin/Pagination';
import SocialBrandLogo from '@/components/admin/SocialBrandLogo';
import { SocialChannelQuickPicker } from './_components/SocialChannelQuickPicker';
import { RecentAiJobsStrip } from './_components/RecentAiJobsStrip';

const SocialHubEmbedded = dynamic(
  () => import('@/app/admin/social/page').then((m) => m.SocialHubCore),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-400">
        Đang tải module Mạng Xã Hội...
      </div>
    ),
  }
);

type MainTab = 'overview' | 'create' | 'jobs' | 'channels' | 'billing' | 'settings' | 'knowledge';
type CreateMode = 'brand' | 'batch';

interface ExistingStoreOption {
  id: number;
  name: string;
  slug?: string;
  afWebsite?: string;
  displayDomain?: string;
}

interface WritingRule { id: number; code: string; name: string; }
interface JobRow {
  id: number; jobType: string; triggerMode: string; storeName?: string;
  sourceUrl?: string; status: string; creditsUsed: number; tokensUsed: number;
  errorMessage?: string; createdAt: string;
  postStatus?: string | null;
  postSlug?: string | null;
  socialTotal?: number;
  socialPublished?: number;
  socialScheduled?: number;
  socialDraft?: number;
  resultSummary?: {
    postId?: number;
    createdPostId?: number;
    storeId?: number;
    offersCreated?: number;
    seoScore?: number;
    primaryKeyword?: string;
    title?: string;
    slug?: string;
  };
}
interface AnalyticsData { totalJobs: number; completedJobs: number; failedJobs: number; totalCreditsUsed: number; totalTokensUsed: number; }
interface QuotaData {
  configured?: boolean; planCode?: string; planName?: string; status?: string; monthlyQuota?: number;
  monthlyUsedCredits?: number; monthlyCreditsRemaining?: number; bonusCreditsRemaining?: number;
  totalRemainingCredits?: number; percentUsed?: number; planExpiresAt?: string;
}
interface PlanRow { id: number; code: string; name: string; planType: string; creditsAmount: number; priceVnd: number; priceUsdt: number; durationDays: number; }
interface OrderRow { id: number; orderCode: string; planCode: string; amountVnd: number; paymentMethod: string; paymentQrUrl?: string; paymentPayAddress?: string; status: string; }

export function AiStudioHubCore({ initialTab = 'create' }: { initialTab?: MainTab } = {}) {
  const { t, locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const router = useRouter();
  const [tab, setTab] = useState<MainTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Support deep-link /admin/ai-automation?mode=social&postId=123 from Queue "Đăng MXH"
  useEffect(() => {
    if (typeof window === 'undefined' || initialTab !== 'create') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('mode') === 'social' || sp.get('postId')) {
      setCreateChannelMode('social_only');
    }
  }, [initialTab]);
  const [billingSubTab, setBillingSubTab] = useState<'plans' | 'usage' | 'orders'>('plans');
  const [createMode, setCreateMode] = useState<CreateMode>('brand');
  const [createChannelMode, setCreateChannelMode] = useState<'web' | 'social_only'>('web');
  const [queueSubTab, setQueueSubTab] = useState<'web' | 'social'>('web');
  const [existingStores, setExistingStores] = useState<ExistingStoreOption[]>([]);
  const [brandInputMode, setBrandInputMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingStoreId, setSelectedExistingStoreId] = useState('');
  const [health, setHealth] = useState<{ online: boolean } | null>(null);
  const [rules, setRules] = useState<WritingRule[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [jobSearch, setJobSearch] = useState('');
  const [jobPage, setJobPage] = useState(1);
  const [jobPageSize, setJobPageSize] = useState(15);
  const [retryingAll, setRetryingAll] = useState(false);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [quota, setQuota] = useState<QuotaData | null>(null);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [activeOrder, setActiveOrder] = useState<OrderRow | null>(null);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const [creatingPlan, setCreatingPlan] = useState<string | null>(null);
  const [showCancelledOrders, setShowCancelledOrders] = useState(false);
  const [orderPage, setOrderPage] = useState(1);
  const [orderPageSize, setOrderPageSize] = useState(10);
  const [orderTotalItems, setOrderTotalItems] = useState(0);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [cancellingOrderCode, setCancellingOrderCode] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick Brand Form
  const [storeName, setStoreName] = useState('');
  const [brandWebsiteUrl, setBrandWebsiteUrl] = useState('');
  const [affiliateUrl, setAffiliateUrl] = useState('');
  const [newQueueSlot, setNewQueueSlot] = useState('17:00');
  const [savingQueueSlots, setSavingQueueSlots] = useState(false);
  const [targetKeyword, setTargetKeyword] = useState('');
  const [couponCount, setCouponCount] = useState(3);
  const [writingRuleId, setWritingRuleId] = useState('');
  const [jobPublishMode, setJobPublishMode] = useState<'' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL'>('');
  const [jobSocialMode, setJobSocialMode] = useState<'QUEUE' | 'NOW' | 'DRAFT'>('QUEUE');
  const [autoCreateSocial, setAutoCreateSocial] = useState(false);
  const [socialPostCount, setSocialPostCount] = useState(2);
  const [socialTonePreset, setSocialTonePreset] = useState<'STORY' | 'DEAL_ALERT' | 'LISTICLE' | 'QUESTION'>('STORY');
  const [linkInlineImages, setLinkInlineImages] = useState(true);
  const [secondaryKeywords, setSecondaryKeywords] = useState('');
  const [searchIntent, setSearchIntent] = useState<'COMMERCIAL_REVIEW' | 'BUYING_GUIDE' | 'DEAL_COUPON'>('COMMERCIAL_REVIEW');
  const [selectedSocialChannelIds, setSelectedSocialChannelIds] = useState<number[]>([]);
  const [showAdvancedSeo, setShowAdvancedSeo] = useState(false);
  const [suggestingKw, setSuggestingKw] = useState(false);
  const [siteCategories, setSiteCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [activePreset, setActivePreset] = useState<'autopilot' | 'draft' | 'seo_only' | 'custom'>('autopilot');

  // Quick News Form (1 required field!)

  // Quick Batch Excel / CSV
  const [batchText, setBatchText] = useState('');
  const [batchRows, setBatchRows] = useState<BatchBrandRow[]>([]);
  const [batchCheck, setBatchCheck] = useState<{
    items: Array<{
      storeName: string;
      storeSlug: string;
      storeExists: boolean;
      existingStoreId?: number | null;
      hasExistingReview?: boolean;
      duplicateOfferCodes: string[];
      newOfferCount: number;
      estimatedCredits: number;
    }>;
    totalBrands: number;
    existingStoresCount: number;
    existingReviewsCount?: number;
    duplicateOffersCount: number;
    estimatedTotalCredits: number;
  } | null>(null);
  const [batchFileName, setBatchFileName] = useState('');
  const [batchError, setBatchError] = useState('');
  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [importingSheet, setImportingSheet] = useState(false);
  const [autoRunOnImport, setAutoRunOnImport] = useState(true);

  // Prompt Settings
  const [reviewPostId, setReviewPostId] = useState<number | null>(null);
  const [reviewInitialTab, setReviewInitialTab] = useState<'web' | 'social'>('web');
  const [postStatusMap, setPostStatusMap] = useState<Record<number, { status: string; title?: string; slug?: string }>>({});
  const [webPostFilter, setWebPostFilter] = useState<'ALL' | 'DRAFT' | 'PUBLISHED' | 'NO_SOCIAL' | 'ERROR'>('ALL');
  const [settingsForm, setSettingsForm] = useState({
    persona: 'Senior Editorial & Affiliate Product Reviewer',
    locale: 'en-US',
    tone: 'objective, practical, trustworthy',
    minWords: 900,
    maxWords: 1200,
    imagesPerPost: 3,
    allowAiImageGen: false,
    maxAiImagesPerPost: 1,
    internalLinksPerPost: 3,
    defaultCta: 'Check Latest Price & Verified Deals',
    extraSystemInstructions: '',
    pipelineConfig: {
      autoImageFallback: true,
    } as Record<string, unknown>,
    socialVoiceOverrides: {
      default_publish_mode: 'DRAFT',
      default_social_publish_mode: 'QUEUE',
      default_social_platforms: 'facebook,instagram,threads,tiktok',
    } as Record<string, string>,
  });
  const [socialChannels, setSocialChannels] = useState<Array<{ id: number; platform: string; name: string; status: string }>>([]);
  const [queueTimeSlots, setQueueTimeSlots] = useState<string[]>(['09:00', '13:00', '20:00']);

  function notify(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  async function loadAll() {
    const [hRes, rRes, jRes, aRes, qRes, pRes, oRes, sRes, chRes, connRes, stRes, catRes, postsRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.ADMIN.AI_AUTOMATION_HEALTH).catch(() => ({ data: { data: { online: false } } })),
      apiClient.get(API_ENDPOINTS.ADMIN.AI_AUTOMATION_WRITING_RULES).catch(() => ({ data: { data: [] } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.AI_AUTOMATION_JOBS}?size=100`).catch(() => ({ data: { data: { content: [] } } })),
      apiClient.get(API_ENDPOINTS.ADMIN.AI_AUTOMATION_ANALYTICS).catch(() => ({ data: { data: null } })),
      apiClient.get(API_ENDPOINTS.ADMIN.AI_BILLING_QUOTA).catch(() => ({ data: { data: null } })),
      apiClient.get(API_ENDPOINTS.ADMIN.AI_BILLING_PLANS).catch(() => ({ data: { data: [] } })),
      apiClient
        .get(`${API_ENDPOINTS.ADMIN.AI_BILLING_ORDERS}?page=${Math.max(0, orderPage - 1)}&size=${orderPageSize}&includeCancelled=${showCancelledOrders}`)
        .catch(() => ({ data: { data: { items: [], totalElements: 0, totalPages: 1 } } })),
      apiClient.get(API_ENDPOINTS.ADMIN.AI_AUTOMATION_SETTINGS).catch(() => ({ data: { data: null } })),
      apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CHANNELS).catch(() => ({ data: { data: [] } })),
      apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CONNECTION).catch(() => ({ data: { data: null } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.STORES}?size=200`).catch(() => ({ data: { data: { content: [] } } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.CATEGORIES}?size=100`).catch(() => ({ data: { data: { content: [] } } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.POSTS}?size=200`).catch(() => ({ data: { data: { content: [] } } })),
    ]);
    setHealth(hRes.data?.data ?? { online: false });
    setRules(rRes.data?.data ?? []);
    const rawJobs = jRes.data?.data?.content ?? jRes.data?.data ?? [];
    setJobs(Array.isArray(rawJobs) ? rawJobs : []);
    setAnalytics(aRes.data?.data ?? null);
    setQuota(qRes.data?.data ?? null);
    setPlans(Array.isArray(pRes.data?.data) ? pRes.data.data : []);
    const orderPageData = oRes.data?.data ?? {};
    setOrders(orderPageData.items ?? []);
    setOrderTotalItems(Number(orderPageData.totalElements ?? (orderPageData.items ?? []).length ?? 0));
    setOrderTotalPages(Math.max(1, Number(orderPageData.totalPages ?? 1)));
    if (sRes.data?.data) {
      setSettingsForm((prev) => ({
        ...prev,
        ...sRes.data.data,
        pipelineConfig: {
          autoImageFallback: true,
          ...(sRes.data.data.pipelineConfig || {}),
        },
      }));
    }
    const loadedChannels = Array.isArray(chRes.data?.data) ? chRes.data.data : [];
    setSocialChannels(loadedChannels);
    const loadedSlots = connRes.data?.data?.queueTimeSlots;
    if (Array.isArray(loadedSlots) && loadedSlots.length > 0) {
      setQueueTimeSlots(loadedSlots);
    }
    setSelectedSocialChannelIds((prev) =>
      prev.length > 0
        ? prev
        : loadedChannels.filter((c: { status?: string }) => c.status?.toUpperCase() === 'ACTIVE').map((c: { id: number }) => c.id)
    );
    const rawStores = stRes.data?.data?.content ?? stRes.data?.data ?? [];
    setExistingStores(Array.isArray(rawStores) ? rawStores : []);
    const rawCats = catRes.data?.data?.content ?? catRes.data?.data ?? [];
    setSiteCategories(Array.isArray(rawCats) ? rawCats : []);
    const rawPosts = postsRes.data?.data?.content ?? postsRes.data?.data ?? [];
    if (Array.isArray(rawPosts)) {
      const map: Record<number, { status: string; title?: string; slug?: string }> = {};
      for (const p of rawPosts as Array<{ id?: number; status?: string; title?: string; slug?: string }>) {
        if (p?.id) {
          map[Number(p.id)] = {
            status: (p.status || '').toUpperCase(),
            title: p.title,
            slug: p.slug,
          };
        }
      }
      setPostStatusMap(map);
    }
  }

  // Remember user's preferred Zero-Friction Defaults across reloads
  useEffect(() => {
    try {
      const saved = localStorage.getItem(AI_AUTOMATION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.jobPublishMode !== undefined) setJobPublishMode(parsed.jobPublishMode);
        if (parsed.jobSocialMode) setJobSocialMode(parsed.jobSocialMode);
        if (typeof parsed.autoCreateSocial === 'boolean') setAutoCreateSocial(parsed.autoCreateSocial);
        if (typeof parsed.socialPostCount === 'number') setSocialPostCount(parsed.socialPostCount);
        if (parsed.socialTonePreset) setSocialTonePreset(parsed.socialTonePreset);
        if (typeof parsed.linkInlineImages === 'boolean') setLinkInlineImages(parsed.linkInlineImages);
        if (parsed.searchIntent) setSearchIntent(parsed.searchIntent);
        if (Array.isArray(parsed.selectedSocialChannelIds)) setSelectedSocialChannelIds(parsed.selectedSocialChannelIds);
        if (parsed.activePreset) setActivePreset(parsed.activePreset);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        AI_AUTOMATION_STORAGE_KEY,
        JSON.stringify({
          jobPublishMode,
          jobSocialMode,
          autoCreateSocial,
          socialPostCount,
          socialTonePreset,
          linkInlineImages,
          searchIntent,
          selectedSocialChannelIds,
          activePreset,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }, [jobPublishMode, jobSocialMode, autoCreateSocial, socialPostCount, socialTonePreset, linkInlineImages, searchIntent, selectedSocialChannelIds, activePreset]);

  function applyQuickPreset(preset: 'autopilot' | 'draft' | 'seo_only') {
    setActivePreset(preset);
    if (preset === 'autopilot') {
      setCreateChannelMode('web');
      setJobPublishMode('AUTO_PUBLISH_AND_SOCIAL');
      setAutoCreateSocial(true);
      setSocialPostCount(2);
      setJobSocialMode('QUEUE');
      setLinkInlineImages(true);
      setAutoRunOnImport(true);
      notify(isVi ? 'Đã bật Chế độ Autopilot: Tự tìm từ khóa SEO + Xuất bản Web + Tự đăng 2 bài Social!' : 'Autopilot preset enabled!');
    } else if (preset === 'draft') {
      setJobPublishMode('DRAFT');
      setJobSocialMode('DRAFT');
      setLinkInlineImages(true);
      setAutoRunOnImport(false);
      notify(
        autoCreateSocial
          ? (isVi ? 'Đã bật Nháp kiểm duyệt: Lưu Nháp Web & Nháp Social để duyệt trước.' : 'Draft Review (Web + Social) enabled!')
          : (isVi ? 'Đã bật Nháp kiểm duyệt: Lưu Nháp Web để duyệt trước.' : 'Draft Review (Web Only) enabled!')
      );
    } else {
      setCreateChannelMode('web');
      setJobPublishMode('AUTO_PUBLISH');
      setAutoCreateSocial(false);
      setLinkInlineImages(true);
      notify(isVi ? 'Đã bật Chế độ Thuần SEO Web (không tạo bài Social).' : 'SEO-Only Web preset enabled!');
    }
  }

  function toggleSocialChannelId(chId: number) {
    setSelectedSocialChannelIds((prev) =>
      prev.includes(chId) ? prev.filter((id) => id !== chId) : [...prev, chId]
    );
  }

  async function handleSuggestKeywords() {
    if (!storeName.trim()) {
      notify(isVi ? 'Nhập Tên Brand trước khi bấm Gợi ý Từ khóa SEO.' : 'Enter Brand Name first.', 'err');
      return;
    }
    setSuggestingKw(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.AI_AUTOMATION_SUGGEST_KEYWORDS, {
        storeName: storeName.trim(),
        affiliateUrl: brandWebsiteUrl.trim() || affiliateUrl.trim(),
        searchIntent,
      });
      const d = res.data?.data ?? {};
      if (d.primaryKeyword) setTargetKeyword(String(d.primaryKeyword));
      if (Array.isArray(d.secondaryKeywords) && d.secondaryKeywords.length > 0) {
        setSecondaryKeywords(d.secondaryKeywords.join(', '));
        setShowAdvancedSeo(true);
      }
      notify(
        isVi
          ? `AI đã gợi ý Từ khóa chính + ${Array.isArray(d.secondaryKeywords) ? d.secondaryKeywords.length : 0} từ khóa phụ LSI chuẩn SEO!`
          : 'AI suggested Primary & LSI SEO keywords!'
      );
    } catch {
      notify(isVi ? 'Không thể gợi ý từ khóa SEO lúc này.' : 'Failed to suggest keywords.', 'err');
    } finally {
      setSuggestingKw(false);
    }
  }

  async function loadOrdersPage(targetPage = orderPage, targetSize = orderPageSize, includeCancelled = showCancelledOrders) {
    try {
      const oRes = await apiClient.get(
        `${API_ENDPOINTS.ADMIN.AI_BILLING_ORDERS}?page=${Math.max(0, targetPage - 1)}&size=${targetSize}&includeCancelled=${includeCancelled}`
      );
      const d = oRes.data?.data ?? {};
      setOrders(d.items ?? []);
      setOrderTotalItems(Number(d.totalElements ?? (d.items ?? []).length ?? 0));
      setOrderTotalPages(Math.max(1, Number(d.totalPages ?? 1)));
    } catch {
      // ignore transient error
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    loadOrdersPage(orderPage, orderPageSize, showCancelledOrders);
  }, [orderPage, orderPageSize, showCancelledOrders]);

  // Pre-flight DB duplicate check & credit estimate immediately when Excel/Sheet rows load (0 crawl, <50ms)
  useEffect(() => {
    if (batchRows.length === 0) {
      setBatchCheck(null);
      return;
    }
    let cancelled = false;
    apiClient
      .post(
        API_ENDPOINTS.ADMIN.AI_AUTOMATION_BRAND_BATCH_CHECK,
        batchRows.map((r) => ({
          storeName: r.storeName,
          affiliateUrl: r.affiliateUrl,
          targetKeyword: r.targetKeyword,
          couponCount: r.couponCount,
          reviewCount: 1,
          storeExists: false,
          manualOffers: r.manualOffers,
        }))
      )
      .then((res) => {
        if (!cancelled) setBatchCheck(res.data?.data ?? null);
      })
      .catch(() => {
        if (!cancelled) setBatchCheck(null);
      });
    return () => {
      cancelled = true;
    };
  }, [batchRows]);

  // Auto-refresh every 5s while any job is PENDING or RUNNING
  useEffect(() => {
    const hasActive = jobs.some((j) => j.status === 'PENDING' || j.status === 'RUNNING');
    if (!hasActive) return;
    const timer = setInterval(() => { loadAll(); }, 5000);
    return () => clearInterval(timer);
  }, [jobs]);

  // Auto-poll payment status every 5s while VietQR order is PENDING (lightweight /status endpoint)
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'PENDING') return;
    const timer = setInterval(async () => {
      try {
        const res = await apiClient.get(API_ENDPOINTS.ADMIN.AI_BILLING_ORDER_STATUS(activeOrder.orderCode));
        const updated: OrderRow | null = res.data?.data ?? null;
        if (updated && updated.status !== activeOrder.status) {
          setActiveOrder(updated);
          const qRes = await apiClient.get(API_ENDPOINTS.ADMIN.AI_BILLING_QUOTA).catch(() => null);
          if (qRes?.data?.data) setQuota(qRes.data.data);
          await loadOrdersPage(orderPage, orderPageSize, showCancelledOrders);
          if (updated.status === 'PAID') {
            notify(t('Payment confirmed! Credits have been added to your wallet.'));
          }
        }
      } catch {
        // ignore transient poll error
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeOrder, orderPage, orderPageSize, showCancelledOrders]);

  async function handleLaunchBrand(e: FormEvent) {
    e.preventDefault();
    if (!affiliateUrl.trim() && !brandWebsiteUrl.trim()) {
      notify(isVi ? 'Vui lòng nhập ít nhất Link Website Brand hoặc Link Ref / Affiliate.' : 'Please enter Brand Website or Affiliate URL.', 'err');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.AI_AUTOMATION_BRAND, {
        storeName,
        affiliateUrl: affiliateUrl.trim() || brandWebsiteUrl.trim(),
        brandWebsiteUrl: brandWebsiteUrl.trim() || null,
        targetKeyword,
        couponCount: Number(couponCount),
        reviewCount: 1,
        writingRuleId: writingRuleId ? Number(writingRuleId) : null,
        storeExists: brandInputMode === 'existing',
        publishMode: jobPublishMode || null,
        socialPublishMode: autoCreateSocial || jobPublishMode === 'AUTO_PUBLISH_AND_SOCIAL' ? jobSocialMode : null,
        autoCreateSocial,
        socialPostCount: autoCreateSocial ? socialPostCount : 0,
        socialTonePreset: autoCreateSocial ? socialTonePreset : null,
        linkInlineImages,
        secondaryKeywords: secondaryKeywords.trim() || null,
        searchIntent,
        socialChannelIds: autoCreateSocial && selectedSocialChannelIds.length > 0 ? selectedSocialChannelIds : null,
      });
      setStoreName('');
      setBrandWebsiteUrl('');
      setAffiliateUrl('');
      setTargetKeyword('');
      setSecondaryKeywords('');
      notify(t('Queued for AI Research & Writing! Track live progress in the Queue tab.'));
      setTab('jobs');
      await loadAll();
    } catch {
      notify(t('Failed to start AI job. Please check your connection & Credits.'), 'err');
    } finally {
      setSubmitting(false);
    }
  }

  async function enqueueBatchRows(rows: BatchBrandRow[], sourceLabel?: string) {
    const merged = rows.map((r) => ({
      storeName: r.storeName,
      affiliateUrl: r.affiliateUrl || r.brandWebsiteUrl || '',
      brandWebsiteUrl: r.brandWebsiteUrl || null,
      targetKeyword: r.targetKeyword,
      couponCount: r.couponCount,
      reviewCount: 1,
      writingRuleId: writingRuleId ? Number(writingRuleId) : null,
      storeExists: false,
      publishMode: jobPublishMode || null,
      socialPublishMode: autoCreateSocial || jobPublishMode === 'AUTO_PUBLISH_AND_SOCIAL' ? jobSocialMode : null,
      autoCreateSocial,
      socialPostCount: autoCreateSocial ? socialPostCount : 0,
      socialTonePreset: autoCreateSocial ? socialTonePreset : null,
      linkInlineImages,
      secondaryKeywords: r.secondaryKeywords || null,
      searchIntent: r.searchIntent || searchIntent,
      categoryName: r.categoryName || null,
      commission: r.commission || null,
      socialChannelIds: autoCreateSocial && selectedSocialChannelIds.length > 0 ? selectedSocialChannelIds : null,
      manualOffers: r.manualOffers,
    }));
    if (!merged.length) {
      setBatchError('Vui lòng tải lên file Excel (.xlsx/.csv) hoặc dán ít nhất 1 dòng Brand.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.AI_AUTOMATION_BRAND_BATCH, merged);
      setBatchText('');
      setBatchRows([]);
      setBatchCheck(null);
      setBatchFileName('');
      setBatchError('');
      notify(
        isVi
          ? `Đã tự động đẩy ${merged.length} Brand${sourceLabel ? ` (${sourceLabel})` : ''} vào AI — đang tạo Store, Offer & Bài Review!`
          : `Auto-queued ${merged.length} Brand(s)${sourceLabel ? ` (${sourceLabel})` : ''} — generating Store, Offers & Review!`
      );
      setTab('jobs');
      await loadAll();
    } catch {
      setBatchError(isVi ? 'Không thể đẩy vào hàng đợi AI. Kiểm tra kết nối & số dư Credit.' : 'Failed to enqueue AI batch.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleImportGoogleSheet() {
    if (!googleSheetUrl.trim()) return;
    setBatchError('');
    setImportingSheet(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.AI_AUTOMATION_IMPORT_SHEET, {
        sheetUrl: googleSheetUrl.trim(),
      });
      const csv: string = res.data?.data?.csv || '';
      const parsed = parsePastedBatchText(csv);
      if (!parsed.length) {
        setBatchError(t('Google Sheet has no valid Brand rows.'));
        return;
      }
      if (autoRunOnImport) {
        await enqueueBatchRows(parsed, 'Google Sheets');
      } else {
        setBatchRows(parsed);
        setBatchFileName('Google Sheets');
        notify(`Imported ${parsed.length} Brand(s) from Google Sheets!`);
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setBatchError(msg || t('Failed to import Google Sheet. Check sharing permission (Anyone with link -> Viewer).'));
    } finally {
      setImportingSheet(false);
    }
  }

  async function handleBatchFileChange(file: File | null) {
    if (!file) return;
    setBatchError('');
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (!parsed.length) {
        setBatchError('File không có dòng dữ liệu hợp lệ (cần ít nhất cột Tên Brand).');
        return;
      }
      if (autoRunOnImport) {
        await enqueueBatchRows(parsed, file.name);
      } else {
        setBatchRows(parsed);
        setBatchFileName(file.name);
        notify(`Đã đọc ${parsed.length} Brand từ file "${file.name}"!`);
      }
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : 'Không thể đọc file Excel/CSV.');
    }
  }

  async function handleLaunchBatch(e: FormEvent) {
    e.preventDefault();
    const textRows: BatchBrandRow[] = batchText.trim() ? parsePastedBatchText(batchText) : [];
    await enqueueBatchRows([...batchRows, ...textRows]);
  }

  async function retryJob(id: number) {
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.AI_AUTOMATION_JOB_RETRY(id));
      notify(`Đã đưa Job #${id} vào hàng đợi chạy lại.`);
      await loadAll();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      notify(err?.response?.data?.message || `Không thể chạy lại Job #${id}`, 'err');
    }
  }

  async function deleteJob(id: number) {
    if (!confirm(`Xóa Job #${id} khỏi hàng đợi?`)) return;
    try {
      await apiClient.delete(API_ENDPOINTS.ADMIN.AI_AUTOMATION_JOB_BY_ID(id));
      notify(`Đã xóa Job #${id}.`);
      await loadAll();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      notify(err?.response?.data?.message || `Không thể xóa Job #${id}`, 'err');
    }
  }

  function formatJobStatus(status: string): { label: string; cls: string } {
    switch (status) {
      case 'COMPLETED':
        return { label: 'Hoàn tất', cls: 'bg-emerald-50 text-emerald-700' };
      case 'RUNNING':
        return { label: 'Đang viết AI', cls: 'bg-sky-50 text-sky-700' };
      case 'PENDING':
        return { label: 'Đang chờ', cls: 'bg-slate-100 text-slate-700' };
      case 'PAUSED_OUT_OF_CREDITS':
        return { label: 'Hết Credit', cls: 'bg-amber-50 text-amber-800' };
      case 'NEEDS_MANUAL_INPUT':
        return { label: 'Cần nhập tay', cls: 'bg-amber-50 text-amber-800' };
      default:
        return { label: 'Thất bại', cls: 'bg-rose-50 text-rose-700' };
    }
  }

  function formatJobError(raw?: string, status?: string): string {
    if (!raw || status === 'COMPLETED') return '';
    const lower = raw.toLowerCase();
    if (lower.includes('422') || lower.includes('unprocessable')) {
      return 'Trang nguồn chặn đọc dữ liệu hoặc thiếu thông tin — hãy kiểm tra lại link nguồn rồi bấm Chạy lại.';
    }
    if (lower.includes('connection refused') || lower.includes('research_unreachable') || lower.includes('502') || lower.includes('503') || lower.includes('504') || lower.includes('timeout')) {
      return 'Dịch vụ AI đang bận hoặc tạm gián đoạn — hãy bấm Chạy lại sau vài giây.';
    }
    if (lower.includes('402') || lower.includes('out_of_credits') || lower.includes('insufficient')) {
      return 'Hết Credit AI — vui lòng nạp thêm tại mục Credit & Kho Kiến Thức rồi bấm Chạy lại.';
    }
    if (lower.includes('401') || lower.includes('403')) {
      return 'Lỗi xác thực khóa API AI — vui lòng kiểm tra cấu hình Core Hub.';
    }
    if (lower.includes('429') || lower.includes('rate')) {
      return 'Đang vượt giới hạn tốc độ gọi AI — hãy bấm Chạy lại sau 30 giây.';
    }
    return raw;
  }

  async function retryAllFailedJobs() {
    const failed = jobs.filter((j) => j.status === 'FAILED' || j.status === 'PAUSED_OUT_OF_CREDITS');
    if (failed.length === 0) return;
    setRetryingAll(true);
    try {
      let okCount = 0;
      for (const j of failed) {
        try {
          await apiClient.post(API_ENDPOINTS.ADMIN.AI_AUTOMATION_JOB_RETRY(j.id));
          okCount += 1;
        } catch {
          // continue remaining
        }
      }
      notify(`Đã đưa ${okCount}/${failed.length} job lỗi vào hàng đợi chạy lại.`);
      await loadAll();
    } finally {
      setRetryingAll(false);
    }
  }

  function copyText(val: string) {
    if (!val) return;
    navigator.clipboard.writeText(val);
    notify(t('Copied to clipboard!'));
  }

  async function createOrder(planCode: string, paymentMethod: string) {
    setCreatingPlan(`${planCode}:${paymentMethod}`);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.AI_BILLING_ORDERS, { planCode, paymentMethod });
      setActiveOrder(res.data?.data ?? null);
      notify(t('Payment QR generated! Scan with your banking app to complete.'));
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(msg || t('Failed to create payment order. Please check Core Hub connection.'), 'err');
    } finally {
      setCreatingPlan(null);
    }
  }

  async function cancelOrder(orderCode: string) {
    setCancellingOrderCode(orderCode);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.AI_BILLING_ORDER_CANCEL(orderCode));
      if (activeOrder?.orderCode === orderCode) {
        setActiveOrder(null);
      }
      notify(t('Order cancelled.'));
      await loadAll();
    } catch {
      notify(t('Failed to cancel order.'), 'err');
    } finally {
      setCancellingOrderCode(null);
    }
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    await apiClient.put(API_ENDPOINTS.ADMIN.AI_AUTOMATION_SETTINGS, settingsForm);
    notify('Đã lưu cấu hình giọng văn AI riêng cho website!');
  }

  const visibleJobs = onlyErrors
    ? jobs.filter((j) => AI_JOB_ERROR_STATUSES.includes(j.status))
    : jobs;
  const siteDefaultPublishMode = (settingsForm.socialVoiceOverrides?.default_publish_mode || 'DRAFT').toUpperCase();
  const siteDefaultWebLabel =
    siteDefaultPublishMode === 'DRAFT'
      ? isVi ? 'Lưu Nháp Web' : 'Save Draft'
      : isVi ? 'Đăng thẳng Web' : 'Auto-Publish Web';
  const effectiveWebIsDraft =
    jobPublishMode === 'DRAFT' || (!jobPublishMode && siteDefaultPublishMode === 'DRAFT');
  const webPublishModeOptions = [
    {
      value: '',
      label: isVi
        ? `Theo mặc định Web (hiện tại: ${siteDefaultWebLabel})`
        : `Use Site Default (currently: ${siteDefaultWebLabel})`,
    },
    { value: 'DRAFT', label: isVi ? 'Lưu Nháp Web (Chờ duyệt tay)' : 'Save Web Draft (Require Approval)' },
    { value: 'AUTO_PUBLISH', label: isVi ? 'Đăng thẳng lên Website (Không cần duyệt)' : 'Publish to Website Immediately' },
  ];
  const pct = quota?.percentUsed ?? 0;
  const barColor = pct >= 95 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={tab === 'channels' ? Share2 : tab === 'jobs' ? ListChecks : tab === 'billing' || tab === 'settings' || tab === 'knowledge' ? Wallet : Rocket}
        title={
          tab === 'jobs'
            ? isVi ? 'Duyệt bài & Lịch đăng' : 'Review & Schedule'
            : tab === 'channels'
              ? isVi ? 'Kết nối Mạng Xã Hội' : 'Social Channels'
              : tab === 'billing' || tab === 'settings' || tab === 'knowledge'
                ? isVi ? 'Cài đặt AI & Credit' : 'AI Settings & Credits'
                : isVi ? 'Tạo & Đăng bài (Web · MXH)' : 'Create & Publish (Web · Social)'
        }
        description={
          tab === 'jobs'
            ? isVi ? 'Duyệt bài Web AI (Sửa & Viết lại theo Feedback) và theo dõi lịch đăng Mạng Xã Hội.' : 'Review AI Web articles and manage your Social Calendar Planner.'
            : tab === 'channels'
              ? isVi ? 'Kết nối trực tiếp Facebook, Instagram, Threads, TikTok (Không BM / Có BM) & tự động trả lời bình luận.' : 'Connect Facebook, Instagram, Threads & TikTok directly (No-BM / BM) & configure auto-reply.'
              : tab === 'billing' || tab === 'settings' || tab === 'knowledge'
                ? isVi ? 'Quản lý ví Credit AI, cấu hình giọng văn mặc định và dạy AI qua Kho Kiến Thức riêng của website.' : 'Manage AI Credits, editorial rules, and your per-site AI Knowledge Base.'
                : isVi ? '1 nơi duy nhất để tạo & đăng bài: Chỉ đăng Web, Cả Web + MXH, hoặc Chỉ đăng Mạng Xã Hội.' : 'Single publishing hub: Web Only, Web + Social, or Social Only.'
        }
      >
        <button
          type="button"
          data-tour="ai-credit-pill"
          onClick={() => router.push('/admin/credits')}
          className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-sm font-black bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-lg shadow-orange-500/25 hover:brightness-110 transition-all cursor-pointer"
          title="Bấm để xem Ví Credit & Gia hạn gói"
        >
          <Coins size={20} className="shrink-0" />
          <span>{(quota?.totalRemainingCredits ?? 0).toLocaleString()} Credits</span>
          {quota?.planCode && (
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black uppercase tracking-wider">
              {quota.planCode}
            </span>
          )}
        </button>
        <span className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold border shadow-xs ${
          health?.online
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40'
            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40'
        }`}>
          {health?.online ? <CheckCircle2 size={18} className="text-emerald-500 shrink-0" /> : <XCircle size={18} className="text-rose-500 shrink-0" />}
          AI Research: {health?.online ? 'ON' : 'OFF'}
        </span>
      </AdminPageHeader>

      {/* Single-Level Sub-Navigation ONLY where needed (no nested tab-in-tab clutter!) */}
      {(tab === 'jobs' || tab === 'billing' || tab === 'settings' || tab === 'knowledge') && (
      <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex flex-wrap items-center justify-between gap-2">
        {tab === 'jobs' && (
          <div data-tour="schedule-subtabs" className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQueueSubTab('web')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                queueSubTab === 'web' ? 'bg-brand-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ListChecks size={14} /> {isVi ? `Bài Web AI (${jobs.length})` : `Web AI Queue (${jobs.length})`}
            </button>
            <button
              type="button"
              onClick={() => setQueueSubTab('social')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                queueSubTab === 'social' ? 'bg-brand-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Share2 size={14} /> {isVi ? 'Lịch đăng MXH & Timeline' : 'Social Timeline & Analytics'}
            </button>
          </div>
        )}

        {(tab === 'billing' || tab === 'settings' || tab === 'knowledge') && (
          <div data-tour="credits-subtabs" className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('billing')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                tab === 'billing' ? 'bg-brand-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Wallet size={14} /> {isVi ? 'Ví Credit & Gói' : 'Credits & Plans'}
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                tab === 'settings' ? 'bg-brand-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings size={14} /> {isVi ? 'Giọng Văn & Quy Tắc' : 'Voice & Rules'}
            </button>
            <button
              type="button"
              onClick={() => setTab('knowledge')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all ${
                tab === 'knowledge' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sparkles size={14} /> {isVi ? 'Kho Kiến Thức AI' : 'AI Knowledge Base'}
            </button>
          </div>
        )}
      </div>
      )}

      {toast && (
        <div className={`p-3 rounded-xl border text-xs font-bold ${
          toast.type === 'err' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          {toast.text}
        </div>
      )}

      {/* TAB 0: AI AUTOMATION OVERVIEW */}
      {tab === 'overview' && (() => {
        const reviewJobsCount = jobs.filter((j) => j.jobType !== 'NEWS_REWRITE').length;
        const newsJobsCount = jobs.filter((j) => j.jobType === 'NEWS_REWRITE').length;
        const activeJobsCount = jobs.filter((j) => j.status === 'PENDING' || j.status === 'RUNNING').length;
        const completedJobsCount = analytics?.completedJobs ?? jobs.filter((j) => j.status === 'COMPLETED').length;
        const failedJobsCount = analytics?.failedJobs ?? jobs.filter((j) => j.status === 'FAILED').length;
        const activeChannelsCount = socialChannels.filter((c) => c.status?.toUpperCase() === 'ACTIVE').length;
        const defaultPolicy = settingsForm.socialVoiceOverrides?.default_publish_mode || 'DRAFT';
        const defaultPolicyLabel =
          defaultPolicy === 'AUTO_PUBLISH_AND_SOCIAL'
            ? isVi ? 'Tự đăng Web + MXH' : 'Auto Web + Social'
            : defaultPolicy === 'AUTO_PUBLISH'
            ? isVi ? 'Tự xuất bản Web' : 'Auto Publish Web'
            : isVi ? 'Lưu Nháp chờ duyệt' : 'Save as Draft';

        return (
          <div className="space-y-5">
            {/* 4 Prominent KPI Cards with Large Circular Icons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
                <div className="min-w-0">
                  <div className="text-3xl font-black text-blue-600 leading-none">{existingStores.length}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Thương hiệu (Store)' : 'Brands / Stores'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {reviewJobsCount} Review · {newsJobsCount} {isVi ? 'Tin tức' : 'News'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Store size={22} />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
                <div className="min-w-0">
                  <div className="text-3xl font-black text-emerald-600 leading-none">{completedJobsCount}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Bài AI đã hoàn tất' : 'Completed AI Articles'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {activeJobsCount > 0
                      ? isVi ? `${activeJobsCount} bài đang chạy...` : `${activeJobsCount} running...`
                      : isVi ? 'Không có bài chờ' : 'Queue idle'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <CheckCircle2 size={22} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOnlyErrors(true);
                  setTab('jobs');
                }}
                className="text-left bg-white border border-slate-200 hover:border-rose-300 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-3xl font-black text-rose-600 leading-none">{failedJobsCount}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Lỗi / Cần xử lý' : 'Failed / Needs Review'}
                  </div>
                  <div className="text-[11px] text-rose-600/80 font-semibold mt-1">
                    {failedJobsCount > 0
                      ? isVi ? 'Bấm để xem & chạy lại →' : 'Click to inspect & retry →'
                      : isVi ? 'Hệ thống hoạt động ổn định' : 'All systems healthy'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <AlertTriangle size={22} />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTab('billing')}
                className="text-left bg-white border border-slate-200 hover:border-amber-300 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-3xl font-black text-amber-600 leading-none">
                    {(quota?.totalRemainingCredits ?? 0).toLocaleString()}
                  </div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Credit AI khả dụng' : 'Available AI Credits'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {quota?.planCode ? `${isVi ? 'Gói' : 'Plan'}: ${quota.planCode}` : isVi ? 'Bấm để nạp thêm →' : 'Click to top up →'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Coins size={22} />
                </div>
              </button>
            </div>

            {/* 70% / 30% Two-Column Dashboard Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 70%: Recent AI Created Articles */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                    <Clock size={15} className="text-brand-primary" />
                    {isVi ? 'Bài viết AI tạo gần đây' : 'Recent AI Articles & Jobs'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyErrors(false);
                      setTab('jobs');
                    }}
                    className="text-xs font-bold text-brand-primary hover:underline cursor-pointer"
                  >
                    {isVi ? 'Xem toàn bộ' : 'View all'}
                  </button>
                </div>

                {jobs.length === 0 ? (
                  <div className="p-10 text-center flex flex-col items-center justify-center gap-3 flex-1">
                    <FileText size={32} className="text-slate-300" />
                    <div className="text-xs text-slate-500">
                      {isVi ? 'Chưa có bài viết AI nào được tạo.' : 'No AI articles generated yet.'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('create')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer"
                    >
                      <Rocket size={14} /> {isVi ? 'Tạo bài AI đầu tiên' : 'Create First AI Article'}
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50/80 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-4 text-left">{isVi ? 'Brand / Tiêu đề' : 'Brand / Title'}</th>
                          <th className="py-2.5 px-3 text-left">{isVi ? 'Loại' : 'Type'}</th>
                          <th className="py-2.5 px-3 text-left">{isVi ? 'Trạng thái' : 'Status'}</th>
                          <th className="py-2.5 px-3 text-right">Credits</th>
                          <th className="py-2.5 px-4 text-right">{isVi ? 'Truy cập nhanh' : 'Quick Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {jobs.slice(0, 6).map((j) => (
                          <tr key={j.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 max-w-xs">
                              <div className="font-bold text-slate-900 truncate">
                                {j.resultSummary?.title || j.storeName || j.sourceUrl || `Job #${j.id}`}
                              </div>
                              {j.storeName && j.resultSummary?.title && (
                                <div className="text-[10px] text-slate-500 truncate">{j.storeName}</div>
                              )}
                              {(j.resultSummary?.seoScore || j.resultSummary?.primaryKeyword) && (
                                <div className="flex flex-wrap items-center gap-1 mt-1">
                                  {typeof j.resultSummary?.seoScore === 'number' && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                                        j.resultSummary.seoScore >= 85
                                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                                      }`}
                                    >
                                      SEO {j.resultSummary.seoScore}/100
                                    </span>
                                  )}
                                  {j.resultSummary?.primaryKeyword && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-semibold truncate max-w-[160px]">
                                      {j.resultSummary.primaryKeyword}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                {j.jobType === 'NEWS_REWRITE' ? (isVi ? 'Tin tức' : 'News') : 'Review'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  j.status === 'COMPLETED'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : j.status === 'FAILED'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {j.status === 'COMPLETED' ? (isVi ? 'Hoàn tất' : 'Done') : j.status === 'FAILED' ? (isVi ? 'Lỗi' : 'Failed') : j.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-700">
                              {j.creditsUsed ?? 0}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                              {(j.resultSummary?.postId || j.resultSummary?.createdPostId) ? (
                                <>
                                  <Link
                                    href={`/admin/posts/${j.resultSummary?.postId || j.resultSummary?.createdPostId}/edit`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[10px] font-bold"
                                  >
                                    {isVi ? 'Mở bài' : 'Post'} <ExternalLink size={10} />
                                  </Link>
                                  <Link
                                    href={`/admin/social?postId=${j.resultSummary?.postId || j.resultSummary?.createdPostId}`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-bold"
                                  >
                                    <Share2 size={10} /> MXH
                                  </Link>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setTab('jobs')}
                                  className="text-[10px] font-bold text-slate-500 hover:text-brand-primary cursor-pointer"
                                >
                                  {isVi ? 'Chi tiết →' : 'Details →'}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right 30%: System Status & Quick Actions */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4">
                <div className="space-y-3.5">
                  <div className="text-xs font-black text-slate-800 border-b border-slate-100 pb-2.5">
                    {isVi ? 'Trạng thái hệ thống AI' : 'AI System Status'}
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">AI Research Engine</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          health?.online
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {health?.online ? (isVi ? 'Đang hoạt động' : 'Online') : isVi ? 'Mất kết nối' : 'Offline'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Kênh MXH đã nối' : 'Social Channels'}</span>
                      <span className="font-black text-slate-800">{activeChannelsCount} {isVi ? 'kênh bật' : 'active'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Cơ chế duyệt mặc định' : 'Default Policy'}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {defaultPolicyLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Tổng Credit đã dùng' : 'Credits Consumed'}</span>
                      <span className="font-mono font-black text-indigo-700">
                        {(analytics?.totalCreditsUsed ?? 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTab('create')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer"
                  >
                    <Rocket size={14} /> {isVi ? 'Tạo bài AI mới ngay' : 'Create New AI Article'}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/admin/social"
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-[11px] font-bold border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <Share2 size={13} /> {isVi ? 'Quản lý MXH' : 'Social Hub'}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setTab('settings')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-[11px] font-bold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Settings size={13} /> {isVi ? 'Giọng văn AI' : 'Voice Rules'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Compact 3-Card Quick Workflow Shortcuts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => {
                  setCreateMode('brand');
                  setTab('create');
                }}
                className="group text-left bg-white border border-slate-200 hover:border-blue-400 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Rocket size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-slate-900">
                    {isVi ? 'Viết Review Brand / Sản phẩm' : 'Brand / Product Review'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {isVi ? 'Tự tạo Store SEO + Bài Review + 3 Coupon' : 'Auto SEO Store + Review + 3 Coupons'}
                  </div>
                </div>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-blue-600 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreateMode('batch');
                  setTab('create');
                }}
                className="group text-left bg-white border border-slate-200 hover:border-emerald-400 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <FileSpreadsheet size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-slate-900">
                    {isVi ? 'Chạy Hàng Loạt (Excel / Sheet)' : 'Batch Upload (Excel / Sheet)'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {isVi ? 'Đẩy hàng chục Brand & mã tự động 1 lần' : 'Queue dozens of Brands & offers at once'}
                  </div>
                </div>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-emerald-600 shrink-0" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* TAB 1: CREATE & PUBLISH (2 CLEAN TABS: WEBSITE SEO | SOCIAL ONLY) */}
      {tab === 'create' && (
        <div className="space-y-5">
          {/* 2-Mode Destination Selector */}
          <div data-tour="ai-destination-picker" className="bg-white border border-slate-200 rounded-2xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-2 shadow-2xs">
            <button
              type="button"
              onClick={() => setCreateChannelMode('web')}
              className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                createChannelMode === 'web'
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="text-xs font-black">🌐 {isVi ? 'Viết bài Website (SEO)' : 'Website SEO Article'}</div>
              <div className={`text-[10.5px] mt-0.5 ${createChannelMode === 'web' ? 'text-indigo-100' : 'text-slate-500'}`}>
                {isVi
                  ? 'Viết Review Brand hoặc chạy Excel/CSV (bật công tắc bên dưới để tự tạo bài MXH đi kèm)'
                  : 'SEO Brand Reviews or Excel/CSV batch (toggle below to also generate Social posts)'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setCreateChannelMode('social_only')}
              className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                createChannelMode === 'social_only'
                  ? 'bg-purple-600 border-purple-600 text-white shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="text-xs font-black">📱 {isVi ? 'Soạn & Đăng Mạng Xã Hội' : 'Social Media Composer'}</div>
              <div className={`text-[10.5px] mt-0.5 ${createChannelMode === 'social_only' ? 'text-purple-100' : 'text-slate-500'}`}>
                {isVi
                  ? 'Soạn bài riêng FB · IG · Threads · TikTok + Điện thoại Preview + Poster/Video'
                  : 'Compose directly for FB · IG · Threads · TikTok with Phone Preview & Poster'}
              </div>
            </button>
          </div>

          {createChannelMode === 'social_only' ? (
            <SocialHubEmbedded embeddedSection="compose" />
          ) : (
            <div className="space-y-5">
          {/* Mode Selector Header: Single Brand Review vs Batch Excel/CSV */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="grid grid-cols-2 gap-2 flex-1 max-w-xl bg-white border border-slate-200 rounded-2xl p-1.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setCreateMode('brand')}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  createMode === 'brand'
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Rocket size={15} /> {isVi ? 'Viết 1 Brand / Sản phẩm' : 'Single Brand Review'}
              </button>
              <button
                type="button"
                onClick={() => setCreateMode('batch')}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  createMode === 'batch'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <Upload size={15} /> {isVi ? 'Chạy Hàng Loạt (Excel / CSV)' : 'Batch Upload (Excel / CSV)'}
              </button>
            </div>
          </div>

          {createMode === 'brand' && (
            <form onSubmit={handleLaunchBrand} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column (7/12): Project / Brand Info */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                      <Store size={15} className="text-brand-primary" />
                      {isVi ? 'Thông tin Dự án / Brand' : 'Project / Brand Information'}
                    </div>
                    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setBrandInputMode('new');
                          setSelectedExistingStoreId('');
                        }}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          brandInputMode === 'new' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        {isVi ? 'Tạo Brand mới' : 'New Brand'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBrandInputMode('existing')}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          brandInputMode === 'existing' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        {isVi ? `Chọn Brand có sẵn (${existingStores.length})` : `Existing Brand (${existingStores.length})`}
                      </button>
                    </div>
                  </div>

                  {brandInputMode === 'existing' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        {isVi ? 'Tìm & chọn Brand trong hệ thống' : 'Search & Pick Existing Brand'}
                      </label>
                      <AdminSearchableSelect
                        value={selectedExistingStoreId}
                        onChange={(val) => {
                          setSelectedExistingStoreId(val);
                          const found = existingStores.find((s) => String(s.id) === val);
                          if (found) {
                            setStoreName(found.name);
                            const officialUrl = found.displayDomain
                              ? (/^https?:\/\//i.test(found.displayDomain) ? found.displayDomain : `https://${found.displayDomain.replace(/^\/+/, '')}`)
                              : '';
                            setBrandWebsiteUrl(officialUrl);
                            setAffiliateUrl(found.afWebsite || officialUrl);
                          }
                        }}
                        options={[
                          { value: '', label: isVi ? '-- Chọn Brand đã tạo --' : '-- Select Existing Brand --' },
                          ...existingStores.map((s) => ({
                            value: String(s.id),
                            label: `${s.name}${s.displayDomain ? ` (${s.displayDomain})` : ''}`,
                          })),
                        ]}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        {isVi ? 'Tên Brand / Sản phẩm *' : 'Brand / Product Name *'}
                      </label>
                      <input
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="vd: Radioddity"
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        {isVi ? 'Link Website Brand (Trang chủ hãng)' : 'Brand Official Website'}
                      </label>
                      <input
                        value={brandWebsiteUrl}
                        onChange={(e) => setBrandWebsiteUrl(e.target.value)}
                        placeholder="https://radioddity.com"
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        {isVi ? 'Link Ref / Affiliate (Tracking)' : 'Affiliate / Ref Link'}
                      </label>
                      <input
                        value={affiliateUrl}
                        onChange={(e) => setAffiliateUrl(e.target.value)}
                        placeholder="https://radioddity.sjv.io/c/..."
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                      />
                    </div>
                  </div>
                  <div className="text-[10.5px] text-slate-500 -mt-1.5">
                    {isVi
                      ? '💡 Tách riêng giúp AI cào đúng thông tin & ảnh thật từ Website Brand, còn Link Ref dùng cho nút mua hàng /r/... kiếm hoa hồng (chỉ cần điền 1 trong 2 cũng chạy được).'
                      : '💡 Separating both lets AI crawl official product specs/images from Brand Website while keeping your Affiliate Ref Link for /r/... tracking.'}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase">
                        {isVi ? 'Từ khóa SEO mục tiêu (tùy chọn — để trống AI tự nghiên cứu)' : 'Primary SEO Keyword (optional — blank = AI auto-research)'}
                      </label>
                      <button
                        type="button"
                        onClick={handleSuggestKeywords}
                        disabled={suggestingKw || !storeName.trim()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                      >
                        <Sparkles size={11} />
                        {suggestingKw
                          ? isVi ? 'Đang gợi ý...' : 'Suggesting...'
                          : isVi ? 'AI Gợi ý Từ khóa SEO' : 'AI Suggest Keywords'}
                      </button>
                    </div>
                    <input
                      value={targetKeyword}
                      onChange={(e) => setTargetKeyword(e.target.value)}
                      placeholder={isVi ? 'Để trống AI sẽ tự phân tích & chọn từ khóa chính + 6-10 LSI chuẩn SEO 2026' : 'Leave blank for AI auto-keyword & LSI research'}
                      className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdvancedSeo((v) => !v)}
                      className="text-[11px] font-bold text-slate-500 hover:text-indigo-600 cursor-pointer"
                    >
                      {showAdvancedSeo
                        ? isVi ? '▾ Ẩn tùy chỉnh Từ khóa phụ LSI & Search Intent' : '▾ Hide Advanced LSI & Search Intent'
                        : isVi ? '▸ Tùy chỉnh SEO nâng cao (Từ khóa phụ LSI, Search Intent)' : '▸ Advanced SEO (LSI Keywords, Search Intent)'}
                    </button>
                    {showAdvancedSeo && (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                        <div className="sm:col-span-8">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Từ khóa phụ / LSI (cách nhau dấu phẩy)' : 'Secondary / LSI Keywords (comma-separated)'}
                          </label>
                          <input
                            value={secondaryKeywords}
                            onChange={(e) => setSecondaryKeywords(e.target.value)}
                            placeholder="promo code, pros and cons, worth it, warranty, alternatives"
                            className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-2"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                            Search Intent
                          </label>
                          <AdminSearchableSelect
                            value={searchIntent}
                            onChange={(val) => setSearchIntent(val as 'COMMERCIAL_REVIEW' | 'BUYING_GUIDE' | 'DEAL_COUPON')}
                            searchable={false}
                            options={[
                              { value: 'COMMERCIAL_REVIEW', label: isVi ? 'Review đánh giá' : 'Commercial Review' },
                              { value: 'BUYING_GUIDE', label: isVi ? 'Hướng dẫn mua hàng' : 'Buying Guide' },
                              { value: 'DEAL_COUPON', label: isVi ? 'Săn Deal & Mã giảm giá' : 'Deal & Coupon' },
                            ]}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column (5/12): AI Tool & Publishing Settings */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                      <SlidersHorizontal size={15} className="text-indigo-600" />
                      {isVi ? 'Cài đặt Công cụ AI' : 'AI Tool Settings'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('settings')}
                      className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {isVi ? 'Cài mặc định →' : 'Defaults →'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      {isVi ? 'Xuất bản Website' : 'Website Publishing'}
                    </label>
                    <AdminSearchableSelect
                      value={jobPublishMode === 'AUTO_PUBLISH_AND_SOCIAL' ? 'AUTO_PUBLISH' : jobPublishMode}
                      onChange={(val) => setJobPublishMode(val as '' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL')}
                      searchable={false}
                      options={webPublishModeOptions}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Dàn ý bài viết</label>
                      <AdminSearchableSelect
                        value={writingRuleId}
                        onChange={setWritingRuleId}
                        options={[
                          { value: '', label: isVi ? 'Tự động chọn dàn ý chuẩn' : 'Auto-select default outline' },
                          ...rules.map((r) => ({
                          value: String(r.id),
                          label: isVi ? (WRITING_RULE_LABELS_VI[r.name] ?? t(r.name)) : r.name,
                        })),
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Số Coupon</label>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={couponCount}
                        onChange={(e) => setCouponCount(Number(e.target.value))}
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                      />
                    </div>
                  </div>

                  {/* Auto-Create Social Posts Toggle (1-Step Review + Social) */}
                  <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <div className="flex items-center gap-2 text-xs font-black text-emerald-900">
                        <input
                          type="checkbox"
                          checked={autoCreateSocial}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setAutoCreateSocial(checked);
                            if (checked && selectedSocialChannelIds.length === 0) {
                              const activeIds = socialChannels
                                .filter((c) => (c.status || '').toUpperCase() === 'ACTIVE')
                                .map((c) => c.id);
                              setSelectedSocialChannelIds(activeIds);
                            } else if (!checked) {
                              setSelectedSocialChannelIds([]);
                            }
                          }}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        <span>
                          {isVi ? 'Tự động tạo bài Social luôn (Không cần qua lại 2 lần)' : 'Auto-create Social posts right after writing'}
                        </span>
                      </div>
                      {autoCreateSocial && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0">
                          +{socialPostCount} Social
                        </span>
                      )}
                    </label>
                    <SocialChannelQuickPicker
                      compact
                      channels={socialChannels}
                      selectedChannelIds={autoCreateSocial ? selectedSocialChannelIds : []}
                      onChangeSelectedIds={(nextIds) => {
                        setSelectedSocialChannelIds(nextIds);
                        setAutoCreateSocial(nextIds.length > 0);
                      }}
                      onManageChannels={() => router.push('/admin/channels')}
                      isVi={isVi}
                    />
                    {autoCreateSocial && effectiveWebIsDraft && (
                      <div className="text-[10.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                        {isVi
                          ? 'Bài Web đang đặt ở Nháp (chờ duyệt) nên bài MXH cũng sẽ tự lưu Nháp chờ duyệt cùng lúc.'
                          : 'Web post is set to Draft, so Social posts will also be saved as Drafts until approved.'}
                      </div>
                    )}
                    {autoCreateSocial && (
                      <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Số bài / Review' : 'Posts / Review'}
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 5].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setSocialPostCount(cnt)}
                                className={`flex-1 h-8 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                                  socialPostCount === cnt
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Lịch đăng MXH' : 'Social Schedule'}
                          </div>
                          <AdminSearchableSelect
                            value={jobSocialMode}
                            onChange={(val) => setJobSocialMode(val as 'QUEUE' | 'NOW' | 'DRAFT')}
                            searchable={false}
                            options={SOCIAL_SCHEDULE_MODE_OPTIONS.map((o) => ({
                              value: o.value,
                              label: isVi ? o.labelVi : o.labelEn,
                            }))}
                          />
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Văn phong MXH' : 'Social Tone'}
                          </div>
                          <AdminSearchableSelect
                            value={socialTonePreset}
                            onChange={(val) => setSocialTonePreset(val as 'STORY' | 'DEAL_ALERT' | 'LISTICLE' | 'QUESTION')}
                            searchable={false}
                            options={SOCIAL_TONE_PRESET_OPTIONS.map((o) => ({
                              value: o.value,
                              label: isVi ? o.labelVi : o.labelEn,
                            }))}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/60 text-[10.5px]">
                        <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
                          <Clock size={11} className="text-emerald-600 shrink-0" />
                          {jobSocialMode === 'DRAFT' ? (
                            <span>
                              {isVi
                                ? 'Lưu bản nháp ở Duyệt bài & Lịch đăng — chỉ đăng khi bạn duyệt tay.'
                                : 'Saved as Draft in Review & Schedule — publishes only after approval.'}
                            </span>
                          ) : (
                            <>
                              <span>
                                {jobSocialMode === 'NOW'
                                  ? isVi ? 'Bài 1 đăng ngay · bài sau rải vào:' : '1st posts now · rest queue at:'
                                  : isVi ? 'Tự rải vào khung giờ vàng:' : 'Auto-queues into peak slots:'}
                              </span>
                              {queueTimeSlots.map((slot) => (
                                <span
                                  key={slot}
                                  className="px-1.5 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-800 font-mono font-bold text-[10px]"
                                >
                                  {slot}
                                </span>
                              ))}
                              <span className="text-slate-400">({isVi ? 'chống trùng ±30p' : '±30m anti-clash'})</span>
                            </>
                          )}
                        </div>
                        {jobSocialMode !== 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => router.push('/admin/channels')}
                            className="font-bold text-indigo-600 hover:underline cursor-pointer shrink-0"
                          >
                            {isVi ? 'Đổi khung giờ →' : 'Edit slots →'}
                          </button>
                        )}
                      </div>
                      </>
                    )}
                  </div>

                  {/* Auto-Image & Social Integration Quick Info */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-slate-700">
                        <ImageIcon size={14} className="text-emerald-600 shrink-0" />
                        <span>
                          {isVi ? 'Tự động chèn ảnh SEO:' : 'Auto SEO Images:'}{' '}
                          <strong className="text-emerald-700">
                            {settingsForm.imagesPerPost} {isVi ? 'ảnh/bài' : 'img/post'}
                            {settingsForm.allowAiImageGen ? ' · AI Gen' : ''}
                            {settingsForm.imagesPerPost > 0 && settingsForm.pipelineConfig?.autoImageFallback !== false
                              ? isVi ? ' · Dự phòng MinIO' : ' · MinIO Fallback'
                              : ''}
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('settings')}
                        className="text-indigo-600 font-bold hover:underline shrink-0 cursor-pointer"
                      >
                        {isVi ? 'Sửa' : 'Edit'}
                      </button>
                    </div>
                    <label className="flex items-center gap-2 pt-1.5 border-t border-slate-200/70 text-[11px] font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={linkInlineImages}
                        onChange={(e) => setLinkInlineImages(e.target.checked)}
                        className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
                      />
                      <span>
                        {isVi
                          ? 'Gắn link Affiliate & Internal Link vào ảnh trong bài này (bỏ tích nếu chỉ muốn ảnh thuần SEO)'
                          : 'Attach Affiliate & Internal Links to inline images (uncheck for plain SEO images)'}
                      </span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-3.5 shadow-2xs">
                <div className="text-xs text-slate-500">
                  {isVi
                    ? 'AI tự động tạo Store SEO + Bài Review (chèn ảnh & link nội bộ) + '
                    : 'AI automatically creates SEO Store + Review Article (images & internal links) + '}
                  <strong className="text-slate-800">{couponCount} {isVi ? 'mã giảm giá' : 'coupons'}</strong>
                  {autoCreateSocial && (
                    <>
                      {' + '}
                      <strong className="text-emerald-700">
                        {socialPostCount} {isVi ? 'bài Social' : 'Social posts'} (
                        {jobSocialMode === 'QUEUE'
                          ? isVi ? 'Hẹn lịch tự động' : 'Auto-Queue'
                          : jobSocialMode === 'NOW'
                            ? isVi ? 'Đăng ngay' : 'Publish Now'
                            : isVi ? 'Lưu nháp' : 'Draft'}
                        )
                      </strong>
                    </>
                  )}
                  .
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white shadow-sm shadow-indigo-500/25 ring-1 ring-white/10 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Sparkles size={14} className={submitting ? 'animate-spin' : ''} />
                  <span>{submitting ? (isVi ? 'Đang khởi tạo...' : 'Starting...') : (isVi ? 'Viết bài ngay' : 'Write Article')}</span>
                  {!submitting && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-mono font-semibold text-indigo-50">
                      ~7–9 cr
                    </span>
                  )}
                </button>
              </div>
            </form>
          )}

          {createMode === 'batch' && (
            <form onSubmit={handleLaunchBatch} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column (7/12): Excel / CSV Upload & Google Sheets */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                      <FileSpreadsheet size={15} className="text-emerald-600" />
                      {isVi ? 'Nguồn dữ liệu Excel (.xlsx) / CSV' : 'Excel (.xlsx) / CSV Data Source'}
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBatchTemplateXlsx(siteCategories.map((c) => c.name))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shadow-xs"
                    >
                      <Download size={12} /> {isVi ? 'Tải file mẫu (.xlsx)' : 'Download Template (.xlsx)'}
                    </button>
                  </div>

                  {/* Column chips + grouping tip */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                        {isVi ? 'Tên Thương hiệu *' : 'Store Name *'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                        {isVi ? 'Link Affiliate *' : 'Affiliate URL *'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                        {isVi ? 'Mã giảm giá' : 'Coupon Codes'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                        {isVi ? 'Ưu đãi' : 'Discount / Offer'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                        {isVi ? 'Ngày hết hạn' : 'Expire Date'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                        {isVi ? 'Chuyên mục' : 'Category'}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-600 font-medium">
                      {isVi
                        ? 'Nhiều dòng cùng 1 Brand sẽ tự gộp thành 1 bài Review + nhiều mã giảm giá riêng (tiết kiệm Credit).'
                        : 'Multiple rows for the same Brand auto-group into 1 Review + separate Offers (saves Credits).'}
                    </p>
                  </div>

                  {/* Primary File Upload Dropzone */}
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50/70 rounded-2xl p-6 text-center cursor-pointer transition-colors">
                    <FileSpreadsheet size={28} className="text-emerald-600" />
                    <div className="text-xs font-bold text-slate-800">
                      {batchFileName
                        ? isVi
                          ? `Đã chọn: ${batchFileName} (${batchRows.length} Brand)`
                          : `Selected: ${batchFileName} (${batchRows.length} Brands)`
                        : isVi
                          ? 'Bấm để chọn file Excel (.xlsx) hoặc CSV (.csv)'
                          : 'Click to choose Excel (.xlsx) or CSV (.csv) file'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {isVi
                        ? 'Đọc trực tiếp trên trình duyệt — tự kiểm tra trùng Brand & ước tính Credit'
                        : 'Parsed directly in browser — auto-checks duplicates & estimates Credits'}
                    </div>
                    <input
                      type="file"
                      accept=".xlsx,.csv,.tsv,.txt"
                      className="hidden"
                      onChange={(e) => {
                        handleBatchFileChange(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {/* Or Import from Google Sheets */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <div className="text-[10.5px] font-black text-slate-700 uppercase">
                      {isVi ? 'Hoặc nhập trực tiếp từ link Google Sheets' : 'Or import directly from Google Sheets URL'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        value={googleSheetUrl}
                        onChange={(e) => setGoogleSheetUrl(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=0"
                        className="flex-1 min-w-52 text-xs bg-white border border-slate-200 rounded-xl px-3 py-2"
                      />
                      <button
                        type="button"
                        disabled={importingSheet || !googleSheetUrl.trim()}
                        onClick={handleImportGoogleSheet}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                      >
                        <FileSpreadsheet size={13} /> {importingSheet ? t('Importing...') : (isVi ? 'Tải Google Sheet' : 'Load Sheet')}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {isVi
                        ? 'Mở quyền chia sẻ Google Sheet ở chế độ "Bất kỳ ai có đường liên kết → Người xem", rồi dán link vào ô trên.'
                        : 'Set Google Sheet sharing to "Anyone with the link → Viewer", then paste the URL above.'}
                    </p>
                  </div>
                </div>

                {/* Right Column (5/12): Batch Pipeline Settings */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                      <SlidersHorizontal size={15} className="text-indigo-600" />
                      {isVi ? 'Cấu hình áp dụng cho cả lô' : 'Batch Pipeline Settings'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('settings')}
                      className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      {isVi ? 'Cài mặc định →' : 'Defaults →'}
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      {isVi ? 'Xuất bản Website' : 'Website Publishing'}
                    </label>
                    <AdminSearchableSelect
                      value={jobPublishMode === 'AUTO_PUBLISH_AND_SOCIAL' ? 'AUTO_PUBLISH' : jobPublishMode}
                      onChange={(val) => setJobPublishMode(val as '' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL')}
                      searchable={false}
                      options={webPublishModeOptions}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                      {isVi ? 'Hướng viết / Dàn ý Review' : 'Review Outline / Direction'}
                    </label>
                    <AdminSearchableSelect
                      value={writingRuleId}
                      onChange={setWritingRuleId}
                      options={[
                        { value: '', label: isVi ? 'Tự động chọn dàn ý chuẩn' : 'Auto-select default outline' },
                        ...rules.map((r) => ({
                          value: String(r.id),
                          label: isVi ? (WRITING_RULE_LABELS_VI[r.name] ?? t(r.name)) : r.name,
                        })),
                      ]}
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-2.5">
                    <label className="flex items-center justify-between gap-2 cursor-pointer text-xs font-black text-emerald-950">
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={autoCreateSocial}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setAutoCreateSocial(checked);
                            if (checked && selectedSocialChannelIds.length === 0) {
                              const activeIds = socialChannels
                                .filter((c) => (c.status || '').toUpperCase() === 'ACTIVE')
                                .map((c) => c.id);
                              setSelectedSocialChannelIds(activeIds);
                            } else if (!checked) {
                              setSelectedSocialChannelIds([]);
                            }
                          }}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        {isVi
                          ? 'Tự động tạo bài Social cho từng Brand trong file'
                          : 'Auto-create Social posts for each Brand in file'}
                      </span>
                      {autoCreateSocial && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0">
                          +{socialPostCount} Social
                        </span>
                      )}
                    </label>
                    <SocialChannelQuickPicker
                      compact
                      channels={socialChannels}
                      selectedChannelIds={autoCreateSocial ? selectedSocialChannelIds : []}
                      onChangeSelectedIds={(nextIds) => {
                        setSelectedSocialChannelIds(nextIds);
                        setAutoCreateSocial(nextIds.length > 0);
                      }}
                      onManageChannels={() => router.push('/admin/channels')}
                      isVi={isVi}
                    />
                    {autoCreateSocial && effectiveWebIsDraft && (
                      <div className="text-[10.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5">
                        {isVi
                          ? 'Bài Web đang đặt ở Nháp (chờ duyệt) nên bài MXH cũng sẽ tự lưu Nháp chờ duyệt cùng lúc.'
                          : 'Web post is set to Draft, so Social posts will also be saved as Drafts until approved.'}
                      </div>
                    )}
                    {autoCreateSocial && (
                      <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Số bài / Review' : 'Posts / Review'}
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 5].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setSocialPostCount(cnt)}
                                className={`flex-1 h-8 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                                  socialPostCount === cnt
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Lịch đăng MXH' : 'Social Schedule'}
                          </div>
                          <AdminSearchableSelect
                            value={jobSocialMode}
                            onChange={(val) => setJobSocialMode(val as 'QUEUE' | 'NOW' | 'DRAFT')}
                            searchable={false}
                            options={SOCIAL_SCHEDULE_MODE_OPTIONS.map((o) => ({
                              value: o.value,
                              label: isVi ? o.labelVi : o.labelEn,
                            }))}
                          />
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Văn phong MXH' : 'Social Tone'}
                          </div>
                          <AdminSearchableSelect
                            value={socialTonePreset}
                            onChange={(val) => setSocialTonePreset(val as 'STORY' | 'DEAL_ALERT' | 'LISTICLE' | 'QUESTION')}
                            searchable={false}
                            options={SOCIAL_TONE_PRESET_OPTIONS.map((o) => ({
                              value: o.value,
                              label: isVi ? o.labelVi : o.labelEn,
                            }))}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/60 text-[10.5px]">
                        <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
                          <Clock size={11} className="text-emerald-600 shrink-0" />
                          {jobSocialMode === 'DRAFT' ? (
                            <span>
                              {isVi
                                ? 'Lưu bản nháp ở Duyệt bài & Lịch đăng — chỉ đăng khi bạn duyệt tay.'
                                : 'Saved as Draft in Review & Schedule — publishes only after approval.'}
                            </span>
                          ) : (
                            <>
                              <span>
                                {jobSocialMode === 'NOW'
                                  ? isVi ? 'Bài 1 đăng ngay · bài sau rải vào:' : '1st posts now · rest queue at:'
                                  : isVi ? 'Tự rải vào khung giờ vàng:' : 'Auto-queues into peak slots:'}
                              </span>
                              {queueTimeSlots.map((slot) => (
                                <span
                                  key={slot}
                                  className="px-1.5 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-800 font-mono font-bold text-[10px]"
                                >
                                  {slot}
                                </span>
                              ))}
                              <span className="text-slate-400">({isVi ? 'chống trùng ±30p' : '±30m anti-clash'})</span>
                            </>
                          )}
                        </div>
                        {jobSocialMode !== 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => router.push('/admin/channels')}
                            className="font-bold text-indigo-600 hover:underline cursor-pointer shrink-0"
                          >
                            {isVi ? 'Đổi khung giờ →' : 'Edit slots →'}
                          </button>
                        )}
                      </div>
                      </>
                    )}
                  </div>

                  {/* Clean Auto-Run Toggle */}
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoRunOnImport}
                      onChange={(e) => setAutoRunOnImport(e.target.checked)}
                      className="w-4 h-4 accent-indigo-600 cursor-pointer mt-0.5 shrink-0"
                    />
                    <div className="text-[11.5px]">
                      <div className="font-bold text-slate-800">
                        {isVi
                          ? 'Tự động chạy AI ngay khi tải file lên'
                          : 'Auto-run AI immediately on upload'}
                      </div>
                      <div className="text-[10.5px] text-slate-500 mt-0.5">
                        {isVi
                          ? 'Bỏ tích nếu bạn muốn xem trước bảng danh sách & kiểm tra trùng trước khi bấm chạy.'
                          : 'Uncheck to preview parsed rows & check duplicates before starting.'}
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {batchError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {batchError}
                </div>
              )}

              {/* Parsed Excel Preview Table */}
              {batchRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-700">
                        {isVi
                          ? `Xem trước (${batchRows.length} Brand sẵn sàng chạy AI)`
                          : `Preview (${batchRows.length} Brands ready)`}
                      </span>
                      {batchCheck && (
                        <>
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black">
                            ~{batchCheck.estimatedTotalCredits} Credits
                          </span>
                          {batchCheck.existingStoresCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                              {isVi
                                ? `${batchCheck.existingStoresCount} Store đã có`
                                : `${batchCheck.existingStoresCount} Existing Stores`}
                            </span>
                          )}
                          {batchCheck.duplicateOffersCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                              {isVi
                                ? `${batchCheck.duplicateOffersCount} mã trùng (tự bỏ qua)`
                                : `${batchCheck.duplicateOffersCount} duplicate codes (auto-skip)`}
                            </span>
                          )}
                          {quota && (quota.totalRemainingCredits ?? 0) < batchCheck.estimatedTotalCredits && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                              {isVi ? 'Ví Credit có thể không đủ!' : 'Insufficient Credits!'}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {batchCheck && (batchCheck.existingReviewsCount ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const kept = batchRows.filter((_, i) => !batchCheck.items?.[i]?.hasExistingReview);
                            setBatchRows(kept);
                            notify(
                              isVi
                                ? `Đã lọc bỏ ${batchRows.length - kept.length} Brand đã có bài Review để tránh trùng từ khóa SEO!`
                                : `Filtered out ${batchRows.length - kept.length} Brand(s) that already have a Review!`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black hover:bg-emerald-700 cursor-pointer"
                        >
                          {isVi ? 'Chỉ chạy Brand chưa có bài Review' : 'Only Brands Without Review'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => { setBatchRows([]); setBatchCheck(null); setBatchFileName(''); }}
                        className="text-rose-600 font-bold hover:underline cursor-pointer"
                      >
                        {isVi ? 'Xóa file' : 'Clear'}
                      </button>
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-white border-b border-slate-100 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">#</th>
                          <th className="py-2 px-3 text-left">Brand / Store</th>
                          <th className="py-2 px-3 text-left">Link Affiliate</th>
                          <th className="py-2 px-3 text-left">Từ khóa</th>
                          <th className="py-2 px-3 text-center">Coupon</th>
                          <th className="py-2 px-3 text-right">Bỏ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {batchRows.map((row, idx) => {
                          const rowCheck = batchCheck?.items?.[idx];
                          const dupSet = new Set((rowCheck?.duplicateOfferCodes || []).map((c) => c.toLowerCase()));
                          return (
                            <tr key={`${row.storeName}-${idx}`} className="hover:bg-slate-50/70">
                              <td className="py-1.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                              <td className="py-1.5 px-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-slate-900">{row.storeName}</span>
                                  {rowCheck && (
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                      rowCheck.storeExists
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    }`}>
                                      {rowCheck.storeExists
                                        ? isVi ? 'Store đã có' : 'Existing'
                                        : isVi ? 'Store mới' : 'New'}
                                    </span>
                                  )}
                                  {rowCheck?.hasExistingReview && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                                      {isVi ? 'Đã có Review' : 'Has Review'}
                                    </span>
                                  )}
                                  {row.categoryName && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                                      {row.categoryName}
                                    </span>
                                  )}
                                  {(row.splitCodeCount ?? 0) > 1 && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      {isVi ? `Tách ${row.splitCodeCount} mã → ${row.splitCodeCount} Offers` : `Split ${row.splitCodeCount} codes`}
                                    </span>
                                  )}
                                </div>
                                {row.warnings && row.warnings.length > 0 && (
                                  <div className="mt-1 space-y-0.5">
                                    {row.warnings.map((w, wi) => (
                                      <div key={wi} className="text-[10px] font-semibold text-amber-700">
                                        ⚠️ {w}
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {row.manualOffers.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {row.manualOffers.map((mo, oi) => {
                                      const isDup = Boolean(mo.code && dupSet.has(mo.code.toLowerCase()));
                                      return (
                                        <span
                                          key={oi}
                                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                            isDup
                                              ? 'bg-rose-50 text-rose-600 border-rose-200 line-through'
                                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          }`}
                                          title={isDup ? (isVi ? 'Mã đã tồn tại trên web — sẽ tự bỏ qua' : 'Code already exists — auto-skipped') : ''}
                                        >
                                          {mo.discountValue}{mo.code ? ` · ${mo.code}` : ''}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                              <td className="py-1.5 px-3 text-slate-500 max-w-xs truncate">{row.affiliateUrl || '—'}</td>
                              <td className="py-1.5 px-3 text-slate-600">{row.targetKeyword || 'Auto'}</td>
                              <td className="py-1.5 px-3 text-center font-bold">
                                {row.manualOffers.length > 0 ? `${row.manualOffers.length} real` : row.couponCount}
                              </td>
                              <td className="py-1.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setBatchRows((prev) => prev.filter((_, i) => i !== idx))}
                                  className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                  title="Xóa dòng này"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Optional quick paste from Excel */}
              <details className="text-xs">
                <summary className="cursor-pointer font-bold text-slate-600 hover:text-slate-900">
                  Hoặc copy-paste nhanh trực tiếp từ Excel / Google Sheets (tùy chọn)
                </summary>
                <textarea
                  rows={4}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder={"Anker, https://www.anker.com, anker gan charger review, 4\nNilight, https://www.nilight.com, nilight led review, 4"}
                  className="mt-2 w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl p-3"
                />
              </details>

              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-3.5 shadow-2xs">
                <div className="text-xs text-slate-500">
                  {batchRows.length > 0 ? (
                    <>
                      {isVi ? 'Sẵn sàng đưa ' : 'Ready to queue '}
                      <strong className="text-slate-900">{batchRows.length} Brand</strong>
                      {batchCheck?.estimatedTotalCredits ? (
                        <>
                          {' · '}
                          <span className="font-mono text-indigo-600 font-bold">
                            ~{batchCheck.estimatedTotalCredits} Credits
                          </span>
                        </>
                      ) : null}
                      {autoCreateSocial && (
                        <>
                          {' + '}
                          <strong className="text-emerald-700">
                            {batchRows.length * socialPostCount} {isVi ? 'bài MXH' : 'Social posts'}
                          </strong>
                        </>
                      )}
                      .
                    </>
                  ) : (
                    <span>
                      {isVi
                        ? 'Chọn file Excel/CSV, tải Google Sheet hoặc dán danh sách ở trên để bắt đầu.'
                        : 'Choose an Excel/CSV file, load a Google Sheet, or paste rows above to start.'}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white shadow-sm shadow-indigo-500/25 ring-1 ring-white/10 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Upload size={14} />
                  <span>
                    {submitting
                      ? isVi ? 'Đang đưa vào hàng đợi...' : 'Queuing...'
                      : isVi ? 'Chạy hàng loạt' : 'Run Batch'}
                  </span>
                  {!submitting && batchRows.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-mono font-semibold text-indigo-50">
                      {batchRows.length} Brand
                    </span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Bottom of Tab 1: Server-Side Paginated Recent AI Articles */}
          <RecentAiJobsStrip
            refreshTrigger={jobs.length}
            onViewAll={() => setTab('jobs')}
            isVi={isVi}
          />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JOBS + TIMELINE */}
      {tab === 'jobs' && queueSubTab === 'social' && (
        <SocialHubEmbedded embeddedSection="queue" />
      )}
      {tab === 'jobs' && queueSubTab === 'web' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Credit đã dùng</div>
              <div className="text-xl font-black text-brand-primary mt-1">{(analytics?.totalCreditsUsed ?? 0).toLocaleString()} cr</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Tổng Jobs</div>
              <div className="text-xl font-black text-slate-900 mt-1">{analytics?.totalJobs ?? 0}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Hoàn tất</div>
              <div className="text-xl font-black text-emerald-700 mt-1">{analytics?.completedJobs ?? 0}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Lỗi / Tạm dừng</div>
              <div className="text-xl font-black text-rose-600 mt-1">{analytics?.failedJobs ?? 0}</div>
            </div>
          </div>

          {(() => {
            const getPostState = (j: JobRow) => {
              if (j.postStatus) return j.postStatus.toUpperCase();
              const pid = j.resultSummary?.postId || j.resultSummary?.createdPostId;
              const info = pid ? postStatusMap[Number(pid)] : undefined;
              return info?.status || '';
            };
            const draftCount = jobs.filter((j) => j.status === 'COMPLETED' && getPostState(j) === 'DRAFT').length;
            const publishedCount = jobs.filter((j) => j.status === 'COMPLETED' && getPostState(j) === 'PUBLISHED').length;
            const noSocialCount = jobs.filter((j) => j.status === 'COMPLETED' && (j.socialTotal ?? 0) === 0).length;
            const failedCount = jobs.filter((j) => j.status === 'FAILED' || j.status === 'PAUSED_OUT_OF_CREDITS').length;

            const filteredJobs = visibleJobs.filter((j) => {
              if (webPostFilter === 'DRAFT' && !(j.status === 'COMPLETED' && getPostState(j) === 'DRAFT')) return false;
              if (webPostFilter === 'PUBLISHED' && !(j.status === 'COMPLETED' && getPostState(j) === 'PUBLISHED')) return false;
              if (webPostFilter === 'NO_SOCIAL' && !(j.status === 'COMPLETED' && (j.socialTotal ?? 0) === 0)) return false;
              if (webPostFilter === 'ERROR' && !(j.status === 'FAILED' || j.status === 'PAUSED_OUT_OF_CREDITS' || j.status === 'RUNNING' || j.status === 'PENDING')) return false;
              if (!jobSearch.trim()) return true;
              const q = jobSearch.trim().toLowerCase();
              return (
                (j.storeName || '').toLowerCase().includes(q) ||
                (j.sourceUrl || '').toLowerCase().includes(q) ||
                (j.jobType || '').toLowerCase().includes(q) ||
                String(j.id).includes(q)
              );
            });
            const pagedJobs = filteredJobs.slice((jobPage - 1) * jobPageSize, jobPage * jobPageSize);
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-2xl p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={jobSearch}
                      onChange={(e) => {
                        setJobSearch(e.target.value);
                        setJobPage(1);
                      }}
                      placeholder={isVi ? 'Tìm theo Brand, URL hoặc #ID...' : 'Search by Brand, URL or #ID...'}
                      className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 w-52"
                    />
                    <div className="inline-flex items-center gap-1 flex-wrap">
                      {(
                        [
                          ['ALL', isVi ? `Tất cả (${jobs.length})` : `All (${jobs.length})`, 'bg-indigo-600 text-white border-indigo-600'],
                          ['DRAFT', isVi ? `Chờ duyệt (${draftCount})` : `Pending (${draftCount})`, 'bg-amber-600 text-white border-amber-600'],
                          ['PUBLISHED', isVi ? `Đã đăng (${publishedCount})` : `Published (${publishedCount})`, 'bg-emerald-600 text-white border-emerald-600'],
                          ...(failedCount > 0
                            ? ([['ERROR', isVi ? `Lỗi (${failedCount})` : `Failed (${failedCount})`, 'bg-rose-600 text-white border-rose-600']] as const)
                            : []),
                        ] as const
                      ).map(([k, lbl, activeCls]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setWebPostFilter(k);
                            setOnlyErrors(false);
                            setJobPage(1);
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                            webPostFilter === k
                              ? activeCls
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {failedCount > 0 && (
                      <button
                        type="button"
                        disabled={retryingAll}
                        onClick={retryAllFailedJobs}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw size={13} className={retryingAll ? 'animate-spin' : ''} />
                        {retryingAll ? 'Đang chạy lại...' : `Chạy lại ${failedCount} job lỗi`}
                      </button>
                    )}
                    <button type="button" onClick={loadAll} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 cursor-pointer">
                      <RefreshCw size={13} /> Làm mới
                    </button>
                  </div>
                </div>

                <AdminTableShell
                  columns={[
                    { label: 'Bài viết AI & Nguồn' },
                    { label: 'Trạng thái Web & MXH' },
                    { label: 'Credit' },
                    { label: 'Thao tác', className: 'text-right' },
                  ]}
                  isEmpty={pagedJobs.length === 0}
                  emptyMessage="Không có bài viết nào khớp bộ lọc."
                >
                  {pagedJobs.map((j) => {
                    const stBadge = formatJobStatus(j.status);
                    const friendlyErr = formatJobError(j.errorMessage, j.status);
                    const resolvedPostId = j.resultSummary?.postId || j.resultSummary?.createdPostId;
                    const postInfo = resolvedPostId ? postStatusMap[Number(resolvedPostId)] : undefined;
                    const postStatus = (j.postStatus || postInfo?.status || '').toUpperCase();
                    const resolvedSlug = j.postSlug || postInfo?.slug || j.resultSummary?.slug || (j.resultSummary as { createdPostSlug?: string } | undefined)?.createdPostSlug;
                    const initialLetter = ((j.storeName || 'A').trim()[0] || 'A').toUpperCase();
                    const sTotal = j.socialTotal ?? 0;

                    const displayBadge =
                      j.status === 'COMPLETED' && postStatus === 'PUBLISHED'
                        ? { label: isVi ? 'Đã đăng Web' : 'Published', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' }
                        : j.status === 'COMPLETED' && postStatus === 'DRAFT'
                          ? { label: isVi ? 'Chờ duyệt' : 'Pending Review', cls: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' }
                          : j.status === 'COMPLETED' && postStatus === 'ARCHIVED'
                            ? { label: isVi ? 'Đã lưu trữ' : 'Archived', cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' }
                            : {
                                label: stBadge.label,
                                cls: `${stBadge.cls} border-transparent`,
                                dot:
                                  j.status === 'COMPLETED'
                                    ? 'bg-emerald-500'
                                    : j.status === 'RUNNING'
                                      ? 'bg-blue-500 animate-pulse'
                                      : j.status === 'FAILED' || j.status === 'INSUFFICIENT_CREDITS'
                                        ? 'bg-rose-500'
                                        : 'bg-amber-500',
                              };

                    const socialPill =
                      j.status !== 'COMPLETED'
                        ? null
                        : sTotal > 0
                          ? { label: isVi ? `Có MXH (${sTotal})` : `Social (${sTotal})`, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100' }
                          : { label: isVi ? 'Chưa lên MXH' : 'No Social', cls: 'bg-slate-100 text-slate-500 border-slate-200' };
                    const articleTitle = j.resultSummary?.title || (resolvedSlug ? `/${resolvedSlug}` : '');
                    return (
                    <tr key={j.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 max-w-lg">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (resolvedPostId) {
                                setReviewInitialTab('web');
                                setReviewPostId(Number(resolvedPostId));
                              }
                            }}
                            className="w-10 h-10 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 font-black text-sm shrink-0 flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-indigo-400 transition"
                            title={resolvedPostId ? (isVi ? 'Mở khung Sửa & Duyệt bài' : 'Open Review & Edit drawer') : j.storeName || ''}
                          >
                            {initialLetter}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-mono font-black text-slate-400 shrink-0">#{j.id}</span>
                              <span className="font-bold text-[13px] text-slate-900 truncate">
                                {j.storeName || '—'}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-bold shrink-0">
                                {j.jobType === 'NEWS_REWRITE' ? (isVi ? 'Tin tức' : 'News') : 'Review Brand'}
                              </span>
                            </div>
                            {articleTitle && (
                              <div className="text-[11.5px] font-medium text-slate-600 truncate mt-0.5" title={articleTitle}>
                                {articleTitle}
                              </div>
                            )}
                            <div className="flex items-center gap-2 mt-1 text-[10.5px] text-slate-400">
                              {j.createdAt && (
                                <span className="font-mono shrink-0">
                                  {new Date(j.createdAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}
                                </span>
                              )}
                              {j.sourceUrl && (
                                <span className="truncate max-w-xs" title={j.sourceUrl}>
                                  · {j.sourceUrl}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${displayBadge.cls}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${displayBadge.dot}`} />
                            {displayBadge.label}
                          </span>
                          {socialPill && (
                            sTotal > 0 && resolvedPostId ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewInitialTab('social');
                                  setReviewPostId(Number(resolvedPostId));
                                }}
                                title="Bấm để xem & duyệt các bài Mạng Xã Hội đi kèm"
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${socialPill.cls}`}
                              >
                                <Share2 size={10} />
                                {socialPill.label}
                              </button>
                            ) : (
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${socialPill.cls}`}>
                                {socialPill.label}
                              </span>
                            )
                          )}
                        </div>
                        {friendlyErr && (
                          <div className="text-[10px] text-rose-500 max-w-xs truncate mt-1 font-medium" title={j.errorMessage || friendlyErr}>
                            {friendlyErr}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                          {j.creditsUsed} cr
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {j.status === 'COMPLETED' ? (
                            <>
                              {resolvedPostId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewInitialTab('web');
                                    setReviewPostId(Number(resolvedPostId));
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black shadow-2xs cursor-pointer ${
                                    postStatus === 'PUBLISHED'
                                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
                                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                                  }`}
                                >
                                  <Sparkles size={12} /> {postStatus === 'PUBLISHED' ? (isVi ? 'Xem & Sửa' : 'View & Edit') : (isVi ? 'Sửa & Duyệt' : 'Edit & Approve')}
                                </button>
                              )}
                              <Link
                                href={
                                  resolvedPostId
                                    ? `/admin/ai-automation?mode=social&postId=${resolvedPostId}`
                                    : `/admin/ai-automation?mode=social&title=${encodeURIComponent(j.resultSummary?.title || j.storeName || '')}&url=${encodeURIComponent(resolvedSlug ? `/posts/${resolvedSlug}` : (j.sourceUrl || ''))}`
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                              >
                                <Share2 size={12} /> {isVi ? 'Đăng MXH' : 'Post Social'}
                              </Link>
                              <Link
                                href={resolvedPostId ? `/admin/posts/${resolvedPostId}/edit` : '/admin/posts'}
                                title="Mở trình soạn thảo bài viết"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 transition"
                              >
                                <ExternalLink size={14} />
                              </Link>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => retryJob(j.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                              >
                                <RotateCcw size={12} /> Chạy lại
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteJob(j.id)}
                                title="Xóa job này"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 cursor-pointer transition"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </AdminTableShell>

                {filteredJobs.length > 0 && (
                  <Pagination
                    currentPage={jobPage}
                    totalItems={filteredJobs.length}
                    pageSize={jobPageSize}
                    onPageChange={setJobPage}
                    onPageSizeChange={(nextSize) => {
                      setJobPageSize(nextSize);
                      setJobPage(1);
                    }}
                    pageSizeOptions={[10, 15, 30, 50]}
                    itemName="jobs"
                  />
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* TAB 3: CREDIT WALLET & BILLING */}
      {tab === 'billing' && (
        <div className="space-y-5">
          <details className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl p-4 text-xs text-indigo-950">
            <summary className="font-black cursor-pointer flex items-center gap-1.5">
              <HelpCircle size={15} className="text-indigo-600" />
              Core Hub &amp; AI Provider Connection Guide (for admins)
            </summary>
            <div className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed">
              <div>
                1. Open <strong>Core Hub Admin</strong>{' '}
                {CORE_HUB_PUBLIC_URL && (
                  <a href={`${CORE_HUB_PUBLIC_URL}/admin/tenants`} target="_blank" rel="noreferrer" className="underline font-bold text-indigo-700">
                    ({t('Open Core Hub Admin')})
                  </a>
                )}{' '}
                → create a Tenant for this site → copy its <code>SITE_API_KEY</code>.
              </div>
              <div>2. Set <code>SITE_API_KEY</code> and <code>CORE_HUB_URL</code> in this site&apos;s environment config so Credit Quota syncs automatically.</div>
              <div>3. Configure your AI Provider (OpenAI / OpenRouter / Gemini / EraAPI) under Core Hub <strong>AI Models &amp; Providers</strong> for <code>post_writer</code>, <code>news_rewrite</code>, and <code>social_4_tones</code>.</div>
              <div>4. Web search &amp; crawling via <code>SearXNG + shared-research</code> costs <strong>0 Credits</strong>; only final LLM generation deducts Credits.</div>
            </div>
          </details>

          {quota && quota.configured === false ? (
            <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
              <Wallet size={16} /> <span>SITE_API_KEY from Core Hub is not configured yet.</span>
            </div>
          ) : (
            /* Hero Credit Wallet Card */
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-md">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    <Wallet size={13} /> Available AI Credit Balance
                  </div>
                  <div className="text-4xl font-black tracking-tight">
                    {(quota?.totalRemainingCredits ?? 0).toLocaleString()}{' '}
                    <span className="text-base font-bold text-indigo-300">Credits</span>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 text-xs">
                  <span className="px-3 py-1 rounded-full bg-indigo-500/25 border border-indigo-400/40 text-indigo-100 font-black">
                    {quota?.planName || 'Active Plan'}
                  </span>
                  <span className="text-[11px] text-slate-300 inline-flex items-center gap-1">
                    <Clock size={12} /> {isVi ? 'Hết hạn' : 'Expires'}: {quota?.planExpiresAt ? new Date(quota.planExpiresAt).toLocaleDateString(isVi ? 'vi-VN' : 'en-US') : '—'}
                  </span>
                  <button
                    type="button"
                    onClick={loadAll}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-300 hover:text-white cursor-pointer"
                  >
                    <RefreshCw size={11} /> Refresh Balance
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
                <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 p-3.5">
                  <div className="text-[10px] font-bold uppercase text-indigo-200">Monthly Quota Left</div>
                  <div className="text-lg font-black mt-0.5">{(quota?.monthlyCreditsRemaining ?? 0).toLocaleString()}</div>
                </div>
                <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 p-3.5">
                  <div className="text-[10px] font-bold uppercase text-emerald-300">90-Day Bonus Top-up</div>
                  <div className="text-lg font-black text-emerald-300 mt-0.5">{(quota?.bonusCreditsRemaining ?? 0).toLocaleString()}</div>
                </div>
                <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 p-3.5">
                  <div className="text-[10px] font-bold uppercase text-slate-300">Monthly Usage</div>
                  <div className="text-lg font-black mt-0.5">{pct}%</div>
                </div>
              </div>

              <div className="mt-4 space-y-1">
                <div className="h-2 bg-white/15 rounded-full overflow-hidden">
                  <div className={`h-full transition-all duration-500 ${barColor}`} style={{ width: `${Math.min(100, pct)}%` }} />
                </div>
              </div>
            </div>
          )}

          {/* Billing Sub-Tabs: 1. Plans & Top-up | 2. AI Usage Details | 3. Order History */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2.5">
            {(
              [
                ['plans', isVi ? 'Gói & Nạp Credit' : 'Plans & Top-up'],
                ['usage', isVi ? 'Chi tiết tiêu thụ AI' : 'AI Usage Details'],
                [
                  'orders',
                  `${isVi ? 'Lịch sử đơn hàng' : 'Order History'} (${orderTotalItems})`,
                ],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setBillingSubTab(k)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  billingSubTab === k
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Full-Size Click-to-Zoom VietQR Lightbox */}
          {qrZoomOpen && activeOrder?.paymentQrUrl && (
            <div
              className="fixed inset-0 z-[9999] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setQrZoomOpen(false)}
            >
              <div
                className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 flex flex-col items-center gap-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-full flex items-center justify-between">
                  <div className="text-sm font-black text-slate-900">VietQR — {activeOrder.planCode}</div>
                  <button
                    type="button"
                    onClick={() => setQrZoomOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
                <img
                  src={activeOrder.paymentQrUrl}
                  alt="VietQR Full Size"
                  className="w-80 h-80 sm:w-96 sm:h-96 object-contain rounded-2xl bg-white p-2 border border-slate-200"
                />
                <div className="w-full grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Memo</div>
                    <div className="font-mono font-black text-slate-900">{activeOrder.orderCode}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Amount</div>
                    <div className="font-black text-emerald-700">{activeOrder.amountVnd.toLocaleString('vi-VN')} đ</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Interactive VietQR / Bank Transfer Checkout Card */}
          {activeOrder && (
            <div className="bg-white border-2 border-indigo-500/80 rounded-3xl p-6 shadow-lg space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <QrCode size={18} />
                  </div>
                  <div>
                    <div className="text-sm font-black text-slate-900">
                      Bank Transfer Checkout (VietQR) — {activeOrder.planCode}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Scan with any Vietnamese banking app · Credits top up automatically within seconds
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1.5 ${
                    activeOrder.status === 'PAID'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}>
                    {activeOrder.status === 'PAID' ? <CheckCircle2 size={13} /> : <Clock size={13} className="animate-pulse" />}
                    {activeOrder.status === 'PAID' ? t('Payment Confirmed') : t('Waiting for Transfer...')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveOrder(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {/* QR Column */}
                <div className="md:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  {activeOrder.paymentQrUrl ? (
                    <button
                      type="button"
                      onClick={() => setQrZoomOpen(true)}
                      className="group relative cursor-zoom-in rounded-2xl focus:outline-none"
                      title="Click to enlarge QR code"
                    >
                      <img
                        src={activeOrder.paymentQrUrl}
                        alt="VietQR Payment Code"
                        className="w-56 h-56 rounded-2xl bg-white p-2 border border-slate-200 shadow-xs object-contain transition-transform group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                        Click to Zoom
                      </span>
                    </button>
                  ) : (
                    <div className="w-56 h-56 rounded-2xl bg-white border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
                      <QrCode size={36} />
                      <span>QR Code</span>
                    </div>
                  )}
                  <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                    <ShieldCheck size={14} className="text-emerald-600" />
                    Napas 247 · VietQR Instant Top-up
                  </div>
                </div>

                {/* Bank Transfer Info Column */}
                <div className="md:col-span-7 space-y-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-indigo-700">Transfer Memo (Required Exact Match)</div>
                      <div className="text-base font-mono font-black text-indigo-950 mt-0.5">{activeOrder.orderCode}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(activeOrder.orderCode)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-[11px] hover:bg-indigo-700 cursor-pointer"
                    >
                      <Copy size={12} /> Copy
                    </button>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">Exact Transfer Amount</div>
                      <div className="text-lg font-black text-emerald-700 mt-0.5">
                        {activeOrder.amountVnd.toLocaleString('vi-VN')} VND
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(String(activeOrder.amountVnd))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-bold text-[11px] hover:bg-slate-100 cursor-pointer"
                    >
                      <Copy size={12} /> Copy
                    </button>
                  </div>

                  {activeOrder.paymentPayAddress && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-slate-500">Account / Payment Address</div>
                        <div className="font-mono font-bold text-slate-900 mt-0.5 truncate">{activeOrder.paymentPayAddress}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(activeOrder.paymentPayAddress || '')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-bold text-[11px] hover:bg-slate-100 cursor-pointer shrink-0"
                      >
                        <Copy size={12} /> Copy
                      </button>
                    </div>
                  )}

                  <div className="text-[11px] text-slate-500 leading-relaxed pt-1">
                    Keep this window open — status refreshes automatically every 5 seconds once transfer completes.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SUB-TAB 1: Plan & Top-up Pricing Cards */}
          {billingSubTab === 'plans' && (() => {
            const currentPlan = plans.find(
              (pl) => pl.code === quota?.planCode && !pl.planType.toUpperCase().includes('TOPUP')
            );
            const hasActiveSub = Boolean(
              currentPlan &&
                quota?.planExpiresAt &&
                new Date(quota.planExpiresAt).getTime() > Date.now() &&
                (quota.monthlyCreditsRemaining ?? 0) > 0
            );

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {plans.map((p) => {
                  const isPro = p.code.toUpperCase() === 'PRO';
                  const isTopup = p.planType.toUpperCase().includes('TOPUP');
                  const isCurrent = !isTopup && quota?.planCode === p.code;
                  const isUpgrade = Boolean(
                    !isTopup && hasActiveSub && currentPlan && p.creditsAmount > currentPlan.creditsAmount
                  );
                  const isDowngradeBlocked = Boolean(
                    !isTopup && hasActiveSub && currentPlan && p.creditsAmount < currentPlan.creditsAmount
                  );

                  const primaryCtaLabel = isTopup
                    ? t('Top-up via VietQR')
                    : isCurrent
                    ? t('Renew (+30 days)')
                    : isUpgrade
                    ? t('Upgrade (Keep Credits)')
                    : t('Pay via VietQR');

                  return (
                    <div
                      key={p.id}
                      className={`relative rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all ${
                        isCurrent
                          ? 'bg-emerald-50/40 border-2 border-emerald-500 shadow-sm'
                          : isPro
                          ? 'bg-indigo-50/40 border-2 border-indigo-500 shadow-sm'
                          : 'bg-white border border-slate-200 hover:border-slate-300'
                      } ${isDowngradeBlocked ? 'opacity-65' : ''}`}
                    >
                      {isCurrent ? (
                        <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white uppercase shadow-xs">
                          {t('Current Plan')}
                        </span>
                      ) : isPro ? (
                        <span className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-600 text-white uppercase shadow-xs">
                          {t('Most Popular')}
                        </span>
                      ) : null}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            isTopup ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'
                          }`}>
                            {isTopup ? t('Top-up Pack') : t('Monthly Plan')}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400">{p.durationDays}d</span>
                        </div>
                        <div className="text-lg font-black text-slate-900">{p.name}</div>
                        <div className="inline-flex items-center gap-1 text-xs font-black text-brand-primary bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                          <Coins size={13} /> +{p.creditsAmount.toLocaleString()} Credits
                        </div>
                        <div className="pt-2">
                          <div className="text-2xl font-black text-slate-900">
                            {p.priceVnd.toLocaleString('vi-VN')} <span className="text-xs font-bold text-slate-500">VND</span>
                          </div>
                          <div className="text-[11px] text-slate-400">≈ ${Number(p.priceUsdt).toFixed(2)} USDT</div>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {isDowngradeBlocked ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center text-[11px] font-bold text-slate-500">
                            {t('Available after current plan expires')}
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={creatingPlan !== null}
                              onClick={() => createOrder(p.code, 'VIETQR')}
                              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                            >
                              <QrCode size={14} /> {creatingPlan === `${p.code}:VIETQR` ? t('Generating QR...') : primaryCtaLabel}
                            </button>
                            <button
                              type="button"
                              disabled={creatingPlan !== null}
                              onClick={() => createOrder(p.code, 'USDT_NOWPAYMENTS')}
                              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                            >
                              <CreditCard size={13} /> {creatingPlan === `${p.code}:USDT_NOWPAYMENTS` ? t('Creating...') : t('Pay via USDT')}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* SUB-TAB 3: Order History Table (Server-side BE pagination via Core Hub) */}
          {billingSubTab === 'orders' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-black text-slate-700 uppercase tracking-wider">
                  {t('Order History')} ({orderTotalItems})
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelledOrders((prev) => !prev);
                    setOrderPage(1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                >
                  {showCancelledOrders ? t('Hide cancelled') : t('Show cancelled')}
                </button>
              </div>
              <AdminTableShell
                columns={[
                  { label: 'Order Code' },
                  { label: 'Plan' },
                  { label: 'Amount' },
                  { label: 'Method' },
                  { label: 'Status' },
                  { label: 'Actions', className: 'text-right' },
                ]}
                isEmpty={orders.length === 0}
                emptyMessage={t('No active or paid orders yet.')}
                footer={
                  <Pagination
                    currentPage={orderPage}
                    totalItems={orderTotalItems}
                    pageSize={orderPageSize}
                    totalPages={orderTotalPages}
                    onPageChange={setOrderPage}
                    onPageSizeChange={(newSize) => {
                      setOrderPageSize(newSize);
                      setOrderPage(1);
                    }}
                    itemName="orders"
                  />
                }
              >
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-bold text-slate-900">{o.orderCode}</td>
                    <td className="py-2.5 px-4 font-bold">{o.planCode}</td>
                    <td className="py-2.5 px-4 font-bold text-emerald-700">{o.amountVnd.toLocaleString('vi-VN')} đ</td>
                    <td className="py-2.5 px-4 text-slate-600">{o.paymentMethod}</td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        o.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700'
                          : o.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {o.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setActiveOrder(o)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                          >
                            <QrCode size={12} /> {t('Show QR')}
                          </button>
                          <button
                            type="button"
                            disabled={cancellingOrderCode === o.orderCode}
                            onClick={() => cancelOrder(o.orderCode)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                          >
                            <X size={12} /> {cancellingOrderCode === o.orderCode ? t('Cancelling...') : t('Cancel Order')}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </AdminTableShell>
            </div>
          )}

          {/* SUB-TAB 2: Detailed AI Credit Consumption Breakdown & Logs from Core Hub */}
          {billingSubTab === 'usage' && <ClientCreditUsagePanel onOpenJob={() => setTab('jobs')} />}
        </div>
      )}

      {/* TAB 4: PROMPT & AUTOMATION POLICY SETTINGS */}
      {tab === 'settings' && (
        <form onSubmit={saveSettings} className="w-full grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Publishing Policy & Quick Voice Presets */}
          <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2.5">
            <div className="text-xs font-black text-emerald-950">Default AI Publishing &amp; Social Policy</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-emerald-900 uppercase mb-1">When AI Finishes Writing</label>
                <AdminSearchableSelect
                  value={settingsForm.socialVoiceOverrides?.default_publish_mode || 'DRAFT'}
                  onChange={(val) =>
                    setSettingsForm({
                      ...settingsForm,
                      socialVoiceOverrides: {
                        ...(settingsForm.socialVoiceOverrides || {}),
                        default_publish_mode: val,
                      },
                    })
                  }
                  searchable={false}
                  options={[
                    { value: 'DRAFT', label: 'Save as DRAFT (Require Approval)' },
                    { value: 'AUTO_PUBLISH', label: 'Auto-Publish to Website' },
                    { value: 'AUTO_PUBLISH_AND_SOCIAL', label: 'Full Auto: Publish Web + Auto-Post Social' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-emerald-900 uppercase mb-1">Auto-Social Schedule Mode</label>
                <AdminSearchableSelect
                  value={settingsForm.socialVoiceOverrides?.default_social_publish_mode || 'QUEUE'}
                  onChange={(val) =>
                    setSettingsForm({
                      ...settingsForm,
                      socialVoiceOverrides: {
                        ...(settingsForm.socialVoiceOverrides || {}),
                        default_social_publish_mode: val,
                      },
                    })
                  }
                  searchable={false}
                  options={[
                    { value: 'QUEUE', label: 'Auto-Queue Peak Slot' },
                    { value: 'NOW', label: 'Publish Immediately' },
                  ]}
                />
              </div>
            </div>

            {/* Dynamic Postiz Channels Selector (Zero Hardcoded Platforms — Strictly Opt-in) */}
            <div className="pt-2.5 border-t border-emerald-200/70 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase text-emerald-950">
                  {isVi
                    ? `Kênh MXH tự động đăng (${socialChannels.length} kênh đã kết nối)`
                    : `Auto-Post Social Channels (${socialChannels.length} connected)`}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/admin/social/guide"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 text-[11px] font-black"
                  >
                    <HelpCircle size={12} className="text-amber-600" />
                    {isVi ? 'Tài liệu hướng dẫn kết nối' : 'Setup Guide Docs'}
                    <ExternalLink size={11} />
                  </Link>
                  <Link
                    href="/admin/social"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-[11px] font-bold"
                  >
                    {isVi ? 'Quản lý kênh MXH →' : 'Manage Social Channels →'}
                  </Link>
                </div>
              </div>

              {socialChannels.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-white/80 border border-dashed border-emerald-300 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isVi
                      ? 'Chưa có kênh MXH nào được kết nối. Vào Tab 3 (Kênh MXH & Auto-Comment) để kết nối Facebook, Instagram, Threads, TikTok, X hoặc Pinterest.'
                      : 'No social channels connected yet. Open Tab 3 (Social Channels) to connect Facebook, Instagram, Threads, TikTok, X, or Pinterest.'}
                  </span>
                  <Link
                    href="/admin/social"
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-[11px] hover:bg-indigo-700 shrink-0"
                  >
                    {isVi ? 'Kết nối kênh MXH ngay' : 'Connect Social Channels'}
                  </Link>
                </div>
              ) : (() => {
                const overrides = settingsForm.socialVoiceOverrides || {};
                const hasExplicitIds = overrides.default_social_channel_ids !== undefined;
                const selectedChannelIds = hasExplicitIds
                  ? overrides.default_social_channel_ids
                      .split(',')
                      .map((x) => Number(x.trim()))
                      .filter((n) => !Number.isNaN(n) && n > 0)
                  : socialChannels.filter((c) => c.status?.toUpperCase() === 'ACTIVE').map((c) => c.id);

                const toggleChannelId = (channelId: number) => {
                  const next = selectedChannelIds.includes(channelId)
                    ? selectedChannelIds.filter((id) => id !== channelId)
                    : [...selectedChannelIds, channelId];
                  setSettingsForm({
                    ...settingsForm,
                    socialVoiceOverrides: {
                      ...overrides,
                      default_social_channel_ids: next.join(','),
                    },
                  });
                };

                const selectedPlatforms = Array.from(
                  new Set(
                    socialChannels
                      .filter((c) => selectedChannelIds.includes(c.id) && c.platform)
                      .map((c) => c.platform.trim().toLowerCase())
                  )
                );

                return (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {socialChannels.map((ch) => {
                        const isChecked = selectedChannelIds.includes(ch.id);
                        const isActive = ch.status?.toUpperCase() === 'ACTIVE';
                        return (
                          <label
                            key={ch.id}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                              isChecked
                                ? 'bg-white border-emerald-400 shadow-2xs'
                                : 'bg-white/60 border-slate-200 opacity-75'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleChannelId(ch.id)}
                                className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">{ch.name}</div>
                                <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-600 truncate">
                                  <SocialBrandLogo platform={ch.platform} size={10} colored />
                                  {ch.platform}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {isActive ? (isVi ? 'Đã nối' : 'Active') : ch.status}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {selectedPlatforms.length > 0 && (
                      <details className="rounded-xl bg-white/80 border border-emerald-200/80 p-3 text-xs">
                        <summary className="font-bold text-emerald-950 cursor-pointer select-none">
                          {isVi
                            ? `Tùy chỉnh văn phong AI riêng cho ${selectedPlatforms.length} nền tảng đã chọn (tùy chọn)`
                            : `Custom AI Voice Prompt per Selected Platform (${selectedPlatforms.length}) — Optional`}
                        </summary>
                        <div className="mt-2.5 space-y-2">
                          {selectedPlatforms.map((plat) => {
                            const key = `voice_${plat}`;
                            return (
                              <div key={plat}>
                                <label className="block text-[10px] font-black uppercase text-slate-600 mb-1">
                                  {plat}
                                </label>
                                <input
                                  value={overrides[key] || ''}
                                  onChange={(e) =>
                                    setSettingsForm({
                                      ...settingsForm,
                                      socialVoiceOverrides: {
                                        ...overrides,
                                        [key]: e.target.value,
                                      },
                                    })
                                  }
                                  placeholder={
                                    isVi
                                      ? `Để trống để dùng văn phong chuẩn bản địa của ${plat}...`
                                      : `Leave empty for native ${plat} default voice...`
                                  }
                                  className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                                />
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    )}

                    <div className="text-[11px] text-slate-600 dark:text-emerald-200/90 font-medium">
                      {isVi
                        ? 'Cơ chế Opt-in: AI CHỈ tốn token sinh caption cho đúng các kênh bạn tích chọn ở trên. Bỏ tích hết = 0 token cho Social.'
                        : 'Strictly opt-in: AI ONLY generates captions for the exact channels checked above. Uncheck all = 0 Social tokens.'}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* ChatGPT / Claude-Style Custom Instructions Quick Presets */}
          <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-3.5">
            <div>
              <div className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                <Sparkles size={14} className="text-indigo-600" />
                {isVi ? 'Tùy chọn nhanh Giọng văn & Xưng hô (Kiểu ChatGPT / Claude)' : 'Quick AI Voice & Persona Presets (ChatGPT / Claude Style)'}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-indigo-200/90 mt-0.5">
                {isVi
                  ? 'Bấm chọn nhanh phong cách, cách xưng hô và lưu ý bên dưới — hệ thống tự động điền chuẩn vào cấu hình AI.'
                  : 'Click any preset below to instantly configure AI writing style, POV, and editorial guardrails.'}
              </p>
            </div>

            {/* Style Presets */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase text-slate-600">{isVi ? '1. Phong cách viết' : '1. Writing Style'}</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  {
                    label: isVi ? 'Chuyên gia khách quan' : 'Objective Editorial',
                    persona: 'Senior Editorial & Affiliate Product Reviewer',
                    tone: 'objective, practical, trustworthy, data-driven',
                  },
                  {
                    label: isVi ? 'Review chân thực, gần gũi' : 'Honest Everyday Buyer',
                    persona: 'Hands-on Everyday Buyer & Consumer Reviewer',
                    tone: 'conversational, honest, relatable, transparent pros and cons',
                  },
                  {
                    label: isVi ? 'Chuyên sâu kỹ thuật' : 'Technical Lab Analyst',
                    persona: 'Technical Lab Analyst & Gear Tester',
                    tone: 'analytical, detailed specs, benchmark-focused, authoritative',
                  },
                  {
                    label: isVi ? 'Săn Deal & Chốt đơn' : 'Smart Deal Hunter',
                    persona: 'Smart Shopping & Verified Deal Editor',
                    tone: 'persuasive, value-focused, clear savings highlights, action-oriented',
                  },
                ].map((preset) => {
                  const active = settingsForm.tone === preset.tone;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSettingsForm({ ...settingsForm, persona: preset.persona, tone: preset.tone })}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* POV / Addressing Presets */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase text-slate-600">{isVi ? '2. Cách xưng hô (POV)' : '2. Point of View (Addressing)'}</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: isVi ? 'Chúng tôi (We / Editorial Team)' : 'We (Editorial Team)', rule: 'Voice POV: Write as "we" / editorial testing team addressing the reader as "you".' },
                  { label: isVi ? 'Tôi trải nghiệm (I / First-person)' : 'I (First-person)', rule: 'Voice POV: Write in first-person ("I tested", "in my experience") speaking directly to "you".' },
                  { label: isVi ? 'Trung lập khách quan (Ngôi thứ 3)' : 'Neutral Third-person', rule: 'Voice POV: Keep a neutral third-person journalistic tone without using "I" or "we".' },
                  { label: isVi ? 'Trò chuyện trực tiếp với Bạn' : 'Direct You-focused', rule: 'Voice POV: Address the reader directly as "you", focusing on how the product solves their daily problems.' },
                ].map((pov) => {
                  const active = (settingsForm.extraSystemInstructions || '').includes(pov.rule);
                  return (
                    <button
                      key={pov.label}
                      type="button"
                      onClick={() => {
                        const currentLines = (settingsForm.extraSystemInstructions || '')
                          .split('\n')
                          .filter((line) => !line.trim().startsWith('Voice POV:'));
                        const next = [...currentLines.filter((l) => l.trim()), pov.rule].join('\n');
                        setSettingsForm({ ...settingsForm, extraSystemInstructions: next });
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                      }`}
                    >
                      {pov.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Guardrail / Cliché Ban Chips */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase text-slate-600">{isVi ? '3. Lưu ý & Từ cấm gợi ý (Bấm để bật/tắt)' : '3. Guardrails & Banned Clichés (Toggle)'}</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: isVi ? 'Cấm từ sáo rỗng AI ("delve", "game-changer")' : 'Ban AI clichés ("delve", "game-changer")', rule: 'Avoid AI clichés like "delve", "game-changer", "testament", "unleash", "elevate your".' },
                  { label: isVi ? 'Luôn nêu rõ Nhược điểm thật' : 'Always include real Cons', rule: 'Always include at least 2 honest, specific drawbacks or who should skip this product.' },
                  { label: isVi ? 'Ưu tiên bảng thông số & so sánh' : 'Prioritize comparison tables', rule: 'Include concrete specs, pricing numbers, and concise Markdown comparison tables.' },
                  { label: isVi ? 'Đoạn văn ngắn 2-3 câu dễ đọc' : 'Short 2-3 sentence paragraphs', rule: 'Keep paragraphs concise (2-3 sentences max) for mobile readability.' },
                ].map((chip) => {
                  const active = (settingsForm.extraSystemInstructions || '').includes(chip.rule);
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        const lines = (settingsForm.extraSystemInstructions || '').split('\n').filter((l) => l.trim());
                        const next = active
                          ? lines.filter((l) => l.trim() !== chip.rule).join('\n')
                          : [...lines, chip.rule].join('\n');
                        setSettingsForm({ ...settingsForm, extraSystemInstructions: next });
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}{chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          </div>

          {/* RIGHT COLUMN: Detailed Persona, Word Limits, System Instructions & Save */}
          <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <div className="text-sm font-black text-slate-900">
                {isVi ? 'Thông số Quy tắc & Đầu ra Bài viết' : 'Detailed AI Persona & Output Rules'}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isVi
                  ? 'Mọi tham số bên dưới được áp dụng trực tiếp vào luồng AI viết bài Web, Import Excel & tạo bài Social.'
                  : 'All settings below are injected directly into AI Web writing, Excel batch import, and Social generation.'}
              </p>
            </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Vai trò biên tập viên (Persona)</label>
              <input value={settingsForm.persona} onChange={(e) => setSettingsForm({ ...settingsForm, persona: e.target.value })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Giọng văn (Tone)</label>
              <input value={settingsForm.tone} onChange={(e) => setSettingsForm({ ...settingsForm, tone: e.target.value })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Min từ</label>
              <input type="number" value={settingsForm.minWords} onChange={(e) => setSettingsForm({ ...settingsForm, minWords: Number(e.target.value) })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Max từ</label>
              <input type="number" value={settingsForm.maxWords} onChange={(e) => setSettingsForm({ ...settingsForm, maxWords: Number(e.target.value) })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Ảnh / bài</label>
              <input type="number" min={0} max={5} value={settingsForm.imagesPerPost} onChange={(e) => setSettingsForm({ ...settingsForm, imagesPerPost: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Internal links</label>
              <input type="number" value={settingsForm.internalLinksPerPost} onChange={(e) => setSettingsForm({ ...settingsForm, internalLinksPerPost: Number(e.target.value) })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Lưu ý riêng cho AI của web này</label>
            <textarea rows={6} value={settingsForm.extraSystemInstructions || ''} onChange={(e) => setSettingsForm({ ...settingsForm, extraSystemInstructions: e.target.value })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3" />
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settingsForm.allowAiImageGen}
            onClick={() => setSettingsForm({ ...settingsForm, allowAiImageGen: !settingsForm.allowAiImageGen })}
            className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
              settingsForm.allowAiImageGen
                ? 'bg-emerald-50/70 border-emerald-300'
                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div>
              <div className="text-xs font-bold text-slate-800">
                Cho phép AI tự vẽ ảnh 4:5 khi kho ảnh miễn phí không có ảnh phù hợp
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {settingsForm.allowAiImageGen
                  ? 'Đang BẬT — AI tự bổ sung ảnh vẽ nếu không tìm được ảnh thật phù hợp.'
                  : 'Đang TẮT — Chỉ dùng ảnh thật từ đối tác / bài viết (tiết kiệm tối đa credit).'}
              </div>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                settingsForm.allowAiImageGen ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                  settingsForm.allowAiImageGen ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          {(() => {
            const fallbackOn = settingsForm.pipelineConfig?.autoImageFallback !== false;
            return (
              <button
                type="button"
                role="switch"
                aria-checked={fallbackOn}
                onClick={() =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    pipelineConfig: {
                      ...(prev.pipelineConfig || {}),
                      autoImageFallback: !fallbackOn,
                    },
                  }))
                }
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  fallbackOn
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    {isVi
                      ? 'Tự động dự phòng ảnh 4 tầng (AI lỗi / tắt AI → Link Affiliate → Bài nguồn → MinIO)'
                      : '4-Tier Image Fallback (AI error / off → Affiliate → Source → MinIO)'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {fallbackOn
                      ? isVi
                        ? 'Đang BẬT — Khi hết credit hoặc tắt AI vẽ ảnh, tự lấy ảnh từ Link Affiliate → Bài nguồn → Kho MinIO (cùng Brand / Store / tag fallback).'
                        : 'ON — Falls back to Affiliate Link → Source Review → MinIO Library (same Brand / Store / fallback tag) if AI image fails or is off.'
                      : isVi
                        ? 'Đang TẮT — Chạy theo luồng cũ (chỉ lấy ảnh crawl từ Link Affiliate / Bài nguồn, không lấy từ kho MinIO).'
                        : 'OFF — Uses legacy crawl flow only (Affiliate / Source images, no MinIO library fallback).'}
                  </div>
                </div>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    fallbackOn ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      fallbackOn ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            );
          })()}
          {/* Peak Auto-Queue Publishing Time Slots (shared by Excel Batch, Single Brand Auto-Post & Social Composer) */}
          <div className="p-4 rounded-xl border border-indigo-200/80 bg-indigo-50/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Clock size={14} className="text-indigo-600" />
                  {isVi
                    ? 'Khung giờ vàng tự động hẹn lịch (Auto-Queue cho Excel & AI)'
                    : 'Peak Auto-Queue Time Slots (Excel & AI Auto-Schedule)'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {isVi
                    ? 'Khi chạy Excel hàng loạt hoặc tự tạo bài MXH, hệ thống tự xếp vào các khung giờ này — nếu khung giờ hôm nay đã có bài sẽ tự động đẩy sang ngày hôm sau.'
                    : 'Excel batches and AI auto-posts automatically fill these slots and roll over to the next day when a slot is taken.'}
                </div>
              </div>
              <div className="inline-flex flex-wrap items-center gap-1">
                {[
                  { label: isVi ? 'Nhẹ nhàng (2/ngày)' : 'Light (2/day)', slots: ['09:00', '20:00'] },
                  { label: isVi ? 'Tiêu chuẩn (3/ngày)' : 'Standard (3/day)', slots: ['09:00', '13:00', '20:00'] },
                  { label: isVi ? 'Tăng tốc (5/ngày)' : 'Fast (5/day)', slots: ['08:00', '11:30', '15:00', '18:30', '21:00'] },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setQueueTimeSlots(preset.slots)}
                    className="px-2 py-1 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-100 text-[10px] font-bold text-indigo-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {queueTimeSlots.map((slot) => (
                <span
                  key={slot}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-mono text-xs font-black shadow-2xs"
                >
                  <Clock size={11} />
                  {slot}
                  {queueTimeSlots.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQueueTimeSlots((prev) => prev.filter((s) => s !== slot))}
                      className="ml-0.5 hover:text-rose-200 cursor-pointer"
                      title={isVi ? 'Xóa khung giờ' : 'Remove slot'}
                    >
                      <X size={11} />
                    </button>
                  )}
                </span>
              ))}
              <div className="inline-flex items-center gap-1.5">
                <input
                  type="time"
                  value={newQueueSlot}
                  onChange={(e) => setNewQueueSlot(e.target.value)}
                  className="h-8 text-xs font-mono bg-white border border-slate-200 rounded-lg px-2"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newQueueSlot.trim();
                    if (/^\d{2}:\d{2}$/.test(clean)) {
                      setQueueTimeSlots((prev) => Array.from(new Set([...prev, clean])).sort());
                    }
                  }}
                  className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  + {isVi ? 'Thêm giờ' : 'Add Slot'}
                </button>
              </div>
              <button
                type="button"
                disabled={savingQueueSlots}
                onClick={async () => {
                  setSavingQueueSlots(true);
                  try {
                    const sorted = Array.from(new Set(queueTimeSlots)).sort();
                    await apiClient.put(API_ENDPOINTS.ADMIN.SOCIAL_CONNECTION, {
                      queueTimeSlots: sorted.length > 0 ? sorted : ['09:00', '13:00', '20:00'],
                    });
                    setQueueTimeSlots(sorted);
                    notify(isVi ? `Đã lưu ${sorted.length} khung giờ vàng (${sorted.join(', ')})!` : 'Saved Peak Queue Slots!');
                  } catch {
                    notify(isVi ? 'Lưu khung giờ vàng thất bại.' : 'Failed to save queue slots.', 'err');
                  } finally {
                    setSavingQueueSlots(false);
                  }
                }}
                className="ml-auto h-8 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Save size={12} />
                {savingQueueSlots ? (isVi ? 'Đang lưu...' : 'Saving...') : (isVi ? 'Lưu Khung giờ' : 'Save Slots')}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-brand-primary text-white hover:opacity-95 cursor-pointer shadow-xs">
              <Save size={14} /> Lưu Cài Đặt
            </button>
          </div>
          </div>
        </form>
      )}

      {tab === 'channels' && (
        <SocialHubEmbedded embeddedSection="settings" />
      )}

      {tab === 'knowledge' && (
        <AiKnowledgeBasePanel onNotify={(text, type) => setToast({ type: type || 'ok', text })} />
      )}

      <AiJobReviewDrawer
        postId={reviewPostId}
        initialTab={reviewInitialTab}
        onClose={() => setReviewPostId(null)}
        onUpdated={() => loadAll()}
        onNotify={(text, type) => setToast({ type: type || 'ok', text })}
      />
    </div>
  );
}

export default function AdminAiAutomationHubPage() {
  return <AiStudioHubCore initialTab="create" />;
}
