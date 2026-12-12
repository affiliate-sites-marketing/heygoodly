package com.heygoodly.portal.modules.menu.repository;

import com.heygoodly.portal.modules.menu.entity.MenuEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

@ApplicationScoped
public class MenuRepository implements PanacheRepository<MenuEntity> {

    public List<MenuEntity> findActiveByPosition(String position) {
        return list("isActive = true and position = ?1", Sort.by("sortOrder").and("id"), position);
    }

    public List<MenuEntity> findByPosition(String position) {
        if (position != null && !position.isBlank()) {
            return list("position = ?1", Sort.by("sortOrder").and("id"), position);
        }
        return listAll(Sort.by("position").and("sortOrder").and("id"));
    }

    public List<MenuEntity> findDisabled() {
        return list("isActive = false and targetValue is not null");
    }
}
