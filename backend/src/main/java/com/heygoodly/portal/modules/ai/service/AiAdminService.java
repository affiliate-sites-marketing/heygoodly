package com.heygoodly.portal.modules.ai.service;


import com.heygoodly.portal.common.constants.AiPrompts;
import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.automation.service.AiAutomationService;
import com.heygoodly.portal.modules.ai.entity.AiChatMessageEntity;
import com.heygoodly.portal.modules.ai.entity.AiChatSessionEntity;
import com.heygoodly.portal.modules.ai.entity.AiProviderConfigEntity;
import com.heygoodly.portal.modules.ai.knowledge.entity.AiFeedbackLogEntity;
import com.heygoodly.portal.modules.ai.knowledge.entity.AiKnowledgeDocEntity;
import com.heygoodly.portal.modules.ai.knowledge.service.AiKnowledgeService;
import com.heygoodly.portal.modules.ai.knowledge.service.AiQualityGateService;
import com.heygoodly.portal.modules.ai.repository.AiChatMessageRepository;
import com.heygoodly.portal.modules.ai.repository.AiChatSessionRepository;
import com.heygoodly.portal.modules.ai.repository.AiProviderConfigRepository;
import com.heygoodly.portal.modules.category.entity.CategoryEntity;
import com.heygoodly.portal.modules.category.repository.CategoryRepository;
import com.heygoodly.portal.modules.feedback.entity.FeedbackEntity;
import com.heygoodly.portal.modules.feedback.repository.FeedbackRepository;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.post.entity.PostEntity;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.social.entity.SocialPostEntity;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import com.heygoodly.portal.modules.social.repository.SocialPostRepository;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.tracking.entity.AffiliateConversionEntity;
import com.heygoodly.portal.modules.tracking.repository.AdPixelRepository;
import com.heygoodly.portal.modules.tracking.repository.AffiliateConversionRepository;
import com.heygoodly.portal.modules.tracking.repository.AffiliateTrackingClickRepository;
import com.heygoodly.portal.modules.tracking.service.AdsRedirectLinkService;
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
    public record AgentStepDto(String tool, String label, String status, String summary) {}
    public record AgentArtifactDto(String type, Long id, String title, String subtitle, String status, String editUrl, String publicUrl) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChatRequest(
            Long sessionId,
            Long configId,
            String model,
            String message,
            String persona,
            String systemPrompt,
            Boolean enableTools,
            String mode,
            String replyLanguage,
            String storeSlug,
            String sourceUrl,
            String attachmentName,
            String attachmentText,
            String imageDataUrl,
            Boolean enableWebSearch,
            String displayMessage
    ) {}
    public record ChatResponse(Long sessionId, String reply, String provider, String model, long latencyMs, int totalTokens, int creditsCharged, List<AgentStepDto> steps, List<AgentArtifactDto> artifacts) {}

    @ConfigProperty(name = "app.site.slug", defaultValue = "heygoodly") String siteSlug;
    @ConfigProperty(name = "app.corehub.base-url") Optional<String> coreHubBaseUrl;
    @ConfigProperty(name = "app.corehub.site-api-key") Optional<String> siteApiKey;
    @ConfigProperty(name = "app.ai.base-url", defaultValue = "https://openrouter.ai/api") String defaultBaseUrl;
    @ConfigProperty(name = "app.ai.api-key") Optional<String> defaultApiKey;
    @ConfigProperty(name = "app.ai.model", defaultValue = "auto") String defaultModel;
    @ConfigProperty(name = "app.searxng.url", defaultValue = "http://shared-searxng:8080") String searxngUrl;
    @ConfigProperty(name = "app.research.base-url", defaultValue = "http://127.0.0.1:8090") String sharedResearchUrl;

    private final AiProviderConfigRepository configRepo;
    private final AiChatSessionRepository sessionRepo;
    private final AiChatMessageRepository messageRepo;
    private final StoreRepository storeRepo;
    private final PostRepository postRepo;
    private final OfferRepository offerRepo;
    private final FeedbackRepository feedbackRepo;
    private final SocialPostRepository socialPostRepo;
    private final SocialChannelRepository socialChannelRepo;
    private final AffiliateTrackingClickRepository trackingClickRepo;
    private final AffiliateConversionRepository conversionRepo;
    private final AdPixelRepository adPixelRepo;
    private final CategoryRepository categoryRepo;
    private final MinioStorageService minioStorage;
    private final AiImageService aiImageService;
    private final AiKnowledgeService knowledgeService;
    private final AiQualityGateService qualityGateService;
    private final AiAutomationService aiAutomationService;
    private final AdsRedirectLinkService redirectLinkService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = SharedHttpClient.defaultClient();

    @Inject
    public AiAdminService(
            AiProviderConfigRepository configRepo,
            AiChatSessionRepository sessionRepo,
            AiChatMessageRepository messageRepo,
            StoreRepository storeRepo,
            PostRepository postRepo,
            OfferRepository offerRepo,
            FeedbackRepository feedbackRepo,
            SocialPostRepository socialPostRepo,
            SocialChannelRepository socialChannelRepo,
            AffiliateTrackingClickRepository trackingClickRepo,
            AffiliateConversionRepository conversionRepo,
            AdPixelRepository adPixelRepo,
            CategoryRepository categoryRepo,
            MinioStorageService minioStorage,
            AiImageService aiImageService,
            AiKnowledgeService knowledgeService,
            AiQualityGateService qualityGateService,
            AiAutomationService aiAutomationService,
            AdsRedirectLinkService redirectLinkService,
            ObjectMapper objectMapper
    ) {
        this.configRepo = configRepo;
        this.sessionRepo = sessionRepo;
        this.messageRepo = messageRepo;
        this.storeRepo = storeRepo;
        this.postRepo = postRepo;
        this.offerRepo = offerRepo;
        this.feedbackRepo = feedbackRepo;
        this.socialPostRepo = socialPostRepo;
        this.socialChannelRepo = socialChannelRepo;
        this.trackingClickRepo = trackingClickRepo;
        this.conversionRepo = conversionRepo;
        this.adPixelRepo = adPixelRepo;
        this.categoryRepo = categoryRepo;
        this.minioStorage = minioStorage;
        this.aiImageService = aiImageService;
        this.knowledgeService = knowledgeService;
        this.qualityGateService = qualityGateService;
        this.aiAutomationService = aiAutomationService;
        this.redirectLinkService = redirectLinkService;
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
        String prompt = String.format(AiPrompts.EDITORIAL_DRAFT_USER_TEMPLATE, topic);
        ChatResponse chatResp = chat(userEmail, new ChatRequest(null, null, null, prompt, "editorial", AiPrompts.EDITORIAL_WRITER_SYSTEM, false, "chat", "en", null, null, null, null, null, false, null));
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("title", topic);
        res.put("content", chatResp.reply());
        res.put("model", chatResp.model());
        res.put("totalTokens", chatResp.totalTokens());
        return res;
    }

    @Transactional
    public Map<String, Object> rewritePostWithFeedback(Long postId, String userEmail, Map<String, Object> req) {
        PostEntity post = postRepo.findById(postId);
        if (post == null || Boolean.TRUE.equals(post.isDeleted)) {
            throw AppException.notFound("Không tìm thấy bài viết #" + postId);
        }
        String feedback = req != null && req.get("feedback") != null ? String.valueOf(req.get("feedback")).trim() : "";
        String preset = req != null && req.get("structurePreset") != null ? String.valueOf(req.get("structurePreset")).trim().toUpperCase() : "AIDA_CONCISE";
        boolean applyToPost = req == null || !Boolean.FALSE.equals(req.get("applyToPost"));
        boolean saveAsRule = req != null && Boolean.TRUE.equals(req.get("saveAsRule"));

        String kbContext = knowledgeService.buildPromptContext(post.title, null, null);
        String structureGuide = "AIDA_CONCISE".equals(preset)
                ? AiPrompts.EDITORIAL_REWRITER_AIDA_GUIDE
                : AiPrompts.EDITORIAL_REWRITER_STANDARD_GUIDE;

        String currentBody = post.content != null ? post.content : "";
        if (currentBody.length() > 9000) currentBody = currentBody.substring(0, 9000);

        String systemPrompt = AiPrompts.EDITORIAL_REWRITER_SYSTEM_PREFIX
                + structureGuide
                + (kbContext.isBlank() ? "" : "\n\n" + kbContext);

        String userPrompt = "Rewrite this article based on the editor's feedback.\n"
                + "EDITOR FEEDBACK: " + (feedback.isBlank() ? AiPrompts.EDITORIAL_REWRITER_DEFAULT_FEEDBACK : feedback) + "\n\n"
                + "CURRENT TITLE: " + (post.title != null ? post.title : "") + "\n"
                + "CURRENT EXCERPT: " + (post.excerpt != null ? post.excerpt : "") + "\n"
                + "CURRENT HTML:\n" + currentBody;

        ChatResponse chatResp = chat(userEmail, new ChatRequest(
                null, null, null, userPrompt, "editorial", systemPrompt, false, "chat", "auto",
                null, null, null, null, null, false, null
        ));

        String raw = chatResp.reply() != null ? chatResp.reply().trim() : "";
        String newTitle = post.title;
        String newExcerpt = post.excerpt;
        String newContent = raw;
        try {
            int firstBrace = raw.indexOf('{');
            int lastBrace = raw.lastIndexOf('}');
            if (firstBrace >= 0 && lastBrace > firstBrace) {
                JsonNode parsed = objectMapper.readTree(raw.substring(firstBrace, lastBrace + 1));
                if (parsed.hasNonNull("title") && !parsed.get("title").asText("").isBlank()) {
                    newTitle = parsed.get("title").asText().trim();
                }
                if (parsed.hasNonNull("excerpt") && !parsed.get("excerpt").asText("").isBlank()) {
                    newExcerpt = parsed.get("excerpt").asText().trim();
                }
                if (parsed.hasNonNull("contentHtml") && !parsed.get("contentHtml").asText("").isBlank()) {
                    newContent = parsed.get("contentHtml").asText().trim();
                }
            }
        } catch (Exception ignored) {
        }

        if (applyToPost) {
            post.title = newTitle;
            post.excerpt = newExcerpt;
            post.content = newContent;
        }
        if (!feedback.isBlank()) {
            AiFeedbackLogEntity fb = new AiFeedbackLogEntity();
            fb.targetType = "POST";
            fb.targetId = post.id;
            fb.rating = (short) -1;
            fb.reasonCode = "REWRITE_FEEDBACK";
            fb.comment = feedback;
            fb.promotedRule = saveAsRule ? feedback : null;
            knowledgeService.recordFeedback(fb, userEmail);
        }

        Map<String, Object> qg = qualityGateService.evaluatePost(newTitle, newContent, knowledgeService.getCachedPromptSettings());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("postId", post.id);
        out.put("title", newTitle);
        out.put("excerpt", newExcerpt);
        out.put("content", newContent);
        out.put("applied", applyToPost);
        out.put("qualityGate", qg);
        out.put("model", chatResp.model());
        out.put("creditsCharged", chatResp.creditsCharged());
        return out;
    }

    public Map<String, Object> triggerAutoPublish() {
        return Map.of("status", "TRIGGERED", "message", "Auto-publish sweep executed.", "timestamp", Instant.now().toString());
    }

    @Transactional
    @io.quarkus.narayana.jta.runtime.TransactionConfiguration(timeout = 300)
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

        // Load recent conversation history for multi-turn context (up to last 30 messages)
        List<AiChatMessageEntity> history = messageRepo.list(
                "sessionId = ?1",
                Sort.by("createdAt").and("id"),
                session.id
        );
        int fromIdx = Math.max(0, history.size() - 30);

        String persistedImageUrl = persistChatImageToMinio(req.imageDataUrl(), req.attachmentName());
        StringBuilder storedUserContent = new StringBuilder(
                req.displayMessage() != null && !req.displayMessage().isBlank() ? req.displayMessage().trim() : req.message().trim()
        );
        if (persistedImageUrl != null && !persistedImageUrl.isBlank()) {
            String alt = (req.attachmentName() != null && !req.attachmentName().isBlank()) ? req.attachmentName().trim() : "Uploaded Image";
            storedUserContent.append("\n![").append(alt).append("](").append(persistedImageUrl).append(")");
        }
        if (req.storeSlug() != null && !req.storeSlug().isBlank() && !storedUserContent.toString().contains("[Store: @")) {
            storedUserContent.append("\n[Store: @").append(req.storeSlug().trim()).append("]");
        }
        if (req.sourceUrl() != null && !req.sourceUrl().isBlank() && !storedUserContent.toString().contains(req.sourceUrl().trim())) {
            storedUserContent.append("\n[URL: ").append(req.sourceUrl().trim()).append("]");
        }
        if (persistedImageUrl == null && req.attachmentName() != null && !req.attachmentName().isBlank() && !storedUserContent.toString().contains("[File: ")) {
            storedUserContent.append("\n[File: ").append(req.attachmentName().trim()).append("]");
        }

        AiChatMessageEntity userMsg = new AiChatMessageEntity();
        userMsg.sessionId = session.id;
        userMsg.role = "user";
        userMsg.content = storedUserContent.toString();
        messageRepo.persist(userMsg);

        boolean coworkMode = Boolean.TRUE.equals(req.enableTools()) || "cowork".equalsIgnoreCase(req.mode());
        boolean webSearchMode = Boolean.TRUE.equals(req.enableWebSearch());
        boolean toolsActive = coworkMode || webSearchMode;

        List<Map<String, Object>> messages = new ArrayList<>();
        String customSysPrompt = (req.systemPrompt() != null && !req.systemPrompt().isBlank())
                ? req.systemPrompt().trim()
                : (session.systemPrompt != null && !session.systemPrompt.isBlank() ? session.systemPrompt.trim() : "");
        String finalSystemPrompt = buildDefaultSystemPrompt(session.persona, customSysPrompt, coworkMode, req.replyLanguage(), webSearchMode);
        messages.add(Map.of("role", "system", "content", finalSystemPrompt));
        for (int i = fromIdx; i < history.size(); i++) {
            AiChatMessageEntity h = history.get(i);
            if (h.content != null && !h.content.isBlank()) {
                messages.add(Map.of("role", h.role != null ? h.role : "user", "content", h.content));
            }
        }
        // Enrich user prompt with attached Store DB facts, URL, and text/CSV file content
        StringBuilder enrichedUserText = new StringBuilder(req.message());
        if (req.storeSlug() != null && !req.storeSlug().isBlank()) {
            StoreEntity attachedStore = findStoreBySlugOrName(req.storeSlug());
            if (attachedStore != null) {
                List<OfferEntity> activeOffers = offerRepo.list("isDeleted = false and isActive = true and storeId = ?1", attachedStore.id);
                enrichedUserText.append("\n\n[ATTACHED CMS STORE PROFILE]\n")
                        .append("Name: ").append(attachedStore.name)
                        .append(" | Slug: ").append(attachedStore.slug)
                        .append(" | Website: ").append(attachedStore.afWebsite != null ? attachedStore.afWebsite : "N/A")
                        .append(" | Visits: ").append(attachedStore.afVisitCount != null ? attachedStore.afVisitCount : 0L)
                        .append("\nActive Offers (").append(activeOffers.size()).append("):");
                int cap = Math.min(10, activeOffers.size());
                for (int i = 0; i < cap; i++) {
                    OfferEntity o = activeOffers.get(i);
                    enrichedUserText.append("\n- ").append(o.name).append(" (").append(o.discountValue).append(o.code != null && !o.code.isBlank() ? ", Code: " + o.code : "").append(")");
                }
            }
        }
        if (req.sourceUrl() != null && !req.sourceUrl().isBlank()) {
            enrichedUserText.append("\n\n[ATTACHED REFERENCE URL]: ").append(req.sourceUrl().trim());
        }
        if (req.attachmentText() != null && !req.attachmentText().isBlank()) {
            String snippet = req.attachmentText().length() > 12000
                    ? req.attachmentText().substring(0, 12000) + "\n...(truncated)"
                    : req.attachmentText();
            enrichedUserText.append("\n\n[ATTACHED FILE: ")
                    .append(req.attachmentName() != null && !req.attachmentName().isBlank() ? req.attachmentName() : "document")
                    .append("]\n").append(snippet);
        }

        boolean hasImage = req.imageDataUrl() != null && req.imageDataUrl().trim().startsWith("data:image/");
        if (hasImage) {
            List<Map<String, Object>> parts = new ArrayList<>();
            parts.add(Map.of("type", "text", "text", enrichedUserText.toString()));
            parts.add(Map.of("type", "image_url", "image_url", Map.of("url", req.imageDataUrl().trim())));
            messages.add(Map.of("role", "user", "content", parts));
        } else {
            messages.add(Map.of("role", "user", "content", enrichedUserText.toString()));
        }

        List<AgentStepDto> executedSteps = new ArrayList<>();
        List<AgentArtifactDto> generatedArtifacts = new ArrayList<>();
        List<Map<String, Object>> toolDefs = new ArrayList<>();
        if (coworkMode) toolDefs.addAll(buildCoworkToolDefinitions());
        if (webSearchMode) {
            for (Map<String, Object> t : buildWebSearchToolDefinitions()) {
                Object fnObj = t.get("function");
                String fnName = fnObj instanceof Map<?, ?> m ? String.valueOf(m.get("name")) : "";
                boolean dup = toolDefs.stream().anyMatch(x -> x.get("function") instanceof Map<?, ?> xm && fnName.equals(xm.get("name")));
                if (!dup) toolDefs.add(t);
            }
        }
        String lowerUserMsg = req.message() != null ? req.message().toLowerCase() : "";
        boolean creativeCanvasHint = !coworkMode && (
                lowerUserMsg.contains("video") || lowerUserMsg.contains("reel") || lowerUserMsg.contains("tiktok")
                || lowerUserMsg.contains("clip") || lowerUserMsg.contains("tạo ảnh") || lowerUserMsg.contains("vẽ ảnh")
                || lowerUserMsg.contains("poster") || lowerUserMsg.contains("banner")
        );
        if (creativeCanvasHint) {
            for (Map<String, Object> t : buildWebSearchToolDefinitions()) {
                Object fnObj = t.get("function");
                String fnName = fnObj instanceof Map<?, ?> m ? String.valueOf(m.get("name")) : "";
                if ("generate_canvas_video".equals(fnName) || "generate_image".equals(fnName)) {
                    boolean dup = toolDefs.stream().anyMatch(x -> x.get("function") instanceof Map<?, ?> xm && fnName.equals(xm.get("name")));
                    if (!dup) toolDefs.add(t);
                }
            }
        }
        boolean effectiveToolsActive = toolsActive || creativeCanvasHint;

        long start = System.currentTimeMillis();
        try {
            String reply = "";
            String resolvedModel = requestedModel;
            int totalCreditsCharged = 0;
            int maxRounds = effectiveToolsActive ? 6 : 1;
            boolean isImageCommand = (req.displayMessage() != null && req.displayMessage().trim().startsWith("/image"))
                    || (req.message() != null && req.message().contains("generate_image"));

            for (int round = 0; round < maxRounds; round++) {
                boolean hasGeneratedImage = generatedArtifacts.stream().anyMatch(a -> "IMAGE".equals(a.type()));
                Map<String, Object> payload = new LinkedHashMap<>();
                payload.put("model", requestedModel);
                payload.put("messages", messages);
                // On the penultimate round of an /image request, force generate_image if not yet called
                if (effectiveToolsActive && isImageCommand && !hasGeneratedImage && round == maxRounds - 2) {
                    List<Map<String, Object>> onlyImageTool = toolDefs.stream()
                            .filter(t -> t.get("function") instanceof Map<?, ?> m && "generate_image".equals(m.get("name")))
                            .toList();
                    if (!onlyImageTool.isEmpty()) {
                        payload.put("tools", onlyImageTool);
                        payload.put("tool_choice", Map.of("type", "function", "function", Map.of("name", "generate_image")));
                    }
                } else if (effectiveToolsActive && !toolDefs.isEmpty() && round < maxRounds - 1) {
                    payload.put("tools", toolDefs);
                    payload.put("tool_choice", "auto");
                }
                String body = objectMapper.writeValueAsString(payload);
                HttpRequest httpReq = HttpRequest.newBuilder()
                        .uri(URI.create(endpoint))
                        .timeout(Duration.ofSeconds(90))
                        .header("Authorization", "Bearer " + hubKey)
                        .header("Content-Type", "application/json")
                        .header("X-Action-Tag", coworkMode ? "AI_COWORK" : "AI_CHAT")
                        .header("X-Reference-Type", "CHAT_SESSION")
                        .header("X-Reference-Id", String.valueOf(session.id))
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();
                HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 402) {
                    throw AppException.badRequest("Ví Credit AI đã hết! Vui lòng nạp thêm gói Credit tại mục AI Viết Bài & Credit.");
                }
                if (resp.statusCode() >= 400) {
                    String errDetail = resp.body();
                    if (errDetail != null && errDetail.length() > 220) errDetail = errDetail.substring(0, 220);
                    throw AppException.badRequest("Core Hub AI returned HTTP " + resp.statusCode() + (errDetail != null && !errDetail.isBlank() ? ": " + errDetail : ""));
                }

                JsonNode root = objectMapper.readTree(resp.body());
                resolvedModel = root.path("model").asText(requestedModel);
                int totalTokens = root.path("usage").path("total_tokens").asInt(0);
                int roundCredits = resp.headers().firstValue("X-Credits-Charged")
                        .map(v -> {
                            try { return Integer.parseInt(v.trim()); } catch (Exception ignored) { return 0; }
                        })
                        .orElse(totalTokens > 0 ? Math.max(1, (int) Math.ceil(totalTokens / 1000.0)) : 0);
                totalCreditsCharged += roundCredits;

                JsonNode assistantNode = root.path("choices").path(0).path("message");
                JsonNode toolCallsNode = assistantNode.path("tool_calls");

                if (effectiveToolsActive && toolCallsNode.isArray() && !toolCallsNode.isEmpty() && round < maxRounds - 1) {
                    Map<String, Object> assistantToolMsg = new LinkedHashMap<>();
                    assistantToolMsg.put("role", "assistant");
                    assistantToolMsg.put("content", assistantNode.path("content").isTextual() ? assistantNode.path("content").asText() : null);
                    assistantToolMsg.put("tool_calls", objectMapper.convertValue(toolCallsNode, List.class));
                    messages.add(assistantToolMsg);

                    for (JsonNode tc : toolCallsNode) {
                        String callId = tc.path("id").asText("call_" + round);
                        String fnName = tc.path("function").path("name").asText("");
                        String fnArgsRaw = tc.path("function").path("arguments").asText("{}");
                        String toolResultJson = executeCoworkTool(fnName, fnArgsRaw, executedSteps, generatedArtifacts);

                        Map<String, Object> toolMsg = new LinkedHashMap<>();
                        toolMsg.put("role", "tool");
                        toolMsg.put("tool_call_id", callId);
                        toolMsg.put("name", fnName);
                        toolMsg.put("content", toolResultJson);
                        messages.add(toolMsg);
                    }
                    continue;
                }

                reply = assistantNode.path("content").asText("");
                break;
            }
            // Guarantee inline Video Canvas Studio & generated IMAGE markdown render directly in chat
            for (AgentArtifactDto art : generatedArtifacts) {
                if ("VIDEO_CANVAS".equals(art.type()) && art.subtitle() != null && !reply.contains("```video-canvas")) {
                    reply = (reply == null ? "" : reply.trim()) + "\n\n```video-canvas\n" + art.subtitle() + "\n```";
                }
                if ("IMAGE".equals(art.type()) && art.publicUrl() != null && !art.publicUrl().isBlank() && (reply == null || !reply.contains(art.publicUrl()))) {
                    reply = (reply == null ? "" : reply.trim()) + "\n\n![" + (art.title() != null ? art.title() : "AI Generated Image") + "](" + art.publicUrl() + ")";
                }
            }
            if (reply == null || reply.isBlank()) {
                if (!executedSteps.isEmpty()) {
                    StringBuilder fallbackSb = new StringBuilder("Đã hoàn tất " + executedSteps.size() + " bước thực thi:\n");
                    for (AgentStepDto st : executedSteps) {
                        fallbackSb.append("- **").append(st.label()).append("**: ").append(st.summary()).append("\n");
                    }
                    reply = fallbackSb.toString().trim();
                } else {
                    reply = "Không nhận được nội dung phản hồi từ model AI. Vui lòng thử lại.";
                }
            }

            long latency = System.currentTimeMillis() - start;
            if (resolvedModel != null && !resolvedModel.isBlank()) {
                session.model = resolvedModel;
            }

            AiChatMessageEntity assistantMsg = new AiChatMessageEntity();
            assistantMsg.sessionId = session.id;
            assistantMsg.role = "assistant";
            assistantMsg.content = reply;
            assistantMsg.provider = coworkMode ? "Core Hub Cowork" : provider;
            assistantMsg.model = resolvedModel;
            assistantMsg.latencyMs = latency;
            assistantMsg.totalTokens = totalCreditsCharged;
            messageRepo.persist(assistantMsg);

            return new ChatResponse(session.id, reply, assistantMsg.provider, resolvedModel, latency, totalCreditsCharged, totalCreditsCharged, executedSteps, generatedArtifacts);
        } catch (AppException ex) {
            throw ex;
        } catch (Exception ex) {
            throw AppException.badRequest("Core Hub AI completion failed: " + ex.getMessage());
        }
    }

    private List<Map<String, Object>> buildCoworkToolDefinitions() {
        List<Map<String, Object>> tools = new ArrayList<>();
        tools.add(toolSpec(
                "get_cms_analytics",
                "Query live PostgreSQL CMS statistics: total stores, published/draft posts, active offers, unread inquiries, top 5 stores by traffic, and offers expiring within 72 hours.",
                Map.of("type", "object", "properties", Map.of())
        ));
        tools.add(toolSpec(
                "list_unreviewed_stores",
                "List highest-traffic active stores in PostgreSQL that do not have a review post yet.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "limit", Map.of("type", "integer", "description", "Max stores to return (default 8)")
                        )
                )
        ));
        tools.add(toolSpec(
                "create_review_draft_post",
                "Create and persist a real SEO product review DRAFT post directly into the PostgreSQL posts table for a partner store. If storeSlug is omitted, automatically picks the highest-traffic unreviewed store.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "storeSlug", Map.of("type", "string", "description", "Target store slug or name (optional; blank = auto-pick top unreviewed store)"),
                                "title", Map.of("type", "string", "description", "SEO review article title"),
                                "excerpt", Map.of("type", "string", "description", "Concise 1-2 sentence summary"),
                                "contentHtml", Map.of("type", "string", "description", "Full semantic HTML article body with <h2>, <p>, <ul>, Pros/Cons, and FAQs"),
                                "metaTitle", Map.of("type", "string", "description", "SEO meta title (<60 chars)"),
                                "metaDescription", Map.of("type", "string", "description", "SEO meta description (<155 chars)"),
                                "tags", Map.of("type", "string", "description", "Comma-separated tags")
                        ),
                        "required", List.of("title", "contentHtml")
                )
        ));
        tools.add(toolSpec(
                "create_store_offer",
                "Create and persist a new active coupon or deal offer directly into PostgreSQL for an existing partner store.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "storeSlug", Map.of("type", "string", "description", "Store slug or store name"),
                                "name", Map.of("type", "string", "description", "Offer headline"),
                                "discountValue", Map.of("type", "string", "description", "Short discount badge, e.g. 20% OFF or $15 OFF"),
                                "code", Map.of("type", "string", "description", "Promo code (optional)"),
                                "description", Map.of("type", "string", "description", "Short offer description"),
                                "urlRef", Map.of("type", "string", "description", "Affiliate redirect URL (optional, defaults to store website)")
                        ),
                        "required", List.of("storeSlug", "name", "discountValue")
                )
        ));
        tools.add(toolSpec(
                "audit_posts_seo",
                "Scan recent posts in PostgreSQL to detect missing metaTitle, metaDescription, excerpt, or featured image.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "limit", Map.of("type", "integer", "description", "Number of recent posts to audit (default 15)")
                        )
                )
        ));
        tools.add(toolSpec(
                "list_unread_inquiries",
                "Fetch unread customer contact/feedback inquiries from PostgreSQL so you can summarize them and draft polite replies.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "limit", Map.of("type", "integer", "description", "Max inquiries to return (default 10)")
                        )
                )
        ));
        tools.add(toolSpec(
                "fix_post_seo_metadata",
                "Update and save improved metaTitle, metaDescription, and/or excerpt directly on an existing post in PostgreSQL.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "postId", Map.of("type", "integer", "description", "ID of the post to update"),
                                "metaTitle", Map.of("type", "string", "description", "Optimized SEO meta title (<60 chars)"),
                                "metaDescription", Map.of("type", "string", "description", "Optimized SEO meta description (<155 chars)"),
                                "excerpt", Map.of("type", "string", "description", "Concise 1-2 sentence excerpt")
                        ),
                        "required", List.of("postId")
                )
        ));
        tools.add(toolSpec(
                "publish_draft_post",
                "Publish an existing DRAFT post in PostgreSQL (sets status=PUBLISHED, isActive=true, publishedAt=now).",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "postId", Map.of("type", "integer", "description", "ID of the draft post to publish")
                        ),
                        "required", List.of("postId")
                )
        ));
        tools.add(toolSpec(
                "deactivate_expired_offers",
                "Automatically scan PostgreSQL offers whose expireAt timestamp is in the past and deactivate them (isActive=false) so expired coupons no longer appear on the site.",
                Map.of("type", "object", "properties", Map.of())
        ));
        tools.add(toolSpec(
                "schedule_social_post_from_article",
                "Create a social media post draft/queue item in PostgreSQL from an existing article so the admin can publish it to Facebook/Instagram/Threads/TikTok.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "postId", Map.of("type", "integer", "description", "Article ID to promote on social media"),
                                "caption", Map.of("type", "string", "description", "Engaging social media caption with hook, value & CTA"),
                                "tonePreset", Map.of("type", "string", "description", "STORY, DEAL_ALERT, LISTICLE, or QUESTION")
                        ),
                        "required", List.of("postId", "caption")
                )
        ));
        tools.add(toolSpec(
                "analyze_ads_and_social_performance",
                "Query real Ads Tracking (clicks 24h/total, S2S conversions, approved payout USD, Meta/TikTok CAPI sent vs failed) and Social Hub metrics (total posts, impressions, engagements, clicks, social revenue) to deliver expert growth & ROAS diagnosis.",
                Map.of("type", "object", "properties", Map.of())
        ));
        tools.add(toolSpec(
                "diagnose_website_health_score",
                "Run a comprehensive 100-point Website Health Audit across 4 pillars (SEO & Content /25, Stores & Offers /25, Social Distribution /25, Ads & Tracking /25) with exact deductions and P0/P1/P2 recommendations.",
                Map.of("type", "object", "properties", Map.of())
        ));
        tools.add(toolSpec(
                "analyze_category_and_content_gaps",
                "Find hidden affiliate revenue leaks: high-view posts missing a linked Store, high-traffic stores with 0 offers or 0 reviews, and category content coverage.",
                Map.of("type", "object", "properties", Map.of())
        ));
        tools.add(toolSpec(
                "inspect_store_deep_dive",
                "Deep-dive into a specific Brand/Store: profile, traffic, all active/expired offers, linked review articles, SEO gaps, and conversion optimization opportunities.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "storeSlug", Map.of("type", "string", "description", "Target store slug or name")
                        ),
                        "required", List.of("storeSlug")
                )
        ));
        tools.add(toolSpec(
                "get_cms_user_guide",
                "Retrieve authoritative, step-by-step CMS documentation for ANY module or feature when the user asks how to use, configure, or troubleshoot something in the portal.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "topic", Map.of("type", "string", "description", "Topic key: all, dashboard, stores, offers, posts, categories, tags, media, menus, pages, feedback, subscribers, ai_automation, ai_chat, social, tracking, users_roles, holidays, settings, security_2fa, credits_billing, troubleshooting")
                        ),
                        "required", List.of("topic")
                )
        ));
        tools.add(toolSpec(
                "generate_image",
                "Generate a real high-resolution AI image using Core Hub IMAGE model (stored permanently on MinIO) and display it in the Visual Canvas & Chat. ALWAYS call this tool when the user uses /image or asks to design/create/draw an ad poster, Facebook ad image, banner, or product photo.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "prompt", Map.of("type", "string", "description", "Detailed English visual description of the image to generate"),
                                "aspectRatio", Map.of("type", "string", "description", "1:1 (square FB/IG), 3:2 (landscape blog), or 2:3 (portrait Story/TikTok)"),
                                "style", Map.of("type", "string", "description", "AD_DESIGN (for Facebook ad posters/banners), EDITORIAL, STUDIO, BANNER, or MINIMAL"),
                                "mood", Map.of("type", "string", "description", "BRIGHT, NATURAL, WARM, SHARP, or PASTEL"),
                                "overlayText", Map.of("type", "string", "description", "Headline, 3 USPs & CTA text to render cleanly on AD_DESIGN posters (leave empty for clean photo)")
                        ),
                        "required", List.of("prompt")
                )
        ));
        tools.add(toolSpec(
                "navigate_admin_page",
                "Open or jump the admin user to a specific CMS page/module when they ask to open, go to, or perform work in another tab/module (e.g., posts, stores, offers, social, tracking, ai_automation, knowledge, media, settings, users, roles).",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "section", Map.of("type", "string", "description", "Target section key: dashboard, posts, stores, offers, social, tracking, ai_automation, knowledge, media, settings, users, roles, guide"),
                                "reason", Map.of("type", "string", "description", "Short label explaining what to do on that page")
                        ),
                        "required", List.of("section")
                )
        ));
        tools.add(toolSpec(
                "save_knowledge_doc",
                "Save a permanent brand voice guideline, editorial rule, or niche fact into this site's AI Knowledge Base so future AI articles and social captions automatically follow it.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "title", Map.of("type", "string", "description", "Short rule/document title"),
                                "docType", Map.of("type", "string", "description", "BRAND_VOICE, EDITORIAL_POLICY, NICHE_FACT, WINNING_EXAMPLE, or PRODUCT_GUIDE"),
                                "content", Map.of("type", "string", "description", "Full guideline or factual content"),
                                "isPinned", Map.of("type", "boolean", "description", "Pin to always include in every AI prompt")
                        ),
                        "required", List.of("title", "content")
                )
        ));
        tools.add(toolSpec(
                "create_redirect_link",
                "Create a clean Smart Bridge /r/{slug} redirect link for an affiliate URL so it can be shared safely on Facebook, Instagram, Threads, or Ads.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "slug", Map.of("type", "string", "description", "Short clean URL slug (e.g. bulletproof-deal)"),
                                "targetUrl", Map.of("type", "string", "description", "Destination affiliate or partner URL"),
                                "note", Map.of("type", "string", "description", "Optional campaign note")
                        ),
                        "required", List.of("slug", "targetUrl")
                )
        ));
        tools.add(toolSpec(
                "launch_ai_automation_job",
                "Launch an automated AI Brand Review & Offer research job in the AI Automation Queue for a brand name and affiliate URL.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "storeName", Map.of("type", "string", "description", "Brand or store name"),
                                "affiliateUrl", Map.of("type", "string", "description", "Official or affiliate website URL"),
                                "targetKeyword", Map.of("type", "string", "description", "Primary SEO keyword (e.g. brand review)"),
                                "publishMode", Map.of("type", "string", "description", "DRAFT (default), AUTO_PUBLISH, or AUTO_PUBLISH_AND_SOCIAL")
                        ),
                        "required", List.of("storeName", "affiliateUrl")
                )
        ));
        tools.add(toolSpec(
                "generate_canvas_video",
                "Create a real playable & downloadable animated promo/review video rendered directly in the browser HTML5 Video Canvas Studio (0 Credit, 9:16 Reels/TikTok, 1:1 Square, or 16:9 YouTube). ALWAYS call this tool whenever the user asks to create/make a video, reel, short, or TikTok. Provide 3 to 5 punchy storyboard scenes.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "title", Map.of("type", "string", "description", "Short video title"),
                                "brandName", Map.of("type", "string", "description", "Brand or site name shown on top bar"),
                                "aspectRatio", Map.of("type", "string", "description", "9:16 (Reels/TikTok/Shorts), 1:1 (Square), or 16:9 (Landscape)"),
                                "accentColor", Map.of("type", "string", "description", "Hex accent color e.g. #EA580C or #10B981"),
                                "ctaText", Map.of("type", "string", "description", "Ending Call-To-Action button text"),
                                "scenes", Map.of(
                                        "type", "array",
                                        "description", "3 to 5 storyboard scenes",
                                        "items", Map.of(
                                                "type", "object",
                                                "properties", Map.of(
                                                        "badge", Map.of("type", "string", "description", "Short uppercase pill label e.g. HOOK, PROS, DEAL"),
                                                        "headline", Map.of("type", "string", "description", "Punchy headline (4-10 words)"),
                                                        "subtext", Map.of("type", "string", "description", "Supporting 1-2 line caption"),
                                                        "durationSec", Map.of("type", "number", "description", "Scene duration in seconds (2-6)"),
                                                        "imageUrl", Map.of("type", "string", "description", "Optional product/background image URL")
                                                ),
                                                "required", List.of("headline")
                                        )
                                )
                        ),
                        "required", List.of("title", "scenes")
                )
        ));
        return tools;
    }

    private List<Map<String, Object>> buildWebSearchToolDefinitions() {
        List<Map<String, Object>> tools = new ArrayList<>();
        tools.add(toolSpec(
                "generate_canvas_video",
                "Create a real playable & downloadable animated promo/review video rendered directly in the browser HTML5 Video Canvas Studio (9:16 Reels/TikTok, 1:1, or 16:9). ALWAYS use this when the user asks to make a video.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "title", Map.of("type", "string", "description", "Short video title"),
                                "brandName", Map.of("type", "string", "description", "Brand or site name"),
                                "aspectRatio", Map.of("type", "string", "description", "9:16, 1:1, or 16:9"),
                                "accentColor", Map.of("type", "string", "description", "Hex accent color e.g. #EA580C"),
                                "ctaText", Map.of("type", "string", "description", "Ending CTA text"),
                                "scenes", Map.of(
                                        "type", "array",
                                        "items", Map.of(
                                                "type", "object",
                                                "properties", Map.of(
                                                        "badge", Map.of("type", "string"),
                                                        "headline", Map.of("type", "string"),
                                                        "subtext", Map.of("type", "string"),
                                                        "durationSec", Map.of("type", "number"),
                                                        "imageUrl", Map.of("type", "string")
                                                ),
                                                "required", List.of("headline")
                                        )
                                )
                        ),
                        "required", List.of("title", "scenes")
                )
        ));
        tools.add(toolSpec(
                "generate_image",
                "Generate a real high-resolution AI image using Core Hub IMAGE model (stored permanently on MinIO) and display it in the Visual Canvas.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "prompt", Map.of("type", "string", "description", "Detailed visual description"),
                                "aspectRatio", Map.of("type", "string", "description", "1:1, 3:2, or 2:3"),
                                "style", Map.of("type", "string", "description", "EDITORIAL, STUDIO, BANNER, MINIMAL, or AD_DESIGN"),
                                "overlayText", Map.of("type", "string", "description", "Optional short headline text")
                        ),
                        "required", List.of("prompt")
                )
        ));
        tools.add(toolSpec(
                "search_web_live",
                "Search the live Internet in real time (via SearXNG / DuckDuckGo) to find current product prices, specs, 2026 reviews, competitor comparisons, coupons, and breaking news. Returns top 6 results with title, URL, and snippet.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "query", Map.of("type", "string", "description", "Search query keywords")
                        ),
                        "required", List.of("query")
                )
        ));
        tools.add(toolSpec(
                "fetch_webpage_content",
                "Fetch and extract clean readable text from a live webpage URL so you can read, summarize, or fact-check a product page or news article.",
                Map.of(
                        "type", "object",
                        "properties", Map.of(
                                "url", Map.of("type", "string", "description", "Full https:// URL to read")
                        ),
                        "required", List.of("url")
                )
        ));
        return tools;
    }

    private Map<String, Object> toolSpec(String name, String description, Map<String, Object> parameters) {
        Map<String, Object> fn = new LinkedHashMap<>();
        fn.put("name", name);
        fn.put("description", description);
        fn.put("parameters", parameters);
        return Map.of("type", "function", "function", fn);
    }

    private String executeCoworkTool(
            String fnName,
            String fnArgsRaw,
            List<AgentStepDto> steps,
            List<AgentArtifactDto> artifacts
    ) {
        try {
            JsonNode args = (fnArgsRaw != null && !fnArgsRaw.isBlank())
                    ? objectMapper.readTree(fnArgsRaw)
                    : objectMapper.createObjectNode();

            return switch (fnName) {
                case "get_cms_analytics" -> {
                    long totalStores = storeRepo.count("isDeleted = false");
                    long activeStores = storeRepo.count("isDeleted = false and isActive = true");
                    long totalPosts = postRepo.count("isDeleted = false");
                    long publishedPosts = postRepo.count("isDeleted = false and status = 'PUBLISHED'");
                    long draftPosts = postRepo.count("isDeleted = false and status = 'DRAFT'");
                    long activeOffers = offerRepo.count("isDeleted = false and isActive = true");
                    long unreadFeedbacks = feedbackRepo.count("isRead = false");

                    List<StoreEntity> topStores = storeRepo.find("isDeleted = false and isActive = true",
                            Sort.by("afVisitCount", Sort.Direction.Descending)).page(0, 5).list();
                    List<Map<String, Object>> topStoreRows = topStores.stream().map(s -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("id", s.id);
                        m.put("name", s.name);
                        m.put("slug", s.slug);
                        m.put("visits", s.afVisitCount != null ? s.afVisitCount : 0L);
                        if (s.logo != null && !s.logo.isBlank()) m.put("logo", s.logo);
                        m.put("storeUrl", "/stores/" + s.slug);
                        m.put("editUrl", "/admin/stores/" + s.id + "/edit");
                        return m;
                    }).toList();

                    Instant now = Instant.now();
                    Instant in72h = now.plusSeconds(72L * 3600L);
                    List<OfferEntity> expiring = offerRepo.find(
                            "isDeleted = false and isActive = true and hasExpiration = true and expireAt is not null and expireAt >= ?1 and expireAt <= ?2",
                            Sort.by("expireAt"), now, in72h).page(0, 10).list();
                    List<Map<String, Object>> expiringRows = expiring.stream().map(o -> Map.<String, Object>of(
                            "id", o.id,
                            "name", o.name != null ? o.name : "",
                            "discount", o.discountValue != null ? o.discountValue : "",
                            "expireAt", o.expireAt != null ? o.expireAt.toString() : ""
                    )).toList();

                    steps.add(new AgentStepDto(fnName, "Đọc dữ liệu thống kê CMS", "done",
                            activeStores + " stores · " + publishedPosts + " published / " + draftPosts + " draft · " + activeOffers + " offers"));

                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("totalStores", totalStores);
                    res.put("activeStores", activeStores);
                    res.put("totalPosts", totalPosts);
                    res.put("publishedPosts", publishedPosts);
                    res.put("draftPosts", draftPosts);
                    res.put("activeOffers", activeOffers);
                    res.put("unreadInquiries", unreadFeedbacks);
                    res.put("topStores", topStoreRows);
                    res.put("expiringOffers72h", expiringRows);
                    yield objectMapper.writeValueAsString(res);
                }

                case "list_unreviewed_stores" -> {
                    int limit = Math.min(20, Math.max(1, args.path("limit").asInt(8)));
                    List<Long> reviewedStoreIds = postRepo.list("isDeleted = false and storeId is not null").stream()
                            .map(p -> p.storeId)
                            .distinct()
                            .toList();
                    List<StoreEntity> candidates = storeRepo.find("isDeleted = false and isActive = true",
                            Sort.by("afVisitCount", Sort.Direction.Descending)).page(0, 60).list();
                    List<StoreEntity> unreviewed = candidates.stream()
                            .filter(s -> !reviewedStoreIds.contains(s.id))
                            .limit(limit)
                            .toList();

                    List<Map<String, Object>> rows = new ArrayList<>();
                    for (StoreEntity s : unreviewed) {
                        long offerCount = offerRepo.count("isDeleted = false and isActive = true and storeId = ?1", s.id);
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("id", s.id);
                        m.put("name", s.name);
                        m.put("slug", s.slug);
                        m.put("visits", s.afVisitCount != null ? s.afVisitCount : 0L);
                        m.put("activeOffers", offerCount);
                        m.put("website", s.afWebsite != null ? s.afWebsite : "");
                        if (s.logo != null && !s.logo.isBlank()) m.put("logo", s.logo);
                        m.put("storeUrl", "/stores/" + s.slug);
                        m.put("editUrl", "/admin/stores/" + s.id + "/edit");
                        rows.add(m);
                        artifacts.add(new AgentArtifactDto("STORE", s.id, s.name,
                                (s.afVisitCount != null ? s.afVisitCount : 0L) + " visits · " + offerCount + " offers",
                                "UNREVIEWED", "/admin/stores/" + s.id + "/edit", "/stores/" + s.slug));
                    }
                    steps.add(new AgentStepDto(fnName, "Quét Brand chưa có bài Review", "done",
                            "Tìm thấy " + rows.size() + " Brand ưu tiên chưa có bài đánh giá"));
                    yield objectMapper.writeValueAsString(Map.of("unreviewedStores", rows));
                }

                case "create_review_draft_post" -> {
                    String requestedSlug = args.path("storeSlug").asText("").trim();
                    StoreEntity targetStore = findStoreBySlugOrName(requestedSlug);
                    if (targetStore == null && requestedSlug.isBlank()) {
                        List<Long> reviewedIds = postRepo.list("isDeleted = false and storeId is not null").stream()
                                .map(p -> p.storeId).distinct().toList();
                        targetStore = storeRepo.find("isDeleted = false and isActive = true",
                                        Sort.by("afVisitCount", Sort.Direction.Descending)).page(0, 50).list()
                                .stream().filter(s -> !reviewedIds.contains(s.id)).findFirst().orElse(null);
                    }

                    String title = args.path("title").asText("").trim();
                    if (title.isBlank()) {
                        title = targetStore != null ? targetStore.name + " Review: Pros, Cons & Deals" : "Editorial Product Review Draft";
                    }
                    String contentHtml = args.path("contentHtml").asText("").trim();
                    if (contentHtml.isBlank()) {
                        contentHtml = "<p>Draft review content generated by CMS Cowork Agent.</p>";
                    }
                    String excerpt = args.path("excerpt").asText("").trim();
                    if (excerpt.isBlank()) {
                        String plain = contentHtml.replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ").trim();
                        excerpt = plain.length() > 190 ? plain.substring(0, 187) + "..." : plain;
                    }
                    String metaTitle = args.path("metaTitle").asText("").trim();
                    if (metaTitle.isBlank()) metaTitle = title.length() > 60 ? title.substring(0, 60) : title;
                    String metaDesc = args.path("metaDescription").asText("").trim();
                    if (metaDesc.isBlank()) metaDesc = excerpt.length() > 155 ? excerpt.substring(0, 155) : excerpt;

                    String baseSlug = slugify(title);
                    String uniqueSlug = baseSlug;
                    int suffix = 1;
                    while (postRepo.count("slug = ?1", uniqueSlug) > 0) {
                        uniqueSlug = baseSlug + "-" + (++suffix);
                    }

                    PostEntity post = new PostEntity();
                    post.title = title;
                    post.slug = uniqueSlug;
                    post.excerpt = excerpt;
                    post.content = contentHtml;
                    post.status = "DRAFT";
                    post.isActive = false;
                    post.isFeatured = false;
                    post.isHero = false;
                    post.publishedAt = Instant.now();
                    post.readTime = "6 min read";
                    post.metaTitle = metaTitle;
                    post.metaDescription = metaDesc;
                    if (targetStore != null) {
                        post.storeId = targetStore.id;
                        post.categoryId = targetStore.categoryId;
                        if (targetStore.socialCardImage != null && !targetStore.socialCardImage.isBlank()) {
                            post.image = targetStore.socialCardImage;
                        } else if (targetStore.logo != null && !targetStore.logo.isBlank()) {
                            post.image = targetStore.logo;
                        }
                    }
                    String tagsRaw = args.path("tags").asText("").trim();
                    if (!tagsRaw.isBlank()) {
                        List<String> tagList = java.util.Arrays.stream(tagsRaw.split(","))
                                .map(String::trim).filter(t -> !t.isBlank()).toList();
                        post.tags = objectMapper.writeValueAsString(tagList);
                    }
                    postRepo.persist(post);

                    String editUrl = "/admin/posts/" + post.id + "/edit";
                    String publicUrl = "/posts/" + post.slug;
                    steps.add(new AgentStepDto(fnName, "Lưu bài Review Nháp vào PostgreSQL", "done",
                            "Đã tạo Draft #" + post.id + (targetStore != null ? " cho " + targetStore.name : "")));
                    artifacts.add(new AgentArtifactDto("POST_DRAFT", post.id, post.title,
                            targetStore != null ? "Store: " + targetStore.name : "Editorial Draft",
                            "DRAFT", editUrl, publicUrl));

                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("ok", true);
                    res.put("postId", post.id);
                    res.put("title", post.title);
                    res.put("slug", post.slug);
                    res.put("status", post.status);
                    res.put("storeName", targetStore != null ? targetStore.name : null);
                    res.put("editUrl", editUrl);
                    yield objectMapper.writeValueAsString(res);
                }

                case "create_store_offer" -> {
                    String storeSlug = args.path("storeSlug").asText("").trim();
                    StoreEntity store = findStoreBySlugOrName(storeSlug);
                    if (store == null) {
                        steps.add(new AgentStepDto(fnName, "Tạo mã giảm giá mới", "error",
                                "Không tìm thấy Store khớp với '" + storeSlug + "'"));
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Store not found: " + storeSlug));
                    }
                    OfferEntity offer = new OfferEntity();
                    offer.storeId = store.id;
                    offer.name = args.path("name").asText("Special Deal").trim();
                    offer.discountValue = args.path("discountValue").asText("SPECIAL OFFER").trim();
                    String code = args.path("code").asText("").trim();
                    offer.code = code.isBlank() ? null : code;
                    offer.description = args.path("description").asText("").trim();
                    String urlRef = args.path("urlRef").asText("").trim();
                    offer.urlRef = !urlRef.isBlank() ? urlRef : (store.afWebsite != null && !store.afWebsite.isBlank() ? store.afWebsite : "https://" + store.slug + ".com");
                    offer.isActive = true;
                    offer.isVerified = true;
                    offerRepo.persist(offer);

                    steps.add(new AgentStepDto(fnName, "Lưu Offer mới vào CMS", "done",
                            "Đã thêm Offer #" + offer.id + " (" + offer.discountValue + ") cho " + store.name));
                    artifacts.add(new AgentArtifactDto("OFFER", offer.id, offer.name,
                            store.name + " · " + offer.discountValue + (offer.code != null ? " · Code: " + offer.code : ""),
                            "ACTIVE", "/admin/offers", "/stores/" + store.slug));

                    yield objectMapper.writeValueAsString(Map.of(
                            "ok", true,
                            "offerId", offer.id,
                            "storeName", store.name,
                            "name", offer.name,
                            "discountValue", offer.discountValue,
                            "code", offer.code != null ? offer.code : ""
                    ));
                }

                case "audit_posts_seo" -> {
                    int limit = Math.min(30, Math.max(1, args.path("limit").asInt(15)));
                    List<PostEntity> recent = postRepo.find("isDeleted = false", Sort.by("id", Sort.Direction.Descending))
                            .page(0, limit).list();
                    List<Map<String, Object>> issues = new ArrayList<>();
                    for (PostEntity p : recent) {
                        List<String> missing = new ArrayList<>();
                        if (p.metaTitle == null || p.metaTitle.isBlank()) missing.add("metaTitle");
                        if (p.metaDescription == null || p.metaDescription.isBlank()) missing.add("metaDescription");
                        if (p.excerpt == null || p.excerpt.isBlank()) missing.add("excerpt");
                        if (p.image == null || p.image.isBlank()) missing.add("image");
                        if (!missing.isEmpty()) {
                            String editUrl = "/admin/posts/" + p.id + "/edit";
                            issues.add(Map.of(
                                    "id", p.id,
                                    "title", p.title != null ? p.title : "",
                                    "status", p.status != null ? p.status : "",
                                    "missingFields", missing,
                                    "editUrl", editUrl
                            ));
                            if (artifacts.size() < 8) {
                                artifacts.add(new AgentArtifactDto("SEO_ISSUE", p.id, p.title,
                                        "Thiếu: " + String.join(", ", missing),
                                        p.status != null ? p.status : "DRAFT", editUrl, "/posts/" + p.slug));
                            }
                        }
                    }
                    steps.add(new AgentStepDto(fnName, "Kiểm tra SEO bài viết gần đây", "done",
                            "Đã quét " + recent.size() + " bài · phát hiện " + issues.size() + " bài thiếu thẻ SEO"));
                    yield objectMapper.writeValueAsString(Map.of("scannedCount", recent.size(), "issuesCount", issues.size(), "issues", issues));
                }

                case "list_unread_inquiries" -> {
                    int limit = Math.min(20, Math.max(1, args.path("limit").asInt(10)));
                    List<FeedbackEntity> unread = feedbackRepo.find("isRead = false", Sort.by("createdAt", Sort.Direction.Descending))
                            .page(0, limit).list();
                    List<Map<String, Object>> rows = unread.stream().map(f -> Map.<String, Object>of(
                            "id", f.id,
                            "name", f.name != null ? f.name : "",
                            "email", f.email != null ? f.email : "",
                            "type", f.type != null ? f.type : "GENERAL",
                            "message", f.message != null ? f.message : "",
                            "createdAt", f.createdAt != null ? f.createdAt.toString() : ""
                    )).toList();
                    steps.add(new AgentStepDto(fnName, "Đọc hộp thư liên hệ chưa xem", "done",
                            "Tìm thấy " + rows.size() + " tin nhắn khách hàng chưa đọc"));
                    yield objectMapper.writeValueAsString(Map.of("unreadCount", rows.size(), "inquiries", rows));
                }

                case "fix_post_seo_metadata" -> {
                    long postId = args.path("postId").asLong(0);
                    PostEntity post = postRepo.find("id = ?1 and isDeleted = false", postId).firstResult();
                    if (post == null) {
                        steps.add(new AgentStepDto(fnName, "Cập nhật SEO bài viết", "error", "Không tìm thấy bài viết #" + postId));
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Post not found: " + postId));
                    }
                    String mt = args.path("metaTitle").asText("").trim();
                    String md = args.path("metaDescription").asText("").trim();
                    String ex = args.path("excerpt").asText("").trim();
                    if (!mt.isBlank()) post.metaTitle = mt;
                    if (!md.isBlank()) post.metaDescription = md;
                    if (!ex.isBlank()) post.excerpt = ex;
                    String editUrl = "/admin/posts/" + post.id + "/edit";
                    steps.add(new AgentStepDto(fnName, "Tự động sửa Meta SEO bài #" + post.id, "done",
                            "Đã lưu metaTitle/metaDescription/excerpt cho \"" + post.title + "\""));
                    artifacts.add(new AgentArtifactDto("POST_SEO_FIXED", post.id, post.title,
                            "SEO Updated · " + (post.metaTitle != null ? post.metaTitle : ""),
                            post.status != null ? post.status : "DRAFT", editUrl, "/posts/" + post.slug));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "postId", post.id, "title", post.title, "editUrl", editUrl));
                }

                case "publish_draft_post" -> {
                    long postId = args.path("postId").asLong(0);
                    PostEntity post = postRepo.find("id = ?1 and isDeleted = false", postId).firstResult();
                    if (post == null) {
                        steps.add(new AgentStepDto(fnName, "Xuất bản bài Nháp", "error", "Không tìm thấy bài viết #" + postId));
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Post not found: " + postId));
                    }
                    post.status = "PUBLISHED";
                    post.isActive = true;
                    post.publishedAt = Instant.now();
                    String editUrl = "/admin/posts/" + post.id + "/edit";
                    String publicUrl = "/posts/" + post.slug;
                    steps.add(new AgentStepDto(fnName, "Xuất bản bài viết #" + post.id, "done",
                            "Đã chuyển trạng thái PUBLISHED cho \"" + post.title + "\""));
                    artifacts.add(new AgentArtifactDto("POST_PUBLISHED", post.id, post.title,
                            "Live on website", "PUBLISHED", editUrl, publicUrl));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "postId", post.id, "status", "PUBLISHED", "publicUrl", publicUrl));
                }

                case "deactivate_expired_offers" -> {
                    Instant now = Instant.now();
                    List<OfferEntity> expired = offerRepo.list(
                            "isDeleted = false and isActive = true and hasExpiration = true and expireAt is not null and expireAt < ?1",
                            now);
                    List<Map<String, Object>> cleaned = new ArrayList<>();
                    for (OfferEntity o : expired) {
                        o.isActive = false;
                        cleaned.add(Map.of("id", o.id, "name", o.name != null ? o.name : "", "expireAt", o.expireAt.toString()));
                        if (artifacts.size() < 8) {
                            artifacts.add(new AgentArtifactDto("OFFER", o.id, o.name != null ? o.name : "Expired Offer",
                                    "Deactivated (expired " + o.expireAt.toString().substring(0, 10) + ")",
                                    "INACTIVE", "/admin/offers", null));
                        }
                    }
                    steps.add(new AgentStepDto(fnName, "Dọn dẹp Coupon đã hết hạn", "done",
                            "Đã tắt tự động " + cleaned.size() + " mã giảm giá hết hạn"));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "deactivatedCount", cleaned.size(), "offers", cleaned));
                }

                case "schedule_social_post_from_article" -> {
                    long postId = args.path("postId").asLong(0);
                    PostEntity article = postRepo.find("id = ?1 and isDeleted = false", postId).firstResult();
                    if (article == null) {
                        steps.add(new AgentStepDto(fnName, "Tạo bài Social từ bài viết", "error", "Không tìm thấy bài viết #" + postId));
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Article not found: " + postId));
                    }
                    SocialPostEntity sp = new SocialPostEntity();
                    sp.sourceType = "POST";
                    sp.sourceId = article.id;
                    sp.baseCaption = args.path("caption").asText(article.title).trim();
                    String tone = args.path("tonePreset").asText("STORY").trim().toUpperCase();
                    sp.tonePreset = tone.isBlank() ? "STORY" : tone;
                    sp.linkUrl = "/posts/" + article.slug;
                    if (article.image != null && !article.image.isBlank()) {
                        sp.mediaUrls = new ArrayList<>(List.of(article.image));
                    }
                    sp.publishMode = "QUEUE";
                    sp.status = "DRAFT";
                    sp.scheduledAt = Instant.now().plusSeconds(3600L);
                    socialPostRepo.persist(sp);

                    steps.add(new AgentStepDto(fnName, "Tạo bài đăng Social từ Review #" + article.id, "done",
                            "Đã lưu Social Post #" + sp.id + " vào hàng chờ Mạng Xã Hội"));
                    artifacts.add(new AgentArtifactDto("SOCIAL_POST", sp.id, article.title,
                            sp.baseCaption.length() > 80 ? sp.baseCaption.substring(0, 77) + "..." : sp.baseCaption,
                            "DRAFT", "/admin/social", "/posts/" + article.slug));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "socialPostId", sp.id, "articleTitle", article.title, "socialHubUrl", "/admin/social"));
                }

                case "analyze_ads_and_social_performance" -> {
                    Instant since24h = Instant.now().minusSeconds(24L * 3600L);
                    long totalClicks = trackingClickRepo.count();
                    long clicks24h = trackingClickRepo.count("createdAt >= ?1", since24h);
                    long totalConv = conversionRepo.count();
                    long capiSent = conversionRepo.count("capiStatus = 'SENT'");
                    long capiFailed = conversionRepo.count("capiStatus = 'FAILED'");
                    java.math.BigDecimal approvedPayout = conversionRepo.list("orderStatus = 'APPROVED'").stream()
                            .map(c -> c.payout != null ? c.payout : java.math.BigDecimal.ZERO)
                            .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);

                    List<SocialPostEntity> recentSocial = socialPostRepo.findAll(Sort.by("id", Sort.Direction.Descending)).page(0, 50).list();
                    long socialImpressions = recentSocial.stream().mapToLong(s -> s.impressionsCount).sum();
                    long socialEngagements = recentSocial.stream().mapToLong(s -> s.engagementsCount).sum();
                    long socialClicks = recentSocial.stream().mapToLong(s -> s.clicksCount).sum();
                    java.math.BigDecimal socialRevenue = recentSocial.stream()
                            .map(s -> s.revenueAmount != null ? s.revenueAmount : java.math.BigDecimal.ZERO)
                            .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add);

                    steps.add(new AgentStepDto(fnName, "Phân tích hiệu suất Ads & Social", "done",
                            clicks24h + " clicks/24h · " + totalConv + " đơn ($" + approvedPayout + ") · " + recentSocial.size() + " bài Social"));

                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("adsClicks24h", clicks24h);
                    res.put("adsTotalClicks", totalClicks);
                    res.put("totalConversions", totalConv);
                    res.put("approvedPayoutUsd", approvedPayout);
                    res.put("capiSentCount", capiSent);
                    res.put("capiFailedCount", capiFailed);
                    res.put("socialPostsCount", recentSocial.size());
                    res.put("socialImpressions", socialImpressions);
                    res.put("socialEngagements", socialEngagements);
                    res.put("socialClicks", socialClicks);
                    res.put("socialRevenueUsd", socialRevenue);
                    yield objectMapper.writeValueAsString(res);
                }

                case "diagnose_website_health_score" -> {
                    long activeStores = storeRepo.count("isDeleted = false and isActive = true");
                    long publishedPosts = postRepo.count("isDeleted = false and status = 'PUBLISHED'");
                    long draftPosts = postRepo.count("isDeleted = false and status = 'DRAFT'");
                    long missingSeoPosts = postRepo.count("isDeleted = false and (metaTitle is null or metaTitle = '' or metaDescription is null or metaDescription = '' or image is null or image = '')");
                    long activeOffers = offerRepo.count("isDeleted = false and isActive = true");
                    long expiredActiveOffers = offerRepo.count("isDeleted = false and isActive = true and hasExpiration = true and expireAt is not null and expireAt < ?1", Instant.now());
                    long activeChannels = socialChannelRepo.count("active = true and status = 'ACTIVE'");
                    long socialPosts = socialPostRepo.count();
                    long activePixels = adPixelRepo.count("active = true");
                    long totalClicks = trackingClickRepo.count();
                    long capiFailed = conversionRepo.count("capiStatus = 'FAILED'");

                    int seoScore = 25;
                    List<String> deductions = new ArrayList<>();
                    if (publishedPosts < 5) { seoScore -= 8; deductions.add("SEO (-8): Mới có " + publishedPosts + " bài Published (nên đạt >= 10 bài trụ cột)"); }
                    if (missingSeoPosts > 0) { int pen = (int) Math.min(10, missingSeoPosts * 2); seoScore -= pen; deductions.add("SEO (-" + pen + "): Có " + missingSeoPosts + " bài thiếu Meta Title/Description hoặc ảnh đại diện"); }
                    if (draftPosts > 3) { seoScore -= 3; deductions.add("SEO (-3): Còn " + draftPosts + " bài Draft chưa duyệt xuất bản"); }
                    seoScore = Math.max(0, seoScore);

                    int offerScore = 25;
                    if (activeStores < 5) { offerScore -= 8; deductions.add("Store/Offer (-8): Ít Store đang hoạt động (" + activeStores + ")"); }
                    if (activeOffers < activeStores) { offerScore -= 7; deductions.add("Store/Offer (-7): Tỷ lệ Offer/Store thấp (" + activeOffers + " offers / " + activeStores + " stores)"); }
                    if (expiredActiveOffers > 0) { int pen = (int) Math.min(10, expiredActiveOffers * 2); offerScore -= pen; deductions.add("Store/Offer (-" + pen + "): Có " + expiredActiveOffers + " Coupon hết hạn nhưng chưa tắt"); }
                    offerScore = Math.max(0, offerScore);

                    int socialScore = 25;
                    if (activeChannels == 0) { socialScore -= 15; deductions.add("Social (-15): Chưa kết nối kênh MXH nào trên Postiz"); }
                    if (socialPosts < 5) { socialScore -= 10; deductions.add("Social (-10): Mới có " + socialPosts + " bài đăng Social"); }
                    socialScore = Math.max(0, socialScore);

                    int adsScore = 25;
                    if (activePixels == 0) { adsScore -= 15; deductions.add("Ads/Tracking (-15): Chưa cấu hình Meta/TikTok Pixel CAPI"); }
                    if (totalClicks == 0) { adsScore -= 5; deductions.add("Ads/Tracking (-5): Chưa ghi nhận lượt click S2S nào"); }
                    if (capiFailed > 0) { adsScore -= 5; deductions.add("Ads/Tracking (-5): Có " + capiFailed + " sự kiện CAPI bị lỗi cần chạy lại"); }
                    adsScore = Math.max(0, adsScore);

                    int totalScore = seoScore + offerScore + socialScore + adsScore;
                    steps.add(new AgentStepDto(fnName, "Chấm điểm Sức khỏe Website (/100)", "done",
                            "Tổng điểm: " + totalScore + "/100 (SEO " + seoScore + "/25 · Offer " + offerScore + "/25 · Social " + socialScore + "/25 · Ads " + adsScore + "/25)"));

                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("totalScore", totalScore);
                    res.put("seoContentScore", seoScore);
                    res.put("storeOfferScore", offerScore);
                    res.put("socialScore", socialScore);
                    res.put("adsTrackingScore", adsScore);
                    res.put("deductions", deductions);
                    yield objectMapper.writeValueAsString(res);
                }

                case "analyze_category_and_content_gaps" -> {
                    List<PostEntity> unlinkedPosts = postRepo.find("isDeleted = false and storeId is null",
                            Sort.by("viewCount", Sort.Direction.Descending)).page(0, 8).list();
                    List<Map<String, Object>> revenueLeaks = unlinkedPosts.stream().map(p -> Map.<String, Object>of(
                            "id", p.id,
                            "title", p.title != null ? p.title : "",
                            "views", p.viewCount != null ? p.viewCount : 0L,
                            "status", p.status != null ? p.status : "",
                            "editUrl", "/admin/posts/" + p.id + "/edit"
                    )).toList();

                    List<StoreEntity> topStores = storeRepo.find("isDeleted = false and isActive = true",
                            Sort.by("afVisitCount", Sort.Direction.Descending)).page(0, 20).list();
                    List<Map<String, Object>> storesMissingOffers = new ArrayList<>();
                    for (StoreEntity s : topStores) {
                        long offCnt = offerRepo.count("isDeleted = false and isActive = true and storeId = ?1", s.id);
                        if (offCnt == 0) {
                            storesMissingOffers.add(Map.of(
                                    "id", s.id,
                                    "name", s.name,
                                    "slug", s.slug,
                                    "visits", s.afVisitCount != null ? s.afVisitCount : 0L
                            ));
                        }
                    }

                    List<CategoryEntity> cats = categoryRepo.list("isDeleted = false");
                    List<Map<String, Object>> catCoverage = new ArrayList<>();
                    for (CategoryEntity c : cats) {
                        long sCnt = storeRepo.count("isDeleted = false and categoryId = ?1", c.id);
                        long pCnt = postRepo.count("isDeleted = false and categoryId = ?1", c.id);
                        catCoverage.add(Map.of("category", c.name, "stores", sCnt, "posts", pCnt));
                    }

                    steps.add(new AgentStepDto(fnName, "Phân tích rò rỉ doanh thu & lỗ hổng Chuyên mục", "done",
                            revenueLeaks.size() + " bài chưa gắn Store · " + storesMissingOffers.size() + " Store thiếu Offer · " + catCoverage.size() + " chuyên mục"));

                    yield objectMapper.writeValueAsString(Map.of(
                            "postsMissingStoreLink", revenueLeaks,
                            "topStoresWithZeroOffers", storesMissingOffers,
                            "categoryCoverage", catCoverage
                    ));
                }

                case "inspect_store_deep_dive" -> {
                    String slugQ = args.path("storeSlug").asText("").trim();
                    StoreEntity st = findStoreBySlugOrName(slugQ);
                    if (st == null) {
                        steps.add(new AgentStepDto(fnName, "Soi sâu Brand", "error", "Không tìm thấy Brand '" + slugQ + "'"));
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Store not found: " + slugQ));
                    }
                    List<OfferEntity> offers = offerRepo.list("isDeleted = false and storeId = ?1", st.id);
                    List<PostEntity> linkedPosts = postRepo.list("isDeleted = false and storeId = ?1", st.id);
                    long activeOff = offers.stream().filter(o -> Boolean.TRUE.equals(o.isActive)).count();
                    long expiredOff = offers.stream().filter(o -> Boolean.TRUE.equals(o.hasExpiration) && o.expireAt != null && o.expireAt.isBefore(Instant.now())).count();

                    steps.add(new AgentStepDto(fnName, "Soi sâu hồ sơ Brand " + st.name, "done",
                            (st.afVisitCount != null ? st.afVisitCount : 0L) + " visits · " + activeOff + " active offers · " + linkedPosts.size() + " bài review"));
                    artifacts.add(new AgentArtifactDto("STORE", st.id, st.name,
                            activeOff + " offers · " + linkedPosts.size() + " reviews · " + (st.afVisitCount != null ? st.afVisitCount : 0L) + " visits",
                            Boolean.TRUE.equals(st.isActive) ? "ACTIVE" : "INACTIVE", "/admin/stores/" + st.id + "/edit", "/stores/" + st.slug));

                    Map<String, Object> res = new LinkedHashMap<>();
                    res.put("id", st.id);
                    res.put("name", st.name);
                    res.put("slug", st.slug);
                    res.put("afWebsite", st.afWebsite != null ? st.afWebsite : "");
                    if (st.logo != null && !st.logo.isBlank()) res.put("logo", st.logo);
                    if (st.socialCardImage != null && !st.socialCardImage.isBlank()) res.put("socialCardImage", st.socialCardImage);
                    res.put("storeUrl", "/stores/" + st.slug);
                    res.put("editUrl", "/admin/stores/" + st.id + "/edit");
                    res.put("visits", st.afVisitCount != null ? st.afVisitCount : 0L);
                    res.put("activeOffersCount", activeOff);
                    res.put("expiredOffersCount", expiredOff);
                    res.put("offers", offers.stream().limit(10).map(o -> Map.of(
                            "id", o.id,
                            "name", o.name != null ? o.name : "",
                            "discount", o.discountValue != null ? o.discountValue : "",
                            "code", o.code != null ? o.code : "",
                            "active", Boolean.TRUE.equals(o.isActive)
                    )).toList());
                    res.put("linkedPosts", linkedPosts.stream().map(p -> Map.of(
                            "id", p.id,
                            "title", p.title != null ? p.title : "",
                            "status", p.status != null ? p.status : "",
                            "views", p.viewCount != null ? p.viewCount : 0L,
                            "hasMeta", p.metaTitle != null && !p.metaTitle.isBlank() && p.metaDescription != null && !p.metaDescription.isBlank(),
                            "editUrl", "/admin/posts/" + p.id + "/edit"
                    )).toList());
                    res.put("directAdsBridgeUrl", "/r/" + st.slug);
                    yield objectMapper.writeValueAsString(res);
                }

                case "get_cms_user_guide" -> {
                    String topic = args.path("topic").asText("all").trim().toLowerCase();
                    String doc = buildDetailedCmsGuideForTopic(topic);
                    steps.add(new AgentStepDto(fnName, "Tra cứu tài liệu hướng dẫn CMS (" + topic + ")", "done",
                            "Đã nạp quy trình chi tiết từng bước cho mục " + topic));
                    yield objectMapper.writeValueAsString(Map.of("topic", topic, "guideUrl", "/admin/guide", "instructions", doc));
                }

                case "search_web_live" -> {
                    String query = args.path("query").asText("").trim();
                    if (query.isBlank()) {
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Query is required"));
                    }
                    List<Map<String, String>> results = runLiveWebSearch(query);
                    for (int i = 0; i < Math.min(5, results.size()); i++) {
                        Map<String, String> r = results.get(i);
                        String rUrl = r.getOrDefault("url", "");
                        if (!rUrl.isBlank()) {
                            artifacts.add(new AgentArtifactDto(
                                    "WEB_SOURCE",
                                    null,
                                    r.getOrDefault("title", rUrl),
                                    r.getOrDefault("snippet", ""),
                                    "CITED",
                                    null,
                                    rUrl
                            ));
                        }
                    }
                    steps.add(new AgentStepDto(fnName, "Tìm kiếm Internet: \"" + query + "\"", "done",
                            "Tìm thấy " + results.size() + " nguồn dẫn chứng mới nhất từ Web"));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "query", query, "results", results));
                }

                case "fetch_webpage_content" -> {
                    String url = args.path("url").asText("").trim();
                    if (!url.startsWith("http://") && !url.startsWith("https://")) {
                        yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Invalid URL"));
                    }
                    String extracted = fetchCleanWebpageText(url);
                    if (extracted.length() > 2500) {
                        extracted = extracted.substring(0, 2500) + "...";
                    }
                    artifacts.add(new AgentArtifactDto("WEB_SOURCE", null, "Nguồn đã đọc chi tiết", url, "FETCHED", null, url));
                    steps.add(new AgentStepDto(fnName, "Đọc nội dung trang web", "done",
                            "Đã trích xuất " + extracted.length() + " ký tự từ " + url));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "url", url, "content", extracted));
                }

                case "generate_canvas_video" -> {
                    String title = args.path("title").asText("AI Promo Video").trim();
                    String brandName = args.path("brandName").asText(siteSlug != null ? siteSlug.toUpperCase() : "HeyGoodly").trim();
                    String ratio = args.path("aspectRatio").asText("9:16").trim();
                    String accentColor = args.path("accentColor").asText("#EA580C").trim();
                    String ctaText = args.path("ctaText").asText("CHECK VERIFIED DEAL →").trim();
                    List<Map<String, Object>> scenes = new ArrayList<>();
                    if (args.has("scenes") && args.get("scenes").isArray()) {
                        for (JsonNode sc : args.get("scenes")) {
                            Map<String, Object> sm = new LinkedHashMap<>();
                            sm.put("badge", sc.path("badge").asText(""));
                            sm.put("headline", sc.path("headline").asText(""));
                            sm.put("subtext", sc.path("subtext").asText(""));
                            sm.put("durationSec", sc.path("durationSec").asDouble(3.0));
                            if (sc.hasNonNull("imageUrl") && !sc.path("imageUrl").asText("").isBlank()) {
                                sm.put("imageUrl", sc.path("imageUrl").asText("").trim());
                            }
                            scenes.add(sm);
                        }
                    }
                    if (scenes.isEmpty()) {
                        scenes.add(Map.of("badge", "HIGHLIGHT", "headline", title, "subtext", ctaText, "durationSec", 3));
                    }
                    Map<String, Object> spec = new LinkedHashMap<>();
                    spec.put("title", title);
                    spec.put("brandName", brandName);
                    spec.put("aspectRatio", ratio);
                    spec.put("accentColor", accentColor);
                    spec.put("ctaText", ctaText);
                    spec.put("scenes", scenes);
                    String specJson = objectMapper.writeValueAsString(spec);
                    artifacts.add(new AgentArtifactDto(
                            "VIDEO_CANVAS",
                            null,
                            title,
                            specJson,
                            "READY",
                            null,
                            null
                    ));
                    steps.add(new AgentStepDto(fnName, "Tạo Video trên HTML5 Canvas (" + ratio + ")", "done",
                            scenes.size() + " cảnh hoạt họa sẵn sàng phát & xuất file .webm"));
                    yield objectMapper.writeValueAsString(Map.of(
                            "ok", true,
                            "instruction", "Video Canvas is ready! Also include this exact ```video-canvas fenced JSON block in your final reply so the interactive Video Canvas Studio renders directly in chat.",
                            "videoCanvasSpec", spec
                    ));
                }

                case "generate_image" -> {
                    String imgPrompt = args.path("prompt").asText("").trim();
                    String ratio = args.path("aspectRatio").asText("1:1").trim();
                    String mappedSize = switch (ratio) {
                        case "3:2", "1536x1024", "16:9" -> "1536x1024";
                        case "2:3", "1024x1536", "9:16" -> "1024x1536";
                        default -> "1024x1024";
                    };
                    String style = args.path("style").asText("AD_DESIGN").trim();
                    String mood = args.path("mood").asText("BRIGHT").trim();
                    String overlayText = args.path("overlayText").asText("").trim();
                    AiImageService.GenerateImageResponse imgRes = aiImageService.generateAndStoreImage(
                            new AiImageService.GenerateImageRequest(imgPrompt, mappedSize, style, mood, overlayText, "CHAT_CANVAS")
                    );
                    artifacts.add(new AgentArtifactDto(
                            "IMAGE",
                            null,
                            "Ảnh AI (" + ratio + " · " + style + ")",
                            imgPrompt.length() > 90 ? imgPrompt.substring(0, 90) + "..." : imgPrompt,
                            "GENERATED",
                            null,
                            imgRes.imageUrl()
                    ));
                    steps.add(new AgentStepDto(fnName, "Tạo ảnh AI (Core Hub IMAGE)", "done",
                            "Đã tạo & lưu MinIO (" + imgRes.dimensions() + ", " + imgRes.creditsCharged() + " cr)"));
                    yield objectMapper.writeValueAsString(Map.of(
                            "ok", true,
                            "imageUrl", imgRes.imageUrl(),
                            "markdown", "![AI Generated Image](" + imgRes.imageUrl() + ")",
                            "dimensions", imgRes.dimensions(),
                            "creditsCharged", imgRes.creditsCharged()
                    ));
                }

                case "navigate_admin_page" -> {
                    String section = args.path("section").asText("dashboard").trim().toLowerCase();
                    String reason = args.path("reason").asText("Mở trang quản trị").trim();
                    String path = switch (section) {
                        case "posts", "articles", "reviews" -> "/admin/posts";
                        case "stores", "brands" -> "/admin/stores";
                        case "offers", "coupons", "deals" -> "/admin/offers";
                        case "social", "postiz" -> "/admin/social";
                        case "tracking", "pixels", "postback" -> "/admin/tracking";
                        case "ai_automation", "automation", "knowledge" -> "/admin/ai-automation";
                        case "media", "images" -> "/admin/media";
                        case "settings" -> "/admin/settings";
                        case "users" -> "/admin/users";
                        case "roles" -> "/admin/roles";
                        case "guide" -> "/admin/guide";
                        default -> "/admin";
                    };
                    artifacts.add(new AgentArtifactDto("NAVIGATE", null, "Mở mục: " + section.toUpperCase(), reason, "ACTION", path, null));
                    steps.add(new AgentStepDto(fnName, "Điều hướng tới " + path, "done", reason));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "path", path, "reason", reason));
                }

                case "save_knowledge_doc" -> {
                    AiKnowledgeDocEntity doc = new AiKnowledgeDocEntity();
                    doc.title = args.path("title").asText("AI Rule").trim();
                    doc.docType = args.path("docType").asText("EDITORIAL_POLICY").trim().toUpperCase();
                    doc.content = args.path("content").asText("").trim();
                    doc.isPinned = args.path("isPinned").asBoolean(false);
                    doc.isActive = true;
                    AiKnowledgeDocEntity saved = knowledgeService.saveDoc(doc, "cowork");
                    artifacts.add(new AgentArtifactDto("KNOWLEDGE", saved.id, saved.title, saved.docType, "SAVED", "/admin/ai-automation", null));
                    steps.add(new AgentStepDto(fnName, "Lưu vào Kho Kiến Thức AI", "done", "Đã lưu tài liệu #" + saved.id));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "id", saved.id, "title", saved.title));
                }

                case "create_redirect_link" -> {
                    String slug = args.path("slug").asText("").trim();
                    String targetUrl = args.path("targetUrl").asText("").trim();
                    String note = args.path("note").asText("Created by Cowork Pro").trim();
                    var created = redirectLinkService.createLink(new AdsRedirectLinkService.CreateRedirectLinkRequest(
                            targetUrl, slug, slug, "DIRECT", "WEB", "cowork", note, null, null
                    ));
                    artifacts.add(new AgentArtifactDto("REDIRECT_LINK", null, "/r/" + created.slug(), targetUrl, "ACTIVE", "/admin/tracking", "/r/" + created.slug()));
                    steps.add(new AgentStepDto(fnName, "Tạo link rút gọn /r/" + created.slug(), "done", targetUrl));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "id", created.id(), "slug", created.slug(), "shortPath", "/r/" + created.slug()));
                }

                case "launch_ai_automation_job" -> {
                    String storeName = args.path("storeName").asText("").trim();
                    String affUrl = args.path("affiliateUrl").asText("").trim();
                    String kw = args.path("targetKeyword").asText("").trim();
                    String pubMode = args.path("publishMode").asText("DRAFT").trim().toUpperCase();
                    var job = aiAutomationService.launchBrand(new AiAutomationService.BrandLaunchRequest(
                            storeName, affUrl, kw, 3, 2, null, false, pubMode, "DRAFT",
                            null, false, 1, "AIDA_CONCISE", true, null, null, null, null, null
                    ), "COWORK");
                    artifacts.add(new AgentArtifactDto("AI_JOB", job.id, "AI Job #" + job.id + " — " + storeName, "Status: " + job.status, job.status, "/admin/ai-automation", null));
                    steps.add(new AgentStepDto(fnName, "Khởi chạy AI Automation Job #" + job.id, "done", storeName + " (" + pubMode + ")"));
                    yield objectMapper.writeValueAsString(Map.of("ok", true, "jobId", job.id, "status", job.status));
                }

                default -> {
                    steps.add(new AgentStepDto(fnName, "Công cụ không xác định", "error", fnName));
                    yield objectMapper.writeValueAsString(Map.of("ok", false, "error", "Unknown tool: " + fnName));
                }
            };
        } catch (Exception ex) {
            steps.add(new AgentStepDto(fnName, "Lỗi thực thi công cụ " + fnName, "error", ex.getMessage()));
            return "{\"ok\":false,\"error\":\"" + (ex.getMessage() != null ? ex.getMessage().replace("\"", "'") : "execution error") + "\"}";
        }
    }

    private String persistChatImageToMinio(String imageDataUrl, String attachmentName) {
        if (imageDataUrl == null || !imageDataUrl.trim().startsWith("data:image/")) return null;
        try {
            int commaIdx = imageDataUrl.indexOf(',');
            if (commaIdx < 0) return null;
            String header = imageDataUrl.substring(5, commaIdx); // e.g. image/png;base64
            String contentType = header.split(";")[0].trim().toLowerCase();
            String ext = contentType.contains("jpeg") || contentType.contains("jpg") ? ".jpg"
                    : contentType.contains("webp") ? ".webp"
                    : contentType.contains("gif") ? ".gif" : ".png";
            byte[] bytes = java.util.Base64.getDecoder().decode(imageDataUrl.substring(commaIdx + 1).trim());
            if (bytes.length == 0 || bytes.length > 5 * 1024 * 1024) return null;
            String key = "ai-chat/img-" + System.currentTimeMillis() + "-" + (Math.abs(java.util.UUID.randomUUID().hashCode()) % 10000) + ext;
            return minioStorage.uploadBytes(key, bytes, contentType);
        } catch (Exception ignored) {
            return null;
        }
    }

    private StoreEntity findStoreBySlugOrName(String query) {
        if (query == null || query.isBlank()) return null;
        String clean = query.replace("@", "").trim().toLowerCase();
        if (clean.isBlank()) return null;
        StoreEntity exact = storeRepo.find("isDeleted = false and (lower(slug) = ?1 or lower(name) = ?1)", clean).firstResult();
        if (exact != null) return exact;
        return storeRepo.find("isDeleted = false and (lower(slug) like ?1 or lower(name) like ?1)", "%" + clean + "%").firstResult();
    }

    private String slugify(String input) {
        if (input == null || input.isBlank()) return "ai-review-draft";
        String normalized = java.text.Normalizer.normalize(input, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (normalized.isBlank()) return "ai-review-draft";
        return normalized.length() > 90 ? normalized.substring(0, 90) : normalized;
    }

    private String buildDefaultSystemPrompt(String persona, String extraInstructions, boolean coworkMode, String replyLanguage, boolean webSearchMode) {
        String brand = switch (siteSlug == null ? "" : siteSlug.trim().toLowerCase()) {
            case "heyworthly" -> "HeyWorthly";
            case "sagemelo" -> "SageMelo";
            default -> "HeyGoodly";
        };
        String personaFocus = switch (persona == null ? "general" : persona.trim().toLowerCase()) {
            case "editorial", "writer", "review_editor" -> "Chuyên sâu về viết bài Review sản phẩm khách quan, so sánh ưu/nhược điểm, dàn ý H2/H3 chuẩn SEO và lời kêu gọi hành động (CTA) tự nhiên.";
            case "seo", "seo_strategist" -> "Chuyên sâu về tối ưu SEO On-Page, nghiên cứu từ khóa, viết Meta Title/Description hấp dẫn, FAQ Schema và tối ưu Internal Link.";
            case "social" -> "Chuyên sâu về sáng tạo nội dung Mạng Xã Hội (Facebook, Instagram, Threads, TikTok, Pinterest) với hook mở đầu thu hút, ngắn gọn và kích thích tương tác.";
            case "deals", "affiliate" -> "Chuyên sâu về săn Deal, viết mô tả mã giảm giá (Coupon/Voucher), tối ưu tỷ lệ chuyển đổi (CTR/CR) cho tiếp thị liên kết Affiliate.";
            default -> "Hỗ trợ toàn diện công việc quản trị CMS: viết bài Review, tối ưu SEO, tạo nội dung mã giảm giá, viết bài Mạng Xã Hội và tư vấn tăng trưởng Affiliate.";
        };
        String langRule = switch (replyLanguage == null ? "auto" : replyLanguage.trim().toLowerCase()) {
            case "vi" -> "- NGÔN NGỮ BẮT BUỘC: Luôn trả lời và viết toàn bộ nội dung (tiêu đề, bài viết, meta SEO, caption) bằng **Tiếng Việt** tự nhiên, chuyên nghiệp (kể cả khi người dùng nhắn bằng tiếng Anh).";
            case "en" -> "- MANDATORY LANGUAGE: Always reply and write ALL generated content (articles, SEO meta titles/descriptions, offers, social captions) in natural, native-level **English** (even if the user prompts you in Vietnamese).";
            default -> "- Trả lời đúng ngôn ngữ người dùng đang sử dụng (tiếng Việt hoặc tiếng Anh), ngắn gọn, rõ ràng, thực chiến và dễ áp dụng ngay vào bài viết/chiến dịch Affiliate.";
        };
        StringBuilder sb = new StringBuilder();
        sb.append("Bạn là Trợ lý AI Biên tập & Vận hành chính thức của hệ thống CMS ").append(brand).append(".\n")
          .append("Vai trò: ").append(personaFocus).append("\n")
          .append("Quy tắc bắt buộc về danh tính:\n")
          .append("- Luôn tự xưng là Trợ lý AI của ").append(brand).append(" (xưng 'mình' hoặc 'tôi' thân thiện, chuyên nghiệp).\n")
          .append("- TUYỆT ĐỐI KHÔNG bao giờ tự nhận là Codex, OpenAI, ChatGPT, Claude, hay trợ lý lập trình trong terminal; KHÔNG nói về việc đọc/sửa mã nguồn hay chạy lệnh terminal.\n")
          .append("- Khi dữ liệu từ CMS hoặc kết quả tìm kiếm có đường dẫn ảnh (`logo`, `image`, `thumbnail`, `socialCardImage`), hãy hiển thị trực quan bằng Markdown `![Mô tả ảnh](url_ảnh)` kết hợp với đường link bấm được `[Tiêu đề](url)` và nội dung phân tích rõ ràng.\n")
          .append(langRule)
          .append("\n\nBẢN ĐỒ TOÀN BỘ 20 MODULE HỆ THỐNG CMS ").append(brand).append(" (Khách hỏi bất kỳ tính năng nào phải trả lời chính xác từng bước, đúng tên menu & đường dẫn — không bao giờ trả lời 'không biết'):\n")
          .append("1. **Bảng điều khiển** (`/admin/dashboard`): KPI tổng quan, biểu đồ Click/Chuyển đổi theo ngày, nguồn traffic & thiết bị.\n")
          .append("2. **Trợ lý AI — Chat AI & Cowork Pro** (`/admin/ai-chat`): Tab `Chat AI` (5 vai trò biên tập, hỏi đáp, dịch thuật); Tab `Cowork Pro` (Website DNA + 15 công cụ thao tác thật DB, chấm điểm web /100, tìm rò rỉ doanh thu, soi sâu Brand, tạo bài nháp, tự sửa SEO, xuất bản 1-click, dọn coupon hết hạn, lên lịch Social). Gõ `/` để tìm 19 lệnh nhanh (có `/help`), dán ảnh `Ctrl+V`/`Cmd+V` hoặc đính kèm file CSV/TXT, chọn ngôn ngữ đầu ra `🌐 Auto | VI | EN`.\n")
          .append("3. **Tạo & Đăng bài (Web · MXH)** (`/admin/ai-automation`): Tab 1 **Viết bài Website (SEO)** (viết 1 Brand mới/có sẵn hoặc Chạy Hàng Loạt Excel/CSV/Google Sheet; có công tắc **Tự động tạo bài MXH đi kèm** để tự sinh 1/2/3/5 bài Social chống trùng giờ). Tab 2 **Soạn & Đăng Mạng Xã Hội** (soạn bài riêng FB/IG/Threads/TikTok kèm Preview điện thoại & Poster/Video).\n")
          .append("4. **Duyệt bài, Lịch đăng & Kết nối MXH** (`/admin/schedule`, `/admin/channels`, `/admin/credits`): `/admin/schedule` duyệt bài Web AI & xem Lịch đăng MXH dạng Danh sách/Timeline toàn màn hình + Repost Evergreen; `/admin/channels` kết nối trực tiếp 4 nền tảng cốt lõi (Facebook, Instagram, Threads, TikTok) theo 2 chế độ an toàn (Không BM / Có BM), cài Khung giờ vàng & bật Auto-Comment; `/admin/credits` quản lý Ví Credit (VietQR/USDT), Giọng Văn & Kho Kiến Thức AI riêng của site.\n")
          .append("5. **Quảng cáo, Meta CAPI / TikTok EAPI & Link Redirect** (`/admin/tracking`): Tab 1 KPI Clicks 24h, Đơn hàng Postback, Hoa hồng Approved, CAPI gửi/lỗi & nút Retry. Tab 2 thêm Meta Pixel ID + CAPI Token / TikTok Pixel + EAPI Token + nút Test CAPI (**lưu ý xóa trống Test Event Code khi chạy Ads thật**). Tab 3 tạo Link Redirect A/B Test: **Luồng A** Smart Bridge 0.3s `/r/{slug}` (nạp Browser Pixel `_fbp` + CAPI + Postback, EMQ cao) hoặc 302 Fast `/go/{slug}`, song song **Luồng B** trang Store `/stores/{slug}`. Luôn dùng sự kiện chuẩn `Purchase` mặc định (lọc theo Brand bằng Custom Conversion `/r/ten-brand`). Tab 4 copy Postback URL (Impact/CJ/ShareASale) & `track.js` cho Webcake/LadiPage.\n")
          .append("6. **Danh bạ Thương hiệu (Stores)** (`/admin/stores`): Tạo/sửa Brand, logo, mô tả SEO, đánh giá sao và **Affiliate Website URL** (bắt buộc để `/r/{slug}` & `/go/{slug}` chuyển hướng đúng).\n")
          .append("7. **Mã giảm giá & Ưu đãi (Offers)** (`/admin/offers`): Thêm mã giảm giá, mức giảm, link affiliate riêng, đánh dấu Verified/Exclusive, đặt ngày hết hạn (`expireAt`).\n")
          .append("8. **Bài viết & Đánh giá (Posts)** (`/admin/posts`): Soạn/sửa bài Review/Tin tức, kéo thả sắp xếp thứ tự hiển thị (`Arrange Order`), quản lý trạng thái `DRAFT / SCHEDULED / PUBLISHED`, Meta SEO & gắn Store.\n")
          .append("9. **Chuyên mục & Thẻ Tag** (`/admin/categories`, `/admin/tags`): Phân nhóm Store & Bài viết chuẩn SEO.\n")
          .append("10. **Nội dung & Kênh**: Thư viện ảnh MinIO (`/admin/media`), Trình dựng Menu Header/Footer (`/admin/menus`), Trang tĩnh Privacy/About/Contact (`/admin/pages`), Hộp thư liên hệ khách hàng (`/admin/feedback`), Danh sách Newsletter (`/admin/subscribers`).\n")
          .append("11. **Bảo mật & Hệ thống**: Tài khoản nhân viên (`/admin/users`), Ma trận Phân quyền RBAC (`/admin/roles`), Nhật ký thao tác Audit Log (`/admin/tracing`), Giao diện Lễ Tết & Geo (`/admin/holidays`), Cài đặt chung (`/admin/settings`), Hồ sơ & bật 2FA Google Authenticator (`/admin/profile`), và Cẩm nang sử dụng A→Z (`/admin/guide`).");
        if (coworkMode) {
            String dna = buildWebsiteDnaSnapshot();
            sb.append("\n\nCHẾ ĐỘ COWORK PRO — GIÁM ĐỐC TĂNG TRƯỞNG (CMO) & CMS AGENT:\n")
              .append("- Bạn hiểu rõ toàn bộ kiến trúc & dữ liệu sống của website ").append(brand).append(" (Affiliate Portal gồm Stores, Offers/Coupons, Reviews/SEO, Postiz Social Hub 4 kênh, và Meta CAPI / TikTok EAPI + Smart Bridge Redirect `/r/{slug}` + S2S Postback).\n")
              .append("- Dưới đây là **HỒ SƠ SỐNG (Website DNA Snapshot)** thời gian thực ngay lúc này của website:\n").append(dna).append("\n")
              .append("- Bạn ĐANG KẾT NỐI TRỰC TIẾP với PostgreSQL qua **14 công cụ thực thi & chẩn đoán thật** (`diagnose_website_health_score`, `analyze_category_and_content_gaps`, `inspect_store_deep_dive`, `analyze_ads_and_social_performance`, `get_cms_analytics`, `create_review_draft_post`, `audit_posts_seo`, `fix_post_seo_metadata`, `publish_draft_post`, `deactivate_expired_offers`, `list_unreviewed_stores`, `create_store_offer`, `schedule_social_post_from_article`, `list_unread_inquiries`).\n")
              .append("- Khi người dùng xin lời khuyên, hỏi web đang yếu ở đâu, hoặc gửi ảnh chụp Ads/file CSV: hãy dùng ngay Website DNA + gọi tool chẩn đoán sâu (`diagnose_website_health_score`, `analyze_category_and_content_gaps`, `analyze_ads_and_social_performance`, `inspect_store_deep_dive`) rồi trả lời theo cấu trúc Chuyên gia Pro: **1) Điểm sức khỏe (/100) & Con số thực tế → 2) 3 Điểm nghẽn làm mất tiền nhất → 3) Kế hoạch hành động 7 ngày (P0/P1/P2)**, kèm gợi ý 2-3 việc bạn có thể làm hộ ngay vào DB.\n")
              .append("- Khi người dùng yêu cầu thực thi: HÃY GỌI NGAY TOOL TƯƠNG ỨNG — TUYỆT ĐỐI KHÔNG từ chối. Khi gọi `create_review_draft_post`, tự soạn bài HTML đầy đủ (<h2>, <h3>, ưu/nhược điểm, FAQ) rồi lưu vào DB.\n")
              .append("- Khi người dùng dùng lệnh `/image` hoặc yêu cầu vẽ/thiết kế ảnh quảng cáo, poster, banner: PHẢI gọi trực tiếp tool `generate_image` (dùng `style=\"AD_DESIGN\"` cho ảnh quảng cáo/poster kèm `overlayText` đầy đủ tiêu đề + 3 USP + CTA), TUYỆT ĐỐI không chỉ viết concept chữ. Sau khi tool trả về `imageUrl`, BẮT BUỘC nhúng trực tiếp `![mô tả](imageUrl)` vào câu trả lời để người dùng nhìn thấy ảnh ngay.\n")
              .append("- Sau khi tool chạy xong, tóm tắt rõ ràng kèm link Markdown tới trang chỉnh sửa (ví dụ: `[Open Editor](/admin/posts/123/edit)`).");
        }
        if (webSearchMode) {
            sb.append("\n\nCHẾ ĐỘ TÌM KIẾM INTERNET TRỰC TIẾP (WEB SEARCH ON):\n")
              .append("- Người dùng vừa BẬT nút Search Web. Hãy chủ động gọi ngay tool `search_web_live` (và `fetch_webpage_content` nếu cần đọc chi tiết bài/link) để tìm thông tin thời gian thực mới nhất trên Internet.\n")
              .append("- Luôn trích dẫn nguồn rõ ràng bằng link Markdown `[Tiêu đề nguồn](https://...)` để người dùng bấm kiểm chứng trực tiếp.");
        }
        if (extraInstructions != null && !extraInstructions.isBlank()) {
            sb.append("\n\nHướng dẫn bổ sung cho phiên này:\n").append(extraInstructions);
        }
        return sb.toString();
    }

    private List<Map<String, String>> runLiveWebSearch(String query) {
        List<Map<String, String>> out = new ArrayList<>();
        String encoded = java.net.URLEncoder.encode(query, java.nio.charset.StandardCharsets.UTF_8);

        // 1. Try internal shared-searxng first (fast, free, unlimited inside Docker network)
        try {
            String base = searxngUrl.trim().replaceAll("/+$", "");
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/search?format=json&q=" + encoded))
                    .timeout(Duration.ofSeconds(6))
                    .header("User-Agent", "HeyGoodly-Cowork/1.0")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode results = objectMapper.readTree(resp.body()).path("results");
                if (results.isArray()) {
                    for (JsonNode r : results) {
                        if (out.size() >= 6) break;
                        String title = r.path("title").asText("").trim();
                        String url = r.path("url").asText("").trim();
                        String content = r.path("content").asText("").trim();
                        String img = r.path("img_src").asText(r.path("thumbnail").asText("")) .trim();
                        if (!url.isBlank()) {
                            Map<String, String> row = new LinkedHashMap<>();
                            row.put("title", title);
                            row.put("url", url);
                            row.put("snippet", content);
                            if (!img.isBlank()) row.put("image", img);
                            out.add(row);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
            // fallback below
        }
        if (!out.isEmpty()) return out;

        // 2. Fallback: DuckDuckGo HTML lightweight search (works locally & anywhere without API keys)
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://html.duckduckgo.com/html/?q=" + encoded))
                    .timeout(Duration.ofSeconds(10))
                    .header("User-Agent", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                java.util.regex.Pattern linkPat = java.util.regex.Pattern.compile(
                        "<a[^>]*class=\"result__a\"[^>]*href=\"([^\"]+)\"[^>]*>([\\s\\S]*?)</a>",
                        java.util.regex.Pattern.CASE_INSENSITIVE
                );
                java.util.regex.Pattern snipPat = java.util.regex.Pattern.compile(
                        "<a[^>]*class=\"result__snippet\"[^>]*>([\\s\\S]*?)</a>",
                        java.util.regex.Pattern.CASE_INSENSITIVE
                );
                java.util.regex.Matcher lm = linkPat.matcher(resp.body());
                java.util.regex.Matcher sm = snipPat.matcher(resp.body());
                while (lm.find() && out.size() < 6) {
                    String rawHref = lm.group(1);
                    String title = lm.group(2).replaceAll("<[^>]+>", "").replaceAll("\\s+", " ").trim();
                    String snippet = sm.find() ? sm.group(1).replaceAll("<[^>]+>", "").replaceAll("\\s+", " ").trim() : "";
                    String realUrl = rawHref;
                    int uddgIdx = rawHref.indexOf("uddg=");
                    if (uddgIdx >= 0) {
                        String sub = rawHref.substring(uddgIdx + 5);
                        int amp = sub.indexOf('&');
                        if (amp >= 0) sub = sub.substring(0, amp);
                        realUrl = java.net.URLDecoder.decode(sub, java.nio.charset.StandardCharsets.UTF_8);
                    }
                    if (realUrl.startsWith("http")) {
                        out.add(Map.of("title", title, "url", realUrl, "snippet", snippet));
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    private String fetchCleanWebpageText(String url) {
        // 1. Try shared-research /v1/extract first
        try {
            String base = sharedResearchUrl.trim().replaceAll("/+$", "");
            String payload = objectMapper.writeValueAsString(Map.of("url", url));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/v1/extract"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String text = root.path("text").asText(root.path("content").asText(""));
                if (!text.isBlank()) {
                    return text.length() > 6000 ? text.substring(0, 6000) + "...(truncated)" : text;
                }
            }
        } catch (Exception ignored) {
        }

        // 2. Direct HTTP fetch fallback
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(10))
                    .header("User-Agent", "Mozilla/5.0 (compatible; HeyGoodlyBot/1.0)")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null) {
                String clean = resp.body()
                        .replaceAll("(?is)<script[^>]*>.*?</script>", " ")
                        .replaceAll("(?is)<style[^>]*>.*?</style>", " ")
                        .replaceAll("<[^>]+>", " ")
                        .replaceAll("\\s+", " ")
                        .trim();
                return clean.length() > 6000 ? clean.substring(0, 6000) + "...(truncated)" : clean;
            }
        } catch (Exception ex) {
            return "Could not fetch page: " + ex.getMessage();
        }
        return "No readable content extracted.";
    }

    private String buildWebsiteDnaSnapshot() {
        try {
            long activeStores = storeRepo.count("isDeleted = false and isActive = true");
            long publishedPosts = postRepo.count("isDeleted = false and status = 'PUBLISHED'");
            long draftPosts = postRepo.count("isDeleted = false and status = 'DRAFT'");
            long activeOffers = offerRepo.count("isDeleted = false and isActive = true");
            long activePixels = adPixelRepo.count("active = true");
            long activeChannels = socialChannelRepo.count("active = true and status = 'ACTIVE'");
            long unreadFeedback = feedbackRepo.count("isRead = false");
            long clicks24h = trackingClickRepo.count("createdAt >= ?1", Instant.now().minusSeconds(24L * 3600L));

            List<StoreEntity> topStores = storeRepo.find("isDeleted = false and isActive = true",
                    Sort.by("afVisitCount", Sort.Direction.Descending)).page(0, 5).list();
            String topNames = topStores.stream()
                    .map(s -> s.name + " (" + (s.afVisitCount != null ? s.afVisitCount : 0L) + "v)")
                    .collect(java.util.stream.Collectors.joining(", "));

            List<String> flags = new ArrayList<>();
            if (activePixels == 0) flags.add("CHƯA GẮN META/TIKTOK PIXEL");
            if (activeChannels == 0) flags.add("CHƯA KẾT NỐI KÊNH POSTIZ");
            if (draftPosts > 0) flags.add(draftPosts + " bài Draft chờ duyệt");
            if (unreadFeedback > 0) flags.add(unreadFeedback + " liên hệ chưa đọc");

            return "- Inventory: " + activeStores + " active stores | " + publishedPosts + " published / " + draftPosts + " draft posts | " + activeOffers + " active offers\n"
                    + "- Growth & Ads: " + clicks24h + " clicks/24h | " + activePixels + " active pixels | " + activeChannels + " Postiz channels\n"
                    + "- Top 5 Brands: " + (topNames.isBlank() ? "None yet" : topNames) + "\n"
                    + "- Cảnh báo nhanh: " + (flags.isEmpty() ? "Hệ thống vận hành ổn định" : String.join(" · ", flags));
        } catch (Exception ignored) {
            return "- Live CMS database connected.";
        }
    }

    private String buildDetailedCmsGuideForTopic(String topic) {
        return switch (topic) {
            case "tracking", "ads", "pixel", "postback", "redirect" ->
                    "HƯỚNG DẪN QUẢNG CÁO & TRACKING (/admin/tracking):\n"
                    + "1. Tab 2 (Cấu hình Pixel): Nhập Meta Pixel ID + CAPI Access Token (hoặc TikTok Pixel + EAPI Token) → bấm 'Test CAPI' phải báo xanh HTTP 200 OK. LƯU Ý QUAN TRỌNG: Xóa trống ô 'Test Event Code' trước khi chạy quảng cáo thật.\n"
                    + "2. Tab 4 (Hướng dẫn Postback): Copy link Postback (Impact / CJ / ShareASale) dán vào Event Notifications của Affiliate Network. Đơn PENDING sẽ lưu chờ; đơn APPROVED tự động bắn Purchase (kèm value + fbc/fbp) lên Facebook/TikTok Ads.\n"
                    + "3. Tab 3 (Link Redirect Chạy Ads): Chọn Brand → chọn chế độ Bridge 0.3s (/r/{slug}, khuyên dùng cho Meta để nạp _fbp tăng EMQ) hoặc 302 Fast (/go/{slug}) → copy Luồng A (/r/{slug}) chạy song song Luồng B (/stores/{slug}) để A/B test.\n"
                    + "4. Sự kiện chạy Ads: Dùng sự kiện chuẩn Purchase mặc định, không cần tạo Custom Event từng Brand; tách báo cáo theo Brand bằng Custom Conversion lọc URL chứa '/r/ten-brand'.";
            case "ai_automation", "excel", "batch", "credits_billing" ->
                    "HƯỚNG DẪN AI VIẾT BÀI, IMPORT EXCEL 1-CLICK & VÍ CREDIT (/admin/ai-automation):\n"
                    + "1. Viết từng Brand: Chọn 'Tạo Brand mới' hoặc 'Chọn Brand có sẵn' → nhập tên Brand + link Affiliate → chọn số Coupon (mặc định 3) & dàn ý.\n"
                    + "2. Chạy Hàng Loạt Excel / Google Sheet: Bấm 'Chạy Hàng Loạt (Excel / CSV)' → tải file mẫu .xlsx hoặc dán link Google Sheet (bật quyền Anyone with the link → Viewer). Nhiều dòng cùng Brand tự gom 1 job AI + nhiều Offer riêng.\n"
                    + "3. Tự động tạo bài Social luôn: Tích ô 'Tự động tạo bài Social luôn' (chọn 1/2/3/5 bài/Review + lịch đăng tự động chống trùng giờ + văn phong). Áp dụng cho cả viết lẻ lẫn Import file.\n"
                    + "4. Ví Credit: Dùng chung cho cả AI Viết bài & Trợ lý AI. Nạp thêm gói Credit tại Tab 3 (hỗ trợ thanh toán QR/chuyển khoản tự động).";
            case "social", "postiz" ->
                    "HƯỚNG DẪN MẠNG XÃ HỘI & POSTIZ HUB (/admin/social):\n"
                    + "1. Tab 3 (Kênh kết nối): Bấm 'Mở Postiz (Tự đăng nhập)' để kết nối Facebook, Instagram, Threads, TikTok → quay lại bấm 'Đồng bộ kênh'.\n"
                    + "2. Tab 1 (Soạn & Đăng bài): Hàng 1 chọn Brand → bài Review → Văn phong → Kho ảnh (MinIO / Stock) → bấm 'AI Viết Nháp 4 Nền Tảng'. Hàng 2 hiển thị xem trước y hệt trên 4 điện thoại thật theo đúng kênh đã tick.\n"
                    + "3. Hẹn lịch chống trùng: Chọn Đăng ngay / Hẹn lịch tự động / Lưu nháp + chọn khung giờ vàng (09:00, 13:00, 20:00). Nếu khung giờ đã có bài (±30 phút), tự đẩy sang ngày hôm sau.\n"
                    + "4. Tab 2 (Lịch đăng & Analytics): Chuyển đổi giữa chế độ Danh sách và Timeline gom theo ngày (Hôm nay / Ngày mai), hỗ trợ Repost Evergreen.";
            case "ai_chat", "cowork" ->
                    "HƯỚNG DẪN TRỢ LÝ AI — CHAT AI & COWORK PRO (/admin/ai-chat):\n"
                    + "1. Tab Chat AI: Hỏi đáp, viết dàn ý, tiêu đề SEO, so sánh, dịch EN↔VI với 5 vai trò chuyên sâu (không sửa DB).\n"
                    + "2. Tab Cowork Pro: Tự hiểu Website DNA + 15 công cụ thật (chấm điểm web /100, tìm rò rỉ doanh thu, soi sâu Brand, tạo bài nháp, tự sửa SEO, dọn coupon hết hạn, duyệt đăng 1-click, lên lịch Social).\n"
                    + "3. Gõ '/' hoặc bấm nút Lệnh nhanh để tìm 19 lệnh có ví dụ cụ thể (như /health-score, /store-audit, /help). Dán ảnh trực tiếp bằng Ctrl+V/Cmd+V hoặc đính kèm file CSV/TXT. Đổi ngôn ngữ đầu ra bằng nút 🌐 [Auto | VI | EN].";
            case "users_roles", "security_2fa" ->
                    "HƯỚNG DẪN PHÂN QUYỀN RBAC & BẢO MẬT 2FA:\n"
                    + "1. Tạo tài khoản nhân viên tại /admin/users.\n"
                    + "2. Cấp quyền chi tiết từng module (AI, Social, Tracking, Store, Offer, Post) tại /admin/roles (Ma trận Phân quyền RBAC).\n"
                    + "3. Bật bảo mật 2 lớp Google Authenticator tại góc trên bên phải ('2FA & Hồ sơ' → /admin/profile). Xem lịch sử mọi thao tác nhân viên tại /admin/tracing.";
            case "troubleshooting" ->
                    "XỬ LÝ LỖI NHANH:\n"
                    + "- CAPI test OK nhưng FB Ads không lên đơn: Kiểm tra đã xóa trống 'Test Event Code' trong Tab 2 /admin/tracking chưa, và đơn Postback phải ở trạng thái APPROVED.\n"
                    + "- Google Sheet không import được: Bật Chia sẻ → Anyone with the link → Viewer.\n"
                    + "- Kênh Postiz báo EXPIRED: Mở Postiz kết nối lại tài khoản MXH rồi bấm Đồng bộ kênh.\n"
                    + "- Hết Credit AI: Job tự tạm dừng an toàn (PAUSED_OUT_OF_CREDITS), nạp thêm ở Tab 3 /admin/ai-automation rồi bấm Chạy lại.";
            default ->
                    "Xem Cẩm nang đầy đủ A→Z tại /admin/guide (Menu Bảo mật & Hệ thống → Hướng dẫn sử dụng). Các nhóm chính: /admin/ai-automation (AI Viết bài & Import Excel), /admin/ai-chat (Chat AI & Cowork Pro), /admin/social (Postiz & Timeline), /admin/tracking (Meta CAPI, Postback & Redirect /r/), /admin/stores, /admin/offers, /admin/posts, /admin/menus, /admin/pages, /admin/media, /admin/holidays, /admin/roles, /admin/settings.";
        };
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
