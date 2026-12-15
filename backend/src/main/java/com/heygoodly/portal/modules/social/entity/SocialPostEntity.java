package com.heygoodly.portal.modules.social.entity;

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

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "social_posts")
public class SocialPostEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "source_type", nullable = false, length = 24)
    public String sourceType = "MANUAL";

    @Column(name = "source_id")
    public Long sourceId;

    @Column(name = "base_caption", nullable = false, columnDefinition = "TEXT")
    public String baseCaption;

    @Column(name = "tone_preset", nullable = false, length = 32)
    public String tonePreset = "STORY";

    @Column(name = "first_comment", columnDefinition = "TEXT")
    public String firstComment;

    @Column(name = "first_comment_delay_minutes", nullable = false)
    public int firstCommentDelayMinutes = 0;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "thread_parts", nullable = false, columnDefinition = "jsonb")
    public List<String> threadParts = new ArrayList<>();

    @Column(name = "use_postiz_slot", nullable = false)
    public boolean usePostizSlot = false;

    @Column(name = "evergreen_enabled", nullable = false)
    public boolean evergreenEnabled = false;

    @Column(name = "evergreen_interval_days", nullable = false)
    public int evergreenIntervalDays = 21;

    @Column(name = "evergreen_next_at")
    public Instant evergreenNextAt;

    @Column(name = "evergreen_repost_count", nullable = false)
    public int evergreenRepostCount = 0;

    @Column(name = "impressions_count", nullable = false)
    public long impressionsCount = 0L;

    @Column(name = "engagements_count", nullable = false)
    public long engagementsCount = 0L;

    @Column(name = "last_analytics_sync_at")
    public Instant lastAnalyticsSyncAt;

    @Column(name = "media_type", nullable = false, length = 24)
    public String mediaType = "IMAGE";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "media_urls", nullable = false, columnDefinition = "jsonb")
    public List<String> mediaUrls = new ArrayList<>();

    @Column(name = "link_url", columnDefinition = "TEXT")
    public String linkUrl;

    @Column(name = "publish_mode", nullable = false, length = 24)
    public String publishMode = "QUEUE";

    @Column(name = "scheduled_at")
    public Instant scheduledAt;

    @Column(nullable = false, length = 24)
    public String status = "DRAFT"; // DRAFT, SCHEDULED, PUBLISHED, PARTIAL, FAILED

    @Column(name = "clicks_count", nullable = false)
    public int clicksCount = 0;

    @Column(name = "conversions_count", nullable = false)
    public int conversionsCount = 0;

    @Column(name = "revenue_amount", nullable = false, precision = 12, scale = 2)
    public BigDecimal revenueAmount = BigDecimal.ZERO;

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
