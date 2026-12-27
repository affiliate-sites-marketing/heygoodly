'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { SocialPostLifecycleStatus, WebPostStatus } from '@/constants/enums';
import { useAdminI18n } from '@/context/AdminI18nContext';
import RichTextEditor from './RichTextEditor';
import AdminSearchableSelect from './AdminSearchableSelect';
import SocialBrandLogo from './SocialBrandLogo';
import SocialMobilePhonePreview from '@/app/admin/social/_components/SocialMobilePhonePreview';
import { sanitizeHtml } from '@/lib/security/sanitizeHtml';

interface QualityGateResult {
  score: number;
  wordCount: number;
  passed: boolean;
  issues: string[];
}

interface LinkedSocialRow {
  post: {
    id: number;
    sourceId?: number | null;
    status: string;
    baseCaption: string;
    firstComment?: string | null;
    linkUrl?: string | null;
    mediaUrls?: string[];
    scheduledAt?: string | null;
    publishedAt?: string | null;
    createdAt?: string | null;
    updatedAt?: string | null;
  };
  targets: {
    id: number;
    channelId?: number | null;
    platform: string;
    status: string;
    customCaption?: string | null;
    customFirstComment?: string | null;
    platformMediaUrls?: string[] | null;
    publishedUrl?: string | null;
    errorMessage?: string | null;
  }[];
}

interface Props {
  postId: number | null;
  initialTab?: 'web' | 'social';
  onClose: () => void;
  onUpdated: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

export default function AiJobReviewDrawer({ postId, initialTab = 'web', onClose, onUpdated, onNotify }: Props) {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rewriting, setRewriting] = useState(false);

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [webPublishedAt, setWebPublishedAt] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [bodyMode, setBodyMode] = useState<'preview' | 'editor' | 'html'>('preview');
  const [drawerTab, setDrawerTab] = useState<'web' | 'social'>('web');
  const [socialViewMode, setSocialViewMode] = useState<'phone' | 'card'>('phone');
  const [linkedSocials, setLinkedSocials] = useState<LinkedSocialRow[]>([]);
  const [channelNameMap, setChannelNameMap] = useState<Record<number, string>>({});
  const [publishingSocialId, setPublishingSocialId] = useState<number | null>(null);
  const [qualityGate, setQualityGate] = useState<QualityGateResult | null>(null);

  // Feedback rewrite controls
  const [feedback, setFeedback] = useState('');
  const [structurePreset, setStructurePreset] = useState('AIDA_CONCISE');
  const [saveAsRule, setSaveAsRule] = useState(false);

  useEffect(() => {
    if (!postId) return;
    setDrawerTab(initialTab);
    let active = true;
    setLoading(true);
    apiClient
      .get(API_ENDPOINTS.ADMIN.POST_DETAIL(postId))
      .then(async (res) => {
        if (!active) return;
        const p = res.data?.data;
        if (!p) return;
        setTitle(p.title || '');
        setExcerpt(p.excerpt || '');
        setContent(p.content || '');
        setStatus(p.status || 'DRAFT');
        setWebPublishedAt(p.publishedAt || null);
        setSlug(p.slug || '');
        setHeroImage(p.image || '');
        setDrawerTab(initialTab);
        try {
          const [qgRes, socRes, chRes] = await Promise.allSettled([
            apiClient.post(API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_QUALITY_CHECK, {
              title: p.title || '',
              content: p.content || '',
            }),
            apiClient.get(`${API_ENDPOINTS.ADMIN.SOCIAL_POSTS_DETAILED}?size=200`),
            apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_CHANNELS),
          ]);
          if (active && qgRes.status === 'fulfilled') {
            setQualityGate(qgRes.value.data?.data || null);
          }
          if (active && chRes.status === 'fulfilled') {
            const chRaw = chRes.value.data?.data;
            const chList = Array.isArray(chRaw) ? chRaw : [];
            const map: Record<number, string> = {};
            for (const c of chList) {
              if (c && typeof c.id === 'number' && typeof c.name === 'string') {
                map[c.id] = c.name;
              }
            }
            setChannelNameMap(map);
          }
          if (active && socRes.status === 'fulfilled') {
            const payload = socRes.value.data?.data;
            const rawList = Array.isArray(payload?.content) ? payload.content : Array.isArray(payload) ? payload : [];
            const normalized: LinkedSocialRow[] = rawList.map((r: any) => (r?.post ? r : { post: r, targets: [] }));
            const matched = normalized.filter((row) => {
              if (Number(row.post?.sourceId) === Number(postId)) return true;
              if (p.slug && row.post?.linkUrl && row.post.linkUrl.includes(p.slug)) return true;
              return false;
            });
            setLinkedSocials(matched);
          }
        } catch {}
      })
      .catch(() => onNotify('Không tải được chi tiết bài viết để duyệt.', 'err'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [postId]);

  if (!postId) return null;

  async function handlePublishSocialDraft(socialPostId: number) {
    setPublishingSocialId(socialPostId);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_POST_RETRY(socialPostId));
      const updated = res.data?.data;
      // Reload linked social list
      const socRes = await apiClient.get(`${API_ENDPOINTS.ADMIN.SOCIAL_POSTS_DETAILED}?size=200`);
      const payload = socRes.data?.data;
      const rawList = Array.isArray(payload?.content) ? payload.content : Array.isArray(payload) ? payload : [];
      const normalized: LinkedSocialRow[] = rawList.map((r: any) => (r?.post ? r : { post: r, targets: [] }));
      setLinkedSocials(
        normalized.filter((row) => Number(row.post?.sourceId) === Number(postId) || (slug && row.post?.linkUrl?.includes(slug)))
      );
      if (updated?.status === SocialPostLifecycleStatus.FAILED) {
        onNotify('Đăng bài MXH thất bại — kiểm tra lỗi kênh bên dưới.', 'err');
      } else {
        onNotify('Đã duyệt & đăng bài lên Mạng Xã Hội thành công!');
      }
      onUpdated();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        'Không thể đăng bài MXH lúc này.';
      onNotify(msg, 'err');
    } finally {
      setPublishingSocialId(null);
    }
  }

  async function handleDeleteSocialDraft(socialPostId: number) {
    try {
      await apiClient.delete(API_ENDPOINTS.ADMIN.SOCIAL_POST_DELETE(socialPostId));
      setLinkedSocials((prev) => prev.filter((r) => r.post.id !== socialPostId));
      onNotify('Đã xóa bản nháp MXH.');
      onUpdated();
    } catch {
      onNotify('Không thể xóa bài MXH.', 'err');
    }
  }

  async function handleRewrite() {
    if (!postId) return;
    setRewriting(true);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.AI_POST_REWRITE(postId), {
        feedback: feedback.trim() || 'Viết lại theo cấu trúc AIDA ngắn gọn, loại bỏ chi tiết thừa, giữ nguyên link affiliate.',
        structurePreset,
        applyToPost: true,
        saveAsRule,
      });
      const d = res.data?.data;
      if (d) {
        if (d.title) setTitle(d.title);
        if (d.excerpt) setExcerpt(d.excerpt);
        if (d.content) setContent(d.content);
        if (d.qualityGate) setQualityGate(d.qualityGate);
      }
      setFeedback('');
      onUpdated();
      onNotify(
        saveAsRule
          ? 'AI đã viết lại bài theo Feedback và lưu bài học vào Kho Kiến Thức!'
          : 'AI đã viết lại bài viết thành công!'
      );
    } catch {
      onNotify('Viết lại bài bằng AI thất bại.', 'err');
    } finally {
      setRewriting(false);
    }
  }

  async function handleSave(targetStatus: 'DRAFT' | 'PUBLISHED') {
    if (!postId) return;
    setSaving(true);
    try {
      await apiClient.put(API_ENDPOINTS.ADMIN.POST_DETAIL(postId), {
        title: title.trim(),
        excerpt: excerpt.trim(),
        content,
        status: targetStatus,
      });
      setStatus(targetStatus);
      onUpdated();
      onNotify(
        targetStatus === WebPostStatus.PUBLISHED
          ? 'Đã duyệt & xuất bản bài viết lên Website thành công!'
          : 'Đã lưu thay đổi bản nháp!'
      );
      if (targetStatus === WebPostStatus.PUBLISHED) onClose();
    } catch {
      onNotify('Lưu bài viết thất bại.', 'err');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-4xl bg-white h-full shadow-2xl flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800">
                POST #{postId}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  status === WebPostStatus.PUBLISHED
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {status === WebPostStatus.PUBLISHED
                  ? isVi ? 'ĐÃ XUẤT BẢN' : 'PUBLISHED'
                  : isVi ? 'BẢN NHÁP — CHỜ DUYỆT' : 'DRAFT — PENDING REVIEW'}
              </span>
              {webPublishedAt && status === WebPostStatus.PUBLISHED && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 font-mono">
                  <Clock size={10} />
                  {new Date(webPublishedAt).toLocaleString(isVi ? 'vi-VN' : 'en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour12: false,
                  })}
                </span>
              )}
              {qualityGate && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                    qualityGate.passed
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border border-rose-200 text-rose-700'
                  }`}
                >
                  <ShieldCheck size={11} /> {isVi ? `Điểm chất lượng: ${qualityGate.score}/100 (${qualityGate.wordCount} từ)` : `Quality Score: ${qualityGate.score}/100 (${qualityGate.wordCount} words)`}
                </span>
              )}
            </div>
            <h3 className="text-sm font-black text-slate-900 truncate mt-1">
              {status === WebPostStatus.PUBLISHED
                ? isVi ? 'Chỉnh sửa & Yêu cầu AI Viết lại bài viết' : 'Edit & Ask AI to Rewrite Article'
                : isVi ? 'Chỉnh sửa, Yêu cầu AI Viết lại & Duyệt bài nhanh' : 'Edit, AI Rewrite & Quick Approve'}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/admin/posts/${postId}/edit`}
              target="_blank"
              rel="noreferrer"
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1"
            >
              <ExternalLink size={12} /> Mở trình soạn thảo đầy đủ
            </a>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Drawer Sub-Tabs: Web SEO vs Linked Social Posts */}
        <div className="px-5 py-2 border-b border-slate-200 bg-white flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerTab('web')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
              drawerTab === 'web'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Globe size={13} /> Bài Web (SEO)
          </button>
          <button
            type="button"
            onClick={() => setDrawerTab('social')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
              drawerTab === 'social'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Share2 size={13} /> Bài Mạng Xã Hội đi kèm ({linkedSocials.length})
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">Đang tải nội dung bài viết...</div>
          ) : drawerTab === 'social' ? (
            <div className="space-y-3">
              {linkedSocials.length === 0 ? (
                <div className="py-12 text-center space-y-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6">
                  <div className="text-xs font-bold text-slate-600">
                    Chưa có bài Mạng Xã Hội nào đi kèm bài viết #{postId}.
                  </div>
                  <a
                    href={`/admin/ai-automation?mode=social&postId=${postId}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
                  >
                    <Share2 size={13} /> Tạo bài MXH cho bài viết này
                  </a>
                </div>
              ) : (
                linkedSocials.map(({ post: sp, targets }) => {
                  const thumb = sp.mediaUrls?.[0];
                  const isBusy = publishingSocialId === sp.id;
                  const pubTargets = targets.filter((t) => (t.status || '').toUpperCase() === SocialPostLifecycleStatus.PUBLISHED).length;
                  const failTargets = targets.filter((t) => (t.status || '').toUpperCase() === SocialPostLifecycleStatus.FAILED || Boolean(t.errorMessage)).length;
                  const effectiveStatus =
                    targets.length > 0 && failTargets === targets.length && pubTargets === 0
                      ? SocialPostLifecycleStatus.FAILED
                      : targets.length > 0 && pubTargets > 0 && failTargets > 0
                        ? SocialPostLifecycleStatus.PARTIAL
                        : (sp.status || SocialPostLifecycleStatus.DRAFT).toUpperCase();
                  return (
                    <div key={sp.id} className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3 shadow-2xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono font-black text-slate-500">SP #{sp.id}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              effectiveStatus === SocialPostLifecycleStatus.PUBLISHED
                                ? 'bg-emerald-100 text-emerald-700'
                                : effectiveStatus === SocialPostLifecycleStatus.PARTIAL
                                  ? 'bg-amber-100 text-amber-800'
                                  : effectiveStatus === SocialPostLifecycleStatus.SCHEDULED
                                    ? 'bg-blue-100 text-blue-700'
                                    : effectiveStatus === SocialPostLifecycleStatus.FAILED
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-violet-100 text-violet-700'
                            }`}
                          >
                            {effectiveStatus === SocialPostLifecycleStatus.PUBLISHED
                              ? isVi ? 'Đã đăng' : 'Published'
                              : effectiveStatus === SocialPostLifecycleStatus.PARTIAL
                                ? isVi ? 'Đăng 1 phần (Có kênh lỗi)' : 'Partial (Some Failed)'
                                : effectiveStatus === SocialPostLifecycleStatus.SCHEDULED
                                  ? isVi ? 'Đã hẹn giờ' : 'Scheduled'
                                  : effectiveStatus === SocialPostLifecycleStatus.FAILED
                                    ? isVi ? 'Thất bại' : 'Failed'
                                    : isVi ? 'Chờ duyệt' : 'Pending Review'}
                          </span>
                          {(() => {
                            const rawTime =
                              effectiveStatus === SocialPostLifecycleStatus.PUBLISHED || effectiveStatus === SocialPostLifecycleStatus.PARTIAL
                                ? sp.publishedAt || sp.updatedAt || sp.createdAt
                                : effectiveStatus === SocialPostLifecycleStatus.SCHEDULED
                                  ? sp.scheduledAt || sp.createdAt
                                  : sp.updatedAt || sp.scheduledAt || sp.createdAt;
                            if (!rawTime) return null;
                            const labelPrefix =
                              effectiveStatus === SocialPostLifecycleStatus.PUBLISHED
                                ? isVi ? 'Đã đăng lúc' : 'Published at'
                                : effectiveStatus === SocialPostLifecycleStatus.PARTIAL
                                  ? isVi ? 'Đăng 1 phần lúc' : 'Partial at'
                                  : effectiveStatus === SocialPostLifecycleStatus.SCHEDULED
                                    ? isVi ? 'Hẹn đăng lúc' : 'Scheduled for'
                                    : effectiveStatus === SocialPostLifecycleStatus.FAILED
                                      ? isVi ? 'Lỗi lúc' : 'Failed at'
                                      : isVi ? 'Tạo lúc' : 'Created at';
                            const formatted = new Date(rawTime).toLocaleString(isVi ? 'vi-VN' : 'en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour12: false,
                            });
                            return (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 font-mono">
                                <Clock size={10} /> {labelPrefix} {formatted}
                              </span>
                            );
                          })()}
                          {sp.linkUrl && (
                            <span className="text-[10.5px] font-mono text-indigo-600 truncate max-w-xs" title={sp.linkUrl}>
                              🔗 {sp.linkUrl}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {effectiveStatus !== SocialPostLifecycleStatus.PUBLISHED && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handlePublishSocialDraft(sp.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                              {isBusy
                                ? 'Đang đăng...'
                                : effectiveStatus === SocialPostLifecycleStatus.SCHEDULED
                                  ? 'Đăng ngay (Bỏ hẹn)'
                                  : effectiveStatus === SocialPostLifecycleStatus.FAILED || effectiveStatus === SocialPostLifecycleStatus.PARTIAL
                                    ? 'Thử đăng lại'
                                    : 'Duyệt & Đăng ngay'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteSocialDraft(sp.id)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                            title="Xóa bản nháp MXH này"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[10.5px] font-bold">
                          <button
                            type="button"
                            onClick={() => setSocialViewMode('phone')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                              socialViewMode === 'phone' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'
                            }`}
                          >
                            <Smartphone size={11} /> {isVi ? 'Xem Điện thoại' : 'Phone View'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSocialViewMode('card')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                              socialViewMode === 'card' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500'
                            }`}
                          >
                            <Eye size={11} /> {isVi ? 'Dạng thẻ' : 'Compact Card'}
                          </button>
                        </div>
                      </div>

                      {socialViewMode === 'phone' ? (
                        (() => {
                          const phoneTargets =
                            targets.length > 0
                              ? targets
                              : [
                                  {
                                    id: sp.id,
                                    channelId: null,
                                    platform: 'facebook',
                                    status: effectiveStatus,
                                    customCaption: sp.baseCaption,
                                    customFirstComment: sp.firstComment,
                                    platformMediaUrls: sp.mediaUrls || [],
                                    publishedUrl: null,
                                    errorMessage: null,
                                  },
                                ];
                          const useRowScroll = phoneTargets.length >= 4;
                          const gridCls =
                            phoneTargets.length <= 1
                              ? 'grid-cols-1 max-w-sm mx-auto'
                              : phoneTargets.length === 2
                                ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
                                : 'grid-cols-1 md:grid-cols-3';
                          return (
                            <div
                              className={
                                useRowScroll
                                  ? 'flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory'
                                  : `grid gap-4 ${gridCls}`
                              }
                            >
                              {phoneTargets.map((tg) => {
                                const plat = (tg.platform || 'facebook').toLowerCase();
                                const chName =
                                  (tg.channelId && channelNameMap[tg.channelId]) ||
                                  `${plat.charAt(0).toUpperCase() + plat.slice(1)} Channel`;
                                const cap = (tg.customCaption && tg.customCaption.trim()) || sp.baseCaption || '';
                                const fCmt = (tg.customFirstComment && tg.customFirstComment.trim()) || sp.firstComment || '';
                                const imgs =
                                  Array.isArray(tg.platformMediaUrls) && tg.platformMediaUrls.length > 0
                                    ? tg.platformMediaUrls
                                    : Array.isArray(sp.mediaUrls)
                                      ? sp.mediaUrls
                                      : [];
                                const limit =
                                  plat.includes('instagram') ? 2200 : plat.includes('thread') ? 500 : plat.includes('tiktok') ? 2200 : 63206;
                                return (
                                  <div
                                    key={tg.id}
                                    className={useRowScroll ? 'w-[320px] shrink-0 snap-start space-y-2' : 'space-y-2'}
                                  >
                                    <div className="flex items-center justify-between gap-1.5 px-1">
                                      <span className="inline-flex items-center gap-1 text-[10.5px] font-black text-slate-700 truncate">
                                        <SocialBrandLogo platform={plat} size={11} colored />
                                        {chName}
                                      </span>
                                      {tg.publishedUrl ? (
                                        <a
                                          href={tg.publishedUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black shrink-0"
                                        >
                                          Xem bài <ExternalLink size={10} />
                                        </a>
                                      ) : (
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                                            tg.status === SocialPostLifecycleStatus.FAILED
                                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                                              : 'bg-slate-100 text-slate-600 border-slate-200'
                                          }`}
                                        >
                                          {tg.status === SocialPostLifecycleStatus.FAILED ? (tg.errorMessage || 'Lỗi') : tg.status}
                                        </span>
                                      )}
                                    </div>
                                    <SocialMobilePhonePreview
                                      platform={plat}
                                      handleName={chName}
                                      caption={cap}
                                      onCaptionChange={() => {}}
                                      charLimit={limit}
                                      mediaUrls={imgs}
                                      hasCustomMedia={false}
                                      mediaType="IMAGE"
                                      needsMedia={false}
                                      linkUrl={sp.linkUrl || ''}
                                      title={title}
                                      firstComment={fCmt}
                                      viewMode="preview"
                                      isVi={isVi}
                                      hasConnectedChannels
                                      onOpenMinio={() => {}}
                                      onOpenStock={() => {}}
                                      onResetMedia={() => {}}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()
                      ) : (
                        <>
                          <div className="flex items-start gap-3">
                            {thumb && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={thumb}
                                alt=""
                                className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                              />
                            )}
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                                {sp.baseCaption}
                              </div>
                              {sp.firstComment && (
                                <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-800">
                                  <strong>Auto-Comment:</strong> {sp.firstComment}
                                </div>
                              )}
                            </div>
                          </div>

                          {targets.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                              {targets.map((tg) =>
                                tg.publishedUrl ? (
                                  <a
                                    key={tg.id}
                                    href={tg.publishedUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black"
                                  >
                                    <SocialBrandLogo platform={tg.platform} size={10} colored />
                                    {tg.platform.toUpperCase()} · Xem bài <ExternalLink size={10} />
                                  </a>
                                ) : (
                                  <span
                                    key={tg.id}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                      tg.status === SocialPostLifecycleStatus.FAILED
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                    }`}
                                  >
                                    <SocialBrandLogo platform={tg.platform} size={10} colored={tg.status !== SocialPostLifecycleStatus.FAILED} />
                                    {tg.platform.toUpperCase()} · {tg.status === SocialPostLifecycleStatus.FAILED ? (tg.errorMessage || 'Lỗi') : tg.status}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {/* AI Rewrite with Feedback Box */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-indigo-600" />
                    Yêu cầu AI viết lại bài theo Feedback của bạn
                  </div>
                  <div className="w-64">
                    <AdminSearchableSelect
                      value={structurePreset}
                      onChange={setStructurePreset}
                      searchable={false}
                      options={[
                        { value: 'AIDA_CONCISE', label: 'Cấu trúc AIDA ngắn gọn (Bỏ chi tiết thừa)' },
                        { value: 'SEO_REVIEW', label: 'Review SEO tiêu chuẩn (Chi tiết)' },
                      ]}
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Nhập feedback để AI viết lại (VD: Cắt bớt đoạn mở đầu dài dòng, nhấn mạnh ưu nhược điểm thực tế và CTA mã giảm giá theo cấu trúc AIDA)..."
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs text-slate-900"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={saveAsRule}
                    onClick={() => setSaveAsRule((v) => !v)}
                    className={`inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                      saveAsRule
                        ? 'bg-indigo-600/15 border-indigo-400 text-indigo-700'
                        : 'bg-white/70 border-indigo-200/80 text-indigo-900 hover:border-indigo-300'
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        saveAsRule ? 'bg-indigo-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                          saveAsRule ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </span>
                    <span>Lưu feedback này thành quy tắc trong Kho Kiến Thức AI (cho các bài sau)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRewrite}
                    disabled={rewriting}
                    className="h-8 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw size={12} className={rewriting ? 'animate-spin' : ''} />
                    {rewriting ? 'AI đang viết lại...' : 'Viết lại theo Feedback'}
                  </button>
                </div>
              </div>

              {qualityGate && qualityGate.issues.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                  <div className="font-black">Cảnh báo Quality Gate (0 Token):</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {qualityGate.issues.map((iss, idx) => (
                      <li key={idx}>{iss}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Direct Edit Fields */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tiêu đề bài viết</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-900"
                  />
                  {slug && <div className="text-[10px] font-mono text-slate-400 mt-1">Slug: /post/{slug}</div>}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tóm tắt ngắn (Excerpt / Meta Description)</label>
                  <textarea
                    rows={2}
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label className="block text-[11px] font-bold text-slate-600 uppercase">
                      Nội dung bài viết
                    </label>
                    <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setBodyMode('preview')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer transition ${
                          bodyMode === 'preview' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Eye size={12} /> Xem trước
                      </button>
                      <button
                        type="button"
                        onClick={() => setBodyMode('editor')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer transition ${
                          bodyMode === 'editor' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Pencil size={12} /> Chỉnh sửa trực quan
                      </button>
                      <button
                        type="button"
                        onClick={() => setBodyMode('html')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer transition ${
                          bodyMode === 'html' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                        }`}
                      >
                        <Code2 size={12} /> HTML
                      </button>
                    </div>
                  </div>

                  {bodyMode === 'preview' && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                      {heroImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={heroImage}
                          alt={title}
                          className="w-full max-h-72 object-cover rounded-xl border border-slate-200"
                        />
                      )}
                      <h1 className="text-xl font-black text-slate-900 leading-snug">{title}</h1>
                      {excerpt && <p className="text-xs text-slate-500 italic border-l-2 border-indigo-400 pl-3">{excerpt}</p>}
                      <div
                        className="editorial-article-body article-content space-y-4 text-[14px] leading-7 text-slate-800 [&_h2]:text-lg [&_h2]:font-black [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:pb-1.5 [&_h2]:border-b [&_h2]:border-slate-200 [&_h3]:text-[15px] [&_h3]:font-extrabold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_p]:leading-7 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1.5 [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_table]:border [&_table]:border-slate-200 [&_th]:bg-slate-100 [&_th]:px-3.5 [&_th]:py-2.5 [&_th]:text-left [&_th]:text-xs [&_th]:font-black [&_th]:border [&_th]:border-slate-200 [&_td]:px-3.5 [&_td]:py-2.5 [&_td]:text-xs [&_td]:leading-relaxed [&_td]:border [&_td]:border-slate-200 [&_td]:align-top [&_a]:text-indigo-600 [&_a]:underline [&_img]:rounded-xl [&_img]:border [&_img]:border-slate-200 [&_figure]:my-5 [&_figcaption]:text-center [&_figcaption]:text-xs [&_figcaption]:text-slate-500 [&_figcaption]:mt-2"
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(content) }}
                      />
                    </div>
                  )}

                  {bodyMode === 'editor' && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200">
                      <RichTextEditor
                        value={content}
                        onChange={setContent}
                        minHeight="420px"
                      />
                    </div>
                  )}

                  {bodyMode === 'html' && (
                    <textarea
                      rows={16}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900 leading-relaxed"
                    />
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
          >
            Đóng
          </button>
          {drawerTab === 'web' ? (
            <div className="flex items-center gap-2">
              {status === WebPostStatus.PUBLISHED ? (
                <>
                  <button
                    type="button"
                    disabled={saving || loading}
                    onClick={() => handleSave('DRAFT')}
                    className="h-9 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save size={13} /> Chuyển về Nháp
                  </button>
                  <button
                    type="button"
                    disabled={saving || loading}
                    onClick={() => handleSave('PUBLISHED')}
                    className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save size={13} /> {saving ? 'Đang lưu...' : 'Lưu cập nhật'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving || loading}
                    onClick={() => handleSave('DRAFT')}
                    className="h-9 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save size={13} /> Lưu Bản nháp
                  </button>
                  <button
                    type="button"
                    disabled={saving || loading}
                    onClick={() => handleSave('PUBLISHED')}
                    className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 size={13} /> {saving ? 'Đang lưu...' : 'Duyệt & Xuất bản ngay'}
                  </button>
                </>
              )}
            </div>
          ) : (
            <a
              href={`/admin/ai-automation?mode=social&postId=${postId}`}
              className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5"
            >
              <Share2 size={13} /> Tạo thêm bài MXH
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
