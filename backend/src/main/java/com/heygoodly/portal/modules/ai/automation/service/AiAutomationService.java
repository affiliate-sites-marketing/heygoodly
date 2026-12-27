package com.heygoodly.portal.modules.ai.automation.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.config.ExternalApiProperties;
import com.heygoodly.portal.common.constants.AiPipelineConstants;
import com.heygoodly.portal.common.constants.AiPrompts;
import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.automation.entity.AiAutomationJobEntity;
import com.heygoodly.portal.modules.ai.automation.entity.AiNewsSourceEntity;
import com.heygoodly.portal.modules.ai.automation.entity.AiPromptSettingsEntity;
import com.heygoodly.portal.modules.ai.automation.entity.AiWritingRuleEntity;
import com.heygoodly.portal.modules.ai.automation.enums.AiJobStatus;
import com.heygoodly.portal.modules.ai.automation.repository.AiAutomationJobRepository;
import com.heygoodly.portal.modules.ai.automation.repository.AiNewsSourceRepository;
import com.heygoodly.portal.modules.ai.automation.repository.AiPromptSettingsRepository;
import com.heygoodly.portal.modules.ai.automation.repository.AiWritingRuleRepository;
import com.heygoodly.portal.modules.ai.knowledge.service.AiKnowledgeService;
import com.heygoodly.portal.modules.ai.knowledge.service.AiQualityGateService;
import com.heygoodly.portal.modules.ai.service.AiImageService;
import com.heygoodly.portal.modules.category.entity.CategoryEntity;
import com.heygoodly.portal.modules.category.repository.CategoryRepository;
import com.heygoodly.portal.modules.media.entity.MediaItemEntity;
import com.heygoodly.portal.modules.media.repository.MediaItemRepository;
import com.heygoodly.portal.modules.offer.entity.OfferEntity;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.post.entity.PostEntity;
import com.heygoodly.portal.modules.post.enums.PostStatus;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.media.service.MinioStorageService;
import com.heygoodly.portal.modules.setting.service.TelegramNotificationService;
import com.heygoodly.portal.modules.social.enums.SocialChannelStatus;
import com.heygoodly.portal.modules.social.enums.SocialDefaults;
import com.heygoodly.portal.modules.social.enums.SocialPublishMode;
import com.heygoodly.portal.modules.social.service.SocialService;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@ApplicationScoped
public class AiAutomationService {

    private static final Logger LOG = Logger.getLogger(AiAutomationService.class);

    public record ManualOfferInput(
            String name,
            String discountValue,
            String code,
            String urlRef,
            String description,
            String expireAt
    ) {}

    public record BrandLaunchRequest(
            String storeName,
            String affiliateUrl,
            String targetKeyword,
            int couponCount,
            int reviewCount,
            Long writingRuleId,
            boolean storeExists,
            String publishMode,       // DRAFT | AUTO_PUBLISH | AUTO_PUBLISH_AND_SOCIAL (null = use site default)
            String socialPublishMode, // QUEUE | NOW | DRAFT (null = use site default)
            List<ManualOfferInput> manualOffers,
            Boolean autoCreateSocial,
            Integer socialPostCount,
            String socialTonePreset,
            Boolean linkInlineImages,
            String secondaryKeywords,
            String searchIntent,
            String categoryName,
            String commission,
            List<Long> socialChannelIds,
            String brandWebsiteUrl
    ) {
        public BrandLaunchRequest(
                String storeName, String affiliateUrl, String targetKeyword,
                int couponCount, int reviewCount, Long writingRuleId, boolean storeExists,
                String publishMode, String socialPublishMode, List<ManualOfferInput> manualOffers,
                Boolean autoCreateSocial, Integer socialPostCount, String socialTonePreset,
                Boolean linkInlineImages, String secondaryKeywords, String searchIntent,
                String categoryName, String commission, List<Long> socialChannelIds
        ) {
            this(storeName, affiliateUrl, targetKeyword, couponCount, reviewCount, writingRuleId, storeExists,
                    publishMode, socialPublishMode, manualOffers, autoCreateSocial, socialPostCount, socialTonePreset,
                    linkInlineImages, secondaryKeywords, searchIntent, categoryName, commission, socialChannelIds, null);
        }
    }

    public record SuggestKeywordsRequest(
            String storeName,
            String affiliateUrl,
            String searchIntent
    ) {}

    public record BatchCheckRowResult(
            String storeName,
            String storeSlug,
            boolean storeExists,
            Long existingStoreId,
            boolean hasExistingReview,
            List<String> duplicateOfferCodes,
            int newOfferCount,
            int estimatedCredits
    ) {}

    public record BatchCheckSummary(
            List<BatchCheckRowResult> items,
            int totalBrands,
            int existingStoresCount,
            int existingReviewsCount,
            int duplicateOffersCount,
            int estimatedTotalCredits
    ) {}

    private final AiPromptSettingsRepository settingsRepo;
    private final AiWritingRuleRepository ruleRepo;
    private final AiAutomationJobRepository jobRepo;
    private final AiNewsSourceRepository newsSourceRepo;
    private final CategoryRepository categoryRepo;
    private final StoreRepository storeRepo;
    private final OfferRepository offerRepo;
    private final PostRepository postRepo;
    private final SocialService socialService;
    private final TelegramNotificationService telegramService;
    private final MinioStorageService minioStorage;
    private final AiKnowledgeService knowledgeService;
    private final AiQualityGateService qualityGateService;
    private final AiImageService aiImageService;
    private final MediaItemRepository mediaItemRepo;
    private final ExternalApiProperties externalApiProps;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String siteSlug;
    private final String siteUrl;
    private final String coreHubBaseUrl;
    private final String siteApiKey;
    private final String researchBaseUrl;
    private final String callbackSecret;

    @Inject
    public AiAutomationService(
            AiPromptSettingsRepository settingsRepo,
            AiWritingRuleRepository ruleRepo,
            AiAutomationJobRepository jobRepo,
            AiNewsSourceRepository newsSourceRepo,
            CategoryRepository categoryRepo,
            StoreRepository storeRepo,
            OfferRepository offerRepo,
            PostRepository postRepo,
            SocialService socialService,
            TelegramNotificationService telegramService,
            MinioStorageService minioStorage,
            AiKnowledgeService knowledgeService,
            AiQualityGateService qualityGateService,
            AiImageService aiImageService,
            MediaItemRepository mediaItemRepo,
            ExternalApiProperties externalApiProps,
            ObjectMapper objectMapper,
            @ConfigProperty(name = "app.site.slug") String siteSlug,
            @ConfigProperty(name = "app.site.url") String siteUrl,
            @ConfigProperty(name = "app.corehub.base-url") java.util.Optional<String> coreHubBaseUrl,
            @ConfigProperty(name = "app.corehub.site-api-key") java.util.Optional<String> siteApiKey,
            @ConfigProperty(name = "app.research.base-url") String researchBaseUrl,
            @ConfigProperty(name = "app.research.callback-secret") String callbackSecret
    ) {
        this.settingsRepo = settingsRepo;
        this.ruleRepo = ruleRepo;
        this.jobRepo = jobRepo;
        this.newsSourceRepo = newsSourceRepo;
        this.categoryRepo = categoryRepo;
        this.storeRepo = storeRepo;
        this.offerRepo = offerRepo;
        this.postRepo = postRepo;
        this.socialService = socialService;
        this.telegramService = telegramService;
        this.minioStorage = minioStorage;
        this.knowledgeService = knowledgeService;
        this.qualityGateService = qualityGateService;
        this.aiImageService = aiImageService;
        this.mediaItemRepo = mediaItemRepo;
        this.externalApiProps = externalApiProps;
        this.objectMapper = objectMapper;
        this.siteSlug = siteSlug;
        this.siteUrl = siteUrl.replaceAll("/+$", "");
        this.coreHubBaseUrl = coreHubBaseUrl.map(s -> s.trim().replaceAll("/+$", "")).orElse("");
        this.siteApiKey = siteApiKey.orElse("");
        this.researchBaseUrl = researchBaseUrl.replaceAll("/+$", "");
        this.callbackSecret = callbackSecret;
        this.httpClient = SharedHttpClient.redirectClient();
    }

    private static final Pattern GSHEET_PUB_PATTERN = Pattern.compile("docs\\.google\\.com/spreadsheets/d/e/([a-zA-Z0-9_-]+)");
    private static final Pattern GSHEET_ID_PATTERN = Pattern.compile("docs\\.google\\.com/spreadsheets/d/([a-zA-Z0-9_-]+)");
    private static final Pattern GSHEET_GID_PATTERN = Pattern.compile("[?&#]gid=(\\d+)");

    public String fetchGoogleSheetCsv(String sheetUrl) {
        if (sheetUrl == null || sheetUrl.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_SHEET_URL", "Please paste a Google Sheets URL.");
        }
        String trimmed = sheetUrl.trim();
        Matcher gidMatcher = GSHEET_GID_PATTERN.matcher(trimmed);
        String gid = gidMatcher.find() ? gidMatcher.group(1) : null;

        List<String> candidateUrls = new ArrayList<>();
        String sheetsBase = externalApiProps.clean(externalApiProps.googleSheetsBase());
        Matcher pubMatcher = GSHEET_PUB_PATTERN.matcher(trimmed);
        if (pubMatcher.find()) {
            String pubId = pubMatcher.group(1);
            String base = sheetsBase + "/d/e/" + pubId + "/pub?output=csv";
            candidateUrls.add(gid != null ? base + "&single=true&gid=" + gid : base);
        } else {
            Matcher idMatcher = GSHEET_ID_PATTERN.matcher(trimmed);
            if (!idMatcher.find()) {
                throw new AppException(Response.Status.BAD_REQUEST, "INVALID_SHEET_URL", "Invalid Google Sheets link. Expected docs.google.com/spreadsheets/d/...");
            }
            String sheetId = idMatcher.group(1);
            if (gid != null) {
                candidateUrls.add(sheetsBase + "/d/" + sheetId + "/export?format=csv&gid=" + gid);
                candidateUrls.add(sheetsBase + "/d/" + sheetId + "/gviz/tq?tqx=out:csv&gid=" + gid);
            }
            candidateUrls.add(sheetsBase + "/d/" + sheetId + "/export?format=csv");
            candidateUrls.add(sheetsBase + "/d/" + sheetId + "/gviz/tq?tqx=out:csv");
        }

        int lastStatus = 0;
        for (String exportUrl : candidateUrls) {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(exportUrl))
                        .timeout(Duration.ofSeconds(12))
                        .header("User-Agent", "Mozilla/5.0 (compatible; Portal-SheetImporter/1.0)")
                        .GET()
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
                lastStatus = resp.statusCode();
                if (lastStatus >= 200 && lastStatus < 300 && resp.body() != null && !resp.body().isBlank()) {
                    String body = resp.body();
                    if (body.trim().startsWith("<!DOCTYPE html") || body.contains("accounts.google.com")) {
                        throw new AppException(Response.Status.BAD_REQUEST, "SHEET_PRIVATE",
                                "This Google Sheet is private. Please set Share -> Anyone with the link (Viewer) and try again.");
                    }
                    return body;
                }
            } catch (AppException e) {
                throw e;
            } catch (Exception ignored) {
                // Try next export fallback URL
            }
        }
        if (lastStatus == 400) {
            throw new AppException(Response.Status.BAD_REQUEST, "SHEET_XLSX_NOT_CONVERTED",
                    "Google returned HTTP 400 — if this is an uploaded .xlsx file on Google Drive, click File -> Save as Google Sheets and paste the new link, or upload the .xlsx file directly below.");
        }
        throw new AppException(Response.Status.BAD_REQUEST, "SHEET_ACCESS_DENIED",
                "Cannot read Google Sheet (HTTP " + lastStatus + "). Make sure sharing is set to 'Anyone with the link (Viewer)'.");
    }

    private String normalizeUrl(String raw) {
        if (raw == null) return "";
        String cleaned = raw.trim();
        if (cleaned.isEmpty()) return "";
        if (!cleaned.matches("(?i)^https?://.*")) {
            return "https://" + cleaned;
        }
        return cleaned;
    }

    private void assertHasCreditsForLaunch() {
        if (coreHubBaseUrl.isBlank() || siteApiKey.isBlank()) return;
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubBaseUrl + "/quota"))
                    .timeout(Duration.ofSeconds(3))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200) {
                JsonNode data = objectMapper.readTree(resp.body()).path("data");
                String status = data.path("status").asText("ACTIVE");
                int remaining = data.path("totalRemainingCredits").asInt(1);
                if ("SUSPENDED".equalsIgnoreCase(status)) {
                    throw new AppException(Response.Status.PAYMENT_REQUIRED, "TENANT_SUSPENDED",
                            "Tài khoản AI của website đang bị tạm khóa — vui lòng liên hệ quản trị viên.");
                }
                if ("OUT_OF_CREDITS".equalsIgnoreCase(status) || remaining <= 0) {
                    throw new AppException(Response.Status.PAYMENT_REQUIRED, "OUT_OF_CREDITS",
                            "Hết Credit AI (0 cr) — vui lòng nạp thêm tại tab 3. Ví Credit & Gia Hạn trước khi chạy!");
                }
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception ignored) {
            // Fail-open if Core Hub is temporarily unreachable so we don't block local testing
        }
    }

    @Transactional
    public AiAutomationJobEntity launchBrand(BrandLaunchRequest req, String triggerMode) {
        return launchBrandInternal(req, triggerMode, true);
    }

    private AiAutomationJobEntity launchBrandInternal(BrandLaunchRequest req, String triggerMode, boolean checkCredits) {
        if (req == null || req.storeName() == null || req.storeName().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "STORE_NAME_REQUIRED", "Vui lòng nhập Tên Brand / Sản phẩm.");
        }
        if (checkCredits) {
            assertHasCreditsForLaunch();
        }
        String normalizedAffiliateUrl = normalizeUrl(req.affiliateUrl());
        String normalizedBrandUrl = normalizeUrl(req.brandWebsiteUrl());
        String effectiveAffiliateUrl = !normalizedAffiliateUrl.isBlank() ? normalizedAffiliateUrl : normalizedBrandUrl;
        AiAutomationJobEntity job = new AiAutomationJobEntity();
        job.jobType = "BRAND_LAUNCH";
        job.triggerMode = triggerMode;
        job.writingRuleId = req.writingRuleId();
        job.storeName = req.storeName().trim();
        job.sourceUrl = effectiveAffiliateUrl;
        job.status = AiJobStatus.PENDING.name();
        Map<String, Object> input = new LinkedHashMap<>();
        input.put("storeName", job.storeName);
        input.put("affiliateUrl", effectiveAffiliateUrl);
        if (!normalizedBrandUrl.isBlank()) {
            input.put("brandWebsiteUrl", normalizedBrandUrl);
        }
        input.put("targetKeyword", req.targetKeyword() != null ? req.targetKeyword().trim() : "");
        input.put("couponCount", Math.max(0, req.couponCount()));
        input.put("reviewCount", Math.max(1, req.reviewCount()));
        input.put("storeExists", req.storeExists());
        if (req.publishMode() != null && !req.publishMode().isBlank()) input.put("publishMode", req.publishMode().toUpperCase());
        if (req.socialPublishMode() != null && !req.socialPublishMode().isBlank()) input.put("socialPublishMode", req.socialPublishMode().toUpperCase());
        if (req.autoCreateSocial() != null) input.put("autoCreateSocial", req.autoCreateSocial());
        if (req.socialPostCount() != null && req.socialPostCount() > 0) input.put("socialPostCount", Math.min(5, req.socialPostCount()));
        if (req.socialTonePreset() != null && !req.socialTonePreset().isBlank()) input.put("socialTonePreset", req.socialTonePreset().trim().toUpperCase());
        if (req.linkInlineImages() != null) input.put("linkInlineImages", req.linkInlineImages());
        if (req.secondaryKeywords() != null && !req.secondaryKeywords().isBlank()) input.put("secondaryKeywords", req.secondaryKeywords().trim());
        if (req.searchIntent() != null && !req.searchIntent().isBlank()) input.put("searchIntent", req.searchIntent().trim().toUpperCase());
        if (req.categoryName() != null && !req.categoryName().isBlank()) input.put("categoryName", req.categoryName().trim());
        if (req.commission() != null && !req.commission().isBlank()) input.put("commission", req.commission().trim());
        if (req.socialChannelIds() != null && !req.socialChannelIds().isEmpty()) {
            input.put("socialChannelIds", req.socialChannelIds().stream().filter(java.util.Objects::nonNull).distinct().toList());
        }
        if (req.manualOffers() != null && !req.manualOffers().isEmpty()) {
            List<Map<String, String>> moList = new ArrayList<>();
            for (ManualOfferInput mo : req.manualOffers()) {
                if (mo == null) continue;
                Map<String, String> m = new LinkedHashMap<>();
                m.put("name", mo.name() != null ? mo.name().trim() : "");
                m.put("discountValue", mo.discountValue() != null ? mo.discountValue().trim() : "DEAL");
                m.put("code", mo.code() != null ? mo.code().trim() : "");
                m.put("urlRef", normalizeUrl(mo.urlRef()));
                m.put("description", mo.description() != null ? mo.description().trim() : "");
                if (mo.expireAt() != null && !mo.expireAt().isBlank()) {
                    m.put("expireAt", mo.expireAt().trim());
                }
                moList.add(m);
            }
            if (!moList.isEmpty()) input.put("manualOffers", moList);
        }
        job.inputPayload = input;
        jobRepo.persist(job);

        dispatchToSharedResearch(job, "BRAND_LAUNCH", "MANUAL".equals(triggerMode) ? 1 : 5, "post_writer");
        return job;
    }

    @Transactional
    public List<AiAutomationJobEntity> launchBrandBatch(List<BrandLaunchRequest> rows) {
        if (rows == null || rows.isEmpty()) {
            throw new AppException(Response.Status.BAD_REQUEST, "EMPTY_BATCH", "Danh sách chạy hàng loạt đang trống.");
        }
        assertHasCreditsForLaunch();
        List<AiAutomationJobEntity> created = new ArrayList<>();
        for (BrandLaunchRequest r : rows) {
            if (r == null || r.storeName() == null || r.storeName().isBlank()) continue;
            created.add(launchBrandInternal(r, "BATCH", false));
        }
        return created;
    }

    @Transactional
    public AiAutomationJobEntity retryJob(Long id) {
        AiAutomationJobEntity job = jobRepo.findById(id);
        if (job == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Job not found");
        if (AiJobStatus.COMPLETED.matches(job.status)) {
            throw new AppException(Response.Status.BAD_REQUEST, "JOB_ALREADY_COMPLETED",
                    "Job #" + id + " đã hoàn tất và tạo bài viết rồi — không cần chạy lại.");
        }
        assertHasCreditsForLaunch();
        job.status = AiJobStatus.PENDING.name();
        job.errorCode = null;
        job.errorMessage = null;
        dispatchToSharedResearch(job, job.jobType, 1, "NEWS_REWRITE".equals(job.jobType) ? "news_rewrite" : "post_writer");
        return job;
    }

    @Transactional
    public void deleteJob(Long id) {
        AiAutomationJobEntity job = jobRepo.findById(id);
        if (job == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Job not found");
        jobRepo.delete(job);
    }

    @Transactional
    public void handleResearchCallback(String signatureHeader, String rawBody) {
        if (callbackSecret != null && !callbackSecret.isBlank()) {
            String expected = hmacSha256Hex(callbackSecret, rawBody);
            if (signatureHeader == null || !MessageDigest.isEqual(
                    expected.getBytes(StandardCharsets.UTF_8),
                    signatureHeader.trim().toLowerCase().getBytes(StandardCharsets.UTF_8))) {
                throw new AppException(Response.Status.UNAUTHORIZED, "INVALID_SIGNATURE", "Invalid research callback HMAC");
            }
        }
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            Long localJobId = Long.parseLong(root.path("external_job_id").asText("0"));
            AiAutomationJobEntity job = jobRepo.findById(localJobId);
            if (job == null) return;

            // Idempotency guard: ignore duplicate COMPLETED callbacks so we never create duplicate posts or double-post to social
            if (AiJobStatus.COMPLETED.matches(job.status)
                    && job.resultSummary != null
                    && job.resultSummary.get("postId") != null) {
                return;
            }

            String status = root.path("status").asText(AiJobStatus.COMPLETED.name());
            job.status = status;
            job.creditsUsed = root.path("credits_charged").asInt(job.creditsUsed);
            if (!root.path("error_message").isMissingNode() && !root.path("error_message").isNull()) {
                job.errorMessage = root.path("error_message").asText();
            }

            JsonNode result = root.path("result");
            if (result.isObject()) {
                @SuppressWarnings("unchecked")
                Map<String, Object> summary = new LinkedHashMap<>(objectMapper.convertValue(result, Map.class));
                JsonNode usage = result.path("usage");
                job.tokensUsed = usage.path("prompt_tokens").asInt(0) + usage.path("completion_tokens").asInt(0);
                if (result.has("researched_urls") && result.get("researched_urls").isArray()) {
                    List<String> urls = new ArrayList<>();
                    result.get("researched_urls").forEach(n -> urls.add(n.asText()));
                    job.researchedUrls = urls;
                }

                if (AiJobStatus.COMPLETED.matches(status)) {
                    persistGeneratedEntities(job, result, summary);
                }
                job.resultSummary = summary;
                Integer seoScoreVal = summary.get("seoScore") instanceof Number n ? n.intValue() : null;
                int offerCnt = summary.get("createdOfferIds") instanceof List<?> l ? l.size() : 0;
                int socialCnt = summary.get("socialPostsCreated") instanceof Number n ? n.intValue() : 0;
                telegramService.notifyAiJobResult(job.id, job.storeName, job.status, seoScoreVal, offerCnt, socialCnt, job.errorMessage);
            } else if (!AiJobStatus.COMPLETED.matches(status)) {
                telegramService.notifyAiJobResult(job.id, job.storeName, job.status, null, 0, 0, job.errorMessage);
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "CALLBACK_PARSE_ERROR", e.getMessage());
        }
    }

    public PageResponse<AiAutomationJobEntity> listJobsPage(String status, String search, int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        StringBuilder where = new StringBuilder("1 = 1");
        io.quarkus.panache.common.Parameters params = new io.quarkus.panache.common.Parameters();
        if (status != null && !status.isBlank() && !SocialDefaults.FILTER_ALL.equalsIgnoreCase(status)) {
            where.append(" and UPPER(status) = :st");
            params.and("st", status.trim().toUpperCase(java.util.Locale.ROOT));
        }
        if (search != null && !search.isBlank()) {
            where.append(" and (LOWER(COALESCE(storeName, '')) LIKE :q OR LOWER(COALESCE(sourceUrl, '')) LIKE :q OR LOWER(COALESCE(jobType, '')) LIKE :q)");
            params.and("q", "%" + search.trim().toLowerCase(java.util.Locale.ROOT) + "%");
        }
        var query = jobRepo.find(where.toString(), io.quarkus.panache.common.Sort.descending("createdAt"), params);
        long total = query.count();
        List<AiAutomationJobEntity> rows = query.page(io.quarkus.panache.common.Page.of(safePage, safeSize)).list();
        enrichJobsWithPostAndSocialState(rows);
        return PageResponse.of(rows, safePage, safeSize, total);
    }

    public List<AiAutomationJobEntity> listJobs(String status, int page, int size) {
        List<AiAutomationJobEntity> rows = jobRepo.listRecent(status, page, Math.min(size, 100));
        enrichJobsWithPostAndSocialState(rows);
        return rows;
    }

    private void enrichJobsWithPostAndSocialState(List<AiAutomationJobEntity> rows) {
        if (rows == null || rows.isEmpty()) return;
        Map<Long, List<AiAutomationJobEntity>> jobsByPostId = new LinkedHashMap<>();
        for (AiAutomationJobEntity j : rows) {
            Long postId = extractPostId(j);
            if (postId != null) {
                jobsByPostId.computeIfAbsent(postId, k -> new ArrayList<>()).add(j);
            }
        }
        if (jobsByPostId.isEmpty()) return;

        List<Long> postIds = new ArrayList<>(jobsByPostId.keySet());
        // 1 batch query for Web Post status & slug
        for (PostEntity p : postRepo.list("id in ?1", postIds)) {
            List<AiAutomationJobEntity> matched = jobsByPostId.get(p.id);
            if (matched == null) continue;
            for (AiAutomationJobEntity j : matched) {
                j.postStatus = p.status != null ? p.status.toUpperCase(java.util.Locale.ROOT) : null;
                j.postSlug = p.slug;
            }
        }

        // 1 batch query for linked Social Posts (counts by status)
        Map<Long, int[]> socialCounts = socialService.summarizeSocialStatusByPostIds(postIds);
        for (Map.Entry<Long, int[]> entry : socialCounts.entrySet()) {
            List<AiAutomationJobEntity> matched = jobsByPostId.get(entry.getKey());
            if (matched == null) continue;
            int[] c = entry.getValue(); // [total, published, scheduled, draft]
            for (AiAutomationJobEntity j : matched) {
                j.socialTotal = c[0];
                j.socialPublished = c[1];
                j.socialScheduled = c[2];
                j.socialDraft = c[3];
            }
        }
    }

    private Long extractPostId(AiAutomationJobEntity j) {
        if (j == null || j.resultSummary == null) return null;
        Object raw = j.resultSummary.get("postId");
        if (raw == null) raw = j.resultSummary.get("createdPostId");
        if (raw instanceof Number n) return n.longValue();
        if (raw instanceof String s && !s.isBlank()) {
            try { return Long.parseLong(s.trim()); } catch (NumberFormatException ignored) {}
        }
        return null;
    }

    public List<AiAutomationJobEntity> listErrors() {
        return jobRepo.listFailedOrPaused(50);
    }

    public Map<String, Object> getAnalytics() {
        return Map.of(
                "totalJobs", jobRepo.count(),
                "completedJobs", jobRepo.count("status = 'COMPLETED'"),
                "failedJobs", jobRepo.count("status in ('FAILED','PAUSED_OUT_OF_CREDITS','NEEDS_MANUAL_INPUT')"),
                "totalCreditsUsed", jobRepo.sumCreditsUsed(),
                "totalTokensUsed", jobRepo.sumTokensUsed()
        );
    }

    public BatchCheckSummary checkBrandBatch(List<BrandLaunchRequest> rows) {
        if (rows == null || rows.isEmpty()) {
            return new BatchCheckSummary(List.of(), 0, 0, 0, 0, 0);
        }
        List<BatchCheckRowResult> results = new ArrayList<>();
        int existingStores = 0;
        int existingReviews = 0;
        int duplicateOffers = 0;
        int estimatedTotal = 0;

        for (BrandLaunchRequest row : rows) {
            if (row == null || row.storeName() == null || row.storeName().isBlank()) continue;
            String slug = toSlug(row.storeName());
            StoreEntity existingStore = findExistingStoreBySlugOrDomain(row.storeName(), row.affiliateUrl());
            boolean exists = existingStore != null;
            if (exists) existingStores++;

            boolean hasReview = exists && postRepo.count("storeId = ?1 and isDeleted = false", existingStore.id) > 0;
            if (hasReview) existingReviews++;

            List<String> dupCodes = new ArrayList<>();
            int newOffers = 0;
            if (row.manualOffers() != null) {
                for (ManualOfferInput mo : row.manualOffers()) {
                    if (mo == null) continue;
                    String code = mo.code() != null ? mo.code().trim() : "";
                    String name = mo.name() != null ? mo.name().trim() : "";
                    if (exists && isDuplicateOffer(existingStore.id, code, name)) {
                        dupCodes.add(!code.isEmpty() ? code : truncate(name, 28));
                        duplicateOffers++;
                        continue;
                    }
                    newOffers++;
                }
            }
            int estCredits = 8; // Average 7-9 credits per full 1-shot Store + Offers + Review + Social Captions
            estimatedTotal += estCredits;
            results.add(new BatchCheckRowResult(
                    row.storeName().trim(),
                    exists && existingStore.slug != null ? existingStore.slug : slug,
                    exists,
                    exists ? existingStore.id : null,
                    hasReview,
                    dupCodes,
                    newOffers,
                    estCredits
            ));
        }
        return new BatchCheckSummary(results, results.size(), existingStores, existingReviews, duplicateOffers, estimatedTotal);
    }

    public Map<String, Object> suggestSeoKeywords(SuggestKeywordsRequest req) {
        if (req == null || req.storeName() == null || req.storeName().isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "STORE_NAME_REQUIRED", "Vui lòng nhập Tên Brand trước khi gợi ý từ khóa SEO.");
        }
        String brand = req.storeName().trim();
        String intent = (req.searchIntent() != null && !req.searchIntent().isBlank())
                ? req.searchIntent().trim().toUpperCase() : "COMMERCIAL_REVIEW";
        if (coreHubBaseUrl.isBlank() || siteApiKey.isBlank()) {
            String baseKw = brand.toLowerCase() + " review";
            return Map.of(
                    "primaryKeyword", baseKw,
                    "secondaryKeywords", List.of(brand + " promo code", brand + " pros and cons", "is " + brand + " worth it", brand + " coupon", brand + " warranty", brand + " alternatives"),
                    "suggestedSlug", toSlug(baseKw),
                    "suggestedTitle", brand + " Review (2026): Honest Test, Pros & Verified Deals",
                    "source", "fallback"
            );
        }
        try {
            String systemPrompt = AiPrompts.SEO_KEYWORD_STRATEGIST_SYSTEM;
            String userPrompt = "Brand / Product: " + brand
                    + (req.affiliateUrl() != null && !req.affiliateUrl().isBlank() ? "\nURL: " + req.affiliateUrl().trim() : "")
                    + "\nSearch Intent: " + intent;
            Map<String, Object> payload = Map.of(
                    "model", "gpt-6-luna",
                    "reasoning_effort", "none",
                    "response_format", Map.of("type", "json_object"),
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", userPrompt)
                    )
            );
            HttpRequest httpReq = HttpRequest.newBuilder()
                    .uri(URI.create(coreHubBaseUrl + "/chat/completions"))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("X-Action-Tag", AiPipelineConstants.AiActionTags.SEO_KEYWORD_SUGGEST)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();
            HttpResponse<String> resp = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 402) {
                throw new AppException(Response.Status.PAYMENT_REQUIRED, "OUT_OF_CREDITS", "Hết Credit AI trên Core Hub.");
            }
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new AppException(Response.Status.BAD_GATEWAY, "SEO_SUGGEST_FAILED", "Core Hub HTTP " + resp.statusCode());
            }
            String content = objectMapper.readTree(resp.body()).path("choices").path(0).path("message").path("content").asText("{}");
            @SuppressWarnings("unchecked")
            Map<String, Object> parsed = objectMapper.readValue(content, Map.class);
            parsed.put("creditsCharged", resp.headers().firstValue("X-Credits-Charged").orElse("0"));
            return parsed;
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "SEO_SUGGEST_FAILED", e.getMessage());
        }
    }

    private String normalizeDomainHost(String url) {
        if (url == null || url.isBlank()) return "";
        try {
            String host = URI.create(normalizeUrl(url)).getHost();
            if (host == null) return "";
            return host.trim().toLowerCase().replaceFirst("^www\\.", "");
        } catch (Exception ignored) {
            return "";
        }
    }

    private StoreEntity findExistingStoreBySlugOrDomain(String storeName, String url) {
        String baseSlug = toSlug(storeName != null ? storeName : "");
        if (!baseSlug.isBlank()) {
            StoreEntity bySlug = storeRepo.find("slug", baseSlug).firstResult();
            if (bySlug != null) return bySlug;
        }
        String bareHost = normalizeDomainHost(url);
        if (!bareHost.isBlank() && bareHost.contains(".")) {
            StoreEntity byDomain = storeRepo.find(
                    "lower(displayDomain) = ?1 or lower(displayDomain) = ?2",
                    bareHost, "www." + bareHost
            ).firstResult();
            if (byDomain != null) return byDomain;
        }
        return null;
    }

    private boolean isDuplicateOffer(Long storeId, String code, String name) {
        if (storeId == null) return false;
        if (code != null && !code.isBlank()) {
            if (offerRepo.count("storeId = ?1 and lower(code) = ?2", storeId, code.trim().toLowerCase()) > 0) {
                return true;
            }
        }
        if (name != null && !name.isBlank()) {
            return offerRepo.count("storeId = ?1 and lower(name) = ?2", storeId, name.trim().toLowerCase()) > 0;
        }
        return false;
    }

    private Long resolveCategoryIdByName(String rawName) {
        if (rawName == null || rawName.isBlank()) return null;
        String clean = rawName.trim().toLowerCase();
        String slug = toSlug(clean);
        CategoryEntity cat = categoryRepo.find("lower(name) = ?1 or slug = ?2", clean, slug).firstResult();
        if (cat != null) return cat.id;
        // Partial match fallback
        List<CategoryEntity> all = categoryRepo.list("isActive = true");
        for (CategoryEntity c : all) {
            if (c.name != null && (c.name.toLowerCase().contains(clean) || clean.contains(c.name.toLowerCase()))) {
                return c.id;
            }
        }
        return null;
    }

    private Instant parseOptionalExpireDate(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String s = raw.trim();
        try {
            if (s.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
                return java.time.LocalDate.parse(s).atTime(23, 59, 59).toInstant(java.time.ZoneOffset.UTC);
            }
            return Instant.parse(s);
        } catch (Exception ignored) {
            return null;
        }
    }

    public Map<String, Object> getResearchHealth() {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(researchBaseUrl + "/health"))
                    .timeout(Duration.ofSeconds(3))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            return Map.of("online", resp.statusCode() == 200, "detail", resp.body());
        } catch (Exception e) {
            return Map.of("online", false, "detail", e.getMessage());
        }
    }

    // ---- Settings, Writing Rules & News Sources ----
    public AiPromptSettingsEntity getPromptSettings() {
        return knowledgeService.getCachedPromptSettings();
    }

    @Transactional
    public AiPromptSettingsEntity savePromptSettings(AiPromptSettingsEntity req) {
        AiPromptSettingsEntity s = settingsRepo.findFirst().orElseGet(AiPromptSettingsEntity::new);
        s.persona = req.persona;
        s.locale = req.locale;
        s.tone = req.tone;
        s.minWords = req.minWords;
        s.maxWords = req.maxWords;
        s.imagesPerPost = req.imagesPerPost;
        s.allowAiImageGen = req.allowAiImageGen;
        s.maxAiImagesPerPost = req.maxAiImagesPerPost;
        s.internalLinksPerPost = req.internalLinksPerPost;
        s.defaultCta = req.defaultCta;
        if (req.forbiddenPhrases != null) s.forbiddenPhrases = req.forbiddenPhrases;
        s.extraSystemInstructions = req.extraSystemInstructions;
        if (req.socialVoiceOverrides != null) s.socialVoiceOverrides = new LinkedHashMap<>(req.socialVoiceOverrides);
        if (req.pipelineConfig != null) s.pipelineConfig = new LinkedHashMap<>(req.pipelineConfig);
        if (s.id == null) settingsRepo.persist(s);
        knowledgeService.invalidatePromptSettingsCache();
        return s;
    }

    public List<AiWritingRuleEntity> listWritingRules() {
        return ruleRepo.listOrdered();
    }

    @Transactional
    public AiWritingRuleEntity saveWritingRule(AiWritingRuleEntity req) {
        AiWritingRuleEntity r = req.id != null ? ruleRepo.findById(req.id) : new AiWritingRuleEntity();
        if (r == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "Writing rule not found");
        r.code = req.code.trim().toUpperCase();
        r.name = req.name.trim();
        r.targetType = req.targetType != null ? req.targetType : "BRAND_REVIEW";
        r.outlinePrompt = req.outlinePrompt;
        r.active = req.active;
        if (r.id == null) ruleRepo.persist(r);
        return r;
    }

    public List<AiNewsSourceEntity> listNewsSources() {
        return newsSourceRepo.listOrdered();
    }

    @Transactional
    public AiNewsSourceEntity saveNewsSource(AiNewsSourceEntity req) {
        AiNewsSourceEntity s = req.id != null ? newsSourceRepo.findById(req.id) : new AiNewsSourceEntity();
        if (s == null) throw new AppException(Response.Status.NOT_FOUND, "NOT_FOUND", "News source not found");
        s.name = req.name.trim();
        s.category = req.category != null ? req.category : "Tech & Deals";
        s.rssUrl = req.rssUrl.trim();
        s.autoEnabled = req.autoEnabled;
        s.maxArticlesPerDay = Math.max(1, req.maxArticlesPerDay);
        s.publishMode = req.publishMode != null ? req.publishMode : "DRAFT";
        s.autoShareSocial = req.autoShareSocial;
        if (s.id == null) newsSourceRepo.persist(s);
        return s;
    }

    private void persistGeneratedEntities(AiAutomationJobEntity job, JsonNode result, Map<String, Object> summary) {
        JsonNode article = result.path("article");
        if (!article.isObject()) return;

        Long storeId = null;
        Long resolvedCategoryId = null;
        String storeSlugForLink = null;
        if ("BRAND_LAUNCH".equalsIgnoreCase(job.jobType) && job.storeName != null && !job.storeName.isBlank()) {
            String baseSlug = toSlug(job.storeName);
            StoreEntity store = findExistingStoreBySlugOrDomain(job.storeName, job.sourceUrl);
            JsonNode storeNode = article.path("store");
            String heroCandidate = (result.has("images") && result.get("images").isArray() && !result.get("images").isEmpty())
                    ? result.get("images").get(0).asText("").trim() : "";

            String brandWebsiteFromInput = job.inputPayload != null && job.inputPayload.get("brandWebsiteUrl") != null
                    ? String.valueOf(job.inputPayload.get("brandWebsiteUrl")).trim() : "";
            String preferredDomainHost = normalizeDomainHost(
                    !brandWebsiteFromInput.isBlank() ? brandWebsiteFromInput : job.sourceUrl
            );

            boolean isNewStore = (store == null);
            if (isNewStore) {
                store = new StoreEntity();
                store.name = job.storeName.trim();
                store.slug = baseSlug;
                store.afWebsite = job.sourceUrl;
                if (!preferredDomainHost.isBlank()) store.displayDomain = preferredDomainHost;
                if (job.sourceUrl != null && !job.sourceUrl.isBlank()) {
                    store.afStatus = "active";
                }
                store.isActive = true;
            } else if (!brandWebsiteFromInput.isBlank() && !preferredDomainHost.isBlank()) {
                store.displayDomain = preferredDomainHost;
            }
            storeSlugForLink = store.slug != null && !store.slug.isBlank() ? store.slug : baseSlug;

            // Category auto-matching (Excel explicit categoryName -> AI suggested_category)
            String excelCat = job.inputPayload != null && job.inputPayload.get("categoryName") instanceof String s ? s.trim() : "";
            String aiCat = article.path("suggested_category").asText("").trim();
            Long matchedCat = !excelCat.isEmpty() ? resolveCategoryIdByName(excelCat) : null;
            if (matchedCat == null && !aiCat.isEmpty()) matchedCat = resolveCategoryIdByName(aiCat);
            if (matchedCat != null && store.categoryId == null) {
                store.categoryId = matchedCat;
            }
            resolvedCategoryId = store.categoryId;

            String excelCommission = job.inputPayload != null && job.inputPayload.get("commission") instanceof String s ? s.trim() : "";
            if (!excelCommission.isEmpty() && (store.afCommission == null || store.afCommission.isBlank())) {
                store.afCommission = truncate(excelCommission, 95);
            }

            // Populate / enrich rich Store SEO fields (never clobber existing rich hand-edited content)
            String rawAbout = storeNode.path("about_store").asText("").trim();
            if (rawAbout.isEmpty()) rawAbout = article.path("meta_description").asText("").trim();
            if (!rawAbout.isEmpty() && (store.aboutStore == null || store.aboutStore.trim().length() < 180)) {
                store.aboutStore = markdownToRichHtml(rawAbout);
            }
            String seoTitle = storeNode.path("meta_title").asText("").trim();
            if (seoTitle.isEmpty()) seoTitle = job.storeName.trim() + " Promo Codes & Coupons (2026)";
            if (store.metaTitle == null || store.metaTitle.isBlank()) store.metaTitle = truncate(seoTitle, 65);

            String seoDesc = storeNode.path("meta_description").asText(article.path("meta_description").asText("")).trim();
            if (!seoDesc.isEmpty() && (store.metaDescription == null || store.metaDescription.isBlank())) {
                store.metaDescription = truncate(seoDesc, 160);
            }
            String seoKeywords = storeNode.path("meta_keywords").asText("").trim();
            if (seoKeywords.isEmpty()) {
                seoKeywords = job.storeName.trim() + " promo code, " + job.storeName.trim() + " coupon, " + job.storeName.trim() + " discount, " + job.storeName.trim() + " review";
            }
            if (store.metaKeywords == null || store.metaKeywords.isBlank()) {
                store.metaKeywords = truncate(seoKeywords, 250);
            }
            String socialTitle = storeNode.path("social_title").asText(seoTitle).trim();
            if (store.socialTitle == null || store.socialTitle.isBlank()) store.socialTitle = truncate(socialTitle, 250);

            String socialDesc = storeNode.path("social_description").asText(seoDesc).trim();
            if (!socialDesc.isEmpty() && (store.socialDescription == null || store.socialDescription.isBlank())) {
                store.socialDescription = truncate(socialDesc, 490);
            }
            if ((store.faqs == null || store.faqs.isBlank() || "[]".equals(store.faqs.trim()))
                    && storeNode.has("faqs") && storeNode.get("faqs").isArray() && !storeNode.get("faqs").isEmpty()) {
                try {
                    store.faqs = objectMapper.writeValueAsString(storeNode.get("faqs"));
                } catch (Exception ignored) {}
            }
            if ((store.popularSearches == null || store.popularSearches.isBlank() || "[]".equals(store.popularSearches.trim()))
                    && storeNode.has("popular_searches") && storeNode.get("popular_searches").isArray() && !storeNode.get("popular_searches").isEmpty()) {
                try {
                    store.popularSearches = objectMapper.writeValueAsString(storeNode.get("popular_searches"));
                } catch (Exception ignored) {}
            }
            if ((store.tags == null || store.tags.isBlank() || "[]".equals(store.tags.trim()))
                    && storeNode.has("tags") && storeNode.get("tags").isArray() && !storeNode.get("tags").isEmpty()) {
                try {
                    store.tags = objectMapper.writeValueAsString(storeNode.get("tags"));
                } catch (Exception ignored) {}
            }
            if ((store.logo == null || store.logo.isBlank()) && store.displayDomain != null && !store.displayDomain.isBlank()) {
                String logoMinio = ingestImageToMinio(
                        externalApiProps.clean(externalApiProps.googleFaviconUrl()) + "?domain=" + store.displayDomain + "&sz=256",
                        "stores",
                        storeSlugForLink + "-logo"
                );
                if (logoMinio != null) store.logo = logoMinio;
            }
            if ((store.socialCardImage == null || store.socialCardImage.isBlank()) && !heroCandidate.isEmpty()) {
                String cardMinio = ingestImageToMinio(heroCandidate, "stores", storeSlugForLink + "-card");
                if (cardMinio != null) store.socialCardImage = cardMinio;
            }
            if (isNewStore) {
                storeRepo.persist(store);
            }
            storeId = store.id;
            summary.put("createdStoreId", storeId);

            // Create Offers / Coupons with 2-layer dedup (storeId+code OR storeId+name) & full SEO metadata
            List<Long> offerIds = new ArrayList<>();
            Object manualObj = job.inputPayload != null ? job.inputPayload.get("manualOffers") : null;
            if (manualObj instanceof List<?> manualList && !manualList.isEmpty()) {
                String[] codeTitleSuffixes = { "Promo Code", "Discount Code", "Coupon Code" };
                int idx = 0;
                for (Object item : manualList) {
                    if (!(item instanceof Map<?, ?> m)) continue;
                    String oName = m.get("name") != null ? String.valueOf(m.get("name")).trim() : "";
                    String oCode = m.get("code") != null ? String.valueOf(m.get("code")).trim() : "";
                    String rawDiscount = m.get("discountValue") != null ? String.valueOf(m.get("discountValue")).trim() : "";
                    String oDiscount = rawDiscount;
                    if (oDiscount.isEmpty() || "DEAL".equalsIgnoreCase(oDiscount)) {
                        if (!oCode.isEmpty()) {
                            java.util.regex.Matcher pctMatcher = java.util.regex.Pattern.compile("(\\d{1,2})").matcher(oCode);
                            int pct = 10;
                            if (pctMatcher.find()) {
                                int parsedPct = Integer.parseInt(pctMatcher.group(1));
                                if (parsedPct >= 5 && parsedPct <= 80) pct = parsedPct;
                            }
                            oDiscount = pct + "% OFF";
                        } else {
                            oDiscount = "20% OFF";
                        }
                    }
                    if (oName.isEmpty()) {
                        if (!oCode.isEmpty()) {
                            String prettyPct = oDiscount.replaceAll("(?i)\\s*OFF$", "").trim();
                            String suffix = codeTitleSuffixes[idx % codeTitleSuffixes.length];
                            oName = prettyPct + " Off " + job.storeName.trim() + " " + suffix;
                        } else {
                            oName = oDiscount + " " + job.storeName.trim() + " Deal — No Coupon Code Needed";
                        }
                    }
                    if (isDuplicateOffer(storeId, oCode, oName)) {
                        continue; // 2-layer dedup: skip duplicate code or duplicate deal title for same store
                    }
                    String oUrl = m.get("urlRef") != null && !String.valueOf(m.get("urlRef")).isBlank()
                            ? String.valueOf(m.get("urlRef")).trim()
                            : ((job.sourceUrl != null && !job.sourceUrl.isBlank()) ? job.sourceUrl : siteUrl);
                    String oDesc = m.get("description") != null ? String.valueOf(m.get("description")).trim() : "";
                    if (oDesc.isEmpty()) {
                        oDesc = oCode.isEmpty()
                                ? "Activate this verified " + job.storeName + " deal to save " + oDiscount + " on eligible orders."
                                : "Apply verified " + job.storeName + " promo code " + oCode + " at checkout to save " + oDiscount + ".";
                    }
                    OfferEntity offer = new OfferEntity();
                    offer.storeId = storeId;
                    offer.name = truncate(oName, 240);
                    offer.discountValue = truncate(oDiscount.toUpperCase(), 95);
                    offer.code = oCode.isEmpty() ? null : truncate(oCode, 95);
                    offer.urlRef = oUrl;
                    offer.description = oDesc;
                    offer.isVerified = true; // Real verified offers imported from Excel/manual sheet
                    offer.isActive = true;
                    Instant exp = m.get("expireAt") != null ? parseOptionalExpireDate(String.valueOf(m.get("expireAt"))) : null;
                    if (exp != null) {
                        offer.hasExpiration = true;
                        offer.expireAt = exp;
                    }
                    try {
                        List<String> oTags = oCode.isEmpty()
                                ? List.of("Verified Deal", oDiscount.toUpperCase(), job.storeName.trim() + " Deal")
                                : List.of("Verified Code", "Promo Code", job.storeName.trim() + " Coupon");
                        offer.tags = objectMapper.writeValueAsString(oTags);
                    } catch (Exception ignored) {}
                    offer.sortOrder = idx++;
                    offerRepo.persist(offer);
                    offerIds.add(offer.id);
                }
            } else {
                JsonNode offers = article.path("offers");
                if (offers.isArray()) {
                    int idx = 0;
                    for (JsonNode o : offers) {
                        String oName = o.path("name").asText("").trim();
                        if (oName.isEmpty()) continue;
                        String code = o.path("code").asText("").trim();
                        if (isDuplicateOffer(storeId, code, oName)) {
                            continue; // 2-layer dedup for AI-generated offers too
                        }
                        OfferEntity offer = new OfferEntity();
                        offer.storeId = storeId;
                        offer.name = truncate(oName, 240);
                        String oDiscount = o.path("discount_value").asText("DEAL").trim();
                        offer.discountValue = truncate(oDiscount.isEmpty() ? "DEAL" : oDiscount.toUpperCase(), 95);
                        offer.code = code.isEmpty() ? null : truncate(code, 95);
                        offer.urlRef = (job.sourceUrl != null && !job.sourceUrl.isBlank()) ? job.sourceUrl : siteUrl;
                        offer.description = o.path("description").asText("").trim();
                        offer.isActive = true;
                        try {
                            List<String> oTags = code.isEmpty()
                                    ? List.of("Hot Deal", job.storeName.trim() + " Savings")
                                    : List.of("Promo Code", job.storeName.trim() + " Coupon");
                            offer.tags = objectMapper.writeValueAsString(oTags);
                        } catch (Exception ignored) {}
                        offer.sortOrder = idx++;
                        offerRepo.persist(offer);
                        offerIds.add(offer.id);
                    }
                }
                // Fallback: when both Col C & D are empty and web crawl yielded 0 offers,
                // auto-create 2 default "No coupon code" offers at 20% OFF
                if (offerIds.isEmpty()) {
                    String[][] defaultNoCodeOffers = {
                            { "20% Off " + job.storeName.trim() + " Storewide Deal — No Coupon Code Needed", "20% OFF",
                              "Activate this " + job.storeName.trim() + " offer to save up to 20% on eligible orders — no coupon code required." },
                            { "Up to 20% Off " + job.storeName.trim() + " Featured Deals — No Coupon Code Needed", "20% OFF",
                              "Shop featured " + job.storeName.trim() + " collections and save up to 20% automatically at checkout — no promo code needed." }
                    };
                    int fIdx = 0;
                    for (String[] def : defaultNoCodeOffers) {
                        if (isDuplicateOffer(storeId, "", def[0])) continue;
                        OfferEntity offer = new OfferEntity();
                        offer.storeId = storeId;
                        offer.name = truncate(def[0], 240);
                        offer.discountValue = def[1];
                        offer.code = null;
                        offer.urlRef = (job.sourceUrl != null && !job.sourceUrl.isBlank()) ? job.sourceUrl : siteUrl;
                        offer.description = def[2];
                        offer.isVerified = false;
                        offer.isActive = true;
                        try {
                            offer.tags = objectMapper.writeValueAsString(List.of("No Coupon Code", "20% OFF", job.storeName.trim() + " Deal"));
                        } catch (Exception ignored) {}
                        offer.sortOrder = fIdx++;
                        offerRepo.persist(offer);
                        offerIds.add(offer.id);
                    }
                }
            }
            summary.put("createdOfferIds", offerIds);
        }

        // Resolve Approval / Auto-Publish / Auto-Social policy (per-job override -> site default -> DRAFT)
        AiPromptSettingsEntity ps = getPromptSettings();
        String defaultMode = ps.socialVoiceOverrides != null
                ? ps.socialVoiceOverrides.getOrDefault("default_publish_mode", "DRAFT")
                : "DRAFT";
        String defaultSocialMode = ps.socialVoiceOverrides != null
                ? ps.socialVoiceOverrides.getOrDefault("default_social_publish_mode", "QUEUE")
                : "QUEUE";
        String effectivePublishMode = job.inputPayload != null && job.inputPayload.get("publishMode") != null
                ? String.valueOf(job.inputPayload.get("publishMode")).toUpperCase()
                : defaultMode.toUpperCase();
        String effectiveSocialMode = job.inputPayload != null && job.inputPayload.get("socialPublishMode") != null
                ? String.valueOf(job.inputPayload.get("socialPublishMode")).toUpperCase()
                : defaultSocialMode.toUpperCase();
        boolean autoPublish = "AUTO_PUBLISH".equals(effectivePublishMode) || "AUTO_PUBLISH_AND_SOCIAL".equals(effectivePublishMode);
        // Safety guard: if Web post is DRAFT (not published yet), force Social posts to DRAFT too
        if (!autoPublish) {
            effectiveSocialMode = SocialPublishMode.DRAFT.name();
        }

        // Create PostEntity (DRAFT for manual approval, or PUBLISHED if auto-publish configured)
        String title = article.path("title").asText("").trim();
        String md = article.path("markdown_content").asText("").trim();
        if (!title.isEmpty() && !md.isEmpty()) {
            String primaryKw = article.path("primary_keyword").asText("").trim();
            if (primaryKw.isEmpty() && job.inputPayload != null && job.inputPayload.get("targetKeyword") instanceof String s) {
                primaryKw = s.trim();
            }
            if (primaryKw.isEmpty() && job.storeName != null && !job.storeName.isBlank()) {
                primaryKw = job.storeName.trim().toLowerCase() + " review";
            }
            List<String> secondaryKws = new ArrayList<>();
            if (article.has("secondary_keywords") && article.get("secondary_keywords").isArray()) {
                article.get("secondary_keywords").forEach(k -> {
                    String s = k.asText("").trim();
                    if (!s.isEmpty() && !secondaryKws.contains(s)) secondaryKws.add(s);
                });
            }
            String rawSeoSlug = article.path("seo_slug").asText("").trim();
            String slugSeed = !rawSeoSlug.isEmpty() ? rawSeoSlug : (!primaryKw.isEmpty() ? primaryKw : title);
            String postSlug = toSlug(slugSeed);
            if (postSlug.length() > 68) {
                postSlug = postSlug.substring(0, 68).replaceAll("-+$", "");
            }
            if (postSlug.isEmpty()) postSlug = toSlug(title);
            if (postRepo.find("slug", postSlug).firstResult() != null) {
                postSlug = postSlug + "-" + job.id;
            }
            PostEntity post = new PostEntity();
            post.title = title;
            post.slug = postSlug;
            post.storeId = storeId;
            if (resolvedCategoryId != null) post.categoryId = resolvedCategoryId;

            String metaTitle = article.path("meta_title").asText("").trim();
            post.metaTitle = truncate(!metaTitle.isEmpty() ? metaTitle : title, 65);

            String metaDesc = article.path("meta_description").asText("").trim();
            post.metaDescription = truncate(metaDesc, 160);
            post.excerpt = metaDesc;

            List<String> allKws = new ArrayList<>();
            if (!primaryKw.isEmpty()) allKws.add(primaryKw);
            for (String sk : secondaryKws) {
                if (allKws.size() >= 10) break;
                if (allKws.stream().noneMatch(x -> x.equalsIgnoreCase(sk))) allKws.add(sk);
            }
            if (!allKws.isEmpty()) {
                post.metaKeywords = truncate(String.join(", ", allKws), 250);
            }

            List<String> postTags = new ArrayList<>();
            if (article.has("article_tags") && article.get("article_tags").isArray()) {
                article.get("article_tags").forEach(t -> {
                    String s = t.asText("").trim();
                    if (!s.isEmpty() && postTags.size() < 6) postTags.add(s);
                });
            }
            if (postTags.isEmpty() && article.path("store").has("tags") && article.path("store").get("tags").isArray()) {
                article.path("store").get("tags").forEach(t -> {
                    String s = t.asText("").trim();
                    if (!s.isEmpty() && postTags.size() < 6) postTags.add(s);
                });
            }
            if (!postTags.isEmpty()) {
                try {
                    post.tags = objectMapper.writeValueAsString(postTags);
                } catch (Exception ignored) {}
            }

            if ("BRAND_LAUNCH".equalsIgnoreCase(job.jobType)) {
                double rawRating = article.path("rating").asDouble(4.6);
                if (rawRating < 3.5 || rawRating > 4.95) rawRating = 4.6;
                post.rating = java.math.BigDecimal.valueOf(Math.round(rawRating * 10.0) / 10.0);
                post.authorName = "Editorial Review Team";
                post.authorRole = "Senior Product Analyst";
            } else {
                post.authorName = "Editorial Newsroom";
                post.authorRole = "Consumer & Tech Editor";
            }

            String richHtml = markdownToRichHtml(md);

            // Image resolution pipeline:
            // - imagesPerPost <= 0 -> 0 images (respect user's explicit 0-image setting)
            // - autoImageFallback == OFF -> legacy crawl flow (Affiliate / Source images only)
            // - autoImageFallback == ON  -> 4-tier safe chain:
            //   Tier 0: AI Gen (only if allowAiImageGen == ON; credit/API error falls through cleanly)
            //   Tier 1 & 2: Link Affiliate -> Source Review articles (result.images -> MinIO)
            //   Tier 3: Safe MinIO Media Library fallback (Brand/Slug match -> Store image -> "fallback" tag)
            int maxImagesTotal = ps.imagesPerPost <= 0 ? 0 : Math.min(5, ps.imagesPerPost);
            boolean autoImageFallback = ps.pipelineConfig == null
                    || !Boolean.FALSE.equals(ps.pipelineConfig.get(AiPipelineConstants.PipelineConfigKeys.AUTO_IMAGE_FALLBACK));
            String resolvedImageSource = AiPipelineConstants.ImageSource.NONE.name();
            List<String> inlineMinioImages = new ArrayList<>();

            if (maxImagesTotal > 0) {
                if (!autoImageFallback) {
                    // Legacy flow: crawl from Affiliate / Source only
                    if (result.has("images") && result.get("images").isArray() && !result.get("images").isEmpty()) {
                        String rawHero = result.get("images").get(0).asText("").trim();
                        if (!rawHero.isEmpty()) {
                            String minioHero = ingestImageToMinio(rawHero, "posts", postSlug + "-hero");
                            post.image = minioHero != null ? minioHero : rawHero;
                            resolvedImageSource = AiPipelineConstants.ImageSource.LEGACY_CRAWL.name();
                        }
                        int inlineLimit = Math.max(0, maxImagesTotal - 1);
                        for (int i = 1; i < result.get("images").size() && inlineMinioImages.size() < inlineLimit; i++) {
                            String rawInline = result.get("images").get(i).asText("").trim();
                            if (rawInline.isEmpty() || rawInline.equals(rawHero)) continue;
                            String uploaded = ingestImageToMinio(rawInline, "posts", postSlug + "-img-" + (inlineMinioImages.size() + 1));
                            if (uploaded != null) {
                                inlineMinioImages.add(uploaded);
                            }
                        }
                    }
                } else {
                    // Tier 0: AI Image Generation (when allowAiImageGen is ON) — grounded tightly in article title, excerpt, H2 headings & image_captions
                    if (ps.allowAiImageGen) {
                        try {
                            String brandLabel = (job.storeName != null && !job.storeName.isBlank()) ? job.storeName.trim() : title;
                            String firstCaption = (article.has("image_captions") && article.get("image_captions").isArray() && !article.get("image_captions").isEmpty())
                                    ? article.get("image_captions").get(0).asText("").trim()
                                    : "";
                            String excerptCtx = post.excerpt != null ? post.excerpt.trim() : "";
                            String h2Highlights = extractTopHeadings(richHtml, 3);
                            StringBuilder rawBrief = new StringBuilder();
                            rawBrief.append("Article Title: ").append(title);
                            if (!brandLabel.equalsIgnoreCase(title)) rawBrief.append(" | Brand/Product: ").append(brandLabel);
                            if (!primaryKw.isBlank()) rawBrief.append(" | Focus Topic: ").append(primaryKw);
                            if (!firstCaption.isBlank()) rawBrief.append(" | Desired Scene: ").append(firstCaption);
                            if (!excerptCtx.isBlank()) rawBrief.append(" | Article Summary: ").append(excerptCtx.length() > 260 ? excerptCtx.substring(0, 260) : excerptCtx);
                            if (!h2Highlights.isBlank()) rawBrief.append(" | Key Sections: ").append(h2Highlights);

                            String defaultImgStyle = ps.pipelineConfig != null && ps.pipelineConfig.get(AiPipelineConstants.PipelineConfigKeys.DEFAULT_IMAGE_STYLE) != null
                                    ? String.valueOf(ps.pipelineConfig.get(AiPipelineConstants.PipelineConfigKeys.DEFAULT_IMAGE_STYLE)).trim()
                                    : "EDITORIAL";
                            if (defaultImgStyle.isBlank()) defaultImgStyle = "EDITORIAL";
                            String defaultImgMood = ps.pipelineConfig != null && ps.pipelineConfig.get(AiPipelineConstants.PipelineConfigKeys.DEFAULT_IMAGE_MOOD) != null
                                    ? String.valueOf(ps.pipelineConfig.get(AiPipelineConstants.PipelineConfigKeys.DEFAULT_IMAGE_MOOD)).trim()
                                    : "BRIGHT";
                            if (defaultImgMood.isBlank()) defaultImgMood = "BRIGHT";

                            String guidedPrompt = rawBrief.toString();
                            try {
                                AiImageService.EnhancePromptResponse enhanced = aiImageService.enhanceImagePrompt(
                                        new AiImageService.EnhancePromptRequest(
                                                rawBrief.toString(),
                                                defaultImgStyle,
                                                defaultImgMood,
                                                "1536x1024",
                                                ""
                                        )
                                );
                                if (enhanced != null && enhanced.enhancedPrompt() != null && !enhanced.enhancedPrompt().isBlank()) {
                                    guidedPrompt = enhanced.enhancedPrompt();
                                }
                            } catch (Exception enhanceEx) {
                                LOG.debugf("Prompt enhancer skipped for job %d: %s", job.id, enhanceEx.getMessage());
                            }

                            AiImageService.GenerateImageResponse gen = aiImageService.generateAndStoreImage(
                                    new AiImageService.GenerateImageRequest(
                                            guidedPrompt,
                                            "1536x1024",
                                            defaultImgStyle,
                                            defaultImgMood,
                                            "",
                                            postSlug + "-hero"
                                    ),
                                    false
                            );
                            if (gen != null && gen.imageUrl() != null && !gen.imageUrl().isBlank()) {
                                post.image = gen.imageUrl();
                                resolvedImageSource = AiPipelineConstants.ImageSource.AI_GENERATED.name();
                            }
                        } catch (Exception aiImgEx) {
                            LOG.warnf("AI hero image generation skipped/failed for job %d (%s) — falling back to Affiliate/Source/MinIO",
                                    job.id, aiImgEx.getMessage());
                        }
                    }

                    // Tier 1 & 2: Link Affiliate -> Source Review articles (already ordered by shared-research)
                    if (result.has("images") && result.get("images").isArray() && !result.get("images").isEmpty()) {
                        String usedHeroRaw = "";
                        int startIdx = 0;
                        if (post.image == null || post.image.isBlank()) {
                            String rawHero = result.get("images").get(0).asText("").trim();
                            if (!rawHero.isEmpty()) {
                                String minioHero = ingestImageToMinio(rawHero, "posts", postSlug + "-hero");
                                post.image = minioHero != null ? minioHero : rawHero;
                                usedHeroRaw = rawHero;
                                resolvedImageSource = AiPipelineConstants.ImageSource.AFFILIATE_OR_SOURCE.name();
                            }
                            startIdx = 1;
                        }
                        int inlineLimit = Math.max(0, maxImagesTotal - 1);
                        for (int i = startIdx; i < result.get("images").size() && inlineMinioImages.size() < inlineLimit; i++) {
                            String rawInline = result.get("images").get(i).asText("").trim();
                            if (rawInline.isEmpty() || rawInline.equals(usedHeroRaw)) continue;
                            String uploaded = ingestImageToMinio(rawInline, "posts", postSlug + "-img-" + (inlineMinioImages.size() + 1));
                            if (uploaded != null) {
                                inlineMinioImages.add(uploaded);
                            }
                        }
                    }

                    // Tier 3: Safe MinIO Media Library fallback (Brand/Slug match -> Store image -> "fallback" tag)
                    if (post.image == null || post.image.isBlank()) {
                        String[] minioFallback = findSafeMinioFallbackImage(job.storeName, postSlug, storeSlugForLink);
                        if (minioFallback != null) {
                            post.image = minioFallback[0];
                            resolvedImageSource = minioFallback[1];
                        }
                    }
                }
            }
            List<String> captions = new ArrayList<>();
            if (article.has("image_captions") && article.get("image_captions").isArray()) {
                article.get("image_captions").forEach(c -> {
                    String s = c.asText("").trim();
                    if (!s.isEmpty()) captions.add(s);
                });
            }
            if (!inlineMinioImages.isEmpty()) {
                boolean shouldLinkImages = job.inputPayload == null
                        || !Boolean.FALSE.equals(job.inputPayload.get("linkInlineImages"));
                String seoImageSubject = !primaryKw.isEmpty() ? primaryKw : (job.storeName != null ? job.storeName : title);
                richHtml = injectInlineImagesToHtml(
                        richHtml,
                        inlineMinioImages,
                        captions,
                        seoImageSubject,
                        shouldLinkImages ? storeSlugForLink : null
                );
            }

            // Append Schema.org FAQPage block for Google Featured Snippets & AI Overview if article_faqs returned
            if (article.has("article_faqs") && article.get("article_faqs").isArray() && !article.get("article_faqs").isEmpty()
                    && !richHtml.contains("itemtype=\"https://schema.org/FAQPage\"")) {
                StringBuilder faqHtml = new StringBuilder();
                faqHtml.append("\n<section class=\"seo-faq-block\" itemscope itemtype=\"https://schema.org/FAQPage\">\n");
                faqHtml.append("<h2>Frequently Asked Questions</h2>\n");
                for (JsonNode fq : article.get("article_faqs")) {
                    String q = fq.path("question").asText("").trim();
                    String a = fq.path("answer").asText("").trim();
                    if (q.isEmpty() || a.isEmpty()) continue;
                    faqHtml.append("<div itemscope itemprop=\"mainEntity\" itemtype=\"https://schema.org/Question\">\n");
                    faqHtml.append("<h3 itemprop=\"name\">").append(escapeHtml(q)).append("</h3>\n");
                    faqHtml.append("<div itemscope itemprop=\"acceptedAnswer\" itemtype=\"https://schema.org/Answer\">\n");
                    faqHtml.append("<p itemprop=\"text\">").append(escapeHtml(a)).append("</p>\n");
                    faqHtml.append("</div>\n</div>\n");
                }
                faqHtml.append("</section>\n");
                richHtml = richHtml + faqHtml;
            }

            // Guarantee SEO internal link to Brand Store + Affiliate CTA if LLM omitted it
            if (storeSlugForLink != null && !richHtml.contains("/store/" + storeSlugForLink)) {
                String brandLabel = escapeHtml(job.storeName != null ? job.storeName.trim() : "this brand");
                String ctaBlock = "<p><strong>Looking for verified savings?</strong> Check our latest "
                        + "<a href=\"/store/" + storeSlugForLink + "\">" + brandLabel + " promo codes &amp; verified coupons</a>";
                if (job.sourceUrl != null && !job.sourceUrl.isBlank()) {
                    ctaBlock += " or visit the <a href=\"/go/" + storeSlugForLink
                            + "\" rel=\"nofollow sponsored noopener\" target=\"_blank\">official " + brandLabel + " store</a>.";
                } else {
                    ctaBlock += ".";
                }
                ctaBlock += "</p>\n";
                richHtml = richHtml + "\n" + ctaBlock;
            }

            post.content = richHtml;
            post.status = autoPublish ? PostStatus.PUBLISHED.name() : PostStatus.DRAFT.name();
            post.isActive = true;
            post.publishedAt = Instant.now();
            post.readTime = Math.max(3, md.split("\\s+").length / 200) + " min read";
            postRepo.persist(post);

            int seoScore = computeOnPageSeoScore(post, md, primaryKw, secondaryKws);
            Map<String, Object> qg = qualityGateService.evaluatePost(post.title, post.content, ps);
            summary.put("createdPostId", post.id);
            summary.put("createdPostSlug", post.slug);
            summary.put("postStatus", post.status);
            summary.put("primaryKeyword", primaryKw);
            summary.put("seoScore", seoScore);
            summary.put("imageSource", resolvedImageSource);
            summary.put("qualityGate", qg);

            boolean explicitAutoSocial = job.inputPayload != null && Boolean.TRUE.equals(job.inputPayload.get("autoCreateSocial"));
            if ("AUTO_PUBLISH_AND_SOCIAL".equals(effectivePublishMode) || explicitAutoSocial) {
                Map<String, String> snippets = null;
                if (article.has("social_snippets") && article.get("social_snippets").isObject()) {
                    snippets = new LinkedHashMap<>();
                    var fields = article.get("social_snippets").fields();
                    while (fields.hasNext()) {
                        var entry = fields.next();
                        snippets.put(entry.getKey().toLowerCase(), entry.getValue().asText(""));
                    }
                }
                int socialCount = 1;
                if (job.inputPayload != null && job.inputPayload.get("socialPostCount") instanceof Number n) {
                    socialCount = Math.min(5, Math.max(1, n.intValue()));
                }
                String socialTone = (job.inputPayload != null && job.inputPayload.get("socialTonePreset") instanceof String s && !s.isBlank())
                        ? s.trim().toUpperCase() : "STORY";
                java.util.Set<Long> jobChannelIds = resolveJobSocialChannelIds(job);
                java.util.Set<Long> configuredChannelIds = !jobChannelIds.isEmpty() ? jobChannelIds : resolveConfiguredSocialChannelIds(ps);
                java.util.Set<String> allowedPlatforms = !jobChannelIds.isEmpty() ? null : resolveConfiguredSocialPlatforms(ps);
                boolean skipBecauseNoneSelected = !explicitAutoSocial
                        && jobChannelIds.isEmpty()
                        && ps.socialVoiceOverrides != null
                        && ps.socialVoiceOverrides.containsKey("default_social_channel_ids")
                        && configuredChannelIds.isEmpty();
                if (!skipBecauseNoneSelected) {
                    int createdSocialCount = socialService.autoSharePostBatch(
                            post.id, post.title, post.excerpt, post.slug, post.image,
                            socialCount, effectiveSocialMode, socialTone, snippets,
                            allowedPlatforms,
                            configuredChannelIds.isEmpty() ? null : configuredChannelIds,
                            post.metaKeywords
                    );
                    summary.put("socialAutoShared", createdSocialCount > 0);
                    summary.put("socialPostsCreated", createdSocialCount);
                }
            }
        }
    }

    private java.util.Set<Long> resolveJobSocialChannelIds(AiAutomationJobEntity job) {
        java.util.Set<Long> ids = new java.util.LinkedHashSet<>();
        if (job != null && job.inputPayload != null && job.inputPayload.get("socialChannelIds") instanceof List<?> list) {
            for (Object o : list) {
                if (o instanceof Number n) ids.add(n.longValue());
                else if (o != null) {
                    try { ids.add(Long.parseLong(String.valueOf(o).trim())); } catch (NumberFormatException ignored) {}
                }
            }
        }
        return ids;
    }

    private int computeOnPageSeoScore(PostEntity post, String md, String primaryKw, List<String> secondaryKws) {
        int score = 0;
        String kw = primaryKw != null ? primaryKw.trim().toLowerCase() : "";
        String html = post.content != null ? post.content.toLowerCase() : "";
        String mdLower = md != null ? md.toLowerCase() : "";
        if (post.metaTitle != null && post.metaTitle.length() >= 30 && post.metaTitle.length() <= 68) score += 12;
        if (post.metaDescription != null && post.metaDescription.length() >= 100 && post.metaDescription.length() <= 165) score += 12;
        if (post.slug != null && post.slug.length() <= 72) score += 8;
        if (!kw.isEmpty() && post.title != null && post.title.toLowerCase().contains(kw)) score += 10;
        if (!kw.isEmpty() && mdLower.substring(0, Math.min(600, mdLower.length())).contains(kw)) score += 10;
        int h2Count = html.split("<h2").length - 1;
        if (h2Count >= 3) score += 10;
        if (md != null && md.split("\\s+").length >= 700) score += 10;
        if (post.image != null && !post.image.isBlank()) score += 8;
        if (html.contains("/store/") || html.contains("/go/")) score += 10;
        if (html.contains("faqpage") || html.contains("frequently asked")) score += 5;
        if (secondaryKws != null && secondaryKws.size() >= 3) score += 5;
        return Math.min(100, score);
    }

    private String ingestImageToMinio(String remoteUrl, String folder, String slugBase) {
        if (remoteUrl == null || remoteUrl.isBlank() || remoteUrl.startsWith("/media/")) {
            return remoteUrl;
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(remoteUrl.trim()))
                    .timeout(Duration.ofSeconds(5))
                    .header("User-Agent", "Mozilla/5.0 (compatible; HeyGoodlyMediaBot/1.0)")
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return null;
            byte[] bytes = resp.body();
            if (bytes == null || bytes.length < 256 || bytes.length > 5 * 1024 * 1024) return null;
            String ct = resp.headers().firstValue("content-type").orElse("image/png").split(";")[0].trim().toLowerCase();
            if (!ct.startsWith("image/")) return null;
            String ext = ct.contains("jpeg") || ct.contains("jpg") ? ".jpg"
                    : ct.contains("webp") ? ".webp"
                    : ct.contains("svg") ? ".svg" : ".png";
            String key = folder + "/" + slugBase + "-" + (System.currentTimeMillis() % 100000) + ext;
            return minioStorage.uploadBytes(key, bytes, ct);
        } catch (Exception ignored) {
            return null;
        }
    }

    private java.util.Set<Long> resolveConfiguredSocialChannelIds(AiPromptSettingsEntity ps) {
        java.util.Set<Long> ids = new java.util.LinkedHashSet<>();
        if (ps != null && ps.socialVoiceOverrides != null) {
            String raw = ps.socialVoiceOverrides.get("default_social_channel_ids");
            if (raw != null && !raw.isBlank()) {
                for (String token : raw.split(",")) {
                    try {
                        ids.add(Long.parseLong(token.trim()));
                    } catch (NumberFormatException ignored) {}
                }
            }
        }
        return ids;
    }

    private java.util.Set<String> resolveConfiguredSocialPlatforms(AiPromptSettingsEntity ps) {
        java.util.Set<String> set = new java.util.LinkedHashSet<>();
        if (ps != null && ps.socialVoiceOverrides != null) {
            String raw = ps.socialVoiceOverrides.get("default_social_platforms");
            if (raw != null && !raw.isBlank()) {
                for (String p : raw.split(",")) {
                    String cleaned = p.trim().toLowerCase();
                    if (!cleaned.isEmpty()) set.add(cleaned);
                }
            }
        }
        return set;
    }

    private String toSlug(String input) {
        String s = input.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        return s.isEmpty() ? "item-" + System.currentTimeMillis() : s;
    }

    private String truncate(String s, int maxLen) {
        if (s == null) return "";
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private static final Pattern MD_LINKED_IMAGE_PATTERN = Pattern.compile("\\[!\\[([^\\]]*)\\]\\(([^)\\s]+)\\)\\]\\(([^)\\s]+)\\)");
    private static final Pattern MD_IMAGE_PATTERN = Pattern.compile("!\\[([^\\]]*)\\]\\(([^)\\s]+)\\)");
    private static final Pattern MD_LINK_PATTERN = Pattern.compile("\\[([^\\]]+)\\]\\(([^)\\s]+)\\)");
    private static final Pattern MD_BOLD_PATTERN = Pattern.compile("\\*\\*([^*]+)\\*\\*");
    private static final Pattern MD_ITALIC_PATTERN = Pattern.compile("(?<!\\*)\\*([^*]+)\\*(?!\\*)");
    private static final Pattern MD_CODE_PATTERN = Pattern.compile("`([^`]+)`");

    private String formatInlineMarkdown(String text) {
        String out = escapeHtml(text);
        out = MD_LINKED_IMAGE_PATTERN.matcher(out).replaceAll(m -> {
            String alt = m.group(1);
            String imgUrl = m.group(2);
            String linkUrl = m.group(3);
            boolean isExternal = linkUrl.startsWith("http://") || linkUrl.startsWith("https://");
            String relAttr = (isExternal && !linkUrl.startsWith(siteUrl))
                    ? " rel=\"nofollow sponsored noopener\" target=\"_blank\""
                    : "";
            return "<a href=\"" + linkUrl + "\"" + relAttr + " title=\"" + alt + "\">"
                    + "<img src=\"" + imgUrl + "\" alt=\"" + alt + "\" title=\"" + alt
                    + "\" loading=\"lazy\" decoding=\"async\" width=\"1200\" height=\"675\" class=\"rounded-xl my-4 w-full object-cover\" /></a>";
        });
        out = MD_IMAGE_PATTERN.matcher(out).replaceAll(m -> {
            String alt = m.group(1);
            String url = m.group(2);
            return "<img src=\"" + url + "\" alt=\"" + alt + "\" title=\"" + alt
                    + "\" loading=\"lazy\" decoding=\"async\" width=\"1200\" height=\"675\" class=\"rounded-xl my-4 w-full object-cover\" />";
        });
        out = MD_LINK_PATTERN.matcher(out).replaceAll(m -> {
            String label = m.group(1);
            String url = m.group(2);
            boolean isExternal = url.startsWith("http://") || url.startsWith("https://");
            if (isExternal && !url.startsWith(siteUrl)) {
                return "<a href=\"" + url + "\" rel=\"nofollow sponsored noopener\" target=\"_blank\">" + label + "</a>";
            }
            return "<a href=\"" + url + "\">" + label + "</a>";
        });
        out = MD_BOLD_PATTERN.matcher(out).replaceAll("<strong>$1</strong>");
        out = MD_ITALIC_PATTERN.matcher(out).replaceAll("<em>$1</em>");
        out = MD_CODE_PATTERN.matcher(out).replaceAll("<code>$1</code>");
        return out;
    }

    private String markdownToRichHtml(String md) {
        if (md == null || md.isBlank()) return "";
        StringBuilder sb = new StringBuilder();
        String[] lines = md.replace("\r\n", "\n").split("\n");
        boolean inList = false;
        boolean inTable = false;
        boolean tableHeaderDone = false;

        for (String raw : lines) {
            String t = raw.trim();
            if (t.isEmpty()) {
                if (inList) { sb.append("</ul>\n"); inList = false; }
                if (inTable) { sb.append("</tbody></table>\n"); inTable = false; tableHeaderDone = false; }
                continue;
            }
            // Markdown table row
            if (t.startsWith("|") && t.endsWith("|")) {
                if (inList) { sb.append("</ul>\n"); inList = false; }
                String inner = t.substring(1, t.length() - 1);
                if (inner.replaceAll("[|\\-:\\s]", "").isEmpty()) {
                    continue; // separator row |---|---|
                }
                String[] cells = inner.split("\\|");
                if (!inTable) {
                    sb.append("<table><thead><tr>");
                    for (String c : cells) sb.append("<th>").append(formatInlineMarkdown(c.trim())).append("</th>");
                    sb.append("</tr></thead><tbody>\n");
                    inTable = true;
                    tableHeaderDone = true;
                } else {
                    sb.append("<tr>");
                    for (String c : cells) sb.append("<td>").append(formatInlineMarkdown(c.trim())).append("</td>");
                    sb.append("</tr>\n");
                }
                continue;
            }
            if (inTable) { sb.append("</tbody></table>\n"); inTable = false; tableHeaderDone = false; }

            if (t.startsWith("- ") || t.startsWith("* ")) {
                if (!inList) { sb.append("<ul>\n"); inList = true; }
                sb.append("<li>").append(formatInlineMarkdown(t.substring(2).trim())).append("</li>\n");
                continue;
            }
            if (inList) { sb.append("</ul>\n"); inList = false; }

            if (t.startsWith("### ")) sb.append("<h3>").append(formatInlineMarkdown(t.substring(4).trim())).append("</h3>\n");
            else if (t.startsWith("## ")) sb.append("<h2>").append(formatInlineMarkdown(t.substring(3).trim())).append("</h2>\n");
            else if (t.startsWith("# ")) sb.append("<h1>").append(formatInlineMarkdown(t.substring(2).trim())).append("</h1>\n");
            else if (t.startsWith("> ")) sb.append("<blockquote><p>").append(formatInlineMarkdown(t.substring(2).trim())).append("</p></blockquote>\n");
            else sb.append("<p>").append(formatInlineMarkdown(t)).append("</p>\n");
        }
        if (inList) sb.append("</ul>\n");
        if (inTable) sb.append("</tbody></table>\n");
        return sb.toString();
    }

    private String injectInlineImagesToHtml(String html, List<String> imageUrls, List<String> captions, String brandFallback, String storeSlug) {
        if (html == null || imageUrls == null || imageUrls.isEmpty()) return html;
        String[] sections = html.split("(?i)(?=<h2>)");
        if (sections.length <= 1) {
            StringBuilder appended = new StringBuilder(html);
            for (int i = 0; i < imageUrls.size(); i++) {
                String cap = (i < captions.size() && !captions.get(i).isBlank())
                        ? captions.get(i) : (brandFallback + " — Overview " + (i + 1));
                appended.append(buildFigureHtml(imageUrls.get(i), cap, brandFallback, storeSlug));
            }
            return appended.toString();
        }
        StringBuilder out = new StringBuilder();
        int imgIdx = 0;
        for (int s = 0; s < sections.length; s++) {
            String sec = sections[s];
            if (s >= 1 && imgIdx < imageUrls.size()) {
                String cap = (imgIdx < captions.size() && !captions.get(imgIdx).isBlank())
                        ? captions.get(imgIdx) : (brandFallback + " — Product Highlight " + (imgIdx + 1));
                int h2End = sec.indexOf("</h2>");
                if (h2End > 0) {
                    int insertPos = h2End + 5;
                    out.append(sec, 0, insertPos)
                       .append("\n")
                       .append(buildFigureHtml(imageUrls.get(imgIdx), cap, brandFallback, storeSlug))
                       .append(sec.substring(insertPos));
                } else {
                    out.append(sec).append(buildFigureHtml(imageUrls.get(imgIdx), cap, brandFallback, storeSlug));
                }
                imgIdx++;
            } else {
                out.append(sec);
            }
        }
        return out.toString();
    }

    private String buildFigureHtml(String imgUrl, String caption, String brandFallback, String storeSlug) {
        String safeAlt = escapeHtml(caption);
        String safeBrand = escapeHtml(brandFallback != null && !brandFallback.isBlank() ? brandFallback : "Brand");
        String imgTag = "<img src=\"" + escapeHtml(imgUrl) + "\" alt=\"" + safeAlt + "\" title=\"" + safeAlt
                + "\" loading=\"lazy\" decoding=\"async\" width=\"1200\" height=\"675\" itemprop=\"contentUrl\""
                + " class=\"rounded-xl w-full object-cover hover:opacity-95 transition\" />";
        if (storeSlug != null && !storeSlug.isBlank()) {
            String safeSlug = escapeHtml(storeSlug);
            String linkedImg = "<a href=\"/go/" + safeSlug + "\" rel=\"nofollow sponsored noopener\" target=\"_blank\""
                    + " title=\"Check latest " + safeBrand + " deals\">" + imgTag + "</a>";
            String captionHtml = "<figcaption itemprop=\"caption\" class=\"text-xs text-slate-500 mt-2 text-center\">"
                    + safeAlt + " — <a href=\"/stores/" + safeSlug + "\" class=\"text-indigo-600 font-semibold hover:underline\">"
                    + "View verified " + safeBrand + " deals &rarr;</a></figcaption>";
            return "<figure itemscope itemtype=\"https://schema.org/ImageObject\" class=\"my-6\">" + linkedImg + captionHtml + "</figure>\n";
        }
        return "<figure itemscope itemtype=\"https://schema.org/ImageObject\" class=\"my-6\">" + imgTag
                + "<figcaption itemprop=\"caption\" class=\"text-xs text-slate-500 mt-2 text-center\">" + safeAlt + "</figcaption></figure>\n";
    }

    private void dispatchToSharedResearch(AiAutomationJobEntity job, String jobType, int priority, String actionTag) {
        AiPromptSettingsEntity ps = getPromptSettings();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("external_job_id", String.valueOf(job.id));
        body.put("site_slug", siteSlug);
        body.put("job_type", jobType);
        body.put("priority", priority);
        body.put("store_name", job.storeName != null ? job.storeName : "");
        String brandWebsite = job.inputPayload != null && job.inputPayload.get("brandWebsiteUrl") != null
                ? String.valueOf(job.inputPayload.get("brandWebsiteUrl")).trim() : "";
        String researchTargetUrl = !brandWebsite.isBlank() ? brandWebsite : (job.sourceUrl != null ? job.sourceUrl : "");
        body.put("affiliate_url", researchTargetUrl);
        body.put("source_url", researchTargetUrl);
        body.put("target_keyword", String.valueOf(job.inputPayload.getOrDefault("targetKeyword", "")));
        if (job.inputPayload.get("secondaryKeywords") != null) {
            body.put("secondary_keywords", String.valueOf(job.inputPayload.get("secondaryKeywords")));
        }
        if (job.inputPayload.get("searchIntent") != null) {
            body.put("search_intent", String.valueOf(job.inputPayload.get("searchIntent")));
        }
        List<String> availableCatNames = categoryRepo.list("isActive = true").stream()
                .map(c -> c.name)
                .filter(n -> n != null && !n.isBlank())
                .distinct()
                .limit(30)
                .toList();
        if (!availableCatNames.isEmpty()) {
            body.put("available_categories", availableCatNames);
        }
        body.put("action_tag", actionTag);
        body.put("site_api_key", siteApiKey);
        body.put("callback_url", siteUrl + "/api/v1/webhooks/research-callback");

        // Only request platform-specific social_snippets from LLM when Auto-Social is enabled
        String defaultMode = ps.socialVoiceOverrides != null
                ? ps.socialVoiceOverrides.getOrDefault("default_publish_mode", "DRAFT")
                : "DRAFT";
        String effectivePublishMode = job.inputPayload != null && job.inputPayload.get("publishMode") != null
                ? String.valueOf(job.inputPayload.get("publishMode")).toUpperCase()
                : defaultMode.toUpperCase();
        boolean explicitAutoSocial = job.inputPayload != null && Boolean.TRUE.equals(job.inputPayload.get("autoCreateSocial"));
        boolean includeSocial = "AUTO_PUBLISH_AND_SOCIAL".equals(effectivePublishMode) || explicitAutoSocial;
        List<String> selectedPlatforms = new ArrayList<>();
        if (includeSocial) {
            java.util.Set<Long> jobChannelIds = resolveJobSocialChannelIds(job);
            java.util.Set<Long> configuredChannelIds = !jobChannelIds.isEmpty() ? jobChannelIds : resolveConfiguredSocialChannelIds(ps);
            boolean hasExplicitChannelConfig = !jobChannelIds.isEmpty()
                    || (ps.socialVoiceOverrides != null && ps.socialVoiceOverrides.containsKey("default_social_channel_ids"));
            java.util.Set<String> configuredPlatforms = !jobChannelIds.isEmpty() ? java.util.Set.of() : resolveConfiguredSocialPlatforms(ps);

            selectedPlatforms = socialService.listChannels().stream()
                    .filter(ch -> SocialChannelStatus.ACTIVE.matches(ch.status) && ch.platform != null && !ch.platform.isBlank())
                    .filter(ch -> !hasExplicitChannelConfig || configuredChannelIds.contains(ch.id))
                    .filter(ch -> hasExplicitChannelConfig || configuredPlatforms.isEmpty()
                            || configuredPlatforms.stream().anyMatch(p -> ch.platform.toLowerCase().contains(p)))
                    .map(ch -> ch.platform.trim().toLowerCase())
                    .distinct()
                    .toList();
        }
        // Strictly opt-in: only ask LLM for social_snippets when at least 1 connected channel is enabled
        body.put("include_social", includeSocial && !selectedPlatforms.isEmpty());
        if (includeSocial && !selectedPlatforms.isEmpty()) {
            body.put("social_platforms", selectedPlatforms);
            if (ps.socialVoiceOverrides != null && !ps.socialVoiceOverrides.isEmpty()) {
                Map<String, String> voiceMap = new LinkedHashMap<>();
                for (Map.Entry<String, String> e : ps.socialVoiceOverrides.entrySet()) {
                    if (e.getKey() != null && e.getKey().startsWith("voice_") && e.getValue() != null && !e.getValue().isBlank()) {
                        voiceMap.put(e.getKey().toLowerCase(), e.getValue().trim());
                    }
                }
                if (!voiceMap.isEmpty()) {
                    body.put("social_voice_overrides", voiceMap);
                }
            }
        }
        Map<String, Object> promptSettingsMap = new LinkedHashMap<>();
        promptSettingsMap.put("persona", ps.persona != null ? ps.persona : "Senior Affiliate Editorial Reviewer");
        promptSettingsMap.put("tone", ps.tone != null ? ps.tone : "objective, helpful, trustworthy");
        promptSettingsMap.put("locale", ps.locale != null ? ps.locale : "en-US");
        promptSettingsMap.put("minWords", ps.minWords > 0 ? ps.minWords : 900);
        promptSettingsMap.put("maxWords", ps.maxWords > 0 ? ps.maxWords : 1200);
        promptSettingsMap.put("imagesPerPost", Math.max(0, Math.min(5, ps.imagesPerPost)));
        promptSettingsMap.put("internalLinksPerPost", ps.internalLinksPerPost > 0 ? ps.internalLinksPerPost : 3);
        if (ps.defaultCta != null && !ps.defaultCta.isBlank()) {
            promptSettingsMap.put("defaultCta", ps.defaultCta.trim());
        }
        if (ps.forbiddenPhrases != null && !ps.forbiddenPhrases.isEmpty()) {
            promptSettingsMap.put("forbiddenPhrases", ps.forbiddenPhrases);
        }
        String kbTopic = (job.storeName != null ? job.storeName + " " : "")
                + (job.inputPayload != null && job.inputPayload.get("targetKeyword") != null ? job.inputPayload.get("targetKeyword") : "");
        String siteKbContext = knowledgeService.buildPromptContext(kbTopic, null, null);
        String combinedExtra = ps.extraSystemInstructions != null ? ps.extraSystemInstructions.trim() : "";
        if (!siteKbContext.isBlank()) {
            promptSettingsMap.put("siteKnowledgeContext", siteKbContext);
            combinedExtra = (combinedExtra.isBlank() ? "" : combinedExtra + "\n\n") + siteKbContext;
        }
        if (!combinedExtra.isBlank()) {
            promptSettingsMap.put("extraSystemInstructions", combinedExtra);
        }
        if (job.writingRuleId != null) {
            AiWritingRuleEntity rule = ruleRepo.findById(job.writingRuleId);
            if (rule != null && rule.outlinePrompt != null && !rule.outlinePrompt.isBlank()) {
                promptSettingsMap.put("writingRuleOutline", rule.outlinePrompt.trim());
            }
        }
        body.put("prompt_settings", promptSettingsMap);
        if (job.inputPayload != null && job.inputPayload.get("manualOffers") != null) {
            body.put("manual_offers", job.inputPayload.get("manualOffers"));
        }

        // Send approved real internal links (Brand Store + up to 4 recent published posts) for natural SEO auto-linking
        List<Map<String, String>> internalLinks = new ArrayList<>();
        if ("BRAND_LAUNCH".equalsIgnoreCase(jobType) && job.storeName != null && !job.storeName.isBlank()) {
            String bSlug = toSlug(job.storeName);
            internalLinks.add(Map.of(
                    "type", "BRAND_STORE",
                    "title", job.storeName.trim() + " Verified Coupons & Deals",
                    "url", "/store/" + bSlug
            ));
        }
        try {
            List<PostEntity> recentPosts = new ArrayList<>();
            // Prefer same-category published posts first for topical SEO relevance
            if (job.inputPayload != null && job.inputPayload.get("categoryName") instanceof String catName && !catName.isBlank()) {
                CategoryEntity matchedCat = categoryRepo.find("lower(name) = ?1", catName.trim().toLowerCase()).firstResult();
                if (matchedCat != null) {
                    recentPosts.addAll(postRepo.find("status = 'PUBLISHED' and categoryId = ?1 order by publishedAt desc", matchedCat.id)
                            .page(0, 4).list());
                }
            }
            if (recentPosts.size() < 4) {
                List<PostEntity> fallback = postRepo.find("status = 'PUBLISHED' order by publishedAt desc")
                        .page(0, 5)
                        .list();
                for (PostEntity fp : fallback) {
                    if (recentPosts.size() >= 5) break;
                    if (recentPosts.stream().noneMatch(x -> x.id.equals(fp.id))) {
                        recentPosts.add(fp);
                    }
                }
            }
            for (PostEntity rp : recentPosts) {
                if (rp.slug != null && !rp.slug.isBlank() && rp.title != null && !rp.title.isBlank()) {
                    internalLinks.add(Map.of(
                            "type", "RELATED_REVIEW",
                            "title", rp.title.trim(),
                            "url", "/post/" + rp.slug.trim()
                    ));
                }
            }
        } catch (Exception ignored) {}
        if (!internalLinks.isEmpty()) {
            body.put("existing_internal_links", internalLinks);
        }

        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(researchBaseUrl + "/v1/jobs"))
                    .version(HttpClient.Version.HTTP_1_1)
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 202 || resp.statusCode() == 200) {
                JsonNode n = objectMapper.readTree(resp.body());
                job.researchJobId = n.path("job_id").asLong(0);
                job.status = AiJobStatus.RUNNING.name();
            } else {
                job.status = AiJobStatus.FAILED.name();
                job.stepFailed = "ENQUEUE";
                String detail = resp.body() != null ? resp.body().trim() : "";
                if (detail.length() > 240) detail = detail.substring(0, 240);
                job.errorMessage = "shared-research HTTP " + resp.statusCode() + (detail.isEmpty() ? "" : ": " + detail);
            }
        } catch (Exception e) {
            job.status = AiJobStatus.FAILED.name();
            job.stepFailed = "ENQUEUE";
            job.errorCode = "RESEARCH_UNREACHABLE";
            job.errorMessage = e.getMessage();
        }
    }

    /**
     * Tier 3 safe MinIO fallback: never grabs an unrelated brand's photo.
     * Priority: (3a) Media Library image matching Brand/Slug -> (3b) Store's existing image/logo -> (3c) Media Library item tagged "fallback".
     */
    private String[] findSafeMinioFallbackImage(String storeName, String postSlug, String storeSlug) {
        try {
            String brandSlug = toSlug(storeName != null && !storeName.isBlank() ? storeName : postSlug);
            String brandLower = storeName != null ? storeName.trim().toLowerCase() : "";

            // 3a. Match existing MinIO Media Library image by Brand name or Slug
            if (!brandSlug.isBlank() || !brandLower.isBlank()) {
                String patternSlug = "%" + brandSlug + "%";
                String patternName = !brandLower.isBlank() ? "%" + brandLower + "%" : patternSlug;
                MediaItemEntity matched = mediaItemRepo.find(
                        "isDeleted = false AND LOWER(COALESCE(mimeType, '')) LIKE 'image/%' "
                                + "AND (LOWER(name) LIKE ?1 OR LOWER(objectKey) LIKE ?1 OR LOWER(name) LIKE ?2 OR LOWER(objectKey) LIKE ?2) "
                                + "ORDER BY id DESC",
                        patternSlug, patternName
                ).firstResult();
                if (matched != null && matched.url != null && !matched.url.isBlank()) {
                    return new String[]{matched.url.trim(), AiPipelineConstants.ImageSource.MINIO_BRAND.name()};
                }
            }

            // 3b. Store's existing banner/logo on MinIO
            if (storeSlug != null && !storeSlug.isBlank()) {
                StoreEntity st = storeRepo.find("slug", storeSlug).firstResult();
                if (st != null) {
                    String candidate = (st.logo != null && !st.logo.isBlank()) ? st.logo.trim() : null;
                    if (candidate != null && (candidate.startsWith("http://") || candidate.startsWith("https://") || candidate.startsWith("/"))) {
                        return new String[]{candidate, AiPipelineConstants.ImageSource.MINIO_STORE.name()};
                    }
                }
            }

            // 3c. Explicit "fallback" tagged image in MinIO Media Library
            List<MediaItemEntity> recentImages = mediaItemRepo.find(
                    "isDeleted = false AND LOWER(COALESCE(mimeType, '')) LIKE 'image/%' ORDER BY id DESC"
            ).page(0, 60).list();
            for (MediaItemEntity item : recentImages) {
                if (item.tags != null && item.url != null && !item.url.isBlank()) {
                    for (String t : item.tags) {
                        if (t != null && AiPipelineConstants.AiActionTags.FALLBACK_MEDIA_TAG.equalsIgnoreCase(t.trim())) {
                            return new String[]{item.url.trim(), AiPipelineConstants.ImageSource.MINIO_FALLBACK_TAG.name()};
                        }
                    }
                }
            }
        } catch (Exception ex) {
            LOG.warnf("Safe MinIO fallback lookup skipped: %s", ex.getMessage());
        }
        return null;
    }

    private String extractTopHeadings(String html, int maxCount) {
        if (html == null || html.isBlank() || maxCount <= 0) return "";
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?is)<h2[^>]*>(.*?)</h2>").matcher(html);
        List<String> out = new ArrayList<>();
        while (m.find() && out.size() < maxCount) {
            String clean = m.group(1).replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ").trim();
            if (!clean.isBlank() && !clean.toLowerCase().contains("frequently asked")) {
                out.add(clean);
            }
        }
        return String.join("; ", out);
    }

    private String hmacSha256Hex(String secret, String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
