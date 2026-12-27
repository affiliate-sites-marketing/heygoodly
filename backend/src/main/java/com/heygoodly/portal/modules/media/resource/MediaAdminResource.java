package com.heygoodly.portal.modules.media.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.modules.auth.security.RequirePermission;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import com.heygoodly.portal.modules.media.dto.MediaDtos.ImportStockImageRequest;
import com.heygoodly.portal.modules.media.dto.MediaDtos.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.MediaDtos.MediaUsageResponse;
import com.heygoodly.portal.modules.media.dto.MediaDtos.StockSearchResponse;
import com.heygoodly.portal.modules.media.dto.MediaDtos.UpdateMediaTagsRequest;
import com.heygoodly.portal.modules.media.service.MediaService;
import com.heygoodly.portal.modules.media.service.StockMediaService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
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
import org.jboss.resteasy.reactive.RestForm;
import org.jboss.resteasy.reactive.multipart.FileUpload;

import java.nio.file.Files;
import java.util.List;
import java.util.Map;

@Path("/api/v1/admin/media")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
@RequirePermission({PermissionConstants.FILE_UPLOAD, PermissionConstants.POST_VIEW})
public class MediaAdminResource {

    private final MediaService mediaService;
    private final StockMediaService stockMediaService;
    private final AuthContext authContext;

    @Inject
    public MediaAdminResource(MediaService mediaService, StockMediaService stockMediaService, AuthContext authContext) {
        this.mediaService = mediaService;
        this.stockMediaService = stockMediaService;
        this.authContext = authContext;
    }

    @GET
    public ApiResponse<PageResponse<MediaItemResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("24") int size,
            @QueryParam("category") String category,
            @QueryParam("search") String search,
            @QueryParam("includeDeleted") @DefaultValue("false") boolean includeDeleted
    ) {
        return ApiResponse.ok(mediaService.list(page, size, category, search, includeDeleted));
    }

    @POST @Path("/upload")
    @Consumes(MediaType.MULTIPART_FORM_DATA)
    public ApiResponse<MediaItemResponse> upload(
            @RestForm("file") FileUpload file,
            @RestForm("category") @DefaultValue("articles") String category,
            @RestForm("forceUpload") @DefaultValue("false") boolean forceUpload
    ) {
        if (file == null) throw AppException.badRequest("File is required.");
        try {
            byte[] bytes = Files.readAllBytes(file.uploadedFile());
            return ApiResponse.created(mediaService.uploadBytes(
                    bytes, file.fileName(), file.contentType(), category, List.of(),
                    authContext.getUserId(), forceUpload
            ));
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Failed to read uploaded file: " + ex.getMessage());
        }
    }

    @PUT @Path("/{id}/tags")
    @Consumes(MediaType.APPLICATION_JSON)
    public ApiResponse<MediaItemResponse> updateTags(@PathParam("id") Long id, UpdateMediaTagsRequest req) {
        return ApiResponse.ok(mediaService.updateTags(id, req != null ? req.tags() : List.of()));
    }

    @POST @Path("/{id}/replace")
    @Consumes(MediaType.MULTIPART_FORM_DATA)
    public ApiResponse<MediaItemResponse> replace(@PathParam("id") Long id, @RestForm("file") FileUpload file) {
        if (file == null) throw AppException.badRequest("File is required.");
        try {
            byte[] bytes = Files.readAllBytes(file.uploadedFile());
            return ApiResponse.ok(mediaService.replaceMedia(id, bytes, file.fileName(), file.contentType()));
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Failed to replace media: " + ex.getMessage());
        }
    }

    @GET @Path("/{id}/usage")
    public ApiResponse<MediaUsageResponse> usage(@PathParam("id") Long id) {
        return ApiResponse.ok(mediaService.getUsage(id));
    }

    @DELETE @Path("/{id}")
    public ApiResponse<Void> softDelete(@PathParam("id") Long id) {
        mediaService.softDelete(id);
        return ApiResponse.ok("Media moved to trash", null);
    }

    @DELETE @Path("/{id}/permanent")
    public ApiResponse<Void> permanentDelete(@PathParam("id") Long id) {
        mediaService.permanentDelete(id);
        return ApiResponse.ok("Media permanently deleted", null);
    }

    @GET @Path("/tags")
    public ApiResponse<List<String>> allTags() {
        return ApiResponse.ok(mediaService.listAllTags());
    }

    @GET @Path("/tags/counts")
    public ApiResponse<Map<String, Long>> tagCounts() {
        return ApiResponse.ok(mediaService.getTagCounts());
    }

    @GET @Path("/stock/search")
    public ApiResponse<StockSearchResponse> searchStock(
            @QueryParam("provider") @DefaultValue("unsplash") String provider,
            @QueryParam("q") String q,
            @QueryParam("page") @DefaultValue("1") int page,
            @QueryParam("perPage") @DefaultValue("20") int perPage
    ) {
        return ApiResponse.ok(stockMediaService.search(provider, q, page, perPage));
    }

    @POST @Path("/stock/import")
    @Consumes(MediaType.APPLICATION_JSON)
    public ApiResponse<MediaItemResponse> importStock(ImportStockImageRequest req) {
        return ApiResponse.created(stockMediaService.importImage(req, authContext.getUserId()));
    }

    @GET @Path("/pixabay/search")
    public ApiResponse<StockSearchResponse> searchPixabay(
            @QueryParam("q") String q,
            @QueryParam("page") @DefaultValue("1") int page,
            @QueryParam("perPage") @DefaultValue("20") int perPage
    ) {
        return ApiResponse.ok(stockMediaService.search("pixabay", q, page, perPage));
    }

    @POST @Path("/pixabay/import")
    @Consumes(MediaType.APPLICATION_JSON)
    public ApiResponse<MediaItemResponse> importPixabay(ImportStockImageRequest req) {
        return ApiResponse.created(stockMediaService.importImage(req, authContext.getUserId()));
    }
}
