package com.heygoodly.portal.modules.audit.entity;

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

@Entity
@Table(name = "audit_logs")
public class AuditLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "user_id")
    public Long userId;

    @Column(name = "user_email", length = 150)
    public String userEmail;

    @Column(nullable = false, length = 50)
    public String action;

    @Column(nullable = false, length = 50)
    public String module;

    @Column(name = "resource_id", length = 100)
    public String resourceId;

    @Column(name = "resource_name", length = 255)
    public String resourceName;

    @Column(name = "ip_address", length = 50)
    public String ipAddress;

    @Column(length = 255)
    public String device;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "changes", columnDefinition = "jsonb")
    public String changes;

    @Column(nullable = false, length = 20)
    public String status = "SUCCESS";

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
        if (this.status == null || this.status.isBlank()) this.status = "SUCCESS";
    }
}
