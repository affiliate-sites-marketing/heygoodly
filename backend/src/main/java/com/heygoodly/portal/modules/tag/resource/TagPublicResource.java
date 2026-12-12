package com.heygoodly.portal.modules.tag.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.tag.service.TagService;
import com.heygoodly.portal.modules.tag.service.TagService.TagResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class TagPublicResource {

    private final TagService tagService;

    @Inject
    public TagPublicResource(TagService tagService) {
        this.tagService = tagService;
    }

    @GET @Path("/tags") public ApiResponse<List<TagResponse>> all() { return ApiResponse.ok(tagService.listActive(false)); }
    @GET @Path("/public/tags") public ApiResponse<List<TagResponse>> allPublic() { return ApiResponse.ok(tagService.listActive(false)); }
    @GET @Path("/tags/featured") public ApiResponse<List<TagResponse>> featured() { return ApiResponse.ok(tagService.listActive(true)); }
    @GET @Path("/public/tags/featured") public ApiResponse<List<TagResponse>> featuredPublic() { return ApiResponse.ok(tagService.listActive(true)); }
    @GET @Path("/tags/trending") public ApiResponse<List<String>> trending() { return ApiResponse.ok(tagService.listTrending()); }
    @GET @Path("/public/tags/trending") public ApiResponse<List<String>> trendingPublic() { return ApiResponse.ok(tagService.listTrending()); }
    @GET @Path("/tags/{slug}") public ApiResponse<TagResponse> bySlug(@PathParam("slug") String slug) { return ApiResponse.ok(tagService.getPublicBySlug(slug)); }
    @GET @Path("/public/tags/{slug}") public ApiResponse<TagResponse> bySlugPublic(@PathParam("slug") String slug) { return ApiResponse.ok(tagService.getPublicBySlug(slug)); }
}
