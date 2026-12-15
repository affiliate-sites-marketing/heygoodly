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
import java.util.LinkedHashMap;
import java.util.Map;

@Entity
@Table(name = "social_channels")
public class SocialChannelEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "connection_id", nullable = false)
    public Long connectionId;

    @Column(name = "external_id", nullable = false, length = 160)
    public String externalId;

    @Column(nullable = false, length = 32)
    public String platform;

    @Column(nullable = false, length = 180)
    public String name;

    @Column(length = 160)
    public String handle;

    @Column(name = "avatar_url", columnDefinition = "TEXT")
    public String avatarUrl;

    @Column(nullable = false, length = 24)
    public String status = "ACTIVE"; // ACTIVE, EXPIRED

    @Column(name = "is_active", nullable = false)
    public boolean active = true;

    @Column(name = "is_default_auto_share", nullable = false)
    public boolean defaultAutoShare = false;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "platform_settings", nullable = false, columnDefinition = "jsonb")
    public Map<String, Object> platformSettings = new LinkedHashMap<>();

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
