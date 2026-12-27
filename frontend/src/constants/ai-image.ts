export type AiImageSize = '1024x1024' | '1536x1024' | '1024x1536';

export const AI_IMAGE_SIZE_OPTIONS: { value: AiImageSize; label: string; desc: string }[] = [
  { value: '1024x1024', label: 'Vuông 1:1', desc: '1024×1024 · FB / IG / Threads' },
  { value: '1536x1024', label: 'Ngang 3:2', desc: '1536×1024 · Ảnh bìa Blog / Link FB' },
  { value: '1024x1536', label: 'Dọc 2:3', desc: '1024×1536 · IG Dọc / Story / TikTok' },
];

export const AI_IMAGE_STYLE_OPTIONS = [
  { value: 'AD_DESIGN', label: '🎨 Thiết kế Quảng cáo (Ad Poster)' },
  { value: 'EDITORIAL', label: 'Editorial Lifestyle' },
  { value: 'PRODUCT_STUDIO', label: 'Studio Sản phẩm' },
  { value: 'DEAL_BANNER', label: 'Banner Deal' },
  { value: 'MINIMAL', label: 'Tối giản hiện đại' },
] as const;

export const AI_IMAGE_MOOD_OPTIONS = [
  { value: 'BRIGHT', label: 'Sáng tự nhiên' },
  { value: 'WARM', label: 'Ấm áp sang trọng' },
  { value: 'TECH', label: 'Sắc nét hiện đại' },
  { value: 'PASTEL', label: 'Pastel nhẹ nhàng' },
] as const;

export const AD_POSTER_ACCENT_PRESETS = [
  '#EA580C',
  '#DC2626',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
] as const;

export const AI_AUTOMATION_STORAGE_KEY = 'ai_automation_defaults_v1';
export const AI_IMAGE_STYLE_PREF_KEY = 'ai_image_style_pref_v1';
export const SOCIAL_MEDIA_TRAY_STORAGE_KEY = 'social_media_tray_v1';
