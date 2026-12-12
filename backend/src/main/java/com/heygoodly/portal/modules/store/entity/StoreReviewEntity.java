package com.heygoodly.portal.modules.store.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "store_reviews")
public class StoreReviewEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "store_id", nullable = false)
    public Long storeId;

    @Column(name = "reviewer_profile_id")
    public Long reviewerProfileId;

    @Column(name = "reviewer_name", nullable = false, length = 120)
    public String reviewerName;

    @Column(name = "reviewer_avatar", length = 500)
    public String reviewerAvatar;

    @Column(name = "is_verified", nullable = false)
    public Boolean isVerified = true;

    @Column(nullable = false)
    public Integer rating = 5;

    @Column(name = "review_date_label", length = 80)
    public String reviewDateLabel;

    @Column(nullable = false, columnDefinition = "text")
    public String comment;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 0;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;
}
