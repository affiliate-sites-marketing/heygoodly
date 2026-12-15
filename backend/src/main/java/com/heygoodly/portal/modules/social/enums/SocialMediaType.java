package com.heygoodly.portal.modules.social.enums;

public enum SocialMediaType {
    IMAGE,
    VIDEO;

    public static SocialMediaType fromString(String value, SocialMediaType fallback) {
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
