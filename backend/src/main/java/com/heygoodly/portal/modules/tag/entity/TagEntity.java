package com.heygoodly.portal.modules.tag.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "tags")
public class TagEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 100)
    public String name;

    @Column(nullable = false, unique = true, length = 120)
    public String slug;

    @Column(columnDefinition = "text")
    public String description;

    @Column(length = 30)
    public String color;

    @Column(name = "is_featured", nullable = false)
    public Boolean isFeatured = false;

    @Column(name = "is_active", nullable = false)
    public Boolean isActive = true;
}
