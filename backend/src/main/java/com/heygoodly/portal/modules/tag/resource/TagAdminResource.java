package com.heygoodly.portal.modules.tag.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.tag.service.TagService;
import com.heygoodly.portal.modules.tag.service.TagService.TagRequest;
import com.heygoodly.portal.modules.tag.service.TagService.TagResponse;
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

@Path("/api/v1/admin/tags")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class TagAdminResource {

    private final TagService tagService;

    @Inject
    public TagAdminResource(TagService tagService) {
        this.tagService = tagService;
    }

    @GET
    @RequirePermission(PermissionConstants.TAG_VIEW)
    public ApiResponse<PageResponse<TagResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("search") String search
    ) { return ApiResponse.ok(tagService.listAdmin(page, size, search)); }

    @GET @Path("/featured")
    @RequirePermission(PermissionConstants.TAG_VIEW)
    public ApiResponse<List<TagResponse>> featured() { return ApiResponse.ok(tagService.listActive(true)); }

    @GET @Path("/{id}")
    @RequirePermission(PermissionConstants.TAG_VIEW)
    public ApiResponse<TagResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(tagService.getById(id)); }

    @POST
    @RequirePermission(PermissionConstants.TAG_CREATE)
    public ApiResponse<TagResponse> create(@Valid TagRequest req) { return ApiResponse.created(tagService.create(req)); }

    @PUT @Path("/{id}")
    @RequirePermission(PermissionConstants.TAG_UPDATE)
    public ApiResponse<TagResponse> update(@PathParam("id") Long id, @Valid TagRequest req) { return ApiResponse.ok(tagService.update(id, req)); }

    @DELETE @Path("/{id}")
    @RequirePermission(PermissionConstants.TAG_DELETE)
    public ApiResponse<Void> delete(@PathParam("id") Long id) { tagService.delete(id); return ApiResponse.ok("Tag deleted", null); }
}
