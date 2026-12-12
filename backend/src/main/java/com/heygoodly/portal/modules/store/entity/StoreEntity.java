package com.heygoodly.portal.modules.store.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;

@Entity
@Table(name = "stores")
public class StoreEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "category_id")
    public Long categoryId;

    @Column(name = "assigned_user_id")
    public Long assignedUserId;

    @Column(nullable = false, length = 150)
    public String name;

    @Column(nullable = false, unique = true, length = 200)
    public String slug;

    @Column(length = 500)
    public String logo;

    @Column(name = "social_card_image", length = 500)
    public String socialCardImage;

    @Column(name = "social_title")
    public String socialTitle;

    @Column(name = "social_description", length = 500)
    public String socialDescription;

    @Column(name = "about_store", columnDefinition = "text")
    public String aboutStore;

    @Column(name = "max_offer", nullable = false)
    public Integer maxOffer = 50;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;

    @Column(name = "is_searchable", nullable = false)
    public Boolean isSearchable = true;

    @Column(name = "is_featured", nullable = false)
    public Boolean isFeatured = false;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 0;

    @Column(name = "rating_score", nullable = false, precision = 3, scale = 2)
    public BigDecimal ratingScore = BigDecimal.valueOf(5.00);

    @Column(name = "rating_count", nullable = false)
    public Integer ratingCount = 0;

    @Column(name = "af_website", length = 500)
    public String afWebsite;

    @Column(name = "display_domain", length = 255)
    public String displayDomain;

    @Column(name = "af_status", length = 50)
    public String afStatus = "unregistered";

    @Column(name = "af_visit_count", nullable = false)
    public Long afVisitCount = 0L;

    @Column(name = "af_portal_url", length = 500)
    public String afPortalUrl;

    @Column(name = "af_account", length = 150)
    public String afAccount;

    @Column(name = "af_commission", length = 100)
    public String afCommission;

    @Column(name = "internal_note", columnDefinition = "text")
    public String internalNote;

    @Column(name = "ads_status", length = 50)
    public String adsStatus = "none";

    @Column(name = "ads_account", length = 100)
    public String adsAccount;

    @Column(name = "meta_title")
    public String metaTitle;

    @Column(name = "meta_keywords")
    public String metaKeywords;

    @Column(name = "meta_description", columnDefinition = "text")
    public String metaDescription;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "popular_searches", columnDefinition = "jsonb")
    public String popularSearches;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "faqs", columnDefinition = "jsonb")
    public String faqs;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "tags", columnDefinition = "jsonb")
    public String tags;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "rating_breakdown", columnDefinition = "jsonb")
    public String ratingBreakdown;
}
