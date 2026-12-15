package com.heygoodly.portal.modules.social.enums;

public enum SocialPostStatus {
    DRAFT,
    SCHEDULED,
    PUBLISHED,
    PARTIAL,
    FAILED;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
