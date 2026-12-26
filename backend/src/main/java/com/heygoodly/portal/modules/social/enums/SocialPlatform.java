package com.heygoodly.portal.modules.social.enums;

import java.util.Locale;

public enum SocialPlatform {
    FACEBOOK("facebook"),
    INSTAGRAM("instagram"),
    INSTAGRAM_STANDALONE("instagram-standalone"),
    THREADS("threads"),
    TIKTOK("tiktok");

    private final String code;

    SocialPlatform(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    public boolean matches(String value) {
        return value != null && (code.equalsIgnoreCase(value.trim()) || name().equalsIgnoreCase(value.trim()));
    }

    public static String normalizeBucket(String platform) {
        String p = platform == null ? FACEBOOK.code : platform.trim().toLowerCase(Locale.ROOT);
        if (p.contains(INSTAGRAM.code)) return INSTAGRAM.code;
        if (p.contains("thread")) return THREADS.code;
        if (p.contains(TIKTOK.code)) return TIKTOK.code;
        return FACEBOOK.code;
    }
}
