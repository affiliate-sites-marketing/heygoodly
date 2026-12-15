package com.heygoodly.portal.modules.social.repository;

import com.heygoodly.portal.modules.social.entity.SocialShareRuleEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class SocialShareRuleRepository implements PanacheRepository<SocialShareRuleEntity> {
    public List<SocialShareRuleEntity> listOrdered() {
        return listAll(Sort.ascending("targetType", "id"));
    }
}
