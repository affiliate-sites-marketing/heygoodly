'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  Eye,
  EyeOff,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';

interface CommentReplyItem {
  id: string;
  authorName: string;
  message: string;
  createdAt?: string;
}

interface SocialCommentRow {
  id: string;
  authorName: string;
  authorId?: string;
  message: string;
  createdAt?: string;
  hidden: boolean;
  likeCount: number;
  replies: CommentReplyItem[];
}

export function SocialCommentsModal({
  targetId,
  channelName,
  platform,
  isVi,
  onClose,
  onNotify,
}: {
  targetId: number;
  channelName: string;
  platform: string;
  isVi: boolean;
  onClose: () => void;
  onNotify: (text: string, type?: 'ok' | 'err') => void;
}) {
  const [comments, setComments] = useState<SocialCommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);

  async function loadComments() {
    setLoading(true);
    setErrorText(null);
    try {
      const res = await apiClient.get(API_ENDPOINTS.ADMIN.SOCIAL_TARGET_COMMENTS(targetId));
      setComments(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorText(msg || (isVi ? 'Không tải được bình luận từ Meta API.' : 'Failed to load comments.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadComments();
  }, [targetId]);

  async function handleSuggestAi(cmt: SocialCommentRow) {
    setAiLoadingId(cmt.id);
    try {
      const res = await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_TARGET_COMMENTS_AI_SUGGEST(targetId), {
        customerComment: cmt.message,
        lang: isVi ? 'vi' : 'en',
      });
      const suggestion: string = res.data?.data?.suggestion || '';
      if (suggestion) {
        setReplyDrafts((prev) => ({ ...prev, [cmt.id]: suggestion }));
      }
    } catch {
      onNotify(isVi ? 'Không gọi được AI gợi ý trả lời.' : 'AI suggestion failed.', 'err');
    } finally {
      setAiLoadingId(null);
    }
  }

  async function handleSendReply(cmtId: string) {
    const msg = (replyDrafts[cmtId] || '').trim();
    if (!msg) return;
    setBusyId(cmtId);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_TARGET_COMMENT_REPLY(targetId, cmtId), {
        message: msg,
      });
      setReplyDrafts((prev) => ({ ...prev, [cmtId]: '' }));
      onNotify(isVi ? 'Đã gửi trả lời bình luận thành công!' : 'Reply posted!');
      await loadComments();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify(errMsg || (isVi ? 'Gửi trả lời thất bại.' : 'Reply failed.'), 'err');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleHide(cmt: SocialCommentRow) {
    setBusyId(cmt.id);
    try {
      await apiClient.post(API_ENDPOINTS.ADMIN.SOCIAL_TARGET_COMMENT_HIDE(targetId, cmt.id), {
        hide: !cmt.hidden,
      });
      setComments((prev) => prev.map((c) => (c.id === cmt.id ? { ...c, hidden: !c.hidden } : c)));
      onNotify(cmt.hidden ? (isVi ? 'Đã hiện lại bình luận.' : 'Comment unhidden.') : (isVi ? 'Đã ẩn bình luận spam.' : 'Comment hidden.'));
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify(errMsg || (isVi ? 'Không thể ẩn/hiện bình luận.' : 'Failed to toggle hide.'), 'err');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare size={17} className="text-indigo-600" />
            <div>
              <h4 className="text-sm font-black text-slate-900">
                {isVi ? 'Hộp thư Bình luận (Comment Inbox)' : 'Comment Inbox'} — {channelName}
              </h4>
              <p className="text-[11px] text-slate-500 uppercase font-bold">{platform}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadComments}
              disabled={loading}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              title={isVi ? 'Tải lại' : 'Refresh'}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-3">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {isVi ? 'Đang tải bình luận từ Facebook / Instagram...' : 'Loading comments...'}
            </div>
          ) : errorText ? (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {errorText}
            </div>
          ) : comments.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {isVi ? 'Chưa có bình luận nào trên bài đăng này.' : 'No comments on this post yet.'}
            </div>
          ) : (
            comments.map((cmt) => (
              <div
                key={cmt.id}
                className={`p-3.5 rounded-xl border space-y-2.5 ${
                  cmt.hidden ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-900">{cmt.authorName}</span>
                      {cmt.hidden && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                          {isVi ? 'Đã ẩn' : 'Hidden'}
                        </span>
                      )}
                      {cmt.createdAt && (
                        <span className="text-[10px] text-slate-400">
                          {new Date(cmt.createdAt).toLocaleString(isVi ? 'vi-VN' : 'en-US')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 mt-1 whitespace-pre-wrap">{cmt.message}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === cmt.id}
                    onClick={() => handleToggleHide(cmt)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer shrink-0"
                  >
                    {cmt.hidden ? <Eye size={11} /> : <EyeOff size={11} />}
                    {cmt.hidden ? (isVi ? 'Hiện lại' : 'Unhide') : isVi ? 'Ẩn spam' : 'Hide'}
                  </button>
                </div>

                {cmt.replies && cmt.replies.length > 0 && (
                  <div className="pl-3 border-l-2 border-indigo-200 space-y-1.5">
                    {cmt.replies.map((rep) => (
                      <div key={rep.id} className="text-[11px] bg-indigo-50/50 rounded-lg px-2.5 py-1.5">
                        <span className="font-bold text-indigo-900">{rep.authorName}: </span>
                        <span className="text-slate-700">{rep.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    value={replyDrafts[cmt.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [cmt.id]: e.target.value }))}
                    placeholder={isVi ? 'Nhập câu trả lời hoặc bấm AI gợi ý...' : 'Write a reply or click AI Suggest...'}
                    className="flex-1 h-8 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={aiLoadingId === cmt.id}
                    onClick={() => handleSuggestAi(cmt)}
                    className="h-8 px-2.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Sparkles size={12} /> {aiLoadingId === cmt.id ? '...' : 'AI'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === cmt.id || !(replyDrafts[cmt.id] || '').trim()}
                    onClick={() => handleSendReply(cmt.id)}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Send size={11} /> {isVi ? 'Gửi' : 'Reply'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ChannelAutoReplyModal({
  channelId,
  channelName,
  initialEnabled,
  initialKeywords,
  initialTemplates,
  isVi,
  onClose,
  onSaved,
  onNotify,
}: {
  channelId: number;
  channelName: string;
  initialEnabled: boolean;
  initialKeywords: string;
  initialTemplates: string;
  isVi: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onNotify: (text: string, type?: 'ok' | 'err') => void;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [keywords, setKeywords] = useState(
    initialKeywords || 'link, giá, mã, code, mua, ib, deal, coupon'
  );
  const [replyTemplates, setReplyTemplates] = useState(
    initialTemplates ||
      'Chào {name}, mình gửi bạn link xem chi tiết & mã giảm giá mới nhất tại đây nhé 👉 {link}\nCảm ơn {name} đã quan tâm! Bạn xem ưu đãi xác thực mới nhất ở đây nha 👉 {link}'
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.put(API_ENDPOINTS.ADMIN.SOCIAL_CHANNEL_AUTO_REPLY(channelId), {
        enabled,
        keywords,
        replyTemplates,
      });
      await onSaved();
      onNotify(
        isVi
          ? `Đã lưu cấu hình Auto-Reply bình luận cho "${channelName}"!`
          : `Saved Auto-Reply settings for "${channelName}"!`
      );
      onClose();
    } catch {
      onNotify(isVi ? 'Lưu cấu hình Auto-Reply thất bại.' : 'Failed to save Auto-Reply.', 'err');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Bot size={17} className="text-emerald-600" />
            <div>
              <h4 className="text-sm font-black text-slate-900">
                {isVi ? 'Tự động trả lời Bình luận (Auto-Reply CMT)' : 'Keyword Comment Auto-Reply'}
              </h4>
              <p className="text-xs text-slate-500">{channelName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
          <div>
            <div className="text-xs font-black text-emerald-950">
              {isVi ? 'Bật Auto-Reply theo từ khóa (quét mỗi 5 phút)' : 'Enable Keyword Auto-Reply (every 5 min)'}
            </div>
            <div className="text-[11px] text-emerald-800">
              {isVi
                ? 'Tự trả lời bình luận khách có từ khóa, chống trả lời trùng & giới hạn tốc độ an toàn.'
                : 'Auto-replies to matching comments with dedup & safe rate limits.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="w-4 h-4 accent-emerald-600"
          />
        </label>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            {isVi ? 'Từ khóa kích hoạt (cách nhau bằng dấu phẩy)' : 'Trigger Keywords (comma-separated)'}
          </label>
          <input
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            {isVi
              ? 'Mẫu câu trả lời (mỗi dòng 1 biến thể xoay vòng — hỗ trợ {name}, {link})'
              : 'Reply Templates (one variant per line — supports {name}, {link})'}
          </label>
          <textarea
            rows={4}
            value={replyTemplates}
            onChange={(e) => setReplyTemplates(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-900"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
          >
            {isVi ? 'Hủy' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
          >
            {saving ? (isVi ? 'Đang lưu...' : 'Saving...') : isVi ? 'Lưu Auto-Reply' : 'Save Auto-Reply'}
          </button>
        </div>
      </form>
    </div>
  );
}
