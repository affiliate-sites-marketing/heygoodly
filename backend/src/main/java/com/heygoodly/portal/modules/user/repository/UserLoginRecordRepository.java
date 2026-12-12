package com.heygoodly.portal.modules.user.repository;

import com.heygoodly.portal.modules.user.entity.UserLoginRecordEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

@ApplicationScoped
public class UserLoginRecordRepository implements PanacheRepository<UserLoginRecordEntity> {
}
