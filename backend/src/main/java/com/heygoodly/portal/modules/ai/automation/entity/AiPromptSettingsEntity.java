package com.heygoodly.portal.modules.ai.automation.entity;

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
@Table(name = "ai_prompt_settings")
public class AiPromptSettingsEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 255)
    public String persona = "Senior Editorial & Affiliate Product Reviewer";

    @Column(nullable = false, length = 16)
    public String locale = "en-US";

    @Column(nullable = false, length = 160)
    public String tone = "objective, practical, trustworthy";

    @Column(name = "min_words", nullable = false)
    public int minWords = 850;

    @Column(name = "max_words", nullable = false)
    public int maxWords = 1100;

    @Column(name = "images_per_post", nullable = false)
    public int imagesPerPost = 3;

    @Column(name = "allow_ai_image_gen", nullable = false)
    public boolean allowAiImageGen = false;

    @Column(name = "max_ai_images_per_post", nullable = false)
    public int maxAiImagesPerPost = 1;

    @Column(name = "internal_links_per_post", nullable = false)
    public int internalLinksPerPost = 3;

    @Column(name = "default_cta", columnDefinition = "TEXT")
    public String defaultCta = "Check Latest Price & Verified Deals";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "forbidden_phrases", nullable = false, columnDefinition = "jsonb")
    public List<String> forbiddenPhrases = new ArrayList<>();

    @Column(name = "extra_system_instructions", columnDefinition = "TEXT")
    public String extraSystemInstructions;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "social_voice_overrides", nullable = false, columnDefinition = "jsonb")
    public Map<String, String> socialVoiceOverrides = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "pipeline_config", nullable = false, columnDefinition = "jsonb")
    public Map<String, Object> pipelineConfig = new HashMap<>();

    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }
}
