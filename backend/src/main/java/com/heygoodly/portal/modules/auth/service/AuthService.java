package com.heygoodly.portal.modules.auth.service;

import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.LoginRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.LoginResponse;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.RefreshTokenRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.TwoFactorSetupResponse;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.Verify2FaRequest;
import com.heygoodly.portal.modules.auth.dto.AuthDtos.Verify2FaSetupRequest;
import com.heygoodly.portal.modules.auth.security.JwtService;
import com.heygoodly.portal.modules.auth.security.LoginBruteForceGuard;
import com.heygoodly.portal.modules.auth.security.TotpService;
import com.heygoodly.portal.modules.user.dto.response.UserSummaryResponse;
import com.heygoodly.portal.modules.user.entity.UserEntity;
import com.heygoodly.portal.modules.user.repository.UserRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@ApplicationScoped
public class AuthService {

    private final UserRepository userRepo;
    private final JwtService jwtService;
    private final TotpService totpService;
    private final JsonUtils jsonUtils;
    private final LoginBruteForceGuard bruteForceGuard;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @ConfigProperty(name = "app.two-factor.issuer", defaultValue = "HeyGoodlyProCMS")
    String twoFactorIssuer;

    @Inject
    public AuthService(UserRepository userRepo, JwtService jwtService, TotpService totpService, JsonUtils jsonUtils, LoginBruteForceGuard bruteForceGuard) {
        this.userRepo = userRepo;
        this.jwtService = jwtService;
        this.totpService = totpService;
        this.jsonUtils = jsonUtils;
        this.bruteForceGuard = bruteForceGuard;
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        String emailKey = "login:" + request.email().trim().toLowerCase();
        bruteForceGuard.checkNotLocked(emailKey);

        UserEntity user = userRepo.findByEmailWithRoleAndPermissions(request.email().trim())
                .orElse(null);
        if (user == null) {
            bruteForceGuard.recordFailure(emailKey);
            throw AppException.unauthorized("Invalid email or password.");
        }

        if (!Boolean.TRUE.equals(user.isActive)) {
            throw AppException.forbidden("Account is disabled.");
        }
        if (!passwordEncoder.matches(request.password(), user.passwordHash)) {
            bruteForceGuard.recordFailure(emailKey);
            throw AppException.unauthorized("Invalid email or password.");
        }

        bruteForceGuard.reset(emailKey);
        if (Boolean.TRUE.equals(user.twoFactorEnabled) && user.twoFactorSecret != null && !user.twoFactorSecret.isBlank()) {
            return LoginResponse.requires2Fa(jwtService.generateTemp2FaToken(user.id));
        }

        user.lastLoginAt = Instant.now();
        user.loginCount = (user.loginCount == null ? 0 : user.loginCount) + 1;
        return issueTokens(user);
    }

    @Transactional
    public LoginResponse verify2Fa(Verify2FaRequest request) {
        java.util.Map<String, Object> claims;
        try {
            claims = jwtService.parseToken(request.tempToken());
        } catch (Exception ex) {
            throw AppException.unauthorized("2FA session expired. Please login again.");
        }
        if (!"temp_2fa".equals(claims.get("type"))) {
            throw AppException.unauthorized("Invalid 2FA token.");
        }
        Long userId = Long.parseLong(String.valueOf(claims.get("sub")));
        String twoFaKey = "2fa:" + userId;
        bruteForceGuard.checkNotLocked(twoFaKey);

        UserEntity user = findActiveUserWithPermissions(userId);

        boolean validTotp = totpService.verifyCode(user.twoFactorSecret, request.code());
        if (!validTotp) {
            List<String> recovery = new ArrayList<>(jsonUtils.parseStringList(user.twoFactorRecoveryCodes));
            String normalizedCode = request.code().trim().toUpperCase();
            if (!recovery.remove(normalizedCode)) {
                bruteForceGuard.recordFailure(twoFaKey);
                throw AppException.unauthorized("Invalid 2FA verification code.");
            }
            user.twoFactorRecoveryCodes = jsonUtils.toJson(recovery);
        }

        bruteForceGuard.reset(twoFaKey);

        user.lastLoginAt = Instant.now();
        user.loginCount = (user.loginCount == null ? 0 : user.loginCount) + 1;
        return issueTokens(user);
    }

    @Transactional
    public TwoFactorSetupResponse initiate2Fa(Long userId) {
        UserEntity user = findActiveUserWithPermissions(userId);
        String secret = totpService.generateSecret();
        user.twoFactorSecret = secret;
        String uri = totpService.buildOtpAuthUri(twoFactorIssuer, user.email, secret);
        return new TwoFactorSetupResponse(secret, uri, twoFactorIssuer);
    }

    @Transactional
    public List<String> confirm2Fa(Long userId, Verify2FaSetupRequest request, String secretParam) {
        UserEntity user = findActiveUserWithPermissions(userId);
        String secret = (secretParam != null && !secretParam.isBlank()) ? secretParam
                : (request.secretKey() != null && !request.secretKey().isBlank() ? request.secretKey() : user.twoFactorSecret);
        if (secret == null || secret.isBlank()) {
            throw AppException.badRequest("2FA setup was not initiated.");
        }
        if (!totpService.verifyCode(secret, request.code())) {
            throw AppException.badRequest("Invalid 6-digit authenticator code.");
        }
        List<String> recoveryCodes = totpService.generateRecoveryCodes(8);
        user.twoFactorSecret = secret;
        user.twoFactorEnabled = true;
        user.twoFactorRecoveryCodes = jsonUtils.toJson(recoveryCodes);
        return recoveryCodes;
    }

    @Transactional
    public void disable2Fa(Long userId) {
        UserEntity user = findActiveUserWithPermissions(userId);
        user.twoFactorEnabled = false;
        user.twoFactorSecret = null;
        user.twoFactorRecoveryCodes = null;
    }

    @Transactional
    public LoginResponse refreshToken(RefreshTokenRequest request) {
        java.util.Map<String, Object> claims;
        try {
            claims = jwtService.parseToken(request.refreshToken());
        } catch (Exception ex) {
            throw AppException.unauthorized("Invalid or expired refresh token.");
        }
        if (!"refresh".equals(claims.get("type"))) {
            throw AppException.unauthorized("Invalid refresh token type.");
        }
        Long userId = Long.parseLong(String.valueOf(claims.get("sub")));
        UserEntity user = findActiveUserWithPermissions(userId);
        return issueTokens(user);
    }

    public UserSummaryResponse getCurrentUserProfile(Long userId) {
        return toSummary(findActiveUserWithPermissions(userId));
    }

    private UserEntity findActiveUserWithPermissions(Long userId) {
        UserEntity user = userRepo.findByIdWithRoleAndPermissions(userId)
                .orElseThrow(() -> AppException.unauthorized("User not found."));
        if (!Boolean.TRUE.equals(user.isActive)) {
            throw AppException.forbidden("Account is disabled.");
        }
        return user;
    }

    private LoginResponse issueTokens(UserEntity user) {
        String roleSlug = user.role != null ? user.role.slug : "user";
        List<String> perms = (user.role != null && user.role.permissions != null)
                ? user.role.permissions.stream().map(p -> p.code).toList()
                : List.of();
        String accessToken = jwtService.generateAccessToken(
                user.id, user.email, roleSlug, Boolean.TRUE.equals(user.isSuperAdmin), perms
        );
        String refreshToken = jwtService.generateRefreshToken(user.id);
        return LoginResponse.success(accessToken, refreshToken, toSummary(user));
    }

    private UserSummaryResponse toSummary(UserEntity user) {
        return new UserSummaryResponse(
                user.id,
                user.fullName,
                user.email,
                user.role != null ? user.role.name : null,
                user.role != null ? user.role.slug : null,
                user.avatar,
                Boolean.TRUE.equals(user.isSuperAdmin),
                Boolean.TRUE.equals(user.twoFactorEnabled)
        );
    }
}
