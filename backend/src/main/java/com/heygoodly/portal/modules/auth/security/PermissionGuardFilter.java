package com.heygoodly.portal.modules.auth.security;

import com.heygoodly.portal.common.dto.ApiResponse;
import jakarta.annotation.Priority;
import jakarta.inject.Inject;
import jakarta.ws.rs.Priorities;
import jakarta.ws.rs.container.ContainerRequestContext;
import jakarta.ws.rs.container.ContainerRequestFilter;
import jakarta.ws.rs.container.ResourceInfo;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.ext.Provider;

import java.lang.reflect.Method;

@Provider
@Priority(Priorities.AUTHORIZATION)
public class PermissionGuardFilter implements ContainerRequestFilter {

    @Context
    ResourceInfo resourceInfo;

    private final AuthContext authContext;

    @Inject
    public PermissionGuardFilter(AuthContext authContext) {
        this.authContext = authContext;
    }

    @Override
    public void filter(ContainerRequestContext requestContext) {
        if (resourceInfo == null) return;
        RequirePermission annotation = null;
        Method method = resourceInfo.getResourceMethod();
        if (method != null) {
            annotation = method.getAnnotation(RequirePermission.class);
        }
        if (annotation == null && resourceInfo.getResourceClass() != null) {
            annotation = resourceInfo.getResourceClass().getAnnotation(RequirePermission.class);
        }
        if (annotation == null || annotation.value().length == 0) {
            return;
        }
        if (!authContext.isAuthenticated()) {
            requestContext.abortWith(Response.status(Response.Status.UNAUTHORIZED)
                    .type(MediaType.APPLICATION_JSON)
                    .entity(ApiResponse.error("UNAUTHORIZED", "Authentication required."))
                    .build());
            return;
        }
        if (authContext.isSuperAdmin()) {
            return;
        }
        for (String required : annotation.value()) {
            if (authContext.hasPermission(required)) {
                return;
            }
        }
        requestContext.abortWith(Response.status(Response.Status.FORBIDDEN)
                .type(MediaType.APPLICATION_JSON)
                .entity(ApiResponse.error("FORBIDDEN", "Insufficient permissions."))
                .build());
    }
}
