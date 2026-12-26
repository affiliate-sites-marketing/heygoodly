'use client';

import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  ThumbsUp,
  Share2,
  Repeat2,
  MoreHorizontal,
  Globe,
  Music2,
  Image as ImageIcon,
  Video,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface SocialMobilePhonePreviewProps {
  platform: string;
  handleName: string;
  caption: string;
  onCaptionChange: (val: string) => void;
  charLimit: number;
  mediaUrls: string[];
  hasCustomMedia: boolean;
  mediaType: string;
  needsMedia: boolean;
  linkUrl: string;
  title: string;
  firstComment: string;
  viewMode: 'edit' | 'preview';
  isVi: boolean;
  hasConnectedChannels: boolean;
  onRemoveChannel?: () => void;
  onOpenMinio: () => void;
  onOpenStock: () => void;
  onResetMedia: () => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
}

function getDomainLabel(url: string): string {
  if (!url) return 'YOURSITE.COM';
  try {
    return new URL(url).hostname.replace(/^www\./, '').toUpperCase();
  } catch {
    return 'YOURSITE.COM';
  }
}

export default function SocialMobilePhonePreview({
  platform,
  handleName,
  caption,
  onCaptionChange,
  charLimit,
  mediaUrls,
  hasCustomMedia,
  mediaType,
  needsMedia,
  linkUrl,
  title,
  firstComment,
  viewMode,
  isVi,
  hasConnectedChannels,
  onRemoveChannel,
  onOpenMinio,
  onOpenStock,
  onResetMedia,
  onRegenerate,
  regenerating = false,
}: SocialMobilePhonePreviewProps) {
  const plat = (platform || '').toLowerCase();
  const isFacebook = plat.includes('facebook');
  const isInstagram = plat.includes('instagram');
  const isThreads = plat.includes('threads');
  const isTikTok = plat.includes('tiktok');

  const overLimit = caption.length > charLimit;
  const firstLine = (caption || '').split('\n').find((l) => l.trim().length > 0)?.trim() || '';
  const hookLimit = isInstagram || isTikTok ? 105 : 115;
  const hookOk = firstLine.length > 0 && firstLine.length <= hookLimit;
  const hasRawUrl = /https?:\/\/\S+/i.test(caption || '');
  const noUrlPlatform = isFacebook || isInstagram || isThreads || isTikTok;
  const linkClean = !noUrlPlatform || !hasRawUrl;
  const hashtagCount = ((caption || '').match(/#[a-zA-Z0-9_\u00C0-\u024F]+/g) || []).length;
  const hashtagOk = isFacebook
    ? hashtagCount <= 2
    : isThreads
    ? hashtagCount <= 1
    : isInstagram
    ? hashtagCount >= 3 && hashtagCount <= 10
    : isTikTok
    ? hashtagCount >= 3 && hashtagCount <= 8
    : true;
  const initial = (handleName || plat || 'A').trim().charAt(0).toUpperCase();
  const resolvedComment = firstComment
    ? firstComment.replace('{link}', linkUrl || 'https://...')
    : '';
  const cleanHandle = handleName.toLowerCase().replace(/[^a-z0-9._]+/g, '') || 'official';

  const mediaQuickControls = (
    <div className="absolute bottom-1.5 right-1.5 z-20 flex items-center gap-1">
      {hasCustomMedia && (
        <button
          type="button"
          onClick={onResetMedia}
          className="px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[9px] font-bold hover:bg-black cursor-pointer"
        >
          Reset
        </button>
      )}
      <button
        type="button"
        onClick={onOpenMinio}
        className="px-2 py-0.5 rounded-md bg-indigo-600/90 text-white text-[9px] font-bold hover:bg-indigo-700 cursor-pointer shadow-xs"
      >
        + MinIO
      </button>
      <button
        type="button"
        onClick={onOpenStock}
        className="px-2 py-0.5 rounded-md bg-emerald-600/90 text-white text-[9px] font-bold hover:bg-emerald-700 cursor-pointer shadow-xs"
      >
        + Stock
      </button>
    </div>
  );

  const renderMediaContent = (aspectClass: string, darkPlaceholder = false) => (
    <div
      className={`relative w-full ${aspectClass} flex items-center justify-center overflow-hidden ${
        darkPlaceholder
          ? 'bg-zinc-900'
          : needsMedia
          ? 'bg-amber-50/70'
          : 'bg-slate-100'
      }`}
    >
      {mediaUrls.length > 0 ? (
        mediaType === 'VIDEO' ? (
          <div className={`flex flex-col items-center justify-center text-xs font-bold gap-1 ${darkPlaceholder ? 'text-white' : 'text-slate-600'}`}>
            <Video size={28} className={darkPlaceholder ? 'text-cyan-400' : 'text-indigo-600'} />
            <span>Video ({mediaUrls.length})</span>
          </div>
        ) : (
          <img src={mediaUrls[0]} alt={plat} className="w-full h-full object-cover" />
        )
      ) : (
        <div className="p-3 text-center space-y-1">
          <ImageIcon
            size={22}
            className={`mx-auto ${needsMedia ? 'text-amber-500' : darkPlaceholder ? 'text-zinc-600' : 'text-slate-300'}`}
          />
          <div className={`text-[10px] font-bold ${needsMedia ? 'text-amber-600' : darkPlaceholder ? 'text-zinc-400' : 'text-slate-400'}`}>
            {needsMedia
              ? isVi ? 'Bắt buộc có ảnh/video' : 'Media required'
              : isVi ? 'Chưa gắn ảnh' : 'No media'}
          </div>
        </div>
      )}
      {mediaUrls.length > 1 && (
        <span className="absolute top-2 right-2 z-20 px-2 py-0.5 rounded-full bg-black/70 text-white text-[9px] font-bold">
          1/{mediaUrls.length}
        </span>
      )}
      {mediaQuickControls}
    </div>
  );

  return (
    <div
      className={`w-full max-w-[320px] min-h-[610px] mx-auto rounded-[38px] border-[4px] p-2.5 flex flex-col justify-between transition-all shadow-xl ${
        needsMedia ? 'border-amber-400 bg-slate-950' : 'border-slate-800 bg-slate-950'
      }`}
    >
      {/* iPhone-style Status Bar + Dynamic Island */}
      <div className="flex items-center justify-between px-2.5 pb-2 text-[10px] font-bold text-slate-300">
        <span className="font-mono">9:41</span>
        <div className="w-16 h-3.5 rounded-full bg-black border border-slate-800" />
        {hasConnectedChannels && onRemoveChannel ? (
          <button
            type="button"
            onClick={onRemoveChannel}
            title={isVi ? 'Bỏ chọn kênh này' : 'Unselect channel'}
            className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-rose-500/25 hover:text-rose-200 cursor-pointer"
          >
            ON ✕
          </button>
        ) : (
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-slate-800 text-slate-400">
            DEMO
          </span>
        )}
      </div>

      {/* ==================== 1. AUTHENTIC FACEBOOK MOBILE APP ==================== */}
      {isFacebook && (
        <div className="bg-white text-slate-900 rounded-[22px] overflow-hidden flex-1 flex flex-col border border-slate-200">
          {/* FB Top App Header */}
          <div className="px-3 py-1.5 bg-white border-b border-slate-100 flex items-center justify-between">
            <span className="text-sm font-black tracking-tight text-[#1877F2]">facebook</span>
            <span className={`text-[9px] font-mono font-bold ${overLimit ? 'text-rose-600' : 'text-slate-400'}`}>
              {caption.length}/{charLimit}
            </span>
          </div>

          {/* FB Post Author Row */}
          <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#1877F2] text-white font-black text-xs flex items-center justify-center shrink-0">
                {initial}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-900 truncate leading-tight">{handleName}</div>
                <div className="text-[9px] text-slate-500 flex items-center gap-1">
                  <span>{isVi ? 'Vừa xong' : 'Just now'}</span>
                  <span>·</span>
                  <Globe size={9} />
                </div>
              </div>
            </div>
            <MoreHorizontal size={14} className="text-slate-400 shrink-0" />
          </div>

          {/* FB Caption (ABOVE image — real FB layout!) */}
          <div className="px-3 pb-2">
            {viewMode === 'edit' ? (
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => onCaptionChange(e.target.value)}
                placeholder={isVi ? 'Viết bài Facebook...' : 'Write Facebook post...'}
                className={`w-full text-[11px] leading-snug bg-slate-50 text-slate-900 border rounded-xl p-2 resize-none focus:outline-none focus:border-[#1877F2] ${
                  overLimit ? 'border-rose-400' : 'border-slate-200'
                }`}
              />
            ) : (
              <div className="text-[11px] leading-snug text-slate-900 whitespace-pre-wrap max-h-28 overflow-y-auto">
                {caption.trim() || (
                  <span className="text-slate-400 italic">
                    {isVi ? 'Nội dung bài viết Facebook sẽ hiện tại đây...' : 'Your Facebook post text appears here...'}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* FB Full-bleed Photo */}
          {renderMediaContent('aspect-[4/3]')}

          {/* FB Link Preview Bar (if linkUrl provided) */}
          {linkUrl && (
            <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200/80 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[9px] uppercase text-slate-500 font-semibold truncate">{getDomainLabel(linkUrl)}</div>
                <div className="text-[10px] font-bold text-slate-900 truncate">{title || handleName}</div>
              </div>
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[9px] font-bold shrink-0">
                {isVi ? 'Xem thêm' : 'Learn More'}
              </span>
            </div>
          )}

          {/* FB Reactions & Action Row */}
          <div className="px-3 py-1.5 flex items-center justify-between text-[9px] text-slate-500 border-b border-slate-100">
            <div className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-full bg-[#1877F2] text-white inline-flex items-center justify-center text-[7px]">👍</span>
              <span className="w-3.5 h-3.5 rounded-full bg-rose-500 text-white inline-flex items-center justify-center text-[7px] -ml-1.5">❤</span>
              <span className="ml-0.5">24</span>
            </div>
            <span>{isVi ? '3 bình luận · 2 chia sẻ' : '3 comments · 2 shares'}</span>
          </div>
          <div className="grid grid-cols-3 py-1.5 text-[10px] font-bold text-slate-600 border-b border-slate-100">
            <div className="flex items-center justify-center gap-1"><ThumbsUp size={12} /> {isVi ? 'Thích' : 'Like'}</div>
            <div className="flex items-center justify-center gap-1"><MessageCircle size={12} /> {isVi ? 'Bình luận' : 'Comment'}</div>
            <div className="flex items-center justify-center gap-1"><Share2 size={12} /> {isVi ? 'Chia sẻ' : 'Share'}</div>
          </div>

          {/* FB First Comment Bubble */}
          {resolvedComment && (
            <div className="p-2.5 bg-white flex items-start gap-1.5">
              <div className="w-5 h-5 rounded-full bg-[#1877F2] text-white text-[8px] font-black flex items-center justify-center shrink-0 mt-0.5">
                {initial}
              </div>
              <div className="bg-slate-100 rounded-2xl px-2.5 py-1.5 text-[10px] text-slate-800 min-w-0 flex-1">
                <div className="font-bold text-[9px] text-slate-900">{handleName}</div>
                <div className="break-words leading-snug">{resolvedComment}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. AUTHENTIC INSTAGRAM MOBILE APP ==================== */}
      {isInstagram && (
        <div className="bg-white text-slate-900 rounded-[22px] overflow-hidden flex-1 flex flex-col border border-slate-200">
          {/* IG Top App Bar */}
          <div className="px-3 py-1.5 bg-white border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-black tracking-tight bg-gradient-to-r from-amber-500 via-pink-600 to-purple-600 bg-clip-text text-transparent">
              Instagram
            </span>
            <span className={`text-[9px] font-mono font-bold ${overLimit ? 'text-rose-600' : 'text-slate-400'}`}>
              {caption.length}/{charLimit}
            </span>
          </div>

          {/* IG Author Row with Story Gradient Ring */}
          <div className="px-2.5 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-[2px] rounded-full bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 shrink-0">
                <div className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-[10px] font-black text-slate-900">
                  {initial}
                </div>
              </div>
              <div className="text-[11px] font-bold text-slate-900 truncate">{cleanHandle}</div>
            </div>
            <MoreHorizontal size={14} className="text-slate-500 shrink-0" />
          </div>

          {/* IG Square 1:1 Media */}
          {renderMediaContent('aspect-square')}

          {/* IG Action Icons Row */}
          <div className="px-3 pt-2 pb-1 flex items-center justify-between text-slate-900">
            <div className="flex items-center gap-3">
              <Heart size={16} />
              <MessageCircle size={16} />
              <Send size={15} />
            </div>
            <Bookmark size={16} />
          </div>
          <div className="px-3 text-[10px] font-black text-slate-900">
            {isVi ? '128 lượt thích' : '128 likes'}
          </div>

          {/* IG Caption (BELOW image — real IG layout!) */}
          <div className="px-3 py-1.5 flex-1">
            {viewMode === 'edit' ? (
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => onCaptionChange(e.target.value)}
                placeholder={isVi ? 'Viết caption Instagram + hashtag...' : 'Write Instagram caption & hashtags...'}
                className={`w-full text-[11px] leading-snug bg-slate-50 text-slate-900 border rounded-xl p-2 resize-none focus:outline-none focus:border-pink-500 ${
                  overLimit ? 'border-rose-400' : 'border-slate-200'
                }`}
              />
            ) : (
              <div className="text-[11px] leading-snug text-slate-900 whitespace-pre-wrap max-h-28 overflow-y-auto">
                <span className="font-black mr-1">{cleanHandle}</span>
                {caption.trim() || (
                  <span className="text-slate-400 italic">
                    {isVi ? 'Caption Instagram hiện ở đây...' : 'Instagram caption appears here...'}
                  </span>
                )}
              </div>
            )}
            {resolvedComment && (
              <div className="mt-1.5 pt-1.5 border-t border-slate-100 text-[10px] text-slate-500 break-words">
                <span className="font-bold text-slate-800 mr-1">{cleanHandle}</span>
                {resolvedComment}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 3. AUTHENTIC THREADS MOBILE APP ==================== */}
      {isThreads && (
        <div className="bg-white text-slate-900 rounded-[22px] overflow-hidden flex-1 flex flex-col border border-slate-200">
          {/* Threads Top Bar */}
          <div className="px-3 py-1.5 bg-white border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-black text-slate-900">@ Threads</span>
            <span className={`text-[9px] font-mono font-bold ${overLimit ? 'text-rose-600' : 'text-slate-400'}`}>
              {caption.length}/{charLimit}
            </span>
          </div>

          {/* Threads Main Post with Left Vertical Thread Line */}
          <div className="p-3 flex gap-2.5 flex-1">
            <div className="flex flex-col items-center shrink-0">
              <div className="w-7 h-7 rounded-full bg-zinc-900 text-white text-[10px] font-black flex items-center justify-center">
                {initial}
              </div>
              <div className="w-0.5 flex-1 bg-slate-200 my-1.5 rounded-full min-h-[40px]" />
              {resolvedComment && (
                <div className="w-5 h-5 rounded-full bg-zinc-800 text-white text-[8px] font-black flex items-center justify-center">
                  {initial}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-slate-900 truncate">{cleanHandle}</span>
                <div className="flex items-center gap-1.5 text-[9px] text-slate-400 shrink-0">
                  <span>1m</span>
                  <MoreHorizontal size={12} />
                </div>
              </div>

              {viewMode === 'edit' ? (
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => onCaptionChange(e.target.value)}
                  placeholder={isVi ? 'Bắt đầu một chủ đề Threads (tối đa 500 ký tự)...' : 'Start a thread (max 500 chars)...'}
                  className={`w-full text-[11px] leading-snug bg-slate-50 text-slate-900 border rounded-xl p-2 resize-none focus:outline-none focus:border-zinc-900 ${
                    overLimit ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
              ) : (
                <div className="text-[11px] leading-snug text-slate-900 whitespace-pre-wrap max-h-28 overflow-y-auto">
                  {caption.trim() || (
                    <span className="text-slate-400 italic">
                      {isVi ? 'Nội dung Threads ngắn gọn tự nhiên...' : 'Your Threads post text appears here...'}
                    </span>
                  )}
                </div>
              )}

              {/* Threads Rounded Inline Media */}
              <div className="rounded-xl overflow-hidden border border-slate-200">
                {renderMediaContent('aspect-[4/3]')}
              </div>

              {/* Threads Minimal Action Icons */}
              <div className="flex items-center gap-3.5 text-slate-700 pt-0.5">
                <Heart size={14} />
                <MessageCircle size={14} />
                <Repeat2 size={15} />
                <Send size={13} />
              </div>

              {/* Connected First Reply */}
              {resolvedComment && (
                <div className="pt-1 text-[10px] text-slate-700 break-words leading-snug">
                  <span className="font-bold text-slate-900 mr-1">{cleanHandle}</span>
                  {resolvedComment}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. AUTHENTIC TIKTOK FULL-SCREEN VERTICAL APP ==================== */}
      {isTikTok && (
        <div className="relative bg-black text-white rounded-[22px] overflow-hidden flex-1 min-h-[430px] flex flex-col justify-between border border-zinc-800">
          {/* Background Photo / Video filling entire TikTok screen */}
          <div className="absolute inset-0 z-0">
            {mediaUrls.length > 0 && mediaType !== 'VIDEO' ? (
              <img src={mediaUrls[0]} alt="TikTok preview" className="w-full h-full object-cover opacity-90" />
            ) : (
              <div className="w-full h-full bg-gradient-to-b from-zinc-900 via-zinc-950 to-black flex flex-col items-center justify-center gap-1.5 text-center px-4">
                {mediaType === 'VIDEO' && mediaUrls.length > 0 ? (
                  <>
                    <Video size={32} className="text-cyan-400" />
                    <span className="text-xs font-bold text-white">Video ({mediaUrls.length})</span>
                  </>
                ) : (
                  <>
                    <ImageIcon size={28} className={needsMedia ? 'text-amber-400' : 'text-zinc-600'} />
                    <span className={`text-[10px] font-bold ${needsMedia ? 'text-amber-300' : 'text-zinc-400'}`}>
                      {needsMedia
                        ? isVi ? 'TikTok bắt buộc có ảnh/video' : 'TikTok requires photo/video'
                        : isVi ? 'Chọn ảnh/video dọc 9:16' : 'Attach vertical photo/video'}
                    </span>
                  </>
                )}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/50" />
          </div>

          {/* TikTok Top Tabs (Following | For You) */}
          <div className="relative z-10 px-3 pt-2.5 flex items-center justify-between text-[10px] font-bold">
            <span className="text-white/60">LIVE</span>
            <div className="flex items-center gap-2.5">
              <span className="text-white/60">{isVi ? 'Đang Follow' : 'Following'}</span>
              <span className="text-white border-b-2 border-white pb-0.5">{isVi ? 'Dành cho bạn' : 'For You'}</span>
            </div>
            <span className={`text-[9px] font-mono ${overLimit ? 'text-rose-400' : 'text-white/70'}`}>
              {caption.length}/{charLimit}
            </span>
          </div>

          {/* Quick Media Picker Buttons on TikTok Screen */}
          <div className="relative z-20 px-3 pt-2 flex justify-end gap-1">
            {hasCustomMedia && (
              <button
                type="button"
                onClick={onResetMedia}
                className="px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-bold hover:bg-black cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMinio}
              className="px-2 py-0.5 rounded-md bg-indigo-600/90 text-white text-[9px] font-bold hover:bg-indigo-700 cursor-pointer"
            >
              + MinIO
            </button>
            <button
              type="button"
              onClick={onOpenStock}
              className="px-2 py-0.5 rounded-md bg-emerald-600/90 text-white text-[9px] font-bold hover:bg-emerald-700 cursor-pointer"
            >
              + Stock
            </button>
          </div>

          {/* TikTok Bottom Overlay: Left Caption + Right Vertical Action Stack */}
          <div className="relative z-10 px-3 pb-3 pt-10 flex items-end justify-between gap-2 mt-auto">
            {/* Bottom-Left Author, Caption & Sound */}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-xs font-black text-white drop-shadow">@{cleanHandle}</div>
              {viewMode === 'edit' ? (
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => onCaptionChange(e.target.value)}
                  placeholder={isVi ? 'Viết caption TikTok + #hashtag...' : 'Write TikTok caption + #hashtags...'}
                  className={`w-full text-[11px] leading-snug bg-black/60 backdrop-blur-xs text-white placeholder-white/50 border rounded-xl p-2 resize-none focus:outline-none focus:border-cyan-400 ${
                    overLimit ? 'border-rose-400' : 'border-white/25'
                  }`}
                />
              ) : (
                <div className="text-[11px] leading-snug text-white/95 whitespace-pre-wrap max-h-28 overflow-y-auto drop-shadow">
                  {caption.trim() || (
                    <span className="text-white/50 italic">
                      {isVi ? 'Caption TikTok sẽ hiện nổi trên video...' : 'TikTok caption overlays here...'}
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-center gap-1.5 text-[10px] text-white/85 pt-0.5">
                <Music2 size={11} className="shrink-0" />
                <span className="truncate">{isVi ? `Âm thanh gốc - @${cleanHandle}` : `Original sound - @${cleanHandle}`}</span>
              </div>
            </div>

            {/* Right-Side Vertical Floating Action Column */}
            <div className="flex flex-col items-center gap-3 shrink-0 pb-1">
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-cyan-600 border-2 border-white text-white font-black text-xs flex items-center justify-center">
                  {initial}
                </div>
                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#FE2C55] text-white flex items-center justify-center">
                  <Plus size={10} strokeWidth={3} />
                </span>
              </div>
              <div className="flex flex-col items-center text-[9px] font-bold">
                <Heart size={20} className="fill-white text-white" />
                <span>1.2K</span>
              </div>
              <div className="flex flex-col items-center text-[9px] font-bold">
                <MessageCircle size={19} className="fill-white text-white" />
                <span>48</span>
              </div>
              <div className="flex flex-col items-center text-[9px] font-bold">
                <Bookmark size={19} className="fill-white text-white" />
                <span>95</span>
              </div>
              <div className="flex flex-col items-center text-[9px] font-bold">
                <Share2 size={18} className="text-white" />
                <span>19</span>
              </div>
              <div className="w-7 h-7 rounded-full bg-zinc-800 border-2 border-zinc-600 flex items-center justify-center">
                <Music2 size={11} className="text-cyan-300" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. FALLBACK FOR OTHER PLATFORMS (X, Pinterest, LinkedIn, etc.) ==================== */}
      {!isFacebook && !isInstagram && !isThreads && !isTikTok && (
        <div className="bg-white text-slate-900 rounded-[22px] overflow-hidden flex-1 flex flex-col border border-slate-200">
          <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-[11px] font-black uppercase text-slate-900">{plat}</span>
            <span className={`text-[9px] font-mono font-bold ${overLimit ? 'text-rose-600' : 'text-slate-400'}`}>
              {caption.length}/{charLimit}
            </span>
          </div>
          {renderMediaContent('aspect-[4/3]')}
          <div className="p-2.5 flex-1">
            {viewMode === 'edit' ? (
              <textarea
                rows={5}
                value={caption}
                onChange={(e) => onCaptionChange(e.target.value)}
                placeholder={`Write caption for ${plat}...`}
                className="w-full text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-2 resize-none"
              />
            ) : (
              <div className="text-[11px] text-slate-800 whitespace-pre-wrap">
                {caption.trim() || '...'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Engagement Readiness Bar + Single-Platform AI Regenerate */}
      <div className="pt-2 px-1 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1 flex-wrap min-w-0">
          {caption.trim() ? (
            <>
              <span
                title={
                  hookOk
                    ? isVi ? `Hook dòng 1 gọn (${firstLine.length} ký tự — hiển thị trọn trước "Xem thêm")` : `Line-1 hook fits before "See more" (${firstLine.length} chars)`
                    : isVi ? `Hook dòng 1 hơi dài (${firstLine.length} > ${hookLimit} ký tự)` : `Line-1 hook may truncate (${firstLine.length} > ${hookLimit} chars)`
                }
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold ${
                  hookOk ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {hookOk ? <CheckCircle2 size={9} /> : <AlertTriangle size={9} />}
                Hook
              </span>
              {!linkClean && (
                <span
                  title={isVi ? 'Thuật toán bóp reach khi có link thô trong caption — nên để ở First Comment' : 'Raw URL in caption reduces reach — keep in First Comment'}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-rose-500/20 text-rose-300"
                >
                  <AlertTriangle size={9} /> URL
                </span>
              )}
              <span
                title={isVi ? `${hashtagCount} hashtag` : `${hashtagCount} hashtags`}
                className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold ${
                  hashtagOk ? 'bg-slate-800 text-slate-300' : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                #{hashtagCount}
              </span>
            </>
          ) : (
            <span className="text-[9px] text-slate-500 font-medium">
              {isVi ? 'Chưa có caption' : 'No caption yet'}
            </span>
          )}
        </div>
        {onRegenerate && (
          <button
            type="button"
            disabled={regenerating}
            onClick={onRegenerate}
            title={isVi ? `AI viết lại riêng cho ${plat.toUpperCase()}` : `Regenerate ${plat.toUpperCase()} only`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/35 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw size={9} className={regenerating ? 'animate-spin' : ''} />
            {regenerating ? '...' : isVi ? 'Viết lại' : 'Rewrite'}
          </button>
        )}
      </div>

      {/* iPhone Bottom Home Bar */}
      <div className="pt-1.5 flex justify-center">
        <div className="w-20 h-1 rounded-full bg-slate-700" />
      </div>
    </div>
  );
}
