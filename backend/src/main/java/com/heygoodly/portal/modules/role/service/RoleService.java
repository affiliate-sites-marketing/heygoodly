package com.heygoodly.portal.modules.role.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.role.entity.PermissionEntity;
import com.heygoodly.portal.modules.role.entity.RoleEntity;
import com.heygoodly.portal.modules.role.repository.PermissionRepository;
import com.heygoodly.portal.modules.role.repository.RoleRepository;
import com.heygoodly.portal.modules.user.repository.UserRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@ApplicationScoped
public class RoleService {

    public record PermissionDto(Long id, String module, String action, String code, String name, String description) {}
    public record RoleResponse(Long id, String name, String slug, String description, boolean isSystem, List<String> permissions, long userCount, Instant createdAt, Instant updatedAt) {}
    public record RoleRequest(@NotBlank(message = "Role name is required") String name, String slug, String description, List<String> permissions) {}

    private final RoleRepository roleRepo;
    private final PermissionRepository permissionRepo;
    private final UserRepository userRepo;

    @Inject
    public RoleService(RoleRepository roleRepo, PermissionRepository permissionRepo, UserRepository userRepo) {
        this.roleRepo = roleRepo;
        this.permissionRepo = permissionRepo;
        this.userRepo = userRepo;
    }

    public PageResponse<RoleResponse> list(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        long total = roleRepo.count();
        List<RoleEntity> rows = roleRepo.listPagedWithPermissions(safePage, safeSize);
        List<Long> ids = rows.stream().map(r -> r.id).toList();
        Map<Long, Long> userCounts = userRepo.countByRoleIds(ids);
        return PageResponse.of(rows.stream().map(r -> toDto(r, userCounts.getOrDefault(r.id, 0L))).toList(), safePage, safeSize, total);
    }

    public List<PermissionDto> listPermissions() {
        return permissionRepo.listAllOrdered().stream()
                .map(p -> new PermissionDto(p.id, p.module, p.action, p.code, p.name, p.description)).toList();
    }

    public RoleResponse getById(Long id) { return toDto(findRole(id)); }

    @Transactional
    public RoleResponse create(RoleRequest req) {
        RoleEntity r = new RoleEntity();
        Instant now = Instant.now();
        r.createdAt = now;
        r.updatedAt = now;
        apply(r, req);
        roleRepo.persist(r);
        return toDto(r, 0L);
    }

    @Transactional
    public RoleResponse update(Long id, RoleRequest req) {
        RoleEntity r = findRole(id);
        apply(r, req);
        r.updatedAt = Instant.now();
        return toDto(r);
    }

    @Transactional
    public void delete(Long id) {
        RoleEntity r = findRole(id);
        if (Boolean.TRUE.equals(r.isSystem)) throw AppException.badRequest("Cannot delete system role.");
        roleRepo.delete(r);
    }

    private RoleEntity findRole(Long id) {
        return roleRepo.findByIdWithPermissions(id)
                .orElseThrow(() -> AppException.notFound("Role not found: " + id));
    }

    private void apply(RoleEntity r, RoleRequest req) {
        if (req == null) return;
        if (req.name() != null) r.name = req.name().trim();
        r.slug = (req.slug() != null && !req.slug().isBlank()) ? SlugUtils.toSlug(req.slug()) : SlugUtils.toSlug(r.name);
        r.description = req.description();
        if (req.permissions() != null) {
            r.permissions = new HashSet<>(permissionRepo.findByCodes(req.permissions()));
        }
    }

    private RoleResponse toDto(RoleEntity r) {
        long userCount = r.id == null ? 0L : userRepo.countByRoleId(r.id);
        return toDto(r, userCount);
    }

    private RoleResponse toDto(RoleEntity r, long userCount) {
        Set<PermissionEntity> permSet = r.permissions != null ? r.permissions : Set.of();
        return new RoleResponse(r.id, r.name, r.slug, r.description, Boolean.TRUE.equals(r.isSystem),
                permSet.stream().map(p -> p.code).sorted().toList(), userCount, r.createdAt, r.updatedAt);
    }
}
