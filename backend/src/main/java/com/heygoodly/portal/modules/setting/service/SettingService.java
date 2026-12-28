package com.heygoodly.portal.modules.setting.service;

import com.heygoodly.portal.modules.setting.entity.SystemSettingEntity;
import com.heygoodly.portal.modules.setting.repository.SystemSettingRepository;
import com.heygoodly.portal.modules.tracking.entity.AdPixelEntity;
import com.heygoodly.portal.modules.tracking.repository.AdPixelRepository;
import io.quarkus.cache.CacheInvalidateAll;
import io.quarkus.cache.CacheResult;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@ApplicationScoped
public class SettingService {

    public record SettingResponse(Map<String, String> settings) {}

    private static final Set<String> SECRET_KEY_FRAGMENTS = Set.of("secret", "password", "api_key", "token", "private", "telegram_", "ads_redirect_", "social_direct_");
    private static final Map<String, String> COUNTRY_TIMEZONES = Map.ofEntries(
            Map.entry("US", "America/New_York"),
            Map.entry("GB", "Europe/London"),
            Map.entry("CA", "America/Toronto"),
            Map.entry("FR", "Europe/Paris"),
            Map.entry("DE", "Europe/Berlin"),
            Map.entry("AU", "Australia/Sydney"),
            Map.entry("JP", "Asia/Tokyo"),
            Map.entry("KR", "Asia/Seoul"),
            Map.entry("SG", "Asia/Singapore"),
            Map.entry("VN", "Asia/Ho_Chi_Minh")
    );

    private final SystemSettingRepository settingRepo;
    private final GeoIpService geoIpService;
    private final AdPixelRepository adPixelRepo;

    @Inject
    public SettingService(SystemSettingRepository settingRepo, GeoIpService geoIpService, AdPixelRepository adPixelRepo) {
        this.settingRepo = settingRepo;
        this.geoIpService = geoIpService;
        this.adPixelRepo = adPixelRepo;
    }

    @CacheResult(cacheName = "public-settings")
    public SettingResponse getPublicSettings() {
        List<SystemSettingEntity> rows = settingRepo.listAll(Sort.by("settingKey"));
        Map<String, String> map = new LinkedHashMap<>();
        for (SystemSettingEntity row : rows) {
            if (row.settingKey == null) continue;
            String lower = row.settingKey.toLowerCase(Locale.ROOT);
            boolean isSecret = SECRET_KEY_FRAGMENTS.stream().anyMatch(lower::contains);
            if (!isSecret) {
                map.put(row.settingKey, row.settingValue != null ? row.settingValue : "");
            }
        }
        // Expose ONLY public Pixel IDs (never access tokens) from active S2S Pixels so the browser Pixel fires PageView automatically
        try {
            List<String> metaIds = adPixelRepo.listActiveByPlatform("META").stream()
                    .map(p -> p.pixelId != null ? p.pixelId.trim() : "")
                    .filter(s -> !s.isEmpty())
                    .distinct()
                    .toList();
            if (!metaIds.isEmpty()) {
                map.put("active_meta_pixel_ids", String.join(",", metaIds));
            }
            List<String> tiktokIds = adPixelRepo.listActiveByPlatform("TIKTOK").stream()
                    .map(p -> p.pixelId != null ? p.pixelId.trim() : "")
                    .filter(s -> !s.isEmpty())
                    .distinct()
                    .toList();
            if (!tiktokIds.isEmpty()) {
                map.put("active_tiktok_pixel_ids", String.join(",", tiktokIds));
            }
        } catch (Exception ignored) {
            // Non-blocking fallback
        }
        return new SettingResponse(map);
    }

    public SettingResponse getAllAdminSettings() {
        List<SystemSettingEntity> rows = settingRepo.listAll(Sort.by("settingKey"));
        Map<String, String> map = new LinkedHashMap<>();
        for (SystemSettingEntity row : rows) {
            map.put(row.settingKey, row.settingValue != null ? row.settingValue : "");
        }
        return new SettingResponse(map);
    }

    @Transactional
    @CacheInvalidateAll(cacheName = "public-settings")
    public SettingResponse updateAll(Map<String, String> settings) {
        if (settings != null) {
            Instant now = Instant.now();
            for (Map.Entry<String, String> entry : settings.entrySet()) {
                String key = entry.getKey();
                if (key == null || key.isBlank()) continue;
                SystemSettingEntity existing = settingRepo.findByKey(key.trim()).orElse(null);
                if (existing != null) {
                    existing.settingValue = entry.getValue();
                    existing.updatedAt = now;
                } else {
                    SystemSettingEntity s = new SystemSettingEntity();
                    s.settingKey = key.trim();
                    s.settingValue = entry.getValue();
                    s.createdAt = now;
                    s.updatedAt = now;
                    settingRepo.persist(s);
                }
            }
        }
        return getAllAdminSettings();
    }

    public Map<String, String> resolveGeo(String q, String cf, String vercel, String hdr, String clientIp) {
        String code = normalize(q);
        String source = "query";
        if (code.isEmpty()) {
            code = normalize(cf);
            source = "cloudflare";
        }
        if (code.isEmpty()) {
            code = normalize(vercel);
            if (code.isEmpty()) code = normalize(hdr);
            source = "header";
        }
        if (code.isEmpty() && clientIp != null && !clientIp.isBlank()) {
            Optional<String> mmdbCode = geoIpService.resolveCountryCode(clientIp.split(",")[0].trim());
            if (mmdbCode.isPresent()) {
                code = mmdbCode.get();
                source = "maxmind";
            }
        }
        if (code.isEmpty()) {
            code = "GLOBAL";
            source = "fallback";
        }
        Map<String, String> result = new LinkedHashMap<>();
        result.put("countryCode", code);
        result.put("timezone", COUNTRY_TIMEZONES.getOrDefault(code, "UTC"));
        result.put("source", source);
        return result;
    }

    private String normalize(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String clean = raw.trim().toUpperCase(Locale.ROOT);
        if (clean.length() != 2 || clean.equals("XX") || clean.equals("T1")) return "";
        return clean;
    }
}
