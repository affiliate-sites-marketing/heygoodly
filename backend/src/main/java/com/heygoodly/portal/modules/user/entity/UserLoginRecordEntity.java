package com.heygoodly.portal.modules.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "user_login_records")
public class UserLoginRecordEntity {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "user_id", nullable = false)
    public Long userId;

    @Column(name = "ip_address", nullable = false, length = 50)
    public String ipAddress = "127.0.0.1";

    @Column(length = 150)
    public String location;

    @Column(length = 255)
    public String device;

    @Column(name = "auth_method", nullable = false, length = 50)
    public String authMethod = "PASSWORD";

    @Column(nullable = false, length = 50)
    public String status = "ACTIVE";

    @Column(length = 50)
    public String duration;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt = Instant.now();

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
    }
}
