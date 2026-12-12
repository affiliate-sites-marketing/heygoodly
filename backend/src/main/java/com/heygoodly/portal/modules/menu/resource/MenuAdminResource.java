package com.heygoodly.portal.modules.menu.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.menu.service.MenuService;
import com.heygoodly.portal.modules.menu.service.MenuService.MenuRequest;
import com.heygoodly.portal.modules.menu.service.MenuService.MenuResponse;
import com.heygoodly.portal.modules.menu.service.MenuService.ReorderItem;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PATCH;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1/admin/menus")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission(PermissionConstants.MENU_MANAGE)
public class MenuAdminResource {

    public record ReorderRequest(List<ReorderItem> items) {}

    private final MenuService menuService;

    @Inject
    public MenuAdminResource(MenuService menuService) {
        this.menuService = menuService;
    }

    @GET
    public ApiResponse<List<MenuResponse>> list(@QueryParam("position") String position) {
        return ApiResponse.ok(menuService.listAdmin(position));
    }

    @GET @Path("/{id}")
    public ApiResponse<MenuResponse> getById(@PathParam("id") Long id) {
        return ApiResponse.ok(menuService.getById(id));
    }

    @POST
    public ApiResponse<MenuResponse> create(@Valid MenuRequest req) {
        return ApiResponse.created(menuService.create(req));
    }

    @PUT @Path("/{id}")
    public ApiResponse<MenuResponse> update(@PathParam("id") Long id, @Valid MenuRequest req) {
        return ApiResponse.ok(menuService.update(id, req));
    }

    @DELETE @Path("/{id}")
    public ApiResponse<Void> delete(@PathParam("id") Long id) {
        menuService.delete(id);
        return ApiResponse.ok("Menu deleted", null);
    }

    @PATCH @Path("/reorder")
    public ApiResponse<Void> reorder(ReorderRequest req) {
        menuService.reorder(req != null ? req.items() : null);
        return ApiResponse.ok("Reordered", null);
    }
}
