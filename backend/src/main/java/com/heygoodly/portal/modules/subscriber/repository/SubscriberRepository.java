package com.heygoodly.portal.modules.subscriber.repository;

import com.heygoodly.portal.modules.subscriber.entity.SubscriberEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Optional;

@ApplicationScoped
public class SubscriberRepository implements PanacheRepository<SubscriberEntity> {

    public long countActive() {
        return count("status = 'ACTIVE'");
    }

    public Optional<SubscriberEntity> findByEmailIgnoreCase(String email) {
        return find("LOWER(email) = LOWER(?1)", email).firstResultOptional();
    }
}
