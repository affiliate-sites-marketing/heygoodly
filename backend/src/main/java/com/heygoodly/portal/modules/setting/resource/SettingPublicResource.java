package com.heygoodly.portal.modules.setting.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.setting.service.SettingService;
import com.heygoodly.portal.modules.setting.service.SettingService.SettingResponse;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.HeaderParam;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;

import java.util.Map;

@Path("/api/v1")
@Produces(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class SettingPublicResource {

    private final SettingService settingService;

    @Inject
    public SettingPublicResource(SettingService settingService) {
        this.settingService = settingService;
    }

    @GET @Path("/settings")
    public ApiResponse<SettingResponse> getSettings() {
        return ApiResponse.success(settingService.getPublicSettings());
    }

    @GET @Path("/settings/public")
    public ApiResponse<SettingResponse> getSettingsPublic() {
        return ApiResponse.success(settingService.getPublicSettings());
    }

    @GET @Path("/public/settings")
    public ApiResponse<SettingResponse> getPublicSettings() {
        return ApiResponse.success(settingService.getPublicSettings());
    }

    @GET @Path("/public/settings/public")
    public ApiResponse<SettingResponse> getPublicSettingsAlias() {
        return ApiResponse.success(settingService.getPublicSettings());
    }

    @GET @Path("/settings/geo")
    public ApiResponse<Map<String, String>> getGeo(
            @QueryParam("country") String queryCountry,
            @HeaderParam("CF-IPCountry") String cfCountry,
            @HeaderParam("X-Vercel-IP-Country") String vercelCountry,
            @HeaderParam("X-Country-Code") String countryHeader,
            @HeaderParam("X-Forwarded-For") String xff
    ) {
        return ApiResponse.success(settingService.resolveGeo(queryCountry, cfCountry, vercelCountry, countryHeader, xff));
    }

    @GET @Path("/public/settings/geo")
    public ApiResponse<Map<String, String>> getPublicGeo(
            @QueryParam("country") String queryCountry,
            @HeaderParam("CF-IPCountry") String cfCountry,
            @HeaderParam("X-Vercel-IP-Country") String vercelCountry,
            @HeaderParam("X-Country-Code") String countryHeader,
            @HeaderParam("X-Forwarded-For") String xff
    ) {
        return ApiResponse.success(settingService.resolveGeo(queryCountry, cfCountry, vercelCountry, countryHeader, xff));
    }
}
