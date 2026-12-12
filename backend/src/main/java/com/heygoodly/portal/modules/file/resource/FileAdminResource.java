package com.heygoodly.portal.modules.file.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.media.dto.MediaDtos.MediaItemResponse;
import com.heygoodly.portal.modules.media.service.MediaService;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import org.jboss.resteasy.reactive.RestForm;
import org.jboss.resteasy.reactive.multipart.FileUpload;

import java.nio.file.Files;
import java.util.List;
import java.util.Map;

@Path("/api/v1/admin/files")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class FileAdminResource {

    private final MediaService mediaService;
    private final MinioStorageService storageService;
    private final AuthContext authContext;

    @Inject
    public FileAdminResource(MediaService mediaService, MinioStorageService storageService, AuthContext authContext) {
        this.mediaService = mediaService;
        this.storageService = storageService;
        this.authContext = authContext;
    }

    @POST @Path("/upload")
    @Consumes(MediaType.MULTIPART_FORM_DATA)
    @RequirePermission(PermissionConstants.FILE_UPLOAD)
    public ApiResponse<Map<String, Object>> upload(
            @RestForm("file") FileUpload file,
            @RestForm("folder") @DefaultValue("general") String folder
    ) {
        if (file == null) throw AppException.badRequest("File is required.");
        try {
            MediaItemResponse item = mediaService.uploadBytes(
                    Files.readAllBytes(file.uploadedFile()),
                    file.fileName(), file.contentType(), folder, List.of(),
                    authContext.getUserId(), true
            );
            return ApiResponse.created(Map.of("url", item.url(), "objectKey", item.objectKey(), "id", item.id()));
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("File upload failed: " + ex.getMessage());
        }
    }

    @DELETE
    @RequirePermission(PermissionConstants.FILE_DELETE)
    public ApiResponse<Void> delete(@QueryParam("objectKey") String objectKey) {
        storageService.deleteObject(objectKey);
        return ApiResponse.ok("File deleted", null);
    }
}
