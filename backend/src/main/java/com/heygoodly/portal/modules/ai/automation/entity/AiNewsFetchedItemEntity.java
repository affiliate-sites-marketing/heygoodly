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
@Table(name = "ai_news_fetched_items")
public class AiNewsFetchedItemEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "source_id", nullable = false)
    public Long sourceId;

    @Column(name = "source_url", nullable = false, columnDefinition = "TEXT")
    public String sourceUrl;

    @Column(name = "source_url_hash", nullable = false, unique = true, length = 64)
    public String sourceUrlHash;

    @Column(nullable = false, length = 300)
    public String title;

    @Column(nullable = false, length = 24)
    public String status = "FETCHED";

    @Column(name = "generated_post_id")
    public Long generatedPostId;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
