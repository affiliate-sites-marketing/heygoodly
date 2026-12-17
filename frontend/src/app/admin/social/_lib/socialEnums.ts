export enum SocialTab {
  OVERVIEW = 'overview',
  COMPOSE = 'compose',
  QUEUE = 'queue',
  SETTINGS = 'settings',
}

export enum SocialChannelStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  EXPIRED = 'EXPIRED',
  DISCONNECTED = 'DISCONNECTED',
}

export enum SocialPostStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  PUBLISHED = 'PUBLISHED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

export enum SocialTargetStatus {
  PENDING = 'PENDING',
  SCHEDULED = 'SCHEDULED',
  PUBLISHED = 'PUBLISHED',
  FAILED = 'FAILED',
}

export enum SocialPublishMode {
  NOW = 'NOW',
  QUEUE = 'QUEUE',
  SCHEDULE = 'SCHEDULE',
  DRAFT = 'DRAFT',
}

export enum SocialMediaType {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
}

export enum SocialSourceType {
  MANUAL = 'MANUAL',
  POST = 'POST',
  EVERGREEN = 'EVERGREEN',
}

export enum SocialTonePreset {
  STORY = 'STORY',
  DEAL_ALERT = 'DEAL_ALERT',
  REVIEW_HONEST = 'REVIEW_HONEST',
}

export enum ChannelFilterMode {
  ALL = 'all',
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export const DEFAULT_QUEUE_SLOTS = ['09:00', '13:00', '20:00'];
export const DEFAULT_EVERGREEN_DAYS = Number(process.env.NEXT_PUBLIC_SOCIAL_DEFAULT_EVERGREEN_DAYS || 21);
export const DEFAULT_FIRST_COMMENT_DELAY_MIN = Number(process.env.NEXT_PUBLIC_SOCIAL_FIRST_COMMENT_DELAY_MIN || 2);
export const MAX_MEDIA_PER_POST = Number(process.env.NEXT_PUBLIC_SOCIAL_MAX_MEDIA_PER_POST || 10);

export const MEDIA_REQUIRED_PLATFORMS: readonly string[] = [
  'instagram',
  'pinterest',
  'tiktok',
  'youtube',
];

export function isMediaRequiredPlatform(platform: string): boolean {
  const p = (platform || '').toLowerCase();
  return MEDIA_REQUIRED_PLATFORMS.some((req) => p.includes(req));
}
