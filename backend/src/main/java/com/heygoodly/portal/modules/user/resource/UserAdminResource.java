package com.heygoodly.portal.modules.user.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.user.service.UserService;
import com.heygoodly.portal.modules.user.service.UserService.LoginRecordDto;
import com.heygoodly.portal.modules.user.service.UserService.UserDetailResponse;
import com.heygoodly.portal.modules.user.service.UserService.UserRequest;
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
import java.util.Map;

@Path("/api/v1/admin/users")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RequirePermission(PermissionConstants.USER_VIEW)
@RunOnVirtualThread
public class UserAdminResource {

    private final UserService userService;

    @Inject
    public UserAdminResource(UserService userService) {
        this.userService = userService;
    }

    @GET
    public ApiResponse<PageResponse<UserDetailResponse>> list(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("20") int size,
            @QueryParam("search") String search
    ) { return ApiResponse.ok(userService.listAdmin(page, size, search)); }

    @GET @Path("/{id}") public ApiResponse<UserDetailResponse> getById(@PathParam("id") Long id) { return ApiResponse.ok(userService.getById(id)); }
    @POST @RequirePermission(PermissionConstants.USER_CREATE) public ApiResponse<UserDetailResponse> create(@Valid UserRequest req) { return ApiResponse.created(userService.create(req)); }
    @PUT @Path("/{id}") @RequirePermission(PermissionConstants.USER_UPDATE) public ApiResponse<UserDetailResponse> update(@PathParam("id") Long id, @Valid UserRequest req) { return ApiResponse.ok(userService.update(id, req)); }
    @PATCH @Path("/{id}/status") @RequirePermission(PermissionConstants.USER_UPDATE) public ApiResponse<UserDetailResponse> toggleStatus(@PathParam("id") Long id, Map<String, Boolean> body) { return ApiResponse.ok(userService.toggleStatus(id, body != null ? body.get("isActive") : null)); }
    @POST @Path("/{id}/reset-2fa") @RequirePermission(PermissionConstants.USER_2FA_RESET) public ApiResponse<Void> reset2Fa(@PathParam("id") Long id) { userService.reset2Fa(id); return ApiResponse.ok("2FA has been reset.", null); }
    @DELETE @Path("/{id}") @RequirePermission(PermissionConstants.USER_DELETE) public ApiResponse<Void> delete(@PathParam("id") Long id) { userService.delete(id); return ApiResponse.ok("User deleted", null); }

    @GET @Path("/{id}/logins") public ApiResponse<List<LoginRecordDto>> listLogins(@PathParam("id") Long id) { return ApiResponse.ok(userService.listLoginRecords(id)); }
    @POST @Path("/{id}/logins") public ApiResponse<LoginRecordDto> createLogin(@PathParam("id") Long id, LoginRecordDto req) { return ApiResponse.created(userService.createLoginRecord(id, req)); }
    @PUT @Path("/{id}/logins/{recordId}") public ApiResponse<LoginRecordDto> updateLogin(@PathParam("id") Long id, @PathParam("recordId") Long recordId, LoginRecordDto req) { return ApiResponse.ok(userService.updateLoginRecord(id, recordId, req)); }
    @DELETE @Path("/{id}/logins/{recordId}") public ApiResponse<Void> deleteLogin(@PathParam("id") Long id, @PathParam("recordId") Long recordId) { userService.deleteLoginRecord(id, recordId); return ApiResponse.ok("Deleted", null); }
    @DELETE @Path("/{id}/logins") public ApiResponse<Void> deleteAllLogins(@PathParam("id") Long id) { userService.deleteAllLoginRecords(id); return ApiResponse.ok("Deleted", null); }
}
