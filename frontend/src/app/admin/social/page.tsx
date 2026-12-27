'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Share2,
  PenSquare,
  CalendarClock,
  Settings,
  Sparkles,
  Send,
  RotateCcw,
  Trash2,
  RefreshCw,
  Save,
  AlertTriangle,
  ExternalLink,
  BookOpen,
  BarChart3,
  Repeat,
  Plus,
  Clock,
  Layers,
  Video,
  Image as ImageIcon,
  Power,
  Unlink,
  SlidersHorizontal,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  X,
  Eye,
  LayoutDashboard,
  FileText,
  Store,
  Heart,
  MessageCircle,
  Bookmark,
  Smartphone,
  Pencil,
  CalendarDays,
  List,
  MessageSquare,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { POSTIZ_PUBLIC_URL } from '@/constants/site';
import { useAdminI18n } from '@/context/AdminI18nContext';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableShell from '@/components/admin/AdminTableShell';
import Pagination from '@/components/admin/Pagination';
import AdminSearchableSelect from '@/components/admin/AdminSearchableSelect';
import MediaLibraryModal from '@/components/admin/MediaLibraryModal';
import AiImageGeneratorModal from '@/components/admin/AiImageGeneratorModal';
import SocialCalendarPlanner from './_components/SocialCalendarPlanner';
import SocialMobilePhonePreview from './_components/SocialMobilePhonePreview';
import DirectSocialAppsPanel from './_components/DirectSocialAppsPanel';
import SocialBrandLogo from '@/components/admin/SocialBrandLogo';
import {
  SOCIAL_CONNECTION_MODE,
  SOCIAL_PROVIDER_DIRECT_META,
  SOCIAL_REVISE_TARGET_OPTIONS,
  TIKTOK_PUBLISH_MODE_OPTIONS,
} from '@/constants/social';
import {
  AI_IMAGE_STYLE_PREF_KEY,
  SOCIAL_MEDIA_TRAY_STORAGE_KEY,
} from '@/constants/ai-image';
import { SocialCommentsModal, ChannelAutoReplyModal } from './_components/SocialCommentsModal';
import {
  ChannelFilterMode,
  DEFAULT_EVERGREEN_DAYS,
  DEFAULT_FIRST_COMMENT_DELAY_MIN,
  DEFAULT_QUEUE_SLOTS,
  MAX_MEDIA_PER_POST,
  isMediaRequiredPlatform,
  SocialChannelStatus,
  SocialMediaType,
  SocialPostStatus,
  SocialPublishMode,
  SocialSourceType,
  SocialTab,
  SocialTargetStatus,
  SocialTonePreset,
} from './_lib/socialEnums';

interface ChannelRow {
  id: number;
  platform: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
  status: string;
  active?: boolean;
  platformSettings?: Record<string, string>;
}
interface SocialTargetRow {
  id: number;
  channelId: number;
  platform: string;
  customCaption?: string;
  customFirstComment?: string;
  platformMediaUrls?: string[];
  utmUrl?: string;
  status: string;
  externalPostId?: string;
  publishedUrl?: string;
  errorMessage?: string;
  publishedAt?: string;
}
interface SocialPostRow {
  id: number;
  sourceType?: string;
  sourceId?: number;
  baseCaption: string;
  tonePreset?: string;
  firstComment?: string;
  publishMode: string;
  mediaType?: string;
  mediaUrls?: string[];
  linkUrl?: string;
  firstCommentDelayMinutes?: number;
  threadParts?: string[];
  usePostizSlot?: boolean;
  evergreenEnabled?: boolean;
  evergreenIntervalDays?: number;
  evergreenRepostCount?: number;
  impressionsCount?: number;
  engagementsCount?: number;
  status: string;
  scheduledAt?: string;
  createdAt?: string;
  clicksCount: number;
  conversionsCount: number;
  revenueAmount: number;
}
interface SocialPostDetailedRow {
  post: SocialPostRow;
  targets: SocialTargetRow[];
}
interface SocialOverview {
  totalPosts: number;
  totalClicks: number;
  totalRevenueUsd: number;
  activeChannels: number;
  expiredChannels: number;
  totalImpressions?: number;
  totalEngagements?: number;
}
interface AnalyticsSeriesRow {
  label: string;
  total: number;
  points: { date: string; total: number }[];
}
interface SitePostOption {
  id: number;
  title: string;
  slug: string;
  excerpt?: string;
  featuredImage?: string;
  storeId?: number;
}
interface SiteStoreOption {
  id: number;
  name: string;
  slug: string;
  logo?: string;
  displayDomain?: string;
  afWebsite?: string;
}

function getPlatformMeta(platform: string): {
  badgeBg: string;
  short: string;
  charLimit: number;
  mediaReq: 'image' | 'video' | 'any' | 'none';
  requiredSetting: 'board' | 'subreddit' | 'channel' | null;
} {
  const p = (platform || '').toLowerCase();
  if (p.includes('facebook')) return { badgeBg: 'bg-blue-600 text-white', short: 'FB', charLimit: 63206, mediaReq: 'none', requiredSetting: null };
  if (p.includes('instagram')) return { badgeBg: 'bg-pink-600 text-white', short: 'IG', charLimit: 2200, mediaReq: 'any', requiredSetting: null };
  if (p.includes('threads')) return { badgeBg: 'bg-zinc-900 text-white', short: 'TH', charLimit: 500, mediaReq: 'none', requiredSetting: null };
  if (p.includes('tiktok')) return { badgeBg: 'bg-cyan-700 text-white', short: 'TT', charLimit: 2200, mediaReq: 'any', requiredSetting: null };
  if (p.includes('pinterest')) return { badgeBg: 'bg-red-600 text-white', short: 'PIN', charLimit: 500, mediaReq: 'image', requiredSetting: 'board' };
  if (p === 'x' || p.includes('twitter')) return { badgeBg: 'bg-slate-900 text-white', short: 'X', charLimit: 280, mediaReq: 'none', requiredSetting: null };
  if (p.includes('linkedin')) return { badgeBg: 'bg-sky-700 text-white', short: 'IN', charLimit: 3000, mediaReq: 'none', requiredSetting: null };
  if (p.includes('bluesky')) return { badgeBg: 'bg-sky-500 text-white', short: 'BSKY', charLimit: 300, mediaReq: 'none', requiredSetting: null };
  if (p.includes('youtube')) return { badgeBg: 'bg-rose-600 text-white', short: 'YT', charLimit: 5000, mediaReq: 'video', requiredSetting: null };
  if (p.includes('reddit')) return { badgeBg: 'bg-orange-600 text-white', short: 'RD', charLimit: 300, mediaReq: 'none', requiredSetting: 'subreddit' };
  if (p.includes('telegram')) return { badgeBg: 'bg-sky-600 text-white', short: 'TG', charLimit: 1024, mediaReq: 'none', requiredSetting: null };
  if (p.includes('discord')) return { badgeBg: 'bg-indigo-600 text-white', short: 'DC', charLimit: 2000, mediaReq: 'none', requiredSetting: 'channel' };
  if (p.includes('mastodon')) return { badgeBg: 'bg-violet-700 text-white', short: 'MST', charLimit: 500, mediaReq: 'none', requiredSetting: null };
  if (p.includes('medium') || p.includes('devto') || p.includes('hashnode') || p.includes('wordpress')) {
    return { badgeBg: 'bg-emerald-700 text-white', short: p.slice(0, 3).toUpperCase(), charLimit: 10000, mediaReq: 'none', requiredSetting: null };
  }
  return { badgeBg: 'bg-indigo-600 text-white', short: (platform || 'MXH').slice(0, 3).toUpperCase(), charLimit: 2000, mediaReq: 'none', requiredSetting: null };
}

export function SocialHubCore({
  embeddedSection,
}: {
  embeddedSection?: 'compose' | 'queue' | 'settings';
} = {}) {
  const { t, locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [tab, setTab] = useState<SocialTab>(
    embeddedSection === 'queue'
      ? SocialTab.QUEUE
      : embeddedSection === 'settings'
        ? SocialTab.SETTINGS
        : SocialTab.COMPOSE
  );

  useEffect(() => {
    if (embeddedSection === 'compose') setTab(SocialTab.COMPOSE);
    else if (embeddedSection === 'queue') setTab(SocialTab.QUEUE);
    else if (embeddedSection === 'settings') setTab(SocialTab.SETTINGS);
  }, [embeddedSection]);
  const [overview, setOverview] = useState<SocialOverview | null>(null);
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [posts, setPosts] = useState<SocialPostDetailedRow[]>([]);
  const [sitePosts, setSitePosts] = useState<SitePostOption[]>([]);
  const [siteStores, setSiteStores] = useState<SiteStoreOption[]>([]);
  const [pickedStoreId, setPickedStoreId] = useState('');
  const [pickedPostId, setPickedPostId] = useState('');
  const [batchPostCount, setBatchPostCount] = useState(1);
  const [batchDrafts, setBatchDrafts] = useState<
    Array<{
      index: number;
      selected: boolean;
      tonePreset: string;
      captions: Record<string, string>;
      firstComment: string;
    }>
  >([]);
  const [detailViewMode, setDetailViewMode] = useState<'phone' | 'text'>('phone');
  const [selectedSlots, setSelectedSlots] = useState<string[]>(DEFAULT_QUEUE_SLOTS);
  const [phoneViewMode, setPhoneViewMode] = useState<'edit' | 'preview'>('preview');
  const [disabledPhones, setDisabledPhones] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncingAnalytics, setSyncingAnalytics] = useState(false);
  const [autoConnecting, setAutoConnecting] = useState(false);

  // Compose state
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [mediaType, setMediaType] = useState<SocialMediaType>(SocialMediaType.IMAGE);
  const [mediaUrlsText, setMediaUrlsText] = useState('');
  const [tonePreset, setTonePreset] = useState<string>(SocialTonePreset.STORY);
  const [socialLang, setSocialLang] = useState<'EN' | 'VI'>('EN');
  const [hookStyle, setHookStyle] = useState<string>('AUTO');
  const [campaignBrief, setCampaignBrief] = useState<string>('');
  const [regeneratingPlat, setRegeneratingPlat] = useState<string | null>(null);
  const [publishMode, setPublishMode] = useState<string>(SocialPublishMode.QUEUE);
  const [firstComment, setFirstComment] = useState('Read the full hands-on review here: {link}');
  const [firstCommentDelay, setFirstCommentDelay] = useState(DEFAULT_FIRST_COMMENT_DELAY_MIN);
  const [autoGenImageWithDraft, setAutoGenImageWithDraft] = useState(true);
  const [mediaTrayUrls, setMediaTrayUrls] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = JSON.parse(localStorage.getItem(SOCIAL_MEDIA_TRAY_STORAGE_KEY) || '[]');
        if (Array.isArray(raw)) return raw.filter((u): u is string => typeof u === 'string' && u.trim().length > 0).slice(0, 16);
      } catch {}
    }
    return [];
  });
  const [threadParts, setThreadParts] = useState<string[]>([]);
  const [usePostizSlot, setUsePostizSlot] = useState(true);
  const [nextSlotPreview, setNextSlotPreview] = useState<string | null>(null);
  const [evergreenEnabled, setEvergreenEnabled] = useState(false);
  const [evergreenDays, setEvergreenDays] = useState(DEFAULT_EVERGREEN_DAYS);
  const [showAdvancedCompose, setShowAdvancedCompose] = useState(false);
  const [showAdvancedAi, setShowAdvancedAi] = useState(false);
  const [previewFocusPlat, setPreviewFocusPlat] = useState<string>('ALL');
  const phoneCarouselRef = useRef<HTMLDivElement>(null);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [aiImgModalOpen, setAiImgModalOpen] = useState(false);
  const [mediaModalTab, setMediaModalTab] = useState<'library' | 'pixabay'>('library');
  const [mediaModalTarget, setMediaModalTarget] = useState<string>('shared');
  const [platformMedia, setPlatformMedia] = useState<Record<string, string[]>>({});
  const [captions, setCaptions] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);

  // Channel Analytics & Detail Modal state (Tab 2)
  const [analyticsChannelId, setAnalyticsChannelId] = useState('');
  const [channelAnalytics, setChannelAnalytics] = useState<AnalyticsSeriesRow[]>([]);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [detailItem, setDetailItem] = useState<SocialPostDetailedRow | null>(null);
  const [postSearch, setPostSearch] = useState('');
  const [postStatusFilter, setPostStatusFilter] = useState('ALL');
  const [postPage, setPostPage] = useState(1);
  const [postPageSize, setPostPageSize] = useState(10);
  const [queueViewMode, setQueueViewMode] = useState<'list' | 'timeline'>('timeline');

  // Smart Channel Management state (Tab 3)
  const [channelFilter, setChannelFilter] = useState<ChannelFilterMode>(ChannelFilterMode.ALL);
  const [channelPlatFilter, setChannelPlatFilter] = useState<'ALL' | 'facebook' | 'instagram' | 'threads' | 'tiktok'>('ALL');
  const [channelSearch, setChannelSearch] = useState('');
  const [editingChannelId, setEditingChannelId] = useState<number | null>(null);
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<number | null>(null);
  const [busyChannelId, setBusyChannelId] = useState<number | null>(null);
  const [channelSettingKey, setChannelSettingKey] = useState('');
  const [channelSettingVal, setChannelSettingVal] = useState('');
  const [channelOptions, setChannelOptions] = useState<{ id?: string; name?: string }[]>([]);
  const [commentModalTarget, setCommentModalTarget] = useState<{ targetId: number; channelName: string; platform: string } | null>(null);
  const [fbReviseOpen, setFbReviseOpen] = useState(false);
  const [fbReviseScope, setFbReviseScope] = useState<'ALL_PLATFORMS' | 'SINGLE_PLATFORM'>('ALL_PLATFORMS');
  const [fbRevisePlatform, setFbRevisePlatform] = useState<string>('facebook');
  const [fbReviseTarget, setFbReviseTarget] = useState<'CONTENT' | 'IMAGE' | 'BOTH'>('CONTENT');
  const [fbReviseTags, setFbReviseTags] = useState<string[]>([]);
  const [fbReviseText, setFbReviseText] = useState('');
  const [fbRevising, setFbRevising] = useState(false);
  const [autoReplyChannel, setAutoReplyChannel] = useState<ChannelRow | null>(null);
  const [testingChannelId, setTestingChannelId] = useState<number | null>(null);

  async function handleTestChannel(ch: ChannelRow) {
    setTestingChannelId(ch.id);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_TEST(ch.id));
      const d = res.data?.data;
      if (d?.ok) {
        notify(`✓ ${ch.name} (${d.account || ch.platform}): ${d.message || 'Token OK!'}`);
      } else {
        notify(`✕ ${ch.name}: ${d?.message || 'Token hết hạn hoặc lỗi kết nối.'}`, 'err');
      }
    } catch {
      notify(isVi ? `Không kiểm tra được kết nối cho "${ch.name}".` : `Failed to test "${ch.name}".`, 'err');
    } finally {
      setTestingChannelId(null);
    }
  }
  const pendingAutoSyncRef = useRef(false);

  // Settings state (loaded from backend DB — no hardcoded host)
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [queueSlots, setQueueSlots] = useState<string[]>(DEFAULT_QUEUE_SLOTS);
  const [newSlotTime, setNewSlotTime] = useState('17:00');

  function formatSocialTargetError(raw?: string | null): string {
    if (!raw) return '';
    const low = raw.toLowerCase();
    if (low.includes('missing or invalid image file') || low.includes('invalid file') || low.includes('could not download')) {
      return isVi
        ? 'Ảnh đính kèm bị lỗi hoặc Meta không tải được (tránh dùng ảnh localhost) — hãy chọn ảnh khác.'
        : 'Image file could not be fetched by Meta — please replace with a public image.';
    }
    if (low.includes('only photo or video can be accepted')) {
      return isVi
        ? 'Instagram bắt buộc phải có ảnh hoặc video (không đăng được bài chỉ có chữ).'
        : 'Instagram requires an image or video attachment.';
    }
    if (low.includes('requested resource does not exist') || low.includes('object with id')) {
      return isVi
        ? 'Không tìm thấy Fanpage/tài khoản trên Meta — hãy kết nối lại trong mục Kênh MXH.'
        : 'Target Page/Account not found on Meta — please reconnect in Social Channels.';
    }
    if (low.includes('connection of this channel was not finished') || low.includes('finish connecting')) {
      return isVi
        ? 'Kết nối kênh MXH chưa hoàn tất — vào Kênh MXH để hoàn tất đăng nhập lại.'
        : 'Channel connection is incomplete — reconnect in Social Channels.';
    }
    if (low.includes('(#190)') || low.includes('expired') || low.includes('invalid oauth')) {
      return isVi
        ? 'Token kết nối đã hết hạn — hãy vào Kênh MXH để kết nối lại.'
        : 'Access token expired — please reconnect in Social Channels.';
    }
    if (low.includes('(#200)') || low.includes('(#10)') || low.includes('permission')) {
      return isVi
        ? 'Thiếu quyền đăng bài trên Meta — kiểm tra quyền pages_manage_posts / instagram_content_publish.'
        : 'Missing Meta publish permissions.';
    }
    return raw;
  }

  function notify(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  function toggleChannelSelection(id: number) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const activeReadyChannels = channels.filter(
    (c) => (c.active ?? true) && c.status === SocialChannelStatus.ACTIVE
  );

  async function loadAll() {
    const [oRes, chRes, pRes, cRes, spRes, stRes] = await Promise.all([
      apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_OVERVIEW).catch(() => ({ data: { data: null } })),
      apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CHANNELS).catch(() => ({ data: { data: [] } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.SOCIAL_POSTS_DETAILED}?size=200`).catch(() => ({ data: { data: [] } })),
      apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CONNECTION).catch(() => ({ data: { data: null } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.POSTS}?size=100`).catch(() => ({ data: { data: { content: [] } } })),
      apiClient.get(`${API_ENDPOINTS.ADMIN.STORES}?size=200`).catch(() => ({ data: { data: { content: [] } } })),
    ]);
    setOverview(oRes.data?.data ?? null);
    const chList: ChannelRow[] = chRes.data?.data ?? [];
    setChannels(chList);
    setSelectedIds(chList.filter((c) => (c.active ?? true) && c.status === 'ACTIVE').map((c) => c.id));
    const rawSocialPosts = pRes.data?.data?.content ?? pRes.data?.data ?? [];
    setPosts(Array.isArray(rawSocialPosts) ? rawSocialPosts : []);
    const rawPosts = spRes.data?.data?.content ?? spRes.data?.data ?? [];
    setSitePosts(Array.isArray(rawPosts) ? rawPosts : []);
    const rawStores = stRes.data?.data?.content ?? stRes.data?.data ?? [];
    setSiteStores(Array.isArray(rawStores) ? rawStores : []);
    const conn = cRes.data?.data;
    if (conn) {
      setApiBaseUrl(conn.apiBaseUrl || '');
      if (Array.isArray(conn.queueTimeSlots) && conn.queueTimeSlots.length > 0) {
        const sortedSlots = [...conn.queueTimeSlots].sort();
        setQueueSlots(sortedSlots);
        setSelectedSlots((prev) => (prev.length === 0 ? sortedSlots : prev));
      }
    }
  }

  function addQueueSlot(timeVal: string) {
    const clean = timeVal.trim();
    if (!/^\d{2}:\d{2}$/.test(clean)) return;
    setQueueSlots((prev) => Array.from(new Set([...prev, clean])).sort());
  }

  function removeQueueSlot(timeVal: string) {
    setQueueSlots((prev) => prev.filter((s) => s !== timeVal));
  }

  function parseMediaList(): string[] {
    return mediaUrlsText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, MAX_MEDIA_PER_POST);
  }

  function openMediaPicker(target: string, initialTab: 'library' | 'pixabay') {
    setMediaModalTarget(target);
    setMediaModalTab(initialTab);
    setMediaModalOpen(true);
  }

  function rememberTrayUrl(url: string, activate = true) {
    const clean = url.trim();
    if (!clean) return;
    setMediaTrayUrls((prev) => {
      const next = [clean, ...prev.filter((u) => u !== clean)].slice(0, 16);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(SOCIAL_MEDIA_TRAY_STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
    if (activate) {
      const current = parseMediaList();
      if (!current.includes(clean)) {
        setMediaUrlsText([clean, ...current].slice(0, MAX_MEDIA_PER_POST).join('\n'));
      }
    }
  }

  function toggleTrayUrl(url: string) {
    const clean = url.trim();
    if (!clean) return;
    const current = parseMediaList();
    if (current.includes(clean)) {
      setMediaUrlsText(current.filter((u) => u !== clean).join('\n'));
    } else {
      setMediaUrlsText([...current, clean].slice(0, MAX_MEDIA_PER_POST).join('\n'));
    }
  }

  function removeMediaUrl(urlToRemove: string) {
    setMediaUrlsText(parseMediaList().filter((u) => u !== urlToRemove).join('\n'));
    setMediaTrayUrls((prev) => {
      const next = prev.filter((u) => u !== urlToRemove);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(SOCIAL_MEDIA_TRAY_STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }

  function appendMediaUrl(url: string) {
    const clean = url.trim();
    if (!clean) return;
    if (mediaModalTarget === 'shared') {
      rememberTrayUrl(clean, true);
      notify(isVi ? 'Đã thêm & tích xanh ảnh vào khay dùng chung!' : 'Added & selected shared media!');
    } else {
      setPlatformMedia((prev) => {
        const list = prev[mediaModalTarget] || [];
        if (list.includes(clean)) return prev;
        return { ...prev, [mediaModalTarget]: [...list, clean].slice(0, 10) };
      });
      notify(
        isVi
          ? `Đã thêm ảnh riêng cho ${mediaModalTarget.toUpperCase()}!`
          : `Added custom media for ${mediaModalTarget.toUpperCase()}!`
      );
    }
    setMediaModalOpen(false);
  }

  function removePlatformMediaUrl(platform: string, urlToRemove: string) {
    setPlatformMedia((prev) => {
      const next = (prev[platform] || []).filter((u) => u !== urlToRemove);
      if (next.length === 0) {
        const copy = { ...prev };
        delete copy[platform];
        return copy;
      }
      return { ...prev, [platform]: next };
    });
  }

  async function previewNextSlot() {
    const firstId = selectedIds[0] || activeReadyChannels[0]?.id;
    if (!firstId) {
      notify(isVi ? 'Chọn ít nhất 1 kênh đang bật trước.' : 'Select at least 1 active channel first.', 'err');
      return;
    }
    try {
      const res = await apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_NEXT_SLOT(firstId));
      const iso = res.data?.data?.nextSlotIso;
      if (iso) {
        setNextSlotPreview(new Date(iso).toLocaleString());
        notify(
          isVi
            ? `Khung giờ trống tiếp theo: ${new Date(iso).toLocaleString()}`
            : `Next available slot: ${new Date(iso).toLocaleString()}`
        );
      }
    } catch {
      notify(isVi ? 'Không lấy được khung giờ trống tiếp theo.' : 'Could not fetch next available slot.', 'err');
    }
  }

  async function syncPostStatusesAndAnalytics() {
    setSyncingAnalytics(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POSTS_SYNC_STATUS);
      const d = res.data?.data ?? {};
      notify(
        isVi
          ? `Đã đồng bộ tương tác ${d.syncedTargets ?? 0} kênh & cập nhật ${d.updatedPosts ?? 0} bài!`
          : `Synced ${d.syncedTargets ?? 0} targets & updated ${d.updatedPosts ?? 0} posts!`
      );
      await loadAll();
    } catch {
      notify(isVi ? 'Cập nhật trạng thái tương tác thất bại.' : 'Status sync failed.', 'err');
    } finally {
      setSyncingAnalytics(false);
    }
  }

  async function loadChannelAnalytics(chId: string) {
    setAnalyticsChannelId(chId);
    if (!chId) {
      setChannelAnalytics([]);
      return;
    }
    setLoadingAnalytics(true);
    try {
      const res = await apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_ANALYTICS(chId, 30));
      setChannelAnalytics(res.data?.data?.series ?? []);
    } catch {
      setChannelAnalytics([]);
    } finally {
      setLoadingAnalytics(false);
    }
  }

  function defaultSettingFieldForPlatform(plat: string): { key: string; label: string } {
    const p = (plat || '').toLowerCase();
    if (p.includes('pinterest')) return { key: 'board', label: 'Pinterest Board ID' };
    if (p.includes('reddit')) return { key: 'subreddit', label: 'Subreddit (vd: TechDeals)' };
    if (p.includes('medium')) return { key: 'publication', label: 'Medium Publication ID' };
    if (p.includes('discord')) return { key: 'channel', label: 'Discord Channel ID' };
    if (p.includes('youtube')) return { key: 'type', label: 'YouTube Visibility (public/unlisted)' };
    if (p.includes('tiktok')) return { key: 'tiktokPrivacyLevel', label: 'Chế độ đăng TikTok' };
    return { key: 'custom_tag', label: 'Platform Setting' };
  }

  async function openChannelSettings(ch: ChannelRow) {
    setConfirmDisconnectId(null);
    setEditingChannelId(ch.id);
    const meta = defaultSettingFieldForPlatform(ch.platform);
    setChannelSettingKey(meta.key);
    setChannelSettingVal(String(ch.platformSettings?.[meta.key] ?? ''));
    setChannelOptions([]);
    try {
      const res = await apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_OPTIONS(ch.id));
      const list = res.data?.data ?? [];
      if (Array.isArray(list)) setChannelOptions(list);
    } catch {
      // Optional lookup
    }
  }

  async function saveChannelPlatformSetting(ch: ChannelRow) {
    setBusyChannelId(ch.id);
    try {
      const next = { ...(ch.platformSettings || {}) };
      if ((ch.platform || '').toLowerCase().includes('tiktok')) {
        if (channelSettingVal === 'MEDIA_UPLOAD') {
          next.tiktokPostMode = 'MEDIA_UPLOAD';
          next.tiktokPrivacyLevel = 'SELF_ONLY';
        } else {
          next.tiktokPostMode = 'DIRECT_POST';
          next.tiktokPrivacyLevel = channelSettingVal.trim() || 'SELF_ONLY';
        }
      } else if (channelSettingVal.trim()) {
        next[channelSettingKey] = channelSettingVal.trim();
      } else {
        delete next[channelSettingKey];
      }
      await apiClient.put(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_SETTINGS(ch.id), { platformSettings: next });
      setEditingChannelId(null);
      notify(isVi ? `Đã lưu cấu hình riêng cho kênh ${ch.name}!` : `Saved platform settings for ${ch.name}!`);
      await loadAll();
    } finally {
      setBusyChannelId(null);
    }
  }

  async function handleToggleChannelActive(ch: ChannelRow) {
    setBusyChannelId(ch.id);
    try {
      const nextActive = !(ch.active ?? true);
      await apiClient.put(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_TOGGLE(ch.id), { active: nextActive });
      notify(
        nextActive
          ? isVi ? `Đã bật lại kênh ${ch.name}!` : `Re-enabled channel ${ch.name}!`
          : isVi ? `Đã tạm dừng kênh ${ch.name} (AI & lịch đăng sẽ bỏ qua kênh này).` : `Paused channel ${ch.name}.`
      );
      await loadAll();
    } finally {
      setBusyChannelId(null);
    }
  }

  async function handleDisconnectChannel(ch: ChannelRow) {
    setBusyChannelId(ch.id);
    try {
      await apiClient.delete(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_BY_ID(ch.id));
      setConfirmDisconnectId(null);
      notify(
        isVi
          ? `Đã hủy kết nối kênh "${ch.name}" khỏi website!`
          : `Disconnected "${ch.name}" from this website!`
      );
      await loadAll();
    } catch {
      notify(isVi ? 'Hủy kết nối kênh thất bại.' : 'Failed to disconnect channel.', 'err');
    } finally {
      setBusyChannelId(null);
    }
  }

  useEffect(() => {
    loadAll();
    if (typeof window !== 'undefined') {
      const qs = new URLSearchParams(window.location.search);
      const qTitle = qs.get('title');
      const qUrl = qs.get('url');
      const qSummary = qs.get('summary');
      if (qTitle) setTitle(qTitle);
      if (qUrl) setLinkUrl(qUrl.startsWith('/') ? `${window.location.origin}${qUrl}` : qUrl);
      if (qSummary) setSummary(qSummary);
      if (qTitle || qUrl) setTab(SocialTab.COMPOSE);

      const handleFocusAutoSync = async () => {
        if (!pendingAutoSyncRef.current) return;
        pendingAutoSyncRef.current = false;
        try {
          await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_CHANNELS_SYNC);
          await loadAll();
          notify(
            isVi
              ? 'Đã tự động đồng bộ danh sách kênh mới nhất!'
              : 'Automatically synced latest connected channels!'
          );
        } catch {
          // ignore silent background sync errors
        }
      };
      window.addEventListener('focus', handleFocusAutoSync);
      return () => window.removeEventListener('focus', handleFocusAutoSync);
    }
  }, []);

  function cleanPostExcerpt(raw?: string): string {
    const s = (raw || '').trim();
    if (!s) return '';
    if (s.startsWith('{') || s.startsWith('```')) {
      const m = s.match(/"excerpt"\s*:\s*"([^"]{10,})/);
      if (m && m[1]) return m[1].replace(/\\"/g, '"').trim();
      return '';
    }
    return s;
  }

  function resolveStoreForPost(picked: SitePostOption): SiteStoreOption | undefined {
    if (picked.storeId) {
      const byId = siteStores.find((s) => Number(s.id) === Number(picked.storeId));
      if (byId) return byId;
    }
    const hay = `${picked.title || ''} ${picked.slug || ''}`.toLowerCase();
    if (!hay.trim()) return undefined;
    return siteStores.find((s) => {
      const name = (s.name || '').trim().toLowerCase();
      const slug = (s.slug || '').trim().toLowerCase();
      return (name.length >= 3 && hay.includes(name)) || (slug.length >= 3 && hay.includes(slug));
    });
  }

  function applyPickedPost(picked: SitePostOption) {
    setPickedPostId(String(picked.id));
    setTitle(picked.title || '');
    setSummary(cleanPostExcerpt(picked.excerpt));
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const linkedStore = resolveStoreForPost(picked);
    if (linkedStore) {
      setPickedStoreId(String(linkedStore.id));
    } else if (picked.storeId) {
      setPickedStoreId(String(picked.storeId));
    }
    if (linkedStore?.slug) {
      setLinkUrl(`${origin}/r/${linkedStore.slug}`);
    } else {
      setLinkUrl(picked.slug ? `${origin}/posts/${picked.slug}` : '');
    }
    if (picked.featuredImage) {
      setMediaUrlsText(picked.featuredImage);
      rememberTrayUrl(picked.featuredImage, false);
    }
    notify(
      isVi
        ? `Đã điền sẵn bài "${picked.title}"${linkedStore?.slug ? ` (Link Smart Bridge /r/${linkedStore.slug} → Partner)` : ''} — bấm "AI Tạo Bài & Ảnh" rồi kiểm tra trước khi đăng!`
        : `Loaded "${picked.title}" — click "AI Generate Post & Image", review, then publish!`
    );
  }

  function pickStore(storeIdStr: string) {
    setPickedStoreId(storeIdStr);
    const st = siteStores.find((s) => String(s.id) === storeIdStr);
    if (!st) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    if (!pickedPostId) {
      setTitle(`${st.name} Honest Review`);
      setLinkUrl(st.slug ? `${origin}/r/${st.slug}` : st.afWebsite || '');
      if (st.logo && parseMediaList().length === 0) {
        setMediaUrlsText(st.logo);
        rememberTrayUrl(st.logo, false);
      }
    }
    notify(
      isVi
        ? `Đã chọn Brand "${st.name}" (Link Smart Bridge /r/${st.slug} → Partner + S2S Tracking)!`
        : `Selected Brand "${st.name}" (Smart Bridge /r/${st.slug} → Partner + S2S Tracking)!`
    );
  }

  function toggleSlotChip(slot: string) {
    setSelectedSlots((prev) => {
      const exists = prev.includes(slot);
      const next = exists ? prev.filter((s) => s !== slot) : [...prev, slot].sort();
      return next.length > 0 ? next : [slot];
    });
  }

  /**
   * Smart Auto-Slot Scheduler:
   * Picks upcoming slots from selectedSlots; if a slot today has already passed
   * OR collides (±30m) with an existing scheduled post, automatically rolls to the
   * exact same slot on the next available day.
   */
  function computeAutoScheduleSlots(count: number): Date[] {
    const activeSlots = (selectedSlots.length > 0 ? selectedSlots : queueSlots).slice().sort();
    if (activeSlots.length === 0 || count <= 0) return [];

    const nowMs = Date.now();
    const minFutureMs = nowMs + 3 * 60_000;
    const occupiedMs: number[] = posts
      .filter((row) => row.post.status === SocialPostStatus.SCHEDULED && row.post.scheduledAt)
      .map((row) => new Date(row.post.scheduledAt!).getTime())
      .filter((ms) => !Number.isNaN(ms) && ms > nowMs - 60 * 60_000);

    const results: Date[] = [];
    const base = new Date();
    base.setSeconds(0, 0);

    for (let dayOffset = 0; dayOffset < 60 && results.length < count; dayOffset++) {
      for (const slot of activeSlots) {
        if (results.length >= count) break;
        const [hh, mm] = slot.split(':').map((n) => Number(n));
        if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
        const candidate = new Date(base);
        candidate.setDate(base.getDate() + dayOffset);
        candidate.setHours(hh, mm, 0, 0);
        const candMs = candidate.getTime();
        if (candMs < minFutureMs) continue;
        const hasCollision = occupiedMs.some((occ) => Math.abs(occ - candMs) < 30 * 60_000);
        if (hasCollision) continue;
        results.push(candidate);
        occupiedMs.push(candMs);
      }
    }
    return results;
  }

  function formatSmartSlotLabel(d: Date): string {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((dStart - todayStart) / 86_400_000);
    const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (diffDays === 0) return `${hhmm} ${isVi ? 'Hôm nay' : 'Today'}`;
    if (diffDays === 1) return `${hhmm} ${isVi ? 'Ngày mai' : 'Tomorrow'}`;
    return `${hhmm} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function pickSitePost(postIdStr: string) {
    const picked = sitePosts.find((p) => String(p.id) === postIdStr);
    if (!picked) return;
    applyPickedPost(picked);
  }

  // Upgrade /posts/{slug} -> Smart Bridge /r/{storeSlug} & sync Brand selector once siteStores finishes loading
  useEffect(() => {
    if (!pickedPostId || siteStores.length === 0) return;
    const picked = sitePosts.find((p) => String(p.id) === pickedPostId);
    if (!picked) return;
    const linkedStore = resolveStoreForPost(picked);
    if (!linkedStore) return;
    if (!pickedStoreId) {
      setPickedStoreId(String(linkedStore.id));
    }
    if (linkedStore.slug && linkUrl.includes('/posts/') && typeof window !== 'undefined') {
      setLinkUrl(`${window.location.origin}/r/${linkedStore.slug}`);
    }
  }, [pickedPostId, pickedStoreId, siteStores, sitePosts, linkUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qPostId = params.get('postId');
    if (!qPostId) return;
    const found = sitePosts.find((p) => String(p.id) === qPostId);
    if (found) {
      setTab(SocialTab.COMPOSE);
      applyPickedPost(found);
    } else if (sitePosts.length > 0) {
      apiClient
        .get(API_ENDPOINTS.ADMIN.POST_DETAIL(qPostId))
        .then((res) => {
          const d = res.data?.data;
          if (d?.id) {
            setTab(SocialTab.COMPOSE);
            applyPickedPost({
              id: d.id,
              title: d.title || '',
              slug: d.slug || '',
              excerpt: d.excerpt || '',
              featuredImage: d.featuredImage || '',
              storeId: d.storeId ?? undefined,
            });
          }
        })
        .catch(() => {});
    }
  }, [sitePosts]);

  function getMissingMediaPlatforms(): string[] {
    const hasShared = parseMediaList().length > 0;
    const selectedChannels = activeReadyChannels.filter((c) => selectedIds.includes(c.id));
    const missing = new Set<string>();
    for (const ch of selectedChannels) {
      const plat = (ch.platform || '').toLowerCase();
      if (!isMediaRequiredPlatform(plat)) continue;
      const hasCustom = (platformMedia[plat] || []).length > 0;
      if (!hasShared && !hasCustom) {
        missing.add(plat.toUpperCase());
      }
    }
    return Array.from(missing);
  }

  function getActiveTargetPlatforms(): string[] {
    const selectedPlats = Array.from(
      new Set(
        activeReadyChannels
          .filter((c) => selectedIds.includes(c.id))
          .map((c) => (c.platform || '').toLowerCase())
          .filter((p) => p && !disabledPhones.includes(p))
      )
    );
    return selectedPlats.length > 0 ? selectedPlats : ['facebook', 'instagram', 'threads', 'tiktok'];
  }

  async function generate4Tones() {
    const pickedStore = pickedStoreId ? siteStores.find((s) => String(s.id) === pickedStoreId) : undefined;
    const effectiveTitle = title.trim() || (pickedStore ? `${pickedStore.name} Honest Review` : '');
    if (!effectiveTitle) {
      notify(isVi ? 'Chọn Brand hoặc bài viết trước khi bấm AI Tạo Bài & Ảnh.' : 'Pick a brand or article first.', 'err');
      return;
    }
    if (!title.trim()) setTitle(effectiveTitle);

    const targetPlatforms = getActiveTargetPlatforms();
    const currentMedia = parseMediaList();
    const hasOnlyBrandLogo =
      currentMedia.length === 1 &&
      Boolean(pickedStore?.logo && currentMedia[0] === pickedStore.logo);
    const shouldAutoGenImage =
      autoGenImageWithDraft &&
      mediaType === SocialMediaType.IMAGE &&
      (currentMedia.length === 0 || hasOnlyBrandLogo);

    setGenerating(true);
    try {
      const effectivePostCount = publishMode === SocialPublishMode.NOW ? 1 : Math.max(1, batchPostCount);
      const toneCycle = [
        tonePreset,
        SocialTonePreset.REVIEW_HONEST,
        SocialTonePreset.STORY,
        SocialTonePreset.DEAL_ALERT,
      ];

      const captionPromises = Array.from({ length: effectivePostCount }, (_, idx) => {
        const postTone = idx === 0 ? tonePreset : toneCycle[idx % toneCycle.length];
        const variationBrief =
          effectivePostCount > 1
            ? [
                campaignBrief,
                `[Post #${idx + 1} of ${effectivePostCount} — write a fresh, distinct angle & hook different from other posts in this series]`,
              ]
                .filter(Boolean)
                .join(' ')
            : campaignBrief;
        return apiClient.post(
          API_ENDPOINTS.ADMIN.SOCIAL_GENERATE_CAPTIONS,
          {
            title: effectiveTitle,
            summary,
            linkUrl,
            tonePreset: postTone,
            language: socialLang,
            hookStyle,
            brief: variationBrief,
            platforms: targetPlatforms,
          },
          { timeout: 60000 }
        );
      });

      const imagePromise = shouldAutoGenImage
        ? (async () => {
            let prefStyle = 'EDITORIAL';
            let prefMood = 'BRIGHT';
            if (typeof window !== 'undefined') {
              try {
                const saved = JSON.parse(localStorage.getItem(AI_IMAGE_STYLE_PREF_KEY) || '{}');
                if (typeof saved.style === 'string' && saved.style) prefStyle = saved.style;
                if (typeof saved.mood === 'string' && saved.mood) prefMood = saved.mood;
              } catch {}
            }
            const imgSize =
              selectedIds.length > 0 &&
              selectedIds.every((id) => {
                const ch = channels.find((c) => c.id === id);
                return (ch?.platform || '').toLowerCase().includes('tiktok');
              })
                ? '1024x1536'
                : '1024x1024';
            const brief = [
              effectiveTitle,
              pickedStore?.name ? `Brand: ${pickedStore.name}` : '',
              summary ? summary.slice(0, 220) : '',
            ]
              .filter(Boolean)
              .join(' — ');

            // For AD_DESIGN, auto-extract real Brand/Badge/Headline/3-USP/CTA text so AI NEVER renders blank placeholder boxes!
            let adOverlayText = '';
            if (prefStyle === 'AD_DESIGN') {
              const brandLabel = pickedStore?.name || effectiveTitle.split(/[:\-—|]/)[0]?.trim() || 'FEATURED BRAND';
              let bpBadge = 'INDEPENDENT REVIEW';
              let bpH1 = `${brandLabel.toUpperCase()} REVIEW`;
              let bpH2 = 'IS IT WORTH BUYING?';
              let bpSub = 'Real Testing • Key Features • Honest Verdict';
              let bpCta = 'READ THE FULL REVIEW →';
              const scanTarget = linkUrl?.trim() || '';
              if (scanTarget && /^https?:\/\//i.test(scanTarget)) {
                try {
                  const bpRes = await apiClient.post(
                    API_ENDPOINTS.ADMIN.AI_EXTRACT_AD_BLUEPRINT,
                    { url: scanTarget, brandName: brandLabel, title: effectiveTitle },
                    { timeout: 15000 }
                  );
                  const bp = bpRes.data?.data;
                  if (bp) {
                    if (bp.badgeText) bpBadge = String(bp.badgeText);
                    if (bp.headlineLine1) bpH1 = String(bp.headlineLine1);
                    if (bp.headlineLine2) bpH2 = String(bp.headlineLine2);
                    if (bp.subline) bpSub = String(bp.subline);
                    if (bp.ctaText) bpCta = String(bp.ctaText);
                  }
                } catch {}
              }
              adOverlayText = `Brand: ${brandLabel} | Badge: ${bpBadge} | Headline: ${bpH1} — ${bpH2} | 3 USPs: ${bpSub} | CTA Button: ${bpCta}`;
            }

            let finalPrompt = brief;
            try {
              const enh = await apiClient.post(
                API_ENDPOINTS.ADMIN.AI_ENHANCE_IMAGE_PROMPT,
                {
                  idea: brief,
                  style: prefStyle,
                  mood: prefMood,
                  size: imgSize,
                  overlayText: adOverlayText,
                },
                { timeout: 30000 }
              );
              const ep = enh.data?.data?.enhancedPrompt;
              if (typeof ep === 'string' && ep.trim()) finalPrompt = ep.trim();
            } catch {}
            const imgRes = await apiClient.post(
              API_ENDPOINTS.ADMIN.AI_GENERATE_IMAGE,
              {
                prompt: finalPrompt,
                size: imgSize,
                style: prefStyle,
                mood: prefMood,
                overlayText: adOverlayText,
                slugHint: effectiveTitle.slice(0, 60),
              },
              { timeout: 90000 }
            );
            return imgRes.data?.data as { imageUrl?: string; creditsCharged?: number } | undefined;
          })()
        : Promise.resolve(undefined);

      const [capResults, imgResult] = await Promise.all([
        Promise.allSettled(captionPromises),
        imagePromise.then(
          (value) => ({ status: 'fulfilled' as const, value }),
          (reason) => ({ status: 'rejected' as const, reason })
        ),
      ]);

      let totalCr = 0;
      const cleanSum = cleanPostExcerpt(summary);
      const fallbackCaption = cleanSum ? `${effectiveTitle}\n\n${cleanSum}` : effectiveTitle;

      const builtDrafts = capResults.map((res, idx) => {
        const postTone = idx === 0 ? tonePreset : toneCycle[idx % toneCycle.length];
        const map: Record<string, string> = {};
        let fc = firstComment;
        if (res.status === 'fulfilled') {
          const d = res.value.data?.data ?? {};
          for (const plat of targetPlatforms) {
            if (typeof d[plat] === 'string' && d[plat].trim()) {
              map[plat] = d[plat];
            }
          }
          if (d.first_comment) fc = d.first_comment;
          if (d.creditsCharged) totalCr += Number(d.creditsCharged) || 0;
        } else {
          for (const p of targetPlatforms) map[p] = fallbackCaption;
        }
        return {
          index: idx,
          selected: true,
          tonePreset: postTone,
          captions: map,
          firstComment: fc,
        };
      });

      if (builtDrafts.length > 0) {
        const firstDraft = builtDrafts[0];
        setCaptions((prev) => {
          const next = { ...prev };
          for (const plat of targetPlatforms) {
            if (firstDraft.captions[plat]) {
              next[plat] = firstDraft.captions[plat];
              for (const ch of activeReadyChannels) {
                if ((ch.platform || '').toLowerCase() === plat) {
                  delete next[`ch:${ch.id}`];
                }
              }
            }
          }
          return next;
        });
        if (firstDraft.firstComment) setFirstComment(firstDraft.firstComment);
      }

      if (effectivePostCount > 1) {
        setBatchDrafts(builtDrafts);
      } else {
        setBatchDrafts([]);
      }

      let imgNote = '';
      if (shouldAutoGenImage) {
        if (imgResult.status === 'fulfilled' && imgResult.value?.imageUrl) {
          const newUrl = imgResult.value.imageUrl;
          // Auto-select the newly generated image as the active green-checked media, while preserving previous versions in the tray
          setMediaUrlsText(newUrl);
          rememberTrayUrl(newUrl, false);
          if (imgResult.value.creditsCharged) totalCr += Number(imgResult.value.creditsCharged) || 0;
          imgNote = isVi ? ' + đã tự tạo ảnh AI 1:1' : ' + AI image generated';
        } else {
          imgNote = isVi ? ' (bỏ qua ảnh AI do lỗi/hết credit — giữ nguyên bài viết)' : ' (AI image skipped — captions ready)';
        }
      }

      const crText = totalCr > 0 ? ` (${totalCr} cr)` : '';
      notify(
        isVi
          ? `Đã tạo bài cho ${targetPlatforms.length} nền tảng${imgNote}${crText} — kiểm tra trên điện thoại rồi bấm Đăng!`
          : `Generated copy for ${targetPlatforms.length} platform(s)${imgNote}${crText} — review on phone preview then Publish!`
      );
    } finally {
      setGenerating(false);
    }
  }

  async function regenerateSinglePlatform(plat: string, targetKey?: string, displayLabel?: string) {
    if (!title.trim()) {
      notify(isVi ? 'Nhập tiêu đề trước khi viết lại.' : 'Enter a title before rewriting.', 'err');
      return;
    }
    const keyToSave = targetKey || plat;
    const label = displayLabel || plat.toUpperCase();
    setRegeneratingPlat(keyToSave);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_GENERATE_CAPTIONS, {
        title,
        summary,
        linkUrl,
        tonePreset,
        language: socialLang,
        hookStyle,
        brief: campaignBrief ? `${campaignBrief} (Create a fresh alternative hook)` : 'Create a fresh, sharper alternative hook.',
        platforms: [plat],
      }, { timeout: 60000 });
      const d = res.data?.data ?? {};
      if (typeof d[plat] === 'string' && d[plat].trim()) {
        setCaptions((prev) => ({ ...prev, [keyToSave]: d[plat] }));
        notify(
          isVi
            ? `Đã viết lại Hook mới riêng cho ${label}!`
            : `Rewrote fresh hook for ${label}!`
        );
      }
    } catch {
      notify(isVi ? `Không thể viết lại cho ${label}.` : `Failed to rewrite ${label}.`, 'err');
    } finally {
      setRegeneratingPlat(null);
    }
  }

  async function submitSocialFeedbackRevise() {
    if (!fbReviseText.trim() && fbReviseTags.length === 0) {
      notify(isVi ? 'Vui lòng chọn ít nhất 1 lỗi hoặc nhập yêu cầu chỉnh sửa.' : 'Select a reason or enter revision feedback.', 'err');
      return;
    }
    const targetPlatforms =
      fbReviseScope === 'SINGLE_PLATFORM' ? [fbRevisePlatform] : getActiveTargetPlatforms();
    setFbRevising(true);
    try {
      const res = await apiClient.post(
        API_ENDPOINTS.ADMIN.SOCIAL_FEEDBACK_REVISE,
        {
          scope: fbReviseScope,
          platforms: targetPlatforms,
          reviseTarget: fbReviseTarget,
          feedbackText: fbReviseText.trim(),
          reasonTags: fbReviseTags,
          currentCaptions: captions,
          title,
          summary,
          linkUrl,
          tonePreset,
          language: socialLang,
          hookStyle,
          currentImagePrompt: title || summary,
          imageSize:
            fbReviseScope === 'SINGLE_PLATFORM' && (fbRevisePlatform === 'tiktok' || fbRevisePlatform === 'pinterest')
              ? '1024x1536'
              : '1024x1024',
          imageStyle: 'AD_DESIGN',
        },
        { timeout: 110000 }
      );
      const d = res.data?.data ?? {};
      if (d.captions && typeof d.captions === 'object') {
        setCaptions((prev) => {
          const next = { ...prev };
          for (const plat of targetPlatforms) {
            if (typeof d.captions[plat] === 'string' && d.captions[plat].trim()) {
              next[plat] = d.captions[plat];
            }
          }
          return next;
        });
        if (typeof d.captions.first_comment === 'string' && d.captions.first_comment.trim()) {
          setFirstComment(d.captions.first_comment);
        }
      }
      if (d.image?.imageUrl) {
        if (fbReviseScope === 'SINGLE_PLATFORM') {
          setPlatformMedia((prev) => ({ ...prev, [fbRevisePlatform]: [d.image.imageUrl] }));
        } else {
          setMediaUrlsText(d.image.imageUrl);
        }
      }
      setFbReviseText('');
      setFbReviseTags([]);
      setFbReviseOpen(false);
      notify(
        fbReviseScope === 'SINGLE_PLATFORM'
          ? (isVi ? `Đã chỉnh sửa lại ${fbReviseTarget} cho riêng ${fbRevisePlatform.toUpperCase()}!` : `Revised ${fbReviseTarget} for ${fbRevisePlatform.toUpperCase()}!`)
          : (isVi ? `Đã chỉnh sửa lại ${fbReviseTarget} cho toàn bộ ${targetPlatforms.length} nền tảng!` : `Revised ${fbReviseTarget} for all ${targetPlatforms.length} platforms!`)
      );
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(errMsg || (isVi ? 'Chỉnh sửa theo Feedback thất bại.' : 'Feedback revision failed.'), 'err');
    } finally {
      setFbRevising(false);
    }
  }

  function scheduleAutoLinkRefresh() {
    [6000, 15000].forEach((ms) => {
      setTimeout(async () => {
        try {
          await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POSTS_SYNC_STATUS);
          await loadAll();
        } catch {
          // Best-effort background link refresh
        }
      }, ms);
    });
  }

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    const effectiveChannelIds = selectedIds.filter((id) => {
      const ch = activeReadyChannels.find((c) => c.id === id);
      if (!ch) return false;
      return !disabledPhones.includes((ch.platform || '').toLowerCase());
    });
    if (effectiveChannelIds.length === 0) {
      notify(t('Please select at least 1 active social channel first.'), 'err');
      return;
    }
    if (publishMode !== SocialPublishMode.DRAFT) {
      const missingMedia = getMissingMediaPlatforms().filter(
        (p) => !disabledPhones.includes(p.toLowerCase())
      );
      if (missingMedia.length > 0) {
        notify(
          isVi
            ? `Thiếu ảnh/video bắt buộc cho: ${missingMedia.join(', ')}. Vui lòng chọn ảnh chung hoặc ảnh riêng cho các kênh này trước khi đăng!`
            : `Media is required for: ${missingMedia.join(', ')}. Please attach shared or per-platform media before publishing!`,
          'err'
        );
        return;
      }
    }
    const totalRequested = publishMode === SocialPublishMode.NOW ? 1 : Math.max(1, batchPostCount);
    const activeBatchDrafts =
      totalRequested > 1 && batchDrafts.length > 0
        ? batchDrafts.slice(0, totalRequested).filter((d) => d.selected)
        : null;

    if (activeBatchDrafts && activeBatchDrafts.length === 0) {
      notify(
        isVi
          ? 'Bạn đang bỏ chọn tất cả các bài — hãy tích chọn ít nhất 1 bài trước khi Xuất bản!'
          : 'All posts are unchecked — select at least 1 post to publish!',
        'err'
      );
      return;
    }

    setPublishing(true);
    try {
      const totalToCreate = activeBatchDrafts ? activeBatchDrafts.length : totalRequested;
      const plannedDates =
        publishMode === SocialPublishMode.QUEUE || publishMode === SocialPublishMode.SCHEDULE
          ? computeAutoScheduleSlots(totalToCreate)
          : [];
      const toneCycle = [tonePreset, SocialTonePreset.REVIEW_HONEST, SocialTonePreset.DEAL_ALERT, SocialTonePreset.STORY];

      for (let i = 0; i < totalToCreate; i++) {
        const draftItem = activeBatchDrafts ? activeBatchDrafts[i] : null;
        const postCaptions = draftItem ? draftItem.captions : captions;
        const postFirstComment = draftItem ? draftItem.firstComment : firstComment;
        const postTone = draftItem ? draftItem.tonePreset : (i === 0 ? tonePreset : toneCycle[i % toneCycle.length]);
        const slotDate = plannedDates[i];
        const useExplicitSchedule = Boolean(slotDate) && (publishMode === SocialPublishMode.QUEUE || publishMode === SocialPublishMode.SCHEDULE);
        await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POSTS, {
          sourceType: SocialSourceType.MANUAL,
          baseCaption: postCaptions.facebook || Object.values(postCaptions).find((v) => v?.trim()) || title,
          tonePreset: postTone,
          firstComment: postFirstComment,
          firstCommentDelayMinutes: firstCommentDelay,
          threadParts: threadParts.filter((s) => s.trim()),
          mediaType,
          mediaUrls: parseMediaList(),
          linkUrl,
          publishMode: useExplicitSchedule ? SocialPublishMode.SCHEDULE : publishMode,
          scheduledAt: useExplicitSchedule ? slotDate.toISOString() : null,
          usePostizSlot: !useExplicitSchedule && usePostizSlot,
          evergreenEnabled,
          evergreenIntervalDays: evergreenDays,
          channelIds: effectiveChannelIds,
          customCaptionsByPlatform: postCaptions,
          customMediaByPlatform: platformMedia,
        });
      }

      setTitle('');
      setSummary('');
      setBatchDrafts([]);
      notify(
        publishMode === SocialPublishMode.NOW
          ? isVi
            ? 'Đã gửi đăng bài! Link bài viết trên MXH sẽ tự hiện sau vài giây.'
            : 'Published! Live social post links will appear automatically in a few seconds.'
          : isVi
          ? `Đã tự động xếp lịch ${totalToCreate} bài vào các khung giờ trống không trùng lặp!`
          : `Scheduled ${totalToCreate} post(s) into non-overlapping slots!`
      );
      setTab(SocialTab.QUEUE);
      await loadAll();
      if (publishMode === SocialPublishMode.NOW) {
        scheduleAutoLinkRefresh();
      }
    } catch {
      notify(t('Failed to publish social post. Please try again.'), 'err');
    } finally {
      setPublishing(false);
    }
  }

  async function saveConnection(e: FormEvent) {
    e.preventDefault();
    const sorted = Array.from(new Set(queueSlots)).sort();
    await apiClient.put(API_ENDPOINTS.ADMIN.SOCIAL_CONNECTION, {
      apiBaseUrl,
      apiKey: apiKey || null,
      defaultTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      queueTimeSlots: sorted.length > 0 ? sorted : DEFAULT_QUEUE_SLOTS,
    });
    setApiKey('');
    notify(isVi ? `Đã lưu ${sorted.length} khung giờ vàng thành công!` : `Saved ${sorted.length} peak slots!`);
    await loadAll();
  }

  async function syncChannels() {
    setSyncing(true);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_CHANNELS_SYNC);
      notify(isVi ? 'Đã đồng bộ danh sách kênh mới nhất từ Postiz (tự cập nhật kênh đã gỡ)!' : 'Postiz channels synced successfully!');
      await loadAll();
    } catch {
      notify(t('Sync failed — verify Postiz API URL & API Key.'), 'err');
    } finally {
      setSyncing(false);
    }
  }

  async function handleAutoConnectPostiz(openDashboardAfter = false) {
    setAutoConnecting(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POSTIZ_AUTO_CONNECT, {}, { withCredentials: true });
      const data = res.data?.data ?? {};
      await loadAll();
      notify(
        isVi
          ? `Đã tự động kết nối Postiz (Workspace: ${data.organizationName || 'Default'} · ${data.syncedChannels ?? 0} kênh)!`
          : `Auto-connected Postiz (Workspace: ${data.organizationName || 'Default'} · ${data.syncedChannels ?? 0} channels)!`
      );
      if (openDashboardAfter) {
        pendingAutoSyncRef.current = true;
        const targetUrl = data.dashboardUrl || postizDashboardUrl;
        if (targetUrl) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify(msg || (isVi ? 'Tự động kết nối Postiz thất bại — kiểm tra kết nối Core Hub.' : 'Postiz auto-connect failed.'), 'err');
      if (openDashboardAfter && postizDashboardUrl) {
        pendingAutoSyncRef.current = true;
        window.open(postizDashboardUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setAutoConnecting(false);
    }
  }

  const postizDashboardUrl = (
    POSTIZ_PUBLIC_URL ||
    (apiBaseUrl && !apiBaseUrl.includes('shared-postiz')
      ? apiBaseUrl
          .replace(/\/api\/public\/v1\/?$/i, '')
          .replace(/^http:\/\/127\.0\.0\.1(?=[:/]|$)/i, 'http://localhost')
      : '')
  )
    .trim()
    .replace(/\/+$/, '');

  const advancedCount =
    (parseMediaList().length > 1 || mediaType === 'VIDEO' ? 1 : 0) +
    (threadParts.filter((s) => s.trim()).length > 0 ? 1 : 0) +
    (evergreenEnabled ? 1 : 0) +
    (usePostizSlot ? 1 : 0);

  const filteredChannels = channels.filter((ch) => {
    const isOn = (ch.active ?? true) && ch.status === SocialChannelStatus.ACTIVE;
    if (channelFilter === ChannelFilterMode.ACTIVE && !isOn) return false;
    if (channelFilter === ChannelFilterMode.INACTIVE && isOn) return false;
    if (channelPlatFilter !== 'ALL') {
      const p = (ch.platform || '').toLowerCase();
      if (!p.includes(channelPlatFilter)) return false;
    }
    if (channelSearch.trim()) {
      const q = channelSearch.trim().toLowerCase();
      const hay = `${ch.name || ''} ${ch.handle || ''} ${ch.platform || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {!embeddedSection && (
      <AdminPageHeader
        icon={Share2}
        title={isVi ? 'Mạng Xã Hội & Auto-Comment' : 'Social Hub & Auto-Comment'}
        description={
          isVi
            ? 'Kết nối trực tiếp đa App (Facebook, Instagram, Threads, TikTok), soạn bài AI, hẹn lịch khung giờ vàng & tự động trả lời bình luận.'
            : 'Direct Multi-App publishing (Facebook, Instagram, Threads, TikTok), AI captions, smart scheduling & keyword comment auto-reply.'
        }
      >
        <Link
          href="/admin/guide"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100 shadow-2xs"
        >
          <BookOpen size={14} className="text-amber-600" />
          {isVi ? 'Hướng dẫn Kết nối MXH' : 'Social Setup Guide'}
        </Link>
        <span className="px-3 py-1.5 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
          {t('Social Revenue')}: ${Number(overview?.totalRevenueUsd ?? 0).toFixed(2)}
        </span>
      </AdminPageHeader>
      )}

      {(overview?.expiredChannels ?? 0) > 0 && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} />
            <span>
              {isVi
                ? `Có ${overview?.expiredChannels} kênh bị hết hạn phiên đăng nhập OAuth — vào mục Quản lý Kênh để kết nối lại.`
                : `${overview?.expiredChannels} channel(s) have expired OAuth tokens — open Channels to reconnect.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab(SocialTab.SETTINGS)}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
          >
            {isVi ? 'Kiểm tra ngay →' : 'Fix now →'}
          </button>
        </div>
      )}

      {/* Framed Main 3-Tab Work-First Navigation Bar (hidden when embedded in unified Studio) */}
      {!embeddedSection && (
      <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              [SocialTab.COMPOSE, isVi ? '1. Soạn & Đăng bài' : '1. Compose & Publish', PenSquare],
              [SocialTab.QUEUE, isVi ? `2. Lịch đăng & Hiệu quả (${posts.length})` : `2. Queue & Analytics (${posts.length})`, CalendarClock],
              [SocialTab.SETTINGS, isVi ? `3. Kênh & Cài đặt (${activeReadyChannels.length}/${channels.length})` : `3. Channels & Settings (${activeReadyChannels.length}/${channels.length})`, Settings],
            ] as const
          ).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tab === k
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTab(tab === SocialTab.OVERVIEW ? SocialTab.COMPOSE : SocialTab.OVERVIEW)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
            tab === SocialTab.OVERVIEW
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
          }`}
          title={isVi ? 'Xem báo cáo tổng quan MXH' : 'View Social Overview'}
        >
          <LayoutDashboard size={13} /> {isVi ? 'Tổng quan' : 'Overview'}
        </button>
      </div>
      )}

      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.type === 'err' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* ==================== TAB 0: SOCIAL OVERVIEW ==================== */}
      {tab === SocialTab.OVERVIEW && (() => {
        const scheduledCount = posts.filter(
          (row) => row.post.status === SocialPostStatus.SCHEDULED || row.post.status === SocialPostStatus.DRAFT
        ).length;
        const publishedCount = posts.filter((row) => row.post.status === SocialPostStatus.PUBLISHED).length;
        const failedOrPartialCount = posts.filter(
          (row) => row.post.status === SocialPostStatus.FAILED || row.post.status === SocialPostStatus.PARTIAL
        ).length;
        const isPostizConnected = Boolean(apiBaseUrl) || channels.length > 0;

        return (
          <div className="space-y-5">
            {!isPostizConnected && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                  <span>
                    {isVi
                      ? 'Chưa kết nối kênh mạng xã hội nào.'
                      : 'No social channels connected yet.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab(SocialTab.SETTINGS)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 cursor-pointer"
                >
                  {isVi ? 'Kết nối ngay →' : 'Connect now →'}
                </button>
              </div>
            )}

            {/* 4 Prominent KPI Cards with Large Circular Icons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
                <div className="min-w-0">
                  <div className="text-3xl font-black text-blue-600 leading-none">{posts.length}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Bài trong 30 ngày' : 'Posts (30 Days)'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <FileText size={22} />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
                <div className="min-w-0">
                  <div className="text-3xl font-black text-cyan-600 leading-none">{scheduledCount}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Đang chờ / Đã lên lịch' : 'Pending / Scheduled'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-cyan-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Clock size={22} />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs">
                <div className="min-w-0">
                  <div className="text-3xl font-black text-emerald-600 leading-none">{publishedCount}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Đã đăng thành công' : 'Published'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <CheckCircle2 size={22} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPostStatusFilter(SocialPostStatus.FAILED);
                  setTab(SocialTab.QUEUE);
                }}
                className="text-left bg-white border border-slate-200 hover:border-rose-300 rounded-2xl p-5 flex items-center justify-between gap-4 shadow-2xs transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-3xl font-black text-rose-600 leading-none">{failedOrPartialCount}</div>
                  <div className="text-xs font-bold text-slate-700 mt-2">
                    {isVi ? 'Lỗi / Cần đối soát' : 'Failed / Needs Review'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <AlertTriangle size={22} />
                </div>
              </button>
            </div>

            {/* 70% / 30% Two-Column Dashboard Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 70%: Recent Social Activity */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                    <Clock size={15} className="text-brand-primary" />
                    {isVi ? 'Hoạt động gần đây' : 'Recent Social Activity'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPostStatusFilter('ALL');
                      setTab(SocialTab.QUEUE);
                    }}
                    className="text-xs font-bold text-brand-primary hover:underline cursor-pointer"
                  >
                    {isVi ? 'Xem toàn bộ' : 'View all'}
                  </button>
                </div>

                {posts.length === 0 ? (
                  <div className="p-10 text-center flex flex-col items-center justify-center gap-3 flex-1">
                    <CalendarClock size={34} className="text-slate-300" />
                    <div className="text-xs text-slate-500">
                      {isVi ? 'Chưa có bài đăng mạng xã hội nào được ghi nhận.' : 'No social posts recorded yet.'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab(SocialTab.COMPOSE)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer"
                    >
                      <PenSquare size={14} /> {isVi ? 'Tạo bài đăng đầu tiên' : 'Create First Post'}
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50/80 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-4 text-left">{isVi ? 'Nội dung bài đăng' : 'Post Caption'}</th>
                          <th className="py-2.5 px-3 text-left">{isVi ? 'Kênh MXH' : 'Channels'}</th>
                          <th className="py-2.5 px-3 text-left">{isVi ? 'Trạng thái' : 'Status'}</th>
                          <th className="py-2.5 px-4 text-right">{isVi ? 'Chi tiết' : 'Inspect'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {posts.slice(0, 6).map((item) => (
                          <tr key={item.post.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-4 max-w-xs">
                              <div className="font-bold text-slate-900 truncate">
                                {item.post.baseCaption || `#${item.post.id}`}
                              </div>
                              {item.post.createdAt && (
                                <div className="text-[10px] text-slate-400">
                                  {new Date(item.post.createdAt).toLocaleString()}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1">
                                {item.targets.slice(0, 4).map((tg) => {
                                  const meta = getPlatformMeta(tg.platform);
                                  return (
                                    <span
                                      key={tg.id}
                                      className={`px-1.5 py-0.5 rounded text-[9px] font-black ${meta.badgeBg}`}
                                    >
                                      {meta.short}
                                    </span>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  item.post.status === SocialPostStatus.PUBLISHED
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : item.post.status === SocialPostStatus.FAILED || item.post.status === SocialPostStatus.PARTIAL
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                                }`}
                              >
                                {item.post.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setDetailItem(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-[10px] font-bold cursor-pointer"
                              >
                                <Eye size={11} /> {isVi ? 'Xem' : 'View'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right 30%: Postiz System Status */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between gap-4">
                <div className="space-y-3.5">
                  <div className="text-xs font-black text-slate-800 border-b border-slate-100 pb-2.5">
                    {isVi ? 'Trạng thái hệ thống' : 'System Status'}
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Kết nối MXH' : 'Social API'}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          isPostizConnected
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {isPostizConnected ? (isVi ? 'Đã kết nối' : 'Connected') : isVi ? 'Chưa kết nối' : 'Disconnected'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Kênh khả dụng' : 'Active Channels'}</span>
                      <span className="font-black text-slate-800">
                        {activeReadyChannels.length} / {channels.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Khung giờ vàng' : 'Queue Slots'}</span>
                      <span className="font-bold text-slate-700">{queueSlots.length} {isVi ? 'khung/ngày' : 'slots/day'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">{isVi ? 'Lượt Click / Doanh thu' : 'Clicks / Revenue'}</span>
                      <span className="font-mono font-black text-emerald-700">
                        {overview?.totalClicks ?? 0} · ${Number(overview?.totalRevenueUsd ?? 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTab(SocialTab.SETTINGS)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-brand-primary text-brand-primary hover:bg-brand-primary/5 cursor-pointer"
                  >
                    <Settings size={14} /> {isVi ? 'Quản lý kênh' : 'Manage Channels'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab(SocialTab.COMPOSE)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90 cursor-pointer"
                  >
                    <PenSquare size={14} /> {isVi ? 'Soạn & Đăng bài mới' : 'Compose New Post'}
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Compact Strip: Active Channels & Peak Queue Slots */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-2 min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    {isVi ? 'Kênh MXH đang bật' : 'Active Connected Channels'}
                  </div>
                  {activeReadyChannels.length === 0 ? (
                    <div className="text-xs text-slate-500">
                      {isVi ? 'Chưa có kênh nào đang bật.' : 'No active channels yet.'}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {activeReadyChannels.map((ch) => {
                        const meta = getPlatformMeta(ch.platform);
                        return (
                          <span
                            key={ch.id}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800"
                          >
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${meta.badgeBg}`}>
                              {meta.short}
                            </span>
                            <span className="truncate max-w-40">{ch.name}</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setTab(SocialTab.SETTINGS)}
                  className="text-xs font-bold text-brand-primary hover:underline shrink-0 cursor-pointer"
                >
                  {isVi ? '+ Thêm / Đồng bộ kênh' : '+ Add / Sync channels'}
                </button>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    {isVi ? 'Khung giờ vàng hôm nay' : 'Today Peak Queue Slots'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab(SocialTab.SETTINGS)}
                    className="text-[11px] font-bold text-brand-primary hover:underline cursor-pointer"
                  >
                    {isVi ? 'Chỉnh sửa' : 'Edit'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {queueSlots.map((slot) => (
                    <span
                      key={slot}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-mono text-xs font-black"
                    >
                      <Clock size={11} /> {slot}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== TAB 1: SMART COMPOSE (3-STEP 2-COLUMN WORKFLOW) ==================== */}
      {tab === SocialTab.COMPOSE && (() => {
        const hasDraftContent = Object.values(captions).some((v) => v && v.trim().length > 0);
        const step1Done = Boolean(title.trim() || hasDraftContent);
        const missingMediaPlats = getMissingMediaPlatforms();
        const hasAnyMedia =
          parseMediaList().length > 0 ||
          Object.values(platformMedia).some((arr) => Array.isArray(arr) && arr.length > 0);
        const step2Done = hasAnyMedia && missingMediaPlats.length === 0;
        const step3Ready = selectedIds.length > 0 && step1Done && missingMediaPlats.length === 0;

        return (
        <form onSubmit={handlePublish} className="space-y-4">
          {/* 1-Line Guided Flow Stepper (① -> ② -> ③) */}
          <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
              <div className={`inline-flex items-center gap-1.5 font-black ${step1Done ? 'text-emerald-700' : 'text-indigo-700'}`}>
                <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${step1Done ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'}`}>
                  {step1Done ? '✓' : '1'}
                </span>
                <span>{isVi ? 'Chọn bài & Viết AI' : '1. Pick & Draft AI'}</span>
              </div>
              <span className="text-slate-300">→</span>
              <div className={`inline-flex items-center gap-1.5 font-black ${step2Done ? 'text-emerald-700' : 'text-slate-700'}`}>
                <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${step2Done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
                  {step2Done ? '✓' : '2'}
                </span>
                <span>{isVi ? 'Ảnh / Video' : '2. Media'}</span>
                {missingMediaPlats.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9.5px] font-black">
                    {isVi ? `Cần cho ${missingMediaPlats.join(', ')}` : `Needed: ${missingMediaPlats.join(', ')}`}
                  </span>
                )}
              </div>
              <span className="text-slate-300">→</span>
              <div className={`inline-flex items-center gap-1.5 font-black ${step3Ready ? 'text-emerald-700' : 'text-slate-500'}`}>
                <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${step3Ready ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                  3
                </span>
                <span>{isVi ? 'Lên lịch & Đăng' : '3. Schedule & Publish'}</span>
              </div>
            </div>

            {step3Ready && (
              <button
                type="submit"
                disabled={publishing}
                className="h-8 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Send size={12} />
                {publishing
                  ? isVi ? 'Đang gửi...' : 'Publishing...'
                  : publishMode === SocialPublishMode.NOW
                    ? isVi ? `Đăng ngay (${selectedIds.length} kênh)` : `Publish Now (${selectedIds.length})`
                    : publishMode === SocialPublishMode.DRAFT
                      ? isVi ? 'Lưu nháp' : 'Save Draft'
                      : isVi ? `Lên lịch (${selectedIds.length} kênh)` : `Schedule (${selectedIds.length})`}
              </button>
            )}
          </div>

          {/* STACKED TOP-TO-BOTTOM WORKSPACE: Clean 3-Step Form on Top -> Realistic Phones Below */}
          <div className="space-y-4">
          <div className="space-y-4">

          {/* Step 1A: Compact Channel Picker */}
          {activeReadyChannels.length === 0 ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong>{isVi ? 'Chưa có kênh MXH nào đang bật.' : 'No active social channels yet.'}</strong>{' '}
                {isVi
                  ? 'Vào mục Kết nối Mạng Xã Hội để kết nối Facebook, Instagram, Threads hoặc TikTok.'
                  : 'Open Social Channels to connect Facebook, Instagram, Threads, or TikTok.'}
              </div>
              <button
                type="button"
                onClick={() => setTab(SocialTab.SETTINGS)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold cursor-pointer"
              >
                {isVi ? 'Kết nối kênh →' : 'Manage Channels →'}
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase text-slate-500">
                  {isVi
                    ? `Kênh đăng (${selectedIds.length}/${activeReadyChannels.length})`
                    : `Channels (${selectedIds.length}/${activeReadyChannels.length})`}
                </span>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(activeReadyChannels.map((c) => c.id))}
                    className="font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    {isVi ? 'Chọn hết' : 'All'}
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="font-bold text-slate-500 hover:underline cursor-pointer"
                  >
                    {isVi ? 'Bỏ chọn' : 'Clear'}
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setTab(SocialTab.SETTINGS)}
                    className="font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {isVi ? '+ Kênh' : '+ Add'}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeReadyChannels.map((ch) => {
                  const isSelected = selectedIds.includes(ch.id);
                  const meta = getPlatformMeta(ch.platform);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChannelSelection(ch.id)}
                      title={ch.handle ? `${ch.name} (${ch.handle})` : ch.name}
                      className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-400 shadow-2xs'
                          : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black ${meta.badgeBg}`}>
                        <SocialBrandLogo platform={ch.platform} size={9} />
                        {meta.short}
                      </span>
                      <span>{ch.name}</span>
                      {ch.handle && !ch.name.includes(ch.handle) && (
                        <span className="text-[10px] opacity-65 font-mono">{ch.handle}</span>
                      )}
                      {isSelected && <CheckCircle2 size={12} className="text-emerald-600" />}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const pickedList = activeReadyChannels.filter((c) => selectedIds.includes(c.id));
                const ttCount = pickedList.filter((c) => (c.platform || '').toLowerCase().includes('tiktok')).length;
                const needsPublicHttps = pickedList.some((c) => {
                  const p = (c.platform || '').toLowerCase();
                  return p.includes('instagram') || p.includes('threads') || p.includes('tiktok');
                });
                const hasLocalMedia = parseMediaList().some((u) => {
                  const low = u.toLowerCase();
                  return low.startsWith('http://') || low.includes('localhost') || low.includes('127.0.0.1');
                });
                if (ttCount < 2 && !(needsPublicHttps && hasLocalMedia)) return null;
                return (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                    {ttCount >= 2 && (
                      <div className="font-semibold">
                        ⚠️ {isVi
                          ? `Bạn đang chọn ${ttCount} kênh TikTok cho cùng 1 bài — TikTok kiểm tra trùng lặp nội dung rất gắt (dễ bị bóp view). Hệ thống sẽ tự giãn cách giờ gửi, nhưng khuyên nuôi mỗi nick TikTok 1 ngách riêng.`
                          : `You selected ${ttCount} TikTok accounts for one post. TikTok strictly penalizes duplicate content.`}
                      </div>
                    )}
                    {needsPublicHttps && hasLocalMedia && (
                      <div className="font-semibold">
                        ⚠️ {isVi
                          ? 'Instagram / Threads / TikTok yêu cầu URL ảnh/video HTTPS công khai (không hỗ trợ link localhost/HTTP). Hãy chọn ảnh HTTPS hoặc chạy trên domain thật.'
                          : 'Instagram / Threads / TikTok require public HTTPS media URLs (localhost/HTTP URLs are rejected).'}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ==================== ROW 1: CAMPAIGN SETUP, MEDIA & SMART AUTO-SLOT ==================== */}
          {(() => {
            const selectedStoreObj = siteStores.find((s) => String(s.id) === pickedStoreId);
            const filteredPosts = selectedStoreObj
              ? sitePosts.filter(
                  (sp) =>
                    sp.storeId === selectedStoreObj.id ||
                    sp.title.toLowerCase().includes(selectedStoreObj.name.toLowerCase())
                )
              : sitePosts;
            const postOptionsSource = filteredPosts.length > 0 ? filteredPosts : sitePosts;
            const plannedSlots = computeAutoScheduleSlots(
              publishMode === SocialPublishMode.NOW ? 1 : batchPostCount
            );

            return (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs">
                {/* 1A: Brand + Review Article + Tone + Single Primary AI Draft Button */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 flex items-center gap-1">
                      <Store size={11} className="text-indigo-600" />
                      {isVi ? '1. Chọn Brand (Store)' : '1. Select Brand'}
                    </label>
                    <AdminSearchableSelect
                      value={pickedStoreId}
                      onChange={pickStore}
                      placeholder={isVi ? '-- Tất cả Brand --' : '-- All Brands --'}
                      options={[
                        { value: '', label: isVi ? 'Tất cả Brand' : 'All Brands' },
                        ...siteStores.map((st) => ({ value: String(st.id), label: st.name })),
                      ]}
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-[10px] font-black uppercase text-slate-500 mb-1 flex items-center gap-1">
                      <FileText size={11} className="text-blue-600" />
                      {isVi ? '2. Chọn Bài Review trên Web' : '2. Pick Review Article'}
                    </label>
                    <AdminSearchableSelect
                      value={pickedPostId}
                      onChange={(val) => {
                        setPickedPostId(val);
                        pickSitePost(val);
                      }}
                      placeholder={isVi ? '-- Tự điền Tiêu đề, Link & Ảnh --' : '-- Auto-fill Title, Link & Image --'}
                      options={postOptionsSource.map((sp) => ({
                        value: String(sp.id),
                        label: `#${sp.id} — ${sp.title}`,
                      }))}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                      {isVi ? '3. Văn phong AI' : '3. Voice / Tone'}
                    </label>
                    <AdminSearchableSelect
                      value={tonePreset}
                      onChange={setTonePreset}
                      searchable={false}
                      options={[
                        { value: 'AIDA_CONCISE', label: isVi ? '⚡ AIDA Ngắn gọn (Bỏ thừa)' : 'AIDA Concise (No Fluff)' },
                        { value: 'STORY', label: isVi ? 'Kể chuyện thật' : 'Storytelling' },
                        { value: 'DEAL_ALERT', label: isVi ? 'Săn Deal gấp' : 'Deal Alert' },
                        { value: 'LISTICLE', label: isVi ? 'Gạch đầu dòng' : 'Listicle' },
                        { value: 'QUESTION', label: isVi ? 'Kích tranh luận' : 'Discussion' },
                        { value: 'TIPS', label: isVi ? 'Mẹo mua sắm' : 'Buyer Tips' },
                      ]}
                    />
                  </div>

                  <div className="md:col-span-3">
                    <button
                      type="button"
                      onClick={generate4Tones}
                      disabled={generating}
                      className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-black bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50 shadow-xs whitespace-nowrap"
                    >
                      <Sparkles size={14} />
                      {generating
                        ? autoGenImageWithDraft
                          ? isVi ? 'Đang tạo chữ & ảnh...' : 'Generating...'
                          : isVi ? 'Đang viết...' : 'Drafting...'
                        : autoGenImageWithDraft
                          ? isVi ? 'AI Tạo Bài & Ảnh' : 'AI Post & Image'
                          : isVi ? 'AI Viết Nội Dung' : 'AI Draft'}
                    </button>
                  </div>
                </div>

                {/* 1A-2: Collapsible Advanced AI Options & Manual Fields + Auto-Image Toggle */}
                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedAi((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-indigo-700 cursor-pointer"
                  >
                    <SlidersHorizontal size={12} />
                    {isVi
                      ? 'Tùy chỉnh AI & Nhập tay (Hook, Ngôn ngữ EN/VI, Mã giảm giá, Tiêu đề/Link)'
                      : 'Advanced AI & Manual Input (Hook, Language, Promo Brief, Title/URL)'}
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-black">
                      {socialLang}
                    </span>
                    {showAdvancedAi ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>

                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoGenImageWithDraft}
                      onChange={(e) => setAutoGenImageWithDraft(e.target.checked)}
                      className="rounded accent-indigo-600"
                    />
                    <span>
                      {isVi
                        ? '✨ Tự tạo ảnh AI kèm bài (khi chưa có ảnh)'
                        : '✨ Auto-generate AI image if empty'}
                    </span>
                  </label>
                </div>

                {showAdvancedAi && (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-4">
                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                          {isVi ? 'Kiểu Hook mở đầu' : 'Opening Hook'}
                        </label>
                        <AdminSearchableSelect
                          value={hookStyle}
                          onChange={setHookStyle}
                          searchable={false}
                          options={[
                            { value: 'AUTO', label: isVi ? '✨ Tự động chọn Hook mạnh nhất' : '✨ Auto Best Hook' },
                            { value: 'PAIN_POINT', label: isVi ? '🎯 Đánh trúng nỗi đau người mua' : '🎯 Buyer Pain Point' },
                            { value: 'SURPRISE', label: isVi ? '⚡ Sự thật bất ngờ / Điểm trừ thật' : '⚡ Surprising Fact' },
                            { value: 'VERDICT', label: isVi ? '✅ Chốt thẳng: Nên mua hay bỏ?' : '✅ Direct Verdict' },
                            { value: 'DEAL_URGENCY', label: isVi ? '🔥 Nhấn mạnh tiết kiệm / Deal gấp' : '🔥 Deal Urgency' },
                            { value: 'DEBATE', label: isVi ? '💬 Quan điểm thẳng kích bình luận' : '💬 Debate / Replies' },
                          ]}
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                          {isVi ? 'Ngôn ngữ' : 'Language'}
                        </label>
                        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-100 border border-slate-200 h-9">
                          <button
                            type="button"
                            onClick={() => setSocialLang('EN')}
                            className={`rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                              socialLang === 'EN' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            🇺🇸 EN
                          </button>
                          <button
                            type="button"
                            onClick={() => setSocialLang('VI')}
                            className={`rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                              socialLang === 'VI' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            🇻🇳 VI
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-5">
                        <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                          {isVi ? 'Điểm nhấn / Mã giảm giá' : 'Selling Points / Promo'}
                        </label>
                        <input
                          value={campaignBrief}
                          onChange={(e) => setCampaignBrief(e.target.value)}
                          placeholder={isVi ? 'vd: Mã SAVE20 giảm 20%...' : 'e.g. Code SAVE20 20% off...'}
                          className="w-full h-9 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-4">
                        <input
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder={t('Article / Deal Title *')}
                          className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <input
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder={t('Article URL (auto-appends ?sp_id=...)')}
                          className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <input
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          placeholder={isVi ? 'Brief / Ý chính (tùy chọn)...' : 'Campaign brief (optional)...'}
                          className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 1C: Shared Media Library + Post Count + Smart Auto-Slot Scheduler */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left 6 cols: Shared Media Picker */}
                  <div className="lg:col-span-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase text-slate-600 flex items-center gap-1">
                          <Layers size={12} className="text-indigo-600" />
                          {isVi ? 'Kho Ảnh / Video dùng chung' : 'Shared Media'}
                        </span>
                        <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setMediaType(SocialMediaType.IMAGE)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                              mediaType === SocialMediaType.IMAGE ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'
                            }`}
                          >
                            <ImageIcon size={10} /> {isVi ? 'Ảnh' : 'Image'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setMediaType(SocialMediaType.VIDEO)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                              mediaType === SocialMediaType.VIDEO ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'
                            }`}
                          >
                            <Video size={10} /> Video
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openMediaPicker('shared', 'library')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer"
                        >
                          <ImageIcon size={11} /> MinIO
                        </button>
                        <button
                          type="button"
                          onClick={() => setAiImgModalOpen(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-bold hover:bg-purple-700 cursor-pointer"
                        >
                          <Sparkles size={11} /> {isVi ? 'Tạo ảnh AI' : 'AI Image'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openMediaPicker('shared', 'pixabay')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
                        >
                          <Sparkles size={11} /> Stock
                        </button>
                      </div>
                    </div>

                    {(() => {
                      const activeMedia = parseMediaList();
                      const combinedTray = Array.from(new Set([...activeMedia, ...mediaTrayUrls]));
                      if (combinedTray.length === 0) {
                        return (
                          <div className="text-[11px] rounded-xl px-3 py-2 border border-dashed border-slate-200 bg-slate-50 text-slate-500">
                            {isVi
                              ? 'Chọn ảnh từ MinIO, Tạo ảnh AI (hoặc Poster Canvas 0cr) hay Stock — mọi phiên bản sẽ tự lưu ở đây để chọn lại bất cứ lúc nào.'
                              : 'Pick from MinIO, AI Image / Poster, or Stock — all versions stay saved here for 1-click re-selection.'}
                          </div>
                        );
                      }
                      return (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap gap-2">
                            {combinedTray.map((url, idx) => {
                              const isSelected = activeMedia.includes(url);
                              return (
                                <div
                                  key={url}
                                  onClick={() => toggleTrayUrl(url)}
                                  title={
                                    isSelected
                                      ? isVi ? 'Đang dùng để tạo bài — bấm để bỏ chọn' : 'Selected for post — click to uncheck'
                                      : isVi ? 'Đã lưu trong khay — bấm để tích xanh dùng tạo bài' : 'Saved version — click to select'
                                  }
                                  className={`relative group w-16 h-16 rounded-xl overflow-hidden border-2 bg-slate-100 cursor-pointer transition-all ${
                                    isSelected
                                      ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-xs'
                                      : 'border-slate-200 opacity-65 hover:opacity-100 hover:border-emerald-300'
                                  }`}
                                >
                                  {mediaType === 'VIDEO' ? (
                                    <div className="w-full h-full flex flex-col items-center justify-center text-[10px] font-bold text-slate-600 p-1 text-center">
                                      <Video size={16} className="text-indigo-600 mb-0.5" />
                                      #{idx + 1}
                                    </div>
                                  ) : (
                                    <img src={url} alt={`Media ${idx + 1}`} className="w-full h-full object-cover" />
                                  )}
                                  {isSelected && (
                                    <span className="absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                                      <CheckCircle2 size={11} />
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      removeMediaUrl(url);
                                    }}
                                    title={isVi ? 'Xóa khỏi khay' : 'Remove from tray'}
                                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                                  >
                                    <X size={10} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium">
                            {isVi
                              ? `✓ Tích xanh = đang dùng tạo bài (${activeMedia.length}/${combinedTray.length} phiên bản) · Bấm vào ảnh để đổi chọn · × đỏ để xóa hẳn.`
                              : `✓ Green check = active for publishing (${activeMedia.length}/${combinedTray.length} saved) · Click thumbnail to toggle · Red × to delete.`}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Right 6 cols: Publish Now vs Smart Auto-Slot Scheduler */}
                  <div className="lg:col-span-6 space-y-2.5 lg:border-l lg:border-slate-100 lg:pl-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setPublishMode(SocialPublishMode.NOW)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-black cursor-pointer transition-colors ${
                            publishMode === SocialPublishMode.NOW
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Send size={10} /> {isVi ? 'Đăng ngay' : 'Publish Now'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPublishMode(SocialPublishMode.QUEUE)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-black cursor-pointer transition-colors ${
                            publishMode === SocialPublishMode.QUEUE || publishMode === SocialPublishMode.SCHEDULE
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <CalendarDays size={10} /> {isVi ? 'Hẹn lịch tự động' : 'Auto-Schedule'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPublishMode(SocialPublishMode.DRAFT)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-black cursor-pointer transition-colors ${
                            publishMode === SocialPublishMode.DRAFT
                              ? 'bg-slate-800 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {isVi ? 'Lưu nháp' : 'Draft'}
                        </button>
                      </div>

                      {publishMode !== SocialPublishMode.NOW && (
                        <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                          {[1, 2, 3, 5].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setBatchPostCount(cnt)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-black cursor-pointer transition-colors ${
                                batchPostCount === cnt
                                  ? 'bg-brand-primary text-white shadow-2xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {cnt} {isVi ? 'bài' : cnt === 1 ? 'post' : 'posts'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {publishMode === SocialPublishMode.NOW ? (
                      <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 font-semibold flex items-center justify-between gap-2">
                        <span>
                          {isVi
                            ? '⚡ Chế độ Đăng ngay: Bài sẽ được gửi lên các kênh MXH đã chọn ngay lập tức khi bấm nút Đăng.'
                            : '⚡ Publish Now: Post will be published immediately to all selected channels when you click Publish.'}
                        </span>
                      </div>
                    ) : (
                      <>
                        {/* Toggleable Peak Time Slots */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {Array.from(new Set([...queueSlots, ...selectedSlots])).sort().map((slot) => {
                            const active = selectedSlots.includes(slot);
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => toggleSlotChip(slot)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-[11px] font-black border transition-all cursor-pointer ${
                                  active
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-indigo-300'
                                }`}
                              >
                                <Clock size={10} /> {slot}
                              </button>
                            );
                          })}
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="time"
                              value={newSlotTime}
                              onChange={(e) => setNewSlotTime(e.target.value)}
                              className="h-7 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-1.5"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const clean = newSlotTime.trim();
                                if (/^\d{2}:\d{2}$/.test(clean)) {
                                  addQueueSlot(clean);
                                  setSelectedSlots((prev) => Array.from(new Set([...prev, clean])).sort());
                                }
                              }}
                              className="h-7 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                            >
                              + {isVi ? 'Giờ' : 'Slot'}
                            </button>
                          </div>
                        </div>

                        {/* Live Auto-Resolved Schedule Preview */}
                        {plannedSlots.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="text-[10px] font-bold text-emerald-700">
                              {isVi ? 'Lịch dự kiến (trùng tự sang ngày mai):' : 'Auto-schedule:'}
                            </span>
                            {plannedSlots.map((d, i) => (
                              <span
                                key={d.toISOString()}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                              >
                                {isVi ? `Bài ${i + 1}:` : `#${i + 1}:`} {formatSmartSlotLabel(d)}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}


          </div>{/* End Left 7 cols */}

          {/* ==================== BOTTOM: REALISTIC MOBILE PHONE PREVIEWS ==================== */}
          <div>
          {(() => {
            const hasConnectedChannels = activeReadyChannels.length > 0;
            const selectedChannels = hasConnectedChannels
              ? activeReadyChannels.filter((c) => selectedIds.includes(c.id))
              : [];
            const renderPlatforms = Array.from(
              new Set(
                selectedChannels
                  .map((c) => c.platform?.trim().toLowerCase())
                  .filter((p): p is string => Boolean(p))
              )
            );
            const channelKeys = selectedChannels.map((c) => `ch:${c.id}`);
            const effectiveFocus =
              previewFocusPlat === 'ALL'
                ? 'ALL'
                : channelKeys.includes(previewFocusPlat)
                  ? previewFocusPlat
                  : 'ALL';
            const displayedChannels =
              effectiveFocus === 'ALL'
                ? selectedChannels
                : selectedChannels.filter((c) => `ch:${c.id}` === effectiveFocus);

            const gridColsClass =
              displayedChannels.length <= 1
                ? 'grid-cols-1 max-w-sm mx-auto'
                : displayedChannels.length === 2
                  ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
                  : displayedChannels.length === 3
                    ? 'grid-cols-1 md:grid-cols-3'
                    : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';

            return (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                    <Smartphone size={14} className="text-brand-primary" />
                    {isVi
                      ? `Xem trước Điện thoại (${selectedChannels.length} kênh · Chỉnh riêng từng Page)`
                      : `Live Preview (${selectedChannels.length} channel(s) · Per-Page Custom)`}
                  </div>
                  {hasConnectedChannels && selectedChannels.length > 0 && (
                    <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setPhoneViewMode('edit')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                          phoneViewMode === 'edit' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Pencil size={10} /> {isVi ? 'Sửa' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhoneViewMode('preview')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors ${
                          phoneViewMode === 'preview' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Eye size={10} /> {isVi ? 'Xem' : 'View'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Per-Channel Tabs when >1 channel selected (each Page gets its own phone screen!) */}
                {selectedChannels.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewFocusPlat('ALL')}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer transition ${
                        effectiveFocus === 'ALL'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {isVi ? `Song song (${selectedChannels.length})` : `Side-by-side (${selectedChannels.length})`}
                    </button>
                    {selectedChannels.map((ch) => {
                      const chKey = `ch:${ch.id}`;
                      const isCustomized = captions[chKey] !== undefined || (platformMedia[chKey]?.length ?? 0) > 0;
                      return (
                        <button
                          key={`tab-${chKey}`}
                          type="button"
                          onClick={() => setPreviewFocusPlat(chKey)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10.5px] font-black cursor-pointer transition ${
                            effectiveFocus === chKey
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <SocialBrandLogo platform={ch.platform} size={10} />
                          <span>{ch.name}</span>
                          {isCustomized && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                              title={isVi ? 'Đã tùy chỉnh riêng nội dung/ảnh' : 'Customized'}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!hasConnectedChannels ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-3">
                    <Smartphone size={30} className="mx-auto text-slate-300" />
                    <div className="space-y-1">
                      <div className="text-xs font-black text-slate-800">
                        {isVi
                          ? 'Chưa có kênh Mạng Xã Hội nào được kết nối'
                          : 'No Social Channels Connected Yet'}
                      </div>
                      <div className="text-[11.5px] text-slate-500 max-w-md mx-auto">
                        {isVi
                          ? 'Hãy kết nối ít nhất 1 kênh (Facebook, Instagram, Threads hoặc TikTok) tại mục Kết nối Mạng Xã Hội — giao diện xem trước điện thoại sẽ tự động hiển thị đúng các kênh bạn đang kết nối.'
                          : 'Connect at least 1 channel (Facebook, Instagram, Threads, or TikTok) in Social Channels to unlock live mobile previews.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab(SocialTab.SETTINGS)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                    >
                      {isVi ? 'Kết nối kênh MXH ngay →' : 'Connect Social Channels →'}
                    </button>
                  </div>
                ) : renderPlatforms.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-2">
                    <Smartphone size={28} className="mx-auto text-slate-300" />
                    <div className="text-xs font-bold text-slate-600">
                      {isVi
                        ? 'Hãy bấm chọn ít nhất 1 kênh MXH ở thanh phía trên để hiện màn hình điện thoại xem trước & soạn bài.'
                        : 'Select at least 1 social channel above to preview & edit its mobile post.'}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Feedback AI Revision Toolbar: ONLY shown after a draft exists (keeps empty state spotless!) */}
                    {hasDraftContent && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-black text-amber-950">
                          {isVi
                            ? '💬 Chưa ưng Content hoặc Ảnh? Feedback AI sửa riêng 1 nền tảng lỗi hoặc sửa toàn bộ:'
                            : '💬 Not happy with Content or Image? Send AI feedback for 1 platform or all:'}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderPlatforms.map((plat) => (
                            <button
                              key={`fb-${plat}`}
                              type="button"
                              onClick={() => {
                                setFbReviseScope('SINGLE_PLATFORM');
                                setFbRevisePlatform(plat);
                                setFbReviseOpen(true);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 cursor-pointer"
                            >
                              💬 Sửa {plat}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              setFbReviseScope('ALL_PLATFORMS');
                              setFbReviseOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                          >
                            🔄 Sửa toàn bộ ({renderPlatforms.length} kênh)
                          </button>
                        </div>
                      </div>

                      {fbReviseOpen && (
                        <div className="bg-white border border-amber-200 rounded-xl p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-black text-slate-800">
                              {fbReviseScope === 'SINGLE_PLATFORM'
                                ? (isVi ? `Feedback sửa riêng cho kênh ${fbRevisePlatform.toUpperCase()} (giữ nguyên các kênh OK)` : `Revise ${fbRevisePlatform.toUpperCase()} only`)
                                : (isVi ? `Feedback sửa toàn bộ ${renderPlatforms.length} nền tảng đang chọn` : `Revise all ${renderPlatforms.length} platforms`)}
                            </span>
                            <div className="inline-flex items-center gap-1">
                              {SOCIAL_REVISE_TARGET_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setFbReviseTarget(opt.value)}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                                    fbReviseTarget === opt.value
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-slate-50 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {isVi ? opt.labelVi : opt.labelEn}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'Quá dài / thừa chi tiết',
                              'Chưa chuẩn AIDA',
                              'Sai tông giọng',
                              'Hook chưa cuốn',
                              'Ảnh sai kích thước / bố cục',
                              'Cần ảnh thiết kế quảng cáo',
                            ].map((tag) => {
                              const active = fbReviseTags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() =>
                                    setFbReviseTags((prev) =>
                                      active ? prev.filter((x) => x !== tag) : [...prev, tag]
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                    active
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {active ? '✓ ' : '+ '}
                                  {tag}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={fbReviseText}
                              onChange={(e) => setFbReviseText(e.target.value)}
                              placeholder={
                                isVi
                                  ? 'Nhập yêu cầu chỉnh sửa cụ thể (vd: rút ngắn 3 dòng theo AIDA, nhấn mạnh giảm 20%, đổi ảnh nền tối)...'
                                  : 'Enter exact revision instructions...'
                              }
                              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setFbReviseOpen(false)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                            >
                              {isVi ? 'Đóng' : 'Close'}
                            </button>
                            <button
                              type="button"
                              disabled={fbRevising}
                              onClick={submitSocialFeedbackRevise}
                              className="px-4 py-1.5 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              {fbRevising
                                ? (isVi ? 'AI đang chỉnh lại...' : 'Revising...')
                                : (isVi ? '✨ Chạy AI sửa ngay' : '✨ Revise Now')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    )}

                    {(() => {
                      const effectiveMultiCount = publishMode === SocialPublishMode.NOW ? 1 : Math.max(1, batchPostCount);
                      const isMultiPostMode = effectiveMultiCount > 1;
                      const plannedSlots =
                        isMultiPostMode && (publishMode === SocialPublishMode.QUEUE || publishMode === SocialPublishMode.SCHEDULE)
                          ? computeAutoScheduleSlots(effectiveMultiCount)
                          : [];

                      if (isMultiPostMode) {
                        const effectiveDraftList = Array.from({ length: effectiveMultiCount }, (_, idx) => {
                          const existing = batchDrafts[idx];
                          if (existing) return existing;
                          return {
                            index: idx,
                            selected: true,
                            tonePreset,
                            captions: { ...captions },
                            firstComment,
                          };
                        });
                        const selectedCount = effectiveDraftList.filter((d) => d.selected).length;

                        const ensureDraftsInitialized = (
                          updater: (
                            list: Array<{
                              index: number;
                              selected: boolean;
                              tonePreset: string;
                              captions: Record<string, string>;
                              firstComment: string;
                            }>
                          ) => Array<{
                            index: number;
                            selected: boolean;
                            tonePreset: string;
                            captions: Record<string, string>;
                            firstComment: string;
                          }>
                        ) => {
                          setBatchDrafts((prev) => {
                            const base = Array.from({ length: effectiveMultiCount }, (_, idx) => {
                              if (prev[idx]) return prev[idx];
                              return {
                                index: idx,
                                selected: true,
                                tonePreset,
                                captions: { ...captions },
                                firstComment,
                              };
                            });
                            return updater(base);
                          });
                        };

                        return (
                          <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs">
                              <span className="font-bold text-indigo-950">
                                {isVi
                                  ? `Đang hiển thị ${effectiveMultiCount} bài (${selectedCount}/${effectiveMultiCount} bài được tích chọn đăng) — bỏ tích bài nào không ưng:`
                                  : `Showing ${effectiveMultiCount} posts (${selectedCount}/${effectiveMultiCount} selected) — uncheck any post to skip:`}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    ensureDraftsInitialized((list) => list.map((d) => ({ ...d, selected: true })))
                                  }
                                  className="px-2 py-0.5 rounded-lg bg-white border border-indigo-200 text-indigo-700 text-[10.5px] font-bold hover:bg-indigo-100 cursor-pointer"
                                >
                                  {isVi ? 'Chọn tất cả' : 'Select All'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    ensureDraftsInitialized((list) => list.map((d) => ({ ...d, selected: false })))
                                  }
                                  className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[10.5px] font-bold hover:bg-slate-100 cursor-pointer"
                                >
                                  {isVi ? 'Bỏ chọn tất cả' : 'Deselect All'}
                                </button>
                              </div>
                            </div>

                            {effectiveDraftList.map((draft, postIdx) => {
                              const slotDate = plannedSlots[postIdx];
                              return (
                                <div
                                  key={`batch-post-${postIdx}`}
                                  className={`rounded-2xl border p-3.5 space-y-3 transition ${
                                    draft.selected
                                      ? 'border-indigo-200 bg-slate-50/50'
                                      : 'border-slate-200 bg-slate-100/60 opacity-55'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                      <input
                                        type="checkbox"
                                        checked={draft.selected}
                                        onChange={(e) => {
                                          const checked = e.target.checked;
                                          ensureDraftsInitialized((list) =>
                                            list.map((d, i) => (i === postIdx ? { ...d, selected: checked } : d))
                                          );
                                        }}
                                        className="w-4 h-4 accent-emerald-600 cursor-pointer"
                                      />
                                      <span className="text-xs font-black text-slate-900">
                                        {isVi ? `Bài ${postIdx + 1}` : `Post #${postIdx + 1}`}
                                      </span>
                                      {slotDate && (
                                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                          {formatSmartSlotLabel(slotDate)}
                                        </span>
                                      )}
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                          draft.selected
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-slate-200 text-slate-600'
                                        }`}
                                      >
                                        {draft.selected
                                          ? isVi ? '✓ Chọn đăng' : '✓ Will Publish'
                                          : isVi ? 'Bỏ qua — không đăng' : 'Skipped'}
                                      </span>
                                    </label>
                                  </div>

                                  <div className={`grid gap-4 ${gridColsClass}`}>
                                    {displayedChannels.map((ch) => {
                                      const plat = (ch.platform || 'facebook').trim().toLowerCase();
                                      const chKey = `ch:${ch.id}`;
                                      const meta = getPlatformMeta(plat);
                                      const val =
                                        draft.captions[chKey] !== undefined
                                          ? draft.captions[chKey]
                                          : (draft.captions[plat] || '');
                                      const customImgs =
                                        (platformMedia[chKey]?.length ? platformMedia[chKey] : platformMedia[plat]) || [];
                                      const sharedImgs = parseMediaList();
                                      const effectiveImgs = customImgs.length > 0 ? customImgs : sharedImgs;
                                      const needsMedia = isMediaRequiredPlatform(plat) && effectiveImgs.length === 0;
                                      const handleName = ch.name || `${plat.charAt(0).toUpperCase() + plat.slice(1)} Official`;

                                      return (
                                        <div key={`${postIdx}-${chKey}`}>
                                          <SocialMobilePhonePreview
                                            platform={plat}
                                            handleName={handleName}
                                            caption={val}
                                            onCaptionChange={(next) =>
                                              ensureDraftsInitialized((list) =>
                                                list.map((d, i) =>
                                                  i === postIdx
                                                    ? { ...d, captions: { ...d.captions, [chKey]: next } }
                                                    : d
                                                )
                                              )
                                            }
                                            charLimit={meta.charLimit}
                                            mediaUrls={effectiveImgs}
                                            hasCustomMedia={Boolean(platformMedia[chKey]?.length || platformMedia[plat]?.length)}
                                            mediaType={mediaType}
                                            needsMedia={needsMedia}
                                            linkUrl={linkUrl}
                                            title={title}
                                            firstComment={draft.firstComment || firstComment}
                                            viewMode={phoneViewMode}
                                            isVi={isVi}
                                            hasConnectedChannels={hasConnectedChannels}
                                            onRemoveChannel={() => {
                                              setSelectedIds((prev) => prev.filter((id) => id !== ch.id));
                                            }}
                                            onOpenMinio={() => openMediaPicker(chKey, 'library')}
                                            onOpenStock={() => openMediaPicker(chKey, 'pixabay')}
                                            onResetMedia={() =>
                                              setPlatformMedia((prev) => {
                                                const copy = { ...prev };
                                                delete copy[chKey];
                                                return copy;
                                              })
                                            }
                                            onRegenerate={() => regenerateSinglePlatform(plat, chKey, handleName)}
                                            regenerating={regeneratingPlat === chKey || regeneratingPlat === plat}
                                          />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      const useCarousel = displayedChannels.length >= 4;
                      const renderPhoneCard = (ch: ChannelRow) => {
                        const plat = (ch.platform || 'facebook').trim().toLowerCase();
                        const chKey = `ch:${ch.id}`;
                        const meta = getPlatformMeta(plat);
                        const val = captions[chKey] !== undefined ? captions[chKey] : (captions[plat] || '');
                        const customImgs = (platformMedia[chKey]?.length ? platformMedia[chKey] : platformMedia[plat]) || [];
                        const sharedImgs = parseMediaList();
                        const effectiveImgs = customImgs.length > 0 ? customImgs : sharedImgs;
                        const needsMedia = isMediaRequiredPlatform(plat) && effectiveImgs.length === 0;
                        const handleName = ch.name || `${plat.charAt(0).toUpperCase() + plat.slice(1)} Official`;

                        return (
                          <div key={chKey} className={useCarousel ? 'w-[340px] shrink-0 snap-start' : undefined}>
                            <SocialMobilePhonePreview
                              platform={plat}
                              handleName={handleName}
                              caption={val}
                              onCaptionChange={(next) => setCaptions((prev) => ({ ...prev, [chKey]: next }))}
                              charLimit={meta.charLimit}
                              mediaUrls={effectiveImgs}
                              hasCustomMedia={Boolean(platformMedia[chKey]?.length || platformMedia[plat]?.length)}
                              mediaType={mediaType}
                              needsMedia={needsMedia}
                              linkUrl={linkUrl}
                              title={title}
                              firstComment={firstComment}
                              viewMode={phoneViewMode}
                              isVi={isVi}
                              hasConnectedChannels={hasConnectedChannels}
                              onRemoveChannel={() => {
                                setSelectedIds((prev) => prev.filter((id) => id !== ch.id));
                              }}
                              onOpenMinio={() => openMediaPicker(chKey, 'library')}
                              onOpenStock={() => openMediaPicker(chKey, 'pixabay')}
                              onResetMedia={() =>
                                setPlatformMedia((prev) => {
                                  const copy = { ...prev };
                                  delete copy[chKey];
                                  return copy;
                                })
                              }
                              onRegenerate={() => regenerateSinglePlatform(plat, chKey, handleName)}
                              regenerating={regeneratingPlat === chKey || regeneratingPlat === plat}
                            />
                          </div>
                        );
                      };

                      if (!useCarousel) {
                        return (
                          <div className={`grid gap-4 ${gridColsClass}`}>
                            {displayedChannels.map(renderPhoneCard)}
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="font-semibold">
                              {isVi
                                ? `Đang hiển thị ${displayedChannels.length} màn hình dạng trượt ngang (giữ chuẩn kích thước điện thoại)`
                                : `Showing ${displayedChannels.length} phones in horizontal carousel`}
                            </span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => phoneCarouselRef.current?.scrollBy({ left: -360, behavior: 'smooth' })}
                                className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
                                title={isVi ? 'Cuộn sang trái' : 'Scroll left'}
                              >
                                <ChevronLeft size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => phoneCarouselRef.current?.scrollBy({ left: 360, behavior: 'smooth' })}
                                className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center cursor-pointer"
                                title={isVi ? 'Cuộn sang phải' : 'Scroll right'}
                              >
                                <ChevronRight size={14} />
                              </button>
                            </div>
                          </div>
                          <div
                            ref={phoneCarouselRef}
                            className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
                          >
                            {displayedChannels.map(renderPhoneCard)}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })()}
          </div>{/* End Right 5 cols */}

          {/* Step 4: Clean Publish Bar + Collapsible Pro Options */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-[10.5px] font-black uppercase text-slate-500">
                {isVi ? 'Bình luận đầu tiên (tự gắn link tracking {link})' : 'First Comment (auto-inserts {link})'}
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  value={firstComment}
                  onChange={(e) => setFirstComment(e.target.value)}
                  className="flex-1 min-w-60 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  placeholder={t('First Comment with {link}')}
                />
                <div className="w-48">
                  <AdminSearchableSelect
                    value={String(firstCommentDelay)}
                    onChange={(v) => setFirstCommentDelay(Number(v) || 0)}
                    searchable={false}
                    options={[
                      { value: '0', label: isVi ? 'Delay: 0p (Ngay)' : 'Delay: 0m' },
                      { value: '2', label: isVi ? 'Delay: 2p (Khuyên)' : 'Delay: 2m (Best)' },
                      { value: '5', label: isVi ? 'Delay: 5p' : 'Delay: 5m' },
                      { value: '10', label: isVi ? 'Delay: 10p' : 'Delay: 10m' },
                    ]}
                  />
                </div>
                <button
                  type="submit"
                  disabled={publishing || selectedIds.length === 0}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-95 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Send size={14} />{' '}
                  {publishing
                    ? t('Publishing...')
                    : publishMode === SocialPublishMode.NOW
                      ? isVi ? `Đăng ngay (${selectedIds.length} kênh)` : `Publish Now (${selectedIds.length})`
                      : publishMode === SocialPublishMode.DRAFT
                        ? isVi ? 'Lưu nháp' : 'Save Draft'
                        : isVi ? `Lên lịch đăng (${batchPostCount} bài)` : `Schedule (${batchPostCount})`}
                </button>
              </div>
            </div>

            {/* Collapsible Pro Options (keeps default UI super clean!) */}
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAdvancedCompose((v) => !v)}
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 hover:text-indigo-700 cursor-pointer"
              >
                <SlidersHorizontal size={12} />
                {isVi ? 'Tùy chọn nâng cao (Ảnh Carousel / Video / Thread / Find-Slot / Evergreen)' : 'Advanced Options (Carousel / Video / Thread / Find-Slot / Evergreen)'}
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-black">
                  {advancedCount}
                </span>
                {showAdvancedCompose ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {showAdvancedCompose && (
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
                  {/* Media Type + Carousel / Video URLs */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                        <Layers size={12} className="text-indigo-600" />
                        {mediaType === 'VIDEO'
                          ? isVi ? 'Link Video ngắn (MP4 — Reels / TikTok / YouTube Shorts)' : 'Short Video URL (MP4)'
                          : isVi ? 'Ảnh đơn hoặc Carousel (dán 1–10 link ảnh, mỗi dòng 1 link)' : 'Image or Carousel (1–10 URLs, 1 per line)'}
                      </span>
                      <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setMediaType(SocialMediaType.IMAGE)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                            mediaType === SocialMediaType.IMAGE ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'
                          }`}
                        >
                          <ImageIcon size={11} /> {isVi ? 'Ảnh / Carousel' : 'Image'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMediaType(SocialMediaType.VIDEO)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                            mediaType === SocialMediaType.VIDEO ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'
                          }`}
                        >
                          <Video size={11} /> Video
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={mediaUrlsText}
                      onChange={(e) => setMediaUrlsText(e.target.value)}
                      placeholder={mediaType === 'VIDEO' ? 'https://.../review-short.mp4' : 'https://.../slide-1.jpg\nhttps://.../slide-2.jpg'}
                      className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                    />
                  </div>

                  {/* Multi-Part Thread Builder */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-600">
                        {isVi ? 'Chuỗi Thread nhiều phần (X / Threads / Bluesky)' : 'Multi-Part Thread Replies'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setThreadParts((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100 cursor-pointer"
                      >
                        <Plus size={12} /> {isVi ? 'Thêm phần Thread' : 'Add Thread Reply'}
                      </button>
                    </div>
                    {threadParts.map((part, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-1 rounded-lg">#{idx + 2}</span>
                        <input
                          value={part}
                          onChange={(e) => {
                            const copy = [...threadParts];
                            copy[idx] = e.target.value;
                            setThreadParts(copy);
                          }}
                          placeholder={isVi ? `Nội dung phần Thread #${idx + 2}...` : `Thread part #${idx + 2}...`}
                          className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() => setThreadParts((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Find-Slot + Evergreen toggles */}
                  <div className="flex flex-wrap items-center gap-5 text-xs pt-1">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={usePostizSlot}
                        onChange={(e) => setUsePostizSlot(e.target.checked)}
                        className="rounded accent-indigo-600"
                      />
                      <span>{isVi ? 'Tự chọn khung giờ trống thông minh' : 'Auto-find next optimal slot'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={previewNextSlot}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      <Clock size={12} /> {nextSlotPreview ? `Slot: ${nextSlotPreview}` : isVi ? 'Xem slot trống' : 'Check next slot'}
                    </button>
                    <label className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={evergreenEnabled}
                        onChange={(e) => setEvergreenEnabled(e.target.checked)}
                        className="rounded accent-emerald-600"
                      />
                      <Repeat size={12} />
                      <span>{isVi ? 'Evergreen lặp lại mỗi' : 'Evergreen every'}</span>
                      <input
                        type="number"
                        min={3}
                        max={180}
                        value={evergreenDays}
                        onChange={(e) => setEvergreenDays(Number(e.target.value) || 21)}
                        className="w-14 text-center text-xs bg-slate-50 border border-slate-200 rounded-lg py-0.5"
                      />
                      <span>{isVi ? 'ngày' : 'days'}</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          </div>{/* End 2-Column Workspace */}

        </form>
        );
      })()}

      {/* ==================== TAB 2: QUEUE, ANALYTICS FUNNEL & EVERGREEN ==================== */}
      {tab === SocialTab.QUEUE && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
              <BarChart3 size={14} className="text-indigo-600" />
              {isVi ? 'Phễu Social Analytics → Click (sp_id) → Doanh thu Affiliate' : 'Social Funnel: Reach → sp_id Clicks → Affiliate Revenue'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {channels.length > 0 && (
                <div className="w-56">
                  <AdminSearchableSelect
                    value={analyticsChannelId}
                    onChange={loadChannelAnalytics}
                    placeholder={isVi ? 'Analytics 30 ngày theo kênh...' : '30-day channel analytics...'}
                    options={channels.map((ch) => ({ value: String(ch.id), label: `${ch.platform.toUpperCase()} · ${ch.name}` }))}
                  />
                </div>
              )}
              <button
                type="button"
                data-tour="social-sync-btn"
                disabled={syncingAnalytics}
                onClick={syncPostStatusesAndAnalytics}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={syncingAnalytics ? 'animate-spin' : ''} />
                {syncingAnalytics
                  ? isVi ? 'Đang cập nhật...' : 'Syncing...'
                  : isVi ? 'Đồng bộ trạng thái, Link bài & Analytics' : 'Sync Status, Links & Analytics'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">Reach / Views</div>
              <div className="text-lg font-black text-indigo-700 mt-1">{(overview?.totalImpressions ?? 0).toLocaleString()}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Tương tác' : 'Engagements'}</div>
              <div className="text-lg font-black text-sky-700 mt-1">{(overview?.totalEngagements ?? 0).toLocaleString()}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Clicks về web' : 'Web Clicks'}</div>
              <div className="text-lg font-black text-slate-900 mt-1">{overview?.totalClicks ?? 0}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Doanh thu ($)' : 'Revenue ($)'}</div>
              <div className="text-lg font-black text-emerald-700 mt-1">${Number(overview?.totalRevenueUsd ?? 0).toFixed(2)}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Tổng bài đăng' : 'Total Posts'}</div>
              <div className="text-lg font-black text-slate-900 mt-1">{overview?.totalPosts ?? 0}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Kênh đang bật' : 'Active Channels'}</div>
              <div className="text-lg font-black text-brand-primary mt-1">{overview?.activeChannels ?? 0}</div>
            </div>
          </div>

          {(loadingAnalytics || analyticsChannelId) && (
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              {loadingAnalytics && <div className="text-xs text-slate-500">{isVi ? 'Đang tải dữ liệu tương tác...' : 'Loading analytics...'}</div>}
              {!loadingAnalytics && channelAnalytics.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {channelAnalytics.map((s) => (
                    <div key={s.label} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-bold uppercase text-slate-500">{s.label}</div>
                      <div className="text-base font-black text-indigo-700 mt-0.5">{s.total.toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              )}
              {!loadingAnalytics && analyticsChannelId && channelAnalytics.length === 0 && (
                <div className="text-[11px] text-slate-500">
                  {isVi ? 'Kênh này chưa có dữ liệu Analytics 30 ngày.' : 'No 30-day analytics data yet for this channel.'}
                </div>
              )}
            </div>
          )}

          {(() => {
            const filteredPosts = posts.filter(({ post: p }) => {
              if (postStatusFilter !== 'ALL' && p.status !== postStatusFilter) return false;
              if (postSearch.trim()) {
                const q = postSearch.trim().toLowerCase();
                return (
                  (p.baseCaption || '').toLowerCase().includes(q) ||
                  (p.linkUrl || '').toLowerCase().includes(q) ||
                  String(p.id).includes(q)
                );
              }
              return true;
            });
            const pagedPosts = filteredPosts.slice((postPage - 1) * postPageSize, postPage * postPageSize);
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5 bg-white border border-slate-200 rounded-2xl p-3">
                  <input
                    value={postSearch}
                    onChange={(e) => {
                      setPostSearch(e.target.value);
                      setPostPage(1);
                    }}
                    placeholder={isVi ? 'Tìm theo caption, link hoặc #id...' : 'Search caption, link or #id...'}
                    className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 w-full max-w-xs"
                  />
                  <div className="w-48">
                    <AdminSearchableSelect
                      value={postStatusFilter}
                      onChange={(val) => {
                        setPostStatusFilter(val);
                        setPostPage(1);
                      }}
                      searchable={false}
                      options={[
                        { value: 'ALL', label: isVi ? 'Tất cả trạng thái' : 'All statuses' },
                        { value: 'DRAFT', label: isVi ? 'Bản nháp (Chờ duyệt)' : 'Draft (Pending Review)' },
                        { value: 'PUBLISHED', label: isVi ? 'Đã đăng thành công' : 'Published' },
                        { value: 'PARTIAL', label: isVi ? 'Đăng một phần (có kênh lỗi)' : 'Partially published' },
                        { value: 'SCHEDULED', label: isVi ? 'Đã hẹn giờ đăng' : 'Scheduled' },
                        { value: 'QUEUED', label: isVi ? 'Đang chờ đăng' : 'Queued' },
                        { value: 'FAILED', label: isVi ? 'Đăng thất bại' : 'Failed' },
                      ]}
                    />
                  </div>
                  <div className="ml-auto flex items-center gap-2.5">
                    <span className="text-xs font-bold text-slate-500">
                      {filteredPosts.length} / {posts.length} {isVi ? 'bài' : 'posts'}
                    </span>
                    <div data-tour="social-view-switch" className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setQueueViewMode('timeline')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          queueViewMode === 'timeline'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <CalendarDays size={13} />
                        Timeline
                      </button>
                      <button
                        type="button"
                        onClick={() => setQueueViewMode('list')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                          queueViewMode === 'list'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <List size={13} />
                        {isVi ? 'Danh sách' : 'List'}
                      </button>
                    </div>
                  </div>
                </div>

                {queueViewMode === 'list' ? (
                <>
                <AdminTableShell
                  columns={[
                    { label: isVi ? 'Bài đăng & Kênh MXH' : 'Post & Channels' },
                    { label: isVi ? 'Trạng thái' : 'Status' },
                    { label: isVi ? 'Hiệu suất' : 'Performance' },
                    { label: 'Evergreen' },
                    { label: isVi ? 'Thao tác' : 'Actions', className: 'text-right' },
                  ]}
                  isEmpty={pagedPosts.length === 0}
                >
                  {pagedPosts.map(({ post: p, targets }) => {
                    const thumbUrl =
                      (Array.isArray(p.mediaUrls) && p.mediaUrls[0]) ||
                      targets.find((t) => Array.isArray(t.platformMediaUrls) && t.platformMediaUrls[0])?.platformMediaUrls?.[0] ||
                      null;
                    const visibleTargets = targets.slice(0, 3);
                    const extraTargets = Math.max(0, targets.length - 3);
                    const failedTargets = targets.filter((tg) => tg.status === SocialTargetStatus.FAILED && tg.errorMessage);
                    const totalReach = p.impressionsCount ?? 0;
                    const totalEng = p.engagementsCount ?? 0;
                    const totalClicks = p.clicksCount ?? 0;
                    const totalRev = Number(p.revenueAmount || 0);
                    const hasMetrics = totalReach > 0 || totalEng > 0 || totalClicks > 0 || totalRev > 0;

                    const statusBadge = (() => {
                      switch (p.status) {
                        case SocialPostStatus.PUBLISHED:
                          return {
                            label: isVi ? 'Đã đăng' : 'Published',
                            cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                            dot: 'bg-emerald-500',
                          };
                        case SocialPostStatus.PARTIAL:
                          return {
                            label: isVi ? 'Đăng 1 phần' : 'Partial',
                            cls: 'bg-amber-50 text-amber-800 border-amber-200',
                            dot: 'bg-amber-500',
                          };
                        case SocialPostStatus.SCHEDULED:
                          return {
                            label: isVi ? 'Hẹn giờ' : 'Scheduled',
                            cls: 'bg-blue-50 text-blue-700 border-blue-200',
                            dot: 'bg-blue-500',
                          };
                        case SocialPostStatus.FAILED:
                          return {
                            label: isVi ? 'Thất bại' : 'Failed',
                            cls: 'bg-rose-50 text-rose-700 border-rose-200',
                            dot: 'bg-rose-500',
                          };
                        case 'DRAFT':
                          return {
                            label: isVi ? 'Chờ duyệt' : 'Draft',
                            cls: 'bg-violet-50 text-violet-700 border-violet-200',
                            dot: 'bg-violet-500',
                          };
                        default:
                          return {
                            label: isVi ? 'Chờ đăng' : p.status,
                            cls: 'bg-slate-100 text-slate-700 border-slate-200',
                            dot: 'bg-slate-400',
                          };
                      }
                    })();

                    return (
              <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3 px-4 max-w-lg">
                  <div className="flex items-start gap-3">
                    {/* Thumbnail */}
                    <button
                      type="button"
                      onClick={() => setDetailItem({ post: p, targets })}
                      className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-indigo-400 transition"
                      title={isVi ? 'Xem chi tiết bài đăng' : 'Inspect post'}
                    >
                      {thumbUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Share2 size={16} className="text-slate-400" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-black text-slate-400 shrink-0">#{p.id}</span>
                        {p.sourceType === SocialSourceType.EVERGREEN && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-700 font-black shrink-0">EVERGREEN</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailItem({ post: p, targets })}
                          className="block truncate text-[13px] font-bold text-slate-800 hover:text-indigo-600 text-left cursor-pointer"
                          title={p.baseCaption}
                        >
                          {p.baseCaption}
                        </button>
                      </div>

                      {/* Compact Channel Pills (max 3 + overflow badge) */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {p.linkUrl && (
                          <a
                            href={p.linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold hover:bg-slate-200"
                          >
                            {isVi ? 'Bài gốc' : 'Article'} <ExternalLink size={9} />
                          </a>
                        )}
                        {visibleTargets.map((tg) =>
                          tg.publishedUrl ? (
                            <a
                              key={tg.id}
                              href={tg.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              title={tg.publishedUrl}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold hover:bg-emerald-100"
                            >
                              <SocialBrandLogo platform={tg.platform} size={10} colored />
                              {tg.platform.toUpperCase()} <ExternalLink size={9} />
                            </a>
                          ) : (
                            <span
                              key={tg.id}
                              title={formatSocialTargetError(tg.errorMessage)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                tg.status === SocialTargetStatus.FAILED
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              <SocialBrandLogo platform={tg.platform} size={10} colored={tg.status !== SocialTargetStatus.FAILED} />
                              {tg.platform.toUpperCase()} · {tg.status === SocialTargetStatus.FAILED
                                ? (isVi ? 'Lỗi' : 'Failed')
                                : tg.status === SocialTargetStatus.PENDING
                                  ? (isVi ? 'Chờ đăng' : 'Pending')
                                  : tg.status === SocialTargetStatus.SCHEDULED
                                    ? (isVi ? 'Hẹn giờ' : 'Scheduled')
                                    : tg.status}
                            </span>
                          )
                        )}
                        {extraTargets > 0 && (
                          <button
                            type="button"
                            onClick={() => setDetailItem({ post: p, targets })}
                            className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-black cursor-pointer hover:bg-indigo-100"
                          >
                            +{extraTargets} {isVi ? 'kênh' : 'more'}
                          </button>
                        )}
                      </div>

                      {/* Single-line compact error summary */}
                      {failedTargets.length > 0 && (
                        <div
                          className="mt-1 text-[10.5px] text-rose-600 truncate max-w-md font-medium"
                          title={failedTargets.map((ft) => `${ft.platform.toUpperCase()}: ${formatSocialTargetError(ft.errorMessage)}`).join('\n')}
                        >
                          <strong>{failedTargets[0].platform.toUpperCase()}:</strong> {formatSocialTargetError(failedTargets[0].errorMessage)}
                          {failedTargets.length > 1 ? ` (+${failedTargets.length - 1})` : ''}
                        </div>
                      )}
                    </div>
                  </div>
                </td>

                {/* Colored Status Pill */}
                <td className="py-3 px-4 whitespace-nowrap">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusBadge.cls}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
                    {statusBadge.label}
                  </span>
                  {p.scheduledAt && p.status === SocialPostStatus.SCHEDULED && (
                    <div className="text-[10px] text-slate-400 mt-1 font-mono">
                      {new Date(p.scheduledAt).toLocaleString(isVi ? 'vi-VN' : 'en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  )}
                </td>

                {/* Clean Metrics Column */}
                <td className="py-3 px-4 text-xs whitespace-nowrap">
                  {hasMetrics ? (
                    <div className="space-y-0.5">
                      <div className="text-[11px] text-slate-500">
                        {totalReach.toLocaleString()} reach · {totalEng.toLocaleString()} eng
                      </div>
                      <div className="font-semibold text-slate-700">
                        {totalClicks} clicks · <span className="text-emerald-600 font-black">${totalRev.toFixed(2)}</span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400 font-medium">—</span>
                  )}
                </td>

                {/* Mini Evergreen Toggle Switch */}
                <td className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={p.evergreenEnabled}
                    title={p.evergreenEnabled ? `Evergreen mỗi ${p.evergreenIntervalDays || 21} ngày` : 'Bật tự động đăng lại Evergreen'}
                    onClick={async () => {
                      await apiClient.put(API_ENDPOINTS.ADMIN.SOCIAL_POST_EVERGREEN(p.id), {
                        enabled: !p.evergreenEnabled,
                        intervalDays: p.evergreenIntervalDays || 21,
                      });
                      notify(!p.evergreenEnabled ? `Đã bật Evergreen mỗi ${p.evergreenIntervalDays || 21} ngày` : 'Đã tắt Evergreen');
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        p.evergreenEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                          p.evergreenEnabled ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </span>
                    {p.evergreenEnabled && (
                      <span className="text-[10px] font-bold text-emerald-600">{p.evergreenIntervalDays || 21}d</span>
                    )}
                  </button>
                </td>

                {/* Prioritized Action Controls */}
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    {p.status !== SocialPostStatus.PUBLISHED ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POST_RETRY(p.id));
                            const updated = res.data?.data;
                            await loadAll();
                            if (updated?.status === 'FAILED') {
                              notify(
                                isVi
                                  ? 'Đăng bài thất bại — hãy bấm "Chi tiết" để xem lỗi cụ thể từ Facebook/Instagram.'
                                  : 'Publish failed — click Details to inspect the Meta API error.',
                                'err'
                              );
                            } else {
                              notify(isVi ? 'Đã đăng thành công — link bài trên MXH sẽ tự hiện ngay!' : 'Published — live link will appear shortly!');
                              scheduleAutoLinkRefresh();
                            }
                          } catch (err: unknown) {
                            const msg =
                              (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
                              (err as { message?: string })?.message ||
                              (isVi ? 'Không thể đăng bài lúc này.' : 'Failed to publish post.');
                            notify(msg, 'err');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-black bg-blue-600 hover:bg-blue-700 text-white shadow-2xs cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        {p.status === SocialPostStatus.PARTIAL
                          ? isVi ? 'Đăng lại' : 'Retry'
                          : isVi ? 'Đăng ngay' : 'Publish'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POST_REPOST_NOW(p.id));
                          notify(isVi ? 'AI đã viết góc nhìn mới & đưa vào lịch đăng Evergreen!' : 'Evergreen repost scheduled!');
                          await loadAll();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                      >
                        <Repeat size={12} /> Repost
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDetailItem({ post: p, targets })}
                      title={isVi ? 'Xem & sửa chi tiết' : 'View details'}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 cursor-pointer transition"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.delete(API_ENDPOINTS.ADMIN.SOCIAL_POST_DELETE(p.id));
                        notify(isVi ? 'Đã xóa bài viết khỏi lịch đăng.' : 'Post deleted from schedule.');
                        await loadAll();
                      }}
                      title={isVi ? 'Xóa bài viết' : 'Delete post'}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 cursor-pointer transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
                    );
                  })}
          </AdminTableShell>
                {filteredPosts.length > 0 && (
                  <Pagination
                    currentPage={postPage}
                    totalItems={filteredPosts.length}
                    pageSize={postPageSize}
                    onPageChange={setPostPage}
                    onPageSizeChange={(nextSize) => {
                      setPostPageSize(nextSize);
                      setPostPage(1);
                    }}
                    pageSizeOptions={[10, 20, 30, 50]}
                    itemName={isVi ? 'bài đăng' : 'posts'}
                  />
                )}
                </>
                ) : (
                  <SocialCalendarPlanner
                    posts={filteredPosts.map(({ post: p, targets }) => ({
                      id: p.id,
                      caption: p.baseCaption,
                      mediaUrls: p.mediaUrls,
                      status: p.status,
                      publishMode: p.publishMode,
                      scheduledAt: p.scheduledAt,
                      createdAt: p.createdAt,
                      targets: targets.map((t) => ({
                        id: t.id,
                        platform: t.platform,
                        status: t.status,
                        platformPostUrl: t.publishedUrl,
                      })),
                    }))}
                    isVi={isVi}
                    onSelectPost={(plannerPost) => {
                      const found = filteredPosts.find((x) => x.post.id === plannerPost.id);
                      if (found) setDetailItem(found);
                    }}
                    onCreateAtSlot={(dateTimeLocal) => {
                      setPublishMode(SocialPublishMode.QUEUE);
                      setNextSlotPreview(dateTimeLocal.replace('T', ' '));
                      setTab(SocialTab.COMPOSE);
                      notify(
                        isVi
                          ? `Đã chọn khung giờ ${dateTimeLocal.replace('T', ' ')} — soạn bài rồi bấm Hẹn lịch!`
                          : `Selected slot ${dateTimeLocal.replace('T', ' ')} — compose and schedule!`
                      );
                    }}
                  />
                )}
              </div>
            );
          })()}
        </div>
      )}
      {/* ==================== TAB 3: DIRECT MULTI-APP CHANNELS & SCHEDULE ==================== */}
      {tab === SocialTab.SETTINGS && (
        <div className="space-y-5">
          {/* Direct Multi-App Facebook / Instagram / Threads / TikTok Panel */}
          <DirectSocialAppsPanel
            isVi={isVi}
            channels={channels}
            onNotify={notify}
            onChannelsConnected={loadAll}
          />

          {/* Unified Clean Operational Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['ALL', isVi ? 'Tất cả' : 'All', channels.length],
                  ['facebook', 'Facebook', channels.filter((c) => (c.platform || '').toLowerCase().includes('facebook')).length],
                  ['instagram', 'Instagram', channels.filter((c) => (c.platform || '').toLowerCase().includes('instagram')).length],
                  ['threads', 'Threads', channels.filter((c) => (c.platform || '').toLowerCase().includes('thread')).length],
                  ['tiktok', 'TikTok', channels.filter((c) => (c.platform || '').toLowerCase().includes('tiktok')).length],
                ] as const
              ).map(([pk, plabel, cnt]) => {
                const isActive = channelPlatFilter === pk;
                return (
                  <button
                    key={pk}
                    type="button"
                    onClick={() => setChannelPlatFilter(pk)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {pk !== 'ALL' && <SocialBrandLogo platform={pk} size={13} colored={!isActive} />}
                    <span>{plabel}</span>
                    <span className={`text-[10px] font-mono px-1.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {channels.length >= 4 && (
                <input
                  value={channelSearch}
                  onChange={(e) => setChannelSearch(e.target.value)}
                  placeholder={isVi ? 'Tìm Page / @handle...' : 'Search Page / @handle...'}
                  className="h-8 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 w-44"
                />
              )}
              <div className="w-44">
                <AdminSearchableSelect
                  value={channelFilter}
                  onChange={(val) => setChannelFilter(val as ChannelFilterMode)}
                  searchable={false}
                  options={[
                    { value: ChannelFilterMode.ALL, label: isVi ? `Mọi trạng thái (${channels.length})` : `All Status (${channels.length})` },
                    { value: ChannelFilterMode.ACTIVE, label: isVi ? `Đang bật (${activeReadyChannels.length})` : `Active (${activeReadyChannels.length})` },
                    { value: ChannelFilterMode.INACTIVE, label: isVi ? `Tạm dừng (${channels.length - activeReadyChannels.length})` : `Paused (${channels.length - activeReadyChannels.length})` },
                  ]}
                />
              </div>
              <button
                type="button"
                onClick={loadAll}
                className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <RefreshCw size={12} />
                {isVi ? 'Làm mới' : 'Refresh'}
              </button>
            </div>
          </div>

          {/* Smart Channel Cards Grid */}
          {filteredChannels.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-2">
              <div className="text-sm font-black text-slate-800">
                {isVi ? 'Chưa có kênh mạng xã hội nào trong mục này' : 'No social channels in this view'}
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {isVi
                  ? 'Bấm "+ Thêm App MXH" ở khung phía trên để nhập App ID & Secret (Facebook, Instagram, Threads, TikTok) rồi bấm "Kết nối Kênh" ngay trên web!'
                  : 'Click "+ Add Social App" above to enter your App ID & Secret (Facebook, Instagram, Threads, TikTok) and connect channels directly.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredChannels.map((ch) => {
                const meta = getPlatformMeta(ch.platform);
                const settingMeta = defaultSettingFieldForPlatform(ch.platform);
                const isOn = (ch.active ?? true) && ch.status === SocialChannelStatus.ACTIVE;
                const isExpired = ch.status === SocialChannelStatus.EXPIRED;
                const isDisconnected = ch.status === SocialChannelStatus.DISCONNECTED;
                const isEditing = editingChannelId === ch.id;
                const isConfirmingDisconnect = confirmDisconnectId === ch.id;
                const isBusy = busyChannelId === ch.id;
                const currentSettingVal = ch.platformSettings?.[settingMeta.key];

                return (
                  <div
                    key={ch.id}
                    className={`bg-white border rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all ${
                      isExpired
                        ? 'border-rose-300 bg-rose-50/20'
                        : isOn
                        ? 'border-slate-200 hover:border-indigo-300 shadow-2xs'
                        : 'border-slate-200 opacity-80 bg-slate-50/50'
                    }`}
                  >
                    {/* Card Top: Platform + Name + Status */}
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {ch.avatarUrl ? (
                            <img
                              src={ch.avatarUrl}
                              alt={ch.name}
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.badgeBg}`}>
                              <SocialBrandLogo platform={ch.platform} size={18} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 truncate">{ch.name}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${meta.badgeBg}`}>
                                <SocialBrandLogo platform={ch.platform} size={9} />
                                {ch.platform}
                              </span>
                              {ch.platformSettings?._provider === SOCIAL_PROVIDER_DIRECT_META && (
                                ch.platformSettings?._connectionMode === SOCIAL_CONNECTION_MODE.BM_TOKEN ? (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-black uppercase whitespace-nowrap shrink-0">
                                    {typeof ch.platformSettings?._bmLabel === 'string' && ch.platformSettings._bmLabel.trim()
                                      ? `BM · ${ch.platformSettings._bmLabel.trim()}`
                                      : isVi ? 'Có BM' : 'BM Token'}
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black uppercase whitespace-nowrap shrink-0">
                                    {isVi ? 'Không BM' : 'No BM'}
                                  </span>
                                )
                              )}
                              {ch.handle && (
                                <span className="text-[11px] text-slate-500 truncate">{ch.handle}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Status Badge + Compact Unlink Button */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                              isExpired
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : isDisconnected
                                ? 'bg-slate-100 text-slate-600 border-slate-300'
                                : isOn
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {isExpired
                              ? isVi ? 'Hết hạn' : 'Expired'
                              : isDisconnected
                              ? isVi ? 'Đã gỡ' : 'Removed'
                              : isOn
                              ? isVi ? 'Đang bật' : 'Active'
                              : isVi ? 'Tạm dừng' : 'Paused'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChannelId(null);
                              setConfirmDisconnectId(isConfirmingDisconnect ? null : ch.id);
                            }}
                            title={isVi ? 'Hủy kết nối kênh này' : 'Disconnect channel'}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer"
                          >
                            <Unlink size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Platform setting badge if configured */}
                      {currentSettingVal && !isEditing && (
                        <div className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 truncate">
                          {settingMeta.key}: <strong>{currentSettingVal}</strong>
                        </div>
                      )}

                      {/* Inline Platform Settings Editor */}
                      {isEditing && (
                        <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2">
                          <div className="text-[10px] font-black uppercase text-indigo-800">{settingMeta.label}</div>
                          {(ch.platform || '').toLowerCase().includes('tiktok') ? (
                            <AdminSearchableSelect
                              value={
                                channelSettingVal ||
                                (ch.platformSettings?.tiktokPostMode === 'MEDIA_UPLOAD'
                                  ? 'MEDIA_UPLOAD'
                                  : String(ch.platformSettings?.tiktokPrivacyLevel || 'SELF_ONLY'))
                              }
                              onChange={setChannelSettingVal}
                              searchable={false}
                              options={TIKTOK_PUBLISH_MODE_OPTIONS.map((o) => ({
                                value: o.value,
                                label: isVi ? o.labelVi : o.labelEn,
                              }))}
                            />
                          ) : channelOptions.length > 0 ? (
                            <AdminSearchableSelect
                              value={channelSettingVal}
                              onChange={setChannelSettingVal}
                              placeholder={settingMeta.label}
                              options={channelOptions.map((o) => ({
                                value: String(o.id || o.name || ''),
                                label: String(o.name || o.id || ''),
                              }))}
                            />
                          ) : (
                            <input
                              value={channelSettingVal}
                              onChange={(e) => setChannelSettingVal(e.target.value)}
                              placeholder={settingMeta.label}
                              className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
                            />
                          )}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => saveChannelPlatformSetting(ch)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {isVi ? 'Lưu' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingChannelId(null)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer"
                            >
                              {isVi ? 'Hủy' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Safe 2-Step Disconnect Confirmation */}
                      {isConfirmingDisconnect && (
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                          <div className="text-[11px] font-bold text-rose-900 leading-snug">
                            {isVi
                              ? `Hủy kết nối "${ch.name}" khỏi website này?`
                              : `Disconnect "${ch.name}" from this website?`}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDisconnectChannel(ch)}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
                            >
                              {isVi ? 'Xác nhận gỡ khỏi web' : 'Confirm Remove'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDisconnectId(null)}
                              className="px-2 py-1 rounded-lg text-slate-600 text-[11px] font-bold hover:bg-white cursor-pointer"
                            >
                              {isVi ? 'Hủy' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Footer Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
                        <button
                          type="button"
                          disabled={isBusy || isDisconnected}
                          onClick={() => handleToggleChannelActive(ch)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                            isOn
                              ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          <Power size={11} />
                          {isOn ? (isVi ? 'Tạm dừng' : 'Pause') : (isVi ? 'Bật lại' : 'Resume')}
                        </button>
                        {ch.platformSettings?._provider === SOCIAL_PROVIDER_DIRECT_META && (
                          <button
                            type="button"
                            disabled={testingChannelId === ch.id}
                            onClick={() => handleTestChannel(ch)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <CheckCircle2 size={11} />
                            {testingChannelId === ch.id ? '...' : 'Test'}
                          </button>
                        )}
                        {ch.platformSettings?._provider === SOCIAL_PROVIDER_DIRECT_META &&
                          ['facebook', 'instagram', 'threads'].some((p) => (ch.platform || '').toLowerCase().includes(p)) && (
                          <button
                            type="button"
                            onClick={() => setAutoReplyChannel(ch)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                              Boolean(ch.platformSettings?.autoReplyEnabled)
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                            }`}
                          >
                            <MessageSquare size={11} />
                            {Boolean(ch.platformSettings?.autoReplyEnabled)
                              ? isVi ? 'Auto CMT: BẬT' : 'Auto CMT: ON'
                              : isVi ? 'Auto CMT' : 'Auto CMT'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openChannelSettings(ch)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                        >
                          {isVi ? 'Cấu hình' : 'Config'}
                        </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Smart Visual Peak Queue Slots Picker */}
          <form onSubmit={saveConnection} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                  <Clock size={14} className="text-indigo-600" />
                  {isVi ? 'Khung giờ vàng tự động lên lịch (Peak Queue Slots)' : 'Peak Auto-Queue Publishing Slots'}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isVi
                    ? `Bài viết mới sẽ tự động rải vào các giờ này (${queueSlots.length} khung/ngày · Múi giờ: GMT+7 · ${(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh').replace('Asia/Saigon', 'Asia/Ho_Chi_Minh')}).`
                    : `Queued posts automatically distribute across these slots (${queueSlots.length}/day · TZ: ${Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}).`}
                </p>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-brand-primary text-white hover:opacity-95 cursor-pointer shrink-0"
              >
                <Save size={14} /> {isVi ? 'Lưu khung giờ' : 'Save Schedule'}
              </button>
            </div>

            {/* Quick 1-Click Presets */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-bold text-slate-500 mr-1">{isVi ? 'Mẫu nhanh:' : 'Presets:'}</span>
              {(
                [
                  { label: isVi ? 'Nhẹ nhàng (2/ngày)' : 'Light (2/day)', slots: ['09:00', '20:00'] },
                  { label: isVi ? 'Tiêu chuẩn (3/ngày)' : 'Standard (3/day)', slots: ['09:00', '13:00', '20:00'] },
                  { label: isVi ? 'Săn Deal US (5/ngày)' : 'US Deals (5/day)', slots: ['08:00', '11:30', '15:00', '18:30', '21:00'] },
                ] as const
              ).map((preset) => {
                const isSame = JSON.stringify(queueSlots) === JSON.stringify(preset.slots);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setQueueSlots([...preset.slots])}
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
                      isSame
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Active Time Slot Chips + Visual Time Picker */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {queueSlots.map((slot) => (
                <span
                  key={slot}
                  className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-mono font-black"
                >
                  <Clock size={12} className="text-indigo-500" />
                  {slot}
                  <button
                    type="button"
                    onClick={() => removeQueueSlot(slot)}
                    title={isVi ? 'Xóa khung giờ này' : 'Remove slot'}
                    className="p-0.5 rounded-md text-indigo-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}

              <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1 pl-2">
                <input
                  type="time"
                  value={newSlotTime}
                  onChange={(e) => setNewSlotTime(e.target.value)}
                  className="text-xs font-mono font-bold bg-transparent text-slate-800 focus:outline-none cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => addQueueSlot(newSlotTime)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  <Plus size={12} /> {isVi ? 'Thêm giờ' : 'Add'}
                </button>
              </div>
            </div>

          </form>
        </div>
      )}

      {/* Post Detail Inspection Modal (Tab 2) */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-3 z-10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-black text-indigo-700">#{detailItem.post.id}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-700">
                  {detailItem.post.status}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                  {detailItem.post.publishMode}
                </span>
                {detailItem.post.scheduledAt && (
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock size={11} /> {new Date(detailItem.post.scheduledAt).toLocaleString()}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Funnel KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Reach / Views</div>
                  <div className="text-base font-black text-indigo-700">{(detailItem.post.impressionsCount ?? 0).toLocaleString()}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">{isVi ? 'Tương tác' : 'Engagements'}</div>
                  <div className="text-base font-black text-sky-700">{(detailItem.post.engagementsCount ?? 0).toLocaleString()}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Web Clicks</div>
                  <div className="text-base font-black text-slate-900">{detailItem.post.clicksCount}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold uppercase text-slate-500">{isVi ? 'Doanh thu' : 'Revenue'}</div>
                  <div className="text-base font-black text-emerald-700">${Number(detailItem.post.revenueAmount ?? 0).toFixed(2)}</div>
                </div>
              </div>

              {/* Source Link & First Comment & Thread Info */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-black text-slate-700 uppercase text-[10px]">
                    {isVi ? 'Nội dung gốc & Cài đặt' : 'Base Content & Settings'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {detailItem.post.evergreenEnabled && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        Evergreen: {detailItem.post.evergreenIntervalDays || 21}d (đã lặp {detailItem.post.evergreenRepostCount || 0} lần)
                      </span>
                    )}
                    {detailItem.post.linkUrl && (
                      <a
                        href={detailItem.post.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline"
                      >
                        {isVi ? 'Mở bài viết gốc' : 'Open Source URL'} <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>
                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">{detailItem.post.baseCaption}</p>
                {detailItem.post.firstComment && (
                  <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                    <strong>First Comment (Delay {detailItem.post.firstCommentDelayMinutes ?? 0}p):</strong>{' '}
                    {detailItem.post.firstComment}
                  </div>
                )}
                {detailItem.post.threadParts && detailItem.post.threadParts.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-1">
                    <div className="text-[10px] font-black uppercase text-slate-500">Thread Replies:</div>
                    {detailItem.post.threadParts.map((tp, idx) => (
                      <div key={idx} className="text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                        <strong>#{idx + 2}:</strong> {tp}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Per-Channel Targets Breakdown */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black uppercase text-slate-600">
                    {isVi ? `Chi tiết theo từng kênh MXH (${detailItem.targets.length})` : `Per-Channel Breakdown (${detailItem.targets.length})`}
                  </div>
                  <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[10.5px] font-bold">
                    <button
                      type="button"
                      onClick={() => setDetailViewMode('phone')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer transition ${
                        detailViewMode === 'phone' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Smartphone size={11} /> {isVi ? 'Điện thoại' : 'Phone'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailViewMode('text')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer transition ${
                        detailViewMode === 'text' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Eye size={11} /> {isVi ? 'Văn bản' : 'Text'}
                    </button>
                  </div>
                </div>

                {detailViewMode === 'phone' ? (
                  <div
                    className={`grid gap-4 ${
                      detailItem.targets.length <= 1
                        ? 'grid-cols-1 max-w-sm mx-auto'
                        : 'grid-cols-1 md:grid-cols-2'
                    }`}
                  >
                    {detailItem.targets.map((tg) => {
                      const plat = (tg.platform || 'facebook').trim().toLowerCase();
                      const meta = getPlatformMeta(plat);
                      const matchedCh = channels.find((c) => c.id === tg.channelId);
                      const handleName = matchedCh?.name || `${plat.charAt(0).toUpperCase() + plat.slice(1)} Official`;
                      const imgs =
                        tg.platformMediaUrls && tg.platformMediaUrls.length > 0
                          ? tg.platformMediaUrls
                          : detailItem.post.mediaUrls || [];

                      return (
                        <div key={tg.id} className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5 px-1">
                            <div className="flex items-center gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${meta.badgeBg}`}>
                                <SocialBrandLogo platform={tg.platform} size={10} />
                                {meta.short}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                  tg.status === SocialTargetStatus.PUBLISHED
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : tg.status === SocialTargetStatus.FAILED
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {tg.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {tg.status === SocialTargetStatus.PUBLISHED && tg.externalPostId && matchedCh?.platformSettings?._provider === SOCIAL_PROVIDER_DIRECT_META && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCommentModalTarget({
                                      targetId: tg.id,
                                      channelName: matchedCh.name,
                                      platform: tg.platform,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  <MessageSquare size={10} /> {isVi ? 'Bình luận' : 'Comments'}
                                </button>
                              )}
                              {tg.publishedUrl && (
                                <a
                                  href={tg.publishedUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700"
                                >
                                  {isVi ? 'Xem bài' : 'Live'} <ExternalLink size={10} />
                                </a>
                              )}
                            </div>
                          </div>

                          <SocialMobilePhonePreview
                            platform={plat}
                            handleName={handleName}
                            caption={tg.customCaption || detailItem.post.baseCaption || ''}
                            onCaptionChange={() => {}}
                            charLimit={meta.charLimit}
                            mediaUrls={imgs}
                            hasCustomMedia={false}
                            mediaType={(detailItem.post.mediaType as SocialMediaType) || SocialMediaType.IMAGE}
                            needsMedia={false}
                            linkUrl={detailItem.post.linkUrl || ''}
                            title={handleName}
                            firstComment={tg.customFirstComment || detailItem.post.firstComment || ''}
                            viewMode="preview"
                            isVi={isVi}
                            hasConnectedChannels={true}
                            onOpenMinio={() => {}}
                            onOpenStock={() => {}}
                            onResetMedia={() => {}}
                            onRegenerate={() => {}}
                            regenerating={false}
                          />

                          {tg.errorMessage && (
                            <div className="p-2.5 rounded-xl bg-rose-100/70 border border-rose-200 text-rose-800 text-[11px] font-bold">
                              {formatSocialTargetError(tg.errorMessage)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                detailItem.targets.map((tg) => {
                  const meta = getPlatformMeta(tg.platform);
                  return (
                    <div
                      key={tg.id}
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        tg.status === SocialTargetStatus.FAILED
                          ? 'bg-rose-50/40 border-rose-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${meta.badgeBg}`}>
                            <SocialBrandLogo platform={tg.platform} size={10} />
                            {meta.short}
                          </span>
                          <span className="text-xs font-black uppercase text-slate-800">{tg.platform}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              tg.status === SocialTargetStatus.PUBLISHED
                                ? 'bg-emerald-100 text-emerald-800'
                                : tg.status === SocialTargetStatus.FAILED
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {tg.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {tg.publishedAt && (
                            <span className="text-[11px] text-slate-500">
                              {new Date(tg.publishedAt).toLocaleString()}
                            </span>
                          )}
                          {tg.status === SocialTargetStatus.PUBLISHED && tg.externalPostId && (() => {
                            const matchedCh = channels.find((c) => c.id === tg.channelId);
                            if (matchedCh?.platformSettings?._provider !== SOCIAL_PROVIDER_DIRECT_META) return null;
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  setCommentModalTarget({
                                    targetId: tg.id,
                                    channelName: matchedCh.name,
                                    platform: tg.platform,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                <MessageSquare size={11} /> {isVi ? 'Bình luận' : 'Comments'}
                              </button>
                            );
                          })()}
                          {tg.publishedUrl && (
                            <a
                              href={tg.publishedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700"
                            >
                              {isVi ? 'Xem bài trên MXH' : 'View Live Post'} <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      </div>

                      {tg.customCaption && (
                        <div className="text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-3 whitespace-pre-wrap leading-relaxed">
                          {tg.customCaption}
                        </div>
                      )}

                      {tg.customFirstComment && (
                        <div className="text-[11px] text-slate-600 bg-indigo-50/50 border border-indigo-100 rounded-xl px-3 py-2 break-all">
                          <strong>{isVi ? 'Bình luận đầu:' : 'First Comment:'}</strong> {tg.customFirstComment}
                        </div>
                      )}

                      {tg.platformMediaUrls && tg.platformMediaUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {tg.platformMediaUrls.map((mUrl, idx) => (
                            <a
                              key={idx}
                              href={mUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="block w-24 h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:opacity-90"
                            >
                              <img src={mUrl} alt={`${tg.platform} media ${idx + 1}`} className="w-full h-full object-cover" />
                            </a>
                          ))}
                        </div>
                      )}

                      {tg.errorMessage && (
                        <div className="p-3 rounded-xl bg-rose-100/70 border border-rose-200 text-rose-800 space-y-1">
                          <div className="text-[12px] font-bold leading-snug">
                            {formatSocialTargetError(tg.errorMessage)}
                          </div>
                          {formatSocialTargetError(tg.errorMessage) !== tg.errorMessage && (
                            <div className="text-[10px] font-mono opacity-70 break-all">
                              Chi tiết kỹ thuật: {tg.errorMessage}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
                )}
              </div>

              {/* Modal Footer Quick Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                {detailItem.post.status !== SocialPostStatus.PUBLISHED && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POST_RETRY(detailItem.post.id));
                      notify(isVi ? 'Đã gửi lệnh đăng lại!' : 'Retry triggered!');
                      setDetailItem(null);
                      await loadAll();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 cursor-pointer"
                  >
                    <RotateCcw size={13} /> {isVi ? 'Đăng lại ngay' : 'Retry Publish'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 cursor-pointer"
                >
                  {isVi ? 'Đóng' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Direct Social Comment Inbox Modal */}
      {commentModalTarget && (
        <SocialCommentsModal
          targetId={commentModalTarget.targetId}
          channelName={commentModalTarget.channelName}
          platform={commentModalTarget.platform}
          isVi={isVi}
          onClose={() => setCommentModalTarget(null)}
          onNotify={notify}
        />
      )}

      {/* Channel Keyword Auto-Reply Config Modal */}
      {autoReplyChannel && (
        <ChannelAutoReplyModal
          channelId={autoReplyChannel.id}
          channelName={autoReplyChannel.name}
          initialEnabled={Boolean(autoReplyChannel.platformSettings?.autoReplyEnabled)}
          initialKeywords={String(autoReplyChannel.platformSettings?.autoReplyKeywords || '')}
          initialTemplates={String(autoReplyChannel.platformSettings?.autoReplyTemplates || '')}
          isVi={isVi}
          onClose={() => setAutoReplyChannel(null)}
          onSaved={loadAll}
          onNotify={notify}
        />
      )}

      {/* MinIO + Pixabay/Unsplash Stock Media Picker Modal */}
      <MediaLibraryModal
        isOpen={mediaModalOpen}
        onClose={() => setMediaModalOpen(false)}
        onSelect={appendMediaUrl}
        defaultFolder="articles"
        initialTab={mediaModalTab}
        title={(() => {
          if (mediaModalTarget === 'shared') {
            return isVi ? 'Chọn ảnh dùng chung (MinIO / Stock)' : 'Select Shared Media (MinIO / Stock)';
          }
          let targetLabel = mediaModalTarget.toUpperCase();
          if (mediaModalTarget.startsWith('ch:')) {
            const cid = Number(mediaModalTarget.slice(3));
            const matched = activeReadyChannels.find((c) => c.id === cid);
            if (matched?.name) targetLabel = matched.name;
          }
          return isVi
            ? `Chọn ảnh riêng cho ${targetLabel} (MinIO / Stock)`
            : `Select Custom Media for ${targetLabel}`;
        })()}
      />

      <AiImageGeneratorModal
        open={aiImgModalOpen}
        onClose={() => setAiImgModalOpen(false)}
        initialIdea={title || summary || Object.values(captions).find(Boolean) || ''}
        slugHint={title || ''}
        sourceUrl={(() => {
          const pickedPost = pickedPostId ? sitePosts.find((p) => String(p.id) === pickedPostId) : undefined;
          const st =
            (pickedStoreId ? siteStores.find((s) => String(s.id) === pickedStoreId) : undefined) ||
            (pickedPost ? resolveStoreForPost(pickedPost) : undefined);
          const rawDomain = st?.displayDomain?.trim();
          if (rawDomain) {
            return /^https?:\/\//i.test(rawDomain) ? rawDomain : `https://${rawDomain.replace(/^\/+/, '')}`;
          }
          if (st?.afWebsite?.trim()) return st.afWebsite.trim();
          return linkUrl || '';
        })()}
        postId={pickedPostId ? Number(pickedPostId) : null}
        storeId={pickedStoreId ? Number(pickedStoreId) : null}
        defaultSize={
          selectedIds.length > 0 &&
          selectedIds.every((id) => {
            const ch = channels.find((c) => c.id === id);
            return (ch?.platform || '').toLowerCase().includes('tiktok');
          })
            ? '1024x1536'
            : '1024x1024'
        }
        onSelectImage={(url) => {
          setMediaUrlsText(url);
          rememberTrayUrl(url, false);
          notify(isVi ? 'Đã tạo & tích xanh ảnh AI vào khay bài đăng!' : 'AI image generated & selected!');
        }}
      />
    </div>
  );
}

export default function AdminSocialHubPage() {
  return <SocialHubCore />;
}
