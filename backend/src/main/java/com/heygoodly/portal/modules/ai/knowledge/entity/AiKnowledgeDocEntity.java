package com.heygoodly.portal.modules.ai.knowledge.entity;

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
import java.util.List;

@Entity
@Table(name = "ai_knowledge_docs")
public class AiKnowledgeDocEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "doc_type", nullable = false, length = 40)
    public String docType = "BRAND_VOICE"; // BRAND_VOICE, EDITORIAL_POLICY, NICHE_FACT, WINNING_EXAMPLE, PRODUCT_GUIDE

    @Column(nullable = false, length = 220)
    public String title;

    @Column(columnDefinition = "TEXT")
    public String summary;

    @Column(nullable = false, columnDefinition = "TEXT")
    public String content;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    public List<String> tags = new ArrayList<>();

    @Column(nullable = false)
    public int priority = 50;

    @Column(name = "is_pinned", nullable = false)
    public boolean isPinned = false;

    @Column(name = "is_active", nullable = false)
    public boolean isActive = true;

    @Column(name = "token_estimate", nullable = false)
    public int tokenEstimate = 0;

    @Column(name = "created_by", length = 100)
    public String createdBy;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        if (tags == null) tags = new ArrayList<>();
        tokenEstimate = content == null ? 0 : Math.max(1, content.length() / 4);
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
        if (tags == null) tags = new ArrayList<>();
        tokenEstimate = content == null ? 0 : Math.max(1, content.length() / 4);
    }
}
