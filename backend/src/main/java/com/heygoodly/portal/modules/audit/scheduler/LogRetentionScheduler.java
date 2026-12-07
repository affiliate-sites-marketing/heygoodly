package com.heygoodly.portal.modules.audit.scheduler;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Keeps PostgreSQL lean by pruning high-volume log tables older than retentionDays (default 180d).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LogRetentionScheduler {

    private final EntityManager entityManager;

    @Value("${app.retention.logs-days:180}")
    private int retentionDays;

    @Scheduled(cron = "0 30 3 * * SUN")
    @Transactional
    public void pruneOldLogs() {
        if (retentionDays <= 0) {
            return;
        }
        Instant cutoff = Instant.now().minus(retentionDays, ChronoUnit.DAYS);
        try {
            int auditDeleted = entityManager.createNativeQuery(
                    "DELETE FROM audit_logs WHERE created_at < :cutoff")
                    .setParameter("cutoff", cutoff)
                    .executeUpdate();
            int loginDeleted = entityManager.createNativeQuery(
                    "DELETE FROM user_login_records WHERE created_at < :cutoff")
                    .setParameter("cutoff", cutoff)
                    .executeUpdate();
            int clicksDeleted = entityManager.createNativeQuery(
                    "DELETE FROM affiliate_clicks WHERE created_at < :cutoff")
                    .setParameter("cutoff", cutoff)
                    .executeUpdate();
            if (auditDeleted + loginDeleted + clicksDeleted > 0) {
                log.info("Log retention pruned (> {}d): audit_logs={}, user_login_records={}, affiliate_clicks={}",
                        retentionDays, auditDeleted, loginDeleted, clicksDeleted);
            }
        } catch (Exception e) {
            log.warn("Log retention cleanup skipped: {}", e.getMessage());
        }
    }
}
