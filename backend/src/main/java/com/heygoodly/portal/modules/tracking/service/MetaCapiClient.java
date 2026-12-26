package com.heygoodly.portal.modules.tracking.service;


import com.heygoodly.portal.common.config.ExternalApiProperties;
import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.modules.tracking.entity.AdPixelEntity;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class MetaCapiClient {

    public record CapiResult(boolean ok, int httpStatus, String body) {}

    private final ObjectMapper objectMapper;
    private final ExternalApiProperties externalApis;
    private final HttpClient httpClient;

    @Inject
    public MetaCapiClient(ObjectMapper objectMapper, ExternalApiProperties externalApis) {
        this.objectMapper = objectMapper;
        this.externalApis = externalApis;
        this.httpClient = SharedHttpClient.defaultClient();
    }

    public CapiResult sendEvent(
            AdPixelEntity pixel,
            String eventName,
            String eventId,
            String sourceUrl,
            String clientIp,
            String userAgent,
            String fbc,
            String fbp,
            BigDecimal value,
            String currency
    ) {
        try {
            Map<String, Object> userData = new LinkedHashMap<>();
            if (clientIp != null && !clientIp.isBlank()) userData.put("client_ip_address", clientIp);
            if (userAgent != null && !userAgent.isBlank()) userData.put("client_user_agent", userAgent);
            if (fbc != null && !fbc.isBlank()) userData.put("fbc", fbc);
            if (fbp != null && !fbp.isBlank()) userData.put("fbp", fbp);

            Map<String, Object> event = new LinkedHashMap<>();
            event.put("event_name", eventName);
            event.put("event_time", Instant.now().getEpochSecond());
            event.put("event_id", eventId);
            event.put("action_source", "website");
            if (sourceUrl != null && !sourceUrl.isBlank()) event.put("event_source_url", sourceUrl);
            event.put("user_data", userData);

            if (value != null && value.compareTo(BigDecimal.ZERO) > 0) {
                event.put("custom_data", Map.of(
                        "value", value,
                        "currency", currency != null ? currency : "USD"
                ));
            }

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("data", List.of(event));
            if (pixel.testEventCode != null && !pixel.testEventCode.isBlank()) {
                body.put("test_event_code", pixel.testEventCode.trim());
            }

            String url = externalApis.clean(externalApis.metaCapiBase()) + "/" + pixel.pixelId + "/events?access_token=" + pixel.accessToken;
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(12))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return new CapiResult(resp.statusCode() >= 200 && resp.statusCode() < 300, resp.statusCode(), resp.body());
        } catch (Exception e) {
            return new CapiResult(false, 0, e.getMessage());
        }
    }
}
