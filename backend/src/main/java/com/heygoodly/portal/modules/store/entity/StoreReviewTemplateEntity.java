package com.heygoodly.portal.modules.store.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "store_review_templates")
public class StoreReviewTemplateEntity extends BaseEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 50)
    public String category = "savings";

    @Column(nullable = false, length = 180)
    public String title;

    @Column(name = "reviewer_name", nullable = false, length = 120)
    public String reviewerName;

    @Column(name = "reviewer_avatar", length = 500)
    public String reviewerAvatar;

    @Column(nullable = false, columnDefinition = "smallint")
    public Integer rating = 5;

    @Column(name = "review_date_label", length = 80)
    public String reviewDateLabel;

    @Column(name = "is_verified", nullable = false)
    public Boolean isVerified = true;

    @Column(name = "comment_template", nullable = false, columnDefinition = "text")
    public String commentTemplate;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 100;
}
