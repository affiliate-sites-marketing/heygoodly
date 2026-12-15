package com.heygoodly.portal.modules.tracking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "affiliate_conversions")
public class AffiliateConversionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "click_id", length = 64)
    public String clickId;

    @Column(name = "social_post_id")
    public Long socialPostId;

    @Column(nullable = false, length = 64)
    public String network;

    @Column(name = "order_id", nullable = false, length = 160)
    public String orderId;

    @Column(name = "order_status", nullable = false, length = 24)
    public String orderStatus = "PENDING"; // PENDING, APPROVED, REJECTED

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal amount = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    public BigDecimal payout = BigDecimal.ZERO;

    @Column(nullable = false, length = 12)
    public String currency = "USD";

    @Column(name = "raw_query", columnDefinition = "TEXT")
    public String rawQuery;

    @Column(name = "capi_status", nullable = false, length = 24)
    public String capiStatus = "PENDING"; // PENDING, SENT, FAILED, SKIPPED

    @Column(name = "capi_response", columnDefinition = "TEXT")
    public String capiResponse;

    @Column(name = "retry_count", nullable = false)
    public int retryCount = 0;

    @Column(name = "sent_at")
    public Instant sentAt;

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
