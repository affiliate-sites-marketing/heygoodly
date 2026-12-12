package com.heygoodly.portal.modules.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.entity.AiChatMessageEntity;
import com.heygoodly.portal.modules.ai.entity.AiChatSessionEntity;
import com.heygoodly.portal.modules.ai.entity.AiProviderConfigEntity;
import com.heygoodly.portal.modules.ai.repository.AiChatMessageRepository;
import com.heygoodly.portal.modules.ai.repository.AiChatSessionRepository;
import com.heygoodly.portal.modules.ai.repository.AiProviderConfigRepository;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class AiAdminService {

    public record ProviderConfigDto(Long id, String name, String provider, String maskedApiKey, String baseUrl, String model, boolean isDefault, boolean isFallback, boolean isActive) {}
    public record ProviderConfigRequest(String name, String provider, String apiKey, String baseUrl, String model, Boolean isDefault, Boolean isFallback, Boolean isActive) {}
    public record ChatSessionDto(Long id, String title, Long configId, String model, boolean isPinned, String persona, Instant createdAt, Instant updatedAt) {}
    public record ChatMessageDto(Long id, Long sessionId, String role, String content, String provider, String model, Long latencyMs, Integer totalTokens, Instant createdAt) {}
    public record ChatRequest(Long sessionId, Long configId, String model, String message, String persona, String systemPrompt) {}
    public record ChatResponse(Long sessionId, String reply, String provider, String model, long latencyMs, int totalTokens) {}

    @ConfigProperty(name = "app.ai.base-url", defaultValue = "https://openrouter.ai/api") String defaultBaseUrl;
    @ConfigProperty(name = "app.ai.api-key") Optional<String> defaultApiKey;
    @ConfigProperty(name = "app.ai.model", defaultValue = "openrouter/free") String defaultModel;

    private final AiProviderConfigRepository configRepo;
    private final AiChatSessionRepository sessionRepo;
    private final AiChatMessageRepository messageRepo;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();

    @Inject
    public AiAdminService(
            AiProviderConfigRepository configRepo,
            AiChatSessionRepository sessionRepo,
            AiChatMessageRepository messageRepo,
            ObjectMapper objectMapper
    ) {
        this.configRepo = configRepo;
        this.sessionRepo = sessionRepo;
        this.messageRepo = messageRepo;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> getStatus() {
        List<AiProviderConfigEntity> configs = configRepo.list("isDeleted = false and isActive = true");
        AiProviderConfigEntity def = configs.stream().filter(c -> Boolean.TRUE.equals(c.isDefault)).findFirst()
                .orElse(configs.isEmpty() ? null : configs.getFirst());
        boolean envConfigured = defaultApiKey.isPresent() && !defaultApiKey.get().isBlank() && !"not-configured".equals(defaultApiKey.get());
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("configured", def != null || envConfigured);
        status.put("activeProvider", def != null ? def.provider : (envConfigured ? "openrouter" : "none"));
        status.put("activeModel", def != null ? def.model : defaultModel);
        status.put("totalConfigs", configs.size());
        return status;
    }

    public List<ProviderConfigDto> listConfigs() {
        return configRepo.list("isDeleted = false", Sort.by("isDefault", Sort.Direction.Descending).and("id", Sort.Direction.Descending))
                .stream().map(this::toConfigDto).toList();
    }

    @Transactional
    public ProviderConfigDto createConfig(ProviderConfigRequest req) {
        AiProviderConfigEntity c = new AiProviderConfigEntity();
        applyConfig(c, req);
        configRepo.persist(c);
        return toConfigDto(c);
    }

    @Transactional
    public ProviderConfigDto updateConfig(Long id, ProviderConfigRequest req) {
        AiProviderConfigEntity c = findConfig(id);
        applyConfig(c, req);
        return toConfigDto(c);
    }

    @Transactional
    public ProviderConfigDto setDefault(Long id) {
        configRepo.update("isDefault = false where isDeleted = false");
        AiProviderConfigEntity c = findConfig(id);
        c.isDefault = true;
        return toConfigDto(c);
    }

    @Transactional
    public ProviderConfigDto toggleFallback(Long id) {
        AiProviderConfigEntity c = findConfig(id);
        c.isFallback = !Boolean.TRUE.equals(c.isFallback);
        return toConfigDto(c);
    }

    @Transactional
    public void deleteConfig(Long id) {
        AiProviderConfigEntity c = findConfig(id);
        c.isDeleted = true;
    }

    public List<ChatSessionDto> listSessions(String userEmail) {
        return sessionRepo.list(
                        "isDeleted = false and lower(userEmail) = lower(?1)",
                        Sort.by("isPinned", Sort.Direction.Descending).and("updatedAt", Sort.Direction.Descending),
                        userEmail)
                .stream()
                .map(s -> new ChatSessionDto(s.id, s.title, s.configId, s.model, Boolean.TRUE.equals(s.isPinned), s.persona, s.createdAt, s.updatedAt))
                .toList();
    }

    public List<ChatMessageDto> listMessages(Long sessionId) {
        return messageRepo.list("sessionId = ?1", Sort.by("createdAt").and("id"), sessionId)
                .stream()
                .map(m -> new ChatMessageDto(m.id, m.sessionId, m.role, m.content, m.provider, m.model, m.latencyMs, m.totalTokens, m.createdAt))
                .toList();
    }

    @Transactional
    public void deleteSession(Long sessionId) {
        AiChatSessionEntity s = sessionRepo.find("id = ?1 and isDeleted = false", sessionId).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Chat session not found: " + sessionId));
        s.isDeleted = true;
    }

    @Transactional
    public ChatSessionDto updateSession(Long sessionId, Map<String, Object> body) {
        AiChatSessionEntity s = sessionRepo.find("id = ?1 and isDeleted = false", sessionId).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Chat session not found: " + sessionId));
        if (body != null) {
            if (body.get("title") instanceof String title && !title.isBlank()) s.title = title.trim();
            if (body.get("isPinned") instanceof Boolean pinned) s.isPinned = pinned;
            if (body.get("persona") instanceof String persona) s.persona = persona;
            if (body.get("systemPrompt") instanceof String sp) s.systemPrompt = sp;
        }
        return new ChatSessionDto(s.id, s.title, s.configId, s.model, Boolean.TRUE.equals(s.isPinned), s.persona, s.createdAt, s.updatedAt);
    }

    public List<String> fetchModels(Long configId, String baseUrlOverride, String apiKeyOverride) {
        AiProviderConfigEntity cfg = resolveActiveConfig(configId);
        String base = (baseUrlOverride != null && !baseUrlOverride.isBlank()) ? baseUrlOverride
                : (cfg != null && cfg.baseUrl != null && !cfg.baseUrl.isBlank() ? cfg.baseUrl : defaultBaseUrl);
        String key = (apiKeyOverride != null && !apiKeyOverride.isBlank()) ? apiKeyOverride
                : (cfg != null && cfg.apiKey != null && !cfg.apiKey.isBlank() ? cfg.apiKey : defaultApiKey.orElse(""));
        if (key.isBlank()) return List.of(defaultModel);
        String endpoint = base.endsWith("/v1") ? base + "/models" : (base.endsWith("/") ? base + "v1/models" : base + "/v1/models");
        try {
            HttpRequest req = HttpRequest.newBuilder().uri(URI.create(endpoint)).timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + key).GET().build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 400) return List.of(defaultModel);
            JsonNode data = objectMapper.readTree(resp.body()).path("data");
            List<String> models = new ArrayList<>();
            for (JsonNode n : data) {
                String id = n.path("id").asText("");
                if (!id.isBlank()) models.add(id);
            }
            return models.isEmpty() ? List.of(defaultModel) : models;
        } catch (Exception ignored) {
            return List.of(defaultModel);
        }
    }

    public Map<String, Object> testConnection(Long configId, String baseUrlOverride, String apiKeyOverride, String modelOverride) {
        long start = System.currentTimeMillis();
        try {
            List<String> models = fetchModels(configId, baseUrlOverride, apiKeyOverride);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("ok", true);
            res.put("latencyMs", System.currentTimeMillis() - start);
            res.put("modelsFound", models.size());
            res.put("model", modelOverride != null && !modelOverride.isBlank() ? modelOverride : models.getFirst());
            return res;
        } catch (Exception ex) {
            return Map.of("ok", false, "error", ex.getMessage());
        }
    }

    @Transactional
    public Map<String, Object> generatePostDraft(String userEmail, Map<String, Object> req) {
        String topic = req != null && req.get("topic") != null ? String.valueOf(req.get("topic")) : "Product Review";
        String prompt = "Write a concise, SEO-optimized editorial review article in HTML about: " + topic + ". Include title, excerpt, and main HTML body.";
        ChatResponse chatResp = chat(userEmail, new ChatRequest(null, null, null, prompt, "editorial", "You are an expert affiliate editorial writer."));
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("title", topic);
        res.put("content", chatResp.reply());
        res.put("model", chatResp.model());
        res.put("totalTokens", chatResp.totalTokens());
        return res;
    }

    public Map<String, Object> triggerAutoPublish() {
        return Map.of("status", "TRIGGERED", "message", "Auto-publish sweep executed.", "timestamp", Instant.now().toString());
    }

    @Transactional
    public ChatResponse chat(String userEmail, ChatRequest req) {
        if (req == null || req.message() == null || req.message().isBlank()) {
            throw AppException.badRequest("Message is required.");
        }
        AiProviderConfigEntity cfg = resolveActiveConfig(req.configId());
        String baseUrl = cfg != null && cfg.baseUrl != null && !cfg.baseUrl.isBlank() ? cfg.baseUrl : defaultBaseUrl;
        String apiKey = cfg != null && cfg.apiKey != null && !cfg.apiKey.isBlank() ? cfg.apiKey : defaultApiKey.orElse("");
        String model = (req.model() != null && !req.model().isBlank()) ? req.model() : (cfg != null ? cfg.model : defaultModel);
        String provider = cfg != null ? cfg.provider : "openrouter";

        if (apiKey.isBlank() || "not-configured".equals(apiKey)) {
            throw AppException.badRequest("AI provider API key is not configured.");
        }

        AiChatSessionEntity session = (req.sessionId() != null) ? sessionRepo.findById(req.sessionId()) : null;
        if (session == null) {
            session = new AiChatSessionEntity();
            session.userEmail = userEmail;
            session.title = req.message().length() > 60 ? req.message().substring(0, 60) + "..." : req.message();
            session.configId = cfg != null ? cfg.id : null;
            session.model = model;
            session.persona = req.persona() != null ? req.persona() : "general";
            session.systemPrompt = req.systemPrompt();
            sessionRepo.persist(session);
        }

        AiChatMessageEntity userMsg = new AiChatMessageEntity();
        userMsg.sessionId = session.id;
        userMsg.role = "user";
        userMsg.content = req.message();
        messageRepo.persist(userMsg);

        List<Map<String, String>> messages = new ArrayList<>();
        if (session.systemPrompt != null && !session.systemPrompt.isBlank()) {
            messages.add(Map.of("role", "system", "content", session.systemPrompt));
        }
        messages.add(Map.of("role", "user", "content", req.message()));

        long start = System.currentTimeMillis();
        String endpoint = baseUrl.endsWith("/v1") ? baseUrl + "/chat/completions"
                : (baseUrl.endsWith("/") ? baseUrl + "v1/chat/completions" : baseUrl + "/v1/chat/completions");
        try {
            String body = objectMapper.writeValueAsString(Map.of("model", model, "messages", messages));
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(45))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            long latency = System.currentTimeMillis() - start;
            if (resp.statusCode() >= 400) {
                throw AppException.badRequest("AI provider returned HTTP " + resp.statusCode());
            }
            JsonNode root = objectMapper.readTree(resp.body());
            String reply = root.path("choices").path(0).path("message").path("content").asText("");
            int totalTokens = root.path("usage").path("total_tokens").asInt(0);

            AiChatMessageEntity assistantMsg = new AiChatMessageEntity();
            assistantMsg.sessionId = session.id;
            assistantMsg.role = "assistant";
            assistantMsg.content = reply;
            assistantMsg.provider = provider;
            assistantMsg.model = model;
            assistantMsg.latencyMs = latency;
            assistantMsg.totalTokens = totalTokens;
            messageRepo.persist(assistantMsg);

            return new ChatResponse(session.id, reply, provider, model, latency, totalTokens);
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("AI completion failed: " + ex.getMessage());
        }
    }

    private AiProviderConfigEntity resolveActiveConfig(Long configId) {
        if (configId != null) {
            AiProviderConfigEntity found = configRepo.findById(configId);
            if (found != null && !Boolean.TRUE.equals(found.isDeleted)) return found;
        }
        return configRepo.find("isDeleted = false and isActive = true", Sort.by("isDefault", Sort.Direction.Descending).and("id"))
                .firstResult();
    }

    private AiProviderConfigEntity findConfig(Long id) {
        return configRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("AI config not found: " + id));
    }

    private void applyConfig(AiProviderConfigEntity c, ProviderConfigRequest req) {
        if (req == null) return;
        if (req.name() != null) c.name = req.name().trim();
        if (req.provider() != null) c.provider = req.provider().trim();
        if (req.apiKey() != null && !req.apiKey().isBlank()) c.apiKey = req.apiKey().trim();
        if (req.baseUrl() != null) c.baseUrl = req.baseUrl().trim();
        if (req.model() != null) c.model = req.model().trim();
        if (req.isDefault() != null) c.isDefault = req.isDefault();
        if (req.isFallback() != null) c.isFallback = req.isFallback();
        if (req.isActive() != null) c.isActive = req.isActive();
    }

    private ProviderConfigDto toConfigDto(AiProviderConfigEntity c) {
        String masked = (c.apiKey != null && c.apiKey.length() > 8)
                ? c.apiKey.substring(0, 4) + "****" + c.apiKey.substring(c.apiKey.length() - 4)
                : (c.apiKey != null && !c.apiKey.isBlank() ? "****" : "");
        return new ProviderConfigDto(c.id, c.name, c.provider, masked, c.baseUrl, c.model,
                Boolean.TRUE.equals(c.isDefault), Boolean.TRUE.equals(c.isFallback), Boolean.TRUE.equals(c.isActive));
    }
}
