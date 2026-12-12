package com.heygoodly.portal.modules.user.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import com.heygoodly.portal.modules.user.service.UserService;
import com.heygoodly.portal.modules.user.service.UserService.ChangePasswordRequest;
import com.heygoodly.portal.modules.user.service.UserService.LoginRecordDto;
import com.heygoodly.portal.modules.user.service.UserService.PreferenceDto;
import com.heygoodly.portal.modules.user.service.UserService.UpdateProfileRequest;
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

import java.util.List;
import java.util.Map;

@Path("/api/v1/profile")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class ProfileResource {

    public record PasswordPayload(String password) {}

    private final UserService userService;
    private final AuthContext authContext;

    @Inject
    public ProfileResource(UserService userService, AuthContext authContext) {
        this.userService = userService;
        this.authContext = authContext;
    }

    @GET public ApiResponse<Map<String, Object>> getProfile() { return ApiResponse.ok(userService.getProfile(authContext.getUserId())); }
    @PUT public ApiResponse<Map<String, Object>> updateProfile(UpdateProfileRequest req) { return ApiResponse.ok(userService.updateProfile(authContext.getUserId(), req)); }
    @PUT @Path("/password") public ApiResponse<Void> changePassword(ChangePasswordRequest req) { userService.changePassword(authContext.getUserId(), req); return ApiResponse.ok("Password updated successfully.", null); }
    @POST @Path("/verify-password") public ApiResponse<Map<String, Boolean>> verifyPassword(PasswordPayload req) { return ApiResponse.ok(Map.of("valid", userService.verifyPassword(authContext.getUserId(), req != null ? req.password() : null))); }

    @POST @Path("/2fa/unlock") public ApiResponse<Map<String, Object>> unlock2Fa(PasswordPayload req) { return ApiResponse.ok(userService.unlock2FaSecrets(authContext.getUserId(), req != null ? req.password() : null)); }
    @POST @Path("/2fa/regenerate-recovery-codes") public ApiResponse<List<String>> regenCodes(PasswordPayload req) { return ApiResponse.ok(userService.regenerateRecoveryCodes(authContext.getUserId(), req != null ? req.password() : null)); }

    @GET @Path("/sessions") public ApiResponse<List<LoginRecordDto>> sessions() { return ApiResponse.ok(userService.listLoginRecords(authContext.getUserId())); }
    @DELETE @Path("/sessions/{id}") public ApiResponse<Void> revokeSession(@PathParam("id") Long id) { userService.deleteLoginRecord(authContext.getUserId(), id); return ApiResponse.ok("Session revoked.", null); }
    @DELETE @Path("/sessions/other") public ApiResponse<Void> revokeOtherSessions() { userService.revokeOtherSessions(authContext.getUserId()); return ApiResponse.ok("Other sessions revoked.", null); }

    @GET @Path("/audit-logs")
    public ApiResponse<PageResponse<Map<String, Object>>> auditLogs(
            @QueryParam("page") @DefaultValue("0") int page, @QueryParam("size") @DefaultValue("20") int size
    ) { return ApiResponse.ok(userService.getProfileAuditLogs(authContext.getUserId(), page, size)); }

    @GET @Path("/notifications") public ApiResponse<Map<String, Object>> getNotifications() { return ApiResponse.ok(userService.getNotifications(authContext.getUserId())); }
    @PUT @Path("/notifications") public ApiResponse<Map<String, Object>> updateNotifications(Map<String, Object> prefs) { return ApiResponse.ok(userService.updateNotifications(authContext.getUserId(), prefs)); }

    @GET @Path("/preferences") public ApiResponse<PreferenceDto> getPreferences() { return ApiResponse.ok(userService.getPreferences(authContext.getUserId())); }
    @PUT @Path("/preferences") public ApiResponse<PreferenceDto> updatePreferences(PreferenceDto req) { return ApiResponse.ok(userService.updatePreferences(authContext.getUserId(), req)); }
}
