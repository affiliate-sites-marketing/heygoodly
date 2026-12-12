package com.heygoodly.portal.modules.offer.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "offers")
public class OfferEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "store_id", nullable = false)
    public Long storeId;

    @Column(nullable = false)
    public String name;

    @Column(name = "discount_value", nullable = false, length = 100)
    public String discountValue;

    @Column(length = 100)
    public String code;

    @Column(name = "url_ref", nullable = false, columnDefinition = "text")
    public String urlRef;

    @Column(columnDefinition = "text")
    public String description;

    @Column(name = "is_verified", nullable = false)
    public Boolean isVerified = false;

    @Column(name = "is_exclusive", nullable = false)
    public Boolean isExclusive = false;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 0;

    @Column(name = "has_expiration", nullable = false)
    public Boolean hasExpiration = false;

    @Column(name = "start_at")
    public Instant startAt;

    @Column(name = "expire_at")
    public Instant expireAt;

    @Column(name = "image", length = 500)
    public String image;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "tags", columnDefinition = "jsonb")
    public String tags;
}
