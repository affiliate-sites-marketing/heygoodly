package com.heygoodly.portal.modules.media.repository;

import com.heygoodly.portal.modules.media.entity.MediaItemEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class MediaItemRepository implements PanacheRepository<MediaItemEntity> {
}
