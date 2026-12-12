package com.heygoodly.portal.modules.category.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.category.service.CategoryService;
import com.heygoodly.portal.modules.category.service.CategoryService.CategoryResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class CategoryPublicResource {

    private final CategoryService categoryService;

    @Inject
    public CategoryPublicResource(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GET @Path("/categories")
    public ApiResponse<PageResponse<CategoryResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search,
            @QueryParam("type") @DefaultValue("post") String type
    ) { return ApiResponse.ok(categoryService.listPublic(page, size, type, search)); }

    @GET @Path("/public/categories")
    public ApiResponse<PageResponse<CategoryResponse>> listPublic(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search,
            @QueryParam("type") @DefaultValue("post") String type
    ) { return ApiResponse.ok(categoryService.listPublic(page, size, type, search)); }

    @GET @Path("/categories/home")
    public ApiResponse<List<CategoryResponse>> home() { return ApiResponse.ok(categoryService.listHome()); }

    @GET @Path("/public/categories/home")
    public ApiResponse<List<CategoryResponse>> homePublic() { return ApiResponse.ok(categoryService.listHome()); }

    @GET @Path("/categories/{slug}")
    public ApiResponse<CategoryResponse> bySlug(@PathParam("slug") String slug) { return ApiResponse.ok(categoryService.getPublicBySlug(slug)); }

    @GET @Path("/public/categories/{slug}")
    public ApiResponse<CategoryResponse> bySlugPublic(@PathParam("slug") String slug) { return ApiResponse.ok(categoryService.getPublicBySlug(slug)); }
}
