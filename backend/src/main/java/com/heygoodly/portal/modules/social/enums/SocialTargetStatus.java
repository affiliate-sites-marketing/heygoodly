package com.heygoodly.portal.modules.social.enums;

public enum SocialTargetStatus {
    PENDING,
    SCHEDULED,
    PUBLISHED,
    FAILED;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
