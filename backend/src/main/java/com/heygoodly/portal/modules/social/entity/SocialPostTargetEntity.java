package com.heygoodly.portal.modules.social.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "social_post_targets")
public class SocialPostTargetEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "social_post_id", nullable = false)
    public Long socialPostId;

    @Column(name = "channel_id", nullable = false)
    public Long channelId;

    @Column(nullable = false, length = 32)
    public String platform;

    @Column(name = "custom_caption", columnDefinition = "TEXT")
    public String customCaption;

    @Column(name = "custom_first_comment", columnDefinition = "TEXT")
    public String customFirstComment;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "platform_media_urls", nullable = false, columnDefinition = "jsonb")
    public List<String> platformMediaUrls = new ArrayList<>();

    @Column(name = "utm_url", columnDefinition = "TEXT")
    public String utmUrl;

    @Column(nullable = false, length = 24)
    public String status = "PENDING"; // PENDING, SCHEDULED, PUBLISHED, FAILED

    @Column(name = "external_post_id", length = 160)
    public String externalPostId;

    @Column(name = "published_url", columnDefinition = "TEXT")
    public String publishedUrl;

    @Column(name = "error_message", columnDefinition = "TEXT")
    public String errorMessage;

    @Column(name = "retry_count", nullable = false)
    public int retryCount = 0;

    @Column(name = "published_at")
    public Instant publishedAt;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
