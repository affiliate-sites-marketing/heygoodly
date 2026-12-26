package com.heygoodly.portal.modules.social.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.social.config.SocialApiProperties;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.enums.SocialChannelStatus;
import com.heygoodly.portal.modules.social.entity.SocialPostEntity;
import com.heygoodly.portal.modules.social.entity.SocialPostTargetEntity;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import com.heygoodly.portal.modules.social.repository.SocialPostRepository;
import com.heygoodly.portal.modules.social.repository.SocialPostTargetRepository;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Comment Inbox, AI Reply Suggester, Spam Hider, and Keyword Auto-Reply Engine
 * for Direct Meta Graph API channels (Facebook Page, Instagram, Instagram Standalone).
 */
@ApplicationScoped
public class SocialCommentService {

    private static final Logger LOG = Logger.getLogger(SocialCommentService.class);
    private static final int MAX_AUTO_REPLIES_PER_CYCLE = 20;

    @RegisterForReflection
    public record CommentReplyItem(
            String id,
            String authorName,
            String message,
            String createdAt
    ) {}

    @RegisterForReflection
    public record SocialCommentDto(
            String id,
            String authorName,
            String authorId,
            String message,
            String createdAt,
            boolean hidden,
            long likeCount,
            List<CommentReplyItem> replies
    ) {}

    @RegisterForReflection
    public record AutoReplyConfigRequest(
            boolean enabled,
            String keywords,
            String replyTemplates
    ) {}

    private final SocialPostTargetRepository targetRepo;
    private final SocialPostRepository postRepo;
    private final SocialChannelRepository channelRepo;
    private final DirectMetaPublisher metaPublisher;
    private final SocialApiProperties apiProps;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String coreHubUrl;
    private final String siteApiKey;

    @Inject
    public SocialCommentService(
            SocialPostTargetRepository targetRepo,
            SocialPostRepository postRepo,
            SocialChannelRepository channelRepo,
            DirectMetaPublisher metaPublisher,
            SocialApiProperties apiProps,
            ObjectMapper objectMapper,
            @ConfigProperty(name = "app.corehub.base-url", defaultValue = "http://core-hub-backend:8084/v1") String coreHubUrl,
            @ConfigProperty(name = "app.corehub.site-api-key") java.util.Optional<String> siteApiKey
    ) {
        this.targetRepo = targetRepo;
        this.postRepo = postRepo;
        this.channelRepo = channelRepo;
        this.metaPublisher = metaPublisher;
        this.apiProps = apiProps;
        this.objectMapper = objectMapper;
        this.coreHubUrl = coreHubUrl;
        this.siteApiKey = siteApiKey.orElse("");
        this.httpClient = SharedHttpClient.defaultClient();
    }

    public List<SocialCommentDto> listComments(Long targetId) {
        TargetContext ctx = resolveDirectTarget(targetId);
        return fetchCommentsInternal(ctx.channel(), ctx.token(), ctx.target().externalPostId);
    }

    public Map<String, Object> replyToComment(Long targetId, String commentId, String message) {
        if (commentId == null || commentId.isBlank() || message == null || message.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_REPLY", "Vui lòng nhập nội dung trả lời bình luận.");
        }
        TargetContext ctx = resolveDirectTarget(targetId);
        String replyId = postReplyInternal(ctx.channel(), ctx.token(), commentId.trim(), message.trim());
        return Map.of("replyId", replyId, "ok", true);
    }

    public Map<String, Object> toggleHideComment(Long targetId, String commentId, boolean hide) {
        if (commentId == null || commentId.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_COMMENT_ID", "Missing comment ID.");
        }
        TargetContext ctx = resolveDirectTarget(targetId);
        try {
            if (isThreads(ctx.channel().platform)) {
                Map<String, String> form = new LinkedHashMap<>();
                form.put("hide", String.valueOf(hide));
                form.put("access_token", ctx.token());
                postForm(apiProps.threadsGraphV1() + "/" + enc(commentId.trim()) + "/manage_reply", form);
                return Map.of("commentId", commentId, "hidden", hide, "ok", true);
            }
            boolean isIg = isInstagram(ctx.channel().platform);
            String base = isIg ? metaPublisher.graphBaseFor(ctx.channel()) : apiProps.fbGraphVersioned();
            Map<String, String> form = new LinkedHashMap<>();
            form.put(isIg ? "hide" : "is_hidden", String.valueOf(hide));
            form.put("access_token", ctx.token());
            postForm(base + "/" + enc(commentId.trim()), form);
            return Map.of("commentId", commentId, "hidden", hide, "ok", true);
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "HIDE_COMMENT_FAILED",
                    "Không thể ẩn/hiện bình luận: " + e.getMessage());
        }
    }

    public Map<String, Object> suggestAiReply(Long targetId, String customerComment, String lang) {
        SocialPostTargetEntity target = targetRepo.findById(targetId);
        if (target == null) {
            throw new AppException(Response.Status.NOT_FOUND, "TARGET_NOT_FOUND", "Không tìm thấy bài đăng.");
        }
        SocialPostEntity post = postRepo.findById(target.socialPostId);
        String link = (target.utmUrl != null && !target.utmUrl.isBlank())
                ? target.utmUrl
                : (post != null && post.linkUrl != null ? post.linkUrl : "");
        String caption = target.customCaption != null ? target.customCaption : (post != null ? post.baseCaption : "");
        boolean isVi = !"en".equalsIgnoreCase(lang);

        String fallback = isVi
                ? "Cảm ơn bạn đã quan tâm nhé! Mình gửi bạn link xem chi tiết & mã giảm giá mới nhất tại đây nha 👉 " + link
                : "Thanks for asking! Here is the full review & verified deal link for you 👉 " + link;

        if (siteApiKey == null || siteApiKey.isBlank()) {
            return Map.of("suggestion", fallback, "usedAi", false);
        }

        try {
            String prompt = (isVi
                    ? "Bạn là quản trị viên Fanpage thân thiện. Hãy viết 1 câu trả lời bình luận ngắn gọn (1-2 câu, tự nhiên như người thật, không quá salesy) cho bình luận của khách hàng.\n"
                    : "You are a friendly social media manager. Write a short, natural 1-2 sentence reply to the customer comment.\n")
                    + "Bài đăng: " + truncate(caption, 350) + "\n"
                    + "Bình luận của khách: " + truncate(customerComment, 250) + "\n"
                    + (link.isBlank() ? "" : "Link bài viết/ưu đãi cần kèm tự nhiên: " + link + "\n")
                    + "Chỉ trả về đúng nội dung câu trả lời, không thêm ngoặc kép hay giải thích.";

            Map<String, Object> body = Map.of(
                    "messages", List.of(Map.of("role", "user", "content", prompt)),
                    "temperature", 0.6,
                    "max_tokens", 180
            );
            String base = coreHubUrl.replaceAll("/+$", "");
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/chat/completions"))
                    .timeout(Duration.ofSeconds(18))
                    .header("Authorization", "Bearer " + siteApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String content = root.path("choices").path(0).path("message").path("content").asText("").trim();
                if (!content.isBlank()) {
                    return Map.of("suggestion", content, "usedAi", true);
                }
            }
        } catch (Exception ignored) {}

        return Map.of("suggestion", fallback, "usedAi", false);
    }

    @Transactional
    public SocialChannelEntity saveAutoReplyConfig(Long channelId, AutoReplyConfigRequest req) {
        SocialChannelEntity ch = channelRepo.findById(channelId);
        if (ch == null) {
            throw new AppException(Response.Status.NOT_FOUND, "CHANNEL_NOT_FOUND", "Không tìm thấy kênh MXH.");
        }
        Map<String, Object> settings = ch.platformSettings != null
                ? new LinkedHashMap<>(ch.platformSettings)
                : new LinkedHashMap<>();
        settings.put("autoReplyEnabled", req != null && req.enabled());
        settings.put("autoReplyKeywords",
                req != null && req.keywords() != null && !req.keywords().isBlank()
                        ? req.keywords().trim()
                        : "link, giá, mã, code, mua, ib, deal, coupon");
        settings.put("autoReplyTemplates",
                req != null && req.replyTemplates() != null && !req.replyTemplates().isBlank()
                        ? req.replyTemplates().trim()
                        : "Chào {name}, mình gửi bạn link xem chi tiết & mã giảm giá mới nhất tại đây nhé 👉 {link}\nCảm ơn {name} đã quan tâm! Bạn xem ưu đãi xác thực mới nhất ở đây nha 👉 {link}");
        ch.platformSettings = settings;
        return ch;
    }

    /**
     * Scheduled every 5 minutes: scans recent Direct-Meta posts for keyword comments and auto-replies safely.
     */
    @Transactional
    public int processKeywordAutoReplies() {
        List<SocialChannelEntity> channels = channelRepo.listAll();
        int totalRepliesSent = 0;
        Instant cutoff = Instant.now().minus(Duration.ofDays(7));

        for (SocialChannelEntity ch : channels) {
            if (totalRepliesSent >= MAX_AUTO_REPLIES_PER_CYCLE) break;
            if (!ch.active || !SocialChannelStatus.ACTIVE.matches(ch.status) || !metaPublisher.isDirectChannel(ch)) continue;
            if (ch.platformSettings == null || !Boolean.TRUE.equals(ch.platformSettings.get("autoReplyEnabled"))) continue;

            String token = metaPublisher.decryptChannelToken(ch);
            if (token.isBlank()) continue;

            List<String> keywords = parseKeywords(String.valueOf(ch.platformSettings.getOrDefault("autoReplyKeywords", "link, giá, mã, code, mua, ib, deal")));
            List<String> templates = parseTemplates(String.valueOf(ch.platformSettings.getOrDefault("autoReplyTemplates", "")));
            if (keywords.isEmpty() || templates.isEmpty()) continue;

            Set<String> repliedIds = loadRepliedIds(ch.platformSettings);
            boolean modified = false;

            List<SocialPostTargetEntity> recentTargets = targetRepo.find(
                    "channelId = ?1 and status = 'PUBLISHED' and externalPostId is not null and publishedAt >= ?2",
                    ch.id, cutoff
            ).list();

            for (SocialPostTargetEntity target : recentTargets) {
                if (totalRepliesSent >= MAX_AUTO_REPLIES_PER_CYCLE) break;
                String link = resolveTargetLink(target);
                try {
                    List<SocialCommentDto> comments = fetchCommentsInternal(ch, token, target.externalPostId);
                    for (SocialCommentDto cmt : comments) {
                        if (totalRepliesSent >= MAX_AUTO_REPLIES_PER_CYCLE) break;
                        if (cmt.id() == null || repliedIds.contains(cmt.id()) || cmt.hidden()) continue;
                        // Skip page's own comments
                        if (ch.externalId != null && ch.externalId.equals(cmt.authorId())) continue;
                        if (!matchesAnyKeyword(cmt.message(), keywords)) continue;

                        String tpl = templates.get(totalRepliesSent % templates.size());
                        String replyText = tpl
                                .replace("{link}", link)
                                .replace("{name}", cmt.authorName() != null && !cmt.authorName().isBlank() ? cmt.authorName() : "bạn");
                        postReplyInternal(ch, token, cmt.id(), replyText);
                        repliedIds.add(cmt.id());
                        modified = true;
                        totalRepliesSent++;
                    }
                } catch (Exception e) {
                    LOG.debugf("Auto-reply scan skipped for target %d: %s", target.id, e.getMessage());
                }
            }

            if (modified) {
                Map<String, Object> next = new LinkedHashMap<>(ch.platformSettings);
                List<String> capped = new ArrayList<>(repliedIds);
                if (capped.size() > 500) {
                    capped = capped.subList(capped.size() - 500, capped.size());
                }
                next.put("_repliedCommentIds", capped);
                ch.platformSettings = next;
            }
        }
        return totalRepliesSent;
    }

    private record TargetContext(SocialPostTargetEntity target, SocialChannelEntity channel, String token) {}

    private TargetContext resolveDirectTarget(Long targetId) {
        SocialPostTargetEntity target = targetRepo.findById(targetId);
        if (target == null || target.externalPostId == null || target.externalPostId.isBlank()) {
            throw new AppException(Response.Status.NOT_FOUND, "TARGET_NOT_PUBLISHED", "Bài đăng chưa xuất bản lên MXH.");
        }
        SocialChannelEntity ch = channelRepo.findById(target.channelId);
        if (ch == null || !metaPublisher.isDirectChannel(ch)) {
            throw new AppException(Response.Status.BAD_REQUEST, "DIRECT_CHANNEL_REQUIRED",
                    "Quản lý bình luận trực tiếp chỉ áp dụng cho các kênh kết nối bằng Direct API (Facebook/Instagram).");
        }
        String token = metaPublisher.decryptChannelToken(ch);
        if (token.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "TOKEN_MISSING", "Thiếu Access Token kênh — vui lòng kết nối lại.");
        }
        return new TargetContext(target, ch, token);
    }

    private List<SocialCommentDto> fetchCommentsInternal(SocialChannelEntity ch, String token, String externalPostId) {
        try {
            boolean isTh = isThreads(ch.platform);
            boolean isIg = isInstagram(ch.platform);
            String base = isIg ? metaPublisher.graphBaseFor(ch) : apiProps.fbGraphVersioned();
            String url = isTh
                    ? apiProps.threadsGraphV1() + "/" + enc(externalPostId) + "/replies?fields=" + enc("id,username,text,timestamp,hide_status") + "&limit=50&access_token=" + enc(token)
                    : isIg
                    ? base + "/" + enc(externalPostId) + "/comments?fields=" + enc("id,username,text,timestamp,hidden,like_count,replies{id,username,text,timestamp}") + "&limit=50&access_token=" + enc(token)
                    : apiProps.fbGraphVersioned() + "/" + enc(externalPostId) + "/comments?fields=" + enc("id,from{id,name},message,created_time,is_hidden,like_count,comments{id,from{id,name},message,created_time}") + "&limit=50&access_token=" + enc(token);

            HttpRequest req = HttpRequest.newBuilder().uri(URI.create(url)).timeout(Duration.ofSeconds(15)).GET().build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            JsonNode root = objectMapper.readTree(resp.body());
            if (resp.statusCode() >= 400) {
                throw new AppException(Response.Status.BAD_REQUEST, "FETCH_COMMENTS_ERR",
                        root.path("error").path("message").asText("Social API HTTP " + resp.statusCode()));
            }
            JsonNode data = root.path("data");
            List<SocialCommentDto> out = new ArrayList<>();
            if (data.isArray()) {
                for (JsonNode n : data) {
                    String id = n.path("id").asText("");
                    if (id.isBlank()) continue;
                    String authorName = (isIg || isTh) ? n.path("username").asText("User") : n.path("from").path("name").asText("Facebook User");
                    String authorId = (isIg || isTh) ? n.path("username").asText("") : n.path("from").path("id").asText("");
                    String message = (isIg || isTh) ? n.path("text").asText("") : n.path("message").asText("");
                    String created = (isIg || isTh) ? n.path("timestamp").asText("") : n.path("created_time").asText("");
                    boolean hidden = isTh
                            ? "HIDDEN".equalsIgnoreCase(n.path("hide_status").asText(""))
                            : isIg ? n.path("hidden").asBoolean(false) : n.path("is_hidden").asBoolean(false);
                    long likes = n.path("like_count").asLong(0L);

                    List<CommentReplyItem> replies = new ArrayList<>();
                    if (!isTh) {
                        JsonNode repArr = isIg ? n.path("replies").path("data") : n.path("comments").path("data");
                        if (repArr.isArray()) {
                            for (JsonNode r : repArr) {
                                replies.add(new CommentReplyItem(
                                        r.path("id").asText(""),
                                        isIg ? r.path("username").asText("IG") : r.path("from").path("name").asText("FB"),
                                        isIg ? r.path("text").asText("") : r.path("message").asText(""),
                                        isIg ? r.path("timestamp").asText("") : r.path("created_time").asText("")
                                ));
                            }
                        }
                    }
                    out.add(new SocialCommentDto(id, authorName, authorId, message, created, hidden, likes, replies));
                }
            }
            return out;
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_GATEWAY, "FETCH_COMMENTS_FAILED", "Lỗi tải bình luận: " + e.getMessage());
        }
    }

    private String postReplyInternal(SocialChannelEntity ch, String token, String commentId, String message) {
        try {
            if (isThreads(ch.platform)) {
                Map<String, String> cForm = new LinkedHashMap<>();
                cForm.put("media_type", "TEXT");
                cForm.put("text", message);
                cForm.put("reply_to_id", commentId);
                cForm.put("access_token", token);
                JsonNode container = postForm(apiProps.threadsGraphV1() + "/" + enc(ch.externalId) + "/threads", cForm);
                String cid = container.path("id").asText("");
                if (cid.isBlank()) throw new IllegalStateException("Threads reply container failed");
                Map<String, String> pForm = new LinkedHashMap<>();
                pForm.put("creation_id", cid);
                pForm.put("access_token", token);
                JsonNode pub = postForm(apiProps.threadsGraphV1() + "/" + enc(ch.externalId) + "/threads_publish", pForm);
                return pub.path("id").asText("");
            }
            boolean isIg = isInstagram(ch.platform);
            String base = isIg ? metaPublisher.graphBaseFor(ch) : apiProps.fbGraphVersioned();
            String endpoint = isIg
                    ? base + "/" + enc(commentId) + "/replies"
                    : apiProps.fbGraphVersioned() + "/" + enc(commentId) + "/comments";
            Map<String, String> form = new LinkedHashMap<>();
            form.put("message", message);
            form.put("access_token", token);
            JsonNode res = postForm(endpoint, form);
            return res.path("id").asText("");
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "REPLY_COMMENT_FAILED", "Gửi trả lời thất bại: " + e.getMessage());
        }
    }

    private JsonNode postForm(String url, Map<String, String> params) throws Exception {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : params.entrySet()) {
            if (sb.length() > 0) sb.append('&');
            sb.append(enc(e.getKey())).append('=').append(enc(e.getValue()));
        }
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(18))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(sb.toString()))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode node = objectMapper.readTree(resp.body());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new IllegalStateException(node.path("error").path("message").asText("HTTP " + resp.statusCode()));
        }
        return node;
    }

    private String resolveTargetLink(SocialPostTargetEntity target) {
        if (target.utmUrl != null && !target.utmUrl.isBlank()) return target.utmUrl;
        SocialPostEntity post = postRepo.findById(target.socialPostId);
        return post != null && post.linkUrl != null ? post.linkUrl : "";
    }

    @SuppressWarnings("unchecked")
    private Set<String> loadRepliedIds(Map<String, Object> settings) {
        Set<String> out = new LinkedHashSet<>();
        Object raw = settings.get("_repliedCommentIds");
        if (raw instanceof List<?> list) {
            for (Object o : list) {
                if (o != null) out.add(o.toString());
            }
        }
        return out;
    }

    private static List<String> parseKeywords(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return Arrays.stream(raw.split("[,;\n]"))
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .filter(s -> !s.isBlank())
                .toList();
    }

    private static List<String> parseTemplates(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return Arrays.stream(raw.split("\n"))
                .map(String::trim)
                .filter(s -> !s.isBlank())
                .toList();
    }

    private static boolean matchesAnyKeyword(String msg, List<String> keywords) {
        if (msg == null || msg.isBlank()) return false;
        String lower = msg.toLowerCase(Locale.ROOT);
        for (String kw : keywords) {
            if (lower.contains(kw)) return true;
        }
        return false;
    }

    private static boolean isInstagram(String platform) {
        return platform != null && platform.toLowerCase(Locale.ROOT).contains("instagram");
    }

    private static boolean isThreads(String platform) {
        return platform != null && platform.toLowerCase(Locale.ROOT).contains("threads");
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }

    private static String enc(String v) {
        return URLEncoder.encode(v == null ? "" : v, StandardCharsets.UTF_8);
    }
}
