package com.heygoodly.portal.modules.ai.automation.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "ai_automation_jobs")
public class AiAutomationJobEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "job_type", nullable = false, length = 32)
    public String jobType = "BRAND_LAUNCH";

    @Column(name = "trigger_mode", nullable = false, length = 24)
    public String triggerMode = "MANUAL";

    @Column(name = "writing_rule_id")
    public Long writingRuleId;

    @Column(name = "research_job_id")
    public Long researchJobId;

    @Column(name = "store_name", length = 180)
    public String storeName;

    @Column(name = "source_url", columnDefinition = "TEXT")
    public String sourceUrl;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "input_payload", nullable = false, columnDefinition = "jsonb")
    public Map<String, Object> inputPayload = new HashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "researched_urls", nullable = false, columnDefinition = "jsonb")
    public List<String> researchedUrls = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "result_summary", nullable = false, columnDefinition = "jsonb")
    public Map<String, Object> resultSummary = new HashMap<>();

    @Column(nullable = false, length = 32)
    public String status = "PENDING";

    @Column(name = "step_failed", length = 40)
    public String stepFailed;

    @Column(name = "error_code", length = 64)
    public String errorCode;

    @Column(name = "error_message", columnDefinition = "TEXT")
    public String errorMessage;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "step_trace", nullable = false, columnDefinition = "jsonb")
    public List<Map<String, Object>> stepTrace = new ArrayList<>();

    @Column(name = "tokens_used", nullable = false)
    public int tokensUsed = 0;

    @Column(name = "credits_used", nullable = false)
    public int creditsUsed = 0;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;

    @Transient
    public String postStatus;

    @Transient
    public String postSlug;

    @Transient
    public int socialTotal = 0;

    @Transient
    public int socialPublished = 0;

    @Transient
    public int socialScheduled = 0;

    @Transient
    public int socialDraft = 0;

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
