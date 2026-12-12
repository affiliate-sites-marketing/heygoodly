package com.heygoodly.portal.modules.post.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.post.service.PostAdminService;
import com.heygoodly.portal.modules.post.service.PostAdminService.PostRequest;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostDetailResponse;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostSummaryResponse;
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

import java.util.Map;

@Path("/api/v1/admin/posts")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class PostAdminResource {

    private final PostAdminService postAdminService;
    private final AuthContext authContext;

    @Inject
    public PostAdminResource(PostAdminService postAdminService, AuthContext authContext) {
        this.postAdminService = postAdminService;
        this.authContext = authContext;
    }

    @GET @Path("/stats")
    @RequirePermission(PermissionConstants.POST_VIEW)
    public ApiResponse<Map<String, Object>> stats() { return ApiResponse.ok(postAdminService.stats()); }

    @GET
    @RequirePermission(PermissionConstants.POST_VIEW)
    public ApiResponse<PageResponse<PostSummaryResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("categoryId") Long categoryId, @QueryParam("storeId") Long storeId,
            @QueryParam("status") String status, @QueryParam("search") String search
    ) { return ApiResponse.ok(postAdminService.list(page, size, categoryId, storeId, status, search)); }

    @GET @Path("/{id}")
    @RequirePermission(PermissionConstants.POST_VIEW)
    public ApiResponse<PostDetailResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(postAdminService.getById(id)); }

    @POST
    @RequirePermission(PermissionConstants.POST_CREATE)
    public ApiResponse<PostSummaryResponse> create(@Valid PostRequest req) { return ApiResponse.created(postAdminService.create(authContext.getUserId(), req)); }

    @PUT @Path("/{id}")
    @RequirePermission(PermissionConstants.POST_UPDATE)
    public ApiResponse<PostSummaryResponse> update(@PathParam("id") Long id, @Valid PostRequest req) { return ApiResponse.ok(postAdminService.update(id, req)); }

    @POST @Path("/{id}/clone")
    @RequirePermission(PermissionConstants.POST_CLONE)
    public ApiResponse<PostSummaryResponse> clonePost(@PathParam("id") Long id) { return ApiResponse.created(postAdminService.clonePost(id, authContext.getUserId())); }

    @DELETE @Path("/{id}")
    @RequirePermission(PermissionConstants.POST_DELETE)
    public ApiResponse<Void> delete(@PathParam("id") Long id) { postAdminService.delete(id); return ApiResponse.ok("Post deleted", null); }
}
