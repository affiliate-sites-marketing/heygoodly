package com.heygoodly.portal.modules.setting.resource;

import com.heygoodly.portal.common.constant.PermissionConstants;
import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.auth.security.RequirePermission;
import com.heygoodly.portal.modules.setting.service.SettingService;
import com.heygoodly.portal.modules.setting.service.SettingService.SettingResponse;
import com.heygoodly.portal.modules.setting.service.TelegramNotificationService;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;

import java.util.Map;

@Path("/api/v1/admin/settings")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RequirePermission(PermissionConstants.SETTING_GENERAL)
@RunOnVirtualThread
public class SettingAdminResource {

    public record SettingUpdateRequest(Map<String, String> settings) {}
    public record TelegramTestRequest(String botToken, String chatId) {}

    private final SettingService settingService;
    private final TelegramNotificationService telegramService;

    @Inject
    public SettingAdminResource(SettingService settingService, TelegramNotificationService telegramService) {
        this.settingService = settingService;
        this.telegramService = telegramService;
    }

    @GET
    public ApiResponse<SettingResponse> getAll() {
        return ApiResponse.ok(settingService.getAllAdminSettings());
    }

    @PUT
    public ApiResponse<SettingResponse> updateAll(SettingUpdateRequest request) {
        return ApiResponse.ok(settingService.updateAll(request != null ? request.settings() : null));
    }

    @POST
    @Path("/telegram/test")
    public ApiResponse<Map<String, Object>> testTelegram(TelegramTestRequest request) {
        String token = request != null ? request.botToken() : null;
        String chatId = request != null ? request.chatId() : null;
        return ApiResponse.ok(telegramService.sendTestMessage(token, chatId));
    }
}
