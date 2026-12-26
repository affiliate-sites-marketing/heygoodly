package com.heygoodly.portal.modules.ai.enums;

import java.util.Locale;

public enum ImageVisualPreset {
    PRODUCT_STUDIO("authentic tabletop studio product photography, clean foreground subject, realistic reflections"),
    DEAL_BANNER("clean modern editorial promotional layout, balanced negative space, crisp visual hierarchy"),
    MINIMAL("minimalist Scandinavian aesthetic photography, uncluttered neutral background, crisp focal subject");

    private final String prompt;

    ImageVisualPreset(String prompt) {
        this.prompt = prompt;
    }

    public String prompt() {
        return prompt;
    }

    public static ImageVisualPreset fromString(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }
}
