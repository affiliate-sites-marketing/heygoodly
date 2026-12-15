package com.heygoodly.portal.modules.ai.automation.repository;

import com.heygoodly.portal.modules.ai.automation.entity.AiNewsFetchedItemEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class AiNewsFetchedItemRepository implements PanacheRepository<AiNewsFetchedItemEntity> {
    public Optional<AiNewsFetchedItemEntity> findByUrlHash(String hash) {
        return find("sourceUrlHash", hash).firstResultOptional();
    }

    public List<AiNewsFetchedItemEntity> listRecent(int size) {
        return findAll(Sort.descending("createdAt")).page(Page.of(0, size)).list();
    }
}
