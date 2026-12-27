package com.heygoodly.portal.common.constants;

/**
 * Centralized backend constants & enums for AI automation pipeline, image fallback sources,
 * action tags, and social platformSettings keys (zero magic strings across services).
 */
public final class AiPipelineConstants {

    private AiPipelineConstants() {
    }

    public enum ImageSource {
        AI_GENERATED,
        AFFILIATE_OR_SOURCE,
        MINIO_BRAND,
        MINIO_STORE,
        MINIO_FALLBACK_TAG,
        LEGACY_CRAWL,
        NONE
    }

    public static final class PipelineConfigKeys {
        private PipelineConfigKeys() {}
        public static final String AUTO_IMAGE_FALLBACK = "autoImageFallback";
        public static final String DEFAULT_IMAGE_STYLE = "defaultImageStyle";
        public static final String DEFAULT_IMAGE_MOOD = "defaultImageMood";
    }

    public static final class AiActionTags {
        private AiActionTags() {}
        public static final String IMAGE_GENERATOR = "image_generator";
        public static final String IMAGE_PROMPT_ENHANCER = "image_prompt_enhancer";
        public static final String SEO_KEYWORD_SUGGEST = "seo_keyword_suggest";
        public static final String FALLBACK_MEDIA_TAG = "fallback";
    }

    public static final class SocialSettingsKeys {
        private SocialSettingsKeys() {}
        public static final String PROVIDER = "_provider";
        public static final String CONNECTION_MODE = "_connectionMode";
        public static final String BM_LABEL = "_bmLabel";
        public static final String DIRECT_APP_ID = "_directAppId";
        public static final String ENC_TOKEN = "_encToken";
        public static final String ENC_REFRESH_TOKEN = "_encRefreshToken";
        public static final String IG_STANDALONE = "_igStandalone";
        public static final String PINTEREST_BOARD_ID = "_pinterestBoardId";
        public static final String TOKEN_UPDATED_AT = "_tokenUpdatedAt";
        public static final String MODE_BM_TOKEN = "BM_TOKEN";
    }
}
