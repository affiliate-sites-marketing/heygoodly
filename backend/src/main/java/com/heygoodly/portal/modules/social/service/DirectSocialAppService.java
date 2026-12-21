package com.heygoodly.portal.modules.social.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.setting.entity.SystemSettingEntity;
import com.heygoodly.portal.modules.setting.repository.SystemSettingRepository;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * Multi-App Direct Social Registry stored encrypted in system_settings (zero DB migration).
 * Allows each portal site to manage unlimited Facebook / Instagram Standalone (and future Threads/TikTok) Apps live on UI.
 */
@ApplicationScoped
public class DirectSocialAppService {

    private static final Logger LOG = Logger.getLogger(DirectSocialAppService.class);
    public static final String SETTING_KEY = "social_direct_apps";

    @RegisterForReflection
    public record StoredDirectApp(
            String id,
            String name,
            String platform, // facebook | instagram-standalone | threads | tiktok | x | pinterest
            String appId,
            String encryptedAppSecret,
            String configId, // Optional Meta Unified Login configuration ID (2026+)
            boolean active,
            String createdAt
    ) {}

    @RegisterForReflection
    public record DirectAppViewDto(
            String id,
            String name,
            String platform,
            String appId,
            String configId,
            boolean hasSecret,
            boolean active,
            String createdAt
    ) {}

    @RegisterForReflection
    public record SaveDirectAppRequest(
            String id,
            String name,
            String platform,
            String appId,
            String appSecret,
            String configId
    ) {}

    private final SystemSettingRepository settingRepo;
    private final SocialChannelRepository channelRepo;
    private final ObjectMapper objectMapper;
    private final SocialTokenCrypto crypto;

    @Inject
    public DirectSocialAppService(
            SystemSettingRepository settingRepo,
            SocialChannelRepository channelRepo,
            ObjectMapper objectMapper,
            SocialTokenCrypto crypto
    ) {
        this.settingRepo = settingRepo;
        this.channelRepo = channelRepo;
        this.objectMapper = objectMapper;
        this.crypto = crypto;
    }

    public List<DirectAppViewDto> listApps() {
        return readStored().stream().map(this::toView).toList();
    }

    public Optional<StoredDirectApp> findById(String id) {
        if (id == null || id.isBlank()) return Optional.empty();
        return readStored().stream().filter(a -> id.equals(a.id())).findFirst();
    }

    public String decryptSecret(StoredDirectApp app) {
        if (app == null || app.encryptedAppSecret() == null) return "";
        return crypto.decrypt(app.encryptedAppSecret());
    }

    @Transactional
    public DirectAppViewDto saveApp(SaveDirectAppRequest req) {
        if (req == null || req.appId() == null || req.appId().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "APP_ID_REQUIRED", "Vui lòng nhập App ID.");
        }
        String platform = normalizePlatform(req.platform());
        String appId = req.appId().trim();
        String configId = req.configId() != null ? req.configId().trim() : "";
        String name = (req.name() != null && !req.name().isBlank())
                ? req.name().trim()
                : platformPrefix(platform) + appId.substring(0, Math.min(6, appId.length()));

        List<StoredDirectApp> list = new ArrayList<>(readStored());
        for (StoredDirectApp existing : list) {
            boolean sameRecord = req.id() != null && !req.id().isBlank() && req.id().equals(existing.id());
            if (!sameRecord && existing.appId() != null && existing.appId().trim().equalsIgnoreCase(appId)) {
                throw new AppException(Response.Status.CONFLICT, "DUPLICATE_APP_ID",
                        "App ID \"" + appId + "\" đã tồn tại (" + existing.name() + "). Vui lòng không thêm trùng App ID!");
            }
        }
        if (req.id() != null && !req.id().isBlank()) {
            for (int i = 0; i < list.size(); i++) {
                StoredDirectApp cur = list.get(i);
                if (req.id().equals(cur.id())) {
                    String encSecret = (req.appSecret() != null && !req.appSecret().isBlank())
                            ? crypto.encrypt(req.appSecret().trim())
                            : cur.encryptedAppSecret();
                    if (encSecret == null || encSecret.isBlank()) {
                        throw new AppException(Response.Status.BAD_REQUEST, "APP_SECRET_REQUIRED", "Vui lòng nhập App Secret.");
                    }
                    StoredDirectApp updated = new StoredDirectApp(
                            cur.id(), name, platform, appId, encSecret,
                            !configId.isBlank() ? configId : cur.configId(),
                            true, cur.createdAt()
                    );
                    list.set(i, updated);
                    writeStored(list);
                    return toView(updated);
                }
            }
        }

        if (req.appSecret() == null || req.appSecret().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "APP_SECRET_REQUIRED", "Vui lòng nhập App Secret.");
        }
        StoredDirectApp created = new StoredDirectApp(
                "dapp_" + UUID.randomUUID().toString().replace("-", "").substring(0, 10),
                name,
                platform,
                appId,
                crypto.encrypt(req.appSecret().trim()),
                configId.isBlank() ? null : configId,
                true,
                Instant.now().toString()
        );
        list.add(0, created);
        writeStored(list);
        return toView(created);
    }

    @Transactional
    public void deleteApp(String id) {
        if (id == null || id.isBlank()) return;
        List<StoredDirectApp> list = new ArrayList<>(readStored());
        if (list.removeIf(a -> id.equals(a.id()))) {
            writeStored(list);
        }
        // Cascade-remove any social channels linked to this Direct App
        for (SocialChannelEntity ch : channelRepo.listAll()) {
            if (ch.platformSettings != null && id.equals(String.valueOf(ch.platformSettings.get("_directAppId")))) {
                channelRepo.delete(ch);
            }
        }
    }

    private DirectAppViewDto toView(StoredDirectApp a) {
        return new DirectAppViewDto(
                a.id(),
                a.name(),
                a.platform(),
                a.appId(),
                a.configId(),
                a.encryptedAppSecret() != null && !a.encryptedAppSecret().isBlank(),
                a.active(),
                a.createdAt()
        );
    }

    private List<StoredDirectApp> readStored() {
        try {
            Optional<SystemSettingEntity> opt = settingRepo.findByKey(SETTING_KEY);
            if (opt.isEmpty() || opt.get().settingValue == null || opt.get().settingValue.isBlank()) {
                return List.of();
            }
            List<StoredDirectApp> parsed = objectMapper.readValue(
                    opt.get().settingValue,
                    new TypeReference<List<StoredDirectApp>>() {}
            );
            return parsed != null ? parsed : List.of();
        } catch (Exception e) {
            LOG.warnf("Failed to read social_direct_apps: %s", e.getMessage());
            return List.of();
        }
    }

    private void writeStored(List<StoredDirectApp> list) {
        try {
            String json = objectMapper.writeValueAsString(list);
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
            throw new AppException(Response.Status.INTERNAL_SERVER_ERROR, "SAVE_DIRECT_APP_ERR", "Không thể lưu cấu hình App.");
        }
    }

    private static String normalizePlatform(String raw) {
        String p = raw == null ? "facebook" : raw.trim().toLowerCase(Locale.ROOT);
        if (p.contains("instagram")) return "instagram-standalone";
        if (p.contains("threads")) return "threads";
        if (p.contains("tiktok")) return "tiktok";
        if (p.equals("x") || p.contains("twitter")) return "x";
        if (p.contains("pinterest")) return "pinterest";
        return "facebook";
    }

    private static String platformPrefix(String platform) {
        return switch (platform) {
            case "instagram-standalone" -> "IG App ";
            case "threads" -> "Threads App ";
            case "tiktok" -> "TikTok App ";
            case "x" -> "X App ";
            case "pinterest" -> "Pinterest App ";
            default -> "FB App ";
        };
    }
}
