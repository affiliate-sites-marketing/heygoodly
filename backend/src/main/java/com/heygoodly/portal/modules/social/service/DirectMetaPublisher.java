package com.heygoodly.portal.modules.social.service;


import com.heygoodly.portal.common.config.ExternalApiProperties;
import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.modules.social.config.SocialApiProperties;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.enums.SocialChannelStatus;
import com.heygoodly.portal.modules.social.enums.SocialPlatform;
import com.heygoodly.portal.modules.social.enums.TikTokPostMode;
import com.heygoodly.portal.modules.social.enums.TikTokPrivacyLevel;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.jboss.logging.Logger;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Direct Meta Graph API v22.0 Publisher for Facebook Pages, FB-linked Instagram, and Instagram Standalone.
 * Supports text, single photo, multi-photo carousels, auto first comments, and post engagement insights.
 */
@ApplicationScoped
public class DirectMetaPublisher {

    private static final Logger LOG = Logger.getLogger(DirectMetaPublisher.class);

    private final SocialTokenCrypto crypto;
    private final DirectSocialAppService appService;
    private final SocialChannelRepository channelRepo;
    private final SocialApiProperties apiProps;
    private final ExternalApiProperties externalApiProps;
    private final ObjectMapper objectMapper;
    private final SocialImageNormalizer imageNormalizer;
    private final HttpClient httpClient;

    @Inject
    public DirectMetaPublisher(
            SocialTokenCrypto crypto,
            DirectSocialAppService appService,
            SocialChannelRepository channelRepo,
            SocialApiProperties apiProps,
            ExternalApiProperties externalApiProps,
            SocialImageNormalizer imageNormalizer,
            ObjectMapper objectMapper
    ) {
        this.crypto = crypto;
        this.appService = appService;
        this.channelRepo = channelRepo;
        this.apiProps = apiProps;
        this.externalApiProps = externalApiProps;
        this.imageNormalizer = imageNormalizer;
        this.objectMapper = objectMapper;
        this.httpClient = SharedHttpClient.defaultClient();
    }

    public boolean isDirectChannel(SocialChannelEntity ch) {
        if (ch == null || ch.platformSettings == null) return false;
        Object prov = ch.platformSettings.get("_provider");
        return DirectSocialOAuthService.PROVIDER_DIRECT_META.equals(prov);
    }

    public String decryptChannelToken(SocialChannelEntity ch) {
        if (ch == null || ch.platformSettings == null) return "";
        Object enc = ch.platformSettings.get("_encToken");
        return enc != null ? crypto.decrypt(enc.toString()) : "";
    }

    public String graphBaseFor(SocialChannelEntity ch) {
        boolean isStandalone = ch != null && ch.platformSettings != null
                && Boolean.TRUE.equals(ch.platformSettings.get("_igStandalone"));
        return isStandalone ? apiProps.igGraphVersioned() : apiProps.fbGraphVersioned();
    }

    public PostizClient.PublishResult publishPost(
            SocialChannelEntity ch,
            String caption,
            String firstComment,
            List<String> mediaUrls
    ) {
        String token = decryptChannelToken(ch);
        if (token.isBlank()) {
            return new PostizClient.PublishResult(false, 401, null, null, "Channel access token missing — please reconnect.", true);
        }
        String plat = ch.platform != null ? ch.platform.toLowerCase() : "facebook";
        List<String> publicImages = (mediaUrls == null ? List.<String>of() : mediaUrls).stream()
                .filter(u -> u != null && (u.startsWith("http://") || u.startsWith("https://")))
                .limit(10)
                .toList();

        try {
            if (plat.contains("instagram")) {
                String preflightErr = validatePublicHttpsMedia("Instagram", publicImages);
                if (preflightErr != null) {
                    return new PostizClient.PublishResult(false, 400, null, null, preflightErr, false);
                }
                return publishInstagram(ch, token, caption, firstComment, publicImages);
            }
            if (plat.contains("threads")) {
                if (!publicImages.isEmpty()) {
                    String preflightErr = validatePublicHttpsMedia("Threads", publicImages);
                    if (preflightErr != null) {
                        return new PostizClient.PublishResult(false, 400, null, null, preflightErr, false);
                    }
                }
                return publishThreads(ch, token, caption, firstComment, publicImages);
            }
            if (plat.contains("tiktok")) {
                String preflightErr = validatePublicHttpsMedia("TikTok", publicImages);
                if (preflightErr != null) {
                    return new PostizClient.PublishResult(false, 400, null, null, preflightErr, false);
                }
                return publishTikTok(ch, token, caption, publicImages);
            }
            if ("x".equals(plat) || plat.contains("twitter")) {
                return publishX(ch, token, caption, firstComment, publicImages);
            }
            if (plat.contains("pinterest")) {
                return publishPinterest(ch, token, caption, firstComment, publicImages);
            }
            return publishFacebookPage(ch, token, caption, firstComment, publicImages);
        } catch (Exception e) {
            String msg = e.getMessage() != null ? e.getMessage() : "Meta API error";
            boolean expired = msg.toLowerCase().contains("expired") || msg.contains("OAuthException") || msg.contains("190");
            return new PostizClient.PublishResult(false, 400, null, null, msg, expired);
        }
    }

    private PostizClient.PublishResult publishFacebookPage(
            SocialChannelEntity ch, String token, String caption, String firstComment, List<String> images
    ) throws Exception {
        String pageId = ch.externalId;
        String postId;

        if (images.isEmpty()) {
            Map<String, String> form = new LinkedHashMap<>();
            form.put("message", caption != null ? caption : "");
            form.put("access_token", token);
            JsonNode res = postForm(apiProps.fbGraphVersioned() + "/" + enc(pageId) + "/feed", form);
            postId = res.path("id").asText("");
        } else if (images.size() == 1) {
            JsonNode res = uploadFacebookPhoto(pageId, images.get(0), caption != null ? caption : "", true, token);
            postId = res.path("post_id").asText(res.path("id").asText(""));
        } else {
            List<String> fbids = new ArrayList<>();
            for (String imgUrl : images) {
                JsonNode upRes = uploadFacebookPhoto(pageId, imgUrl, "", false, token);
                String id = upRes.path("id").asText("");
                if (!id.isBlank()) fbids.add(id);
            }
            Map<String, String> feedForm = new LinkedHashMap<>();
            feedForm.put("message", caption != null ? caption : "");
            for (int i = 0; i < fbids.size(); i++) {
                feedForm.put("attached_media[" + i + "]", "{\"media_fbid\":\"" + fbids.get(i) + "\"}");
            }
            feedForm.put("access_token", token);
            JsonNode res = postForm(apiProps.fbGraphVersioned() + "/" + enc(pageId) + "/feed", feedForm);
            postId = res.path("id").asText("");
        }

        if (postId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "Facebook did not return post ID", false);
        }

        if (firstComment != null && !firstComment.isBlank()) {
            try {
                Map<String, String> cmtForm = new LinkedHashMap<>();
                cmtForm.put("message", firstComment.trim());
                cmtForm.put("access_token", token);
                postForm(apiProps.fbGraphVersioned() + "/" + enc(postId) + "/comments", cmtForm);
            } catch (Exception e) {
                LOG.warnf("Auto first comment failed on FB post %s: %s", postId, e.getMessage());
            }
        }

        String releaseUrl = externalApiProps.clean(externalApiProps.facebookPublicBase()) + "/" + postId;
        return new PostizClient.PublishResult(true, 200, postId, releaseUrl, null, false);
    }

    private PostizClient.PublishResult publishInstagram(
            SocialChannelEntity ch, String token, String caption, String firstComment, List<String> images
    ) throws Exception {
        if (images.isEmpty()) {
            return new PostizClient.PublishResult(false, 400, null, null,
                    "Instagram yêu cầu ít nhất 1 ảnh công khai (HTTPS).", false);
        }
        // Smart Fit/Pad out-of-ratio or WEBP images to 1080x1080 JPEG so Instagram Graph API never rejects them
        List<String> igImages = images.stream()
                .map(imageNormalizer::ensureInstagramReadyUrl)
                .toList();
        String base = graphBaseFor(ch);
        String igId = ch.externalId;
        String creationId;

        if (igImages.size() == 1) {
            Map<String, String> cForm = new LinkedHashMap<>();
            cForm.put("image_url", igImages.get(0));
            cForm.put("caption", caption != null ? caption : "");
            cForm.put("access_token", token);
            JsonNode cRes = postForm(base + "/" + enc(igId) + "/media", cForm);
            creationId = cRes.path("id").asText("");
        } else {
            List<String> childIds = new ArrayList<>();
            for (String img : igImages) {
                Map<String, String> itemForm = new LinkedHashMap<>();
                itemForm.put("image_url", img);
                itemForm.put("is_carousel_item", "true");
                itemForm.put("access_token", token);
                JsonNode itemRes = postForm(base + "/" + enc(igId) + "/media", itemForm);
                String cid = itemRes.path("id").asText("");
                if (!cid.isBlank()) childIds.add(cid);
            }
            Map<String, String> carForm = new LinkedHashMap<>();
            carForm.put("media_type", "CAROUSEL");
            carForm.put("children", String.join(",", childIds));
            carForm.put("caption", caption != null ? caption : "");
            carForm.put("access_token", token);
            JsonNode carRes = postForm(base + "/" + enc(igId) + "/media", carForm);
            creationId = carRes.path("id").asText("");
        }

        if (creationId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "Instagram did not return media container ID", false);
        }

        Map<String, String> pubForm = new LinkedHashMap<>();
        pubForm.put("creation_id", creationId);
        pubForm.put("access_token", token);
        JsonNode pubRes = postForm(base + "/" + enc(igId) + "/media_publish", pubForm);
        String mediaId = pubRes.path("id").asText("");
        if (mediaId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "Instagram media_publish failed", false);
        }

        if (firstComment != null && !firstComment.isBlank()) {
            try {
                Map<String, String> cmtForm = new LinkedHashMap<>();
                cmtForm.put("message", firstComment.trim());
                cmtForm.put("access_token", token);
                postForm(base + "/" + enc(mediaId) + "/comments", cmtForm);
            } catch (Exception e) {
                LOG.warnf("Auto first comment failed on IG media %s: %s", mediaId, e.getMessage());
            }
        }

        String permalink = null;
        try {
            JsonNode info = getJson(base + "/" + enc(mediaId) + "?fields=permalink&access_token=" + enc(token));
            String pl = info.path("permalink").asText("");
            if (!pl.isBlank()) permalink = pl;
        } catch (Exception ignored) {}

        return new PostizClient.PublishResult(true, 200, mediaId, permalink, null, false);
    }

    private PostizClient.PublishResult publishThreads(
            SocialChannelEntity ch, String token, String caption, String firstComment, List<String> images
    ) throws Exception {
        String userId = ch.externalId;
        String creationId;

        if (images.isEmpty()) {
            Map<String, String> cForm = new LinkedHashMap<>();
            cForm.put("media_type", "TEXT");
            cForm.put("text", caption != null ? caption : "");
            cForm.put("access_token", token);
            JsonNode cRes = postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads", cForm);
            creationId = cRes.path("id").asText("");
        } else if (images.size() == 1) {
            Map<String, String> cForm = new LinkedHashMap<>();
            cForm.put("media_type", "IMAGE");
            cForm.put("image_url", images.get(0));
            cForm.put("text", caption != null ? caption : "");
            cForm.put("access_token", token);
            JsonNode cRes = postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads", cForm);
            creationId = cRes.path("id").asText("");
        } else {
            List<String> childIds = new ArrayList<>();
            for (String img : images) {
                Map<String, String> itemForm = new LinkedHashMap<>();
                itemForm.put("media_type", "IMAGE");
                itemForm.put("image_url", img);
                itemForm.put("is_carousel_item", "true");
                itemForm.put("access_token", token);
                JsonNode itemRes = postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads", itemForm);
                String cid = itemRes.path("id").asText("");
                if (!cid.isBlank()) childIds.add(cid);
            }
            Map<String, String> carForm = new LinkedHashMap<>();
            carForm.put("media_type", "CAROUSEL");
            carForm.put("children", String.join(",", childIds));
            carForm.put("text", caption != null ? caption : "");
            carForm.put("access_token", token);
            JsonNode carRes = postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads", carForm);
            creationId = carRes.path("id").asText("");
        }

        if (creationId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "Threads did not return container ID", false);
        }
        // Wait briefly for Threads image/carousel container to reach FINISHED status before publishing
        if (!images.isEmpty()) {
            for (int i = 0; i < 6; i++) {
                try {
                    Thread.sleep(1500L);
                    JsonNode st = getJson(apiProps.threadsGraphV1() + "/" + enc(creationId)
                            + "?fields=status&access_token=" + enc(token));
                    String status = st.path("status").asText("");
                    if ("FINISHED".equalsIgnoreCase(status) || "PUBLISHED".equalsIgnoreCase(status) || "ERROR".equalsIgnoreCase(status)) {
                        break;
                    }
                } catch (Exception ignored) {
                    break;
                }
            }
        }
        Map<String, String> pubForm = new LinkedHashMap<>();
        pubForm.put("creation_id", creationId);
        pubForm.put("access_token", token);
        JsonNode pubRes = postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads_publish", pubForm);
        String threadId = pubRes.path("id").asText("");
        if (threadId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "Threads publish failed", false);
        }

        if (firstComment != null && !firstComment.isBlank()) {
            try {
                Map<String, String> repForm = new LinkedHashMap<>();
                repForm.put("media_type", "TEXT");
                repForm.put("text", firstComment.trim());
                repForm.put("reply_to_id", threadId);
                repForm.put("access_token", token);
                JsonNode repContainer = postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads", repForm);
                String repCid = repContainer.path("id").asText("");
                if (!repCid.isBlank()) {
                    Map<String, String> pubRep = new LinkedHashMap<>();
                    pubRep.put("creation_id", repCid);
                    pubRep.put("access_token", token);
                    postForm(apiProps.threadsGraphV1() + "/" + enc(userId) + "/threads_publish", pubRep);
                }
            } catch (Exception e) {
                LOG.warnf("Auto first reply failed on Threads %s: %s", threadId, e.getMessage());
            }
        }

        String permalink = null;
        try {
            JsonNode info = getJson(apiProps.threadsGraphV1() + "/" + enc(threadId) + "?fields=permalink&access_token=" + enc(token));
            String pl = info.path("permalink").asText("");
            if (!pl.isBlank()) permalink = pl;
        } catch (Exception ignored) {}

        return new PostizClient.PublishResult(true, 200, threadId, permalink, null, false);
    }

    private String validatePublicHttpsMedia(String platformLabel, List<String> mediaUrls) {
        if (mediaUrls == null || mediaUrls.isEmpty()) return null;
        for (String raw : mediaUrls) {
            String low = raw == null ? "" : raw.trim().toLowerCase(java.util.Locale.ROOT);
            if (!low.startsWith("https://")
                    || low.contains("://localhost")
                    || low.contains("://127.0.0.1")
                    || low.contains("host.docker.internal")
                    || low.contains("://10.")
                    || low.contains("://192.168.")) {
                return "[Nguyên nhân] " + platformLabel + " yêu cầu URL ảnh/video HTTPS công khai (không hỗ trợ link localhost/nội bộ: " + raw + ").\n"
                        + "[Cách khắc phục] Sử dụng ảnh HTTPS công khai (Stock / CDN) hoặc deploy website lên domain HTTPS thật trên VPS.";
            }
        }
        return null;
    }

    private PostizClient.PublishResult publishTikTok(
            SocialChannelEntity ch, String token, String caption, List<String> mediaUrls
    ) throws Exception {
        if (mediaUrls.isEmpty()) {
            return new PostizClient.PublishResult(false, 400, null, null,
                    "TikTok yêu cầu ít nhất 1 ảnh công khai (HTTPS) hoặc Video (.mp4).", false);
        }
        String first = mediaUrls.get(0);
        boolean isVideo = first.toLowerCase(java.util.Locale.ROOT).contains(".mp4")
                || first.toLowerCase(java.util.Locale.ROOT).contains(".mov");
        String titleText = caption != null && caption.length() > 140 ? caption.substring(0, 137) + "..." : (caption != null ? caption : "");

        TikTokPrivacyLevel privacyEnum = ch.platformSettings != null
                ? TikTokPrivacyLevel.fromOrDefault(ch.platformSettings.get("tiktokPrivacyLevel"), TikTokPrivacyLevel.SELF_ONLY)
                : TikTokPrivacyLevel.SELF_ONLY;
        TikTokPostMode postModeEnum = ch.platformSettings != null
                ? TikTokPostMode.fromOrDefault(ch.platformSettings.get("tiktokPostMode"), TikTokPostMode.DIRECT_POST)
                : TikTokPostMode.DIRECT_POST;
        String privacyLevel = privacyEnum.name();
        String postMode = postModeEnum.name();

        Map<String, Object> payload = new LinkedHashMap<>();
        String endpoint;
        if (isVideo) {
            endpoint = postModeEnum == TikTokPostMode.MEDIA_UPLOAD
                    ? apiProps.tiktokApi() + "/post/publish/inbox/video/init/"
                    : apiProps.tiktokApi() + "/post/publish/video/init/";
            if (postModeEnum != TikTokPostMode.MEDIA_UPLOAD) {
                payload.put("post_info", Map.of(
                        "title", titleText,
                        "privacy_level", privacyLevel,
                        "disable_duet", false,
                        "disable_comment", false,
                        "disable_stitch", false
                ));
            }
            payload.put("source_info", Map.of(
                    "source", "PULL_FROM_URL",
                    "video_url", first
            ));
        } else {
            endpoint = apiProps.tiktokApi() + "/post/publish/content/init/";
            payload.put("post_info", Map.of(
                    "title", titleText,
                    "description", caption != null ? caption : "",
                    "privacy_level", privacyLevel,
                    "disable_comment", false
            ));
            payload.put("source_info", Map.of(
                    "source", "PULL_FROM_URL",
                    "photo_cover_index", 0,
                    "photo_images", mediaUrls
            ));
            payload.put("post_mode", postMode);
            payload.put("media_type", "PHOTO");
        }

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .timeout(Duration.ofSeconds(25))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "application/json; charset=UTF-8")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        String errCode = root.path("error").path("code").asText("ok");
        if (resp.statusCode() >= 400 || (!"ok".equalsIgnoreCase(errCode) && !errCode.isBlank())) {
            String rawMsg = root.path("error").path("message").asText("TikTok HTTP " + resp.statusCode());
            String errLow = (errCode + " " + rawMsg).toLowerCase(java.util.Locale.ROOT);
            String friendly = rawMsg;
            if (errLow.contains("unaudited_client_can_only_post_to_private_accounts")) {
                friendly = "[Nguyên nhân] App TikTok chưa qua kiểm duyệt (Audit) nên chỉ hỗ trợ đăng chế độ Chỉ mình tôi (SELF_ONLY).\n[Cách khắc phục] Vào Kết nối MXH → Cấu hình kênh TikTok → chọn 'Chỉ mình tôi (An toàn)' hoặc 'Gửi vào Nháp TikTok'.";
            } else if (errLow.contains("url_ownership_unverified")) {
                friendly = "[Nguyên nhân] Tên miền chứa ảnh/video chưa được xác minh trong TikTok Developers.\n[Cách khắc phục] Xác minh domain website HTTPS trong TikTok Developers → Content Posting API.";
            } else if (errLow.contains("spam_risk")) {
                friendly = "[Nguyên nhân] TikTok tạm giới hạn do tần suất đăng quá dày.\n[Cách khắc phục] Giãn cách giờ đăng tối thiểu 30–60 phút giữa các bài.";
            }
            boolean expired = resp.statusCode() == 401 || errLow.contains("token");
            return new PostizClient.PublishResult(false, resp.statusCode(), null, null, friendly, expired);
        }
        String publishId = root.path("data").path("publish_id").asText("");
        return new PostizClient.PublishResult(true, 200, publishId, null, null, false);
    }

    private PostizClient.PublishResult publishX(
            SocialChannelEntity ch, String token, String caption, String firstComment, List<String> images
    ) throws Exception {
        String activeToken = refreshXTokenIfStale(ch, token);
        String text = caption != null ? caption.trim() : "";
        if (text.length() > 280) {
            text = text.substring(0, 277) + "...";
        }

        List<String> mediaIds = new ArrayList<>();
        if (images != null && !images.isEmpty()) {
            for (String imgUrl : images.stream().limit(4).toList()) {
                String mid = uploadImageToX(activeToken, imgUrl);
                if (!mid.isBlank()) mediaIds.add(mid);
            }
        }

        Map<String, Object> tweetBody = new LinkedHashMap<>();
        tweetBody.put("text", text);
        if (!mediaIds.isEmpty()) {
            tweetBody.put("media", Map.of("media_ids", mediaIds));
        }

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.xApi() + "/tweets"))
                .timeout(Duration.ofSeconds(20))
                .header("Authorization", "Bearer " + activeToken)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(tweetBody)))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            String err = root.path("detail").asText(root.path("title").asText("X API error HTTP " + resp.statusCode()));
            return new PostizClient.PublishResult(false, resp.statusCode(), null, null, err, resp.statusCode() == 401);
        }
        String tweetId = root.path("data").path("id").asText("");
        if (tweetId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "X did not return tweet ID", false);
        }

        if (firstComment != null && !firstComment.isBlank()) {
            try {
                String replyText = firstComment.trim();
                if (replyText.length() > 280) replyText = replyText.substring(0, 277) + "...";
                Map<String, Object> replyBody = new LinkedHashMap<>();
                replyBody.put("text", replyText);
                replyBody.put("reply", Map.of("in_reply_to_tweet_id", tweetId));
                HttpRequest rReq = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.xApi() + "/tweets"))
                        .timeout(Duration.ofSeconds(15))
                        .header("Authorization", "Bearer " + activeToken)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(replyBody)))
                        .build();
                httpClient.send(rReq, HttpResponse.BodyHandlers.ofString());
            } catch (Exception e) {
                LOG.debugf("X first reply skipped for %s: %s", tweetId, e.getMessage());
            }
        }
        String handle = ch.handle != null ? ch.handle.replace("@", "") : "i";
        return new PostizClient.PublishResult(true, 200, tweetId, externalApiProps.clean(externalApiProps.xPublicBase()) + "/" + handle + "/status/" + tweetId, null, false);
    }

    private String uploadImageToX(String bearerToken, String imageUrl) {
        try {
            HttpRequest imgReq = HttpRequest.newBuilder()
                    .uri(URI.create(imageUrl))
                    .timeout(Duration.ofSeconds(15))
                    .GET()
                    .build();
            HttpResponse<byte[]> imgResp = httpClient.send(imgReq, HttpResponse.BodyHandlers.ofByteArray());
            if (imgResp.statusCode() < 200 || imgResp.statusCode() >= 300 || imgResp.body() == null || imgResp.body().length == 0) {
                return "";
            }
            String mime = imgResp.headers().firstValue("Content-Type").orElse("image/jpeg").split(";")[0].trim();
            if (!mime.startsWith("image/")) mime = "image/jpeg";
            String b64 = Base64.getEncoder().encodeToString(imgResp.body());
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("media", b64);
            payload.put("media_category", "tweet_image");
            payload.put("media_type", mime);
            HttpRequest upReq = HttpRequest.newBuilder()
                    .uri(URI.create(apiProps.xApi() + "/media/upload"))
                    .timeout(Duration.ofSeconds(25))
                    .header("Authorization", "Bearer " + bearerToken)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();
            HttpResponse<String> upResp = httpClient.send(upReq, HttpResponse.BodyHandlers.ofString());
            if (upResp.statusCode() >= 200 && upResp.statusCode() < 300) {
                JsonNode n = objectMapper.readTree(upResp.body());
                return n.path("data").path("id").asText(n.path("media_id_string").asText(""));
            }
        } catch (Exception e) {
            LOG.debugf("X media upload skipped (%s): %s", imageUrl, e.getMessage());
        }
        return "";
    }

    private PostizClient.PublishResult publishPinterest(
            SocialChannelEntity ch, String token, String caption, String firstComment, List<String> images
    ) throws Exception {
        if (images.isEmpty()) {
            return new PostizClient.PublishResult(false, 400, null, null,
                    "Pinterest yêu cầu ít nhất 1 ảnh công khai (HTTPS).", false);
        }
        String boardId = ch.platformSettings != null && ch.platformSettings.get("_pinterestBoardId") != null
                ? ch.platformSettings.get("_pinterestBoardId").toString()
                : "";
        if (boardId.isBlank()) {
            HttpRequest bReq = HttpRequest.newBuilder()
                    .uri(URI.create(apiProps.pinterestApi() + "/boards?page_size=5"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + token)
                    .GET()
                    .build();
            JsonNode items = objectMapper.readTree(httpClient.send(bReq, HttpResponse.BodyHandlers.ofString()).body()).path("items");
            if (items.isArray() && !items.isEmpty()) {
                boardId = items.get(0).path("id").asText("");
            }
        }
        if (boardId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null,
                    "Không tìm thấy Pinterest Board nào — hãy tạo ít nhất 1 Board trên Pinterest rồi kết nối lại.", false);
        }

        String rawText = caption != null ? caption.trim() : "";
        String firstLine = rawText.contains("\n") ? rawText.substring(0, rawText.indexOf('\n')).trim() : rawText;
        String pinTitle = firstLine.length() > 100 ? firstLine.substring(0, 97) + "..." : firstLine;
        String pinDesc = rawText.length() > 500 ? rawText.substring(0, 497) + "..." : rawText;

        String pinLink = extractFirstHttpUrl(firstComment);
        if (pinLink.isBlank()) pinLink = extractFirstHttpUrl(caption);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("board_id", boardId);
        if (!pinTitle.isBlank()) body.put("title", pinTitle);
        if (!pinDesc.isBlank()) body.put("description", pinDesc);
        if (!pinLink.isBlank()) body.put("link", pinLink);
        body.put("media_source", Map.of("source_type", "image_url", "url", images.get(0)));

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.pinterestApi() + "/pins"))
                .timeout(Duration.ofSeconds(25))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            String err = root.path("message").asText("Pinterest API error HTTP " + resp.statusCode());
            return new PostizClient.PublishResult(false, resp.statusCode(), null, null, err, resp.statusCode() == 401);
        }
        String pinId = root.path("id").asText("");
        return new PostizClient.PublishResult(true, 200, pinId,
                pinId.isBlank() ? null : externalApiProps.clean(externalApiProps.pinterestPublicBase()) + "/pin/" + pinId + "/", null, false);
    }

    private String refreshXTokenIfStale(SocialChannelEntity ch, String currentToken) {
        if (ch.platformSettings == null) return currentToken;
        Object rawUpdated = ch.platformSettings.get("_tokenUpdatedAt");
        boolean stale = true;
        if (rawUpdated != null) {
            try {
                stale = Instant.parse(rawUpdated.toString()).isBefore(Instant.now().minus(Duration.ofMinutes(90)));
            } catch (Exception ignored) {}
        }
        if (!stale) return currentToken;
        String refreshed = refreshBasicOAuth2Token(ch, apiProps.xApi() + "/oauth2/token");
        return !refreshed.isBlank() ? refreshed : currentToken;
    }

    private String refreshBasicOAuth2Token(SocialChannelEntity ch, String tokenEndpoint) {
        try {
            Object encRef = ch.platformSettings != null ? ch.platformSettings.get("_encRefreshToken") : null;
            Object appIdObj = ch.platformSettings != null ? ch.platformSettings.get("_directAppId") : null;
            if (encRef == null || appIdObj == null) return "";
            String refreshTok = crypto.decrypt(encRef.toString());
            DirectSocialAppService.StoredDirectApp app = appService.findById(appIdObj.toString()).orElse(null);
            if (refreshTok.isBlank() || app == null) return "";
            String secret = appService.decryptSecret(app);
            String basicAuth = Base64.getEncoder().encodeToString((app.appId() + ":" + secret).getBytes(StandardCharsets.UTF_8));
            String form = "grant_type=refresh_token&refresh_token=" + enc(refreshTok) + "&client_id=" + enc(app.appId());
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(tokenEndpoint))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("Authorization", "Basic " + basicAuth)
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            JsonNode res = objectMapper.readTree(resp.body());
            String nextTok = res.path("access_token").asText("");
            String nextRef = res.path("refresh_token").asText("");
            if (!nextTok.isBlank()) {
                saveRefreshedToken(ch, nextTok, nextRef, Instant.now());
                return nextTok;
            }
        } catch (Exception e) {
            LOG.debugf("OAuth2 refresh skipped for channel %d: %s", ch.id, e.getMessage());
        }
        return "";
    }

    private static String extractFirstHttpUrl(String text) {
        if (text == null || text.isBlank()) return "";
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("https?://\\S+").matcher(text);
        return m.find() ? m.group().replaceAll("[),.;!?]+$", "") : "";
    }

    /**
     * Scheduled every 12h: refreshes expiring long-lived tokens for IG Standalone, Threads, and TikTok.
     */
    @Transactional
    public void refreshExpiringDirectTokens() {
        List<SocialChannelEntity> channels = channelRepo.listAll();
        Instant now = Instant.now();
        for (SocialChannelEntity ch : channels) {
            if (!ch.active || !SocialChannelStatus.ACTIVE.matches(ch.status) || !isDirectChannel(ch)) continue;
            String plat = ch.platform != null ? ch.platform.toLowerCase() : "";
            String token = decryptChannelToken(ch);
            if (token.isBlank()) continue;

            try {
                boolean isIgStandalone = "instagram-standalone".equals(plat)
                        || (plat.contains("instagram") && Boolean.TRUE.equals(ch.platformSettings.get("_igStandalone")));
                if (isIgStandalone && needsRefresh(ch.platformSettings, 40)) {
                    JsonNode res = getJson(apiProps.instagramGraphUrl() + "/refresh_access_token?grant_type=ig_refresh_token&access_token=" + enc(token));
                    String nextTok = res.path("access_token").asText("");
                    if (!nextTok.isBlank()) saveRefreshedToken(ch, nextTok, null, now);
                } else if ("threads".equals(plat) && needsRefresh(ch.platformSettings, 40)) {
                    JsonNode res = getJson(apiProps.threadsGraphUrl() + "/refresh_access_token?grant_type=th_refresh_token&access_token=" + enc(token));
                    String nextTok = res.path("access_token").asText("");
                    if (!nextTok.isBlank()) saveRefreshedToken(ch, nextTok, null, now);
                } else if ("tiktok".equals(plat)) {
                    Object encRef = ch.platformSettings.get("_encRefreshToken");
                    Object appIdObj = ch.platformSettings.get("_directAppId");
                    if (encRef != null && appIdObj != null) {
                        String refreshTok = crypto.decrypt(encRef.toString());
                        DirectSocialAppService.StoredDirectApp app = appService.findById(appIdObj.toString()).orElse(null);
                        if (!refreshTok.isBlank() && app != null) {
                            Map<String, String> form = new LinkedHashMap<>();
                            form.put("client_key", app.appId());
                            form.put("client_secret", appService.decryptSecret(app));
                            form.put("grant_type", "refresh_token");
                            form.put("refresh_token", refreshTok);
                            JsonNode res = postForm(apiProps.tiktokApi() + "/oauth/token/", form);
                            String nextTok = res.path("access_token").asText("");
                            String nextRef = res.path("refresh_token").asText("");
                            if (!nextTok.isBlank()) saveRefreshedToken(ch, nextTok, nextRef, now);
                        }
                    }
                } else if ("x".equals(plat) || plat.contains("twitter")) {
                    refreshBasicOAuth2Token(ch, apiProps.xApi() + "/oauth2/token");
                } else if (plat.contains("pinterest") && needsRefresh(ch.platformSettings, 20)) {
                    refreshBasicOAuth2Token(ch, apiProps.pinterestApi() + "/oauth/token");
                }
            } catch (Exception e) {
                LOG.debugf("Token refresh skipped for channel %d (%s): %s", ch.id, plat, e.getMessage());
            }
        }
    }

    private boolean needsRefresh(Map<String, Object> settings, long daysThreshold) {
        Object raw = settings != null ? settings.get("_tokenUpdatedAt") : null;
        if (raw == null) return true;
        try {
            Instant updated = Instant.parse(raw.toString());
            return updated.isBefore(Instant.now().minus(Duration.ofDays(daysThreshold)));
        } catch (Exception e) {
            return true;
        }
    }

    private void saveRefreshedToken(SocialChannelEntity ch, String newAccessToken, String newRefreshToken, Instant now) {
        Map<String, Object> next = new LinkedHashMap<>(ch.platformSettings);
        next.put("_encToken", crypto.encrypt(newAccessToken));
        if (newRefreshToken != null && !newRefreshToken.isBlank()) {
            next.put("_encRefreshToken", crypto.encrypt(newRefreshToken));
        }
        next.put("_tokenUpdatedAt", now.toString());
        ch.platformSettings = next;
    }

    @Transactional
    public Map<String, Object> testChannelConnection(SocialChannelEntity ch) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("channelId", ch.id);
        out.put("platform", ch.platform);
        String token = decryptChannelToken(ch);
        if (token.isBlank()) {
            out.put("ok", false);
            out.put("message", "Không tìm thấy Access Token — vui lòng kết nối lại kênh.");
            return out;
        }
        String plat = ch.platform != null ? ch.platform.toLowerCase() : "facebook";
        try {
            if (plat.contains("instagram")) {
                String base = graphBaseFor(ch);
                String target = base.equals(apiProps.igGraphVersioned()) ? "me" : enc(ch.externalId);
                JsonNode n = getJson(base + "/" + target + "?fields=id,username,name&access_token=" + enc(token));
                if (n.has("error")) throw new IllegalStateException(n.path("error").path("message").asText("Token lỗi"));
                out.put("ok", true);
                out.put("account", n.path("username").asText(n.path("name").asText(ch.name)));
                out.put("message", "Token Instagram đang hoạt động tốt!");
            } else if (plat.contains("threads")) {
                JsonNode n = getJson(apiProps.threadsGraphV1() + "/me?fields=id,username&access_token=" + enc(token));
                if (n.has("error")) throw new IllegalStateException(n.path("error").path("message").asText("Token lỗi"));
                out.put("ok", true);
                out.put("account", "@" + n.path("username").asText(ch.name));
                out.put("message", "Token Threads đang hoạt động tốt!");
            } else if (plat.contains("tiktok")) {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.tiktokApi() + "/user/info/?fields=open_id,display_name,username"))
                        .timeout(Duration.ofSeconds(12))
                        .header("Authorization", "Bearer " + token)
                        .GET().build();
                JsonNode n = objectMapper.readTree(httpClient.send(req, HttpResponse.BodyHandlers.ofString()).body());
                String code = n.path("error").path("code").asText("ok");
                if (!"ok".equalsIgnoreCase(code) && !code.isBlank()) {
                    throw new IllegalStateException(n.path("error").path("message").asText("TikTok token lỗi"));
                }
                out.put("ok", true);
                out.put("account", n.path("data").path("user").path("display_name").asText(ch.name));
                out.put("message", "Token TikTok đang hoạt động tốt!");
            } else if ("x".equals(plat) || plat.contains("twitter")) {
                String activeTok = refreshXTokenIfStale(ch, token);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.xApi() + "/users/me?user.fields=username,name"))
                        .timeout(Duration.ofSeconds(12))
                        .header("Authorization", "Bearer " + activeTok)
                        .GET().build();
                HttpResponse<String> r = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                JsonNode n = objectMapper.readTree(r.body());
                if (r.statusCode() < 200 || r.statusCode() >= 300) {
                    throw new IllegalStateException(n.path("detail").asText("X HTTP " + r.statusCode()));
                }
                out.put("ok", true);
                out.put("account", "@" + n.path("data").path("username").asText(ch.name));
                out.put("message", "Token X (Twitter) đang hoạt động tốt!");
            } else if (plat.contains("pinterest")) {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.pinterestApi() + "/user_account"))
                        .timeout(Duration.ofSeconds(12))
                        .header("Authorization", "Bearer " + token)
                        .GET().build();
                HttpResponse<String> r = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                JsonNode n = objectMapper.readTree(r.body());
                if (r.statusCode() < 200 || r.statusCode() >= 300) {
                    throw new IllegalStateException(n.path("message").asText("Pinterest HTTP " + r.statusCode()));
                }
                out.put("ok", true);
                out.put("account", "@" + n.path("username").asText(ch.name));
                out.put("message", "Token Pinterest đang hoạt động tốt!");
            } else {
                JsonNode n = getJson(apiProps.fbGraphVersioned() + "/" + enc(ch.externalId) + "?fields=id,name&access_token=" + enc(token));
                if (n.has("error")) throw new IllegalStateException(n.path("error").path("message").asText("Token lỗi"));
                out.put("ok", true);
                out.put("account", n.path("name").asText(ch.name));
                out.put("message", "Page Token Facebook đang hoạt động tốt (vĩnh viễn)!");
            }
        } catch (Exception e) {
            out.put("ok", false);
            out.put("message", e.getMessage() != null ? e.getMessage() : "Token hết hạn hoặc không hợp lệ.");
        }
        return out;
    }

    public Map<String, Long> fetchPostInsights(SocialChannelEntity ch, String externalPostId) {
        Map<String, Long> metrics = new LinkedHashMap<>();
        if (!isDirectChannel(ch) || externalPostId == null || externalPostId.isBlank()) return metrics;
        String token = decryptChannelToken(ch);
        if (token.isBlank()) return metrics;
        try {
            String plat = ch.platform != null ? ch.platform.toLowerCase() : "facebook";
            if (plat.contains("instagram")) {
                String base = graphBaseFor(ch);
                JsonNode n = getJson(base + "/" + enc(externalPostId) + "?fields=like_count,comments_count&access_token=" + enc(token));
                metrics.put("likes", n.path("like_count").asLong(0L));
                metrics.put("comments", n.path("comments_count").asLong(0L));
            } else if (plat.contains("threads")) {
                JsonNode n = getJson(apiProps.threadsGraphV1() + "/" + enc(externalPostId)
                        + "/insights?metric=views,likes,replies,reposts,quotes&access_token=" + enc(token));
                JsonNode data = n.path("data");
                if (data.isArray()) {
                    for (JsonNode item : data) {
                        String mName = item.path("name").asText("");
                        long val = item.path("values").isArray() && !item.path("values").isEmpty()
                                ? item.path("values").get(0).path("value").asLong(0L)
                                : item.path("total_value").path("value").asLong(0L);
                        switch (mName) {
                            case "views" -> metrics.put("views", val);
                            case "likes" -> metrics.put("likes", val);
                            case "replies" -> metrics.put("comments", val);
                            case "reposts", "quotes" -> metrics.merge("shares", val, Long::sum);
                            default -> {}
                        }
                    }
                }
            } else if (plat.contains("tiktok")) {
                String payload = objectMapper.writeValueAsString(Map.of("filters", Map.of("video_ids", List.of(externalPostId))));
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.tiktokApi() + "/video/query/?fields=id,like_count,comment_count,share_count,view_count"))
                        .timeout(Duration.ofSeconds(15))
                        .header("Authorization", "Bearer " + token)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(payload))
                        .build();
                JsonNode vids = objectMapper.readTree(httpClient.send(req, HttpResponse.BodyHandlers.ofString()).body())
                        .path("data").path("videos");
                if (vids.isArray() && !vids.isEmpty()) {
                    JsonNode v = vids.get(0);
                    metrics.put("views", v.path("view_count").asLong(0L));
                    metrics.put("likes", v.path("like_count").asLong(0L));
                    metrics.put("comments", v.path("comment_count").asLong(0L));
                    metrics.put("shares", v.path("share_count").asLong(0L));
                }
            } else if ("x".equals(plat) || plat.contains("twitter")) {
                String activeTok = refreshXTokenIfStale(ch, token);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.xApi() + "/tweets/" + enc(externalPostId) + "?tweet.fields=public_metrics"))
                        .timeout(Duration.ofSeconds(12))
                        .header("Authorization", "Bearer " + activeTok)
                        .GET().build();
                HttpResponse<String> r = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (r.statusCode() >= 200 && r.statusCode() < 300) {
                    JsonNode pm = objectMapper.readTree(r.body()).path("data").path("public_metrics");
                    metrics.put("likes", pm.path("like_count").asLong(0L));
                    metrics.put("comments", pm.path("reply_count").asLong(0L));
                    metrics.put("shares", pm.path("retweet_count").asLong(0L) + pm.path("quote_count").asLong(0L));
                    metrics.put("views", pm.path("impression_count").asLong(0L));
                }
            } else if (plat.contains("pinterest")) {
                LocalDate end = LocalDate.now(ZoneOffset.UTC);
                LocalDate start = end.minusDays(30);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(apiProps.pinterestApi() + "/pins/" + enc(externalPostId)
                                + "/analytics?start_date=" + start + "&end_date=" + end
                                + "&metric_types=IMPRESSION,SAVE,PIN_CLICK,OUTBOUND_CLICK"))
                        .timeout(Duration.ofSeconds(15))
                        .header("Authorization", "Bearer " + token)
                        .GET().build();
                HttpResponse<String> r = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (r.statusCode() >= 200 && r.statusCode() < 300) {
                    JsonNode summary = objectMapper.readTree(r.body()).path("all").path("summary_metrics");
                    metrics.put("views", summary.path("IMPRESSION").asLong(0L));
                    metrics.put("likes", summary.path("SAVE").asLong(0L));
                    metrics.put("shares", summary.path("OUTBOUND_CLICK").asLong(0L));
                }
            } else {
                JsonNode n = getJson(apiProps.fbGraphVersioned() + "/" + enc(externalPostId)
                        + "?fields=reactions.summary(true),comments.summary(true),shares&access_token=" + enc(token));
                metrics.put("likes", n.path("reactions").path("summary").path("total_count").asLong(0L));
                metrics.put("comments", n.path("comments").path("summary").path("total_count").asLong(0L));
                metrics.put("shares", n.path("shares").path("count").asLong(0L));
            }
        } catch (Exception ignored) {}
        return metrics;
    }

    /**
     * Uploads a photo to Facebook Page /photos.
     * For local/MinIO URLs (e.g. localhost:9000) or whenever Meta fails to fetch a remote URL,
     * downloads the image bytes locally and uploads directly via multipart/form-data (`source`).
     */
    private JsonNode uploadFacebookPhoto(String pageId, String imgUrl, String caption, boolean published, String token) throws Exception {
        String endpoint = apiProps.fbGraphVersioned() + "/" + enc(pageId) + "/photos";
        String low = imgUrl != null ? imgUrl.toLowerCase(java.util.Locale.ROOT) : "";
        boolean isLocalOrMinio = low.contains("localhost") || low.contains("127.0.0.1")
                || low.contains("host.docker.internal") || low.contains("shared-minio") || low.contains(":9000/");

        if (!isLocalOrMinio) {
            try {
                Map<String, String> form = new LinkedHashMap<>();
                form.put("url", imgUrl);
                if (published) {
                    form.put("caption", caption != null ? caption : "");
                } else {
                    form.put("published", "false");
                }
                form.put("access_token", token);
                return postForm(endpoint, form);
            } catch (Exception urlEx) {
                // Fall through to direct binary multipart upload
                LOG.warnf("Facebook URL photo upload failed (%s), retrying with binary multipart upload", urlEx.getMessage());
            }
        }

        HttpRequest dlReq = HttpRequest.newBuilder()
                .uri(URI.create(imgUrl))
                .timeout(Duration.ofSeconds(20))
                .GET()
                .build();
        HttpResponse<byte[]> dlResp = httpClient.send(dlReq, HttpResponse.BodyHandlers.ofByteArray());
        if (dlResp.statusCode() < 200 || dlResp.statusCode() >= 300 || dlResp.body() == null || dlResp.body().length < 256) {
            throw new IllegalStateException("Cannot download image bytes for Facebook upload (HTTP " + dlResp.statusCode() + ")");
        }
        String ct = dlResp.headers().firstValue("Content-Type").orElse("image/jpeg").split(";")[0].trim();
        String ext = ct.contains("png") ? "png" : (ct.contains("webp") ? "webp" : "jpg");
        String boundary = "----PortalFbBoundary" + System.currentTimeMillis();
        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        Map<String, String> fields = new LinkedHashMap<>();
        fields.put("access_token", token);
        if (published) {
            fields.put("caption", caption != null ? caption : "");
        } else {
            fields.put("published", "false");
        }
        for (Map.Entry<String, String> f : fields.entrySet()) {
            baos.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
            baos.write(("Content-Disposition: form-data; name=\"" + f.getKey() + "\"\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            baos.write((f.getValue() == null ? "" : f.getValue()).getBytes(StandardCharsets.UTF_8));
            baos.write("\r\n".getBytes(StandardCharsets.UTF_8));
        }
        baos.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
        baos.write(("Content-Disposition: form-data; name=\"source\"; filename=\"upload." + ext + "\"\r\n").getBytes(StandardCharsets.UTF_8));
        baos.write(("Content-Type: " + ct + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        baos.write(dlResp.body());
        baos.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

        HttpRequest upReq = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .timeout(Duration.ofSeconds(35))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(baos.toByteArray()))
                .build();
        HttpResponse<String> upResp = httpClient.send(upReq, HttpResponse.BodyHandlers.ofString());
        JsonNode node = objectMapper.readTree(upResp.body());
        if (upResp.statusCode() < 200 || upResp.statusCode() >= 300) {
            String err = node.path("error").path("message").asText("HTTP " + upResp.statusCode() + ": " + upResp.body());
            throw new IllegalStateException(err);
        }
        return node;
    }

    private JsonNode postForm(String url, Map<String, String> params) throws Exception {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : params.entrySet()) {
            if (sb.length() > 0) sb.append('&');
            sb.append(enc(e.getKey())).append('=').append(enc(e.getValue()));
        }
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(25))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(sb.toString()))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode node = objectMapper.readTree(resp.body());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            String err = node.path("error").path("message").asText("HTTP " + resp.statusCode() + ": " + resp.body());
            throw new IllegalStateException(err);
        }
        return node;
    }

    private JsonNode getJson(String url) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        return objectMapper.readTree(resp.body());
    }

    private static String enc(String v) {
        return URLEncoder.encode(v == null ? "" : v, StandardCharsets.UTF_8);
    }
}
