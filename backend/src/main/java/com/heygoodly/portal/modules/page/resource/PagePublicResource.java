package com.heygoodly.portal.modules.page.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.page.service.PageService;
import com.heygoodly.portal.modules.page.service.PageService.PageDetailDto;
import com.heygoodly.portal.modules.page.service.PageService.PageSummaryDto;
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
public class PagePublicResource {

    private final PageService pageService;

    @Inject
    public PagePublicResource(PageService pageService) {
        this.pageService = pageService;
    }

    @GET @Path("/pages")
    public ApiResponse<List<PageSummaryDto>> list() { return ApiResponse.success(pageService.listPublic()); }

    @GET @Path("/public/pages")
    public ApiResponse<List<PageSummaryDto>> listPublic() { return ApiResponse.success(pageService.listPublic()); }

    @GET @Path("/pages/{slug}")
    public ApiResponse<PageDetailDto> getBySlug(@PathParam("slug") String slug) { return ApiResponse.success(pageService.getPublicBySlug(slug)); }

    @GET @Path("/public/pages/{slug}")
    public ApiResponse<PageDetailDto> getPublicBySlug(@PathParam("slug") String slug) { return ApiResponse.success(pageService.getPublicBySlug(slug)); }
}
