package com.heygoodly.portal.modules.social.enums;

public enum SocialPublishMode {
    NOW,
    QUEUE,
    SCHEDULE,
    DRAFT;

    public static SocialPublishMode fromString(String value, SocialPublishMode fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
