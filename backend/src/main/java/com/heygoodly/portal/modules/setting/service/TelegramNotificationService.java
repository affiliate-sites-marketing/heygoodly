package com.heygoodly.portal.modules.setting.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.config.ExternalApiProperties;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.setting.entity.SystemSettingEntity;
import com.heygoodly.portal.modules.setting.repository.SystemSettingRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@ApplicationScoped
public class TelegramNotificationService {

    public static final String KEY_ENABLED = "telegram_enabled";
    public static final String KEY_BOT_TOKEN = "telegram_bot_token";
    public static final String KEY_CHAT_ID = "telegram_chat_id";
    public static final String KEY_NOTIFY_SOCIAL = "telegram_notify_social";
    public static final String KEY_NOTIFY_SOCIAL_SUCCESS = "telegram_notify_social_success";
    public static final String KEY_NOTIFY_CONVERSIONS = "telegram_notify_conversions";
    public static final String KEY_NOTIFY_AI = "telegram_notify_ai";
    public static final String KEY_NOTIFY_INQUIRIES = "telegram_notify_inquiries";
    public static final String KEY_NOTIFY_DAILY_SUMMARY = "telegram_notify_daily_summary";

    private static final long EXPIRED_ALERT_COOLDOWN_SEC = 6L * 3600L;
    private final ConcurrentHashMap<Long, Instant> expiredChannelNotifiedAt = new ConcurrentHashMap<>();

    private final SystemSettingRepository settingRepo;
    private final ObjectMapper objectMapper;
    private final ExternalApiProperties externalApis;
    private final HttpClient httpClient;
    private final String siteUrl;
    private final String siteSlug;

    @Inject
    public TelegramNotificationService(
            SystemSettingRepository settingRepo,
            ObjectMapper objectMapper,
            ExternalApiProperties externalApis,
            @ConfigProperty(name = "app.site.url", defaultValue = "") String siteUrl,
            @ConfigProperty(name = "app.site.slug", defaultValue = "portal") String siteSlug
    ) {
        this.settingRepo = settingRepo;
        this.objectMapper = objectMapper;
        this.externalApis = externalApis;
        this.siteUrl = siteUrl != null ? siteUrl.replaceAll("/+$", "") : "";
        this.siteSlug = siteSlug != null ? siteSlug : "portal";
        this.httpClient = SharedHttpClient.defaultClient();
    }

    private record TelegramConfig(
            boolean enabled,
            String botToken,
            String chatId,
            String siteLabel,
            Map<String, String> all
    ) {
        boolean isFlagOn(String key, boolean defaultVal) {
            String v = all.get(key);
            if (v == null || v.isBlank()) return defaultVal;
            return "true".equalsIgnoreCase(v.trim()) || "1".equals(v.trim());
        }
    }

    private TelegramConfig loadConfig() {
        Map<String, String> map = new LinkedHashMap<>();
        try {
            for (SystemSettingEntity row : settingRepo.listAll()) {
                if (row.settingKey != null) {
                    map.put(row.settingKey, row.settingValue != null ? row.settingValue.trim() : "");
                }
            }
        } catch (Exception ignored) {}

        boolean enabled = "true".equalsIgnoreCase(map.getOrDefault(KEY_ENABLED, "false"));
        String token = map.getOrDefault(KEY_BOT_TOKEN, "");
        String chatId = map.getOrDefault(KEY_CHAT_ID, "");
        String label = map.getOrDefault("site_name", "");
        if (label.isBlank()) label = siteSlug.toUpperCase();
        return new TelegramConfig(enabled, token, chatId, label, map);
    }

    /**
     * Synchronous test helper called from /admin/settings -> "Test Telegram" button.
     */
    public Map<String, Object> sendTestMessage(String overrideToken, String overrideChatId) {
        TelegramConfig cfg = loadConfig();
        String token = (overrideToken != null && !overrideToken.isBlank()) ? overrideToken.trim() : cfg.botToken();
        String chatId = (overrideChatId != null && !overrideChatId.isBlank()) ? overrideChatId.trim() : cfg.chatId();

        if (token.isBlank() || chatId.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "TELEGRAM_CONFIG_MISSING",
                    "Vui lòng nhập đầy đủ Telegram Bot Token và Chat ID trước khi gửi thử.");
        }

        String text = "✅ [" + cfg.siteLabel() + "] Kết nối Telegram thành công!\n"
                + "Website của bạn đã sẵn sàng nhận thông báo tự động (Postiz, Đơn hàng Postback, AI Viết Bài, Liên hệ & Báo cáo 08:00 sáng)."
                + (siteUrl.isBlank() ? "" : "\n🔗 Admin: " + siteUrl + "/admin/settings");

        try {
            HttpResponse<String> resp = postToTelegramApi(token, chatId, text);
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                return Map.of("ok", true, "message", "Đã gửi tin nhắn kiểm tra về Telegram thành công!");
            }
            String desc = "HTTP " + resp.statusCode();
            try {
                JsonNode err = objectMapper.readTree(resp.body());
                if (err.hasNonNull("description")) desc = err.get("description").asText();
            } catch (Exception ignored) {}
            throw new AppException(Response.Status.BAD_REQUEST, "TELEGRAM_TEST_FAILED",
                    "Telegram từ chối tin nhắn (" + desc + "). Kiểm tra lại Bot Token hoặc đã thêm Bot vào nhóm/nhắn /start cho Bot chưa.");
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "TELEGRAM_UNREACHABLE",
                    "Không kết nối được tới Telegram API: " + e.getMessage());
        }
    }

    public void notifySocialChannelExpired(Long channelId, String channelName, String platform) {
        if (channelId != null) {
            Instant cutoff = Instant.now().minusSeconds(EXPIRED_ALERT_COOLDOWN_SEC);
            expiredChannelNotifiedAt.entrySet().removeIf(e -> e.getValue().isBefore(cutoff));
            Instant last = expiredChannelNotifiedAt.get(channelId);
            if (last != null && cutoff.isBefore(last)) {
                return;
            }
            expiredChannelNotifiedAt.put(channelId, Instant.now());
        }
        TelegramConfig cfg = loadConfig();
        if (!cfg.enabled() || cfg.botToken().isBlank() || cfg.chatId().isBlank()) return;
        if (!cfg.isFlagOn(KEY_NOTIFY_SOCIAL, true)) return;

        String text = "🚨 [" + cfg.siteLabel() + "] Kênh MXH hết hạn kết nối (EXPIRED)\n"
                + "• Kênh: " + safe(channelName) + " (" + safe(platform).toUpperCase() + ")\n"
                + "• Hành động: Mở Mạng Xã Hội → Reconnect kênh & Đồng bộ lại."
                + (siteUrl.isBlank() ? "" : "\n🔗 " + siteUrl + "/admin/social");
        sendAsync(cfg.botToken(), cfg.chatId(), text);
    }

    public void notifySocialPostResult(Long postId, String status, String captionSnippet, String detail, boolean isSuccess) {
        TelegramConfig cfg = loadConfig();
        if (!cfg.enabled() || cfg.botToken().isBlank() || cfg.chatId().isBlank()) return;
        if (isSuccess) {
            if (!cfg.isFlagOn(KEY_NOTIFY_SOCIAL_SUCCESS, false)) return;
        } else {
            if (!cfg.isFlagOn(KEY_NOTIFY_SOCIAL, true)) return;
        }
        String icon = isSuccess ? "✅" : "❌";
        String shortCap = truncate(safe(captionSnippet).replace("\n", " "), 120);
        String text = icon + " [" + cfg.siteLabel() + "] Social Post #" + postId + " — " + safe(status) + "\n"
                + "• Nội dung: " + shortCap + "\n"
                + (detail != null && !detail.isBlank() ? "• Chi tiết: " + truncate(detail, 260) + "\n" : "")
                + (siteUrl.isBlank() ? "" : "🔗 " + siteUrl + "/admin/social");
        sendAsync(cfg.botToken(), cfg.chatId(), text);
    }

    public void notifyPostbackConversion(String network, String orderId, String status, BigDecimal commission, String storeName, String capiStatus) {
        TelegramConfig cfg = loadConfig();
        if (!cfg.enabled() || cfg.botToken().isBlank() || cfg.chatId().isBlank()) return;
        if (!cfg.isFlagOn(KEY_NOTIFY_CONVERSIONS, true)) return;

        String money = commission != null ? "$" + commission.toPlainString() : "$0.00";
        String text = "💰 [" + cfg.siteLabel() + "] Đơn hàng Affiliate Postback mới!\n"
                + "• Brand: " + (storeName != null && !storeName.isBlank() ? storeName : "N/A") + "\n"
                + "• Network: " + safe(network) + " · Mã đơn: " + safe(orderId) + "\n"
                + "• Trạng thái: " + safe(status) + " · Hoa hồng: " + money + "\n"
                + (capiStatus != null && !capiStatus.isBlank() ? "• Meta/TikTok CAPI: " + capiStatus + "\n" : "")
                + (siteUrl.isBlank() ? "" : "🔗 " + siteUrl + "/admin/tracking");
        sendAsync(cfg.botToken(), cfg.chatId(), text);
    }

    public void notifyAiJobResult(Long jobId, String storeName, String status, Integer seoScore, int offersCreated, int socialCreated, String errorMsg) {
        TelegramConfig cfg = loadConfig();
        if (!cfg.enabled() || cfg.botToken().isBlank() || cfg.chatId().isBlank()) return;
        if (!cfg.isFlagOn(KEY_NOTIFY_AI, true)) return;

        boolean ok = "COMPLETED".equalsIgnoreCase(status);
        String icon = ok ? "🤖" : ("PAUSED_OUT_OF_CREDITS".equalsIgnoreCase(status) ? "💳" : "⚠️");
        StringBuilder sb = new StringBuilder();
        sb.append(icon).append(" [").append(cfg.siteLabel()).append("] AI Job #").append(jobId)
                .append(" — ").append(safe(storeName)).append(" (").append(safe(status)).append(")\n");
        if (ok) {
            if (seoScore != null) sb.append("• Điểm SEO: ").append(seoScore).append("/100\n");
            sb.append("• Offer tạo mới: ").append(offersCreated).append(" · Bài Social: ").append(socialCreated).append("\n");
        } else if (errorMsg != null && !errorMsg.isBlank()) {
            sb.append("• Lý do: ").append(truncate(errorMsg, 220)).append("\n");
        }
        if (!siteUrl.isBlank()) sb.append("🔗 ").append(siteUrl).append("/admin/ai-automation");
        sendAsync(cfg.botToken(), cfg.chatId(), sb.toString());
    }

    public void notifyCustomerInquiry(String senderName, String email, String subject, String message) {
        TelegramConfig cfg = loadConfig();
        if (!cfg.enabled() || cfg.botToken().isBlank() || cfg.chatId().isBlank()) return;
        if (!cfg.isFlagOn(KEY_NOTIFY_INQUIRIES, true)) return;

        String text = "📩 [" + cfg.siteLabel() + "] Liên hệ khách hàng mới\n"
                + "• Từ: " + safe(senderName) + " (" + safe(email) + ")\n"
                + (subject != null && !subject.isBlank() ? "• Chủ đề: " + truncate(subject, 100) + "\n" : "")
                + "• Nội dung: " + truncate(safe(message), 220)
                + (siteUrl.isBlank() ? "" : "\n🔗 " + siteUrl + "/admin/feedback");
        sendAsync(cfg.botToken(), cfg.chatId(), text);
    }

    public void sendDailySummary(String body) {
        TelegramConfig cfg = loadConfig();
        if (!cfg.enabled() || cfg.botToken().isBlank() || cfg.chatId().isBlank()) return;
        if (!cfg.isFlagOn(KEY_NOTIFY_DAILY_SUMMARY, true)) return;

        String text = "📊 [" + cfg.siteLabel() + "] Báo cáo Tổng hợp 08:00 (24h qua)\n\n" + body
                + (siteUrl.isBlank() ? "" : "\n\n🔗 Dashboard: " + siteUrl + "/admin/dashboard");
        sendAsync(cfg.botToken(), cfg.chatId(), text);
    }

    private void sendAsync(String token, String chatId, String text) {
        Thread.startVirtualThread(() -> {
            try {
                postToTelegramApi(token, chatId, text);
            } catch (Exception ignored) {
                // Never disrupt core workflow if Telegram is unreachable
            }
        });
    }

    private HttpResponse<String> postToTelegramApi(String token, String chatId, String text) throws Exception {
        String form = "chat_id=" + URLEncoder.encode(chatId, StandardCharsets.UTF_8)
                + "&disable_web_page_preview=true"
                + "&text=" + URLEncoder.encode(text, StandardCharsets.UTF_8);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(externalApis.clean(externalApis.telegramApiBase()) + "/bot" + token + "/sendMessage"))
                .timeout(Duration.ofSeconds(8))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        return httpClient.send(req, HttpResponse.BodyHandlers.ofString());
    }

    private String safe(String s) {
        return s == null ? "" : s.trim();
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }
}
