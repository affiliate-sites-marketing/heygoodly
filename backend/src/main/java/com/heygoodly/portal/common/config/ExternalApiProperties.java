package com.heygoodly.portal.common.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;

/**
 * Centralized external API endpoints configured via application.yaml (app.external-api.*).
 * Eliminates hardcoded third-party URLs across backend services.
 */
@ConfigMapping(prefix = "app.external-api")
public interface ExternalApiProperties {

    @WithDefault("https://api.telegram.org")
    String telegramApiBase();

    @WithDefault("https://docs.google.com/spreadsheets")
    String googleSheetsBase();

    @WithDefault("https://www.google.com/s2/favicons")
    String googleFaviconUrl();

    @WithDefault("https://graph.facebook.com/v22.0")
    String metaCapiBase();

    @WithDefault("https://business-api.tiktok.com/open_api/v1.3/event/track/")
    String tiktokEapiUrl();

    @WithDefault("https://www.facebook.com")
    String facebookPublicBase();

    @WithDefault("https://x.com")
    String xPublicBase();

    @WithDefault("https://www.pinterest.com")
    String pinterestPublicBase();

    default String clean(String url) {
        return url == null ? "" : url.trim().replaceAll("/+$", "");
    }
}
