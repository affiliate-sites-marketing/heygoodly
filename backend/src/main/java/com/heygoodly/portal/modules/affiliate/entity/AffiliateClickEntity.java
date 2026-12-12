package com.heygoodly.portal.modules.affiliate.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "affiliate_clicks")
public class AffiliateClickEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "click_code", nullable = false, unique = true, length = 64)
    public String clickCode;

    @Column(name = "store_id")
    public Long storeId;

    @Column(name = "offer_id")
    public Long offerId;

    @Column(name = "target_url", nullable = false, columnDefinition = "text")
    public String targetUrl;

    @Column(name = "user_ip", length = 50)
    public String userIp;

    @Column(name = "user_agent", columnDefinition = "text")
    public String userAgent;

    @Column(name = "referer_url", columnDefinition = "text")
    public String refererUrl;

    @Column(name = "utm_source", length = 100)
    public String utmSource;

    @Column(name = "utm_medium", length = 100)
    public String utmMedium;

    @Column(name = "utm_campaign", length = 100)
    public String utmCampaign;

    @Column(name = "utm_term", length = 100)
    public String utmTerm;

    @Column(name = "utm_content", length = 100)
    public String utmContent;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt = Instant.now();

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }
}
