package com.heygoodly.portal.modules.social.enums;

import java.util.Locale;

public enum TikTokPrivacyLevel {
    SELF_ONLY,
    PUBLIC_TO_EVERYONE,
    MUTUAL_FOLLOW_FRIENDS,
    FOLLOWER_OF_CREATOR;

    public static TikTokPrivacyLevel fromOrDefault(Object raw, TikTokPrivacyLevel fallback) {
        if (raw instanceof String s && !s.isBlank()) {
            String up = s.trim().toUpperCase(Locale.ROOT);
            for (TikTokPrivacyLevel v : values()) {
                if (v.name().equals(up)) return v;
            }
        }
        return fallback;
    }
}
