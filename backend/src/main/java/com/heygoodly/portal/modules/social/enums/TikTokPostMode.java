package com.heygoodly.portal.modules.social.enums;

public enum TikTokPostMode {
    DIRECT_POST,
    MEDIA_UPLOAD;

    public static TikTokPostMode fromOrDefault(Object raw, TikTokPostMode fallback) {
        if (raw instanceof String s && MEDIA_UPLOAD.name().equalsIgnoreCase(s.trim())) {
            return MEDIA_UPLOAD;
        }
        return fallback;
    }
}
