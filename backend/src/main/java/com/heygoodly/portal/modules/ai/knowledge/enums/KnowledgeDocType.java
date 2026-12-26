package com.heygoodly.portal.modules.ai.knowledge.enums;

public enum KnowledgeDocType {
    BRAND_VOICE,
    EDITORIAL_POLICY,
    NICHE_FACT,
    WINNING_EXAMPLE,
    PRODUCT_GUIDE;

    public boolean matches(String value) {
        return value != null && name().equalsIgnoreCase(value.trim());
    }
}
