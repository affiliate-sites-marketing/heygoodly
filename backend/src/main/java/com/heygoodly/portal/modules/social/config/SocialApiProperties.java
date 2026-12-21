package com.heygoodly.portal.modules.social.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;

/**
 * Clean externalized endpoints for all 6 Direct Social APIs
 * (Facebook, Instagram, Threads, TikTok, X, Pinterest).
 * GraalVM Native-safe and 100% env-overridable (e.g. switch Pinterest Sandbox vs Prod or bump Meta Graph version without code changes).
 */
@ConfigMapping(prefix = "app.social.api")
public interface SocialApiProperties {

    @WithDefault("v22.0")
    String metaGraphVersion();

    @WithDefault("https://www.facebook.com")
    String facebookOauthUrl();

    @WithDefault("https://graph.facebook.com")
    String facebookGraphUrl();

    @WithDefault("https://www.instagram.com/oauth/authorize")
    String instagramOauthUrl();

    @WithDefault("https://api.instagram.com/oauth/access_token")
    String instagramTokenUrl();

    @WithDefault("https://graph.instagram.com")
    String instagramGraphUrl();

    @WithDefault("https://www.threads.com/oauth/authorize")
    String threadsOauthUrl();

    @WithDefault("https://graph.threads.net")
    String threadsGraphUrl();

    @WithDefault("https://www.tiktok.com/v2/auth/authorize/")
    String tiktokOauthUrl();

    @WithDefault("https://open.tiktokapis.com/v2")
    String tiktokApiUrl();

    @WithDefault("https://x.com/i/oauth2/authorize")
    String xOauthUrl();

    @WithDefault("https://api.x.com/2")
    String xApiUrl();

    @WithDefault("https://www.pinterest.com/oauth/")
    String pinterestOauthUrl();

    @WithDefault("https://api.pinterest.com/v5")
    String pinterestApiUrl();

    default String fbGraphVersioned() {
        return trimSlash(facebookGraphUrl()) + "/" + metaGraphVersion();
    }

    default String igGraphVersioned() {
        return trimSlash(instagramGraphUrl()) + "/" + metaGraphVersion();
    }

    default String threadsGraphV1() {
        return trimSlash(threadsGraphUrl()) + "/v1.0";
    }

    default String tiktokApi() {
        return trimSlash(tiktokApiUrl());
    }

    default String xApi() {
        return trimSlash(xApiUrl());
    }

    default String pinterestApi() {
        return trimSlash(pinterestApiUrl());
    }

    private static String trimSlash(String url) {
        return url == null ? "" : url.replaceAll("/+$", "");
    }
}
