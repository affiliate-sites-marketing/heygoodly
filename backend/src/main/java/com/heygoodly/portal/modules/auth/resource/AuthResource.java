package com.heygoodly.portal.modules.auth.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.LoginRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.LoginResponse;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.LogoutRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.RefreshTokenRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.TwoFactorSetupResponse;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.Verify2FaRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.Verify2FaSetupRequest;
import com.heygoodly.portal.modules.auth.security.AuthContext;
import com.heygoodly.portal.modules.auth.service.AuthService;
import com.heygoodly.portal.modules.user.dto.response.UserSummaryResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.List;

@Path("/api/v1/auth")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class AuthResource {

    private final AuthService authService;
    private final AuthContext authContext;

    @Inject
    public AuthResource(AuthService authService, AuthContext authContext) {
        this.authService = authService;
        this.authContext = authContext;
    }

    @POST @Path("/login")
    public ApiResponse<LoginResponse> login(@Valid LoginRequest request) {
        return ApiResponse.ok("Login successful", authService.login(request));
    }

    @POST @Path("/verify-2fa")
    public ApiResponse<LoginResponse> verify2Fa(@Valid Verify2FaRequest request) {
        return ApiResponse.ok("Login successful", authService.verify2Fa(request));
    }

    @POST @Path("/refresh")
    public ApiResponse<LoginResponse> refresh(@Valid RefreshTokenRequest request) {
        return ApiResponse.ok(authService.refreshToken(request));
    }

    @POST @Path("/logout")
    public ApiResponse<Void> logout(LogoutRequest request) {
        return ApiResponse.ok("Session logged out successfully.", null);
    }

    @GET @Path("/me")
    public ApiResponse<UserSummaryResponse> getProfile() {
        return ApiResponse.ok(authService.getCurrentUserProfile(requireUserId()));
    }

    @POST @Path("/2fa/initiate")
    public ApiResponse<TwoFactorSetupResponse> initiate2Fa() {
        return ApiResponse.ok(authService.initiate2Fa(requireUserId()));
    }

    @POST @Path("/2fa/confirm")
    public ApiResponse<List<String>> confirm2Fa(
            @Valid Verify2FaSetupRequest request,
            @QueryParam("secretKey") String secretKey
    ) {
        return ApiResponse.ok("Two-factor authentication enabled.", authService.confirm2Fa(requireUserId(), request, secretKey));
    }

    @POST @Path("/2fa/disable")
    public ApiResponse<Void> disable2Fa() {
        authService.disable2Fa(requireUserId());
        return ApiResponse.ok("Two-factor authentication disabled.", null);
    }

    private Long requireUserId() {
        if (!authContext.isAuthenticated()) {
            throw AppException.unauthorized("User is not authenticated.");
        }
        return authContext.getUserId();
    }
}
