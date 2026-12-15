package com.heygoodly.portal.modules.tracking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "ad_pixels")
public class AdPixelEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 24)
    public String platform; // META, TIKTOK

    @Column(nullable = false, length = 160)
    public String name;

    @Column(name = "pixel_id", nullable = false, length = 120)
    public String pixelId;

    @Column(name = "access_token", nullable = false, columnDefinition = "TEXT")
    public String accessToken;

    @Column(name = "test_event_code", length = 80)
    public String testEventCode;

    @Column(nullable = false, length = 24)
    public String scope = "GLOBAL"; // GLOBAL, STORE

    @Column(name = "store_id")
    public Long storeId;

    @Column(name = "filter_mode", nullable = false, length = 24)
    public String filterMode = "ALL_CLICK_ID"; // PAID_ONLY, ALL_CLICK_ID

    @Column(name = "click_event_name", nullable = false, length = 64)
    public String clickEventName = "ViewContent";

    @Column(name = "conversion_event_name", nullable = false, length = 64)
    public String conversionEventName = "Purchase";

    @Column(name = "is_active", nullable = false)
    public boolean active = true;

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
