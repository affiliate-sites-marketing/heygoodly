package com.heygoodly.portal.modules.store.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "store_faq_templates")
public class StoreFaqTemplateEntity extends BaseEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 50)
    public String category = "promo";

    @Column(nullable = false, length = 180)
    public String title;

    @Column(name = "question_template", nullable = false, columnDefinition = "text")
    public String questionTemplate;

    @Column(name = "answer_template", nullable = false, columnDefinition = "text")
    public String answerTemplate;

    @Column(name = "is_default", nullable = false)
    public Boolean isDefault = false;

    @Column(name = "sort_order", nullable = false)
    public Integer sortOrder = 100;
}
