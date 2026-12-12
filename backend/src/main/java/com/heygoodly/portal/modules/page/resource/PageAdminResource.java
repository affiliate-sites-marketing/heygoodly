package com.heygoodly.portal.modules.page.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.page.service.PageService;
import com.heygoodly.portal.modules.page.service.PageService.PageDetailDto;
import com.heygoodly.portal.modules.page.service.PageService.PageRequest;
import com.heygoodly.portal.modules.page.service.PageService.ReorderItem;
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

@Path("/api/v1/admin/pages")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class PageAdminResource {

    public record ReorderRequest(List<ReorderItem> items) {}

    private final PageService pageService;

    @Inject
    public PageAdminResource(PageService pageService) {
        this.pageService = pageService;
    }

    @GET
    @RequirePermission(PermissionConstants.PAGE_VIEW)
    public ApiResponse<PageResponse<PageDetailDto>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("search") String search
    ) { return ApiResponse.ok(pageService.listAdmin(page, size, search)); }

    @GET @Path("/{id}")
    @RequirePermission(PermissionConstants.PAGE_VIEW)
    public ApiResponse<PageDetailDto> getById(@PathParam("id") Long id) { return ApiResponse.ok(pageService.getById(id)); }

    @POST
    @RequirePermission(PermissionConstants.PAGE_CREATE)
    public ApiResponse<PageDetailDto> create(@Valid PageRequest req) { return ApiResponse.created(pageService.create(req)); }

    @PUT @Path("/{id}")
    @RequirePermission(PermissionConstants.PAGE_UPDATE)
    public ApiResponse<PageDetailDto> update(@PathParam("id") Long id, @Valid PageRequest req) { return ApiResponse.ok(pageService.update(id, req)); }

    @DELETE @Path("/{id}")
    @RequirePermission(PermissionConstants.PAGE_DELETE)
    public ApiResponse<Void> delete(@PathParam("id") Long id) { pageService.delete(id); return ApiResponse.ok("Page deleted", null); }

    @PATCH @Path("/reorder")
    @RequirePermission(PermissionConstants.PAGE_UPDATE)
    public ApiResponse<Void> reorder(ReorderRequest req) { pageService.reorder(req != null ? req.items() : null); return ApiResponse.ok("Reordered", null); }
}
