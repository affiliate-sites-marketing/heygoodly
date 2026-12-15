package com.heygoodly.portal.modules.social.repository;

import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class SocialChannelRepository implements PanacheRepository<SocialChannelEntity> {

    public List<SocialChannelEntity> listOrdered() {
        return listAll(Sort.ascending("platform", "name"));
    }

    public Optional<SocialChannelEntity> findByExternalId(Long connectionId, String externalId) {
        return find("connectionId = ?1 and externalId = ?2", connectionId, externalId).firstResultOptional();
    }

    public long countExpired() {
        return count("status = 'EXPIRED' and active = true");
    }
}
