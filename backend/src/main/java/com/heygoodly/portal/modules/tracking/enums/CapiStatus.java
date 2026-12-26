package com.heygoodly.portal.modules.tracking.enums;

public enum CapiStatus {
    PENDING,
    SENT,
    FAILED,
    SKIPPED;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
