package com.heygoodly.portal.modules.post.entity;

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
import java.time.Instant;

@Entity
@Table(name = "posts")
public class PostEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "category_id")
    public Long categoryId;

    @Column(name = "author_id")
    public Long authorId;

    @Column(name = "author_name", length = 150)
    public String authorName;

    @Column(name = "author_role", length = 150)
    public String authorRole;

    @Column(name = "store_id")
    public Long storeId;

    @Column(nullable = false)
    public String title;

    @Column(nullable = false, unique = true)
    public String slug;

    @Column(length = 500)
    public String image;

    @Column(columnDefinition = "text")
    public String excerpt;

    @Column(nullable = false, columnDefinition = "text")
    public String content;

    @Column(name = "read_time", length = 50)
    public String readTime;

    @Column(name = "rating", precision = 3, scale = 2)
    public BigDecimal rating;

    @Column(name = "status", length = 20)
    public String status;

    @Column(name = "is_featured", nullable = false)
    public Boolean isFeatured = false;

    @Column(name = "featured_at")
    public Instant featuredAt;

    @Column(name = "is_hero", nullable = false)
    public Boolean isHero = false;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 0;

    @Column(name = "published_at", nullable = false)
    public Instant publishedAt;

    @Column(name = "view_count", nullable = false)
    public Long viewCount = 0L;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "tags", columnDefinition = "jsonb")
    public String tags;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "sidebar_config", columnDefinition = "jsonb")
    public String sidebarConfig;

    @Column(name = "meta_title")
    public String metaTitle;

    @Column(name = "meta_keywords")
    public String metaKeywords;

    @Column(name = "meta_description", columnDefinition = "text")
    public String metaDescription;

    @Column(name = "canonical_url", length = 500)
    public String canonicalUrl;
}
