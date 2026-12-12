package com.heygoodly.portal.modules.post.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.post.service.PostPublicService;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostDetailResponse;
import com.heygoodly.portal.modules.post.service.PostPublicService.PostSummaryResponse;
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
public class PostPublicResource {

    private final PostPublicService postPublicService;

    @Inject
    public PostPublicResource(PostPublicService postPublicService) {
        this.postPublicService = postPublicService;
    }

    @GET @Path("/posts/featured")
    public ApiResponse<List<PostSummaryResponse>> featured() {
        return ApiResponse.ok(postPublicService.getHomeFeatured());
    }

    @GET @Path("/public/posts/featured")
    public ApiResponse<List<PostSummaryResponse>> featuredPublic() {
        return ApiResponse.ok(postPublicService.getHomeFeatured());
    }

    @GET @Path("/posts/editor-picks")
    public ApiResponse<List<PostSummaryResponse>> editorPicks() {
        return ApiResponse.ok(postPublicService.getEditorPicks());
    }

    @GET @Path("/public/posts/editor-picks")
    public ApiResponse<List<PostSummaryResponse>> editorPicksPublic() {
        return ApiResponse.ok(postPublicService.getEditorPicks());
    }

    @GET @Path("/posts")
    public ApiResponse<PageResponse<PostSummaryResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("12") int size,
            @QueryParam("categoryId") Long categoryId,
            @QueryParam("category") String category,
            @QueryParam("categorySlug") String categorySlug,
            @QueryParam("storeSlug") String storeSlug,
            @QueryParam("search") String search,
            @QueryParam("featured") Boolean featured
    ) {
        String resolvedCat = (categorySlug != null && !categorySlug.isBlank()) ? categorySlug : category;
        return ApiResponse.ok(postPublicService.getPublicPosts(page, size, categoryId, resolvedCat, storeSlug, search, featured));
    }

    @GET @Path("/public/posts")
    public ApiResponse<PageResponse<PostSummaryResponse>> listPublic(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("12") int size,
            @QueryParam("categoryId") Long categoryId,
            @QueryParam("category") String category,
            @QueryParam("categorySlug") String categorySlug,
            @QueryParam("storeSlug") String storeSlug,
            @QueryParam("search") String search,
            @QueryParam("featured") Boolean featured
    ) {
        String resolvedCat = (categorySlug != null && !categorySlug.isBlank()) ? categorySlug : category;
        return ApiResponse.ok(postPublicService.getPublicPosts(page, size, categoryId, resolvedCat, storeSlug, search, featured));
    }

    @GET @Path("/posts/{slug}")
    public ApiResponse<PostDetailResponse> bySlug(@PathParam("slug") String slug) {
        return ApiResponse.ok(postPublicService.getPostBySlug(slug));
    }

    @GET @Path("/public/posts/{slug}")
    public ApiResponse<PostDetailResponse> bySlugPublic(@PathParam("slug") String slug) {
        return ApiResponse.ok(postPublicService.getPostBySlug(slug));
    }
}
