package com.heygoodly.portal.modules.ai.automation.repository;

import com.heygoodly.portal.modules.ai.automation.entity.AiWritingRuleEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class AiWritingRuleRepository implements PanacheRepository<AiWritingRuleEntity> {
    public List<AiWritingRuleEntity> listOrdered() {
        return listAll(Sort.ascending("targetType", "code"));
    }
}
