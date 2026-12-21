'use client';

import { BookOpen, CheckCircle2, Copy, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';

export type SocialPlatformKey =
  | 'facebook'
  | 'instagram-standalone'
  | 'threads'
  | 'tiktok'
  | 'x'
  | 'pinterest';

interface PlatformGuideDef {
  titleVi: string;
  titleEn: string;
  badgesVi: string[];
  badgesEn: string[];
  capabilitiesVi: { media: string; comment: string; insights: string };
  capabilitiesEn: { media: string; comment: string; insights: string };
  stepsVi: string[];
  stepsEn: string[];
  warnVi: string;
  warnEn: string;
  portalUrl: string;
  portalLabelVi: string;
  portalLabelEn: string;
  extraUrl?: string;
  extraLabelVi?: string;
  extraLabelEn?: string;
  requiresHttps?: boolean;
}

const GUIDES: Record<SocialPlatformKey, PlatformGuideDef> = {
  facebook: {
    titleVi: 'Hướng dẫn Facebook Fanpage',
    titleEn: 'Facebook Page Setup Guide',
    badgesVi: ['0% BM', 'Page Token vĩnh viễn'],
    badgesEn: ['0% BM', 'Permanent Page Token'],
    capabilitiesVi: {
      media: 'Đăng 1 & nhiều ảnh',
      comment: 'Đọc + AI Auto-Reply',
      insights: 'Đủ cảm xúc (Reactions)',
    },
    capabilitiesEn: {
      media: 'Single & Multi-photo',
      comment: 'Inbox + AI Auto-Reply',
      insights: 'Full Reactions & Shares',
    },
    stepsVi: [
      'Mở Meta Developers → Tạo ứng dụng → lọc Quản lý nội dung → chọn "Quản lý mọi thứ trên Trang" → bước Doanh nghiệp chọn "Chưa kết nối doanh nghiệp" (0% BM).',
      'Vào Trường hợp sử dụng → Tùy chỉnh → bấm "+ Thêm" 4 quyền: pages_manage_posts, pages_read_engagement, pages_manage_engagement, pages_read_user_content.',
      'Menu trái → Đăng nhập bằng Facebook cho doanh nghiệp → Cài đặt → dán Redirect URI vào "URI chuyển hướng OAuth hợp lệ" → Lưu.',
      'Vào Cài đặt ứng dụng → Cơ bản → copy App ID & App Secret dán sang bên trái → bấm "Lưu & Kết nối ngay".',
    ],
    stepsEn: [
      'Meta Developers → Create App → "Manage everything on your Page" → Business: "No business portfolio" (0% BM).',
      'Use Cases → Customize → Add 4 permissions: pages_manage_posts, pages_read_engagement, pages_manage_engagement, pages_read_user_content.',
      'Facebook Login for Business → Settings → paste Redirect URI into Valid OAuth Redirect URIs → Save.',
      'App Settings → Basic → copy App ID & App Secret into the form on the left → click "Save & Connect Now".',
    ],
    warnVi: 'Nếu báo "Invalid Scopes: pages_read_user_content" → kiểm tra Bước 2 đã bấm + Thêm đủ 4 quyền.',
    warnEn: 'If you see "Invalid Scopes", verify all 4 permissions in Step 2 are added.',
    portalUrl: 'https://developers.facebook.com/apps',
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
  },
  'instagram-standalone': {
    titleVi: 'Hướng dẫn Instagram (Không BM cho nick IG)',
    titleEn: 'Standalone Instagram Guide (No BM Lock)',
    badgesVi: ['Nick IG 0% BM', 'Token SUAT vĩnh viễn'],
    badgesEn: ['IG Account 0% BM', 'Permanent SUAT Token'],
    capabilitiesVi: {
      media: '1 ảnh & Carousel (10 ảnh)',
      comment: 'Đọc + AI Auto-Reply',
      insights: 'Likes & Comments',
    },
    capabilitiesEn: {
      media: 'Photo & Carousel (10)',
      comment: 'Inbox + AI Auto-Reply',
      insights: 'Likes & Comments',
    },
    stepsVi: [
      'Chuyển nick IG sang Tài khoản chuyên nghiệp — Business (App IG → Cài đặt → Loại tài khoản → Business). Nên dùng Chrome/Safari (nếu dùng Brave nhớ tắt khiên màu cam).',
      'Tạo 1 App Meta riêng → chọn "Quản lý hoạt động nhắn tin và nội dung trên Instagram" → bước Doanh nghiệp chọn 1 BM sạch cho vỏ App (để Meta mở Mục 2 — nick IG không bị đưa vào BM).',
      'Menu trái góc dưới → Vai trò trong ứng dụng → Vai trò → + Thêm người → "Người dùng thử Instagram" → nhập username IG → mở nút "Chấp nhận Tester IG" bên dưới bấm Chấp nhận.',
      'Vào API Instagram → API setup with Unified login: Mục 1 bấm "Tạo cấu hình mới → Tạo từ mẫu". Sau đó bấm mở "2. Tạo mã truy cập" → bấm chữ xanh "Tạo mã" cạnh nick IG → chọn "Tiếp tục bằng Instagram" → Continue → quay lại tab Meta tích "Tôi hiểu" → bấm Sao chép mã (EAA...) và copy dòng số ID màu xanh (1784...) ngay dưới tên nick dán sang 2 ô bên trái!',
    ],
    stepsEn: [
      'Switch IG to a Business account. Use Chrome or Safari (if using Brave, turn off Brave Shields).',
      'Create a dedicated Meta App with Instagram API use case and select a clean BM for the App shell (your IG stays outside BM).',
      'App Roles → Roles → Add Instagram Tester → accept via the "Accept IG Tester" button below.',
      'Instagram API → Unified login: Step 1 "Create from template" → expand "2. Generate access tokens" → click "Generate token" → "Continue with Instagram" → Continue → tick "I understand" → copy the Token (EAA...) and the blue 1784... ID right below your username into the 2 fields on the left!',
    ],
    warnVi: 'Mẹo: Nếu bấm "Tạo mã" xong mà chưa thấy hộp mã, hãy bấm mở dòng "2. Tạo mã truy cập" bị thu gọn và tắt khiên Brave (nếu có). Nick IG độc lập 100%, không cần liên kết Fanpage.',
    warnEn: 'Tip: Expand "2. Generate access tokens" if collapsed and disable Brave Shields if the token modal does not appear.',
    portalUrl: 'https://developers.facebook.com/apps',
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
    extraUrl: 'https://www.instagram.com/accounts/manage_access/',
    extraLabelVi: 'Chấp nhận Tester IG',
    extraLabelEn: 'Accept IG Tester',
  },
  threads: {
    titleVi: 'Hướng dẫn Threads (Không BM)',
    titleEn: 'Threads Setup Guide (0% BM)',
    badgesVi: ['0% BM', 'Auto-refresh 60d', '🔒 Cần HTTPS'],
    badgesEn: ['0% BM', '60d Auto-refresh', '🔒 HTTPS Required'],
    capabilitiesVi: {
      media: 'Text, Ảnh & Carousel',
      comment: 'Đọc Replies + Auto-Reply',
      insights: 'Views, Likes, Replies, Reposts',
    },
    capabilitiesEn: {
      media: 'Text, Photo & Carousel',
      comment: 'Replies + Auto-Reply',
      insights: 'Views, Likes, Replies, Reposts',
    },
    stepsVi: [
      'Tạo App Meta mới → chọn "Truy cập vào API Threads" → bước Doanh nghiệp chọn "Chưa kết nối doanh nghiệp" (0% BM).',
      'Trường hợp sử dụng → Tùy chỉnh (API Threads) → + Thêm 4 quyền: threads_content_publish, threads_manage_replies, threads_read_replies, threads_manage_insights.',
      'Vào mục "Cài đặt" của API Threads → dán Redirect URI (bắt buộc https://) → Lưu → copy đúng "ID ứng dụng Threads" & "Khóa bí mật Threads" tại đây.',
      'Vai trò → + Thêm "Người dùng thử Threads" → mở link Chấp nhận Threads bên dưới → dán Threads ID/Secret bên trái và bấm "Lưu & Kết nối ngay".',
    ],
    stepsEn: [
      'Meta Developers → Create App → "Access the Threads API" → Business: No business portfolio.',
      'Use Cases → Customize → Add: threads_content_publish, threads_manage_replies, threads_read_replies.',
      'Threads API → Settings → paste HTTPS Redirect URI → Save → copy Threads App ID & Threads App Secret right there.',
      'Roles → Add Threads Tester → accept in Threads Settings → Website permissions → paste keys on the left & connect.',
    ],
    warnVi: 'KHÔNG dùng App ID chính ở mục Cơ bản (sẽ lỗi 4476002). Phải dùng domain https:// thật, không chạy http://localhost.',
    warnEn: 'Use Threads App ID/Secret from Threads Settings (NOT main Meta App ID). HTTPS domain required.',
    portalUrl: 'https://developers.facebook.com/apps',
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
    extraUrl: 'https://www.threads.net/settings/account',
    extraLabelVi: 'Chấp nhận Tester Threads',
    extraLabelEn: 'Accept Threads Tester',
    requiresHttps: true,
  },
  tiktok: {
    titleVi: 'Hướng dẫn TikTok (Không có BM)',
    titleEn: 'TikTok Setup Guide (No BM)',
    badgesVi: ['Không BM', 'Auto-refresh Token', '🔒 Cần HTTPS'],
    badgesEn: ['No BM', 'Auto-refresh Token', '🔒 HTTPS Required'],
    capabilitiesVi: {
      media: 'Photo Carousel & Video',
      comment: 'API hãng chưa mở',
      insights: 'Views, Likes, Comments, Shares',
    },
    capabilitiesEn: {
      media: 'Photo Carousel & Video',
      comment: 'Not exposed by TikTok',
      insights: 'Views, Likes, Comments, Shares',
    },
    stepsVi: [
      'Mở TikTok for Developers (đăng nhập nick TikTok thường) → Manage Apps → Create an App.',
      'Thêm 2 sản phẩm: "Login Kit" và "Content Posting API" → bật scopes: user.info.basic, video.list, video.publish, video.upload.',
      'Trong Login Kit → dán Redirect URI (bắt buộc https://) → bấm Save.',
      'Copy "Client Key" và "Client Secret" dán sang bên trái → bấm "Lưu & Kết nối ngay".',
    ],
    stepsEn: [
      'Open TikTok for Developers → Manage Apps → Create an App.',
      'Add Products: Login Kit + Content Posting API (scopes: user.info.basic, video.list, video.publish, video.upload).',
      'Paste HTTPS Redirect URI into Login Kit → Save.',
      'Copy Client Key & Client Secret into the form on the left → click "Save & Connect Now".',
    ],
    warnVi: 'App mới chưa Audit sẽ đăng vào Private/Nháp; gửi Audit ngắn trên TikTok Developers để mở đăng Public. Bắt buộc https://.',
    warnEn: 'Unaudited apps post as Private/Inbox until TikTok Audit is approved. HTTPS domain required.',
    portalUrl: 'https://developers.tiktok.com/apps',
    portalLabelVi: 'Mở TikTok Developers',
    portalLabelEn: 'Open TikTok Developers',
    requiresHttps: true,
  },
  x: {
    titleVi: 'Hướng dẫn X / Twitter (Gói Free OK)',
    titleEn: 'X (Twitter) Setup Guide (Free Tier OK)',
    badgesVi: ['Không BM', 'OAuth 2.0 PKCE', 'Auto-refresh 2h'],
    badgesEn: ['No BM', 'OAuth 2.0 PKCE', '2h Auto-refresh'],
    capabilitiesVi: {
      media: 'Tweet kèm tối đa 4 ảnh',
      comment: 'First Reply /r/ (Đọc: Basic)',
      insights: 'Likes, Replies, Reposts, Views',
    },
    capabilitiesEn: {
      media: 'Tweet + up to 4 images',
      comment: 'First Reply /r/ (Read: Basic)',
      insights: 'Likes, Replies, Reposts, Views',
    },
    stepsVi: [
      'Mở X Developer Portal (dùng nick X thường, gói Free đăng được ~500 bài/tháng) → tạo Project & App.',
      'Vào User authentication settings → bấm Set up → chọn App permissions: "Read and write", Type of App: "Web App, Automated App or Bot".',
      'Dán Redirect URI vào "Callback URI / Redirect URL" và dán trang chủ web vào Website URL → bấm Save.',
      'Copy "OAuth 2.0 Client ID" và "Client Secret" (lưu ngay vì chỉ hiện 1 lần) dán sang bên trái → bấm "Lưu & Kết nối ngay".',
    ],
    stepsEn: [
      'Open X Developer Portal (Free tier supports ~500 posts/month) → create Project & App.',
      'User authentication settings → Set up → Permissions: "Read and write", Type: "Web App, Automated App or Bot".',
      'Paste Redirect URI into Callback URI and your site URL into Website URL → Save.',
      'Copy OAuth 2.0 Client ID & Client Secret into the form on the left → click "Save & Connect Now".',
    ],
    warnVi: 'Hệ thống tự upload ảnh (media.write) và tự thả link /r/ ở Reply đầu tiên. Chạy được cả localhost lẫn https://.',
    warnEn: 'Supports image upload (media.write) and auto First Reply with /r/ link on X Free Tier.',
    portalUrl: 'https://developer.x.com/en/portal/dashboard',
    portalLabelVi: 'Mở X Developer Portal',
    portalLabelEn: 'Open X Developer Portal',
  },
  pinterest: {
    titleVi: 'Hướng dẫn Pinterest (Chọn Board · Link /r/)',
    titleEn: 'Pinterest Setup Guide (Boards + /r/ Link)',
    badgesVi: ['Không BM', 'Tự lấy Boards', 'Auto-refresh'],
    badgesEn: ['No BM', 'Auto Board Picker', 'Auto-refresh'],
    capabilitiesVi: {
      media: 'Pin ảnh + Link /r/ trực tiếp',
      comment: 'API hãng không có',
      insights: 'Impressions, Saves, Outbound Clicks',
    },
    capabilitiesEn: {
      media: 'Image Pin + Direct /r/ Link',
      comment: 'Not exposed by Pinterest',
      insights: 'Impressions, Saves, Outbound Clicks',
    },
    stepsVi: [
      'Chuyển nick Pinterest sang Business (miễn phí) và tạo sẵn ít nhất 1 Board trên Pinterest.',
      'Mở Pinterest Developers → My Apps → Connect App → đặt tên và tạo App.',
      'Trong trang App → mục Redirect URIs dán Redirect URI từ bên trái vào → bấm Save.',
      'Copy "App ID" và "App secret key" dán sang bên trái → bấm "Lưu & Kết nối ngay" → tích chọn các Board muốn đăng Pin!',
    ],
    stepsEn: [
      'Use a free Pinterest Business account and create at least 1 Board.',
      'Open Pinterest Developers → My Apps → Connect App.',
      'Add your Redirect URI under Redirect URIs → Save.',
      'Copy App ID & App secret key into the form on the left → Save & Connect → pick your Board(s)!',
    ],
    warnVi: 'App mới ở chế độ Trial chạy Sandbox (đổi SOCIAL_PINTEREST_API_URL trong .env); xin Standard Access để đăng Pin Public thật.',
    warnEn: 'Trial apps use Sandbox; request Standard Access on Pinterest Developers for Public Pins.',
    portalUrl: 'https://developers.pinterest.com/apps/',
    portalLabelVi: 'Mở Pinterest Developers',
    portalLabelEn: 'Open Pinterest Developers',
  },
};

interface Props {
  platform: SocialPlatformKey;
  origin: string;
  isVi: boolean;
  onCopyRedirectUri: (platform: string) => void;
}

export default function SocialPlatformGuidePanel({
  platform,
  origin,
  isVi,
  onCopyRedirectUri,
}: Props) {
  const g = GUIDES[platform] || GUIDES.facebook;
  const steps = isVi ? g.stepsVi : g.stepsEn;
  const badges = isVi ? g.badgesVi : g.badgesEn;
  const caps = isVi ? g.capabilitiesVi : g.capabilitiesEn;
  const isLocalHttp = origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1');

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 h-full flex flex-col justify-between">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="space-y-1">
            <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
              <BookOpen size={14} className="text-emerald-600 shrink-0" />
              {isVi ? g.titleVi : g.titleEn}
            </div>
            <div className="flex flex-wrap gap-1">
              {badges.map((b) => (
                <span
                  key={b}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold"
                >
                  <ShieldCheck size={10} /> {b}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="font-bold text-slate-500">{isVi ? '🖼️ Ảnh' : '🖼️ Media'}</div>
            <div className="font-extrabold text-slate-800 mt-0.5 leading-tight">{caps.media}</div>
          </div>
          <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="font-bold text-slate-500">{isVi ? '💬 Comment' : '💬 Comments'}</div>
            <div className="font-extrabold text-slate-800 mt-0.5 leading-tight">{caps.comment}</div>
          </div>
          <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="font-bold text-slate-500">{isVi ? '📊 Tương tác' : '📊 Insights'}</div>
            <div className="font-extrabold text-slate-800 mt-0.5 leading-tight">{caps.insights}</div>
          </div>
        </div>

        <ol className="space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
          {steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        {g.requiresHttps && isLocalHttp && (
          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10.5px] text-amber-800 font-semibold flex items-start gap-1.5">
            <AlertTriangle size={13} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              {isVi
                ? 'Bạn đang ở localhost (HTTP). Nền tảng này bắt buộc domain HTTPS thật khi kết nối OAuth.'
                : 'You are on HTTP localhost. This platform requires a live HTTPS domain for OAuth.'}
            </span>
          </div>
        )}

        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-[10.5px] text-slate-600 flex items-start gap-1.5">
          <CheckCircle2 size={13} className="shrink-0 mt-0.5 text-emerald-600" />
          <span>{isVi ? g.warnVi : g.warnEn}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
        <a
          href={g.portalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold"
        >
          <ExternalLink size={11} /> {isVi ? g.portalLabelVi : g.portalLabelEn}
        </a>
        {g.extraUrl && (
          <a
            href={g.extraUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold"
          >
            <ExternalLink size={11} /> {isVi ? g.extraLabelVi : g.extraLabelEn}
          </a>
        )}
        {platform !== 'instagram-standalone' && (
          <button
            type="button"
            onClick={() => onCopyRedirectUri(platform)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
          >
            <Copy size={11} /> {isVi ? 'Copy URI' : 'Copy URI'}
          </button>
        )}
      </div>
    </div>
  );
}
