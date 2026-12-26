package com.heygoodly.portal.modules.ai.enums;

public enum VideoRenderStatus {
    QUEUED,
    RENDERING,
    UPLOADING,
    COMPLETED,
    FAILED;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
