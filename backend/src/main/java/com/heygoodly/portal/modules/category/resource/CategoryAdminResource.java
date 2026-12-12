package com.heygoodly.portal.modules.category.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.category.service.CategoryService;
import com.heygoodly.portal.modules.category.service.CategoryService.CategoryRequest;
import com.heygoodly.portal.modules.category.service.CategoryService.CategoryResponse;
import com.heygoodly.portal.modules.category.service.CategoryService.ReorderItem;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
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

@Path("/api/v1/admin/categories")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class CategoryAdminResource {

    public record ReorderRequest(List<ReorderItem> items) {}

    private final CategoryService categoryService;

    @Inject
    public CategoryAdminResource(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GET
    @RequirePermission(PermissionConstants.CATEGORY_VIEW)
    public ApiResponse<PageResponse<CategoryResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("type") String type,
            @QueryParam("search") String search
    ) { return ApiResponse.ok(categoryService.listAdmin(page, size, type, search)); }

    @GET @Path("/{id}")
    @RequirePermission(PermissionConstants.CATEGORY_VIEW)
    public ApiResponse<CategoryResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(categoryService.getById(id)); }

    @POST
    @RequirePermission(PermissionConstants.CATEGORY_CREATE)
    public ApiResponse<CategoryResponse> create(@Valid CategoryRequest req) { return ApiResponse.created(categoryService.create(req)); }

    @PUT @Path("/{id}")
    @RequirePermission(PermissionConstants.CATEGORY_UPDATE)
    public ApiResponse<CategoryResponse> update(@PathParam("id") Long id, @Valid CategoryRequest req) { return ApiResponse.ok(categoryService.update(id, req)); }

    @DELETE @Path("/{id}")
    @RequirePermission(PermissionConstants.CATEGORY_DELETE)
    public ApiResponse<Void> delete(@PathParam("id") Long id) { categoryService.delete(id); return ApiResponse.ok("Category deleted", null); }

    @PATCH @Path("/reorder")
    @RequirePermission(PermissionConstants.CATEGORY_UPDATE)
    public ApiResponse<Void> reorder(ReorderRequest req) { categoryService.reorder(req != null ? req.items() : null); return ApiResponse.ok("Reordered", null); }
}
