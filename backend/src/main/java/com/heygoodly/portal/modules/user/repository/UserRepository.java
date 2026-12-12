package com.heygoodly.portal.modules.user.repository;

import com.heygoodly.portal.modules.user.entity.UserEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class UserRepository implements PanacheRepository<UserEntity> {

    public long countAllNotDeleted() {
        return count("isDeleted = false");
    }

    public Optional<UserEntity> findActiveById(Long id) {
        return find("id = ?1 and isDeleted = false", id).firstResultOptional();
    }

    public Optional<UserEntity> findByEmailWithRoleAndPermissions(String email) {
        return find("SELECT u FROM UserEntity u LEFT JOIN FETCH u.role r LEFT JOIN FETCH r.permissions WHERE LOWER(u.email) = LOWER(?1) AND u.isDeleted = false", email)
                .firstResultOptional();
    }

    public Optional<UserEntity> findByIdWithRoleAndPermissions(Long id) {
        return find("SELECT u FROM UserEntity u LEFT JOIN FETCH u.role r LEFT JOIN FETCH r.permissions WHERE u.id = ?1 AND u.isDeleted = false", id)
                .firstResultOptional();
    }

    public long countByRoleId(Long roleId) {
        return count("isDeleted = false and role.id = ?1", roleId);
    }

    public List<UserEntity> findByIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        return list("id in ?1", ids);
    }

    public Map<Long, Long> countByRoleIds(Collection<Long> roleIds) {
        Map<Long, Long> result = new HashMap<>();
        if (roleIds == null || roleIds.isEmpty()) return result;
        List<Object[]> rows = getEntityManager().createQuery(
                "SELECT u.role.id, COUNT(u) FROM UserEntity u WHERE u.isDeleted = false AND u.role.id IN :ids GROUP BY u.role.id",
                Object[].class).setParameter("ids", roleIds).getResultList();
        for (Object[] r : rows) {
            result.put((Long) r[0], (Long) r[1]);
        }
        return result;
    }
}
