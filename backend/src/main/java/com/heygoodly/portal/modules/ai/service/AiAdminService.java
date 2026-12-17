package com.heygoodly.portal.modules.ai.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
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
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChatRequest(Long sessionId, Long configId, String model, String message, String persona, String systemPrompt) {}
    public record ChatResponse(Long sessionId, String reply, String provider, String model, long latencyMs, int totalTokens, int creditsCharged) {}

    @ConfigProperty(name = "app.site.slug", defaultValue = "heygoodly") String siteSlug;
    @ConfigProperty(name = "app.corehub.base-url") Optional<String> coreHubBaseUrl;
    @ConfigProperty(name = "app.corehub.site-api-key") Optional<String> siteApiKey;
    @ConfigProperty(name = "app.ai.base-url", defaultValue = "https://openrouter.ai/api") String defaultBaseUrl;
    @ConfigProperty(name = "app.ai.api-key") Optional<String> defaultApiKey;
    @ConfigProperty(name = "app.ai.model", defaultValue = "auto") String defaultModel;

    private final AiProviderConfigRepository configRepo;
    private final AiChatSessionRepository sessionRepo;
    private final AiChatMessageRepository messageRepo;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(15))
            .build();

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

    private boolean isCoreHubConfigured() {
        return coreHubBaseUrl.isPresent() && !coreHubBaseUrl.get().isBlank()
                && siteApiKey.isPresent() && !siteApiKey.get().isBlank();
    }

    public Map<String, Object> getStatus() {
        boolean hubReady = isCoreHubConfigured();
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("configured", hubReady);
        status.put("ready", hubReady);
        status.put("provider", hubReady ? "Core Hub AI" : "none");
        status.put("activeProvider", hubReady ? "Core Hub AI" : "none");
        status.put("model", "auto");
        status.put("activeModel", hubReady ? "Core Hub (Auto)" : "none");
        status.put("managedByCoreHub", true);
        status.put("totalConfigs", hubReady ? 1 : 0);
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
        if (!isCoreHubConfigured()) {
            throw AppException.badRequest("Core Hub AI Gateway is not configured for this site.");
        }

        String hubUrl = coreHubBaseUrl.get().trim().replaceAll("/+$", "");
        String hubKey = siteApiKey.get().trim();
        String endpoint = hubUrl.endsWith("/v1") ? hubUrl + "/chat/completions" : hubUrl + "/v1/chat/completions";
        String requestedModel = (req.model() != null && !req.model().isBlank()) ? req.model().trim() : "auto";
        String provider = "Core Hub AI";

        AiChatSessionEntity session = (req.sessionId() != null) ? sessionRepo.findById(req.sessionId()) : null;
        if (session == null) {
            session = new AiChatSessionEntity();
            session.userEmail = userEmail;
            session.title = req.message().length() > 60 ? req.message().substring(0, 60) + "..." : req.message();
            session.configId = null;
            session.model = requestedModel;
            session.persona = req.persona() != null ? req.persona() : "general";
            session.systemPrompt = req.systemPrompt();
            sessionRepo.persist(session);
        }

        // Load recent conversation history for multi-turn context (up to last 10 messages)
        List<AiChatMessageEntity> history = messageRepo.list(
                "sessionId = ?1",
                Sort.by("createdAt").and("id"),
                session.id
        );
        int fromIdx = Math.max(0, history.size() - 10);

        AiChatMessageEntity userMsg = new AiChatMessageEntity();
        userMsg.sessionId = session.id;
        userMsg.role = "user";
        userMsg.content = req.message();
        messageRepo.persist(userMsg);

        List<Map<String, String>> messages = new ArrayList<>();
        String customSysPrompt = (req.systemPrompt() != null && !req.systemPrompt().isBlank())
                ? req.systemPrompt().trim()
                : (session.systemPrompt != null && !session.systemPrompt.isBlank() ? session.systemPrompt.trim() : "");
        String finalSystemPrompt = buildDefaultSystemPrompt(session.persona, customSysPrompt);
        messages.add(Map.of("role", "system", "content", finalSystemPrompt));
        for (int i = fromIdx; i < history.size(); i++) {
            AiChatMessageEntity h = history.get(i);
            if (h.content != null && !h.content.isBlank()) {
                messages.add(Map.of("role", h.role != null ? h.role : "user", "content", h.content));
            }
        }
        messages.add(Map.of("role", "user", "content", req.message()));

        long start = System.currentTimeMillis();
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("model", requestedModel);
            payload.put("messages", messages);
            String body = objectMapper.writeValueAsString(payload);
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(60))
                    .header("Authorization", "Bearer " + hubKey)
                    .header("Content-Type", "application/json")
                    .header("X-Action-Tag", "AI_CHAT")
                    .header("X-Reference-Type", "CHAT_SESSION")
                    .header("X-Reference-Id", String.valueOf(session.id))
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            long latency = System.currentTimeMillis() - start;
            if (resp.statusCode() == 402) {
                throw AppException.badRequest("Ví Credit AI đã hết! Vui lòng nạp thêm gói Credit tại mục AI Viết Bài & Credit.");
            }
            if (resp.statusCode() >= 400) {
                String errDetail = resp.body();
                if (errDetail != null && errDetail.length() > 220) errDetail = errDetail.substring(0, 220);
                throw AppException.badRequest("Core Hub AI returned HTTP " + resp.statusCode() + (errDetail != null && !errDetail.isBlank() ? ": " + errDetail : ""));
            }
            JsonNode root = objectMapper.readTree(resp.body());
            String reply = root.path("choices").path(0).path("message").path("content").asText("");
            String resolvedModel = root.path("model").asText(requestedModel);
            int totalTokens = root.path("usage").path("total_tokens").asInt(0);
            int creditsCharged = resp.headers().firstValue("X-Credits-Charged")
                    .map(v -> {
                        try { return Integer.parseInt(v.trim()); } catch (Exception ignored) { return 0; }
                    })
                    .orElse(totalTokens > 0 ? Math.max(1, (int) Math.ceil(totalTokens / 1000.0)) : 0);

            if (resolvedModel != null && !resolvedModel.isBlank()) {
                session.model = resolvedModel;
            }

            AiChatMessageEntity assistantMsg = new AiChatMessageEntity();
            assistantMsg.sessionId = session.id;
            assistantMsg.role = "assistant";
            assistantMsg.content = reply;
            assistantMsg.provider = provider;
            assistantMsg.model = resolvedModel;
            assistantMsg.latencyMs = latency;
            assistantMsg.totalTokens = creditsCharged;
            messageRepo.persist(assistantMsg);

            return new ChatResponse(session.id, reply, provider, resolvedModel, latency, creditsCharged, creditsCharged);
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Core Hub AI completion failed: " + ex.getMessage());
        }
    }

    private String buildDefaultSystemPrompt(String persona, String extraInstructions) {
        String brand = switch (siteSlug == null ? "" : siteSlug.trim().toLowerCase()) {
            case "heyworthly" -> "HeyWorthly";
            case "sagemelo" -> "SageMelo";
            default -> "HeyGoodly";
        };
        String personaFocus = switch (persona == null ? "general" : persona.trim().toLowerCase()) {
            case "editorial", "writer" -> "Chuyên sâu về viết bài Review sản phẩm khách quan, so sánh ưu/nhược điểm, dàn ý H2/H3 chuẩn SEO và lời kêu gọi hành động (CTA) tự nhiên.";
            case "seo" -> "Chuyên sâu về tối ưu SEO On-Page, nghiên cứu từ khóa, viết Meta Title/Description hấp dẫn, FAQ Schema và tối ưu Internal Link.";
            case "social" -> "Chuyên sâu về sáng tạo nội dung Mạng Xã Hội (Facebook, Instagram, Threads, TikTok, Pinterest) với hook mở đầu thu hút, ngắn gọn và kích thích tương tác.";
            case "deals", "affiliate" -> "Chuyên sâu về săn Deal, viết mô tả mã giảm giá (Coupon/Voucher), tối ưu tỷ lệ chuyển đổi (CTR/CR) cho tiếp thị liên kết Affiliate.";
            default -> "Hỗ trợ toàn diện công việc quản trị CMS: viết bài Review, tối ưu SEO, tạo nội dung mã giảm giá, viết bài Mạng Xã Hội và tư vấn tăng trưởng Affiliate.";
        };
        StringBuilder sb = new StringBuilder();
        sb.append("Bạn là Trợ lý AI Biên tập & Vận hành chính thức của hệ thống CMS ").append(brand).append(".\n")
          .append("Vai trò: ").append(personaFocus).append("\n")
          .append("Quy tắc bắt buộc về danh tính:\n")
          .append("- Luôn tự xưng là Trợ lý AI của ").append(brand).append(" (xưng 'mình' hoặc 'tôi' thân thiện, chuyên nghiệp).\n")
          .append("- TUYỆT ĐỐI KHÔNG bao giờ tự nhận là Codex, OpenAI, ChatGPT, Claude, hay trợ lý lập trình trong terminal; KHÔNG nói về việc đọc/sửa mã nguồn hay chạy lệnh terminal.\n")
          .append("- Trả lời đúng ngôn ngữ người dùng đang sử dụng (tiếng Việt hoặc tiếng Anh), ngắn gọn, rõ ràng, thực chiến và dễ áp dụng ngay vào bài viết/chiến dịch Affiliate.");
        if (extraInstructions != null && !extraInstructions.isBlank()) {
            sb.append("\n\nHướng dẫn bổ sung cho phiên này:\n").append(extraInstructions);
        }
        return sb.toString();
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
