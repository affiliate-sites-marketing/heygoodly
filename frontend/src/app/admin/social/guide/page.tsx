'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  Share2,
  RefreshCw,
  ShieldCheck,
  HelpCircle,
  ArrowRight,
  Layers,
  Clock,
} from 'lucide-react';
import { apiClient } from '@/lib/api/axios-client';
import { API_ENDPOINTS } from '@/constants/api-endpoints';
import { useAdminI18n } from '@/context/AdminI18nContext';
import { POSTIZ_PUBLIC_URL } from '@/constants/site';
import AdminPageHeader from '@/components/admin/AdminPageHeader';

type GuidePlatformKey =
  | 'facebook'
  | 'instagram'
  | 'pinterest'
  | 'x'
  | 'threads'
  | 'tiktok'
  | 'linkedin'
  | 'bluesky';

interface StepItem {
  title: string;
  detail: string;
  mockupHint: string;
  /** Special tokens: '__POSTIZ__' resolves to live Postiz URL; internal routes start with '/' */
  actionHref?: string;
  actionLabel?: string;
}

interface VisualGuide {
  key: GuidePlatformKey;
  name: string;
  tag: string;
  estTimeVi: string;
  estTimeEn: string;
  accentClass: string;
  imageSpec: string;
  charLimit: string;
  firstCommentSupport: string;
  multiAccountNoteVi: string;
  multiAccountNoteEn: string;
  prereqVi: string[];
  prereqEn: string[];
  stepsVi: StepItem[];
  stepsEn: StepItem[];
  faqVi: { q: string; a: string }[];
  faqEn: { q: string; a: string }[];
}

const CUSTOMER_GUIDES: VisualGuide[] = [
  {
    key: 'facebook',
    name: 'Facebook Page',
    tag: 'Phổ biến nhất',
    estTimeVi: '~1 phút',
    estTimeEn: '~1 min',
    accentClass: 'bg-blue-600 text-white border-blue-600',
    imageSpec: '4:5 (1080×1350) tự động',
    charLimit: 'Tối ưu 3–5 câu ngắn',
    firstCommentSupport: 'Có (tự gắn ?sp_id=...)',
    multiAccountNoteVi: 'Hỗ trợ nối không giới hạn Fanpage Facebook trong cùng 1 Workspace.',
    multiAccountNoteEn: 'Supports unlimited Facebook Pages inside the same Workspace.',
    prereqVi: [
      'Tài khoản Facebook cá nhân phải có quyền Quản trị viên (Toàn quyền kiểm soát / Full Control) của Fanpage.',
      'Tắt trình chặn quảng cáo (AdBlock/Brave Shield) tạm thời trên cửa sổ đăng nhập Meta nếu popup bị chặn.',
      'Có thể nối nhiều Fanpage Facebook cùng lúc trong cùng 1 Workspace và bật/tắt từng Page độc lập.',
    ],
    prereqEn: [
      'Your personal Facebook account must have Full Control / Admin access to the Facebook Page.',
      'You can connect multiple Facebook Pages inside the same Workspace.',
    ],
    stepsVi: [
      {
        title: 'Mở Postiz từ trang Admin',
        detail: 'Vào mục Đăng bài Social → bấm nút "Mở Postiz (Tự đăng nhập)" để vào đúng Workspace của website.',
        mockupHint: 'Admin → Social Publishing → [Mở Postiz (Tự đăng nhập)]',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub (Tự đăng nhập Postiz)',
      },
      {
        title: 'Bấm "+ Add Channel" → Chọn Facebook Page',
        detail: 'Ở cột bên trái Postiz, bấm nút dấu cộng (+ Add Channel) rồi bấm biểu tượng Facebook Page.',
        mockupHint: 'Postiz Sidebar → [+ Add Channel] → Facebook Page',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Đăng nhập Facebook & tích chọn Fanpage',
        detail: 'Hộp thoại Facebook hiện lên → bấm "Chỉnh sửa cài đặt trước đó" → tích chọn tất cả các Fanpage muốn đăng bài → bấm Tiếp tục & Lưu.',
        mockupHint: 'Facebook OAuth → Chọn Fanpage ✓ → [Lưu / Continue]',
        actionHref: 'https://www.facebook.com/pages/?category=your_pages',
        actionLabel: 'Kiểm tra danh sách Fanpage của bạn',
      },
      {
        title: 'Đồng bộ về Website & Bật tự đăng',
        detail: 'Quay lại Admin → bấm "1-Click: Tự điền API Key & Đồng bộ" → sang Tab 4 AI Automation tích chọn Fanpage vừa nối.',
        mockupHint: 'Admin → [1-Click Đồng bộ] → AI Tab 4 → Bật Fanpage ✓',
        actionHref: '/admin/ai-automation',
        actionLabel: 'Mở AI Automation (Tab 4 bật kênh)',
      },
    ],
    stepsEn: [
      {
        title: 'Open Postiz from Admin',
        detail: 'Go to Social Publishing → click "Open Postiz (Auto-Login)" to open your site Workspace.',
        mockupHint: 'Admin → Social Publishing → [Open Postiz (Auto-Login)]',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub (Auto-Login Postiz)',
      },
      {
        title: 'Click "+ Add Channel" → Choose Facebook Page',
        detail: 'In the left sidebar of Postiz, click "+ Add Channel" and pick Facebook Page.',
        mockupHint: 'Postiz Sidebar → [+ Add Channel] → Facebook Page',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Authorize Facebook & select Pages',
        detail: 'In the Meta dialog, check every Facebook Page you want to publish to and grant all requested permissions.',
        mockupHint: 'Facebook OAuth → Select Pages ✓ → [Continue]',
        actionHref: 'https://www.facebook.com/pages/?category=your_pages',
        actionLabel: 'Check Your Facebook Pages',
      },
      {
        title: 'Sync to Website & Enable Auto-Post',
        detail: 'Return to Admin → click "1-Click: Auto-Fill API Key & Sync" → enable the Page under AI Automation Tab 4.',
        mockupHint: 'Admin → [1-Click Sync] → AI Tab 4 → Enable Page ✓',
        actionHref: '/admin/ai-automation',
        actionLabel: 'Open AI Automation (Tab 4)',
      },
    ],
    faqVi: [
      {
        q: 'Tại sao không thấy Fanpage của tôi hiện ra?',
        a: 'Kiểm tra lại tài khoản Facebook đang đăng nhập trên trình duyệt xem đã có quyền "Toàn quyền kiểm soát" (Full Control) trong Cài đặt Trang chưa, và nhớ tích chọn lại Fanpage ở bước "Chỉnh sửa cài đặt trước đó".',
      },
      {
        q: 'Website có tự đăng First Comment chứa link không?',
        a: 'Có! Hệ thống tự đặt link bài viết (?sp_id=...) vào bình luận đầu tiên để không bị Facebook giảm tương tác bài đăng.',
      },
    ],
    faqEn: [
      {
        q: 'Why does my Facebook Page not appear?',
        a: 'Verify your logged-in Facebook profile has Full Control on that Page and select it inside "Edit previous settings" during OAuth.',
      },
      {
        q: 'Does it post the link in the First Comment automatically?',
        a: 'Yes! Links with ?sp_id=... attribution are placed in the First Comment to protect organic reach.',
      },
    ],
  },
  {
    key: 'instagram',
    name: 'Instagram Business',
    tag: 'Ảnh 4:5 tự động',
    estTimeVi: '~2 phút',
    estTimeEn: '~2 min',
    accentClass: 'bg-pink-600 text-white border-pink-600',
    imageSpec: '4:5 (1080×1350) tự động',
    charLimit: '2,200 ký tự + 5–8 hashtag',
    firstCommentSupport: 'Có (link trong bio/comment)',
    multiAccountNoteVi: 'Hỗ trợ nối nhiều tài khoản Instagram Business (mỗi IG gắn 1 Fanpage).',
    multiAccountNoteEn: 'Supports multiple Instagram Business accounts (each linked to a FB Page).',
    prereqVi: [
      'Tài khoản Instagram phải chuyển sang Tài khoản chuyên nghiệp (Business hoặc Creator — miễn phí trong Cài đặt IG → Loại tài khoản).',
      'Vào Facebook Page → Cài đặt → Tài khoản đã liên kết (Linked Accounts) → Instagram → kết nối đúng tài khoản IG của bạn trước khi sang Postiz.',
    ],
    prereqEn: [
      'Your Instagram account must be switched to a Professional account (Business or Creator — free in IG Settings).',
      'The Instagram account must be linked to a Facebook Page.',
    ],
    stepsVi: [
      {
        title: 'Kiểm tra liên kết Instagram ↔ Facebook Page',
        detail: 'Mở app Instagram → Cài đặt → Loại tài khoản → chuyển sang Doanh nghiệp (Business), sau đó vào Facebook Page → Tài khoản đã liên kết để nối IG.',
        mockupHint: 'Instagram Settings → Professional Account ↔ Facebook Page',
        actionHref: 'https://business.facebook.com/latest/settings/instagram_account',
        actionLabel: 'Mở Meta Business (Liên kết IG ↔ Page)',
      },
      {
        title: 'Bấm "+ Add Channel" → Chọn Instagram (Facebook Business)',
        detail: 'Trong Postiz, bấm "+ Add Channel" → chọn mục Instagram (Facebook Business).',
        mockupHint: 'Postiz → [+ Add Channel] → Instagram (Facebook Business)',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Chọn tài khoản Instagram & cấp quyền đăng ảnh',
        detail: 'Đăng nhập Facebook quản lý Page → tích chọn tài khoản Instagram tương ứng → bấm Lưu.',
        mockupHint: 'Meta OAuth → Chọn tài khoản IG ✓ → [Continue]',
        actionHref: 'https://www.instagram.com/accounts/edit/',
        actionLabel: 'Mở Cài đặt tài khoản Instagram',
      },
      {
        title: 'Đồng bộ kênh về Website',
        detail: 'Quay lại Admin bấm Đồng bộ kênh. Khi đăng bài, hệ thống tự động tạo ảnh bìa chuẩn tỉ lệ 4:5 (1080×1350) miễn phí credit.',
        mockupHint: 'Admin → [Sync Channels] → Tự tạo ảnh 4:5 chuẩn IG',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Link Instagram to a Facebook Page',
        detail: 'Switch Instagram to Business/Creator in app settings, then link it to your Facebook Page under Linked Accounts.',
        mockupHint: 'Instagram Settings → Professional Account ↔ Facebook Page',
        actionHref: 'https://business.facebook.com/latest/settings/instagram_account',
        actionLabel: 'Open Meta Business (Link IG ↔ Page)',
      },
      {
        title: 'Click "+ Add Channel" → Instagram (Facebook Business)',
        detail: 'Inside Postiz, click "+ Add Channel" and choose Instagram (Facebook Business).',
        mockupHint: 'Postiz → [+ Add Channel] → Instagram (Facebook Business)',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Select IG account & authorize publishing',
        detail: 'Sign in with Facebook, select the linked Instagram account, and approve publishing permissions.',
        mockupHint: 'Meta OAuth → Select IG Account ✓ → [Continue]',
        actionHref: 'https://www.instagram.com/accounts/edit/',
        actionLabel: 'Open Instagram Account Settings',
      },
      {
        title: 'Sync channels back to Website',
        detail: 'Return to Admin and sync channels. Images are automatically adapted to 4:5 (1080×1350) at 0 extra credits.',
        mockupHint: 'Admin → [Sync Channels] → Auto 4:5 Card Ready',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Tài khoản Instagram cá nhân thường có nối được không?',
        a: 'Meta chỉ cho phép đăng bài tự động qua API đối với tài khoản Professional (Business hoặc Creator). Bạn chuyển miễn phí trong 30 giây ngay trong app Instagram.',
      },
    ],
    faqEn: [
      {
        q: 'Can I connect a personal Instagram account?',
        a: 'Meta only allows automated API publishing for Professional (Business or Creator) accounts. Switching is free and takes 30 seconds.',
      },
    ],
  },
  {
    key: 'pinterest',
    name: 'Pinterest',
    tag: 'Cực mạnh cho US',
    estTimeVi: '~1 phút',
    estTimeEn: '~1 min',
    accentClass: 'bg-red-600 text-white border-red-600',
    imageSpec: '2:3 / 4:5 (dọc chuẩn Pin)',
    charLimit: '500 ký tự chuẩn từ khóa US',
    firstCommentSupport: 'Gắn link trực tiếp vào Pin',
    multiAccountNoteVi: 'Hỗ trợ nối nhiều tài khoản Pinterest Business khác nhau.',
    multiAccountNoteEn: 'Supports multiple Pinterest Business accounts.',
    prereqVi: [
      'Nên dùng tài khoản Pinterest Business (chuyển miễn phí) và tạo sẵn ít nhất 1 Board (bảng ghim, ví dụ: "Tech Deals & Reviews").',
    ],
    prereqEn: [
      'Use a free Pinterest Business account and create at least 1 Board (e.g., "Tech Deals & Reviews").',
    ],
    stepsVi: [
      {
        title: 'Tạo sẵn Board trên Pinterest',
        detail: 'Đăng nhập pinterest.com → tạo sẵn 1–2 Board theo chủ đề website (vd: Best Tech Deals, Home & Kitchen).',
        mockupHint: 'Pinterest → Profile → [+ Create Board]',
        actionHref: 'https://www.pinterest.com/settings/account-settings/',
        actionLabel: 'Mở Cài đặt Pinterest Business',
      },
      {
        title: 'Bấm "+ Add Channel" → Chọn Pinterest',
        detail: 'Trong Postiz, bấm "+ Add Channel" → chọn biểu tượng Pinterest.',
        mockupHint: 'Postiz → [+ Add Channel] → Pinterest',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Bấm "Give access" cấp quyền tạo Pin',
        detail: 'Xác nhận cấp quyền đọc Board và đăng Pin trên màn hình Pinterest.',
        mockupHint: 'Pinterest OAuth → [Give access]',
        actionHref: 'https://www.pinterest.com/',
        actionLabel: 'Mở Pinterest (Tạo Board mới)',
      },
      {
        title: 'Đồng bộ về Website & Bật kênh ở AI Tab 4',
        detail: 'Bấm Đồng bộ kênh trong Admin → AI sẽ tự viết mô tả Pin chuẩn SEO từ khóa tìm kiếm của người dùng Mỹ.',
        mockupHint: 'Admin → [Sync Channels] → AI Tab 4 → Bật Pinterest ✓',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Create a Board on Pinterest',
        detail: 'Log into pinterest.com and create at least 1 Board matching your niche.',
        mockupHint: 'Pinterest → Profile → [+ Create Board]',
        actionHref: 'https://www.pinterest.com/settings/account-settings/',
        actionLabel: 'Open Pinterest Business Settings',
      },
      {
        title: 'Click "+ Add Channel" → Pinterest',
        detail: 'Inside Postiz, click "+ Add Channel" and choose Pinterest.',
        mockupHint: 'Postiz → [+ Add Channel] → Pinterest',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Click "Give access"',
        detail: 'Approve board reading and Pin creation permissions on Pinterest.',
        mockupHint: 'Pinterest OAuth → [Give access]',
        actionHref: 'https://www.pinterest.com/',
        actionLabel: 'Open Pinterest (Create Board)',
      },
      {
        title: 'Sync back & enable in AI Tab 4',
        detail: 'Sync channels in Admin — AI automatically writes search-optimized Pin descriptions.',
        mockupHint: 'Admin → [Sync Channels] → AI Tab 4 → Enable Pinterest ✓',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Pinterest có hợp với website Affiliate Mỹ không?',
        a: 'Rất hợp! Pinterest giống công cụ tìm kiếm hình ảnh tại Mỹ, mỗi Pin sống nhiều tháng và kéo click trực tiếp về bài review rất tốt.',
      },
    ],
    faqEn: [
      {
        q: 'Is Pinterest effective for US affiliate sites?',
        a: 'Yes! Pinterest acts like a visual search engine in the US, driving evergreen referral clicks for months.',
      },
    ],
  },
  {
    key: 'x',
    name: 'X (Twitter)',
    tag: 'Nhanh gọn <260 ký tự',
    estTimeVi: '~1 phút',
    estTimeEn: '~1 min',
    accentClass: 'bg-slate-900 text-white border-slate-900',
    imageSpec: '16:9 / 4:5',
    charLimit: 'Tối đa 280 ký tự (AI viết <260)',
    firstCommentSupport: 'Thread reply chứa link',
    multiAccountNoteVi: 'Hỗ trợ nối nhiều tài khoản X trong cùng Workspace.',
    multiAccountNoteEn: 'Supports multiple X accounts in the same Workspace.',
    prereqVi: [
      'Đăng nhập sẵn tài khoản X (Twitter) trên cùng trình duyệt.',
    ],
    prereqEn: [
      'Be signed into your X (Twitter) account in the same browser.',
    ],
    stepsVi: [
      {
        title: 'Bấm "+ Add Channel" → Chọn X',
        detail: 'Trong Postiz, bấm "+ Add Channel" → chọn biểu tượng X.',
        mockupHint: 'Postiz → [+ Add Channel] → X',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Bấm "Authorize app"',
        detail: 'Xác nhận cấp quyền đăng bài cho Postiz trên màn hình X.',
        mockupHint: 'X OAuth → [Authorize app]',
        actionHref: 'https://x.com/home',
        actionLabel: 'Mở tài khoản X (Twitter)',
      },
      {
        title: 'Đồng bộ về Website',
        detail: 'Quay lại Admin bấm Đồng bộ kênh → AI sẽ tự viết bài súc tích dưới 260 ký tự kèm 1–2 hashtag nổi bật.',
        mockupHint: 'Admin → [Sync Channels] → AI tự viết chuẩn <260 ký tự',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Click "+ Add Channel" → X',
        detail: 'Inside Postiz, click "+ Add Channel" and choose X.',
        mockupHint: 'Postiz → [+ Add Channel] → X',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Click "Authorize app"',
        detail: 'Approve posting access on the X authorization prompt.',
        mockupHint: 'X OAuth → [Authorize app]',
        actionHref: 'https://x.com/home',
        actionLabel: 'Open X (Twitter) Account',
      },
      {
        title: 'Sync back to Website',
        detail: 'Sync channels in Admin — AI writes punchy posts under 260 characters.',
        mockupHint: 'Admin → [Sync Channels] → Auto <260-char posts',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Gói Free của X đăng được bao nhiêu bài/tháng?',
        a: 'X Free API cho phép đăng khoảng ~500 bài/tháng (~15 bài/ngày), đủ dùng thoải mái cho 1 website.',
      },
    ],
    faqEn: [
      {
        q: 'How many posts per month does X Free tier allow?',
        a: 'X Free API supports roughly 500 posts/month (~15/day), ideal for steady daily publishing.',
      },
    ],
  },
  {
    key: 'threads',
    name: 'Threads',
    tag: 'Tương tác đối thoại',
    estTimeVi: '~1 phút',
    estTimeEn: '~1 min',
    accentClass: 'bg-zinc-800 text-white border-zinc-800',
    imageSpec: '4:5 (1080×1350)',
    charLimit: '500 ký tự (AI viết <320)',
    firstCommentSupport: 'Reply chứa link ?sp_id',
    multiAccountNoteVi: 'Hỗ trợ nối nhiều tài khoản Threads cùng lúc.',
    multiAccountNoteEn: 'Supports multiple Threads accounts.',
    prereqVi: [
      'Tài khoản Threads đang hoạt động (tạo từ tài khoản Instagram của bạn).',
    ],
    prereqEn: [
      'An active Threads profile linked to your Instagram account.',
    ],
    stepsVi: [
      {
        title: 'Bấm "+ Add Channel" → Chọn Threads',
        detail: 'Trong Postiz, bấm "+ Add Channel" → chọn biểu tượng Threads.',
        mockupHint: 'Postiz → [+ Add Channel] → Threads',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Đăng nhập & cấp quyền đăng bài',
        detail: 'Đăng nhập tài khoản Threads/Instagram → bấm "Cho phép" (Continue).',
        mockupHint: 'Threads OAuth → [Continue / Allow]',
        actionHref: 'https://www.threads.net/',
        actionLabel: 'Mở tài khoản Threads',
      },
      {
        title: 'Đồng bộ về Website',
        detail: 'Bấm Đồng bộ kênh trong Admin → AI tự viết giọng trò chuyện ngắn gọn dưới 320 ký tự để kéo trả lời tự nhiên.',
        mockupHint: 'Admin → [Sync Channels] → AI tự viết giọng đối thoại',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Click "+ Add Channel" → Threads',
        detail: 'In Postiz, click "+ Add Channel" and choose Threads.',
        mockupHint: 'Postiz → [+ Add Channel] → Threads',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Sign in & allow publishing',
        detail: 'Sign into your Threads account and click Continue to grant access.',
        mockupHint: 'Threads OAuth → [Continue / Allow]',
        actionHref: 'https://www.threads.net/',
        actionLabel: 'Open Threads Account',
      },
      {
        title: 'Sync channels back to Website',
        detail: 'Sync channels in Admin — AI crafts conversational takes under 320 chars.',
        mockupHint: 'Admin → [Sync Channels] → Auto conversational captions',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Threads có hay bị hết hạn phiên đăng nhập không?',
        a: 'Token Threads sống 60 ngày và Postiz tự gia hạn định kỳ. Nếu thấy cảnh báo đỏ EXPIRED ở trang Social, bạn chỉ cần vào Postiz bấm Reconnect 1 chạm.',
      },
    ],
    faqEn: [
      {
        q: 'Do Threads tokens expire?',
        a: 'Threads tokens last 60 days and Postiz refreshes them automatically. If EXPIRED ever shows, click Reconnect in Postiz.',
      },
    ],
  },
  {
    key: 'tiktok',
    name: 'TikTok',
    tag: 'Ảnh dọc 9:16 tự động',
    estTimeVi: '~2 phút',
    estTimeEn: '~2 min',
    accentClass: 'bg-cyan-700 text-white border-cyan-700',
    imageSpec: '9:16 (1080×1920) tự động',
    charLimit: 'Hook 3s + 3 bullet + 4–6 hashtag',
    firstCommentSupport: 'Link bio / Comment',
    multiAccountNoteVi: 'Hỗ trợ nối nhiều kênh TikTok (mỗi kênh nhận bản nháp/bài đăng riêng).',
    multiAccountNoteEn: 'Supports multiple TikTok channels.',
    prereqVi: [
      'Tài khoản TikTok đã xác minh email/SĐT và đăng nhập sẵn trên trình duyệt hoặc quét QR bằng app TikTok.',
    ],
    prereqEn: [
      'A verified TikTok account ready to sign in via browser or TikTok app QR code.',
    ],
    stepsVi: [
      {
        title: 'Bấm "+ Add Channel" → Chọn TikTok',
        detail: 'Trong Postiz, bấm "+ Add Channel" → chọn biểu tượng TikTok.',
        mockupHint: 'Postiz → [+ Add Channel] → TikTok',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Quét QR bằng app TikTok & bấm "Authorize"',
        detail: 'Mở app TikTok trên điện thoại quét mã QR đăng nhập → bấm Ủy quyền (Authorize) cho phép đăng nội dung.',
        mockupHint: 'TikTok Login → Quét QR → [Authorize]',
        actionHref: 'https://www.tiktok.com/setting',
        actionLabel: 'Mở Cài đặt TikTok',
      },
      {
        title: 'Đồng bộ về Website',
        detail: 'Bấm Đồng bộ kênh trong Admin. Hệ thống tự chuyển ảnh bìa bài viết sang chuẩn dọc 9:16 (1080×1920) miễn phí credit.',
        mockupHint: 'Admin → [Sync Channels] → Tự tạo ảnh dọc 9:16',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Click "+ Add Channel" → TikTok',
        detail: 'In Postiz, click "+ Add Channel" and pick TikTok.',
        mockupHint: 'Postiz → [+ Add Channel] → TikTok',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Scan QR with TikTok app & Authorize',
        detail: 'Scan the login QR with your TikTok mobile app and tap Authorize.',
        mockupHint: 'TikTok Login → Scan QR → [Authorize]',
        actionHref: 'https://www.tiktok.com/setting',
        actionLabel: 'Open TikTok Settings',
      },
      {
        title: 'Sync channels back to Website',
        detail: 'Sync channels in Admin — images are automatically formatted to 9:16 (1080×1920) vertical cards.',
        mockupHint: 'Admin → [Sync Channels] → Auto 9:16 Vertical Card',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Tại sao bài TikTok gửi sang lại nằm ở mục Hộp thư / Bản nháp trên điện thoại?',
        a: 'Đó là quy định an toàn của TikTok với các ứng dụng chưa qua duyệt Audit: bài + ảnh + caption đã soạn sẵn nằm ở Inbox trên app TikTok, bạn chỉ cần chọn nhạc nền rồi bấm Đăng 1 chạm!',
      },
    ],
    faqEn: [
      {
        q: 'Why do TikTok posts arrive in my phone Inbox/Drafts?',
        a: 'For unaudited apps, TikTok delivers ready-made drafts to your mobile Inbox so you can add trending audio and tap Publish in 1 second.',
      },
    ],
  },
  {
    key: 'linkedin',
    name: 'LinkedIn',
    tag: 'B2B & Tech Reviews',
    estTimeVi: '~1 phút',
    estTimeEn: '~1 min',
    accentClass: 'bg-sky-700 text-white border-sky-700',
    imageSpec: '16:9 / 4:5',
    charLimit: '3,000 ký tự (3–5 đoạn ngắn)',
    firstCommentSupport: 'Có (link ở bình luận đầu)',
    multiAccountNoteVi: 'Hỗ trợ nối cùng lúc Profile cá nhân và nhiều Company Page.',
    multiAccountNoteEn: 'Supports personal Profile plus multiple Company Pages.',
    prereqVi: [
      'Hỗ trợ cả trang cá nhân LinkedIn Profile lẫn trang công ty LinkedIn Company Page (bạn cần là Super Admin của Company Page).',
    ],
    prereqEn: [
      'Supports both personal LinkedIn Profiles and LinkedIn Company Pages (Super Admin required for Company Pages).',
    ],
    stepsVi: [
      {
        title: 'Bấm "+ Add Channel" → Chọn LinkedIn hoặc LinkedIn Page',
        detail: 'Trong Postiz, chọn LinkedIn (cá nhân) hoặc LinkedIn Page (trang thương hiệu).',
        mockupHint: 'Postiz → [+ Add Channel] → LinkedIn / LinkedIn Page',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Đăng nhập LinkedIn & bấm "Allow"',
        detail: 'Cấp quyền chia sẻ bài viết cho Postiz.',
        mockupHint: 'LinkedIn OAuth → [Allow]',
        actionHref: 'https://www.linkedin.com/company/setup/new/',
        actionLabel: 'Tạo / Kiểm tra LinkedIn Company Page',
      },
      {
        title: 'Đồng bộ về Website',
        detail: 'Bấm Đồng bộ kênh trong Admin → AI tự viết văn phong phân tích chuyên nghiệp, tập trung vào giá trị thực tế cho người mua.',
        mockupHint: 'Admin → [Sync Channels] → AI tự viết giọng chuyên nghiệp',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Click "+ Add Channel" → LinkedIn / LinkedIn Page',
        detail: 'In Postiz, select personal LinkedIn or LinkedIn Company Page.',
        mockupHint: 'Postiz → [+ Add Channel] → LinkedIn / LinkedIn Page',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Sign in & click "Allow"',
        detail: 'Grant sharing permissions on LinkedIn.',
        mockupHint: 'LinkedIn OAuth → [Allow]',
        actionHref: 'https://www.linkedin.com/company/setup/new/',
        actionLabel: 'Create / Check LinkedIn Company Page',
      },
      {
        title: 'Sync back to Website',
        detail: 'Sync channels in Admin — AI writes professional, insight-driven summaries.',
        mockupHint: 'Admin → [Sync Channels] → Professional Voice Ready',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Có thể nối cùng lúc cả Profile cá nhân lẫn Company Page không?',
        a: 'Được! Chỉ cần bấm + Add Channel 2 lần để thêm cả hai kênh vào cùng Workspace.',
      },
    ],
    faqEn: [
      {
        q: 'Can I connect both my personal Profile and a Company Page?',
        a: 'Yes! Simply run + Add Channel twice to add both to your Workspace.',
      },
    ],
  },
  {
    key: 'bluesky',
    name: 'Bluesky',
    tag: 'Dễ nhất · 30 giây',
    estTimeVi: '~30 giây',
    estTimeEn: '~30 sec',
    accentClass: 'bg-sky-500 text-white border-sky-500',
    imageSpec: '4:5 / 16:9',
    charLimit: 'Tối đa 300 ký tự (AI viết <280)',
    firstCommentSupport: 'Reply chứa link',
    multiAccountNoteVi: 'Hỗ trợ nối nhiều tài khoản Bluesky bằng App Password riêng.',
    multiAccountNoteEn: 'Supports multiple Bluesky accounts via separate App Passwords.',
    prereqVi: [
      'Không cần OAuth phức tạp! Chỉ cần tạo 1 App Password ngay trong Cài đặt tài khoản Bluesky.',
    ],
    prereqEn: [
      'No OAuth needed! Just generate an App Password inside your Bluesky Settings.',
    ],
    stepsVi: [
      {
        title: 'Tạo App Password trên Bluesky',
        detail: 'Mở bsky.app → Settings → Privacy and Security → App Passwords → Add App Password (đặt tên "Postiz") → copy mật khẩu vừa sinh.',
        mockupHint: 'bsky.app → Settings → App Passwords → [+ Add]',
        actionHref: 'https://bsky.app/settings/app-passwords',
        actionLabel: 'Mở thẳng trang tạo App Password Bluesky',
      },
      {
        title: 'Bấm "+ Add Channel" → Chọn Bluesky',
        detail: 'Trong Postiz, chọn Bluesky → nhập Handle (vd: yourname.bsky.social) và dán App Password vừa tạo → bấm Connect.',
        mockupHint: 'Postiz → Bluesky → Handle + App Password → [Connect]',
        actionHref: '__POSTIZ__',
        actionLabel: 'Mở thẳng Postiz Dashboard',
      },
      {
        title: 'Đồng bộ về Website',
        detail: 'Quay lại Admin bấm Đồng bộ kênh → sẵn sàng tự động đăng bài ngay lập tức!',
        mockupHint: 'Admin → [Sync Channels] → Sẵn sàng tự đăng!',
        actionHref: '/admin/social',
        actionLabel: 'Mở Social Hub để 1-Click Đồng bộ',
      },
    ],
    stepsEn: [
      {
        title: 'Create an App Password on Bluesky',
        detail: 'Open bsky.app → Settings → Privacy and Security → App Passwords → Add App Password ("Postiz") and copy it.',
        mockupHint: 'bsky.app → Settings → App Passwords → [+ Add]',
        actionHref: 'https://bsky.app/settings/app-passwords',
        actionLabel: 'Open Bluesky App Passwords',
      },
      {
        title: 'Click "+ Add Channel" → Bluesky',
        detail: 'In Postiz, pick Bluesky, enter your handle (e.g., yourname.bsky.social) and paste the App Password.',
        mockupHint: 'Postiz → Bluesky → Handle + App Password → [Connect]',
        actionHref: '__POSTIZ__',
        actionLabel: 'Open Postiz Dashboard',
      },
      {
        title: 'Sync channels back to Website',
        detail: 'Return to Admin and sync channels — ready for automated publishing immediately!',
        mockupHint: 'Admin → [Sync Channels] → Ready!',
        actionHref: '/admin/social',
        actionLabel: 'Open Social Hub for 1-Click Sync',
      },
    ],
    faqVi: [
      {
        q: 'Dùng App Password có lộ mật khẩu chính không?',
        a: 'Không! App Password là mật khẩu phụ riêng cho Postiz, bạn có thể thu hồi bất kỳ lúc nào trong cài đặt Bluesky.',
      },
    ],
    faqEn: [
      {
        q: 'Is App Password safe?',
        a: 'Yes! It is a dedicated password for Postiz that you can revoke anytime without changing your main password.',
      },
    ],
  },
];

export default function PostizCustomerGuidePage() {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  const [selected, setSelected] = useState<GuidePlatformKey>('facebook');
  const [postizUrl, setPostizUrl] = useState(POSTIZ_PUBLIC_URL || '');

  useEffect(() => {
    if (POSTIZ_PUBLIC_URL) return;
    apiClient
      .get(API_ENDPOINTS.ADMIN.SOCIAL_CONNECTION)
      .then((res) => {
        const raw: string = res.data?.data?.apiBaseUrl || '';
        if (raw && !raw.includes('shared-postiz')) {
          const clean = raw
            .replace(/\/api\/public\/v1\/?$/i, '')
            .replace(/^http:\/\/127\.0\.0\.1(?=[:/]|$)/i, 'http://localhost')
            .replace(/\/+$/, '');
          if (clean) setPostizUrl(clean);
        }
      })
      .catch(() => {});
  }, []);

  const resolveStepHref = (rawHref?: string) => {
    if (!rawHref) return '';
    if (rawHref === '__POSTIZ__') return postizUrl || '/admin/social';
    return rawHref;
  };

  const active = CUSTOMER_GUIDES.find((g) => g.key === selected) || CUSTOMER_GUIDES[0];
  const prereqs = isVi ? active.prereqVi : active.prereqEn;
  const steps = isVi ? active.stepsVi : active.stepsEn;
  const faqs = isVi ? active.faqVi : active.faqEn;

  return (
    <div className="space-y-6 max-w-6xl">
      <AdminPageHeader
        icon={BookOpen}
        title={isVi ? 'Tài liệu Hướng dẫn Kết nối Postiz & Mạng Xã Hội' : 'Postiz & Social Media Connection Guide'}
        description={
          isVi
            ? 'Hướng dẫn trực quan từng bước cho quản trị viên website kết nối Facebook, Instagram, Pinterest, X, Threads, TikTok, LinkedIn, Bluesky.'
            : 'Visual step-by-step documentation for connecting Facebook, Instagram, Pinterest, X, Threads, TikTok, LinkedIn & Bluesky via Postiz.'
        }
      >
        <Link
          href="/admin/social"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={14} />
          {isVi ? 'Quay lại Social Hub' : 'Back to Social Hub'}
        </Link>
        {postizUrl && (
          <a
            href={postizUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-brand-primary text-white hover:opacity-90"
          >
            <ExternalLink size={14} />
            {isVi ? 'Mở Postiz' : 'Open Postiz'}
          </a>
        )}
      </AdminPageHeader>

      {/* Reassurance Banner for Customers */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-800 text-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-3xl">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck size={20} />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-black">
              {isVi
                ? 'Không cần tạo App lập trình hay copy API Key thủ công!'
                : 'No Developer App setup or manual API Key copy/paste required!'}
            </div>
            <div className="text-xs text-indigo-100 leading-relaxed">
              {isVi
                ? 'Hệ thống đã cấu hình sẵn toàn bộ kết nối kỹ thuật. Bạn chỉ cần bấm mở Postiz → bấm + Add Channel chọn mạng xã hội muốn nối → quay lại bấm 1-Click Đồng bộ là xong. Hỗ trợ nối nhiều Fanpage / nhiều tài khoản cùng lúc!'
                : 'All technical apps are pre-configured by the platform. Simply open Postiz → click + Add Channel → return and click 1-Click Sync. Supports multiple pages & accounts per network!'}
            </div>
          </div>
        </div>
        <Link
          href="/admin/ai-automation"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-indigo-800 text-xs font-black hover:bg-indigo-50 shrink-0"
        >
          <Sparkles size={14} />
          {isVi ? 'Cấu hình AI Tự đăng' : 'AI Auto-Post Settings'}
        </Link>
      </div>

      {/* Visual 4-Step Big-Picture Flow Diagram */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Layers size={14} className="text-indigo-600" />
          {isVi ? 'Sơ đồ tổng quan 4 bước kết nối (Áp dụng cho mọi mạng xã hội)' : '4-Step Visual Overview (Works for Every Network)'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(isVi
            ? [
                { num: '01', icon: ExternalLink, title: 'Mở Postiz', desc: 'Vào Social Publishing → bấm "Mở Postiz (Tự đăng nhập)" để vào đúng Workspace của website.', href: '/admin/social', btn: 'Mở Social Hub' },
                { num: '02', icon: Share2, title: 'Thêm kênh MXH', desc: 'Bấm "+ Add Channel" trong Postiz → chọn mạng xã hội & đăng nhập cấp quyền (nối bao nhiêu kênh cũng được).', href: '__POSTIZ__', btn: 'Mở Postiz ngay' },
                { num: '03', icon: RefreshCw, title: '1-Click Đồng bộ', desc: 'Quay lại Admin → bấm "1-Click: Tự điền API Key & Đồng bộ" để lấy danh sách kênh mới nhất.', href: '/admin/social', btn: 'Đi tới Đồng bộ' },
                { num: '04', icon: Sparkles, title: 'Bật AI Tự đăng', desc: 'Vào AI Automation → Tab 4 tích chọn đúng các kênh muốn AI tự viết văn phong riêng & tự đăng.', href: '/admin/ai-automation', btn: 'Mở AI Tab 4' },
              ]
            : [
                { num: '01', icon: ExternalLink, title: 'Open Postiz', desc: 'Go to Social Publishing → click "Open Postiz (Auto-Login)" for your site Workspace.', href: '/admin/social', btn: 'Open Social Hub' },
                { num: '02', icon: Share2, title: 'Add Channels', desc: 'Click "+ Add Channel" in Postiz → pick any social network & authorize (unlimited pages/accounts).', href: '__POSTIZ__', btn: 'Open Postiz Now' },
                { num: '03', icon: RefreshCw, title: '1-Click Sync', desc: 'Return to Admin → click "1-Click: Auto-Fill API Key & Sync" to import all channels.', href: '/admin/social', btn: 'Go to Sync' },
                { num: '04', icon: Sparkles, title: 'Enable AI Auto-Post', desc: 'Open AI Automation → Tab 4 and check the exact channels you want AI to write & post to.', href: '/admin/ai-automation', btn: 'Open AI Tab 4' },
              ]
          ).map((step, idx) => {
            const Icon = step.icon;
            const resolvedHref = resolveStepHref(step.href);
            const isExt = resolvedHref.startsWith('http');
            return (
              <div key={step.num} className="relative p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                      <Icon size={15} />
                    </span>
                    <span className="text-lg font-black text-slate-300 font-mono">{step.num}</span>
                  </div>
                  <div className="text-xs font-black text-slate-900">{step.title}</div>
                  <div className="text-[11px] text-slate-600 leading-relaxed">{step.desc}</div>
                </div>
                {isExt ? (
                  <a
                    href={resolvedHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700"
                  >
                    <ExternalLink size={12} />
                    {step.btn}
                  </a>
                ) : (
                  <Link
                    href={resolvedHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-indigo-700 text-[11px] font-bold hover:bg-indigo-50"
                  >
                    <ArrowRight size={12} />
                    {step.btn}
                  </Link>
                )}
                {idx < 3 && (
                  <ArrowRight
                    size={14}
                    className="hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 text-indigo-400 bg-white rounded-full"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Platform-by-Platform Interactive Visual Guide */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-black text-slate-900">
                {isVi ? 'Hướng dẫn minh họa chi tiết từng Mạng Xã Hội' : 'Detailed Platform-by-Platform Guide'}
              </div>
              <div className="text-[11px] text-slate-500">
                {isVi
                  ? 'Chọn mạng xã hội bạn muốn kết nối để xem điều kiện cần chuẩn bị, các bước minh họa và xử lý lỗi.'
                  : 'Pick a social network below for prerequisites, visual steps, and troubleshooting.'}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
              <Clock size={12} /> {isVi ? `Thời gian: ${active.estTimeVi}` : `Est. time: ${active.estTimeEn}`}
            </span>
          </div>

          {/* 8 Platform Selector Pills */}
          <div className="flex flex-wrap gap-2">
            {CUSTOMER_GUIDES.map((g) => {
              const isActive = g.key === selected;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setSelected(g.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isActive
                      ? g.accentClass
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{g.name}</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded-md font-black ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {g.tag}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Quick Specs Strip for Active Platform */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-slate-400">
                {isVi ? 'Định dạng ảnh AI' : 'Auto Image Format'}
              </div>
              <div className="font-bold text-slate-900 mt-0.5">{active.imageSpec}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-slate-400">
                {isVi ? 'Độ dài văn phong AI' : 'AI Caption Length'}
              </div>
              <div className="font-bold text-slate-900 mt-0.5">{active.charLimit}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-slate-400">
                {isVi ? 'Gắn link Tracking' : 'Attribution Link'}
              </div>
              <div className="font-bold text-emerald-700 mt-0.5">{active.firstCommentSupport}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-black uppercase text-slate-400">
                {isVi ? 'Đa tài khoản / Fanpage' : 'Multi-Account'}
              </div>
              <div className="font-bold text-indigo-700 mt-0.5">
                {isVi ? active.multiAccountNoteVi : active.multiAccountNoteEn}
              </div>
            </div>
          </div>

          {/* Prerequisites */}
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2">
            <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
              <AlertTriangle size={14} className="text-amber-600" />
              {isVi ? `Cần chuẩn bị trước khi nối ${active.name}` : `Before You Connect ${active.name}`}
            </div>
            <ul className="space-y-1.5 text-xs text-amber-950/90">
              {prereqs.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 size={13} className="text-amber-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Step-by-Step Illustrated Cards */}
          <div className="space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-slate-600">
              {isVi ? `Các bước thực hiện cho ${active.name}` : `Step-by-Step Instructions for ${active.name}`}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {steps.map((s, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="text-xs font-black text-slate-900">{s.title}</div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed pl-8">{s.detail}</p>
                  </div>
                  {/* Visual UI Breadcrumb Mockup + 1-Click Direct Action Link */}
                  <div className="ml-8 space-y-2">
                    <div className="px-3 py-2 rounded-xl bg-white border border-indigo-200/80 font-mono text-[11px] font-bold text-indigo-700 shadow-2xs">
                      {s.mockupHint}
                    </div>
                    {(() => {
                      const href = resolveStepHref(s.actionHref);
                      if (!href) return null;
                      const isExternal = href.startsWith('http');
                      const label = s.actionLabel || (isVi ? 'Mở bước này ngay' : 'Open this step');
                      return isExternal ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 shadow-2xs"
                        >
                          <ExternalLink size={12} />
                          {label}
                        </a>
                      ) : (
                        <Link
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 shadow-2xs"
                        >
                          <ArrowRight size={12} />
                          {label}
                        </Link>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Troubleshooting / FAQ */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="text-xs font-black uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <HelpCircle size={14} className="text-indigo-600" />
              {isVi ? 'Câu hỏi & Xử lý lỗi thường gặp' : 'FAQ & Troubleshooting'}
            </div>
            <div className="space-y-2">
              {faqs.map((f, i) => (
                <div key={i} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-xs font-black text-slate-900">Q: {f.q}</div>
                  <div className="text-xs text-slate-600 leading-relaxed">A: {f.a}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
