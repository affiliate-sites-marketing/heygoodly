package com.heygoodly.portal.modules.user.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import com.heygoodly.portal.modules.role.entity.RoleEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "users")
public class UserEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "role_id", nullable = false)
    public RoleEntity role;

    @Column(name = "full_name", nullable = false, length = 150)
    public String fullName;

    @Column(nullable = false, unique = true, length = 150)
    public String email;

    @Column(name = "password_hash", nullable = false)
    public String passwordHash;

    @Column(length = 50)
    public String phone;

    @Column(length = 500)
    public String avatar;

    @Column(name = "is_super_admin", nullable = false)
    public Boolean isSuperAdmin = false;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;

    @Column(name = "two_factor_enabled", nullable = false)
    public Boolean twoFactorEnabled = false;

    @Column(name = "two_factor_secret")
    public String twoFactorSecret;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "two_factor_recovery_codes", columnDefinition = "jsonb")
    public String twoFactorRecoveryCodes;

    @Column(length = 150)
    public String department;

    @Column(length = 100)
    public String timezone;

    @Column(columnDefinition = "text")
    public String bio;

    @Column(name = "last_login_at")
    public Instant lastLoginAt;

    @Column(name = "last_login_ip", length = 50)
    public String lastLoginIp;

    @Column(name = "login_count")
    public Integer loginCount = 0;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "notification_preferences", columnDefinition = "jsonb")
    public String notificationPreferences;
}
