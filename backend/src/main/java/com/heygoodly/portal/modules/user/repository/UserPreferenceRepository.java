package com.heygoodly.portal.modules.user.repository;

import com.heygoodly.portal.modules.user.entity.UserPreferenceEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Optional;

@ApplicationScoped
public class UserPreferenceRepository implements PanacheRepository<UserPreferenceEntity> {

    public Optional<UserPreferenceEntity> findByUserId(Long userId) {
        return find("userId = ?1", userId).firstResultOptional();
    }
}
