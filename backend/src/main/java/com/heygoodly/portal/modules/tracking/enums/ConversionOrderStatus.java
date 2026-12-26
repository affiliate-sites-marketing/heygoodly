package com.heygoodly.portal.modules.tracking.enums;

public enum ConversionOrderStatus {
    PENDING,
    APPROVED,
    PAID,
    REJECTED,
    REVERSED,
    DECLINED;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
