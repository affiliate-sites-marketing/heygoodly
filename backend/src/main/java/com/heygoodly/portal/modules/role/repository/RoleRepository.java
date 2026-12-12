package com.heygoodly.portal.modules.role.repository;

import com.heygoodly.portal.modules.role.entity.RoleEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;
import java.util.Optional;

@ApplicationScoped
public class RoleRepository implements PanacheRepository<RoleEntity> {

    public Optional<RoleEntity> findByIdWithPermissions(Long id) {
        return find("SELECT r FROM RoleEntity r LEFT JOIN FETCH r.permissions WHERE r.id = ?1", id)
                .firstResultOptional();
    }

    /**
     * Two-step pagination avoids Hibernate HHH90003004 (in-memory pagination with collection fetch).
     */
    public List<RoleEntity> listPagedWithPermissions(int page, int size) {
        List<Long> ids = getEntityManager()
                .createQuery("SELECT r.id FROM RoleEntity r ORDER BY r.id ASC", Long.class)
                .setFirstResult(page * size)
                .setMaxResults(size)
                .getResultList();
        if (ids.isEmpty()) return List.of();
        return getEntityManager()
                .createQuery("SELECT DISTINCT r FROM RoleEntity r LEFT JOIN FETCH r.permissions WHERE r.id IN :ids ORDER BY r.id ASC", RoleEntity.class)
                .setParameter("ids", ids)
                .getResultList();
    }
}
