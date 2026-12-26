package com.heygoodly.portal.modules.ai.automation.enums;

public enum AiJobStatus {
    PENDING,
    RUNNING,
    COMPLETED,
    FAILED,
    PAUSED_OUT_OF_CREDITS,
    NEEDS_MANUAL_INPUT;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
