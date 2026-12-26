package com.heygoodly.portal.modules.tracking.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.UrlUtils;
import com.heygoodly.portal.modules.setting.entity.SystemSettingEntity;
import com.heygoodly.portal.modules.setting.repository.SystemSettingRepository;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.net.URI;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@ApplicationScoped
public class AdsRedirectLinkService {

    private static final Logger LOG = Logger.getLogger(AdsRedirectLinkService.class);
    public static final String SETTING_KEY = "ads_redirect_links";
    private static final int MAX_LINKS = 500;

    @RegisterForReflection
    public record AdsRedirectLinkDto(
            String id,
            String slug,
            String name,
            String targetUrl,
            String mode,
            String platform,
            String utmCampaign,
            String utmContent,
            Long categoryId,
            String categoryName,
            long clicks,
            String createdAt
    ) {}

    @RegisterForReflection
    public record CreateRedirectLinkRequest(
            String targetUrl,
            String name,
            String slug,
            String mode,
            String platform,
            String utmCampaign,
            String utmContent,
            Long categoryId,
            String categoryName
    ) {}

    private final SystemSettingRepository settingRepo;
    private final ObjectMapper objectMapper;

    @Inject
    public AdsRedirectLinkService(SystemSettingRepository settingRepo, ObjectMapper objectMapper) {
        this.settingRepo = settingRepo;
        this.objectMapper = objectMapper;
    }

    public List<AdsRedirectLinkDto> listLinks() {
        return readLinks();
    }

    @Transactional
    public AdsRedirectLinkDto createLink(CreateRedirectLinkRequest req) {
        if (req == null || req.targetUrl() == null || req.targetUrl().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_TARGET_URL", "Please enter a Brand / Affiliate URL");
        }
        String normalizedUrl = UrlUtils.normalizeExternalUrl(req.targetUrl().trim());
        if (normalizedUrl == null || normalizedUrl.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_TARGET_URL", "Invalid destination URL");
        }

        List<AdsRedirectLinkDto> links = new ArrayList<>(readLinks());
        if (links.size() >= MAX_LINKS) {
            throw new AppException(Response.Status.BAD_REQUEST, "LIMIT_REACHED", "Maximum " + MAX_LINKS + " redirect links reached");
        }

        String hostLabel = extractHostLabel(normalizedUrl);
        String name = (req.name() != null && !req.name().isBlank()) ? req.name().trim() : hostLabel;
        String baseSlug = slugify((req.slug() != null && !req.slug().isBlank()) ? req.slug() : name);
        if (baseSlug.isBlank()) {
            baseSlug = "deal";
        }
        String uniqueSlug = ensureUniqueSlug(baseSlug, links);

        String mode = "instant".equalsIgnoreCase(req.mode()) ? "instant" : "bridge";
        String platform = normalizePlatform(req.platform());
        String utmCampaign = req.utmCampaign() != null ? req.utmCampaign().trim() : "";
        String utmContent = req.utmContent() != null ? req.utmContent().trim() : "";

        AdsRedirectLinkDto created = new AdsRedirectLinkDto(
                UUID.randomUUID().toString().replace("-", "").substring(0, 12),
                uniqueSlug,
                name,
                normalizedUrl,
                mode,
                platform,
                utmCampaign,
                utmContent,
                req.categoryId(),
                req.categoryName() != null ? req.categoryName().trim() : "",
                0L,
                Instant.now().toString()
        );

        links.add(0, created);
        saveLinks(links);
        return created;
    }

    @Transactional
    public AdsRedirectLinkDto updateLink(String id, CreateRedirectLinkRequest req) {
        if (id == null || id.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_ID", "Link ID is required");
        }
        if (req == null || req.targetUrl() == null || req.targetUrl().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_TARGET_URL", "Please enter a Brand / Affiliate URL");
        }
        String normalizedUrl = UrlUtils.normalizeExternalUrl(req.targetUrl().trim());
        if (normalizedUrl == null || normalizedUrl.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_TARGET_URL", "Invalid destination URL");
        }

        List<AdsRedirectLinkDto> links = new ArrayList<>(readLinks());
        int idx = -1;
        for (int i = 0; i < links.size(); i++) {
            if (id.equals(links.get(i).id())) {
                idx = i;
                break;
            }
        }
        if (idx < 0) {
            throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Redirect link not found");
        }

        AdsRedirectLinkDto existing = links.get(idx);
        String hostLabel = extractHostLabel(normalizedUrl);
        String name = (req.name() != null && !req.name().isBlank()) ? req.name().trim() : hostLabel;
        String requestedSlug = (req.slug() != null && !req.slug().isBlank()) ? slugify(req.slug()) : existing.slug();
        String finalSlug = requestedSlug.equalsIgnoreCase(existing.slug())
                ? existing.slug()
                : ensureUniqueSlug(requestedSlug.isBlank() ? "deal" : requestedSlug, links);

        String mode = "instant".equalsIgnoreCase(req.mode()) ? "instant" : "bridge";
        String platform = normalizePlatform(req.platform());
        String utmCampaign = req.utmCampaign() != null ? req.utmCampaign().trim() : "";
        String utmContent = req.utmContent() != null ? req.utmContent().trim() : "";

        AdsRedirectLinkDto updated = new AdsRedirectLinkDto(
                existing.id(),
                finalSlug,
                name,
                normalizedUrl,
                mode,
                platform,
                utmCampaign,
                utmContent,
                req.categoryId(),
                req.categoryName() != null ? req.categoryName().trim() : "",
                existing.clicks(),
                existing.createdAt()
        );
        links.set(idx, updated);
        saveLinks(links);
        return updated;
    }

    @Transactional
    public void deleteLink(String id) {
        if (id == null || id.isBlank()) return;
        List<AdsRedirectLinkDto> links = new ArrayList<>(readLinks());
        boolean removed = links.removeIf(l -> id.equals(l.id()));
        if (removed) {
            saveLinks(links);
        }
    }

    @Transactional
    public Optional<AdsRedirectLinkDto> findBySlugAndIncrementClick(String slug) {
        if (slug == null || slug.isBlank()) return Optional.empty();
        String target = slug.trim().toLowerCase(Locale.ROOT);
        List<AdsRedirectLinkDto> links = new ArrayList<>(readLinks());
        for (int i = 0; i < links.size(); i++) {
            AdsRedirectLinkDto item = links.get(i);
            if (item.slug() != null && item.slug().equalsIgnoreCase(target)) {
                AdsRedirectLinkDto updated = new AdsRedirectLinkDto(
                        item.id(),
                        item.slug(),
                        item.name(),
                        item.targetUrl(),
                        item.mode(),
                        item.platform(),
                        item.utmCampaign(),
                        item.utmContent(),
                        item.categoryId(),
                        item.categoryName(),
                        item.clicks() + 1L,
                        item.createdAt()
                );
                links.set(i, updated);
                saveLinks(links);
                return Optional.of(updated);
            }
        }
        return Optional.empty();
    }

    private List<AdsRedirectLinkDto> readLinks() {
        try {
            Optional<SystemSettingEntity> opt = settingRepo.findByKey(SETTING_KEY);
            if (opt.isEmpty() || opt.get().settingValue == null || opt.get().settingValue.isBlank()) {
                return List.of();
            }
            List<AdsRedirectLinkDto> parsed = objectMapper.readValue(
                    opt.get().settingValue,
                    new TypeReference<List<AdsRedirectLinkDto>>() {}
            );
            return parsed != null ? parsed : List.of();
        } catch (Exception e) {
            LOG.warnf("Failed to parse ads_redirect_links setting: %s", e.getMessage());
            return List.of();
        }
    }

    private void saveLinks(List<AdsRedirectLinkDto> links) {
        try {
            String json = objectMapper.writeValueAsString(links);
            Instant now = Instant.now();
            SystemSettingEntity existing = settingRepo.findByKey(SETTING_KEY).orElse(null);
            if (existing != null) {
                existing.settingValue = json;
                existing.updatedAt = now;
            } else {
                SystemSettingEntity s = new SystemSettingEntity();
                s.settingKey = SETTING_KEY;
                s.settingValue = json;
                s.createdAt = now;
                s.updatedAt = now;
                settingRepo.persist(s);
            }
        } catch (Exception e) {
            throw new AppException(Response.Status.INTERNAL_SERVER_ERROR, "SAVE_REDIRECT_FAILED", "Could not save redirect link");
        }
    }

    private static String ensureUniqueSlug(String baseSlug, List<AdsRedirectLinkDto> existing) {
        boolean exists = existing.stream().anyMatch(l -> baseSlug.equalsIgnoreCase(l.slug()));
        if (!exists) return baseSlug;
        for (int i = 0; i < 10; i++) {
            String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 4);
            String candidate = baseSlug + "-" + suffix;
            if (existing.stream().noneMatch(l -> candidate.equalsIgnoreCase(l.slug()))) {
                return candidate;
            }
        }
        return baseSlug + "-" + System.currentTimeMillis();
    }

    private static String extractHostLabel(String url) {
        try {
            String host = URI.create(url).getHost();
            if (host != null && !host.isBlank()) {
                String clean = host.toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
                int dot = clean.indexOf('.');
                return dot > 0 ? clean.substring(0, dot) : clean;
            }
        } catch (Exception ignored) {
            // fallback below
        }
        return "brand-link";
    }

    private static String slugify(String raw) {
        if (raw == null) return "";
        String cleaned = raw.trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (cleaned.length() > 48) {
            cleaned = cleaned.substring(0, 48).replaceAll("-+$", "");
        }
        return cleaned;
    }

    private static String normalizePlatform(String raw) {
        if (raw == null) return "meta";
        String p = raw.trim().toLowerCase(Locale.ROOT);
        if ("tiktok".equals(p) || "google".equals(p)) return p;
        return "meta";
    }
}
