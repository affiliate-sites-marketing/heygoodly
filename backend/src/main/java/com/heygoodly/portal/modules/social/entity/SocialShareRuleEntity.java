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

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "social_share_rules")
public class SocialShareRuleEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "target_type", nullable = false, length = 24)
    public String targetType = "ALL";

    @Column(name = "category_id")
    public Long categoryId;

    @Column(name = "auto_enabled", nullable = false)
    public boolean autoEnabled = false;

    @Column(name = "tone_preset", nullable = false, length = 32)
    public String tonePreset = "STORY";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "caption_templates_by_platform", nullable = false, columnDefinition = "jsonb")
    public Map<String, String> captionTemplatesByPlatform = new HashMap<>();

    @Column(name = "first_comment_template", columnDefinition = "TEXT")
    public String firstCommentTemplate;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "default_channel_ids", nullable = false, columnDefinition = "jsonb")
    public List<Long> defaultChannelIds = new ArrayList<>();

    @Column(name = "utm_campaign", length = 120)
    public String utmCampaign;

    @Column(name = "use_ai_caption", nullable = false)
    public boolean useAiCaption = true;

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
