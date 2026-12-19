'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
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
import Pagination from '@/components/admin/Pagination';

type MainTab = 'overview' | 'create' | 'jobs' | 'billing' | 'settings';
type CreateMode = 'brand' | 'news' | 'batch';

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
  resultSummary?: {
    postId?: number;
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

export default function AdminAiAutomationHubPage() {
  const { t, locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [tab, setTab] = useState<MainTab>('create');
  const [billingSubTab, setBillingSubTab] = useState<'plans' | 'usage' | 'orders'>('plans');
  const [createMode, setCreateMode] = useState<CreateMode>('brand');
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

  // Quick Brand Form (only 2 required fields!)
  const [storeName, setStoreName] = useState('');
  const [affiliateUrl, setAffiliateUrl] = useState('');
  const [targetKeyword, setTargetKeyword] = useState('');
  const [couponCount, setCouponCount] = useState(3);
  const [writingRuleId, setWritingRuleId] = useState('');
  const [jobPublishMode, setJobPublishMode] = useState<'' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL'>('');
  const [jobSocialMode, setJobSocialMode] = useState<'QUEUE' | 'NOW' | 'DRAFT'>('QUEUE');
  const [autoCreateSocial, setAutoCreateSocial] = useState(true);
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
  const [newsUrl, setNewsUrl] = useState('');
  const [newsTitle, setNewsTitle] = useState('');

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
    socialVoiceOverrides: {
      default_publish_mode: 'DRAFT',
      default_social_publish_mode: 'QUEUE',
      default_social_platforms: 'facebook,instagram,threads,tiktok',
    } as Record<string, string>,
  });
  const [socialChannels, setSocialChannels] = useState<Array<{ id: number; platform: string; name: string; status: string }>>([]);

  function notify(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  async function loadAll() {
    const [hRes, rRes, jRes, aRes, qRes, pRes, oRes, sRes, chRes, stRes, catRes] = await Promise.all([
      apiClient.get('/api/v1/admin/ai/automation/health').catch(() => ({ data: { data: { online: false } } })),
      apiClient.get('/api/v1/admin/ai/automation/writing-rules').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/ai/automation/jobs?size=50').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/ai/automation/analytics').catch(() => ({ data: { data: null } })),
      apiClient.get('/api/v1/admin/ai-billing/quota').catch(() => ({ data: { data: null } })),
      apiClient.get('/api/v1/admin/ai-billing/plans').catch(() => ({ data: { data: [] } })),
      apiClient
        .get(`/api/v1/admin/ai-billing/orders?page=${Math.max(0, orderPage - 1)}&size=${orderPageSize}&includeCancelled=${showCancelledOrders}`)
        .catch(() => ({ data: { data: { items: [], totalElements: 0, totalPages: 1 } } })),
      apiClient.get('/api/v1/admin/ai/automation/settings').catch(() => ({ data: { data: null } })),
      apiClient.get('/api/v1/admin/social/channels').catch(() => ({ data: { data: [] } })),
      apiClient.get('/api/v1/admin/stores?size=200').catch(() => ({ data: { data: { content: [] } } })),
      apiClient.get('/api/v1/admin/categories?size=100').catch(() => ({ data: { data: { content: [] } } })),
    ]);
    setHealth(hRes.data?.data ?? { online: false });
    setRules(rRes.data?.data ?? []);
    setJobs(jRes.data?.data ?? []);
    setAnalytics(aRes.data?.data ?? null);
    setQuota(qRes.data?.data ?? null);
    setPlans(Array.isArray(pRes.data?.data) ? pRes.data.data : []);
    const orderPageData = oRes.data?.data ?? {};
    setOrders(orderPageData.items ?? []);
    setOrderTotalItems(Number(orderPageData.totalElements ?? (orderPageData.items ?? []).length ?? 0));
    setOrderTotalPages(Math.max(1, Number(orderPageData.totalPages ?? 1)));
    if (sRes.data?.data) setSettingsForm((prev) => ({ ...prev, ...sRes.data.data }));
    const loadedChannels = Array.isArray(chRes.data?.data) ? chRes.data.data : [];
    setSocialChannels(loadedChannels);
    setSelectedSocialChannelIds((prev) =>
      prev.length > 0
        ? prev
        : loadedChannels.filter((c: { status?: string }) => c.status?.toUpperCase() === 'ACTIVE').map((c: { id: number }) => c.id)
    );
    const rawStores = stRes.data?.data?.content ?? stRes.data?.data ?? [];
    setExistingStores(Array.isArray(rawStores) ? rawStores : []);
    const rawCats = catRes.data?.data?.content ?? catRes.data?.data ?? [];
    setSiteCategories(Array.isArray(rawCats) ? rawCats : []);
  }

  // Remember user's preferred Zero-Friction Defaults across reloads
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ai_automation_defaults_v1');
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
        'ai_automation_defaults_v1',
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
      setJobPublishMode('AUTO_PUBLISH_AND_SOCIAL');
      setAutoCreateSocial(true);
      setSocialPostCount(2);
      setJobSocialMode('QUEUE');
      setLinkInlineImages(true);
      setAutoRunOnImport(true);
      notify(isVi ? 'Đã bật Chế độ Autopilot: Tự tìm từ khóa SEO + Xuất bản Web + Tự đăng 2 bài Social!' : 'Autopilot preset enabled!');
    } else if (preset === 'draft') {
      setJobPublishMode('DRAFT');
      setAutoCreateSocial(true);
      setJobSocialMode('DRAFT');
      setLinkInlineImages(true);
      setAutoRunOnImport(false);
      notify(isVi ? 'Đã bật Chế độ Nháp kiểm duyệt: Lưu Nháp Web & Nháp Social để duyệt trước.' : 'Draft Review preset enabled!');
    } else {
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
      const res = await apiClient.post('/api/v1/admin/ai/automation/suggest-keywords', {
        storeName: storeName.trim(),
        affiliateUrl: affiliateUrl.trim(),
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
        `/api/v1/admin/ai-billing/orders?page=${Math.max(0, targetPage - 1)}&size=${targetSize}&includeCancelled=${includeCancelled}`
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
        '/api/v1/admin/ai/automation/brand/batch/check',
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
        const res = await apiClient.get(`/api/v1/admin/ai-billing/orders/${activeOrder.orderCode}/status`);
        const updated: OrderRow | null = res.data?.data ?? null;
        if (updated && updated.status !== activeOrder.status) {
          setActiveOrder(updated);
          const qRes = await apiClient.get('/api/v1/admin/ai-billing/quota').catch(() => null);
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
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/admin/ai/automation/brand', {
        storeName,
        affiliateUrl,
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

  async function handleLaunchNews(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/api/v1/admin/ai/automation/news/rewrite', {
        sourceUrl: newsUrl,
        title: newsTitle,
        publishMode: jobPublishMode || null,
        socialPublishMode: autoCreateSocial || jobPublishMode === 'AUTO_PUBLISH_AND_SOCIAL' ? jobSocialMode : null,
        autoCreateSocial,
        socialPostCount: autoCreateSocial ? socialPostCount : 0,
        socialTonePreset: autoCreateSocial ? socialTonePreset : null,
        linkInlineImages,
        socialChannelIds: autoCreateSocial && selectedSocialChannelIds.length > 0 ? selectedSocialChannelIds : null,
      });
      setNewsUrl('');
      setNewsTitle('');
      notify(t('News URL queued for SEO AI rewrite!'));
      setTab('jobs');
      await loadAll();
    } catch {
      notify(t('Failed to start news rewrite job.'), 'err');
    } finally {
      setSubmitting(false);
    }
  }

  async function enqueueBatchRows(rows: BatchBrandRow[], sourceLabel?: string) {
    const merged = rows.map((r) => ({
      storeName: r.storeName,
      affiliateUrl: r.affiliateUrl,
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
      await apiClient.post('/api/v1/admin/ai/automation/brand/batch', merged);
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
      const res = await apiClient.post('/api/v1/admin/ai/automation/import-sheet', {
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
      await apiClient.post(`/api/v1/admin/ai/automation/jobs/${id}/retry`);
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
      await apiClient.delete(`/api/v1/admin/ai/automation/jobs/${id}`);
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

  function formatJobError(raw?: string): string {
    if (!raw) return '';
    const lower = raw.toLowerCase();
    if (lower.includes('connection refused') || lower.includes('research_unreachable')) {
      return 'Dịch vụ AI Research đang bận hoặc khởi động lại — thử bấm Retry sau vài giây.';
    }
    if (lower.includes('402') || lower.includes('out_of_credits') || lower.includes('insufficient')) {
      return 'Hết Credit AI — vui lòng nạp thêm tại tab 3. Ví Credit rồi bấm Retry.';
    }
    if (lower.includes('429') || lower.includes('rate')) {
      return 'Đang vượt giới hạn tốc độ gọi AI — thử bấm Retry sau 30 giây.';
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
          await apiClient.post(`/api/v1/admin/ai/automation/jobs/${j.id}/retry`);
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
      const res = await apiClient.post('/api/v1/admin/ai-billing/orders', { planCode, paymentMethod });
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
      await apiClient.post(`/api/v1/admin/ai-billing/orders/${orderCode}/cancel`);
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
    await apiClient.put('/api/v1/admin/ai/automation/settings', settingsForm);
    notify('Đã lưu cấu hình giọng văn AI riêng cho website!');
  }

  const visibleJobs = onlyErrors
    ? jobs.filter((j) => ['FAILED', 'PAUSED_OUT_OF_CREDITS', 'NEEDS_MANUAL_INPUT'].includes(j.status))
    : jobs;
  const pct = quota?.percentUsed ?? 0;
  const barColor = pct >= 95 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <div className="space-y-5">
      <AdminPageHeader
        icon={Sparkles}
        title="AI Content Factory & Credit Wallet"
        description="All-in-one hub: Brand Reviews, US News Rewrites, Excel Batch Queue & Core Hub AI Credits."
      >
        <button
          type="button"
          onClick={() => setTab('billing')}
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

      {/* Simplified 3-Tab Work-First Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['create', isVi ? '1. Tạo Bài AI' : '1. Create AI', Rocket],
              ['jobs', `${isVi ? '2. Hàng Đợi & Kết Quả' : '2. Queue & Results'} (${jobs.length})`, ListChecks],
              ['billing', isVi ? '3. Ví Credit & Cài Đặt' : '3. Credits & Settings', Wallet],
            ] as const
          ).map(([key, label, Icon]) => {
            const isActive = tab === key || (key === 'billing' && tab === 'settings');
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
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

        {(tab === 'billing' || tab === 'settings') && (
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
            <button
              type="button"
              onClick={() => setTab('billing')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                tab === 'billing' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isVi ? 'Ví Credit & Gói' : 'Credits & Plans'}
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                tab === 'settings' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {isVi ? 'Giọng Văn & Quy Tắc' : 'Voice & Rules'}
            </button>
          </div>
        )}
      </div>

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
                              {j.resultSummary?.postId ? (
                                <>
                                  <Link
                                    href={`/admin/posts`}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[10px] font-bold"
                                  >
                                    {isVi ? 'Mở bài' : 'Post'} <ExternalLink size={10} />
                                  </Link>
                                  <Link
                                    href={`/admin/social?postId=${j.resultSummary.postId}`}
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
                      <span className="text-slate-500">{isVi ? 'Kênh MXH Postiz' : 'Postiz Channels'}</span>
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
                  setCreateMode('news');
                  setTab('create');
                }}
                className="group text-left bg-white border border-slate-200 hover:border-indigo-400 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Newspaper size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black text-slate-900">
                    {isVi ? 'Xào Tin Báo Mỹ (1 URL)' : 'Rewrite US News (1 URL)'}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {isVi ? 'Viết lại chuẩn SEO · <15% trùng lặp' : 'SEO rewrite · <15% overlap'}
                  </div>
                </div>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-indigo-600 shrink-0" />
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

      {/* TAB 1: CREATE AI CONTENT */}
      {tab === 'create' && (
        <div className="space-y-5">
          {/* Mode Selector Header: 2 Primary Side-by-Side Modes (Left) + Prominent Batch Button (Right) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="grid grid-cols-2 gap-2 flex-1 max-w-2xl bg-white border border-slate-200 rounded-2xl p-1.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setCreateMode('brand')}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  createMode === 'brand'
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Rocket size={15} /> {isVi ? 'Viết Review Brand / Sản phẩm' : 'Brand / Product Review'}
              </button>
              <button
                type="button"
                onClick={() => setCreateMode('news')}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  createMode === 'news'
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Newspaper size={15} /> {isVi ? 'Xào Tin Báo Mỹ (1 URL)' : 'Rewrite US News (1 URL)'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCreateMode('batch')}
              className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-xs font-black transition-all cursor-pointer shadow-xs ${
                createMode === 'batch'
                  ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/50'
                  : 'bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <Upload size={15} /> {isVi ? 'Chạy Hàng Loạt (Excel / CSV)' : 'Batch Upload (Excel / CSV)'}
            </button>
          </div>

          {/* 1-Click Zero-Friction Operation Presets (Setup once, auto-remembered) */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 shadow-2xs">
            <div className="text-[11px] font-bold text-slate-500">
              {isVi ? 'Chế độ vận hành 1 chạm (tự ghi nhớ):' : '1-Click Preset (auto-saved):'}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyQuickPreset('autopilot')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                  activePreset === 'autopilot'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                }`}
              >
                ⚡ {isVi ? 'Autopilot (SEO + Web + 2 Social)' : 'Autopilot (SEO + Web + 2 Social)'}
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('draft')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                  activePreset === 'draft'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                }`}
              >
                📝 {isVi ? 'Nháp kiểm duyệt' : 'Draft Review'}
              </button>
              <button
                type="button"
                onClick={() => applyQuickPreset('seo_only')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                  activePreset === 'seo_only'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                }`}
              >
                🎯 {isVi ? 'Thuần SEO Web' : 'SEO Web Only'}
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
                            const url = found.afWebsite || (found.displayDomain ? `https://${found.displayDomain.replace(/^https?:\/\//, '')}` : '');
                            if (url) setAffiliateUrl(url);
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

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tên Brand / Sản phẩm *</label>
                      <input
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="vd: Nilight LED Light Bar"
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Link Trang Chủ / Link Affiliate *</label>
                      <input
                        required
                        value={affiliateUrl}
                        onChange={(e) => setAffiliateUrl(e.target.value)}
                        placeholder="https://nilight.com"
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5"
                      />
                    </div>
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
                      {isVi ? 'Cơ chế duyệt & xuất bản' : 'Approval & Publishing Mode'}
                    </label>
                    <AdminSearchableSelect
                      value={jobPublishMode}
                      onChange={(val) => setJobPublishMode(val as '' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL')}
                      searchable={false}
                      options={[
                        { value: '', label: isVi ? 'Dùng cấu hình mặc định của Website' : 'Use Site Default Policy' },
                        { value: 'DRAFT', label: isVi ? 'Lưu Nháp (Chờ duyệt tay 1-click)' : 'Save as DRAFT (Require Approval)' },
                        { value: 'AUTO_PUBLISH', label: isVi ? 'Tự động xuất bản lên Website' : 'Auto-Publish to Website' },
                        { value: 'AUTO_PUBLISH_AND_SOCIAL', label: isVi ? 'Full Auto: Đăng Web + Tự đăng MXH' : 'Full Auto: Publish Web + Auto-Post Social' },
                      ]}
                    />
                  </div>

                  {jobPublishMode === 'AUTO_PUBLISH_AND_SOCIAL' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                        {isVi ? 'Lịch đăng MXH tự động' : 'Auto-Social Schedule'}
                      </label>
                      <AdminSearchableSelect
                        value={jobSocialMode}
                        onChange={(val) => setJobSocialMode(val as 'QUEUE' | 'NOW')}
                        searchable={false}
                        options={[
                          { value: 'QUEUE', label: isVi ? 'Xếp vào khung giờ vàng Postiz' : 'Auto-Queue Peak Slot' },
                          { value: 'NOW', label: isVi ? 'Đăng ngay sau khi xong bài' : 'Publish Immediately' },
                        ]}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Dàn ý bài viết</label>
                      <AdminSearchableSelect
                        value={writingRuleId}
                        onChange={setWritingRuleId}
                        options={[
                          { value: '', label: isVi ? 'Tự động chọn dàn ý chuẩn' : 'Auto-select default outline' },
                          ...rules.map((r) => ({ value: String(r.id), label: r.name })),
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
                          onChange={(e) => setAutoCreateSocial(e.target.checked)}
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
                            {isVi ? 'Lịch đăng Social' : 'Social Schedule'}
                          </div>
                          <AdminSearchableSelect
                            value={jobSocialMode}
                            onChange={(val) => setJobSocialMode(val as 'QUEUE' | 'NOW' | 'DRAFT')}
                            searchable={false}
                            options={[
                              { value: 'QUEUE', label: isVi ? 'Hẹn lịch tự động' : 'Auto-Queue (No clash)' },
                              { value: 'NOW', label: isVi ? 'Đăng ngay bài 1' : 'Publish Now' },
                              { value: 'DRAFT', label: isVi ? 'Lưu nháp Social' : 'Save Social Draft' },
                            ]}
                          />
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                            {isVi ? 'Hướng viết Social' : 'Social Angle'}
                          </div>
                          <AdminSearchableSelect
                            value={socialTonePreset}
                            onChange={(val) => setSocialTonePreset(val as 'STORY' | 'DEAL_ALERT' | 'LISTICLE' | 'QUESTION')}
                            searchable={false}
                            options={[
                              { value: 'STORY', label: isVi ? 'Kể chuyện (Story)' : 'Storytelling' },
                              { value: 'DEAL_ALERT', label: isVi ? 'Săn Deal / Sale' : 'Deal Alert' },
                              { value: 'LISTICLE', label: isVi ? 'Tóm tắt Ưu/Nhược' : 'Pros/Cons List' },
                              { value: 'QUESTION', label: isVi ? 'Câu hỏi tương tác' : 'Engagement Hook' },
                            ]}
                          />
                        </div>
                      </div>
                      {socialChannels.filter((c) => c.status?.toUpperCase() === 'ACTIVE').length > 0 && (
                        <div className="pt-1.5 border-t border-emerald-200/70">
                          <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">
                            {isVi ? 'Chọn kênh MXH sẽ đăng:' : 'Target Social Channels:'}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {socialChannels
                              .filter((c) => c.status?.toUpperCase() === 'ACTIVE')
                              .map((ch) => {
                                const on = selectedSocialChannelIds.includes(ch.id);
                                return (
                                  <button
                                    key={ch.id}
                                    type="button"
                                    onClick={() => toggleSocialChannelId(ch.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition cursor-pointer ${
                                      on
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                                    }`}
                                  >
                                    {on ? '✓ ' : ''}{ch.platform?.toUpperCase()} · {ch.name}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      )}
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
                            {settingsForm.allowAiImageGen ? ' + AI Gen' : ''}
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
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <Rocket size={15} /> {submitting ? t('Submitting...') : t('Run AI Research & Write Now (~7-9 Credits)')}
                </button>
              </div>
            </form>
          )}

          {createMode === 'news' && (
            <form onSubmit={handleLaunchNews} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                <div className="flex items-center gap-2 text-xs font-black text-slate-800 pb-2.5 border-b border-slate-100">
                  <Newspaper size={15} className="text-brand-primary" />
                  {isVi ? 'Nguồn bài báo Mỹ cần viết lại' : 'US News Source URL'}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Dán URL bài báo Mỹ *</label>
                  <input required value={newsUrl} onChange={(e) => setNewsUrl(e.target.value)} placeholder="https://www.theverge.com/..." className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Góc viết / Tiêu đề gợi ý (tùy chọn)</label>
                  <input value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} placeholder="Để trống AI tự đặt tiêu đề SEO mới (<15% trùng lặp)" className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5" />
                </div>
              </div>
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-800 pb-2.5 border-b border-slate-100">
                    <SlidersHorizontal size={15} className="text-indigo-600" />
                    {isVi ? 'Cơ chế duyệt & xuất bản' : 'Approval & Publishing Mode'}
                  </div>
                  <AdminSearchableSelect
                    value={jobPublishMode}
                    onChange={(val) => setJobPublishMode(val as '' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL')}
                    searchable={false}
                    options={[
                      { value: '', label: isVi ? 'Dùng cấu hình mặc định của Website' : 'Use Site Default Policy' },
                      { value: 'DRAFT', label: isVi ? 'Lưu Nháp (Chờ duyệt tay)' : 'Save as DRAFT' },
                      { value: 'AUTO_PUBLISH', label: isVi ? 'Tự động xuất bản lên Website' : 'Auto-Publish to Website' },
                      { value: 'AUTO_PUBLISH_AND_SOCIAL', label: isVi ? 'Full Auto: Đăng Web + Tự đăng MXH' : 'Full Auto: Web + Social' },
                    ]}
                  />
                  <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-2.5">
                    <label className="flex items-center justify-between gap-2 cursor-pointer text-xs font-black text-emerald-900">
                      <span className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={autoCreateSocial}
                          onChange={(e) => setAutoCreateSocial(e.target.checked)}
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        {isVi ? 'Tạo bài Social luôn sau khi xào tin' : 'Auto-create Social posts after rewrite'}
                      </span>
                      {autoCreateSocial && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">+{socialPostCount}</span>
                      )}
                    </label>
                    {autoCreateSocial && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 5].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setSocialPostCount(cnt)}
                              className={`flex-1 h-7 rounded-lg text-[11px] font-black border cursor-pointer ${
                                socialPostCount === cnt
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-600 border-slate-200'
                              }`}
                            >
                              {cnt}
                            </button>
                          ))}
                        </div>
                        <AdminSearchableSelect
                          value={jobSocialMode}
                          onChange={(val) => setJobSocialMode(val as 'QUEUE' | 'NOW' | 'DRAFT')}
                          searchable={false}
                          options={[
                            { value: 'QUEUE', label: isVi ? 'Hẹn lịch tự động' : 'Auto-Queue' },
                            { value: 'NOW', label: isVi ? 'Đăng ngay' : 'Publish Now' },
                            { value: 'DRAFT', label: isVi ? 'Lưu nháp' : 'Draft' },
                          ]}
                        />
                      </div>
                    )}
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer disabled:opacity-50">
                  <Sparkles size={15} /> {submitting ? t('Submitting...') : t('Rewrite US News Now (~4-6 Credits)')}
                </button>
              </div>
            </form>
          )}

          {createMode === 'batch' && (
            <form onSubmit={handleLaunchBatch} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 max-w-4xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  Excel (<code>.xlsx</code> 3 Sheet có Hướng dẫn &amp; Dropdown) / CSV: <code>Store Name * | Affiliate URL * | Coupon Codes (tự tách nhiều mã) | Discount/Offer | Expire Date | Category</code>
                  <span className="block text-[11px] text-emerald-700 font-semibold mt-0.5">
                    Multiple rows with the same Brand are auto-grouped into 1 AI job + multiple separate Offers (saves Credits!).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => downloadBatchTemplateXlsx(siteCategories.map((c) => c.name))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shadow-xs"
                >
                  <Download size={13} /> Download Styled Excel (.xlsx)
                </button>
              </div>

              {/* Direct Google Sheets Link Importer */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
                <div className="text-[11px] font-black text-emerald-950 uppercase">
                  Option A: Import directly from Google Sheets Link
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={googleSheetUrl}
                    onChange={(e) => setGoogleSheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=0"
                    className="flex-1 min-w-64 text-xs bg-white border border-emerald-200 rounded-xl px-3 py-2"
                  />
                  <button
                    type="button"
                    disabled={importingSheet || !googleSheetUrl.trim()}
                    onClick={handleImportGoogleSheet}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                  >
                    <FileSpreadsheet size={14} /> {importingSheet ? t('Importing...') : t('Load Google Sheet')}
                  </button>
                </div>
                <div className="text-[11px] text-emerald-800/85">
                  Share your Google Sheet as <strong>Anyone with the link → Viewer</strong>, paste the URL above, and preview immediately.
                </div>
              </div>

              {/* Auto-Run Toggle (1-Step Zero-Click Flow ON by default) */}
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 cursor-pointer">
                <div className="flex items-center gap-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={autoRunOnImport}
                    onChange={(e) => setAutoRunOnImport(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 cursor-pointer"
                  />
                  <div>
                    <div className="font-black text-indigo-950">
                      {isVi
                        ? 'Tự động chạy AI ngay khi tải Excel / Google Sheet lên (Không cần bấm thêm nút)'
                        : 'Auto-run AI immediately upon uploading Excel / Google Sheet (0 extra clicks)'}
                    </div>
                    <div className="text-[11px] text-indigo-800/80">
                      {isVi
                        ? 'Chọn file xong là tự động crawl + search báo Mỹ + viết bài Review + tạo Store & Offer luôn. Bỏ tích nếu muốn xem trước danh sách trước khi chạy.'
                        : 'Automatically crawls, researches, and creates Store, Offers & Review right away. Uncheck to preview rows first.'}
                    </div>
                  </div>
                </div>
              </label>

              {/* Batch 1-Click Pipeline Settings: Review Outline + Auto-Social for EVERY Brand in File */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-slate-800">
                    {isVi
                      ? 'Cấu hình tự động áp dụng cho toàn bộ file Import (Review + Social 1-Click)'
                      : 'Auto-Pipeline Settings Applied to Every Brand in File (Review + Social)'}
                  </div>
                  {autoCreateSocial && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                      {isVi ? `Mỗi Review → +${socialPostCount} bài Social` : `Each Review → +${socialPostCount} Social`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      {isVi ? 'Hướng viết / Dàn ý Review' : 'Review Outline / Direction'}
                    </label>
                    <AdminSearchableSelect
                      value={writingRuleId}
                      onChange={setWritingRuleId}
                      options={[
                        { value: '', label: isVi ? 'Tự động chọn dàn ý chuẩn' : 'Auto-select default outline' },
                        ...rules.map((r) => ({ value: String(r.id), label: r.name })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      {isVi ? 'Cơ chế duyệt bài Review' : 'Review Publish Mode'}
                    </label>
                    <AdminSearchableSelect
                      value={jobPublishMode}
                      onChange={(val) => setJobPublishMode(val as '' | 'DRAFT' | 'AUTO_PUBLISH' | 'AUTO_PUBLISH_AND_SOCIAL')}
                      searchable={false}
                      options={[
                        { value: '', label: isVi ? 'Dùng cấu hình mặc định của Website' : 'Use Site Default' },
                        { value: 'DRAFT', label: isVi ? 'Lưu Nháp (Chờ duyệt tay)' : 'Save as DRAFT' },
                        { value: 'AUTO_PUBLISH', label: isVi ? 'Tự động xuất bản lên Website' : 'Auto-Publish' },
                        { value: 'AUTO_PUBLISH_AND_SOCIAL', label: isVi ? 'Full Auto: Đăng Web + MXH' : 'Full Auto: Web + Social' },
                      ]}
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2.5">
                  <label className="flex items-center gap-2.5 cursor-pointer text-xs font-black text-emerald-950">
                    <input
                      type="checkbox"
                      checked={autoCreateSocial}
                      onChange={(e) => setAutoCreateSocial(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>
                      {isVi
                        ? 'Tự động tạo & lên lịch bài Social luôn cho từng bài Review khi Import file'
                        : 'Auto-create & schedule Social posts for every Review imported from file'}
                    </span>
                  </label>
                  {autoCreateSocial && (
                    <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                          {isVi ? 'Số bài Social / 1 Review' : 'Social Posts / Review'}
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
                          {isVi ? 'Cơ chế lịch đăng' : 'Schedule Mode'}
                        </div>
                        <AdminSearchableSelect
                          value={jobSocialMode}
                          onChange={(val) => setJobSocialMode(val as 'QUEUE' | 'NOW' | 'DRAFT')}
                          searchable={false}
                          options={[
                            { value: 'QUEUE', label: isVi ? 'Hẹn lịch tự động (Chống trùng giờ)' : 'Auto-Queue (Anti-collision)' },
                            { value: 'NOW', label: isVi ? 'Đăng ngay bài 1 + Hẹn lịch bài sau' : 'Publish 1st Now + Queue Rest' },
                            { value: 'DRAFT', label: isVi ? 'Lưu nháp bên Social Hub' : 'Save as Social Draft' },
                          ]}
                        />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                          {isVi ? 'Văn phong Social chính' : 'Primary Social Angle'}
                        </div>
                        <AdminSearchableSelect
                          value={socialTonePreset}
                          onChange={(val) => setSocialTonePreset(val as 'STORY' | 'DEAL_ALERT' | 'LISTICLE' | 'QUESTION')}
                          searchable={false}
                          options={[
                            { value: 'STORY', label: isVi ? 'Kể chuyện (Story)' : 'Storytelling' },
                            { value: 'DEAL_ALERT', label: isVi ? 'Săn Deal / Sale' : 'Deal Alert' },
                            { value: 'LISTICLE', label: isVi ? 'Tóm tắt Ưu/Nhược' : 'Pros/Cons List' },
                            { value: 'QUESTION', label: isVi ? 'Câu hỏi tương tác' : 'Engagement Hook' },
                          ]}
                        />
                      </div>
                    </div>
                    {socialChannels.filter((c) => c.status?.toUpperCase() === 'ACTIVE').length > 0 && (
                      <div className="pt-1.5 border-t border-emerald-200/70">
                        <div className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">
                          {isVi ? 'Chọn kênh MXH sẽ đăng cho cả lô Excel:' : 'Target Social Channels for Batch:'}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {socialChannels
                            .filter((c) => c.status?.toUpperCase() === 'ACTIVE')
                            .map((ch) => {
                              const on = selectedSocialChannelIds.includes(ch.id);
                              return (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={() => toggleSocialChannelId(ch.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition cursor-pointer ${
                                    on
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                                  }`}
                                >
                                  {on ? '✓ ' : ''}{ch.platform?.toUpperCase()} · {ch.name}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                    </>
                  )}
                </div>
              </div>

              {/* File Upload Dropzone */}
              <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-brand-primary bg-slate-50/70 rounded-2xl p-6 text-center cursor-pointer transition-colors">
                <FileSpreadsheet size={28} className="text-emerald-600" />
                <div className="text-xs font-bold text-slate-800">
                  {batchFileName
                    ? `Đã chọn: ${batchFileName} (${batchRows.length} Brand)`
                    : 'Bấm để chọn file Excel (.xlsx) hoặc CSV (.csv)'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Tự động đọc trực tiếp trên trình duyệt &amp; xem trước danh sách trước khi chạy AI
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

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-slate-900 text-white hover:opacity-90 cursor-pointer"
              >
                <Upload size={15} /> Đẩy {batchRows.length > 0 ? `${batchRows.length} Brand` : 'Toàn Bộ'} Vào Hàng Đợi Tự Động
              </button>
            </form>
          )}

          {/* Bottom of Tab 1: Compact Recent 5 Created AI Articles */}
          {jobs.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                  <Clock size={14} className="text-brand-primary" />
                  {isVi ? 'Lịch sử các bài AI tạo gần đây' : 'Recently Created AI Articles'}
                </div>
                <button
                  type="button"
                  onClick={() => setTab('jobs')}
                  className="inline-flex items-center gap-1 text-xs font-bold text-brand-primary hover:underline cursor-pointer"
                >
                  {isVi ? 'Xem toàn bộ hàng đợi' : 'View full queue'} <ArrowRight size={12} />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100">
                    {jobs.slice(0, 5).map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-bold text-slate-900 max-w-md truncate">
                          {j.resultSummary?.title || j.storeName || j.sourceUrl || `Job #${j.id}`}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              j.status === 'COMPLETED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : j.status === 'FAILED'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {j.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-500 whitespace-nowrap">
                          {j.creditsUsed ?? 0} cr
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          {j.resultSummary?.postId && (
                            <>
                              <Link href="/admin/posts" className="text-[11px] font-bold text-indigo-600 hover:underline">
                                {isVi ? 'Mở bài' : 'Open'}
                              </Link>
                              <Link
                                href={`/admin/social?postId=${j.resultSummary.postId}`}
                                className="text-[11px] font-bold text-emerald-600 hover:underline"
                              >
                                {isVi ? 'Đăng MXH' : 'Share'}
                              </Link>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JOBS + ANALYTICS + ERRORS */}
      {tab === 'jobs' && (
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
            const filteredJobs = visibleJobs.filter((j) => {
              if (!jobSearch.trim()) return true;
              const q = jobSearch.trim().toLowerCase();
              return (
                (j.storeName || '').toLowerCase().includes(q) ||
                (j.sourceUrl || '').toLowerCase().includes(q) ||
                (j.jobType || '').toLowerCase().includes(q) ||
                String(j.id).includes(q)
              );
            });
            const failedCount = jobs.filter((j) => j.status === 'FAILED' || j.status === 'PAUSED_OUT_OF_CREDITS').length;
            const pagedJobs = filteredJobs.slice((jobPage - 1) * jobPageSize, jobPage * jobPageSize);
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-2xl p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      value={jobSearch}
                      onChange={(e) => {
                        setJobSearch(e.target.value);
                        setJobPage(1);
                      }}
                      placeholder="Tìm theo Brand, URL hoặc #ID..."
                      className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 w-56"
                    />
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={onlyErrors}
                        onChange={(e) => {
                          setOnlyErrors(e.target.checked);
                          setJobPage(1);
                        }}
                      />
                      Chỉ hiển thị Job lỗi / hết Credit ({failedCount})
                    </label>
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
                    { label: 'ID' },
                    { label: 'Brand / Chủ đề' },
                    { label: 'Luồng' },
                    { label: 'Trạng thái' },
                    { label: 'Credit' },
                    { label: 'Thao tác', className: 'text-right' },
                  ]}
                  isEmpty={pagedJobs.length === 0}
                  emptyMessage="Chưa có job nào."
                >
                  {pagedJobs.map((j) => {
                    const stBadge = formatJobStatus(j.status);
                    const friendlyErr = formatJobError(j.errorMessage);
                    return (
                    <tr key={j.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono font-bold whitespace-nowrap">
                        <div>#{j.id}</div>
                        {j.createdAt && (
                          <div className="text-[10px] font-sans font-normal text-slate-400">
                            {new Date(j.createdAt).toLocaleString('vi-VN', { hour12: false })}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900">{j.storeName || '—'}</div>
                        <div className="text-[10px] text-slate-400 max-w-xs truncate">{j.sourceUrl}</div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {j.jobType === 'NEWS_REWRITE' ? 'Xào Tin Báo Mỹ' : 'Review Brand'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stBadge.cls}`}>
                          {stBadge.label}
                        </span>
                        {friendlyErr && (
                          <div className="text-[10px] text-rose-500 max-w-xs truncate mt-0.5" title={j.errorMessage || friendlyErr}>
                            {friendlyErr}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-bold">{j.creditsUsed} cr</td>
                      <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {j.status === 'COMPLETED' ? (
                          <>
                            <Link
                              href={j.resultSummary?.postId ? `/admin/posts/${j.resultSummary.postId}/edit` : '/admin/posts'}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            >
                              <ExternalLink size={12} /> Mở bài
                            </Link>
                            <Link
                              href={
                                j.resultSummary?.postId
                                  ? `/admin/social?postId=${j.resultSummary.postId}`
                                  : `/admin/social?title=${encodeURIComponent(j.resultSummary?.title || j.storeName || '')}&url=${encodeURIComponent(j.resultSummary?.slug ? `/posts/${j.resultSummary.slug}` : (j.sourceUrl || ''))}`
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                            >
                              <Share2 size={12} /> Đăng MXH
                            </Link>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => retryJob(j.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 cursor-pointer">
                              <RotateCcw size={12} /> Chạy lại
                            </button>
                            <button type="button" onClick={() => deleteJob(j.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer" title="Xóa job này">
                              <Trash2 size={12} /> Xóa
                            </button>
                          </>
                        )}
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
                    <Clock size={12} /> Expires: {quota?.planExpiresAt ? new Date(quota.planExpiresAt).toLocaleDateString() : '—'}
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
        <form onSubmit={saveSettings} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 max-w-3xl">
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
                    ? `Kênh MXH tự động đăng (Động theo Postiz · ${socialChannels.length} kênh đã đồng bộ)`
                    : `Auto-Post Social Channels (Dynamic from Postiz · ${socialChannels.length} synced)`}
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
                    {isVi ? 'Quản lý & Đồng bộ Postiz →' : 'Manage & Sync Postiz →'}
                  </Link>
                </div>
              </div>

              {socialChannels.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-white/80 border border-dashed border-emerald-300 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isVi
                      ? 'Chưa có kênh MXH nào được đồng bộ từ Postiz. Kết nối bất kỳ mạng xã hội nào trên Postiz (Facebook, Instagram, Pinterest, X, TikTok, Threads, LinkedIn...) rồi bấm Đồng bộ để hiện tự động tại đây.'
                      : 'No Postiz channels synced yet. Connect any social network in Postiz (Facebook, Instagram, Pinterest, X, TikTok, Threads, LinkedIn...) and sync to configure it here.'}
                  </span>
                  <Link
                    href="/admin/social"
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-[11px] hover:bg-indigo-700 shrink-0"
                  >
                    {isVi ? 'Kết nối Postiz ngay' : 'Connect Postiz'}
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
                                <div className="text-[10px] font-bold uppercase text-indigo-600 truncate">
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

                    <div className="text-[10px] text-emerald-900/80">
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
              <p className="text-[11px] text-indigo-900/75 mt-0.5">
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
              <input type="number" value={settingsForm.imagesPerPost} onChange={(e) => setSettingsForm({ ...settingsForm, imagesPerPost: Number(e.target.value) })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Internal links</label>
              <input type="number" value={settingsForm.internalLinksPerPost} onChange={(e) => setSettingsForm({ ...settingsForm, internalLinksPerPost: Number(e.target.value) })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Lưu ý riêng cho AI của web này</label>
            <textarea rows={3} value={settingsForm.extraSystemInstructions || ''} onChange={(e) => setSettingsForm({ ...settingsForm, extraSystemInstructions: e.target.value })} className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl p-3" />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={settingsForm.allowAiImageGen} onChange={(e) => setSettingsForm({ ...settingsForm, allowAiImageGen: e.target.checked })} />
            Cho phép AI tự vẽ ảnh 4:5 khi kho ảnh miễn phí không có ảnh phù hợp
          </label>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-brand-primary text-white cursor-pointer">
            <Save size={14} /> Lưu Cài Đặt
          </button>
        </form>
      )}
    </div>
  );
}
