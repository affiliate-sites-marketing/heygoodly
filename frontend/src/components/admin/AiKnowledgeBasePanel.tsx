'use client';

import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Pin,
  Plus,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { KNOWLEDGE_DOC_TYPE_OPTIONS } from '@/constants/social';
import { useAdminI18n } from '@/context/AdminI18nContext';
import Pagination from '@/components/admin/Pagination';
import AdminSearchableSelect from './AdminSearchableSelect';

interface KbDoc {
  id: number;
  docType: string;
  title: string;
  summary?: string;
  content: string;
  tags: string[];
  priority: number;
  isPinned: boolean;
  isActive: boolean;
  tokenEstimate: number;
  updatedAt?: string;
}

interface KbStats {
  totalDocs: number;
  activeDocs: number;
  totalChunks: number;
  feedbackCount: number;
  upvotes: number;
  downvotes: number;
}

interface FeedbackLog {
  id: number;
  targetType: string;
  targetId?: number;
  rating: number;
  reasonCode?: string;
  comment?: string;
  promotedRule?: string;
  createdAt?: string;
}

const DOC_TYPES = KNOWLEDGE_DOC_TYPE_OPTIONS;

export default function AiKnowledgeBasePanel({
  onNotify,
}: {
  onNotify?: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [docs, setDocs] = useState<KbDoc[]>([]);
  const [stats, setStats] = useState<KbStats | null>(null);
  const [feedbacks, setFeedbacks] = useState<FeedbackLog[]>([]);
  const [filterType, setFilterType] = useState('ALL');
  const [docPage, setDocPage] = useState(1);
  const [docPageSize, setDocPageSize] = useState(8);
  const [loading, setLoading] = useState(true);

  // Editor state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [docType, setDocType] = useState('BRAND_VOICE');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState(70);
  const [isPinned, setIsPinned] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Live Context Preview
  const [previewQuery, setPreviewQuery] = useState('');
  const [previewResult, setPreviewResult] = useState<string>('');
  const [previewing, setPreviewing] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [dRes, sRes, fRes] = await Promise.all([
        apiClient.get(API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_DOCS),
        apiClient.get(API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_STATS),
        apiClient.get(`${API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_FEEDBACK}?limit=20`),
      ]);
      setDocs(Array.isArray(dRes.data?.data) ? dRes.data.data : []);
      setStats(sRes.data?.data || null);
      setFeedbacks(Array.isArray(fRes.data?.data) ? fRes.data.data : []);
    } catch {
      onNotify?.('Không tải được Kho Kiến Thức AI.', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openNew() {
    setEditingId(null);
    setDocType('BRAND_VOICE');
    setTitle('');
    setSummary('');
    setContent('');
    setPriority(70);
    setIsPinned(false);
    setIsActive(true);
    setShowForm(true);
  }

  function openEdit(d: KbDoc) {
    setEditingId(d.id);
    setDocType(d.docType || 'BRAND_VOICE');
    setTitle(d.title || '');
    setSummary(d.summary || '');
    setContent(d.content || '');
    setPriority(d.priority || 50);
    setIsPinned(Boolean(d.isPinned));
    setIsActive(Boolean(d.isActive));
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_DOCS, {
        id: editingId,
        docType,
        title: title.trim(),
        summary: summary.trim() || undefined,
        content: content.trim(),
        priority,
        isPinned,
        isActive,
      });
      setShowForm(false);
      await loadAll();
      onNotify?.(editingId ? 'Đã cập nhật tài liệu kiến thức AI!' : 'Đã thêm tài liệu mới vào Kho Kiến Thức AI!');
    } catch {
      onNotify?.('Lưu tài liệu thất bại.', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await apiClient.delete(API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_DOC_BY_ID(id));
      await loadAll();
      onNotify?.('Đã xóa tài liệu khỏi Kho Kiến Thức.');
    } catch {
      onNotify?.('Xóa tài liệu thất bại.', 'err');
    }
  }

  async function runPreview() {
    if (!previewQuery.trim()) return;
    setPreviewing(true);
    try {
      const res = await apiClient.get(
        API_ENDPOINTS.ADMIN.AI_KNOWLEDGE_SEARCH_PREVIEW(previewQuery.trim())
      );
      setPreviewResult(res.data?.data?.compiledContext || '(Không có ngữ cảnh nào khớp)');
    } catch {
      setPreviewResult('Lỗi khi kiểm thử truy xuất ngữ cảnh.');
    } finally {
      setPreviewing(false);
    }
  }

  const visibleDocs =
    filterType === 'ALL' ? docs : docs.filter((d) => d.docType?.toUpperCase() === filterType);

  const getDocTypeShortLabel = (key: string) => {
    const found = DOC_TYPES.find((t) => t.key === key);
    if (!found) return key;
    return isVi ? found.shortVi : found.shortEn;
  };

  return (
    <div className="space-y-4">
      {/* Header + Stats */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <BookOpen size={16} className="text-indigo-600" />
              {isVi
                ? 'Kho Kiến Thức Riêng Của Website (Per-Site AI Knowledge Base)'
                : 'Per-Site AI Knowledge Base'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isVi
                ? 'Tự động bơm giọng điệu thương hiệu, quy chuẩn biên tập, bài mẫu và bài học từ feedback vào mọi lệnh viết bài Web, Social & Chat AI (giới hạn ≤ 1.800 tokens, < 15ms).'
                : 'Automatically injects brand voice, editorial rules, winning examples, and feedback lessons into Web, Social & AI Chat prompts (≤ 1,800 tokens, < 15ms).'}
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> {isVi ? 'Thêm tài liệu kiến thức' : 'Add Knowledge Doc'}
          </button>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Tài liệu' : 'Documents'}</div>
              <div className="text-base font-black text-slate-900">{stats.activeDocs}/{stats.totalDocs}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Đoạn FTS (Chunks)' : 'FTS Chunks'}</div>
              <div className="text-base font-black text-indigo-700">{stats.totalChunks}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[10px] font-bold text-slate-500 uppercase">{isVi ? 'Tổng Feedback' : 'Total Feedback'}</div>
              <div className="text-base font-black text-slate-900">{stats.feedbackCount}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80">
              <div className="text-[10px] font-bold text-emerald-700 uppercase flex items-center gap-1">
                <ThumbsUp size={10} /> {isVi ? 'Đạt chuẩn' : 'Approved'}
              </div>
              <div className="text-base font-black text-emerald-700 dark:text-emerald-300">{stats.upvotes}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200/80">
              <div className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase flex items-center gap-1">
                <ThumbsDown size={10} /> {isVi ? 'Bài học sửa lỗi' : 'Fix Lessons'}
              </div>
              <div className="text-base font-black text-rose-700 dark:text-rose-300">{stats.downvotes}</div>
            </div>
          </div>
        )}
      </div>

      {/* Editor Modal / Inline Form */}
      {showForm && (
        <form onSubmit={handleSave} className="bg-indigo-50/50 border border-indigo-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black text-indigo-950 uppercase">
              {editingId
                ? isVi ? `Chỉnh sửa tài liệu #${editingId}` : `Edit Document #${editingId}`
                : isVi ? 'Tạo tài liệu Kho Kiến Thức mới' : 'Create New Knowledge Document'}
            </h4>
            <button type="button" onClick={() => setShowForm(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">{isVi ? 'Phân loại' : 'Category'}</label>
              <AdminSearchableSelect
                value={docType}
                onChange={setDocType}
                searchable={false}
                options={DOC_TYPES.map((t) => ({ value: t.key, label: isVi ? t.labelVi : t.labelEn }))}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">{isVi ? 'Tiêu đề tài liệu *' : 'Document Title *'}</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={isVi ? 'VD: Giọng văn chuẩn AIDA ngắn gọn, không nói quá sự thật' : 'e.g. Concise AIDA voice, no hype or exaggerated claims'}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">{isVi ? 'Nội dung kiến thức / Quy tắc AI cần tuân thủ *' : 'Knowledge Content / AI Rules *'}</label>
            <textarea
              required
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={isVi ? 'Nhập hướng dẫn văn phong, cấu trúc bài viết, thông tin sản phẩm/ngành hàng đặc thù hoặc đoạn văn mẫu chuẩn...' : 'Enter tone guidelines, article structure, niche facts, or winning sample paragraphs...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 leading-relaxed"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                role="switch"
                aria-checked={isPinned}
                onClick={() => setIsPinned((v) => !v)}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border font-bold transition cursor-pointer ${
                  isPinned ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${isPinned ? 'bg-amber-500' : 'bg-slate-300'}`}>
                  <span className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-2xs transition-transform ${isPinned ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
                </span>
                <Pin size={12} className="text-amber-600" /> Ghim luôn bơm vào mọi Prompt
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => setIsActive((v) => !v)}
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border font-bold transition cursor-pointer ${
                  isActive ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${isActive ? 'bg-emerald-600' : 'bg-slate-300'}`}>
                  <span className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-2xs transition-transform ${isActive ? 'translate-x-3.5' : 'translate-x-0.5'}`} />
                </span>
                Đang bật
              </button>
              <label className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                Độ ưu tiên:
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value) || 50)}
                  className="w-16 h-7 px-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer">
                Hủy
              </button>
              <button type="submit" disabled={saving} className="h-8 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer disabled:opacity-50">
                {saving ? 'Đang lưu...' : 'Lưu vào Kho Kiến Thức'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter & Docs list */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilterType('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                filterType === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {isVi ? `Tất cả (${docs.length})` : `All (${docs.length})`}
            </button>
            {DOC_TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilterType(t.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  filterType === t.key ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isVi ? t.shortVi : t.shortEn}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">{isVi ? 'Đang tải Kho Kiến Thức...' : 'Loading Knowledge Base...'}</div>
        ) : visibleDocs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            {isVi
              ? 'Chưa có tài liệu nào. Bấm "Thêm tài liệu kiến thức" để dạy AI giọng văn và quy chuẩn riêng của web!'
              : 'No documents yet. Click "Add Knowledge Doc" to teach AI your site voice and editorial standards!'}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleDocs.slice((docPage - 1) * docPageSize, docPage * docPageSize).map((d) => (
              <div
                key={d.id}
                className={`p-3.5 rounded-xl border space-y-2 ${
                  d.isPinned ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-black">
                        {getDocTypeShortLabel(d.docType)}
                      </span>
                      {d.isPinned && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                          <Pin size={9} /> {isVi ? 'Ghim' : 'Pinned'}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono">~{d.tokenEstimate} tok · P{d.priority}</span>
                    </div>
                    <h5 className="text-xs font-black text-slate-900 mt-1">{d.title}</h5>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => openEdit(d)} className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-indigo-600 cursor-pointer">
                      <Edit3 size={13} />
                    </button>
                    <button type="button" onClick={() => handleDelete(d.id)} className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-rose-600 cursor-pointer">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-600 line-clamp-3 whitespace-pre-line">{d.content}</p>
              </div>
            ))}
            </div>
            <div className="pt-2 border-t border-slate-100">
              <Pagination
                currentPage={docPage}
                totalPages={Math.max(1, Math.ceil(visibleDocs.length / docPageSize))}
                totalItems={visibleDocs.length}
                pageSize={docPageSize}
                onPageChange={setDocPage}
                onPageSizeChange={(sz) => {
                  setDocPageSize(sz);
                  setDocPage(1);
                }}
                itemName="tài liệu"
              />
            </div>
          </>
        )}
      </div>

      {/* Live Search Context Preview */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
          <Sparkles size={14} className="text-indigo-600" />
          {isVi ? 'Kiểm thử Ngữ cảnh AI sẽ nhận được (4-Tier Context Preview)' : '4-Tier AI Context Preview'}
        </div>
        <div className="flex gap-2">
          <input
            value={previewQuery}
            onChange={(e) => setPreviewQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runPreview()}
            placeholder={isVi ? 'Nhập tên Brand hoặc chủ đề bài viết (VD: Bulletproof coffee review)...' : 'Enter Brand name or topic (e.g. Bulletproof coffee review)...'}
            className="flex-1 h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900"
          />
          <button
            type="button"
            onClick={runPreview}
            disabled={previewing}
            className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Search size={13} /> {previewing ? (isVi ? 'Đang quét...' : 'Scanning...') : (isVi ? 'Xem thử' : 'Preview')}
          </button>
        </div>
        {previewResult && (
          <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] font-mono whitespace-pre-wrap max-h-56 overflow-y-auto">
            {previewResult}
          </pre>
        )}
      </div>

      {/* Recent Feedback Learning Log */}
      {feedbacks.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-600" />
            Lịch sử Phản hồi &amp; Tự học của AI ({feedbacks.length} gần nhất)
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {feedbacks.map((f) => (
              <div key={f.id} className="p-2 rounded-lg bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <span className={`font-black mr-1.5 ${f.rating > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {f.rating > 0 ? '👍 Tốt' : '👎 Cần sửa'} · {f.targetType}
                  </span>
                  <span className="text-slate-700">{f.comment || f.reasonCode}</span>
                </div>
                {f.promotedRule && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold shrink-0">
                    Đã thành Rule
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
