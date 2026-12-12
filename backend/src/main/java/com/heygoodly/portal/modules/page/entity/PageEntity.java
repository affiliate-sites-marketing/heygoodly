package com.heygoodly.portal.modules.page.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "pages")
public class PageEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 200)
    public String title;

    @Column(nullable = false, unique = true, length = 200)
    public String slug;

    @Column(length = 500)
    public String image;

    @Column(nullable = false, columnDefinition = "text")
    public String content;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 0;

    @Column(name = "meta_title")
    public String metaTitle;

    @Column(name = "meta_description", columnDefinition = "text")
    public String metaDescription;
}
