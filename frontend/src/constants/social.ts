import {
  KnowledgeDocType,
  OfferTypeFilter,
  SocialPlatformCode,
  SocialReviseTarget,
  TikTokPostMode,
  TikTokPrivacyLevel,
  TrackingAdPlatform,
  TrackingPixelScope,
} from './enums';

export const CORE_SOCIAL_CONNECT_PLATFORMS = [
  { key: SocialPlatformCode.FACEBOOK, label: 'Facebook', activeCls: 'bg-blue-600 border-blue-600' },
  { key: SocialPlatformCode.INSTAGRAM_STANDALONE, label: 'Instagram', activeCls: 'bg-pink-600 border-pink-600' },
  { key: SocialPlatformCode.THREADS, label: 'Threads', activeCls: 'bg-zinc-900 border-zinc-900' },
  { key: SocialPlatformCode.TIKTOK, label: 'TikTok', activeCls: 'bg-cyan-700 border-cyan-700' },
] as const;

export const SOCIAL_TIMELINE_PLATFORMS = ['ALL', 'FB', 'IG', 'TH', 'TT'] as const;

export const TIKTOK_PUBLISH_MODE_OPTIONS = [
  {
    value: TikTokPrivacyLevel.SELF_ONLY,
    labelVi: 'Chỉ mình tôi (An toàn khi App chưa duyệt)',
    labelEn: 'Self Only (Safe for unaudited app)',
  },
  {
    value: TikTokPrivacyLevel.PUBLIC_TO_EVERYONE,
    labelVi: 'Công khai cho mọi người (App đã duyệt Audit)',
    labelEn: 'Public to Everyone (Audited App)',
  },
  {
    value: TikTokPostMode.MEDIA_UPLOAD,
    labelVi: 'Gửi vào Nháp TikTok (Inbox)',
    labelEn: 'Send to TikTok Drafts (Inbox)',
  },
] as const;

export const KNOWLEDGE_DOC_TYPE_OPTIONS = [
  {
    key: KnowledgeDocType.BRAND_VOICE,
    label: 'Giọng điệu thương hiệu (Brand Voice)',
    labelVi: 'Giọng điệu thương hiệu (Brand Voice)',
    labelEn: 'Brand Voice & Tone',
    shortVi: 'Giọng thương hiệu',
    shortEn: 'Brand Voice',
  },
  {
    key: KnowledgeDocType.EDITORIAL_POLICY,
    label: 'Quy chuẩn biên tập (Editorial Policy)',
    labelVi: 'Quy chuẩn biên tập (Editorial Policy)',
    labelEn: 'Editorial Policy',
    shortVi: 'Quy chuẩn biên tập',
    shortEn: 'Editorial Policy',
  },
  {
    key: KnowledgeDocType.NICHE_FACT,
    label: 'Kiến thức ngành / Sự thật (Niche Fact)',
    labelVi: 'Kiến thức ngành / Sự thật (Niche Fact)',
    labelEn: 'Niche Facts & Domain Knowledge',
    shortVi: 'Kiến thức ngành',
    shortEn: 'Niche Facts',
  },
  {
    key: KnowledgeDocType.WINNING_EXAMPLE,
    label: 'Bài viết mẫu chuẩn (Winning Example)',
    labelVi: 'Bài viết mẫu chuẩn (Winning Example)',
    labelEn: 'Winning Article Examples',
    shortVi: 'Bài viết mẫu',
    shortEn: 'Winning Examples',
  },
  {
    key: KnowledgeDocType.PRODUCT_GUIDE,
    label: 'Hướng dẫn sản phẩm / Offer',
    labelVi: 'Hướng dẫn sản phẩm / Offer',
    labelEn: 'Product & Offer Guide',
    shortVi: 'Hướng dẫn SP',
    shortEn: 'Product Guide',
  },
] as const;

export const TRACKING_CLICK_EVENT_OPTIONS = [
  { value: 'ViewContent', label: 'ViewContent (Khuyên dùng)' },
  { value: 'PageView', label: 'PageView (Xem trang)' },
  { value: 'InitiateCheckout', label: 'InitiateCheckout (Bấm mua)' },
] as const;

export const TRACKING_CONVERSION_EVENT_OPTIONS = [
  { value: 'Purchase', label: 'Purchase (Mua hàng)' },
  { value: 'Lead', label: 'Lead (Khách tiềm năng)' },
] as const;

export const SOCIAL_REVISE_TARGET_OPTIONS = [
  { value: SocialReviseTarget.CONTENT, labelVi: 'Sửa Content', labelEn: 'Content' },
  { value: SocialReviseTarget.IMAGE, labelVi: 'Sửa Ảnh', labelEn: 'Image' },
  { value: SocialReviseTarget.BOTH, labelVi: 'Cả Ảnh & Content', labelEn: 'Both' },
] as const;

export const TRACKING_PIXEL_PLATFORM_OPTIONS = [
  { value: TrackingAdPlatform.META, label: 'META (FB / IG / Threads)', activeCls: 'bg-[#1877F2] border-[#1877F2]' },
  { value: TrackingAdPlatform.TIKTOK, label: 'TIKTOK ADS (EAPI)', activeCls: 'bg-cyan-700 border-cyan-700' },
] as const;

export const TRACKING_PIXEL_SCOPE_OPTIONS = [
  { value: TrackingPixelScope.GLOBAL, labelVi: 'Toàn site (Dự phòng)', labelEn: 'Global (Fallback)' },
  { value: TrackingPixelScope.CATEGORY, labelVi: 'Theo Danh mục (Khuyên dùng)', labelEn: 'By Category (Recommended)' },
  { value: TrackingPixelScope.STORE, labelVi: 'Theo 1 Brand', labelEn: 'By Brand' },
] as const;

export const OFFER_TYPE_FILTER_OPTIONS = [
  OfferTypeFilter.ALL,
  OfferTypeFilter.COUPONS,
  OfferTypeFilter.DEALS,
] as const;

export const WRITING_RULE_LABELS_VI: Record<string, string> = {
  'AIDA Concise High-Converting Review': 'Review AIDA ngắn gọn, chốt đơn cao',
  'Who Is This Brand Best For?': 'Thương hiệu này phù hợp với ai?',
  '5 Reasons Worth Buying (or Skipping)': '5 lý do nên mua (hoặc nên bỏ qua)',
  'Honest Hands-On Brand Review': 'Đánh giá trải nghiệm thực tế chân thực',
  'Brand vs Top Competitors Breakdown': 'So sánh thương hiệu với đối thủ hàng đầu',
  'Complete Buying Guide & Best Sellers': 'Hướng dẫn mua hàng & Sản phẩm bán chạy',
};

export const SOCIAL_SCHEDULE_MODE_OPTIONS = [
  {
    value: 'QUEUE',
    labelVi: 'Hẹn lịch tự động (Chống trùng giờ)',
    labelEn: 'Auto-Queue (Anti-collision)',
  },
  {
    value: 'NOW',
    labelVi: 'Đăng ngay bài 1 + Hẹn lịch bài sau',
    labelEn: 'Publish 1st Now + Queue Rest',
  },
  {
    value: 'DRAFT',
    labelVi: 'Lưu nháp MXH (Chờ duyệt tay)',
    labelEn: 'Save Social Draft (Require Approval)',
  },
] as const;

export const SOCIAL_TONE_PRESET_OPTIONS = [
  { value: 'STORY', labelVi: 'Kể chuyện (Story)', labelEn: 'Storytelling' },
  { value: 'DEAL_ALERT', labelVi: 'Săn Deal / Sale', labelEn: 'Deal Alert' },
  { value: 'LISTICLE', labelVi: 'Tóm tắt Ưu/Nhược', labelEn: 'Pros/Cons List' },
  { value: 'QUESTION', labelVi: 'Câu hỏi tương tác', labelEn: 'Engagement Hook' },
] as const;

export const SOCIAL_PROVIDER_DIRECT_META = 'DIRECT_META' as const;

export const SOCIAL_CONNECTION_MODE = {
  BM_TOKEN: 'BM_TOKEN',
  OAUTH: 'OAUTH',
} as const;

export const SOCIAL_PORTAL_URLS = {
  META_DEVELOPERS_APPS: 'https://developers.facebook.com/apps',
  META_BUSINESS_SYSTEM_USERS: 'https://business.facebook.com/settings/system-users',
  INSTAGRAM_MANAGE_ACCESS: 'https://www.instagram.com/accounts/manage_access/',
  THREADS_ACCOUNT_SETTINGS: 'https://www.threads.net/settings/account',
  TIKTOK_DEVELOPERS_APPS: 'https://developers.tiktok.com/apps',
  X_DEVELOPER_PORTAL: 'https://developer.x.com/en/portal/dashboard',
  PINTEREST_DEVELOPERS_APPS: 'https://developers.pinterest.com/apps/',
} as const;
