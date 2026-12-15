package com.heygoodly.portal.modules.tracking.repository;

import com.heygoodly.portal.modules.tracking.entity.AdPixelEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class AdPixelRepository implements PanacheRepository<AdPixelEntity> {

    public List<AdPixelEntity> listOrdered() {
        return listAll(Sort.descending("createdAt"));
    }

    public List<AdPixelEntity> listActiveByPlatform(String platform) {
        return list("active = true and UPPER(platform) = ?1", platform.toUpperCase());
    }
}
