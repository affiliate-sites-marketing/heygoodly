package com.heygoodly.portal.modules.ai.automation.repository;

import com.heygoodly.portal.modules.ai.automation.entity.AiNewsSourceEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class AiNewsSourceRepository implements PanacheRepository<AiNewsSourceEntity> {
    public List<AiNewsSourceEntity> listOrdered() {
        return listAll(Sort.ascending("category", "name"));
    }
}
