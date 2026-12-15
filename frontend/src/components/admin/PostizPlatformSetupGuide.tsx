'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  BookOpen,
  ShieldCheck,
  KeyRound,
  Link2,
} from 'lucide-react';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { POSTIZ_PUBLIC_URL } from '@/constants/site';

type PlatformKey = 'facebook' | 'instagram' | 'threads' | 'tiktok';

interface PlatformGuide {
  key: PlatformKey;
  label: string;
  badgeClass: string;
  activeTabClass: string;
  portalName: string;
  portalUrl: string;
  redirectPath: string;
  envSnippet: string;
  httpsRequired: boolean;
  stepsVi: string[];
  stepsEn: string[];
  tipVi: string;
  tipEn: string;
}

const PLATFORM_GUIDES: PlatformGuide[] = [
  {
    key: 'facebook',
    label: 'Facebook Page',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    activeTabClass: 'bg-blue-600 text-white border-blue-600',
    portalName: 'Meta for Developers',
    portalUrl: 'https://developers.facebook.com/apps/',
    redirectPath: '/integrations/social/facebook',
    envSnippet: 'FACEBOOK_APP_ID=your_app_id\nFACEBOOK_APP_SECRET=your_app_secret',
    httpsRequired: false,
    stepsVi: [
      'Mở Meta for Developers → Tạo Ứng dụng mới → chọn loại Kinh doanh (Business).',
      'Vào mục Thêm sản phẩm → bấm Thiết lập ở "Đăng nhập bằng Facebook cho doanh nghiệp" (Facebook Login for Business).',
      'Trong Cài đặt OAuth ứng dụng, dán Redirect URI bên dưới vào ô "URI chuyển hướng OAuth hợp lệ" (ở chế độ Phát triển, Meta tự cho phép localhost).',
      'Vào Cài đặt ứng dụng → Thông tin cơ bản → copy ID ứng dụng & Khóa bí mật dán vào .env của Postiz rồi restart Postiz.',
      'Mở Postiz Dashboard → vào Workspace của website này → bấm + Add Channel → chọn Facebook Page → cấp quyền quản lý Trang.',
    ],
    stepsEn: [
      'Open Meta for Developers → Create App → choose Business type.',
      'Go to Add Product → click Set Up on "Facebook Login for Business".',
      'In Client OAuth Settings, paste the Redirect URI below into "Valid OAuth Redirect URIs" (Meta allows localhost automatically in Development mode).',
      'Open App Settings → Basic → copy App ID & App Secret into Postiz .env and restart Postiz.',
      'Open Postiz Dashboard → select this site Workspace → click + Add Channel → choose Facebook Page and authorize.',
    ],
    tipVi:
      'Chỉ cần tạo 1 Meta App duy nhất cho toàn hệ thống Core Hub. Mỗi website chỉ cần tạo 1 Workspace riêng trong Postiz rồi Add Channel tương ứng.',
    tipEn:
      'You only need 1 Meta App for the entire Core Hub. Each website simply uses its own Postiz Workspace to keep channels isolated.',
  },
  {
    key: 'instagram',
    label: 'Instagram Business',
    badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
    activeTabClass: 'bg-pink-600 text-white border-pink-600',
    portalName: 'Meta for Developers (Dùng chung App Facebook)',
    portalUrl: 'https://developers.facebook.com/apps/',
    redirectPath: '/integrations/social/instagram',
    envSnippet: 'FACEBOOK_APP_ID=same_as_facebook_app_id\nFACEBOOK_APP_SECRET=same_as_facebook_app_secret',
    httpsRequired: false,
    stepsVi: [
      'Không cần tạo App mới! Instagram Business dùng chung chính FACEBOOK_APP_ID và FACEBOOK_APP_SECRET của App Facebook ở tab bên cạnh.',
      'Trên điện thoại, chuyển tài khoản Instagram sang Tài khoản chuyên nghiệp (Business hoặc Creator) và liên kết IG đó với 1 Facebook Page.',
      'Vào lại Meta App → mục Facebook Login for Business → Cài đặt → thêm tiếp Redirect URI bên dưới vào ô "URI chuyển hướng OAuth hợp lệ".',
      'Mở Postiz Dashboard → trong Workspace của website này bấm + Add Channel → chọn Instagram (Facebook Business) → chọn đúng tài khoản IG đã liên kết.',
      'Quay lại trang này bấm "Đồng bộ kênh Postiz" (Sync Channels) — hệ thống sẽ tự resize ảnh chuẩn 4:5 (1080×1350) miễn phí credit khi đăng IG.',
    ],
    stepsEn: [
      'No new Meta App needed! Instagram Business reuses the exact same FACEBOOK_APP_ID and FACEBOOK_APP_SECRET from Facebook.',
      'Switch your Instagram account to Professional (Business or Creator) and link it to a Facebook Page.',
      'In your Meta App → Facebook Login for Business → Settings → add the Redirect URI below to "Valid OAuth Redirect URIs".',
      'Open Postiz Dashboard → in this site Workspace click + Add Channel → select Instagram (Facebook Business) → authorize your linked IG account.',
      'Return here and click "Sync Postiz Channels" — our backend auto-adapts images to 4:5 (1080×1350) at 0 extra credits.',
    ],
    tipVi:
      'Nếu không thấy tài khoản Instagram hiện ra lúc bấm Add Channel, hãy kiểm tra trong Facebook Page Settings → Linked Accounts xem IG đã được liên kết đúng chưa.',
    tipEn:
      'If your Instagram account does not appear during Add Channel, verify in Facebook Page Settings → Linked Accounts that IG is properly linked.',
  },
  {
    key: 'threads',
    label: 'Threads',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
    activeTabClass: 'bg-slate-900 text-white border-slate-900',
    portalName: 'Meta for Developers (Threads API)',
    portalUrl: 'https://developers.facebook.com/apps/',
    redirectPath: '/integrations/social/threads',
    envSnippet: 'THREADS_APP_ID=your_threads_app_id\nTHREADS_APP_SECRET=your_threads_app_secret',
    httpsRequired: true,
    stepsVi: [
      'Mở Meta for Developers → Tạo Ứng dụng mới → chọn Use Case: "Access the Threads API".',
      'Vào mục Use Cases → Customize (Threads API) → bật các quyền threads_basic, threads_content_publish, threads_manage_replies.',
      'Trong Settings của Threads API, dán Redirect URI (HTTPS) bên dưới vào mục Redirect Callback URLs.',
      'Copy Threads App ID & Threads App Secret (lưu ý: lấy trong mục Threads API Settings, khác với App ID chính ở ngoài) dán vào .env Postiz rồi restart.',
      'Vào App Roles → Roles → thêm tài khoản Threads của bạn làm Threads Tester, chấp nhận lời mời trên app Threads, sau đó bấm + Add Channel → Threads trong Postiz.',
    ],
    stepsEn: [
      'Open Meta for Developers → Create App → select Use Case: "Access the Threads API".',
      'Go to Use Cases → Customize (Threads API) → enable threads_basic, threads_content_publish, and threads_manage_replies.',
      'In Threads API Settings, paste the HTTPS Redirect URI below into Redirect Callback URLs.',
      'Copy Threads App ID & Threads App Secret (found inside Threads API Settings) into Postiz .env and restart Postiz.',
      'In App Roles → add your Threads account as a Threads Tester, accept the invite in the Threads app, then click + Add Channel → Threads in Postiz.',
    ],
    tipVi:
      'Meta bắt buộc HTTPS cho Threads Callback URL. Khi chạy trên VPS có domain SSL (https://postiz.domain.com) sẽ nối trực tiếp; nếu test ở máy local cần mở tunnel HTTPS (ngrok / Cloudflare Tunnel).',
    tipEn:
      'Meta strictly requires HTTPS for Threads Callback URLs. Use your SSL domain on VPS (https://postiz.yourdomain.com), or ngrok/Cloudflare Tunnel when testing locally.',
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    activeTabClass: 'bg-cyan-700 text-white border-cyan-700',
    portalName: 'TikTok for Developers',
    portalUrl: 'https://developers.tiktok.com/apps/',
    redirectPath: '/integrations/social/tiktok',
    envSnippet: 'TIKTOK_CLIENT_ID=your_tiktok_client_key\nTIKTOK_CLIENT_SECRET=your_tiktok_client_secret',
    httpsRequired: true,
    stepsVi: [
      'Mở TikTok for Developers → Manage Apps → Connect an app (tạo app Web cho Postiz).',
      'Trong mục Add Products, bật 2 sản phẩm: "Login Kit" và "Content Posting API" (chọn quyền video.publish, video.upload, user.info.basic).',
      'Trong Login Kit → dán Redirect URI (HTTPS) bên dưới vào ô Redirect URI. Đồng thời xác minh quyền sở hữu domain (URL properties) trong TikTok Developer.',
      'Copy Client Key (dán vào TIKTOK_CLIENT_ID) và Client Secret (dán vào TIKTOK_CLIENT_SECRET) vào .env của Postiz rồi restart container Postiz.',
      'Mở Postiz Dashboard → bấm + Add Channel → chọn TikTok → đăng nhập & cấp quyền. Sau đó quay lại đây bấm "Đồng bộ kênh Postiz".',
    ],
    stepsEn: [
      'Open TikTok for Developers → Manage Apps → Connect an app (Web app).',
      'Under Add Products, enable both "Login Kit" and "Content Posting API" (scopes: video.publish, video.upload, user.info.basic).',
      'In Login Kit, paste the HTTPS Redirect URI below and complete Domain Verification under URL properties.',
      'Copy Client Key (as TIKTOK_CLIENT_ID) and Client Secret (as TIKTOK_CLIENT_SECRET) into Postiz .env and restart Postiz.',
      'Open Postiz Dashboard → click + Add Channel → TikTok → authorize, then return here and click "Sync Postiz Channels".',
    ],
    tipVi:
      'Bắt buộc HTTPS & xác minh domain. Khi App TikTok chưa qua bước Audit (chế độ Sandbox/Unaudited), bài đăng từ Postiz sẽ vào mục Inbox/Bản nháp trên app TikTok để bạn bấm đăng 1 chạm; sau khi duyệt Audit sẽ tự đăng công khai hoàn toàn.',
    tipEn:
      'HTTPS and Domain Verification are required. Before TikTok App Audit approval, posts are sent to your TikTok app Inbox/Drafts for 1-tap publish; once audited, direct public posting is automatic.',
  },
];

interface Props {
  apiBaseUrl: string;
  postizDashboardUrl?: string;
  connectedPlatforms: string[];
}

export default function PostizPlatformSetupGuide({ apiBaseUrl, postizDashboardUrl, connectedPlatforms }: Props) {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [selected, setSelected] = useState<PlatformKey>('facebook');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const resolvedDashboardUrl = (
    postizDashboardUrl ||
    POSTIZ_PUBLIC_URL ||
    apiBaseUrl
      .replace(/\/api\/public\/v1\/?$/i, '')
      .replace(/^http:\/\/127\.0\.0\.1(?=[:/]|$)/i, 'http://localhost')
  )
    .trim()
    .replace(/\/+$/, '');

  const normalizedOrigin = resolvedDashboardUrl || 'https://postiz.yourdomain.com';

  const active = PLATFORM_GUIDES.find((g) => g.key === selected) || PLATFORM_GUIDES[0];
  const fullRedirectUri = `${normalizedOrigin}${active.redirectPath}`;

  const isPlatformConnected = (key: PlatformKey) =>
    connectedPlatforms.some((p) => p.toLowerCase().includes(key));

  function handleCopy(key: string, text: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  }

  const steps = isVi ? active.stepsVi : active.stepsEn;
  const tip = isVi ? active.tipVi : active.tipEn;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <BookOpen size={18} />
          </div>
          <div>
            <div className="text-sm font-black text-slate-900">
              {isVi
                ? 'Hướng dẫn kết nối Postiz với 4 Mạng Xã Hội (Facebook, Instagram, Threads, TikTok)'
                : 'Postiz Social Connection Guide (Facebook, Instagram, Threads, TikTok)'}
            </div>
            <div className="text-[11px] text-slate-500">
              {isVi
                ? 'Chọn từng nền tảng bên dưới để xem đúng Redirect URI, biến .env và các bước thao tác chi tiết.'
                : 'Select a platform below for its exact Redirect URI, Postiz .env keys, and step-by-step setup.'}
            </div>
          </div>
        </div>
        {resolvedDashboardUrl && (
          <a
            href={resolvedDashboardUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-primary text-white text-xs font-bold hover:opacity-90"
          >
            <ExternalLink size={13} />
            {isVi ? 'Mở Postiz Dashboard' : 'Open Postiz Dashboard'}
          </a>
        )}
      </div>

      {/* 4 Platform Selector Pills */}
      <div className="px-5 pt-4 flex flex-wrap gap-2">
        {PLATFORM_GUIDES.map((g) => {
          const connected = isPlatformConnected(g.key);
          const isActive = selected === g.key;
          return (
            <button
              key={g.key}
              type="button"
              onClick={() => setSelected(g.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                isActive
                  ? g.activeTabClass
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>{g.label}</span>
              {connected && (
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  <CheckCircle2 size={11} />
                  {isVi ? 'Đã nối' : 'Synced'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Platform Detail Body */}
      <div className="p-5 space-y-4">
        {/* Top Action Row: Portal Link + HTTPS badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${active.badgeClass}`}>
              {active.label}
            </span>
            {active.httpsRequired ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <AlertCircle size={12} />
                {isVi ? 'Bắt buộc HTTPS (VPS SSL / ngrok)' : 'HTTPS Required (SSL / ngrok)'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck size={12} />
                {isVi ? 'Chạy được cả Localhost & VPS' : 'Works on Localhost & VPS'}
              </span>
            )}
          </div>
          <a
            href={active.portalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 text-xs font-bold"
          >
            <ExternalLink size={13} />
            {active.portalName}
          </a>
        </div>

        {/* Copyable Redirect URI + .env Variables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-slate-500">
                <Link2 size={12} />
                {isVi ? 'Redirect URI (Dán vào Developer Portal)' : 'OAuth Redirect URI'}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(`uri-${active.key}`, fullRedirectUri)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {copiedKey === `uri-${active.key}` ? (
                  <>
                    <Check size={11} className="text-emerald-600" />
                    {isVi ? 'Đã chép' : 'Copied'}
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    {isVi ? 'Chép URI' : 'Copy URI'}
                  </>
                )}
              </button>
            </div>
            <div className="font-mono text-xs font-bold text-indigo-700 break-all bg-white border border-slate-200 rounded-lg px-2.5 py-2">
              {fullRedirectUri}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-slate-500">
                <KeyRound size={12} />
                {isVi ? 'Biến môi trường (.env.postiz)' : 'Postiz Server Env Vars'}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(`env-${active.key}`, active.envSnippet)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {copiedKey === `env-${active.key}` ? (
                  <>
                    <Check size={11} className="text-emerald-600" />
                    {isVi ? 'Đã chép' : 'Copied'}
                  </>
                ) : (
                  <>
                    <Copy size={11} />
                    {isVi ? 'Chép .env' : 'Copy .env'}
                  </>
                )}
              </button>
            </div>
            <pre className="font-mono text-[11px] font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-2 overflow-x-auto whitespace-pre-wrap">
              {active.envSnippet}
            </pre>
          </div>
        </div>

        {/* Step-by-step Instructions */}
        <div className="space-y-2">
          <div className="text-xs font-black text-slate-700 uppercase tracking-wider">
            {isVi ? `Các bước cài đặt ${active.label}` : `Step-by-step ${active.label} Setup`}
          </div>
          <ol className="space-y-2">
            {steps.map((step, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/70 border border-slate-100 text-xs text-slate-700 leading-relaxed"
              >
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Pro-Tip Note */}
        <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-xs text-indigo-950 flex items-start gap-2 leading-relaxed">
          <AlertCircle size={15} className="text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <strong>{isVi ? 'Lưu ý quan trọng: ' : 'Important Note: '}</strong>
            {tip}
          </div>
        </div>
      </div>
    </div>
  );
}
