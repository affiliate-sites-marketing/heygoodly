package com.heygoodly.portal.modules.tracking.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "affiliate_tracking_clicks")
public class AffiliateTrackingClickEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "click_id", nullable = false, unique = true, length = 64)
    public String clickId;

    @Column(name = "social_post_id")
    public Long socialPostId;

    @Column(name = "store_id")
    public Long storeId;

    @Column(name = "offer_id")
    public Long offerId;

    @Column(length = 64)
    public String network;

    @Column(name = "source_domain", length = 255)
    public String sourceDomain;

    @Column(name = "is_landing_page", nullable = false)
    public boolean landingPage = false;

    @Column(length = 24)
    public String platform;

    @Column(name = "utm_source", length = 120)
    public String utmSource;

    @Column(name = "utm_medium", length = 120)
    public String utmMedium;

    @Column(name = "utm_campaign", length = 160)
    public String utmCampaign;

    @Column(name = "utm_content", length = 160)
    public String utmContent;

    @Column(length = 255)
    public String fbclid;

    @Column(length = 255)
    public String fbc;

    @Column(length = 255)
    public String fbp;

    @Column(length = 255)
    public String ttclid;

    @Column(name = "client_ip", length = 64)
    public String clientIp;

    @Column(name = "user_agent", columnDefinition = "TEXT")
    public String userAgent;

    @Column(name = "landing_url", columnDefinition = "TEXT")
    public String landingUrl;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
