package com.heygoodly.portal.modules.setting.service;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Daily DB retention cleaner (03:30 Asia/Ho_Chi_Minh) to keep PostgreSQL lean on low-RAM VPS.
 * Prunes audit_logs and unreferenced affiliate_tracking_clicks older than retentionDays (default 90d).
 * Never deletes clicks referenced by affiliate_conversions or any business entities.
 */
@ApplicationScoped
public class DataRetentionScheduler {

    private static final Logger LOG = Logger.getLogger(DataRetentionScheduler.class);

    private final EntityManager em;
    private final int retentionDays;

    @Inject
    public DataRetentionScheduler(
            EntityManager em,
            @ConfigProperty(name = "app.retention.days", defaultValue = "90") int retentionDays
    ) {
        this.em = em;
        this.retentionDays = Math.max(30, retentionDays);
    }

    @Scheduled(cron = "0 30 3 * * ?", timeZone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void purgeExpiredTelemetry() {
        try {
            Timestamp cutoff = Timestamp.from(Instant.now().minus(retentionDays, ChronoUnit.DAYS));
            int prunedAudits = em.createNativeQuery("DELETE FROM audit_logs WHERE created_at < :cutoff")
                    .setParameter("cutoff", cutoff)
                    .executeUpdate();
            int prunedClicks = em.createNativeQuery(
                            "DELETE FROM affiliate_tracking_clicks c " +
                            "WHERE c.created_at < :cutoff " +
                            "AND NOT EXISTS (SELECT 1 FROM affiliate_conversions conv WHERE conv.click_id = c.click_id)")
                    .setParameter("cutoff", cutoff)
                    .executeUpdate();
            if (prunedAudits > 0 || prunedClicks > 0) {
                LOG.infof("DataRetentionScheduler pruned %d audit_logs and %d unreferenced clicks older than %d days",
                        prunedAudits, prunedClicks, retentionDays);
            }
        } catch (Exception ex) {
            LOG.warnf("DataRetentionScheduler skipped due to error: %s", ex.getMessage());
        }
    }
}
