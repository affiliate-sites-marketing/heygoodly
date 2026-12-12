package com.heygoodly.portal.modules.menu.service;

import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.menu.entity.MenuEntity;
import com.heygoodly.portal.modules.menu.repository.MenuRepository;
import io.quarkus.cache.CacheInvalidateAll;
import io.quarkus.cache.CacheResult;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class MenuService {

    public record MenuResponse(
            Long id, Long parentId, String position, String title, String targetType,
            String targetValue, String imageIcon, int sortOrder, boolean isActive,
            List<MenuResponse> children, Instant createdAt, Instant updatedAt
    ) {}

    public record MenuRequest(
            Long parentId, String position,
            @NotBlank(message = "Menu title is required") String title,
            String targetType,
            @NotBlank(message = "Target value is required") String targetValue,
            String imageIcon, Integer sortOrder, Boolean isActive
    ) {}

    public record ReorderItem(Long id, Integer sortOrder) {}

    private final MenuRepository menuRepo;

    @Inject
    public MenuService(MenuRepository menuRepo) {
        this.menuRepo = menuRepo;
    }

    @CacheResult(cacheName = "public-menus")
    public List<MenuResponse> getPublicMenus(String position) {
        List<MenuEntity> rows = menuRepo.findActiveByPosition(position);
        Map<Long, List<MenuEntity>> byParent = new LinkedHashMap<>();
        List<MenuEntity> roots = new ArrayList<>();
        for (MenuEntity m : rows) {
            if (m.parent == null) roots.add(m);
            else byParent.computeIfAbsent(m.parent.id, k -> new ArrayList<>()).add(m);
        }
        return roots.stream().map(r -> toTree(r, byParent)).toList();
    }

    public List<String> getDisabledRoutes() {
        return menuRepo.findDisabled().stream().map(m -> m.targetValue).toList();
    }

    public List<MenuResponse> listAdmin(String position) {
        return menuRepo.findByPosition(position).stream().map(this::toFlat).toList();
    }

    public MenuResponse getById(Long id) {
        MenuEntity m = menuRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Menu not found: " + id));
        return toFlat(m);
    }

    @Transactional
    @CacheInvalidateAll(cacheName = "public-menus")
    public MenuResponse create(MenuRequest req) {
        MenuEntity m = new MenuEntity();
        apply(m, req);
        Instant now = Instant.now();
        m.createdAt = now;
        m.updatedAt = now;
        menuRepo.persist(m);
        return toFlat(m);
    }

    @Transactional
    @CacheInvalidateAll(cacheName = "public-menus")
    public MenuResponse update(Long id, MenuRequest req) {
        MenuEntity m = menuRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Menu not found: " + id));
        apply(m, req);
        m.updatedAt = Instant.now();
        return toFlat(m);
    }

    @Transactional
    @CacheInvalidateAll(cacheName = "public-menus")
    public void delete(Long id) {
        MenuEntity m = menuRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Menu not found: " + id));
        menuRepo.delete(m);
    }

    @Transactional
    @CacheInvalidateAll(cacheName = "public-menus")
    public void reorder(List<ReorderItem> items) {
        if (items == null) return;
        for (ReorderItem item : items) {
            MenuEntity m = menuRepo.findById(item.id());
            if (m != null && item.sortOrder() != null) m.sortOrder = item.sortOrder();
        }
    }

    private void apply(MenuEntity m, MenuRequest req) {
        if (req == null) return;
        m.parent = req.parentId() != null ? menuRepo.findById(req.parentId()) : null;
        if (req.position() != null && !req.position().isBlank()) m.position = req.position().trim();
        if (req.title() != null) m.title = req.title().trim();
        if (req.targetType() != null && !req.targetType().isBlank()) m.targetType = req.targetType().trim();
        if (req.targetValue() != null) m.targetValue = req.targetValue().trim();
        m.imageIcon = req.imageIcon();
        if (req.sortOrder() != null) m.sortOrder = req.sortOrder();
        if (req.isActive() != null) m.isActive = req.isActive();
    }

    private MenuResponse toTree(MenuEntity m, Map<Long, List<MenuEntity>> byParent) {
        List<MenuResponse> children = byParent.getOrDefault(m.id, List.of()).stream().map(c -> toTree(c, byParent)).toList();
        return new MenuResponse(
                m.id, m.parent != null ? m.parent.id : null, m.position, m.title, m.targetType,
                m.targetValue, m.imageIcon, m.sortOrder != null ? m.sortOrder : 0,
                Boolean.TRUE.equals(m.isActive), children, m.createdAt, m.updatedAt
        );
    }

    private MenuResponse toFlat(MenuEntity m) {
        return new MenuResponse(
                m.id, m.parent != null ? m.parent.id : null, m.position, m.title, m.targetType,
                m.targetValue, m.imageIcon, m.sortOrder != null ? m.sortOrder : 0,
                Boolean.TRUE.equals(m.isActive), List.of(), m.createdAt, m.updatedAt
        );
    }
}
