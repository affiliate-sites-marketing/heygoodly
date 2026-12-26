'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  HelpCircle,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import SocialBrandLogo from '@/components/admin/SocialBrandLogo';
import { SOCIAL_PORTAL_URLS } from '@/constants/social';

export type SocialPlatformKey =
  | 'facebook'
  | 'instagram-standalone'
  | 'threads'
  | 'tiktok'
  | 'x'
  | 'pinterest';

export type SocialConnectionMode = 'NO_BM' | 'WITH_BM';

interface StepItem {
  titleVi: string;
  titleEn: string;
  detailVi: string;
  detailEn: string;
}

interface FaqItem {
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
}

interface PlatformGuideDef {
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  badgesVi: string[];
  badgesEn: string[];
  capabilitiesVi: { media: string; comment: string; insights: string };
  capabilitiesEn: { media: string; comment: string; insights: string };
  requiredScopes: string[];
  steps: StepItem[];
  faqs: FaqItem[];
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
    titleVi: 'Hướng dẫn Facebook Fanpage (Không BM)',
    titleEn: 'Facebook Page Setup Guide (No BM)',
    summaryVi: 'Dùng App Meta cá nhân (0% BM), tự động đổi sang Page Access Token vĩnh viễn.',
    summaryEn: 'Uses a personal Meta App (0% BM) and exchanges for a never-expiring Page Access Token.',
    badgesVi: ['0% BM', 'Page Token vĩnh viễn', 'Hỗ trợ tới 500 Page'],
    badgesEn: ['0% BM', 'Permanent Page Token', 'Up to 500 Pages'],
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
    requiredScopes: [
      'pages_show_list',
      'pages_manage_posts',
      'pages_read_engagement',
      'pages_manage_engagement',
    ],
    steps: [
      {
        titleVi: 'Tạo App Meta sạch (0% BM)',
        titleEn: 'Create a clean Meta App (0% BM)',
        detailVi:
          'Mở Meta Developers → Tạo ứng dụng → lọc "Quản lý nội dung" → chọn "Quản lý mọi thứ trên Trang" → ở bước Danh mục doanh nghiệp chọn "Chưa kết nối doanh nghiệp" (0% BM).',
        detailEn:
          'Open Meta Developers → Create App → select "Manage everything on your Page" → under Business Portfolio select "No business portfolio" (0% BM).',
      },
      {
        titleVi: 'Bật đủ 4 quyền (Permissions)',
        titleEn: 'Add all 4 required permissions',
        detailVi:
          'Menu trái → Trường hợp sử dụng (Use Cases) → Tùy chỉnh → bấm "+ Thêm" đủ 4 quyền ở khung bên dưới (pages_show_list, pages_manage_posts, pages_read_engagement, pages_manage_engagement).',
        detailEn:
          'Left menu → Use Cases → Customize → click "+ Add" for all 4 permissions listed below.',
      },
      {
        titleVi: 'Dán Redirect URI vào Facebook Login',
        titleEn: 'Paste Redirect URI in Facebook Login',
        detailVi:
          'Menu trái → Đăng nhập bằng Facebook cho doanh nghiệp → Cài đặt → bấm "Copy URI" ở bên trái rồi dán vào ô "URI chuyển hướng OAuth hợp lệ" → bấm Lưu thay đổi.',
        detailEn:
          'Facebook Login for Business → Settings → paste the Redirect URI from the left into "Valid OAuth Redirect URIs" → Save.',
      },
      {
        titleVi: 'Lấy App ID & App Secret',
        titleEn: 'Copy App ID & App Secret',
        detailVi:
          'Menu trái → Cài đặt ứng dụng → Cơ bản → bấm "Hiện" ở mục Khóa bí mật của ứng dụng → copy chính xác ID ứng dụng & Khóa bí mật dán sang 2 ô bên trái.',
        detailEn:
          'App Settings → Basic → click Show on App Secret → copy App ID & App Secret into the left form.',
      },
      {
        titleVi: 'Kết nối & chọn Fanpage',
        titleEn: 'Connect & select your Pages',
        detailVi:
          'Nếu dùng trình duyệt Brave, tắt Brave Shields (biểu tượng sư tử cam). Bấm "Lưu & Kết nối ngay" → ở hộp thoại Meta tích chọn TẤT CẢ Fanpage muốn đăng → Tiếp tục → Lưu.',
        detailEn:
          'Disable Brave Shields if using Brave. Click "Save & Connect Now" → select all target Pages in Meta OAuth dialog → Continue → Save.',
      },
    ],
    faqs: [
      {
        qVi: 'Báo lỗi "Invalid Scopes" hoặc "Feature Unavailable"?',
        qEn: 'Seeing "Invalid Scopes" or "Feature Unavailable"?',
        aVi: 'Quay lại Bước 2 kiểm tra đã bấm "+ Thêm" đủ 4 quyền chưa, và đảm bảo nick Facebook đang đăng nhập là Quản trị viên (Admin) hoặc Tester của App.',
        aEn: 'Re-check Step 2 to ensure all 4 permissions are added and your FB account is Admin/Tester of the App.',
      },
      {
        qVi: 'Đăng nhập xong báo "Không tìm thấy Fanpage nào"?',
        qEn: 'Connected but "No Pages found"?',
        aVi: 'Nick Facebook phải có "Toàn quyền kiểm soát" Fanpage và ở cửa sổ cấp quyền Meta bạn phải tích chọn đúng Fanpage đó (không bỏ trống).',
        aEn: 'Your FB account must have Full Control of the Page and explicitly tick the Page in the Meta consent popup.',
      },
      {
        qVi: 'Dùng trình duyệt Brave bị trắng popup / không trả về web?',
        qEn: 'Popup blank or blocked on Brave?',
        aVi: 'Bấm biểu tượng sư tử màu cam trên thanh địa chỉ, tắt Brave Shields cho trang web này và facebook.com rồi bấm Kết nối lại.',
        aEn: 'Disable Brave Shields for this site and facebook.com, then click Connect again.',
      },
    ],
    warnVi: 'Page Token lấy qua luồng này là vĩnh viễn — chỉ cần kết nối 1 lần duy nhất cho tối đa 500 Fanpage.',
    warnEn: 'Page Tokens obtained via this flow are permanent — connect once for up to 500 Fanpages.',
    portalUrl: SOCIAL_PORTAL_URLS.META_DEVELOPERS_APPS,
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
  },
  'instagram-standalone': {
    titleVi: 'Hướng dẫn Instagram Độc lập (Không BM cho nick IG)',
    titleEn: 'Standalone Instagram Guide (No BM Lock)',
    summaryVi: 'Dán trực tiếp Access Token (IGAA... hoặc EAA...) từ Meta Developers — nick IG không cần gắn Fanpage hay đưa vào BM.',
    summaryEn: 'Paste your IG Access Token (IGAA... or EAA...) directly — keeps your IG account outside BM.',
    badgesVi: ['Nick IG 0% BM', 'Không cần Fanpage', 'Tự gia hạn Token'],
    badgesEn: ['IG Account 0% BM', 'No FB Page Needed', 'Auto Token Refresh'],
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
    requiredScopes: [
      'instagram_business_basic',
      'instagram_business_content_publish',
      'instagram_business_manage_comments',
    ],
    steps: [
      {
        titleVi: 'Chuyển nick IG sang Tài khoản Chuyên nghiệp (Business)',
        titleEn: 'Switch IG to a Business account',
        detailVi:
          'Mở app Instagram trên điện thoại → Cài đặt → Loại tài khoản và công cụ → Chuyển sang Tài khoản chuyên nghiệp → chọn Doanh nghiệp (Business).',
        detailEn:
          'Instagram app → Settings → Account type and tools → Switch to Professional Account → Business.',
      },
      {
        titleVi: 'Tạo App Meta cho Instagram API',
        titleEn: 'Create a Meta App for Instagram API',
        detailVi:
          'Mở Meta Developers → Tạo ứng dụng → chọn "Quản lý hoạt động nhắn tin và nội dung trên Instagram". (Nếu dùng Brave, tắt khiên màu cam để giao diện Meta không bị ẩn nút).',
        detailEn:
          'Open Meta Developers → Create App → select Instagram API use case. Disable Brave Shields if using Brave.',
      },
      {
        titleVi: 'Thêm & Chấp nhận Người dùng thử (Instagram Tester)',
        titleEn: 'Add & Accept Instagram Tester',
        detailVi:
          'Menu trái góc dưới → Vai trò trong ứng dụng → Vai trò → + Thêm người → chọn "Người dùng thử Instagram" → nhập username IG. Sau đó bấm nút hồng "Chấp nhận Tester IG" bên dưới để bấm Chấp nhận.',
        detailEn:
          'App Roles → Roles → Add People → Instagram Tester → enter IG username → click "Accept IG Tester" below to accept.',
      },
      {
        titleVi: 'Tạo Mã truy cập (Access Token)',
        titleEn: 'Generate Access Token',
        detailVi:
          'Vào API Instagram → Thiết lập API với đăng nhập Instagram → mở "2. Tạo mã truy cập" → bấm chữ xanh "Tạo mã" cạnh nick IG → đăng nhập IG → tích "Tôi hiểu" → bấm Sao chép mã (IGAA... hoặc EAA...).',
        detailEn:
          'Instagram API → API setup → expand "2. Generate access tokens" → click "Generate token" → login IG → tick "I understand" → Copy token.',
      },
      {
        titleVi: 'Dán Token sang bên trái & Kết nối',
        titleEn: 'Paste Token & Connect',
        detailVi:
          'Dán Token vào ô bên trái. Nếu là Token IGAA..., hệ thống tự nhận ID qua graph.instagram.com (có thể để trống ô ID). Nếu là Token EAA..., copy thêm dãy số ID màu xanh (1784...) ngay dưới tên nick dán vào ô ID.',
        detailEn:
          'Paste the token on the left. IGAA tokens auto-resolve via graph.instagram.com; for EAA tokens, also paste the blue 1784... ID.',
      },
    ],
    faqs: [
      {
        qVi: 'Bấm "Tạo mã" xong nhưng không thấy hộp hiện Token?',
        qEn: 'Clicked "Generate token" but no modal appeared?',
        aVi: 'Hãy bấm mở rộng dòng "2. Tạo mã truy cập" nếu đang bị thu gọn, tắt Brave Shields / trình chặn quảng cáo và thử lại bằng Chrome hoặc Safari.',
        aEn: 'Expand "2. Generate access tokens", disable Brave Shields / ad-blockers, or try in Chrome/Safari.',
      },
      {
        qVi: 'Dán Token bị báo lỗi #190 hoặc Không tìm thấy tài khoản?',
        qEn: 'Getting error #190 or No IG account found?',
        aVi: 'Kiểm tra Token không bị dư khoảng trắng đầu/cuối, nick IG đã chuyển sang Business và đã bấm Chấp nhận lời mời Tester IG tại instagram.com/accounts/manage_access.',
        aEn: 'Ensure no extra spaces, IG is Business, and Tester invite is accepted at instagram.com/accounts/manage_access.',
      },
      {
        qVi: 'Token IG có bị hết hạn sau 60 ngày không?',
        qEn: 'Will the IG token expire after 60 days?',
        aVi: 'Không lo — hệ thống có tác vụ chạy ngầm mỗi 12 giờ tự động gia hạn lại Token IGAA trước khi hết hạn (sau ngày thứ 40).',
        aEn: 'No worries — the backend scheduler automatically refreshes IGAA tokens every 40 days before expiration.',
      },
    ],
    warnVi: 'Lưu ý khi đăng bài: Instagram API yêu cầu link ảnh là HTTPS công khai (tỷ lệ 1:1 hoặc 4:5 — hệ thống tự chuẩn hóa ảnh vuông JPEG trước khi gửi).',
    warnEn: 'Note: Instagram Graph API requires public HTTPS image URLs (auto-normalized to 1080x1080 JPEG by the backend).',
    portalUrl: SOCIAL_PORTAL_URLS.META_DEVELOPERS_APPS,
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
    extraUrl: SOCIAL_PORTAL_URLS.INSTAGRAM_MANAGE_ACCESS,
    extraLabelVi: 'Chấp nhận Tester IG',
    extraLabelEn: 'Accept IG Tester',
  },
  threads: {
    titleVi: 'Hướng dẫn Threads — OAuth (Không BM)',
    titleEn: 'Threads Setup Guide — OAuth (0% BM)',
    summaryVi: 'Kết nối trực tiếp qua OAuth Threads (tự gia hạn 60 ngày). Yêu cầu tên miền HTTPS thật.',
    summaryEn: 'Direct Threads OAuth with 60-day auto-refresh. Requires a live HTTPS domain.',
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
    requiredScopes: [
      'threads_basic',
      'threads_content_publish',
      'threads_manage_replies',
      'threads_read_replies',
      'threads_manage_insights',
    ],
    steps: [
      {
        titleVi: 'Tạo App Meta cho API Threads',
        titleEn: 'Create a Meta App for Threads API',
        detailVi:
          'Mở Meta Developers → Tạo ứng dụng → chọn "Truy cập vào API Threads" → bước Doanh nghiệp chọn "Chưa kết nối doanh nghiệp" (0% BM).',
        detailEn:
          'Meta Developers → Create App → "Access the Threads API" → Business: No business portfolio.',
      },
      {
        titleVi: 'Thêm đủ 5 quyền Threads',
        titleEn: 'Add all 5 Threads permissions',
        detailVi:
          'Menu trái → Trường hợp sử dụng → Tùy chỉnh (API Threads) → bấm "+ Thêm" các quyền: threads_basic, threads_content_publish, threads_manage_replies, threads_read_replies, threads_manage_insights.',
        detailEn:
          'Use Cases → Customize (Threads API) → Add all 5 permissions listed below.',
      },
      {
        titleVi: 'Dán HTTPS Redirect URI & copy ĐÚNG Threads App ID/Secret',
        titleEn: 'Paste HTTPS Redirect URI & copy Threads App ID/Secret',
        detailVi:
          'Vào mục "Cài đặt" ngay trong API Threads → dán Redirect URI (bắt buộc https://) → Lưu → copy đúng "ID ứng dụng Threads" & "Khóa bí mật ứng dụng Threads" tại đây.',
        detailEn:
          'Threads API → Settings → paste HTTPS Redirect URI → Save → copy Threads App ID & Threads App Secret right there.',
      },
      {
        titleVi: 'Thêm & Chấp nhận Threads Tester',
        titleEn: 'Add & Accept Threads Tester',
        detailVi:
          'Menu trái → Vai trò → + Thêm "Người dùng thử Threads" → mở nút "Chấp nhận Tester Threads" bên dưới (Threads Settings → Quyền trang web) để bấm Chấp nhận.',
        detailEn:
          'Roles → Add Threads Tester → open "Accept Threads Tester" below to approve in Threads Website permissions.',
      },
      {
        titleVi: 'Lưu & Kết nối',
        titleEn: 'Save & Connect',
        detailVi:
          'Dán Threads App ID & Threads App Secret sang bên trái → bấm "Lưu & Kết nối ngay". Để nối nick #2/#3, dùng nút "Link Ẩn danh" trên thẻ App.',
        detailEn:
          'Paste Threads App ID & Secret on the left → click "Save & Connect Now". Use "Incognito Link" for additional accounts.',
      },
    ],
    faqs: [
      {
        qVi: 'Báo lỗi mã 4476002 khi đăng nhập Threads?',
        qEn: 'Getting error 4476002?',
        aVi: 'Bạn đã copy nhầm App ID chính ở mục Cơ bản. Hãy vào Trường hợp sử dụng → API Threads → Cài đặt để copy đúng "ID ứng dụng Threads".',
        aEn: 'You used the main Meta App ID. Copy the dedicated Threads App ID from Use Cases → Threads API → Settings.',
      },
      {
        qVi: 'Đang chạy http://localhost không dán được Redirect URI?',
        qEn: 'Cannot save localhost HTTP Redirect URI?',
        aVi: 'Meta chặn HTTP cho OAuth Threads. Khi chạy local hãy chuyển sang tab "Có BM / Direct Token" bên trái để dán thẳng Threads Token (THAA...).',
        aEn: 'Threads OAuth requires HTTPS. Switch to the "With BM / Direct Token" tab on the left to paste a Threads Token directly.',
      },
    ],
    warnVi: 'KHÔNG dùng App ID chính ở mục Cơ bản (sẽ lỗi 4476002). Bắt buộc copy trong mục Cài đặt của API Threads.',
    warnEn: 'Do NOT use the main Meta App ID (error 4476002). Copy credentials from Threads API → Settings.',
    portalUrl: SOCIAL_PORTAL_URLS.META_DEVELOPERS_APPS,
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
    extraUrl: SOCIAL_PORTAL_URLS.THREADS_ACCOUNT_SETTINGS,
    extraLabelVi: 'Chấp nhận Tester Threads',
    extraLabelEn: 'Accept Threads Tester',
    requiresHttps: true,
  },
  tiktok: {
    titleVi: 'Hướng dẫn TikTok (Không có BM)',
    titleEn: 'TikTok Setup Guide (No BM)',
    summaryVi: 'Đăng Photo Carousel & Video tự động bằng OAuth 2.0 (tự gia hạn refresh_token). Yêu cầu domain HTTPS.',
    summaryEn: 'Auto-post Photo Carousels & Videos via OAuth 2.0 with automatic refresh_token renewal. Requires HTTPS.',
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
    requiredScopes: ['user.info.basic', 'video.list', 'video.publish', 'video.upload'],
    steps: [
      {
        titleVi: 'Tạo App trên TikTok for Developers',
        titleEn: 'Create App on TikTok for Developers',
        detailVi:
          'Mở developers.tiktok.com (đăng nhập bằng nick TikTok thường) → Manage Apps → Connect a new App → điền tên App & mô tả.',
        detailEn:
          'Open developers.tiktok.com → Manage Apps → Create an App.',
      },
      {
        titleVi: 'Thêm 2 sản phẩm & bật đủ 4 Scopes',
        titleEn: 'Add 2 products & enable all 4 scopes',
        detailVi:
          'Bấm "+ Add Products" → chọn "Login Kit" và "Content Posting API". Đảm bảo 4 scopes đã bật: user.info.basic, video.list, video.publish, video.upload.',
        detailEn:
          'Add Login Kit + Content Posting API with scopes: user.info.basic, video.list, video.publish, video.upload.',
      },
      {
        titleVi: 'Dán HTTPS Redirect URI & xác minh domain',
        titleEn: 'Paste HTTPS Redirect URI & verify domain',
        detailVi:
          'Trong Login Kit → dán Redirect URI (bắt buộc https://) → Save. Trong Content Posting API → thêm & xác minh domain HTTPS chứa ảnh/video.',
        detailEn:
          'Paste HTTPS Redirect URI into Login Kit → Save. Verify your media domain under Content Posting API.',
      },
      {
        titleVi: 'Copy Client Key & Client Secret',
        titleEn: 'Copy Client Key & Client Secret',
        detailVi:
          'Copy "Client Key" và "Client Secret" dán sang 2 ô bên trái → bấm "Lưu & Kết nối ngay".',
        detailEn:
          'Copy Client Key & Client Secret into the left form → click "Save & Connect Now".',
      },
    ],
    faqs: [
      {
        qVi: 'Báo lỗi "unaudited_client_can_only_post_to_private_accounts"?',
        qEn: 'Seeing unaudited_client_can_only_post_to_private_accounts?',
        aVi: 'App mới chưa Audit của TikTok chỉ được đăng ở chế độ Chỉ mình tôi (SELF_ONLY) hoặc gửi vào Nháp TikTok. Bấm "Cấu hình" trên thẻ kênh TikTok để chọn chế độ an toàn này, hoặc gửi đơn Audit trên TikTok Developers để đăng Public.',
        aEn: 'Unaudited apps can only post as SELF_ONLY or Draft Inbox. Click Configure on the TikTok card or submit TikTok App Audit for Public posting.',
      },
      {
        qVi: 'Báo lỗi "url_ownership_unverified"?',
        qEn: 'Seeing url_ownership_unverified?',
        aVi: 'Vào TikTok Developers → Content Posting API → URL Properties → thêm domain website HTTPS của bạn và tải file xác minh lên.',
        aEn: 'Verify your website HTTPS domain under Content Posting API → URL Properties.',
      },
    ],
    warnVi: 'App mới chưa Audit sẽ đăng vào Private/Nháp rất an toàn; gửi Audit ngắn trên TikTok Developers để mở đăng Public.',
    warnEn: 'Unaudited apps post as Private/Inbox until TikTok Audit is approved. HTTPS domain required.',
    portalUrl: SOCIAL_PORTAL_URLS.TIKTOK_DEVELOPERS_APPS,
    portalLabelVi: 'Mở TikTok Developers',
    portalLabelEn: 'Open TikTok Developers',
    requiresHttps: true,
  },
  x: {
    titleVi: 'Hướng dẫn X / Twitter',
    titleEn: 'X (Twitter) Setup Guide',
    summaryVi: 'OAuth 2.0 PKCE + Auto-refresh.',
    summaryEn: 'OAuth 2.0 PKCE + Auto-refresh.',
    badgesVi: ['Không BM', 'OAuth 2.0 PKCE'],
    badgesEn: ['No BM', 'OAuth 2.0 PKCE'],
    capabilitiesVi: { media: 'Tweet + 4 ảnh', comment: 'First Reply /r/', insights: 'Basic' },
    capabilitiesEn: { media: 'Tweet + 4 images', comment: 'First Reply /r/', insights: 'Basic' },
    requiredScopes: ['tweet.read', 'tweet.write', 'users.read', 'media.write', 'offline.access'],
    steps: [],
    faqs: [],
    warnVi: 'Dán Client ID & Client Secret từ X Developer Portal.',
    warnEn: 'Paste Client ID & Client Secret from X Developer Portal.',
    portalUrl: SOCIAL_PORTAL_URLS.X_DEVELOPER_PORTAL,
    portalLabelVi: 'Mở X Developer Portal',
    portalLabelEn: 'Open X Developer Portal',
  },
  pinterest: {
    titleVi: 'Hướng dẫn Pinterest',
    titleEn: 'Pinterest Setup Guide',
    summaryVi: 'OAuth 2.0 + Board Picker.',
    summaryEn: 'OAuth 2.0 + Board Picker.',
    badgesVi: ['Không BM', 'Tự lấy Boards'],
    badgesEn: ['No BM', 'Auto Board Picker'],
    capabilitiesVi: { media: 'Pin ảnh + Link /r/', comment: 'Không hỗ trợ', insights: 'Impressions & Saves' },
    capabilitiesEn: { media: 'Image Pin + /r/ Link', comment: 'N/A', insights: 'Impressions & Saves' },
    requiredScopes: ['boards:read', 'boards:write', 'pins:read', 'pins:write'],
    steps: [],
    faqs: [],
    warnVi: 'Dán App ID & App Secret từ Pinterest Developers.',
    warnEn: 'Paste App ID & App Secret from Pinterest Developers.',
    portalUrl: SOCIAL_PORTAL_URLS.PINTEREST_DEVELOPERS_APPS,
    portalLabelVi: 'Mở Pinterest Developers',
    portalLabelEn: 'Open Pinterest Developers',
  },
};

const BM_GUIDES: Partial<Record<SocialPlatformKey, PlatformGuideDef>> = {
  facebook: {
    titleVi: 'Hướng dẫn Facebook — Chế độ Có BM (System User)',
    titleEn: 'Facebook Setup Guide — Business Manager (System User)',
    summaryVi: 'Kết nối 1 phát ăn ngay không cần Popup OAuth, không lo Brave chặn, Token vĩnh viễn không hết hạn.',
    summaryEn: 'Instant token connect with zero OAuth popups and never-expiring System User Token.',
    badgesVi: ['Có BM', 'Token vĩnh viễn', 'Không cần Popup OAuth'],
    badgesEn: ['BM System User', 'Never-Expiring Token', 'No OAuth Popup'],
    capabilitiesVi: {
      media: 'Đăng 1 & nhiều ảnh',
      comment: 'Đọc + AI Auto-Reply',
      insights: 'Đủ cảm xúc & Insights',
    },
    capabilitiesEn: {
      media: 'Single & Multi-photo',
      comment: 'Inbox + AI Auto-Reply',
      insights: 'Full Reactions & Insights',
    },
    requiredScopes: [
      'pages_show_list',
      'pages_manage_posts',
      'pages_read_engagement',
      'pages_manage_engagement',
    ],
    steps: [
      {
        titleVi: 'Mở Business Settings → Người dùng hệ thống',
        titleEn: 'Open Business Settings → System Users',
        detailVi:
          'Bấm nút "Mở BM System Users" bên dưới → chọn đúng BM sạch (khuyên dùng BM riêng chỉ để đăng bài, tách biệt hoàn toàn BM chạy Ads chính).',
        detailEn:
          'Click "Open BM System Users" below → choose a clean dedicated BM (separate from your main Ads BM).',
      },
      {
        titleVi: 'Tạo System User vai trò Quản trị viên (Admin)',
        titleEn: 'Create an Admin System User',
        detailVi:
          'Bấm "+ Thêm" → đặt tên gợi nhớ (VD: HeyGoodly Publisher) → chọn vai trò "Quản trị viên (Admin)" → bấm Tạo người dùng hệ thống.',
        detailEn:
          'Click "+ Add" → enter a name (e.g. HeyGoodly Publisher) → choose Admin role → Create System User.',
      },
      {
        titleVi: 'Chỉ định tài sản (BẮT BUỘC — gán cả Trang & App)',
        titleEn: 'Assign Assets (REQUIRED — both Pages & App)',
        detailVi:
          'Chọn System User vừa tạo → bấm "Chỉ định tài sản" (Assign Assets): ① Tab Trang → chọn các Fanpage cần đăng → bật Toàn quyền kiểm soát (Full Control). ② Tab Ứng dụng → chọn App Meta của bạn → bật Quản lý ứng dụng → bấm Lưu.',
        detailEn:
          'Select the System User → click "Assign Assets": ① Pages tab → select target Pages → enable Full Control. ② Apps tab → select your Meta App → enable Manage App → Save.',
      },
      {
        titleVi: 'Tạo Mã thông báo vĩnh viễn (Never Expire)',
        titleEn: 'Generate Never-Expiring Token',
        detailVi:
          'Bấm "Tạo mã thông báo mới" (Generate New Token) → chọn App Meta → mục Thời hạn chọn "Không bao giờ (Never)" → tích đủ 4 quyền ở khung bên dưới → bấm Tạo mã thông báo.',
        detailEn:
          'Click "Generate New Token" → select App → Expiration: "Never" → tick all 4 permissions below → Generate Token.',
      },
      {
        titleVi: 'Dán mã EAA... & Kết nối ngay',
        titleEn: 'Paste EAA... Token & Connect',
        detailVi:
          'Copy chuỗi bắt đầu bằng EAA... dán vào ô bên trái (có thể để trống Page ID để hệ thống tự quét tới 500 Page, và đặt Nhãn gợi nhớ BM để dễ phân biệt nhiều BM) → bấm "Kết nối qua BM / Direct Token".',
        detailEn:
          'Paste the EAA... token on the left (leave Page ID blank to auto-scan up to 500 Pages, optionally add a BM Label) → click "Connect via BM Token".',
      },
    ],
    faqs: [
      {
        qVi: 'Báo "System User Token trong BM chưa được gán Fanpage nào"?',
        qEn: 'Seeing "No Fanpages assigned to System User"?',
        aVi: 'Bạn chưa làm hoặc quên bấm Lưu ở Bước 3 (Chỉ định tài sản). Vào lại System User → Chỉ định tài sản → Tab Trang → chọn Fanpage → bật Toàn quyền kiểm soát → Lưu.',
        aEn: 'Revisit Step 3 → Assign Assets → Pages tab → select your Page(s) with Full Control → Save.',
      },
      {
        qVi: 'Báo lỗi #190 (Token hết hạn / sai định dạng)?',
        qEn: 'Getting error #190 (invalid/expired token)?',
        aVi: 'Kiểm tra khi copy không bị thiếu ký tự cuối hoặc dư dấu cách. Đảm bảo tạo bằng nút "Tạo mã thông báo mới" với thời hạn "Không bao giờ".',
        aEn: 'Re-copy the full EAA... token cleanly and ensure Expiration was set to "Never".',
      },
      {
        qVi: 'BM bị khóa Ads có ảnh hưởng tới web không?',
        qEn: 'Will Ads BM issues affect the portal?',
        aVi: 'Nếu tách riêng 1 BM sạch chỉ dùng đăng bài (không gắn thẻ thanh toán, không xin quyền ads_management) thì cực kỳ an toàn, không liên đới tài khoản Ads.',
        aEn: 'Using a dedicated publishing-only BM (no ad accounts, no ads_management scope) keeps publishing fully isolated.',
      },
    ],
    warnVi: 'Mẹo: Nếu BM có nhiều Fanpage nhưng chỉ muốn nối đúng 1 Page cụ thể, dán dãy số Page ID vào ô "Page ID ưu tiên" ở bên trái.',
    warnEn: 'Tip: To connect only 1 specific Page from a large BM, paste its numeric Page ID into "Page ID hint" on the left.',
    portalUrl: SOCIAL_PORTAL_URLS.META_BUSINESS_SYSTEM_USERS,
    portalLabelVi: 'Mở BM System Users',
    portalLabelEn: 'Open BM System Users',
  },
  'instagram-standalone': {
    titleVi: 'Hướng dẫn Instagram — Chế độ Có BM (System User)',
    titleEn: 'Instagram Setup Guide — Business Manager (System User)',
    summaryVi: 'Dùng chính System User Token (EAA...) trong BM để quét và kết nối tất cả IG Business đã liên kết Fanpage.',
    summaryEn: 'Use your BM System User Token (EAA...) to auto-discover all IG Business accounts linked to your BM Pages.',
    badgesVi: ['Có BM', 'Token vĩnh viễn', 'Tự dò IG từ Fanpage'],
    badgesEn: ['BM System User', 'Never-Expiring Token', 'Auto-Detect IG'],
    capabilitiesVi: {
      media: '1 ảnh & Carousel (10 ảnh)',
      comment: 'Đọc + AI Auto-Reply',
      insights: 'Likes, Comments & Reach',
    },
    capabilitiesEn: {
      media: 'Photo & Carousel (10)',
      comment: 'Inbox + AI Auto-Reply',
      insights: 'Likes, Comments & Reach',
    },
    requiredScopes: [
      'instagram_basic',
      'instagram_content_publish',
      'instagram_manage_comments',
      'pages_show_list',
      'pages_read_engagement',
    ],
    steps: [
      {
        titleVi: 'Liên kết IG Business với Fanpage trong BM',
        titleEn: 'Link IG Business to a BM Facebook Page',
        detailVi:
          'Vào Business Settings → Tài khoản → Tài khoản Instagram → xác nhận nick IG Business đã được thêm vào BM và đã liên kết với Fanpage tương ứng.',
        detailEn:
          'Business Settings → Accounts → Instagram Accounts → confirm your IG Business account is in BM and linked to its Facebook Page.',
      },
      {
        titleVi: 'Chỉ định cả Fanpage & Tài khoản IG cho System User',
        titleEn: 'Assign both Page & IG Account to System User',
        detailVi:
          'Vào Người dùng hệ thống (System Users) → chọn System User Admin → bấm "Chỉ định tài sản" → gán đủ 3 mục: Trang Facebook (Toàn quyền), Tài khoản Instagram, và Ứng dụng Meta.',
        detailEn:
          'System Users → Assign Assets → assign Facebook Page (Full Control), Instagram Account, and Meta App.',
      },
      {
        titleVi: 'Tạo Token vĩnh viễn có quyền Instagram',
        titleEn: 'Generate Never-Expiring Token with IG scopes',
        detailVi:
          'Bấm "Tạo mã thông báo mới" → chọn App → Thời hạn: "Không bao giờ" → tích đủ 5 quyền ở khung bên dưới → Tạo mã thông báo.',
        detailEn:
          'Generate New Token → Never expire → tick all 5 permissions listed below → Generate Token.',
      },
      {
        titleVi: 'Dán mã EAA... vào bên trái & Kết nối',
        titleEn: 'Paste EAA... Token & Connect',
        detailVi:
          'Dán Token vào ô bên trái. Để trống ô IG Business ID để hệ thống tự quét tất cả IG gắn với Fanpage trong BM (hoặc dán ID 1784... nếu muốn nối riêng 1 nick) → bấm "Kết nối qua BM / Direct Token".',
        detailEn:
          'Paste the token on the left. Leave IG Business ID blank to auto-scan all linked IG accounts (or enter a specific 1784... ID) → Connect.',
      },
    ],
    faqs: [
      {
        qVi: 'Báo "Không tìm thấy tài khoản Instagram nào từ Token này"?',
        qEn: 'Seeing "No Instagram account found"?',
        aVi: 'Kiểm tra 2 chỗ: ① Nick IG đã liên kết với Fanpage trong BM chưa? ② Ở Bước 2 đã gán cả Fanpage lẫn Tài khoản Instagram cho System User chưa?',
        aEn: 'Verify: (1) IG is linked to a BM Page, and (2) both Page and IG account are assigned to the System User.',
      },
      {
        qVi: 'Muốn nối IG mà KHÔNG liên kết Fanpage và KHÔNG đưa vào BM?',
        qEn: 'Want to connect IG without BM or FB Page?',
        aVi: 'Bấm chuyển sang tab xanh lá "Không dùng BM (Khuyên dùng)" ngay phía trên ô dán Token để nối IG độc lập 100%.',
        aEn: 'Switch to the green "No BM (Recommended)" tab on the left for standalone IG connection.',
      },
    ],
    warnVi: 'Nếu muốn giữ nick IG tách biệt hoàn toàn khỏi BM chạy Ads, hãy chuyển sang tab "Không dùng BM (Khuyên dùng)".',
    warnEn: 'To keep your IG account completely outside your Ads BM, switch to the "No BM" tab on the left.',
    portalUrl: SOCIAL_PORTAL_URLS.META_BUSINESS_SYSTEM_USERS,
    portalLabelVi: 'Mở BM System Users',
    portalLabelEn: 'Open BM System Users',
  },
  threads: {
    titleVi: 'Hướng dẫn Threads — Dùng Token Trực tiếp / BM',
    titleEn: 'Threads Setup Guide — Direct Token / BM',
    summaryVi: 'Dán thẳng Threads Token (THAA...) — chạy được ngay cả trên localhost HTTP, không cần Popup OAuth.',
    summaryEn: 'Paste a Threads Token (THAA...) directly — works even on localhost HTTP with zero OAuth popup.',
    badgesVi: ['Chạy được ở Localhost', 'Không cần Popup OAuth', 'Tự gia hạn 60 ngày'],
    badgesEn: ['Works on Localhost', 'No OAuth Popup', '60d Auto-Refresh'],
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
    requiredScopes: [
      'threads_basic',
      'threads_content_publish',
      'threads_manage_replies',
      'threads_read_replies',
    ],
    steps: [
      {
        titleVi: 'Mở App Threads trên Meta Developers',
        titleEn: 'Open your Threads App on Meta Developers',
        detailVi:
          'Mở Meta Developers → chọn App đã thêm sản phẩm "API Threads" → đảm bảo nick Threads đã chấp nhận lời mời "Người dùng thử Threads" (bấm nút hồng bên dưới nếu chưa chấp nhận).',
        detailEn:
          'Open Meta Developers → your Threads App → ensure your Threads account accepted the Threads Tester invite below.',
      },
      {
        titleVi: 'Tạo Threads User Access Token (THAA...)',
        titleEn: 'Generate Threads User Access Token (THAA...)',
        detailVi:
          'Vào Trường hợp sử dụng → API Threads → mục Trình tạo mã truy cập (User Token Generator) → bấm "Tạo mã" cạnh nick Threads → cấp đủ 4 quyền ở khung bên dưới → Copy mã bắt đầu bằng THAA... (hoặc THQW...).',
        detailEn:
          'Use Cases → Threads API → User Token Generator → click Generate Token with the 4 scopes below → Copy the THAA... token.',
      },
      {
        titleVi: 'Dán Token sang bên trái & Kết nối',
        titleEn: 'Paste Token & Connect',
        detailVi:
          'Dán mã THAA... vào ô bên trái (có thể để trống Threads User ID để hệ thống tự nhận diện @username) → bấm "Kết nối qua BM / Direct Token".',
        detailEn:
          'Paste the THAA... token on the left (leave Threads User ID blank to auto-detect) → click "Connect via BM / Direct Token".',
      },
    ],
    faqs: [
      {
        qVi: 'Dán Token bị báo lỗi #190 hoặc Failed to decode?',
        qEn: 'Seeing #190 or Failed to decode?',
        aVi: 'Kiểm tra bạn đã lấy đúng Threads Token (bắt đầu bằng THAA... / THQW...), không dán nhầm Facebook Token (EAA...) vào tab Threads.',
        aEn: 'Ensure you pasted a Threads Token (THAA... / THQW...), not a Facebook EAA... token.',
      },
    ],
    warnVi: 'Hệ thống tự gia hạn Threads Token sau mỗi 40 ngày (trước hạn 60 ngày). Khi lên domain HTTPS thật bạn có thể dùng thêm luồng OAuth ở tab "Không dùng BM".',
    warnEn: 'Threads tokens auto-refresh every 40 days. On live HTTPS domains, you can also use interactive OAuth under "No BM".',
    portalUrl: SOCIAL_PORTAL_URLS.META_DEVELOPERS_APPS,
    portalLabelVi: 'Mở Meta Developers',
    portalLabelEn: 'Open Meta Developers',
    extraUrl: SOCIAL_PORTAL_URLS.THREADS_ACCOUNT_SETTINGS,
    extraLabelVi: 'Chấp nhận Tester Threads',
    extraLabelEn: 'Accept Threads Tester',
  },
};

interface Props {
  platform: SocialPlatformKey;
  connectionMode?: SocialConnectionMode;
  origin: string;
  isVi: boolean;
  onCopyRedirectUri: (platform: string) => void;
}

export default function SocialPlatformGuidePanel({
  platform,
  connectionMode = 'NO_BM',
  origin,
  isVi,
  onCopyRedirectUri,
}: Props) {
  const [copiedScopes, setCopiedScopes] = useState(false);

  const g =
    (connectionMode === 'WITH_BM' ? BM_GUIDES[platform] : undefined) ||
    GUIDES[platform] ||
    GUIDES.facebook;
  const badges = isVi ? g.badgesVi : g.badgesEn;
  const caps = isVi ? g.capabilitiesVi : g.capabilitiesEn;
  const isLocalHttp = origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1');

  function handleCopyScopes() {
    if (!g.requiredScopes.length) return;
    navigator.clipboard.writeText(g.requiredScopes.join(', '));
    setCopiedScopes(true);
    setTimeout(() => setCopiedScopes(false), 1800);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 h-full flex flex-col justify-between">
      <div className="space-y-3">
        {/* Header + Mode Badges + 1-line Summary */}
        <div className="space-y-1.5 pb-2.5 border-b border-slate-100">
          <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
            <SocialBrandLogo platform={platform} size={15} colored />
            {isVi ? g.titleVi : g.titleEn}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            {isVi ? g.summaryVi : g.summaryEn}
          </p>
          <div className="flex flex-wrap gap-1 pt-0.5">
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

        {/* Capabilities Grid */}
        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          <div className="p-1.5 rounded-lg bg-slate-50 border border-slate-200/80">
            <div className="font-bold text-slate-500">{isVi ? '🖼️ Ảnh / Media' : '🖼️ Media'}</div>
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

        {/* Required Permissions / Scopes Checklist with 1-click Copy */}
        {g.requiredScopes.length > 0 && (
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/90 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-black text-slate-600 uppercase flex items-center gap-1">
                <KeyRound size={11} className="text-indigo-600" />
                {isVi
                  ? `Quyền bắt buộc cần tích (${g.requiredScopes.length})`
                  : `Required Permissions (${g.requiredScopes.length})`}
              </div>
              <button
                type="button"
                onClick={handleCopyScopes}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 hover:bg-indigo-50 text-[10px] font-bold text-indigo-700 cursor-pointer"
              >
                <Copy size={10} />
                {copiedScopes ? (isVi ? 'Đã copy' : 'Copied') : 'Copy'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {g.requiredScopes.map((sc) => (
                <code
                  key={sc}
                  className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono font-semibold text-indigo-700"
                >
                  {sc}
                </code>
              ))}
            </div>
          </div>
        )}

        {/* Detailed Step-by-Step Guide */}
        <ol className="space-y-2 text-[11px] text-slate-700 leading-relaxed">
          {g.steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-4.5 h-4.5 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="min-w-0">
                <div className="font-extrabold text-slate-900 leading-snug">
                  {isVi ? step.titleVi : step.titleEn}
                </div>
                <div className="text-slate-600 mt-0.5">
                  {isVi ? step.detailVi : step.detailEn}
                </div>
              </div>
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

      {/* Quick Action Links Footer */}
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
        {platform !== 'instagram-standalone' && connectionMode !== 'WITH_BM' && (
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

/**
 * Companion card placed below the left form column to keep both columns visually balanced:
 * shows Multi-Account Safety Tip + Quick Troubleshooting FAQ for the active platform & mode.
 */
export function SocialPlatformSafetyAndFaqCard({
  platform,
  connectionMode = 'NO_BM',
  isVi,
}: {
  platform: SocialPlatformKey;
  connectionMode?: SocialConnectionMode;
  isVi: boolean;
}) {
  const g =
    (connectionMode === 'WITH_BM' ? BM_GUIDES[platform] : undefined) ||
    GUIDES[platform] ||
    GUIDES.facebook;

  return (
    <div className="space-y-2.5">
      <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-[11px] text-indigo-900 space-y-1">
        <div className="font-black flex items-center gap-1.5">
          <ShieldCheck size={13} className="text-indigo-600 shrink-0" />
          {isVi
            ? connectionMode === 'WITH_BM'
              ? 'An toàn Có BM & Nối nhiều kênh'
              : 'Mẹo nối nhiều Page / nhiều nick (#2, #3, #4) an toàn'
            : connectionMode === 'WITH_BM'
              ? 'BM Safety & Multi-Account'
              : 'Multi-Account Safe Connect Tip'}
        </div>
        <div className="leading-relaxed">
          {isVi
            ? connectionMode === 'WITH_BM'
              ? 'Khuyên dùng 1 BM sạch riêng chỉ để đăng bài (không gắn chung BM chạy Ads chính). Chỉ gán đúng quyền đăng bài, không xin quyền Ads — Token mã hóa AES-256.'
              : platform === 'facebook'
                ? 'Ở popup xác thực Meta, tích chọn TẤT CẢ Fanpage bạn làm Admin để nối 1 lần (hỗ trợ tới 500 Page). Khi đăng 2–4 Page cùng lúc, hệ thống tự giãn cách & biến tấu nhẹ mở đầu để tránh spam.'
                : 'Muốn nối thêm nick #2, #3, #4 mà không cần đăng xuất nick #1: sau khi lưu App, bấm nút "Link Ẩn danh" → mở cửa sổ Ẩn danh dán link → đăng nhập nick mới là xong!'
            : connectionMode === 'WITH_BM'
              ? 'Use a clean dedicated BM for publishing (keep separate from main Ads BM). Tokens are AES-256 encrypted.'
              : platform === 'facebook'
                ? 'Select ALL Fanpages you admin in the Meta OAuth dialog to connect them in one click (up to 500 Pages).'
                : 'To add account #2, #3, #4 without logging out: click "Incognito Link" on the saved App card and open it in an Incognito window.'}
        </div>
      </div>

      {g.faqs.length > 0 && (
        <details open className="group rounded-xl border border-slate-200 bg-white overflow-hidden">
          <summary className="px-3 py-2 text-[11.5px] font-extrabold text-slate-800 cursor-pointer flex items-center justify-between gap-2 select-none hover:bg-slate-50">
            <span className="inline-flex items-center gap-1.5">
              <HelpCircle size={13} className="text-amber-600 shrink-0" />
              {isVi
                ? `Xử lý nhanh lỗi thường gặp (${g.faqs.length})`
                : `Quick Troubleshooting FAQ (${g.faqs.length})`}
            </span>
            <ChevronDown size={13} className="text-slate-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-3 pb-3 pt-1.5 space-y-2 border-t border-slate-100">
            {g.faqs.map((faq, i) => (
              <div key={i} className="text-[11px] space-y-0.5">
                <div className="font-bold text-slate-900">• {isVi ? faq.qVi : faq.qEn}</div>
                <div className="text-slate-600 pl-3 leading-relaxed">
                  {isVi ? faq.aVi : faq.aEn}
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
