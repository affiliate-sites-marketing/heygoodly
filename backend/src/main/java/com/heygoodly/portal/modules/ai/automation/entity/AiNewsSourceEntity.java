package com.heygoodly.portal.modules.ai.automation.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "ai_news_sources")
public class AiNewsSourceEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 160)
    public String name;

    @Column(nullable = false, length = 64)
    public String category = "Tech & Deals";

    @Column(name = "rss_url", nullable = false, unique = true, columnDefinition = "TEXT")
    public String rssUrl;

    @Column(name = "auto_enabled", nullable = false)
    public boolean autoEnabled = false;

    @Column(name = "max_articles_per_day", nullable = false)
    public int maxArticlesPerDay = 2;

    @Column(name = "target_category_id")
    public Long targetCategoryId;

    @Column(name = "publish_mode", nullable = false, length = 24)
    public String publishMode = "DRAFT";

    @Column(name = "auto_share_social", nullable = false)
    public boolean autoShareSocial = false;

    @Column(name = "last_fetched_at")
    public Instant lastFetchedAt;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
