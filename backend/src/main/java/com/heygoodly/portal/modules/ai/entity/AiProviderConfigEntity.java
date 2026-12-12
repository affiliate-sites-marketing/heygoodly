package com.heygoodly.portal.modules.ai.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "ai_provider_configs")
public class AiProviderConfigEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 150)
    public String name;

    @Column(nullable = false, length = 60)
    public String provider;

    @Column(name = "api_key", columnDefinition = "text")
    public String apiKey;

    @Column(name = "base_url", length = 500)
    public String baseUrl;

    @Column(nullable = false, length = 200)
    public String model;

    @Column(name = "is_default", nullable = false)
    public Boolean isDefault = false;

    @Column(name = "is_fallback", nullable = false)
    public Boolean isFallback = false;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;
}
