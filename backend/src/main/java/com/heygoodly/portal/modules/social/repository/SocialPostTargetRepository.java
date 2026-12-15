package com.heygoodly.portal.modules.social.repository;

import com.heygoodly.portal.modules.social.entity.SocialPostTargetEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class SocialPostTargetRepository implements PanacheRepository<SocialPostTargetEntity> {
    public List<SocialPostTargetEntity> listByPostId(Long socialPostId) {
        return list("socialPostId = ?1", socialPostId);
    }
}
