package com.heygoodly.portal.modules.menu.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.menu.service.MenuService;
import com.heygoodly.portal.modules.menu.service.MenuService.MenuResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class MenuPublicResource {

    private final MenuService menuService;

    @Inject
    public MenuPublicResource(MenuService menuService) {
        this.menuService = menuService;
    }

    @GET @Path("/menus")
    public ApiResponse<List<MenuResponse>> getMenus(@QueryParam("position") @DefaultValue("main") String position) {
        return ApiResponse.success(menuService.getPublicMenus(position));
    }

    @GET @Path("/public/menus")
    public ApiResponse<List<MenuResponse>> getPublicMenus(@QueryParam("position") @DefaultValue("main") String position) {
        return ApiResponse.success(menuService.getPublicMenus(position));
    }

    @GET @Path("/menus/disabled-routes")
    public ApiResponse<List<String>> getDisabledRoutes() {
        return ApiResponse.success(menuService.getDisabledRoutes());
    }

    @GET @Path("/public/menus/disabled-routes")
    public ApiResponse<List<String>> getPublicDisabledRoutes() {
        return ApiResponse.success(menuService.getDisabledRoutes());
    }
}
