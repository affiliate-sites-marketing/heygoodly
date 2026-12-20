'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';

export interface DirectAppItem {
  id: string;
  name: string;
  platform: 'facebook' | 'instagram-standalone' | 'threads' | 'tiktok' | string;
  appId: string;
  configId?: string;
  hasSecret: boolean;
  active: boolean;
  createdAt?: string;
}

function appBadgeMeta(plat: string): { label: string; bg: string } {
  const p = (plat || '').toLowerCase();
  if (p.includes('instagram')) return { label: 'IG Riêng', bg: 'bg-pink-600 text-white' };
  if (p.includes('threads')) return { label: 'Threads', bg: 'bg-zinc-900 text-white' };
  if (p.includes('tiktok')) return { label: 'TikTok', bg: 'bg-cyan-700 text-white' };
  return { label: 'Facebook', bg: 'bg-blue-600 text-white' };
}

interface PendingAccount {
  externalId: string;
  platform: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
}

interface LinkedChannelLite {
  id: number;
  name: string;
  platform: string;
  status: string;
  platformSettings?: Record<string, unknown>;
}

interface Props {
  isVi: boolean;
  channels: LinkedChannelLite[];
  onNotify: (text: string, type?: 'ok' | 'err') => void;
  onChannelsConnected: () => Promise<void>;
}

export default function DirectSocialAppsPanel({ isVi, channels, onNotify, onChannelsConnected }: Props) {
  const [apps, setApps] = useState<DirectAppItem[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState<'facebook' | 'instagram-standalone' | 'threads' | 'tiktok'>('facebook');
  const [appId, setAppId] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [configId, setConfigId] = useState('');
  const [saving, setSaving] = useState(false);
  const [connectingAppId, setConnectingAppId] = useState<string | null>(null);

  // Direct IG Token Modal (Phương án 1: Không BM, dán Token từ Mục 2. Tạo mã truy cập)
  const [igTokenModalOpen, setIgTokenModalOpen] = useState(false);
  const [igTokenApp, setIgTokenApp] = useState<DirectAppItem | null>(null);
  const [igTokenValue, setIgTokenValue] = useState('');
  const [igAccountIdHint, setIgAccountIdHint] = useState('');
  const [connectingIgToken, setConnectingIgToken] = useState(false);

  // Page/IG Picker Modal state
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null);
  const [pendingAccounts, setPendingAccounts] = useState<PendingAccount[]>([]);
  const [selectedExtIds, setSelectedExtIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin.replace(/\/+$/, '')
      : '';

  async function loadApps() {
    try {
      const res = await apiClient.get('/api/v1/admin/social/direct/apps');
      setApps(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setApps([]);
    }
  }

  useEffect(() => {
    loadApps();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = async (ev: MessageEvent) => {
      const d = ev.data;
      if (!d || d.type !== 'DIRECT_SOCIAL_OAUTH_RESULT') return;
      if (!d.ok) {
        onNotify(d.message || (isVi ? 'Kết nối bị hủy hoặc thất bại.' : 'OAuth connection failed.'), 'err');
        return;
      }
      if (d.sessionId) {
        try {
          const res = await apiClient.get(`/api/v1/admin/social/direct/pending/${encodeURIComponent(d.sessionId)}`);
          const list: PendingAccount[] = Array.isArray(res.data?.data) ? res.data.data : [];
          if (list.length === 0) {
            onNotify(isVi ? 'Không tìm thấy Fanpage/IG nào để chọn.' : 'No accounts found.', 'err');
            return;
          }
          setPendingSessionId(d.sessionId);
          setPendingAccounts(list);
          setSelectedExtIds(list.map((a) => a.externalId));
        } catch {
          onNotify(isVi ? 'Không tải được danh sách Fanpage/IG.' : 'Failed to load pending accounts.', 'err');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isVi, onNotify]);

  async function handleSaveApp(e: FormEvent) {
    e.preventDefault();
    if (!appId.trim() || !appSecret.trim()) {
      onNotify(isVi ? 'Vui lòng nhập đủ App ID và App Secret.' : 'Please enter App ID and App Secret.', 'err');
      return;
    }
    setSaving(true);
    try {
      await apiClient.post('/api/v1/admin/social/direct/apps', {
        name: name.trim(),
        platform,
        appId: appId.trim(),
        appSecret: appSecret.trim(),
        configId: configId.trim() || undefined,
      });
      setName('');
      setAppId('');
      setAppSecret('');
      setConfigId('');
      setShowForm(false);
      await loadApps();
      onNotify(isVi ? 'Đã lưu App (mã hóa AES-256) — bấm "Kết nối Kênh" ngay!' : 'Direct App saved securely!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify(msg || (isVi ? 'Lưu App thất bại.' : 'Failed to save app.'), 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleConnectIgByToken(e: FormEvent) {
    e.preventDefault();
    if (!igTokenValue.trim()) {
      onNotify(isVi ? 'Vui lòng dán Mã truy cập (Access Token) Instagram.' : 'Please paste the Instagram Access Token.', 'err');
      return;
    }
    setConnectingIgToken(true);
    try {
      const res = await apiClient.post('/api/v1/admin/social/direct/connect-ig-token', {
        directAppId: igTokenApp?.id || undefined,
        accessToken: igTokenValue.trim(),
        igAccountId: igAccountIdHint.trim() || undefined,
      });
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setIgTokenModalOpen(false);
      setIgTokenApp(null);
      setIgTokenValue('');
      setIgAccountIdHint('');
      setShowForm(false);
      await onChannelsConnected();
      onNotify(
        isVi
          ? `Đã kết nối thành công ${list.length} kênh Instagram độc lập (không cần BM)!`
          : `Connected ${list.length} Instagram channel(s) via Token (no BM)!`
      );
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify(msg || (isVi ? 'Không kết nối được Instagram bằng Token này.' : 'Failed to connect Instagram token.'), 'err');
    } finally {
      setConnectingIgToken(false);
    }
  }

  async function handleDeleteApp(id: string) {
    try {
      await apiClient.delete(`/api/v1/admin/social/direct/apps/${encodeURIComponent(id)}`);
      setApps((prev) => prev.filter((a) => a.id !== id));
      onNotify(isVi ? 'Đã xóa cấu hình App.' : 'App removed.');
    } catch {
      onNotify(isVi ? 'Xóa App thất bại.' : 'Failed to delete app.', 'err');
    }
  }

  async function handleConnectApp(app: DirectAppItem) {
    setConnectingAppId(app.id);
    const w = 780;
    const h = 700;
    const left = typeof window !== 'undefined' ? Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2)) : 120;
    const top = typeof window !== 'undefined' ? Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2)) : 80;
    const popup =
      typeof window !== 'undefined'
        ? window.open('', `direct_oauth_${app.id}`, `width=${w},height=${h},left=${left},top=${top},scrollbars=yes,resizable=yes`)
        : null;

    try {
      const res = await apiClient.post(`/api/v1/admin/social/direct/apps/${encodeURIComponent(app.id)}/oauth-url`, {
        origin,
      });
      const oauthUrl: string = res.data?.data?.oauthUrl || '';
      if (!oauthUrl) throw new Error('Empty OAuth URL');
      if (popup && !popup.closed) {
        popup.location.href = oauthUrl;
        popup.focus();
      } else {
        window.location.href = oauthUrl;
      }
    } catch (err: unknown) {
      if (popup && !popup.closed) popup.close();
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify(msg || (isVi ? 'Không tạo được link OAuth.' : 'Failed to create OAuth URL.'), 'err');
    } finally {
      setConnectingAppId(null);
    }
  }

  async function handleConfirmAccounts() {
    if (!pendingSessionId || selectedExtIds.length === 0) return;
    setConfirming(true);
    try {
      await apiClient.post('/api/v1/admin/social/direct/connect-accounts', {
        sessionId: pendingSessionId,
        externalIds: selectedExtIds,
      });
      setPendingSessionId(null);
      setPendingAccounts([]);
      setSelectedExtIds([]);
      await onChannelsConnected();
      onNotify(
        isVi
          ? `Đã kết nối thành công ${selectedExtIds.length} kênh bằng Direct API (Page Token vĩnh viễn)!`
          : `Connected ${selectedExtIds.length} channel(s) via Direct Meta API!`
      );
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify(msg || (isVi ? 'Lưu kênh thất bại.' : 'Failed to connect accounts.'), 'err');
    } finally {
      setConfirming(false);
    }
  }

  function copyRedirectUri(plat: string) {
    const uri = `${origin}/api/v1/social/oauth/callback/${plat}`;
    navigator.clipboard.writeText(uri);
    onNotify(isVi ? `Đã copy Redirect URI: ${uri}` : `Copied Redirect URI: ${uri}`);
  }

  return (
    <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="space-y-0.5 min-w-0 flex-1">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck size={17} className="text-emerald-600 shrink-0" />
            {isVi
              ? `Kết nối Trực tiếp Multi-App (${apps.length} App — FB · IG · Threads · TikTok)`
              : `Multi-App Direct Connect (${apps.length} Apps — FB · IG · Threads · TikTok)`}
          </h3>
          <p className="text-xs text-slate-500">
            {isVi
              ? 'An toàn tách kênh (không cần BM cho IG/Threads): FB Page Token vĩnh viễn · IG Token độc lập · Threads riêng.'
              : 'Safe isolated setup (No BM for IG/Threads): FB permanent Page Token · Standalone IG Token · Independent Threads.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus size={14} /> {isVi ? 'Thêm App MXH' : 'Add Social App'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={platform === 'instagram-standalone' ? handleConnectIgByToken : handleSaveApp}
          className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
        >
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1.5">
              {isVi ? 'Chọn nền tảng kết nối' : 'Select Platform'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  ['facebook', 'Facebook', 'bg-blue-600 border-blue-600'],
                  ['instagram-standalone', 'IG Riêng (Không BM)', 'bg-pink-600 border-pink-600'],
                  ['threads', 'Threads (Không BM)', 'bg-zinc-900 border-zinc-900'],
                  ['tiktok', 'TikTok', 'bg-cyan-700 border-cyan-700'],
                ] as const
              ).map(([key, label, activeCls]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setPlatform(key);
                    if (key === 'instagram-standalone') setIgTokenApp(null);
                  }}
                  className={`h-9 rounded-xl text-[11px] font-black border cursor-pointer transition ${
                    platform === key
                      ? `${activeCls} text-white`
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {platform === 'instagram-standalone' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {isVi ? 'Mã truy cập Instagram (Access Token) *' : 'Instagram Access Token *'}
                  </label>
                  <input
                    required
                    value={igTokenValue}
                    onChange={(e) => setIgTokenValue(e.target.value)}
                    placeholder="EABB... hoặc IGAA... (lấy ở Mục 2. Tạo mã truy cập trên Meta)"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {isVi ? 'ID Tài khoản Instagram (1784...)' : 'Instagram Account ID (1784...)'}
                  </label>
                  <input
                    value={igAccountIdHint}
                    onChange={(e) => setIgAccountIdHint(e.target.value)}
                    placeholder={isVi ? 'VD: 17841458518789069 (tùy chọn)' : 'e.g. 17841458518789069 (optional)'}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-slate-600 flex items-center gap-1.5 flex-wrap">
                  <a
                    href="https://developers.facebook.com/apps"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-50 text-pink-700 font-bold hover:bg-pink-100"
                  >
                    {isVi ? 'Lấy Token tại Meta Developers ↗' : 'Get Token on Meta Developers ↗'}
                  </a>
                  <a
                    href="https://www.instagram.com/accounts/manage_access/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200"
                  >
                    {isVi ? 'Chấp nhận lời mời Tester IG ↗' : 'Accept IG Tester Invite ↗'}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
                  >
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={connectingIgToken}
                    className="h-9 px-4 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <KeyRound size={13} />
                    {connectingIgToken
                      ? isVi ? 'Đang xác thực...' : 'Connecting...'
                      : isVi ? 'Kết nối Instagram ngay' : 'Connect Instagram'}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {isVi ? 'Tên gợi nhớ' : 'App Label'}
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isVi ? 'VD: FB App #1 - Tech' : 'e.g. FB App #1'}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {platform === 'tiktok' ? 'Client Key *' : 'App ID *'}
                  </label>
                  <input
                    required
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    placeholder={platform === 'tiktok' ? 'aw...' : '2146985076704290'}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    {platform === 'tiktok' ? 'Client Secret *' : 'App Secret *'}
                  </label>
                  <input
                    required
                    type="password"
                    value={appSecret}
                    onChange={(e) => setAppSecret(e.target.value)}
                    placeholder="••••••••••••••••"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[11px] text-slate-600 flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold">{isVi ? 'Redirect URI:' : 'Redirect URI:'}</span>
                  <code className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-indigo-700">
                    {origin}/api/v1/social/oauth/callback/{platform}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyRedirectUri(platform)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold cursor-pointer"
                  >
                    <Copy size={11} /> Copy
                  </button>
                  <a
                    href={platform === 'tiktok' ? 'https://developers.tiktok.com/apps' : 'https://developers.facebook.com/apps'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-bold hover:bg-sky-100"
                  >
                    {platform === 'tiktok'
                      ? isVi ? 'Lấy Key tại TikTok Developers ↗' : 'Get Key on TikTok Developers ↗'
                      : isVi ? 'Lấy Key tại Meta Developers ↗' : 'Get Key on Meta Developers ↗'}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
                  >
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (isVi ? 'Đang lưu...' : 'Saving...') : isVi ? 'Lưu App' : 'Save App'}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
      )}

      {apps.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {apps.map((app) => {
            const b = appBadgeMeta(app.platform);
            const linked = channels.filter(
              (c) =>
                c.platformSettings?._directAppId === app.id &&
                c.status !== 'DISCONNECTED'
            );
            return (
            <div
              key={app.id}
              className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                linked.length > 0
                  ? 'border-emerald-300 bg-emerald-50/30'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${b.bg}`}>
                      {b.label}
                    </span>
                    <span className="text-xs font-black text-slate-900 truncate">{app.name}</span>
                    {linked.length > 0 ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                        <CheckCircle2 size={10} /> {isVi ? `Đã nối ${linked.length} kênh` : `${linked.length} linked`}
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded-full bg-slate-200/80 text-slate-600 text-[10px] font-bold">
                        {isVi ? 'Chưa nối kênh' : 'Not linked'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1 flex items-center gap-1">
                    <KeyRound size={11} /> ID: {app.appId}
                  </div>
                  {linked.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {linked.map((lc) => (
                        <span
                          key={lc.id}
                          className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[10px] font-bold text-emerald-900 truncate max-w-[160px]"
                        >
                          {lc.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteApp(app.id)}
                  title={isVi ? 'Xóa App' : 'Delete App'}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={connectingAppId === app.id}
                  onClick={() => handleConnectApp(app)}
                  className="flex-1 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Link2 size={12} />
                  {connectingAppId === app.id
                    ? isVi ? 'Đang mở...' : 'Opening...'
                    : linked.length > 0
                      ? isVi ? '+ Nối thêm / Cập nhật Kênh' : '+ Add / Refresh Channels'
                      : isVi ? 'Kết nối Kênh' : 'Connect Channel'}
                </button>
                <button
                  type="button"
                  onClick={() => copyRedirectUri(app.platform)}
                  title={isVi ? 'Copy Redirect URI' : 'Copy Redirect URI'}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={11} /> URI
                </button>
                {app.platform === 'instagram-standalone' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIgTokenApp(app);
                      setIgTokenValue('');
                      setIgAccountIdHint('');
                      setIgTokenModalOpen(true);
                    }}
                    title={isVi ? 'Dán trực tiếp Mã truy cập IG (Không BM — từ mục 2. Tạo mã truy cập trên Meta)' : 'Paste IG Access Token directly (No BM)'}
                    className="h-8 px-2.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-[11px] font-black text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound size={11} /> Token
                  </button>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Direct IG Token Modal (Zero-BM Standalone) */}
      {igTokenModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleConnectIgByToken} className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-sm font-black text-slate-900">
                  {isVi
                    ? `Kết nối Instagram Độc lập (Không BM)${igTokenApp ? ` — ${igTokenApp.name}` : ''}`
                    : `Connect Standalone Instagram (No BM)${igTokenApp ? ` — ${igTokenApp.name}` : ''}`}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  {isVi
                    ? '1) Thêm nick IG làm Người dùng thử Instagram trong App Meta → 2) Chấp nhận tại instagram.com/accounts/manage_access → 3) Copy Token ở Mục 2 (Tạo mã truy cập) dán xuống dưới.'
                    : '1) Add IG as Instagram Tester → 2) Accept at instagram.com/accounts/manage_access → 3) Copy Token from Step 2 and paste below.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIgTokenModalOpen(false);
                  setIgTokenApp(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  {isVi ? 'Mã truy cập Instagram (Access Token) *' : 'Instagram Access Token *'}
                </label>
                <textarea
                  required
                  rows={3}
                  value={igTokenValue}
                  onChange={(e) => setIgTokenValue(e.target.value)}
                  placeholder="IGAA... hoặc EAA..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                  {isVi ? 'ID Tài khoản Instagram (tùy chọn — để trống để tự nhận diện)' : 'Instagram Account ID (optional)'}
                </label>
                <input
                  value={igAccountIdHint}
                  onChange={(e) => setIgAccountIdHint(e.target.value)}
                  placeholder="Để trống để hệ thống tự nhận diện, hoặc dán ID 1784..."
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-900"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIgTokenModalOpen(false);
                  setIgTokenApp(null);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={connectingIgToken}
                className="px-4 py-2 rounded-xl text-xs font-black bg-pink-600 hover:bg-pink-700 text-white cursor-pointer disabled:opacity-50"
              >
                {connectingIgToken ? (isVi ? 'Đang xác thực...' : 'Connecting...') : (isVi ? 'Kết nối Instagram ngay' : 'Connect Instagram')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Page / Instagram Picker Modal */}
      {pendingSessionId && pendingAccounts.length > 0 && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-sm font-black text-slate-900">
                  {isVi ? 'Chọn Fanpage / Instagram muốn kết nối' : 'Select Pages / Instagram Accounts'}
                </h4>
                <p className="text-xs text-slate-500">
                  {isVi
                    ? `Tìm thấy ${pendingAccounts.length} kênh khả dụng. Tích chọn các kênh bạn muốn dùng trên web này:`
                    : `Found ${pendingAccounts.length} available account(s):`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingSessionId(null);
                  setPendingAccounts([]);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2">
              {pendingAccounts.map((acc) => {
                const checked = selectedExtIds.includes(acc.externalId);
                return (
                  <label
                    key={acc.externalId}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition ${
                      checked ? 'border-emerald-400 bg-emerald-50/60' : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedExtIds((prev) =>
                            prev.includes(acc.externalId)
                              ? prev.filter((x) => x !== acc.externalId)
                              : [...prev, acc.externalId]
                          )
                        }
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                          acc.platform.includes('instagram') ? 'bg-pink-600 text-white' : 'bg-blue-600 text-white'
                        }`}
                      >
                        {acc.platform.includes('instagram') ? 'IG' : 'FB'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">{acc.name}</div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">{acc.handle || acc.externalId}</div>
                      </div>
                    </div>
                    {checked && <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />}
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setPendingSessionId(null);
                  setPendingAccounts([]);
                }}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={confirming || selectedExtIds.length === 0}
                onClick={handleConfirmAccounts}
                className="h-9 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {confirming
                  ? isVi ? 'Đang lưu...' : 'Connecting...'
                  : isVi ? `Kết nối ${selectedExtIds.length} kênh đã chọn` : `Connect ${selectedExtIds.length} Selected`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
