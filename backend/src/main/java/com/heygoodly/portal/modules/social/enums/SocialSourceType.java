package com.heygoodly.portal.modules.social.enums;

public enum SocialSourceType {
    MANUAL,
    POST,
    EVERGREEN;

    public static SocialSourceType fromString(String value, SocialSourceType fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }
}
