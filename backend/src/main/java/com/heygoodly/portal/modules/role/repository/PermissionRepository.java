package com.heygoodly.portal.modules.role.repository;

import com.heygoodly.portal.modules.role.entity.PermissionEntity;
import io.quarkus.hibernate.orm.panache.PanacheRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.Collection;
import java.util.List;

@ApplicationScoped
public class PermissionRepository implements PanacheRepository<PermissionEntity> {

    public List<PermissionEntity> listAllOrdered() {
        return listAll(Sort.by("module").and("code"));
    }

    public List<PermissionEntity> findByCodes(Collection<String> codes) {
        if (codes == null || codes.isEmpty()) return List.of();
        return list("code in ?1", codes);
    }
}
