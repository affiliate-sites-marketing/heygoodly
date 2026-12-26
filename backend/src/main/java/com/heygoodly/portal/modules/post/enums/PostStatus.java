package com.heygoodly.portal.modules.post.enums;

public enum PostStatus {
    DRAFT,
    PUBLISHED,
    SCHEDULED,
    ARCHIVED;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
