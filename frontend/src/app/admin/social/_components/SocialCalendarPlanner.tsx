'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import SocialBrandLogo from '@/components/admin/SocialBrandLogo';
import { SOCIAL_TIMELINE_PLATFORMS } from '@/constants/social';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileEdit,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  X,
} from 'lucide-react';

export interface PlannerPostRow {
  id: number;
  caption?: string;
  mediaUrls?: string[];
  status?: string;
  publishMode?: string;
  scheduledAt?: string;
  publishedAt?: string;
  createdAt?: string;
  impressionsCount?: number;
  engagementsCount?: number;
  targets?: Array<{
    id: number;
    platform?: string;
    status?: string;
    platformPostUrl?: string;
  }>;
}

interface SocialCalendarPlannerProps {
  posts: PlannerPostRow[];
  isVi: boolean;
  onSelectPost: (post: PlannerPostRow) => void;
  onCreateAtSlot: (dateTimeLocal: string) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function startOfWeekSunday(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function toDateTimeLocalValue(d: Date, hour: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`;
}

function postDateOf(p: PlannerPostRow): Date {
  const raw = p.scheduledAt || p.publishedAt || p.createdAt;
  const parsed = raw ? new Date(raw) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatHHMM(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function shortPlat(p?: string): string {
  const low = (p || '').toLowerCase();
  if (low.includes('facebook')) return 'FB';
  if (low.includes('instagram')) return 'IG';
  if (low.includes('thread')) return 'TH';
  if (low.includes('tiktok')) return 'TT';
  if (low.includes('pinterest')) return 'PIN';
  if (low === 'x' || low.includes('twitter')) return 'X';
  return (p || 'MXH').slice(0, 3).toUpperCase();
}

function platBadgeCls(p?: string): string {
  const code = shortPlat(p);
  if (code === 'FB') return 'bg-blue-600 text-white';
  if (code === 'IG') return 'bg-pink-600 text-white';
  if (code === 'TH') return 'bg-zinc-900 text-white';
  if (code === 'TT') return 'bg-cyan-700 text-white';
  if (code === 'PIN') return 'bg-red-600 text-white';
  if (code === 'X') return 'bg-neutral-950 text-white';
  return 'bg-slate-700 text-white';
}

function statusMeta(status?: string, isVi = true) {
  const st = (status || '').toUpperCase();
  if (st === 'PUBLISHED' || st === 'PARTIAL') {
    return {
      key: 'PUBLISHED',
      label: isVi ? 'Đã đăng' : 'Published',
      cardCls: 'bg-emerald-50/90 border-emerald-300 text-emerald-950',
      pillCls: 'bg-emerald-600 text-white',
    };
  }
  if (st === 'FAILED') {
    return {
      key: 'FAILED',
      label: isVi ? 'Lỗi' : 'Failed',
      cardCls: 'bg-rose-50/90 border-rose-300 text-rose-950',
      pillCls: 'bg-rose-600 text-white',
    };
  }
  if (st === 'DRAFT') {
    return {
      key: 'DRAFT',
      label: isVi ? 'Bản nháp' : 'Draft',
      cardCls: 'bg-slate-50 border-slate-300 text-slate-800',
      pillCls: 'bg-slate-500 text-white',
    };
  }
  return {
    key: 'SCHEDULED',
    label: isVi ? 'Hẹn giờ' : 'Scheduled',
    cardCls: 'bg-indigo-50/90 border-indigo-300 text-indigo-950',
    pillCls: 'bg-indigo-600 text-white',
  };
}

export default function SocialCalendarPlanner({
  posts,
  isVi,
  onSelectPost,
  onCreateAtSlot,
}: SocialCalendarPlannerProps) {
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [expanded, setExpanded] = useState(false);
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const today = useMemo(() => new Date(), []);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  // Auto-scroll to 08:00 or current hour on mount / expand
  useEffect(() => {
    if (viewMode !== 'week' || !scrollRef.current) return;
    const targetHour = Math.max(0, Math.min(20, new Date().getHours() - 2));
    const rowHeight = expanded ? 92 : 76;
    scrollRef.current.scrollTop = targetHour * rowHeight;
  }, [viewMode, expanded]);

  const filteredPosts = useMemo(() => {
    if (platformFilter === 'ALL') return posts;
    return posts.filter((p) =>
      (p.targets || []).some((t) => shortPlat(t.platform) === platformFilter)
    );
  }, [posts, platformFilter]);

  const weekDays = useMemo(() => {
    const start = startOfWeekSunday(anchorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const monthDays = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const start = startOfWeekSunday(first);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  // Period summary stats
  const periodStats = useMemo(() => {
    const days = viewMode === 'week' ? weekDays : monthDays;
    const inPeriod = filteredPosts.filter((p) => {
      const pd = postDateOf(p);
      return days.some((d) => sameDay(pd, d));
    });
    let pub = 0;
    let sched = 0;
    let draft = 0;
    let fail = 0;
    for (const p of inPeriod) {
      const st = (p.status || '').toUpperCase();
      if (st === 'PUBLISHED' || st === 'PARTIAL') pub++;
      else if (st === 'FAILED') fail++;
      else if (st === 'DRAFT') draft++;
      else sched++;
    }
    return { total: inPeriod.length, pub, sched, draft, fail };
  }, [filteredPosts, viewMode, weekDays, monthDays]);

  function shiftPeriod(delta: number) {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(prev.getDate() + delta * 7);
      } else {
        next.setMonth(prev.getMonth() + delta);
      }
      return next;
    });
  }

  const headerLabel = useMemo(() => {
    if (viewMode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      const f = `${first.getDate()} thg ${first.getMonth() + 1}`;
      const l = `${last.getDate()} thg ${last.getMonth() + 1}, ${last.getFullYear()}`;
      return isVi
        ? `${f} – ${l}`
        : `${first.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return isVi
      ? `Tháng ${anchorDate.getMonth() + 1}, ${anchorDate.getFullYear()}`
      : anchorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [viewMode, weekDays, anchorDate, isVi]);

  const dayNamesVi = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const nowHour = today.getHours();
  const nowMinutePct = Math.round((today.getMinutes() / 60) * 100);

  const plannerContent = (
    <div
      className={
        expanded
          ? 'w-full h-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col'
          : 'bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs'
      }
    >
      {/* Top Planner Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 space-y-2.5 bg-slate-50/80 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <CalendarIcon size={16} className="text-brand-primary shrink-0" />
            <span className="text-sm font-black text-slate-900">{headerLabel}</span>
            <span className="text-[10px] font-semibold text-slate-400">(GMT+07:00)</span>

            {/* Period Summary Pills */}
            <div className="hidden md:flex items-center gap-1.5 text-[10px] font-black ml-2">
              <span className="px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700">
                {periodStats.total} {isVi ? 'bài' : 'posts'}
              </span>
              {periodStats.pub > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  ✓ {periodStats.pub} {isVi ? 'đã đăng' : 'live'}
                </span>
              )}
              {periodStats.sched > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                  ⏱ {periodStats.sched} {isVi ? 'hẹn giờ' : 'sched'}
                </span>
              )}
              {periodStats.draft > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-slate-700">
                  ✎ {periodStats.draft} {isVi ? 'nháp' : 'draft'}
                </span>
              )}
              {periodStats.fail > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                  ! {periodStats.fail} {isVi ? 'lỗi' : 'failed'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => shiftPeriod(-1)}
                className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                title={isVi ? 'Kỳ trước' : 'Previous'}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setAnchorDate(new Date())}
                className="px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 border-x border-slate-200 cursor-pointer"
              >
                {isVi ? 'Hôm nay' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => shiftPeriod(1)}
                className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                title={isVi ? 'Kỳ sau' : 'Next'}
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="inline-flex items-center rounded-xl bg-slate-200/70 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                  viewMode === 'week' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {isVi ? 'Tuần' : 'Week'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                  viewMode === 'month' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {isVi ? 'Tháng' : 'Month'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Thu nhỏ (Esc)' : 'Mở to bảng Timeline toàn màn hình'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer shadow-2xs"
            >
              {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {expanded ? (isVi ? 'Thu nhỏ' : 'Collapse') : isVi ? 'Mở to' : 'Expand'}
            </button>

            {expanded && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Quick Platform Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
          <div className="flex items-center gap-1 flex-wrap">
            {SOCIAL_TIMELINE_PLATFORMS.map((pl) => (
              <button
                key={pl}
                type="button"
                onClick={() => setPlatformFilter(pl)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition ${
                  platformFilter === pl
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {pl !== 'ALL' && <SocialBrandLogo platform={pl} size={11} colored={platformFilter !== pl} />}
                {pl === 'ALL' ? (isVi ? 'Tất cả kênh' : 'All Platforms') : pl}
              </button>
            ))}
          </div>
          <div className="text-[10.5px] text-slate-500 font-medium">
            {isVi
              ? 'Bấm vào bài để xem chi tiết & sửa · Di chuột vào ô giờ bất kỳ để tạo bài hẹn lịch mới'
              : 'Click any card for details · Hover any time slot to schedule a new post'}
          </div>
        </div>
      </div>

      {/* WEEK VIEW: 7 columns x 24 hourly rows (header & body inside same scroll container for 100% pixel-aligned columns) */}
      {viewMode === 'week' && (
        <div
          ref={scrollRef}
          className={`overflow-auto ${expanded ? 'flex-1 min-h-0' : 'max-h-[640px]'}`}
        >
          <div className={expanded ? 'min-w-[1100px]' : 'min-w-[920px]'}>
            {/* Sticky Day Header inside scroll container -> exact same width as body rows */}
            <div className="sticky top-0 z-20 grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50 shadow-2xs">
              <div className="p-2 text-[10px] font-bold text-slate-400 text-center flex items-center justify-center">
                {isVi ? 'Giờ' : 'Time'}
              </div>
              {weekDays.map((day, idx) => {
                const isToday = sameDay(day, today);
                const dayCount = filteredPosts.filter((p) => sameDay(postDateOf(p), day)).length;
                return (
                  <div
                    key={idx}
                    className={`py-2 px-2 border-l border-slate-200 flex items-center justify-between gap-1 min-w-0 ${
                      isToday ? 'bg-blue-50/90' : ''
                    }`}
                  >
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                        isToday ? 'bg-blue-600 text-white' : 'text-slate-700'
                      }`}
                    >
                      {(isVi ? dayNamesVi : dayNamesEn)[day.getDay()]} {day.getDate()}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {dayCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[9.5px] font-black">
                          {dayCount} {isVi ? 'bài' : ''}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onCreateAtSlot(toDateTimeLocalValue(day, 9))}
                        title={isVi ? 'Tạo bài trong ngày này' : 'Add post on this day'}
                        className="p-1 rounded-md hover:bg-white text-slate-400 hover:text-indigo-600 cursor-pointer"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 24-Hour Grid Rows */}
            <div className="divide-y divide-slate-100">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className={`grid grid-cols-[68px_repeat(7,minmax(0,1fr))] ${
                    expanded ? 'min-h-[88px]' : 'min-h-[72px]'
                  }`}
                >
                  <div className="p-1.5 text-[10.5px] font-mono font-bold text-slate-400 text-right pr-2.5 pt-2 bg-slate-50/40">
                    {String(hour).padStart(2, '0')}:00
                  </div>
                  {weekDays.map((day, dIdx) => {
                    const slotPosts = filteredPosts.filter((p) => {
                      const pd = postDateOf(p);
                      return sameDay(pd, day) && pd.getHours() === hour;
                    });
                    const isToday = sameDay(day, today);
                    const isCurrentHour = isToday && hour === nowHour;

                    return (
                      <div
                        key={dIdx}
                        className={`relative border-l border-slate-100 p-1.5 min-w-0 group transition-colors hover:bg-indigo-500/5 ${
                          isToday ? 'bg-blue-50/15' : ''
                        }`}
                      >
                        {/* Live Current Time Line */}
                        {isCurrentHour && (
                          <div
                            style={{ top: `${nowMinutePct}%` }}
                            className="absolute left-0 right-0 z-10 pointer-events-none flex items-center"
                          >
                            <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1 shadow-xs" />
                            <div className="flex-1 h-[2px] bg-rose-500/80" />
                          </div>
                        )}

                        {slotPosts.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => onCreateAtSlot(toDateTimeLocalValue(day, hour))}
                            className="w-full h-full min-h-[58px] rounded-xl bg-transparent hover:bg-indigo-500/10 border border-transparent group-hover:border-dashed group-hover:border-indigo-400/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                            title={
                              isVi
                                ? `Tạo bài hẹn giờ lúc ${String(hour).padStart(2, '0')}:00`
                                : `Schedule post at ${hour}:00`
                            }
                          >
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/90 hover:bg-indigo-600 text-white shadow-sm text-[10.5px] font-bold">
                              <Pencil size={11} /> {isVi ? 'Lên lịch' : 'Schedule'}
                            </span>
                          </button>
                        ) : (
                          <div className="space-y-1.5">
                            {slotPosts.map((p) => {
                              const pd = postDateOf(p);
                              const meta = statusMeta(p.status, isVi);
                              const mediaCount = p.mediaUrls?.length || 0;
                              const firstLiveUrl = (p.targets || []).find((t) => t.platformPostUrl)?.platformPostUrl;

                              return (
                                <div
                                  key={p.id}
                                  onClick={() => onSelectPost(p)}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => e.key === 'Enter' && onSelectPost(p)}
                                  className={`w-full text-left p-2 rounded-xl border text-[10.5px] transition cursor-pointer hover:shadow-md ${meta.cardCls}`}
                                >
                                  {/* Top Row: Exact Time + Status Pill + ID */}
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <div className="flex items-center gap-1">
                                      <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-black ${meta.pillCls}`}>
                                        {meta.key === 'PUBLISHED' ? (
                                          <CheckCircle2 size={9} />
                                        ) : meta.key === 'FAILED' ? (
                                          <AlertCircle size={9} />
                                        ) : meta.key === 'DRAFT' ? (
                                          <FileEdit size={9} />
                                        ) : (
                                          <Clock size={9} />
                                        )}
                                        {meta.label}
                                      </span>
                                      <span className="font-mono font-black text-[10px] opacity-80">
                                        {formatHHMM(pd)}
                                      </span>
                                    </div>
                                    <span className="font-mono text-[9px] opacity-55">#{p.id}</span>
                                  </div>

                                  {/* Middle Row: Thumbnail + Multi-line Caption */}
                                  <div className="flex items-start gap-2">
                                    {p.mediaUrls?.[0] && (
                                      <div className="relative shrink-0">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={p.mediaUrls[0]}
                                          alt=""
                                          className={`${
                                            expanded ? 'w-12 h-12' : 'w-10 h-10'
                                          } rounded-lg object-cover border border-white shadow-2xs`}
                                        />
                                        {mediaCount > 1 && (
                                          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-slate-900/90 text-white text-[8.5px] font-black inline-flex items-center gap-0.5">
                                            <ImageIcon size={8} />+{mediaCount - 1}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div
                                        className={`font-semibold leading-snug ${
                                          expanded ? 'line-clamp-3' : 'line-clamp-2'
                                        }`}
                                      >
                                        {p.caption || `Social Post #${p.id}`}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Bottom Row: Colored Platform Badges + Live Link */}
                                  <div className="flex items-center justify-between gap-1 mt-1.5 pt-1 border-t border-black/5">
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {(p.targets || []).map((t) => {
                                        const tSt = (t.status || '').toUpperCase();
                                        const stLabel =
                                          tSt === 'PUBLISHED'
                                            ? isVi ? 'Đã đăng' : 'Published'
                                            : tSt === 'FAILED'
                                              ? isVi ? 'Thất bại' : 'Failed'
                                              : tSt === 'SCHEDULED'
                                                ? isVi ? 'Đã hẹn giờ' : 'Scheduled'
                                                : isVi ? 'Chờ xử lý' : 'Pending';
                                        const chLabel = (t as { channelName?: string }).channelName || t.platform;
                                        return (
                                          <span
                                            key={t.id}
                                            title={`${chLabel} (${shortPlat(t.platform)}) — ${stLabel}`}
                                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black ${platBadgeCls(t.platform)}`}
                                          >
                                            <SocialBrandLogo platform={t.platform} size={9} />
                                            {shortPlat(t.platform)}
                                            {tSt === 'PUBLISHED' && <span>✓</span>}
                                            {tSt === 'FAILED' && <span>!</span>}
                                          </span>
                                        );
                                      })}
                                    </div>
                                    {firstLiveUrl && (
                                      <a
                                        href={firstLiveUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        title={isVi ? 'Mở bài đã đăng trên MXH' : 'Open live post'}
                                        className="p-0.5 rounded hover:bg-white/70 text-emerald-700"
                                      >
                                        <ExternalLink size={11} />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => onCreateAtSlot(toDateTimeLocalValue(day, hour))}
                              className="w-full py-0.5 rounded-md border border-dashed border-slate-300 text-[9.5px] font-bold text-slate-400 hover:text-indigo-600 hover:border-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              + {isVi ? 'Thêm bài giờ này' : 'Add slot'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MONTH VIEW: 7 x 5 Grid */}
      {viewMode === 'month' && (
        <div className={`overflow-x-auto ${expanded ? 'flex-1 overflow-y-auto' : ''}`}>
          <div className={expanded ? 'min-w-[1040px]' : 'min-w-[820px]'}>
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 sticky top-0 z-10">
              {(isVi ? dayNamesVi : dayNamesEn).map((dn) => (
                <div
                  key={dn}
                  className="py-2 text-center text-[11px] font-black text-slate-600 border-l first:border-l-0 border-slate-200"
                >
                  {dn}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
              {monthDays.map((day, idx) => {
                const isToday = sameDay(day, today);
                const inMonth = day.getMonth() === anchorDate.getMonth();
                const dayPosts = filteredPosts.filter((p) => sameDay(postDateOf(p), day));
                const maxCards = expanded ? 5 : 3;

                return (
                  <div
                    key={idx}
                    className={`${
                      expanded ? 'min-h-[156px]' : 'min-h-[120px]'
                    } p-1.5 group transition-colors hover:bg-blue-50/20 ${
                      !inMonth ? 'bg-slate-50/60 opacity-60' : ''
                    } ${isToday ? 'bg-blue-50/40' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1">
                        <span
                          className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                            isToday ? 'bg-blue-600 text-white' : 'text-slate-700'
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {dayPosts.length > 0 && (
                          <span className="text-[9.5px] font-bold text-slate-400">
                            ({dayPosts.length})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onCreateAtSlot(toDateTimeLocalValue(day, 9))}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded bg-white border border-slate-200 text-slate-600 hover:text-blue-600 cursor-pointer"
                        title={isVi ? 'Lên lịch bài ngày này' : 'Schedule post'}
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                    <div className="space-y-1">
                      {dayPosts.slice(0, maxCards).map((p) => {
                        const pd = postDateOf(p);
                        const meta = statusMeta(p.status, isVi);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onSelectPost(p)}
                            className={`w-full text-left p-1.5 rounded-lg border text-[10px] hover:shadow-xs cursor-pointer transition ${meta.cardCls}`}
                          >
                            <div className="flex items-center gap-1.5">
                              {p.mediaUrls?.[0] && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={p.mediaUrls[0]}
                                  alt=""
                                  className="w-6 h-6 rounded object-cover shrink-0 border border-white"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1">
                                  <span className="font-mono font-black text-[9.5px]">
                                    {formatHHMM(pd)}
                                  </span>
                                  {(p.targets || []).slice(0, 3).map((t) => (
                                    <span
                                      key={t.id}
                                      className={`px-1 rounded text-[8.5px] font-black ${platBadgeCls(t.platform)}`}
                                    >
                                      {shortPlat(t.platform)}
                                    </span>
                                  ))}
                                </div>
                                <div className="truncate font-semibold mt-0.5">
                                  {p.caption || `#${p.id}`}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                      {dayPosts.length > maxCards && (
                        <div className="text-[10px] font-bold text-indigo-600 px-1">
                          +{dayPosts.length - maxCards} {isVi ? 'bài khác' : 'more'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (expanded) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs p-3 sm:p-5 flex flex-col">
        {plannerContent}
      </div>
    );
  }

  return plannerContent;
}
