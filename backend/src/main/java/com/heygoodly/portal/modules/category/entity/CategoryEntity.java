package com.heygoodly.portal.modules.category.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "categories")
public class CategoryEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 150)
    public String name;

    @Column(nullable = false, unique = true, length = 200)
    public String slug;

    @Column(nullable = false, length = 50)
    public String type = "post";

    @Column(name = "parent_id")
    public Long parentId;

    @Column(length = 500)
    public String image;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;

    @Column(name = "show_on_home", nullable = false)
    public Boolean showOnHome = false;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 0;

    @Column(columnDefinition = "text")
    public String description;

    @Column(name = "meta_title")
    public String metaTitle;

    @Column(name = "meta_keywords")
    public String metaKeywords;

    @Column(name = "meta_description", columnDefinition = "text")
    public String metaDescription;
}
