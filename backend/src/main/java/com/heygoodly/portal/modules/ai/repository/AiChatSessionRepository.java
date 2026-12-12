package com.heygoodly.portal.modules.ai.repository;

import com.heygoodly.portal.modules.ai.entity.AiChatSessionEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class AiChatSessionRepository implements PanacheRepository<AiChatSessionEntity> {
}
