'use client';

import { CheckCircle2 } from 'lucide-react';
import SocialBrandLogo from '@/components/admin/SocialBrandLogo';
import { SocialChannelStatus } from '@/constants/enums';

export interface QuickSocialChannel {
  id: number;
  name: string;
  platform: string;
  status: string;
}

interface SocialChannelQuickPickerProps {
  channels: QuickSocialChannel[];
  selectedChannelIds: number[];
  onChangeSelectedIds: (ids: number[]) => void;
  onManageChannels: () => void;
  compact?: boolean;
  isVi: boolean;
}

function getPlatformColor(platform: string): string {
  const low = (platform || '').toLowerCase();
  if (low.includes('facebook')) return 'bg-blue-600 text-white';
  if (low.includes('instagram')) return 'bg-pink-600 text-white';
  if (low.includes('thread')) return 'bg-zinc-900 text-white';
  if (low.includes('tiktok')) return 'bg-cyan-700 text-white';
  return 'bg-slate-700 text-white';
}

function getPlatformShort(platform: string): string {
  const low = (platform || '').toLowerCase();
  if (low.includes('facebook')) return 'FB';
  if (low.includes('instagram')) return 'IG';
  if (low.includes('thread')) return 'TH';
  if (low.includes('tiktok')) return 'TT';
  return (platform || 'MXH').slice(0, 3).toUpperCase();
}

export function SocialChannelQuickPicker({
  channels,
  selectedChannelIds,
  onChangeSelectedIds,
  onManageChannels,
  compact = false,
  isVi,
}: SocialChannelQuickPickerProps) {
  const activeChs = channels.filter(
    (c) => (c.status || '').toUpperCase() === SocialChannelStatus.ACTIVE
  );
  const activeIds = activeChs.map((c) => c.id);
  const effectiveSelected = selectedChannelIds.filter((id) => activeIds.includes(id));

  return (
    <div
      className={
        compact
          ? 'pt-2 mt-1.5 border-t border-emerald-200/70 space-y-2'
          : 'bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2 shadow-2xs'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10.5px] font-black uppercase text-slate-700">
          {effectiveSelected.length > 0
            ? isVi
              ? `Đăng kèm MXH (${effectiveSelected.length}/${activeChs.length} kênh đang chọn)`
              : `Auto-Post to Social (${effectiveSelected.length}/${activeChs.length} selected)`
            : isVi
              ? 'Đăng kèm MXH (Không chọn = Chỉ đăng Website)'
              : 'Auto-Post to Social (None selected = Website only)'}
        </span>
        <div className="flex items-center gap-2 text-[10.5px]">
          {activeChs.length > 0 && (
            <>
              {effectiveSelected.length < activeChs.length && (
                <button
                  type="button"
                  onClick={() => onChangeSelectedIds(activeIds)}
                  className="font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  {isVi ? 'Chọn tất cả' : 'Select all'}
                </button>
              )}
              {effectiveSelected.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeSelectedIds([])}
                  className="font-bold text-slate-500 hover:text-rose-600 hover:underline cursor-pointer"
                >
                  {isVi ? 'Bỏ chọn hết' : 'Clear all'}
                </button>
              )}
              <span className="text-slate-300">·</span>
            </>
          )}
          <button
            type="button"
            onClick={onManageChannels}
            className="font-bold text-indigo-700 hover:underline cursor-pointer"
          >
            {isVi ? '+ Kết nối thêm kênh' : '+ Connect channels'}
          </button>
        </div>
      </div>

      {activeChs.length === 0 ? (
        <div className="text-[11px] text-amber-800 flex items-center justify-between gap-2">
          <span>
            {isVi
              ? 'Chưa có kênh MXH nào đang bật. Kết nối thêm nếu muốn đăng kèm MXH.'
              : 'No active social channels yet. Connect one to auto-post.'}
          </span>
          <button
            type="button"
            onClick={onManageChannels}
            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10.5px] font-black cursor-pointer shrink-0"
          >
            {isVi ? 'Kết nối ngay →' : 'Connect →'}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {activeChs.map((ch) => {
            const isOn = effectiveSelected.includes(ch.id);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  const next = isOn
                    ? effectiveSelected.filter((id) => id !== ch.id)
                    : [...effectiveSelected, ch.id];
                  onChangeSelectedIds(next);
                }}
                className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  isOn
                    ? 'bg-emerald-50 text-emerald-950 border-emerald-400 shadow-2xs'
                    : 'bg-slate-100/80 text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black ${getPlatformColor(ch.platform)}`}
                >
                  <SocialBrandLogo platform={ch.platform} size={9} />
                  {getPlatformShort(ch.platform)}
                </span>
                <span>{ch.name}</span>
                {isOn && <CheckCircle2 size={11} className="text-emerald-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
