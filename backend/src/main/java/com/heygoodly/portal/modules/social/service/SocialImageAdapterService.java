package com.heygoodly.portal.modules.social.service;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * GraalVM Native-safe Social Media Adapter (zero java.awt / javax.imageio dependencies
 * so Quarkus Native binary stays ~40MB RAM without libawt/fontconfig).
 * Validates, deduplicates, and caps media URLs per platform.
 */
@ApplicationScoped
public class SocialImageAdapterService {

    private final int maxMediaPerPost;
    private final String fallbackCardUrl;

    @Inject
    public SocialImageAdapterService(
            @ConfigProperty(name = "app.social.max-media-per-post", defaultValue = "10") int maxMediaPerPost,
            @ConfigProperty(name = "app.social.fallback-card-url") Optional<String> fallbackCardUrl
    ) {
        this.maxMediaPerPost = Math.max(1, maxMediaPerPost);
        this.fallbackCardUrl = fallbackCardUrl.map(String::trim).orElse("");
    }

    public boolean requiresMedia(String platform) {
        if (platform == null) return false;
        String p = platform.toLowerCase(Locale.ROOT);
        return p.contains("instagram") || p.contains("pinterest") || p.contains("tiktok") || p.contains("youtube");
    }

    public List<String> adaptMediaForPlatform(String platform, List<String> sourceUrls, String headline) {
        List<String> cleaned = new ArrayList<>();
        if (sourceUrls != null) {
            for (String srcUrl : sourceUrls) {
                if (srcUrl == null || srcUrl.isBlank()) continue;
                String trimmed = srcUrl.trim();
                if (!cleaned.contains(trimmed)) {
                    cleaned.add(trimmed);
                }
                if (cleaned.size() >= maxMediaPerPost) break;
            }
        }
        if (cleaned.isEmpty() && requiresMedia(platform)) {
            String fallback = generateTextCardForPlatform(platform, headline);
            if (fallback != null && !fallback.isBlank()) {
                cleaned.add(fallback);
            }
        }
        return cleaned;
    }

    /**
     * Returns configured fallback media URL (via env SOCIAL_FALLBACK_CARD_URL) when a media-required
     * platform is invoked without media. Kept zero-AWT for GraalVM Native compatibility.
     */
    public String generateTextCardForPlatform(String platform, String headline) {
        return !fallbackCardUrl.isBlank() ? fallbackCardUrl : null;
    }
}
