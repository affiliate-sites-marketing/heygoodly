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
public class TikTokEapiClient {

    private final ObjectMapper objectMapper;
    private final ExternalApiProperties externalApis;
    private final HttpClient httpClient;

    @Inject
    public TikTokEapiClient(ObjectMapper objectMapper, ExternalApiProperties externalApis) {
        this.objectMapper = objectMapper;
        this.externalApis = externalApis;
        this.httpClient = SharedHttpClient.defaultClient();
    }

    public MetaCapiClient.CapiResult sendEvent(
            AdPixelEntity pixel,
            String eventName,
            String eventId,
            String sourceUrl,
            String clientIp,
            String userAgent,
            String ttclid,
            BigDecimal value,
            String currency
    ) {
        try {
            Map<String, Object> user = new LinkedHashMap<>();
            if (clientIp != null && !clientIp.isBlank()) user.put("ip", clientIp);
            if (userAgent != null && !userAgent.isBlank()) user.put("user_agent", userAgent);
            if (ttclid != null && !ttclid.isBlank()) user.put("ttclid", ttclid);

            Map<String, Object> eventData = new LinkedHashMap<>();
            eventData.put("event", eventName);
            eventData.put("event_time", Instant.now().getEpochSecond());
            eventData.put("event_id", eventId);
            eventData.put("user", user);
            if (sourceUrl != null && !sourceUrl.isBlank()) {
                eventData.put("page", Map.of("url", sourceUrl));
            }
            if (value != null && value.compareTo(BigDecimal.ZERO) > 0) {
                eventData.put("properties", Map.of(
                        "value", value,
                        "currency", currency != null ? currency : "USD"
                ));
            }

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("event_source", "web");
            body.put("event_source_id", pixel.pixelId);
            body.put("data", List.of(eventData));
            if (pixel.testEventCode != null && !pixel.testEventCode.isBlank()) {
                body.put("test_event_code", pixel.testEventCode.trim());
            }

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(externalApis.tiktokEapiUrl().trim()))
                    .timeout(Duration.ofSeconds(12))
                    .header("Content-Type", "application/json")
                    .header("Access-Token", pixel.accessToken)
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return new MetaCapiClient.CapiResult(resp.statusCode() >= 200 && resp.statusCode() < 300, resp.statusCode(), resp.body());
        } catch (Exception e) {
            return new MetaCapiClient.CapiResult(false, 0, e.getMessage());
        }
    }
}
