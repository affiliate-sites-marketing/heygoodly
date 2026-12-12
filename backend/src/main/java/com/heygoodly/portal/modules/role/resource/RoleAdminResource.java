package com.heygoodly.portal.modules.role.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.role.service.RoleService;
import com.heygoodly.portal.modules.role.service.RoleService.PermissionDto;
import com.heygoodly.portal.modules.role.service.RoleService.RoleRequest;
import com.heygoodly.portal.modules.role.service.RoleService.RoleResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1/admin/roles")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RequirePermission(PermissionConstants.ROLE_VIEW)
@RunOnVirtualThread
public class RoleAdminResource {

    private final RoleService roleService;

    @Inject
    public RoleAdminResource(RoleService roleService) {
        this.roleService = roleService;
    }

    @GET
    public ApiResponse<PageResponse<RoleResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("20") int size
    ) { return ApiResponse.ok(roleService.list(page, size)); }

    @GET @Path("/permissions") public ApiResponse<List<PermissionDto>> listPermissions() { return ApiResponse.ok(roleService.listPermissions()); }
    @GET @Path("/{id}") public ApiResponse<RoleResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(roleService.getById(id)); }
    @POST @RequirePermission(PermissionConstants.ROLE_CREATE) public ApiResponse<RoleResponse> create(@Valid RoleRequest req) { return ApiResponse.created(roleService.create(req)); }
    @PUT @Path("/{id}") @RequirePermission(PermissionConstants.ROLE_UPDATE) public ApiResponse<RoleResponse> update(@PathParam("id") Long id, @Valid RoleRequest req) { return ApiResponse.ok(roleService.update(id, req)); }
    @DELETE @Path("/{id}") @RequirePermission(PermissionConstants.ROLE_DELETE) public ApiResponse<Void> delete(@PathParam("id") Long id) { roleService.delete(id); return ApiResponse.ok("Role deleted", null); }
}
