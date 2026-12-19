package com.heygoodly.portal.modules.setting.service;

import com.heygoodly.portal.modules.ai.automation.repository.AiAutomationJobRepository;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import com.heygoodly.portal.modules.social.repository.SocialPostRepository;
import com.heygoodly.portal.modules.tracking.repository.AffiliateConversionRepository;
import com.heygoodly.portal.modules.tracking.repository.AffiliateTrackingClickRepository;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.math.BigDecimal;
import java.time.Instant;

@ApplicationScoped
public class DailyTelegramBriefingScheduler {

    private final TelegramNotificationService telegramService;
    private final AffiliateTrackingClickRepository clickRepo;
    private final AffiliateConversionRepository conversionRepo;
    private final AiAutomationJobRepository aiJobRepo;
    private final SocialPostRepository socialPostRepo;
    private final SocialChannelRepository socialChannelRepo;
    private final OfferRepository offerRepo;

    @Inject
    public DailyTelegramBriefingScheduler(
            TelegramNotificationService telegramService,
            AffiliateTrackingClickRepository clickRepo,
            AffiliateConversionRepository conversionRepo,
            AiAutomationJobRepository aiJobRepo,
            SocialPostRepository socialPostRepo,
            SocialChannelRepository socialChannelRepo,
            OfferRepository offerRepo
    ) {
        this.telegramService = telegramService;
        this.clickRepo = clickRepo;
        this.conversionRepo = conversionRepo;
        this.aiJobRepo = aiJobRepo;
        this.socialPostRepo = socialPostRepo;
        this.socialChannelRepo = socialChannelRepo;
        this.offerRepo = offerRepo;
    }

    /**
     * Runs daily at 08:00 AM Vietnam time (Asia/Ho_Chi_Minh).
     */
    @Scheduled(cron = "0 0 8 * * ?", timeZone = "Asia/Ho_Chi_Minh")
    public void sendMorningBriefing() {
        try {
            Instant now = Instant.now();
            Instant since24h = now.minusSeconds(24L * 3600L);
            Instant next48h = now.plusSeconds(48L * 3600L);

            long clicks24h = clickRepo.count("createdAt >= ?1", since24h);
            long conversions24h = conversionRepo.count("createdAt >= ?1", since24h);
            BigDecimal totalApprovedPayout = conversionRepo.sumApprovedPayout();
            long aiDone24h = aiJobRepo.count("status = 'COMPLETED' and updatedAt >= ?1", since24h);
            long aiFailed24h = aiJobRepo.count("status in ('FAILED', 'PAUSED_OUT_OF_CREDITS') and updatedAt >= ?1", since24h);
            long socialPub24h = socialPostRepo.count("status = 'PUBLISHED' and updatedAt >= ?1", since24h);
            long socialFail24h = socialPostRepo.count("status in ('FAILED', 'PARTIAL') and updatedAt >= ?1", since24h);
            long expiredChannels = socialChannelRepo.countExpired();
            long expiringOffers48h = offerRepo.count(
                    "isDeleted = false and isActive = true and hasExpiration = true and expireAt is not null and expireAt >= ?1 and expireAt <= ?2",
                    now, next48h
            );

            StringBuilder sb = new StringBuilder();
            sb.append("• Clicks 24h: ").append(clicks24h).append("\n");
            sb.append("• Đơn Postback 24h: ").append(conversions24h)
                    .append(" (Tổng hoa hồng Approved: $").append(totalApprovedPayout != null ? totalApprovedPayout.toPlainString() : "0.00").append(")\n");
            sb.append("• AI Viết Bài 24h: ").append(aiDone24h).append(" xong")
                    .append(aiFailed24h > 0 ? " · ⚠️ " + aiFailed24h + " lỗi/hết Credit" : "").append("\n");
            sb.append("• Social 24h: ").append(socialPub24h).append(" đã đăng")
                    .append(socialFail24h > 0 ? " · ❌ " + socialFail24h + " lỗi" : "").append("\n");
            if (expiredChannels > 0) {
                sb.append("• 🚨 Kênh Postiz hết hạn: ").append(expiredChannels).append(" kênh cần Reconnect!\n");
            }
            if (expiringOffers48h > 0) {
                sb.append("• ⏰ Mã giảm giá sắp hết hạn (48h): ").append(expiringOffers48h).append(" mã.");
            }
            telegramService.sendDailySummary(sb.toString().trim());
        } catch (Exception ignored) {
            // Never crash Quarkus scheduler thread
        }
    }
}
