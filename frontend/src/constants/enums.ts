/**
 * Centralized Domain Enums & Constants for Next.js Admin & Client.
 * Mirrors Quarkus Backend enums 1:1 to eliminate raw magic strings.
 */

export enum SocialPlatformCode {
  FACEBOOK = 'facebook',
  INSTAGRAM = 'instagram',
  INSTAGRAM_STANDALONE = 'instagram-standalone',
  THREADS = 'threads',
  TIKTOK = 'tiktok',
}

export enum TikTokPrivacyLevel {
  SELF_ONLY = 'SELF_ONLY',
  PUBLIC_TO_EVERYONE = 'PUBLIC_TO_EVERYONE',
  MUTUAL_FOLLOW_FRIENDS = 'MUTUAL_FOLLOW_FRIENDS',
  FOLLOWER_OF_CREATOR = 'FOLLOWER_OF_CREATOR',
}

export enum TikTokPostMode {
  DIRECT_POST = 'DIRECT_POST',
  MEDIA_UPLOAD = 'MEDIA_UPLOAD',
}

export enum WebPostStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum AiJobStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  PAUSED_OUT_OF_CREDITS = 'PAUSED_OUT_OF_CREDITS',
  NEEDS_MANUAL_INPUT = 'NEEDS_MANUAL_INPUT',
  INSUFFICIENT_CREDITS = 'INSUFFICIENT_CREDITS',
}

export enum ConversionOrderStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  PAID = 'PAID',
  REJECTED = 'REJECTED',
  REVERSED = 'REVERSED',
  DECLINED = 'DECLINED',
}

export enum CapiStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
}

export enum TrackingPixelScope {
  GLOBAL = 'GLOBAL',
  CATEGORY = 'CATEGORY',
  STORE = 'STORE',
}

export enum TrackingAdPlatform {
  META = 'META',
  TIKTOK = 'TIKTOK',
}

export enum KnowledgeDocType {
  BRAND_VOICE = 'BRAND_VOICE',
  EDITORIAL_POLICY = 'EDITORIAL_POLICY',
  NICHE_FACT = 'NICHE_FACT',
  WINNING_EXAMPLE = 'WINNING_EXAMPLE',
  PRODUCT_GUIDE = 'PRODUCT_GUIDE',
}

export enum SocialPostLifecycleStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  PUBLISHED = 'PUBLISHED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

export enum SocialChannelStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  EXPIRED = 'EXPIRED',
  DISCONNECTED = 'DISCONNECTED',
}

export enum SocialReviseTarget {
  CONTENT = 'CONTENT',
  IMAGE = 'IMAGE',
  BOTH = 'BOTH',
}

export enum OfferTypeFilter {
  ALL = 'ALL',
  COUPONS = 'COUPONS',
  DEALS = 'DEALS',
}

export const AI_JOB_ERROR_STATUSES: readonly string[] = [
  AiJobStatus.FAILED,
  AiJobStatus.PAUSED_OUT_OF_CREDITS,
  AiJobStatus.NEEDS_MANUAL_INPUT,
];
