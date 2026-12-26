package com.heygoodly.portal.modules.social.entity;

import com.heygoodly.portal.modules.social.enums.SocialDefaults;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "social_connections")
public class SocialConnectionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "api_base_url", nullable = false, length = 500)
    public String apiBaseUrl = "http://shared-postiz:5000/api/public/v1";

    @Column(name = "api_key", nullable = false, columnDefinition = "TEXT")
    public String apiKey;

    @Column(name = "default_timezone", nullable = false, length = 64)
    public String defaultTimezone = "Asia/Ho_Chi_Minh";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "queue_time_slots", nullable = false, columnDefinition = "jsonb")
    public List<String> queueTimeSlots = new ArrayList<>(SocialDefaults.DEFAULT_QUEUE_SLOTS);

    @Column(name = "is_active", nullable = false)
    public boolean active = true;

    @Column(name = "last_synced_at")
    public Instant lastSyncedAt;

    @Column(name = "last_status", nullable = false, length = 32)
    public String lastStatus = "UNKNOWN";

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}
