'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useAdminI18n } from '@/context/AdminI18nContext';

const TOUR_STORAGE_KEY = 'admin_product_tour_seen_v1';

/** Full 14-step A-to-Z system walkthrough covering every operational pillar */
function buildFullSystemTour(isVi: boolean): DriveStep[] {
  return [
    {
      popover: {
        title: isVi ? '🗺️ Tour Toàn Bộ Hệ Thống (Từ Đầu Đến Cuối)' : '🗺️ Full System Walkthrough (A → Z)',
        description: isVi
          ? 'Hướng dẫn chi tiết trọn bộ quy trình vận hành Affiliate & AI của website từ A đến Z:\n\n1️⃣ Quản trị nội dung cốt lõi (Store, Offer, Bài viết)\n2️⃣ Thiết lập AI & Kết nối MXH\n3️⃣ Tự động tạo bài Web + MXH & Lên lịch Timeline\n4️⃣ Tracking doanh thu & Bảo mật\n\nDùng phím ← → để chuyển bước hoặc Esc để thoát.'
          : 'Complete end-to-end walkthrough of your Affiliate & AI publishing suite. Use ← → arrow keys to navigate or Esc to exit.',
      },
    },
    {
      element: 'aside a[href="/admin/dashboard"], aside a[href="/admin"]',
      popover: {
        title: isVi ? 'Bước 1: Bảng điều khiển (Dashboard)' : 'Step 1: Executive Dashboard',
        description: isVi
          ? 'Trung tâm theo dõi toàn cảnh: lượt xem bài viết, lượt click affiliate ra ngoài, số lượng Store/Offer đang chạy và tốc độ tăng trưởng hàng ngày.'
          : 'Monitor overall traffic, outbound affiliate clicks, active stores/offers, and daily growth.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/stores"]',
      popover: {
        title: isVi ? 'Bước 2: Danh bạ Thương hiệu (Stores)' : 'Step 2: Brand Directory (Stores)',
        description: isVi
          ? 'Quản lý toàn bộ đối tác Affiliate: tên thương hiệu, logo, link giới thiệu (tracking URL), mô tả giới thiệu và chỉ số lượt ghé thăm.'
          : 'Manage affiliate partners, logos, tracking URLs, brand summaries, and visit metrics.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/offers"]',
      popover: {
        title: isVi ? 'Bước 3: Mã giảm giá & Ưu đãi (Offers)' : 'Step 3: Coupons & Deals (Offers)',
        description: isVi
          ? 'Tạo và quản lý mã giảm giá, deal khuyến mãi gắn với từng thương hiệu — tự động hiển thị nổi bật trong trang Store và bài Review.'
          : 'Manage verified coupon codes and promotional deals linked to each store.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/posts"]',
      popover: {
        title: isVi ? 'Bước 4: Bài viết & Đánh giá Chuyên sâu' : 'Step 4: Editorial Reviews & Posts',
        description: isVi
          ? 'Kho toàn bộ bài viết trên Website (bài nháp AI lẫn bài đã xuất bản). Có trình soạn thảo WYSIWYG, bảng so sánh chuẩn SEO và xem trước giao diện Máy tính / iPad / Điện thoại.'
          : 'Full editorial repository with WYSIWYG editor, SEO tables, and Desktop/Tablet/Mobile live preview.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/ai-chat"]',
      popover: {
        title: isVi ? 'Bước 5: Trợ lý AI & Cowork Pro' : 'Bước 5: AI Assistant & Cowork Pro',
        description: isVi
          ? 'Trò chuyện & giao việc trực tiếp cho AI:\n• Tìm kiếm thông tin mới nhất trên Internet có dẫn nguồn.\n• Thao tác trực tiếp CMS (tạo nháp bài, thêm Offer, tra cứu thống kê).\n• Tạo ảnh quảng cáo & dựng Video Remotion + xuất MP4 1080p có giọng đọc (0 Token).'
          : 'Chat and delegate tasks: live web search, direct CMS actions, AI images, and 0-token Remotion + FFmpeg MP4 videos.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/channels"]',
      popover: {
        title: isVi ? 'Bước 6: Kết nối Mạng Xã Hội (FB · IG · Threads · TikTok)' : 'Step 6: Social Channels (FB · IG · Threads · TikTok)',
        description: isVi
          ? 'Bắt đầu luồng tự động hóa MXH tại đây! Kết nối trực tiếp 4 nền tảng cốt lõi (Facebook, Instagram, Threads, TikTok) theo 2 chế độ an toàn:\n• Không dùng BM: OAuth đăng nhập 1 chạm (hỗ trợ đa Fanpage/đa nick).\n• Có BM: Dán System User Token (EAA...) vĩnh viễn.\n• Cài Khung giờ vàng & bật Auto-Comment bình luận link affiliate tự động.'
          : 'Connect Facebook, Instagram, Threads, and TikTok via safe No-BM OAuth or permanent BM System User Tokens, plus Peak Queue Slots & Auto-Comment.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/credits"]',
      popover: {
        title: isVi ? 'Bước 7: Cài đặt AI & Credit' : 'Step 7: Credits, Voice & AI Knowledge Base',
        description: isVi
          ? 'Trước khi cho AI viết bài hàng loạt, thiết lập 3 thứ tại đây:\n1. Ví Credit & Gói (nạp tự động 0đ phí qua VietQR PayOS).\n2. Giọng Văn & Quy Tắc (xưng hô, độ dài từ, từ cấm, chọn Lưu Nháp hay Tự Đăng).\n3. Kho Kiến Thức AI riêng của website để AI viết đúng chất thương hiệu.'
          : 'Configure credits (VietQR PayOS), default voice/rules, and your per-site AI Knowledge Base.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/ai-automation"]',
      popover: {
        title: isVi ? 'Bước 8: Tạo & Đăng bài (Web + MXH + Excel)' : 'Step 8: Create & Publish Hub',
        description: isVi
          ? 'Trạm sản xuất nội dung tập trung:\n• Tab 1 (Viết bài Website SEO): viết 1 Brand hoặc chạy hàng loạt Excel/CSV — bật công tắc bên trong để tự tạo luôn bài MXH đi kèm.\n• Tab 2 (Soạn & Đăng Mạng Xã Hội): soạn nhanh bài đăng FB/IG/Threads/TikTok kèm Preview điện thoại & Poster/Video.'
          : 'Unified 2-tab creation hub: Tab 1 (Website SEO Article — single Brand or Excel/CSV batch with optional 0..N Social channel auto-post) and Tab 2 (Social Media Composer with Phone Preview & Poster/Video).',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/schedule"]',
      popover: {
        title: isVi ? 'Bước 9: Duyệt bài & Lịch đăng' : 'Step 9: Queue & Visual Timeline',
        description: isVi
          ? 'Nơi kiểm soát toàn bộ đầu ra:\n• Tab Bài Web AI: Mở khung Sửa & Duyệt, nhập Feedback yêu cầu AI viết lại ngay.\n• Tab Lịch MXH & Timeline: Xem lịch đăng trực quan (mở to toàn màn hình), bấm Đăng ngay, Repost hoặc bật Evergreen tự đăng lại định kỳ.'
          : 'Review AI Web drafts with feedback rewrites, and track Social posts on the fullscreen-capable Timeline.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/tracking"]',
      popover: {
        title: isVi ? 'Bước 10: Quảng Cáo & Tracking S2S' : 'Step 10: Ads Pixels & S2S Tracking',
        description: isVi
          ? 'Quản lý Meta Pixel, Google Tag, link rút gọn (/r/...) và Webhook Postback S2S cho Impact / CJ / ShareASale để ghi nhận hoa hồng affiliate tự động.'
          : 'Manage ad pixels, redirect links, and S2S postback webhooks for Impact, CJ, and ShareASale.',
        side: 'right',
      },
    },
    {
      element: 'aside a[href="/admin/roles"]',
      popover: {
        title: isVi ? 'Bước 11: Phân quyền RBAC & Bảo mật' : 'Step 11: RBAC Roles & Security',
        description: isVi
          ? 'Phân quyền chi tiết từng tính năng cho cộng tác viên / biên tập viên, theo dõi Nhật ký hoạt động và bật bảo mật 2FA.'
          : 'Grant granular permissions per staff role, review audit logs, and enforce 2FA security.',
        side: 'right',
      },
    },
    {
      element: 'header [data-tour="header-tour-btn"]',
      popover: {
        title: isVi ? 'Bước 12: Thanh công cụ nhanh & Hướng dẫn theo trang' : 'Step 12: Quick Toolbar & Page Guides',
        description: isVi
          ? 'Trên thanh Header bạn luôn có:\n• Nút "Hướng dẫn": Chạy lại Tour toàn hệ thống hoặc hướng dẫn chi tiết riêng cho đúng trang đang mở.\n• Đổi ngôn ngữ EN / VI, chế độ Sáng / Tối, và phím tắt tìm kiếm nhanh.'
          : 'Use the Header anytime to replay the full tour, launch a page-specific guide, switch EN/VI, or toggle Dark/Light mode.',
        side: 'bottom',
        align: 'end',
      },
    },
    {
      popover: {
        title: isVi ? '🎉 Sẵn sàng vận hành!' : '🎉 You Are All Set!',
        description: isVi
          ? 'Gợi ý 3 việc đầu tiên để bắt đầu hiệu quả nhất:\n1. Vào "Kết nối Mạng Xã Hội" nối Fanpage Facebook / IG / Threads / TikTok.\n2. Vào "Cài đặt AI & Credit" thêm 1 tài liệu Giọng Văn vào Kho Kiến Thức AI.\n3. Vào "Tạo & Đăng bài" để chạy thử bài Review đầu tiên!'
          : 'Recommended first steps: 1) Connect a Social channel in Social Channels → 2) Add Brand Voice in AI Settings & Credits → 3) Launch your first AI Review in Create & Publish!',
      },
    },
  ];
}

/** Granular page-specific step-by-step tour */
function buildPageTour(pathname: string, isVi: boolean): DriveStep[] {
  if (pathname.startsWith('/admin/ai-automation')) {
    return [
      {
        popover: {
          title: isVi ? '🚀 Hướng dẫn chi tiết: Tạo & Đăng bài' : '🚀 Page Guide: Create & Publish',
          description: isVi
            ? 'Trang này gom toàn bộ quy trình tạo bài Web, đăng Mạng Xã Hội và chạy Excel hàng loạt vào 1 luồng thống nhất.'
            : 'Create SEO Web articles, Social posts, and Excel batches in one unified workflow.',
        },
      },
      {
        element: '[data-tour="ai-destination-picker"]',
        popover: {
          title: isVi ? 'Bước 1: Chọn chế độ nơi đăng' : 'Step 1: Choose Publishing Mode',
          description: isVi
            ? '• 🌐 Viết bài Website (SEO): Viết bài Review Brand hoặc chạy Excel/CSV lên Website (bật công tắc bên dưới để tự tạo bài MXH đi kèm).\n• 📱 Soạn & Đăng Mạng Xã Hội: Soạn nhanh bài đăng FB/IG/Threads/TikTok kèm xem trước khung điện thoại.'
            : 'Pick Tab 1 (Website SEO Article — toggle any connected Social channels to auto-post alongside) or Tab 2 (Social Media Composer).',
          side: 'bottom',
        },
      },
      {
        element: '[data-tour="ai-credit-pill"]',
        popover: {
          title: isVi ? 'Bước 2: Kiểm tra Credit & Trạng thái AI' : 'Step 2: Check AI Credits & Health',
          description: isVi
            ? 'Xem số dư Credit AI hiện có và đảm bảo đèn "AI Research: ON" màu xanh. Bấm thẳng vào nút Credit để nạp thêm gói.'
            : 'Verify remaining AI credits and that AI Research is ON.',
          side: 'bottom',
          align: 'end',
        },
      },
      {
        element: 'main form',
        popover: {
          title: isVi ? 'Bước 3: Nhập thông tin Brand hoặc Import Excel' : 'Step 3: Fill Brand Details or Import Excel',
          description: isVi
            ? 'Nhập tên thương hiệu + Link Affiliate (hoặc chuyển sang tab Import Excel để chạy hàng chục bài cùng lúc), chọn chế độ Lưu Nháp / Tự Đăng rồi bấm Tạo!'
            : 'Enter Brand + Affiliate URL (or upload Excel), select Draft/Auto-Publish policy, and launch.',
          side: 'top',
        },
      },
      {
        element: 'aside a[href="/admin/schedule"]',
        popover: {
          title: isVi ? 'Bước 4: Kiểm duyệt & Đăng tại Hàng Đợi' : 'Step 4: Review in Queue & Timeline',
          description: isVi
            ? 'Sau khi bấm Tạo, chuyển sang "Duyệt bài & Lịch đăng" để xem tiến độ, Sửa & Duyệt bài Web hoặc theo dõi lịch đăng MXH.'
            : 'Track progress, review drafts, and manage your Social calendar in Queue & Timeline.',
          side: 'right',
        },
      },
    ];
  }

  if (pathname.startsWith('/admin/schedule')) {
    return [
      {
        popover: {
          title: isVi ? '📅 Hướng dẫn chi tiết: Duyệt bài & Lịch đăng' : '📅 Page Guide: Queue & Timeline',
          description: isVi
            ? 'Theo dõi toàn bộ bài Web AI chờ duyệt và lịch đăng bài trên Facebook / Instagram / Threads.'
            : 'Review AI Web articles and monitor your Social publishing schedule.',
        },
      },
      {
        element: '[data-tour="schedule-subtabs"]',
        popover: {
          title: isVi ? 'Bước 1: Chuyển giữa Bài Web AI & Lịch MXH' : 'Step 1: Web AI Queue vs Social Timeline',
          description: isVi
            ? '• Bài Web AI: Mở khung Sửa & Duyệt trực quan, chỉnh nội dung hoặc nhập Feedback yêu cầu AI viết lại.\n• Lịch đăng MXH & Timeline: Quản lý bài đăng MXH và phễu doanh thu.'
            : 'Switch between Web AI drafts and Social Timeline & Analytics.',
          side: 'bottom',
        },
      },
      {
        element: '[data-tour="social-sync-btn"]',
        popover: {
          title: isVi ? 'Bước 2: Đồng bộ trạng thái & Link bài thực tế' : 'Step 2: Sync Status & Analytics',
          description: isVi
            ? 'Bấm nút này bất cứ lúc nào để kéo trạng thái mới nhất, link bài viết thực tế trên Facebook/IG và số liệu Reach / Clicks.'
            : 'Fetch latest live post URLs and engagement metrics directly from Meta.',
          side: 'bottom',
          align: 'end',
        },
      },
      {
        element: '[data-tour="social-view-switch"]',
        popover: {
          title: isVi ? 'Bước 3: Chế độ Timeline (mặc định) & Danh sách' : 'Step 3: Timeline & List Modes',
          description: isVi
            ? '• Timeline: Nhìn lịch đăng theo từng khung giờ trong tuần (có nút Mở to toàn màn hình).\n• Danh sách: Bảng gọn đẹp có ảnh thumbnail, badge trạng thái màu, bật Evergreen và nút Đăng ngay.'
            : 'Use Timeline for weekly visual planning or List view for fast Publish / Repost / Evergreen actions.',
          side: 'left',
        },
      },
    ];
  }

  if (pathname.startsWith('/admin/channels')) {
    return [
      {
        popover: {
          title: isVi ? '🔗 Hướng dẫn chi tiết: Kết nối Kênh MXH' : '🔗 Page Guide: Social Channels',
          description: isVi
            ? 'Kết nối trực tiếp Facebook, Instagram, Threads — không tốn phí trung gian, hỗ trợ 2 chế độ linh hoạt.'
            : 'Connect Facebook, Instagram, and Threads directly with BM or Non-BM modes.',
        },
      },
      {
        element: '[data-tour="social-add-app-btn"]',
        popover: {
          title: isVi ? 'Bước 1: Bấm "+ Thêm App MXH"' : 'Step 1: Click "+ Add Social App"',
          description: isVi
            ? '• Không có BM: Đăng nhập OAuth 1 chạm (nhanh 30 giây, chỉ cần nick Admin Fanpage).\n• Có BM: Dán System User Token (EAA...) thời hạn Không bao giờ để không lo hết hạn 60 ngày.\n• Mọi lỗi từ Meta đều được dịch sang tiếng Việt 2 dòng [Nguyên nhân] & [Cách khắc phục].'
            : 'Pick Non-BM 1-click OAuth or permanent BM System User Token, with 2-line diagnostic errors.',
          side: 'bottom',
          align: 'end',
        },
      },
      {
        element: 'aside a[href="/admin/ai-automation"]',
        popover: {
          title: isVi ? 'Bước 2: Chọn kênh và đăng bài tự động' : 'Step 2: Publish to Connected Channels',
          description: isVi
            ? 'Khi kênh đã hiện ĐÃ NỐI, quay lại "Tạo & Đăng bài" để tích chọn kênh đó khi viết bài AI hoặc đăng bài MXH.'
            : 'Return to Create & Publish to select your connected channels.',
          side: 'right',
        },
      },
    ];
  }

  if (pathname.startsWith('/admin/credits')) {
    return [
      {
        popover: {
          title: isVi ? '🧠 Hướng dẫn chi tiết: Cài đặt AI & Credit' : '🧠 Page Guide: Credits & AI Knowledge',
          description: isVi
            ? 'Nơi quản lý ngân sách Credit, chuẩn hóa phong cách viết và huấn luyện bộ não riêng cho website.'
            : 'Manage AI budget, editorial voice, and site-specific AI knowledge.',
        },
      },
      {
        element: '[data-tour="credits-subtabs"]',
        popover: {
          title: isVi ? 'Bước 1: 3 tab cấu hình cốt lõi' : 'Step 1: 3 Core Configuration Tabs',
          description: isVi
            ? '1. Ví Credit & Gói: Xem lịch sử tiêu thụ credit từng bài & nạp tự động qua VietQR PayOS.\n2. Giọng Văn & Quy Tắc: Cấu hình Persona, Tone, xưng hô, số từ, từ cấm & chính sách duyệt bài.\n3. Kho Kiến Thức AI: Nạp tài liệu Brand Voice, bài mẫu thắng lợi & kiểm thử ngữ cảnh AI nhận được.'
            : 'Switch between Credits & Plans, Voice & Rules, and Per-Site AI Knowledge Base.',
          side: 'bottom',
        },
      },
      {
        element: '[data-tour="ai-credit-pill"]',
        popover: {
          title: isVi ? 'Bước 2: Số dư Credit thời gian thực' : 'Step 2: Real-Time Credit Balance',
          description: isVi
            ? 'Mọi lệnh gọi AI lỗi (không sinh được bài/ảnh) đều được hoàn 0 credit tự động.'
            : 'Failed AI calls never deduct credits.',
          side: 'bottom',
          align: 'end',
        },
      },
    ];
  }

  if (pathname.startsWith('/admin/ai-chat')) {
    return [
      {
        popover: {
          title: isVi ? '🤖 Hướng dẫn chi tiết: Trợ lý AI & Cowork' : '🤖 Page Guide: AI Assistant & Cowork',
          description: isVi
            ? 'Trợ lý đa năng ngay trong CMS:\n• Tìm kiếm Internet thời gian thực có trích dẫn link.\n• Thao tác trực tiếp CMS (tạo bài nháp, thêm mã giảm giá, thống kê).\n• Tạo ảnh quảng cáo & dựng Video Remotion + xuất MP4 1080p có giọng đọc tiếng Việt (0 Token) dài 1–15 phút!'
            : 'Search the live web, execute CMS actions, generate images, and build 0-token Remotion + FFmpeg MP4 videos.',
        },
      },
      {
        element: 'main textarea, main input[type="text"]',
        popover: {
          title: isVi ? 'Thử gõ lệnh ngay tại đây' : 'Try Your First Prompt Here',
          description: isVi
            ? 'Ví dụ:\n• "Làm video hướng dẫn kết nối web tôi với Facebook từng bước"\n• "Làm video dài 3 phút review bàn chải đánh răng điện"\n• "Tìm các Store chưa có bài review và tạo 1 bài nháp"'
            : 'Try asking AI to build a tutorial video, review a product, or create a draft post.',
          side: 'top',
        },
      },
    ];
  }

  return buildFullSystemTour(isVi);
}

export default function AdminProductTour() {
  const pathname = usePathname() || '/admin';
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';

  const runTour = (mode: 'page' | 'full' = 'page') => {
    if (typeof window === 'undefined') return;
    const rawSteps = mode === 'full' ? buildFullSystemTour(isVi) : buildPageTour(pathname, isVi);
    const validSteps = rawSteps.filter((step) => {
      if (!step.element) return true;
      if (typeof step.element === 'string') {
        return Boolean(document.querySelector(step.element));
      }
      return true;
    });
    if (validSteps.length === 0) return;

    const drv = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      smoothScroll: true,
      overlayOpacity: 0.68,
      stagePadding: 8,
      stageRadius: 14,
      popoverClass: 'admin-tour-popover',
      nextBtnText: isVi ? 'Tiếp theo →' : 'Next →',
      prevBtnText: isVi ? '← Quay lại' : '← Back',
      doneBtnText: isVi ? 'Hoàn tất ✓' : 'Done ✓',
      progressText: isVi ? 'Bước {{current}} / {{total}}' : 'Step {{current}} of {{total}}',
      onDestroyed: () => {
        try {
          localStorage.setItem(TOUR_STORAGE_KEY, '1');
        } catch {}
      },
      steps: validSteps,
    });
    drv.drive();
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ mode?: 'page' | 'full'; overview?: boolean }>).detail;
      const mode: 'page' | 'full' = detail?.mode || (detail?.overview ? 'full' : 'page');
      runTour(mode);
    };
    window.addEventListener('admin:start-tour', handler);
    return () => window.removeEventListener('admin:start-tour', handler);
  }, [pathname, isVi]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (pathname !== '/admin' && pathname !== '/admin/dashboard') return;
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) === '1') return;
    } catch {
      return;
    }
    const timer = setTimeout(() => {
      runTour('full');
    }, 900);
    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}
