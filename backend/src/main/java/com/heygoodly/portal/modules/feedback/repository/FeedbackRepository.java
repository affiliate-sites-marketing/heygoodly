package com.heygoodly.portal.modules.feedback.repository;

import com.heygoodly.portal.modules.feedback.entity.FeedbackEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class FeedbackRepository implements PanacheRepository<FeedbackEntity> {

    public long countUnread() {
        return count("isRead = false");
    }

    public long countUnreadByType(String type) {
        return count("isRead = false and type = ?1", type);
    }
}
