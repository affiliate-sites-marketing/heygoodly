package com.heygoodly.portal.modules.user.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.JsonUtils;
import com.heygoodly.portal.modules.audit.entity.AuditLogEntity;
import com.heygoodly.portal.modules.audit.repository.AuditLogRepository;
import com.heygoodly.portal.modules.auth.security.TotpService;
import com.heygoodly.portal.modules.role.entity.RoleEntity;
import com.heygoodly.portal.modules.role.repository.RoleRepository;
import com.heygoodly.portal.modules.user.entity.UserEntity;
import com.heygoodly.portal.modules.user.entity.UserLoginRecordEntity;
import com.heygoodly.portal.modules.user.entity.UserPreferenceEntity;
import com.heygoodly.portal.modules.user.repository.UserLoginRecordRepository;
import com.heygoodly.portal.modules.user.repository.UserPreferenceRepository;
import com.heygoodly.portal.modules.user.repository.UserRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class UserService {

    public record UserDetailResponse(
            Long id, String fullName, String email, String phone, String avatar,
            Long roleId, String roleName, String roleSlug,
            boolean isSuperAdmin, boolean isActive, boolean twoFactorEnabled,
            String department, Instant lastLoginAt, Integer loginCount, Instant createdAt
    ) {}

    public record UserRequest(
            @NotBlank(message = "Full name is required") String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Invalid email format") String email,
            String password, String phone, String avatar, Long roleId, Boolean isActive, String department
    ) {}
    public record UpdateProfileRequest(String fullName, String phone, String avatar, String department, String timezone, String bio) {}
    public record ChangePasswordRequest(String currentPassword, String newPassword) {}
    public record LoginRecordDto(Long id, Long userId, String ipAddress, String location, String device, String authMethod, String status, String duration, Instant createdAt) {}
    public record PreferenceDto(String themeMode, String locale) {}

    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final UserRepository userRepo;
    private final RoleRepository roleRepo;
    private final UserLoginRecordRepository loginRecordRepo;
    private final UserPreferenceRepository preferenceRepo;
    private final AuditLogRepository auditRepo;
    private final JsonUtils jsonUtils;
    private final TotpService totpService;

    @Inject
    public UserService(
            UserRepository userRepo,
            RoleRepository roleRepo,
            UserLoginRecordRepository loginRecordRepo,
            UserPreferenceRepository preferenceRepo,
            AuditLogRepository auditRepo,
            JsonUtils jsonUtils,
            TotpService totpService
    ) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.loginRecordRepo = loginRecordRepo;
        this.preferenceRepo = preferenceRepo;
        this.auditRepo = auditRepo;
        this.jsonUtils = jsonUtils;
        this.totpService = totpService;
    }

    public PageResponse<UserDetailResponse> listAdmin(int page, int size, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        Sort sort = Sort.by("id", Sort.Direction.Descending);
        PanacheQuery<UserEntity> query = (search != null && !search.isBlank())
                ? userRepo.find("isDeleted = false and (lower(fullName) like lower(?1) or lower(email) like lower(?1))", sort, "%" + search.trim() + "%")
                : userRepo.find("isDeleted = false", sort);
        long total = query.count();
        List<UserDetailResponse> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDto).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    public UserDetailResponse getById(Long id) { return toDto(findActive(id)); }

    @Transactional
    public UserDetailResponse create(UserRequest req) {
        UserEntity u = new UserEntity();
        u.fullName = req.fullName().trim();
        u.email = req.email().trim().toLowerCase();
        u.passwordHash = passwordEncoder.encode(req.password() != null ? req.password() : "ChangeMe123!");
        u.phone = req.phone();
        u.avatar = req.avatar();
        u.department = req.department();
        u.isActive = req.isActive() != null ? req.isActive() : true;
        RoleEntity role = req.roleId() != null ? roleRepo.findById(req.roleId()) : null;
        if (role == null) throw AppException.badRequest("Valid roleId is required.");
        u.role = role;
        userRepo.persist(u);
        return toDto(u);
    }

    @Transactional
    public UserDetailResponse update(Long id, UserRequest req) {
        UserEntity u = findActive(id);
        if (req.fullName() != null) u.fullName = req.fullName().trim();
        if (req.phone() != null) u.phone = req.phone();
        if (req.avatar() != null) u.avatar = req.avatar();
        if (req.department() != null) u.department = req.department();
        if (req.isActive() != null) u.isActive = req.isActive();
        if (req.password() != null && !req.password().isBlank()) u.passwordHash = passwordEncoder.encode(req.password());
        if (req.roleId() != null) {
            RoleEntity role = roleRepo.findById(req.roleId());
            if (role != null) u.role = role;
        }
        return toDto(u);
    }

    @Transactional
    public UserDetailResponse toggleStatus(Long id, Boolean explicitActive) {
        UserEntity u = findActive(id);
        u.isActive = explicitActive != null ? explicitActive : !Boolean.TRUE.equals(u.isActive);
        return toDto(u);
    }

    @Transactional
    public void reset2Fa(Long id) {
        UserEntity u = findActive(id);
        u.twoFactorEnabled = false;
        u.twoFactorSecret = null;
        u.twoFactorRecoveryCodes = null;
    }

    @Transactional
    public void delete(Long id) {
        UserEntity u = findActive(id);
        if (Boolean.TRUE.equals(u.isSuperAdmin)) throw AppException.badRequest("Cannot delete super admin.");
        u.isDeleted = true;
    }

    // --- User Login Records / Sessions ---
    public List<LoginRecordDto> listLoginRecords(Long userId) {
        return loginRecordRepo.find("userId = ?1", Sort.by("createdAt", Sort.Direction.Descending).and("id", Sort.Direction.Descending), userId)
                .page(Page.of(0, 50)).list().stream().map(this::toLoginDto).toList();
    }

    @Transactional
    public LoginRecordDto createLoginRecord(Long userId, LoginRecordDto req) {
        UserLoginRecordEntity r = new UserLoginRecordEntity();
        r.userId = userId;
        r.ipAddress = req != null && req.ipAddress() != null ? req.ipAddress() : "127.0.0.1";
        r.location = req != null ? req.location() : null;
        r.device = req != null ? req.device() : null;
        r.authMethod = req != null && req.authMethod() != null ? req.authMethod() : "PASSWORD";
        r.status = req != null && req.status() != null ? req.status() : "ACTIVE";
        r.duration = req != null ? req.duration() : null;
        loginRecordRepo.persist(r);
        return toLoginDto(r);
    }

    @Transactional
    public LoginRecordDto updateLoginRecord(Long userId, Long recordId, LoginRecordDto req) {
        UserLoginRecordEntity r = loginRecordRepo.findById(recordId);
        if (r == null || !userId.equals(r.userId)) throw AppException.notFound("Login record not found: " + recordId);
        if (req != null) {
            if (req.status() != null) r.status = req.status();
            if (req.location() != null) r.location = req.location();
            if (req.device() != null) r.device = req.device();
            if (req.duration() != null) r.duration = req.duration();
        }
        return toLoginDto(r);
    }

    @Transactional
    public void deleteLoginRecord(Long userId, Long recordId) {
        UserLoginRecordEntity r = loginRecordRepo.findById(recordId);
        if (r != null && userId.equals(r.userId)) loginRecordRepo.delete(r);
    }

    @Transactional
    public void deleteAllLoginRecords(Long userId) {
        loginRecordRepo.delete("userId = ?1", userId);
    }

    @Transactional
    public void revokeOtherSessions(Long userId) {
        loginRecordRepo.update("status = 'REVOKED' where userId = ?1 and status = 'ACTIVE'", userId);
    }

    // --- Profile ---
    public Map<String, Object> getProfile(Long userId) {
        UserEntity u = findActive(userId);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.id);
        map.put("fullName", u.fullName);
        map.put("email", u.email);
        map.put("phone", u.phone);
        map.put("avatar", u.avatar);
        map.put("department", u.department);
        map.put("timezone", u.timezone);
        map.put("bio", u.bio);
        map.put("roleName", u.role != null ? u.role.name : null);
        map.put("roleSlug", u.role != null ? u.role.slug : null);
        map.put("isSuperAdmin", Boolean.TRUE.equals(u.isSuperAdmin));
        map.put("twoFactorEnabled", Boolean.TRUE.equals(u.twoFactorEnabled));
        map.put("lastLoginAt", u.lastLoginAt);
        map.put("loginCount", u.loginCount);
        return map;
    }

    @Transactional
    public Map<String, Object> updateProfile(Long userId, UpdateProfileRequest req) {
        UserEntity u = findActive(userId);
        if (req != null) {
            if (req.fullName() != null) u.fullName = req.fullName().trim();
            if (req.phone() != null) u.phone = req.phone();
            if (req.avatar() != null) u.avatar = req.avatar();
            if (req.department() != null) u.department = req.department();
            if (req.timezone() != null) u.timezone = req.timezone();
            if (req.bio() != null) u.bio = req.bio();
        }
        return getProfile(userId);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        UserEntity u = findActive(userId);
        if (req == null || !passwordEncoder.matches(req.currentPassword(), u.passwordHash)) {
            throw AppException.badRequest("Current password is incorrect.");
        }
        u.passwordHash = passwordEncoder.encode(req.newPassword());
    }

    public boolean verifyPassword(Long userId, String password) {
        UserEntity u = findActive(userId);
        return password != null && passwordEncoder.matches(password, u.passwordHash);
    }

    public Map<String, Object> unlock2FaSecrets(Long userId, String password) {
        UserEntity u = findActive(userId);
        if (password == null || !passwordEncoder.matches(password, u.passwordHash)) {
            throw AppException.unauthorized("Invalid password.");
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("twoFactorEnabled", Boolean.TRUE.equals(u.twoFactorEnabled));
        res.put("recoveryCodes", jsonUtils.parseStringList(u.twoFactorRecoveryCodes));
        return res;
    }

    @Transactional
    public List<String> regenerateRecoveryCodes(Long userId, String password) {
        UserEntity u = findActive(userId);
        if (password != null && !password.isBlank() && !passwordEncoder.matches(password, u.passwordHash)) {
            throw AppException.unauthorized("Invalid password.");
        }
        List<String> codes = totpService.generateRecoveryCodes(8);
        u.twoFactorRecoveryCodes = jsonUtils.toJson(codes);
        return codes;
    }

    public PageResponse<Map<String, Object>> getProfileAuditLogs(Long userId, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        PanacheQuery<AuditLogEntity> query = auditRepo.find("userId = ?1", Sort.by("createdAt", Sort.Direction.Descending), userId);
        long total = query.count();
        List<Map<String, Object>> items = query.page(Page.of(safePage, safeSize)).list()
                .stream().map(a -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", a.id);
                    m.put("action", a.action);
                    m.put("module", a.module);
                    m.put("resourceName", a.resourceName);
                    m.put("status", a.status);
                    m.put("createdAt", a.createdAt);
                    return m;
                }).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    public Map<String, Object> getNotifications(Long userId) {
        UserEntity u = findActive(userId);
        Map<String, Object> parsed = jsonUtils.parseMap(u.notificationPreferences);
        return parsed != null ? parsed : Map.of("emailAlerts", true, "securityAlerts", true);
    }

    @Transactional
    public Map<String, Object> updateNotifications(Long userId, Map<String, Object> prefs) {
        UserEntity u = findActive(userId);
        u.notificationPreferences = jsonUtils.toJson(prefs != null ? prefs : Map.of());
        return getNotifications(userId);
    }

    public PreferenceDto getPreferences(Long userId) {
        UserPreferenceEntity pref = preferenceRepo.findByUserId(userId).orElse(null);
        return pref != null ? new PreferenceDto(pref.themeMode, pref.locale) : new PreferenceDto("light", "en");
    }

    @Transactional
    public PreferenceDto updatePreferences(Long userId, PreferenceDto req) {
        UserPreferenceEntity pref = preferenceRepo.findByUserId(userId).orElse(null);
        if (pref == null) {
            pref = new UserPreferenceEntity();
            pref.userId = userId;
            preferenceRepo.persist(pref);
        }
        if (req != null) {
            if (req.themeMode() != null && !req.themeMode().isBlank()) pref.themeMode = req.themeMode().trim();
            if (req.locale() != null && !req.locale().isBlank()) pref.locale = req.locale().trim();
        }
        return new PreferenceDto(pref.themeMode, pref.locale);
    }

    private UserEntity findActive(Long id) {
        return userRepo.findActiveById(id)
                .orElseThrow(() -> AppException.notFound("User not found: " + id));
    }

    private UserDetailResponse toDto(UserEntity u) {
        return new UserDetailResponse(
                u.id, u.fullName, u.email, u.phone, u.avatar,
                u.role != null ? u.role.id : null, u.role != null ? u.role.name : null, u.role != null ? u.role.slug : null,
                Boolean.TRUE.equals(u.isSuperAdmin), Boolean.TRUE.equals(u.isActive), Boolean.TRUE.equals(u.twoFactorEnabled),
                u.department, u.lastLoginAt, u.loginCount, u.createdAt
        );
    }

    private LoginRecordDto toLoginDto(UserLoginRecordEntity r) {
        return new LoginRecordDto(r.id, r.userId, r.ipAddress, r.location, r.device, r.authMethod, r.status, r.duration, r.createdAt);
    }
}
