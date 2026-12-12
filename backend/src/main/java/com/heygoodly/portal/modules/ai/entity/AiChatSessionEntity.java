package com.heygoodly.portal.modules.ai.entity;

import com.heygoodly.portal.common.entity.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "ai_chat_sessions")
public class AiChatSessionEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "user_email", nullable = false, length = 150)
    public String userEmail;

    @Column(nullable = false, length = 255)
    public String title;

    @Column(name = "config_id")
    public Long configId;

    @Column(length = 200)
    public String model;

    @Column(name = "is_pinned", nullable = false)
    public Boolean isPinned = false;

    @Column(length = 60)
    public String persona = "general";

    @Column(name = "system_prompt", columnDefinition = "text")
    public String systemPrompt;
}
