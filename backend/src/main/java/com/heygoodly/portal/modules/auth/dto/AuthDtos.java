package com.heygoodly.portal.modules.auth.dto;

import com.heygoodly.portal.modules.user.dto.response.UserSummaryResponse;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public final class AuthDtos {

    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record RefreshTokenRequest(
            @NotBlank String refreshToken
    ) {}

    public record LogoutRequest(
            String refreshToken
    ) {}

    public record Verify2FaRequest(
            @NotBlank String tempToken,
            @NotBlank String code
    ) {}

    public record Verify2FaSetupRequest(
            @NotBlank String code,
            String secretKey
    ) {}

    public record TwoFactorSetupResponse(
            String secretKey,
            String qrCodeUri,
            String issuer
    ) {}

    public record LoginResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            boolean requiresTwoFactor,
            String tempToken,
            UserSummaryResponse user
    ) {
        public static LoginResponse success(String accessToken, String refreshToken, UserSummaryResponse user) {
            return new LoginResponse(accessToken, refreshToken, "Bearer", false, null, user);
        }

        public static LoginResponse requires2Fa(String tempToken) {
            return new LoginResponse(null, null, null, true, tempToken, null);
        }
    }
}
