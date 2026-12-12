package com.heygoodly.portal.modules.auth.security;

import jakarta.enterprise.context.RequestScoped;

import java.util.Collections;
import java.util.Set;

@RequestScoped
public class AuthContext {

    private Long userId;
    private String email;
    private String roleSlug;
    private boolean superAdmin;
    private Set<String> permissions = Collections.emptySet();

    public void populate(Long userId, String email, String roleSlug, boolean superAdmin, Set<String> permissions) {
        this.userId = userId;
        this.email = email;
        this.roleSlug = roleSlug;
        this.superAdmin = superAdmin;
        this.permissions = permissions != null ? permissions : Collections.emptySet();
    }

    public boolean isAuthenticated() {
        return userId != null;
    }

    public Long getUserId() {
        return userId;
    }

    public String getEmail() {
        return email;
    }

    public String getRoleSlug() {
        return roleSlug;
    }

    public boolean isSuperAdmin() {
        return superAdmin;
    }

    public boolean hasPermission(String permission) {
        return superAdmin || permissions.contains(permission);
    }
}
