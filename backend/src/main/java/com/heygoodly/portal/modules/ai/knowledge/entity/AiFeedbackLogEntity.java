package com.heygoodly.portal.modules.ai.knowledge.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "ai_feedback_logs")
public class AiFeedbackLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "target_type", nullable = false, length = 32)
    public String targetType = "POST"; // POST, SOCIAL_POST, AI_IMAGE, CHAT

    @Column(name = "target_id")
    public Long targetId;

    @Column(nullable = false)
    public short rating = 1; // 1 = upvote, -1 = downvote

    @Column(name = "reason_code", length = 64)
    public String reasonCode;

    @Column(columnDefinition = "TEXT")
    public String comment;

    @Column(name = "promoted_rule", columnDefinition = "TEXT")
    public String promotedRule;

    @Column(name = "created_by", length = 100)
    public String createdBy;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
