package com.heygoodly.portal.modules.setting.service;

import jakarta.enterprise.context.ApplicationScoped;

import java.util.Optional;

/**
 * Native-safe lightweight GeoIP resolver (relies on Cloudflare CF-IPCountry / proxy headers in SettingService).
 */
@ApplicationScoped
public class GeoIpService {
    public Optional<String> resolveCountryCode(String ip) {
        return Optional.empty();
    }
}
