package com.heygoodly.portal.modules.ai.enums;

import java.util.Locale;

public enum ImagePaletteStyle {
    WARM(
            "warm high-contrast dark luxury palette with amber-orange accents",
            "warm golden-hour sunlight, inviting luxury tones"
    ),
    TECH(
            "sleek high-contrast dark studio palette with crisp neon/cobalt accents",
            "crisp studio daylight, sharp contrast, sleek modern tones"
    ),
    PASTEL(
            "clean modern light editorial ad palette with soft accent badges",
            "soft airy pastel daylight, gentle diffused shadows"
    );

    private final String adPalettePrompt;
    private final String lightingPrompt;

    ImagePaletteStyle(String adPalettePrompt, String lightingPrompt) {
        this.adPalettePrompt = adPalettePrompt;
        this.lightingPrompt = lightingPrompt;
    }

    public String adPalettePrompt() {
        return adPalettePrompt;
    }

    public String lightingPrompt() {
        return lightingPrompt;
    }

    public static ImagePaletteStyle fromString(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }
}
