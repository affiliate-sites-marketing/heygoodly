package com.heygoodly.portal.modules.auth.security;

import com.heygoodly.portal.common.dto.ApiResponse;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Provider
@Priority(Priorities.AUTHENTICATION)
public class JwtAuthFilter implements ContainerRequestFilter {

    private final JwtService jwtService;
    private final AuthContext authContext;

    @Inject
    public JwtAuthFilter(JwtService jwtService, AuthContext authContext) {
        this.jwtService = jwtService;
        this.authContext = authContext;
    }

    @Override
    public void filter(ContainerRequestContext requestContext) {
        String path = requestContext.getUriInfo().getPath();
        if (!path.startsWith("/")) {
            path = "/" + path;
        }
        String authHeader = requestContext.getHeaderString(HttpHeaders.AUTHORIZATION);
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            try {
                Map<String, Object> claims = jwtService.parseToken(token);
                if (!"refresh".equals(claims.get("type"))) {
                    Long userId = Long.parseLong(String.valueOf(claims.get("sub")));
                    String email = claims.get("email") != null ? String.valueOf(claims.get("email")) : null;
                    String role = claims.get("role") != null ? String.valueOf(claims.get("role")) : null;
                    boolean superAdmin = Boolean.TRUE.equals(claims.get("superAdmin"));
                    Set<String> permSet = Collections.emptySet();
                    if (claims.get("permissions") instanceof List<?> list) {
                        permSet = new HashSet<>();
                        for (Object o : list) {
                            if (o != null) permSet.add(String.valueOf(o));
                        }
                    }
                    authContext.populate(userId, email, role, superAdmin, permSet);
                }
            } catch (Exception ignored) {
                // Handled below if route requires auth
            }
        }

        boolean requiresAuth = path.startsWith("/api/v1/admin/")
                || path.startsWith("/api/v1/profile")
                || path.equals("/api/v1/auth/me")
                || path.startsWith("/api/v1/auth/2fa/");

        if (requiresAuth && !authContext.isAuthenticated()) {
            requestContext.abortWith(
                    Response.status(Response.Status.UNAUTHORIZED)
                            .type(MediaType.APPLICATION_JSON)
                            .entity(ApiResponse.error("UNAUTHORIZED", "Authentication required."))
                            .build()
            );
        }
    }
}
