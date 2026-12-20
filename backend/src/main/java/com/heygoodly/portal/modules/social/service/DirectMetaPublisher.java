package com.heygoodly.portal.modules.social.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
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
import java.util.ArrayList;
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
    private static final String GRAPH_FB = "https://graph.facebook.com/" + DirectSocialOAuthService.GRAPH_VERSION;
    private static final String GRAPH_IG = "https://graph.instagram.com/" + DirectSocialOAuthService.GRAPH_VERSION;
    private static final String GRAPH_THREADS = "https://graph.threads.net/v1.0";

    private final SocialTokenCrypto crypto;
    private final DirectSocialAppService appService;
    private final SocialChannelRepository channelRepo;
    private final ObjectMapper objectMapper;
    private final SocialImageNormalizer imageNormalizer;
    private final HttpClient httpClient;

    @Inject
    public DirectMetaPublisher(
            SocialTokenCrypto crypto,
            DirectSocialAppService appService,
            SocialChannelRepository channelRepo,
            SocialImageNormalizer imageNormalizer,
            ObjectMapper objectMapper
    ) {
        this.crypto = crypto;
        this.appService = appService;
        this.channelRepo = channelRepo;
        this.imageNormalizer = imageNormalizer;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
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
        return isStandalone ? GRAPH_IG : GRAPH_FB;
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
                return publishInstagram(ch, token, caption, firstComment, publicImages);
            }
            if (plat.contains("threads")) {
                return publishThreads(ch, token, caption, firstComment, publicImages);
            }
            if (plat.contains("tiktok")) {
                return publishTikTok(ch, token, caption, publicImages);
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
            JsonNode res = postForm(GRAPH_FB + "/" + enc(pageId) + "/feed", form);
            postId = res.path("id").asText("");
        } else if (images.size() == 1) {
            Map<String, String> form = new LinkedHashMap<>();
            form.put("url", images.get(0));
            form.put("caption", caption != null ? caption : "");
            form.put("access_token", token);
            JsonNode res = postForm(GRAPH_FB + "/" + enc(pageId) + "/photos", form);
            postId = res.path("post_id").asText(res.path("id").asText(""));
        } else {
            List<String> fbids = new ArrayList<>();
            for (String imgUrl : images) {
                Map<String, String> upForm = new LinkedHashMap<>();
                upForm.put("url", imgUrl);
                upForm.put("published", "false");
                upForm.put("access_token", token);
                JsonNode upRes = postForm(GRAPH_FB + "/" + enc(pageId) + "/photos", upForm);
                String id = upRes.path("id").asText("");
                if (!id.isBlank()) fbids.add(id);
            }
            Map<String, String> feedForm = new LinkedHashMap<>();
            feedForm.put("message", caption != null ? caption : "");
            for (int i = 0; i < fbids.size(); i++) {
                feedForm.put("attached_media[" + i + "]", "{\"media_fbid\":\"" + fbids.get(i) + "\"}");
            }
            feedForm.put("access_token", token);
            JsonNode res = postForm(GRAPH_FB + "/" + enc(pageId) + "/feed", feedForm);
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
                postForm(GRAPH_FB + "/" + enc(postId) + "/comments", cmtForm);
            } catch (Exception e) {
                LOG.warnf("Auto first comment failed on FB post %s: %s", postId, e.getMessage());
            }
        }

        String releaseUrl = "https://www.facebook.com/" + postId;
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
            JsonNode cRes = postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads", cForm);
            creationId = cRes.path("id").asText("");
        } else if (images.size() == 1) {
            Map<String, String> cForm = new LinkedHashMap<>();
            cForm.put("media_type", "IMAGE");
            cForm.put("image_url", images.get(0));
            cForm.put("text", caption != null ? caption : "");
            cForm.put("access_token", token);
            JsonNode cRes = postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads", cForm);
            creationId = cRes.path("id").asText("");
        } else {
            List<String> childIds = new ArrayList<>();
            for (String img : images) {
                Map<String, String> itemForm = new LinkedHashMap<>();
                itemForm.put("media_type", "IMAGE");
                itemForm.put("image_url", img);
                itemForm.put("is_carousel_item", "true");
                itemForm.put("access_token", token);
                JsonNode itemRes = postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads", itemForm);
                String cid = itemRes.path("id").asText("");
                if (!cid.isBlank()) childIds.add(cid);
            }
            Map<String, String> carForm = new LinkedHashMap<>();
            carForm.put("media_type", "CAROUSEL");
            carForm.put("children", String.join(",", childIds));
            carForm.put("text", caption != null ? caption : "");
            carForm.put("access_token", token);
            JsonNode carRes = postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads", carForm);
            creationId = carRes.path("id").asText("");
        }

        if (creationId.isBlank()) {
            return new PostizClient.PublishResult(false, 400, null, null, "Threads did not return container ID", false);
        }
        Map<String, String> pubForm = new LinkedHashMap<>();
        pubForm.put("creation_id", creationId);
        pubForm.put("access_token", token);
        JsonNode pubRes = postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads_publish", pubForm);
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
                JsonNode repContainer = postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads", repForm);
                String repCid = repContainer.path("id").asText("");
                if (!repCid.isBlank()) {
                    Map<String, String> pubRep = new LinkedHashMap<>();
                    pubRep.put("creation_id", repCid);
                    pubRep.put("access_token", token);
                    postForm(GRAPH_THREADS + "/" + enc(userId) + "/threads_publish", pubRep);
                }
            } catch (Exception e) {
                LOG.warnf("Auto first reply failed on Threads %s: %s", threadId, e.getMessage());
            }
        }

        String permalink = null;
        try {
            JsonNode info = getJson(GRAPH_THREADS + "/" + enc(threadId) + "?fields=permalink&access_token=" + enc(token));
            String pl = info.path("permalink").asText("");
            if (!pl.isBlank()) permalink = pl;
        } catch (Exception ignored) {}

        return new PostizClient.PublishResult(true, 200, threadId, permalink, null, false);
    }

    private PostizClient.PublishResult publishTikTok(
            SocialChannelEntity ch, String token, String caption, List<String> mediaUrls
    ) throws Exception {
        if (mediaUrls.isEmpty()) {
            return new PostizClient.PublishResult(false, 400, null, null,
                    "TikTok yêu cầu ít nhất 1 ảnh công khai (HTTPS) hoặc Video (.mp4).", false);
        }
        String first = mediaUrls.get(0);
        boolean isVideo = first.toLowerCase().contains(".mp4") || first.toLowerCase().contains(".mov");
        String titleText = caption != null && caption.length() > 140 ? caption.substring(0, 137) + "..." : (caption != null ? caption : "");

        Map<String, Object> payload = new LinkedHashMap<>();
        String endpoint;
        if (isVideo) {
            endpoint = "https://open.tiktokapis.com/v2/post/publish/video/init/";
            payload.put("post_info", Map.of(
                    "title", titleText,
                    "privacy_level", "SELF_ONLY",
                    "disable_duet", false,
                    "disable_comment", false,
                    "disable_stitch", false
            ));
            payload.put("source_info", Map.of(
                    "source", "PULL_FROM_URL",
                    "video_url", first
            ));
        } else {
            endpoint = "https://open.tiktokapis.com/v2/post/publish/content/init/";
            payload.put("post_info", Map.of(
                    "title", titleText,
                    "description", caption != null ? caption : "",
                    "privacy_level", "SELF_ONLY",
                    "disable_comment", false
            ));
            payload.put("source_info", Map.of(
                    "source", "PULL_FROM_URL",
                    "photo_cover_index", 0,
                    "photo_images", mediaUrls
            ));
            payload.put("post_mode", "DIRECT_POST");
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
            String errMsg = root.path("error").path("message").asText("TikTok HTTP " + resp.statusCode());
            boolean expired = resp.statusCode() == 401 || errCode.toLowerCase().contains("token");
            return new PostizClient.PublishResult(false, resp.statusCode(), null, null, errMsg, expired);
        }
        String publishId = root.path("data").path("publish_id").asText("");
        return new PostizClient.PublishResult(true, 200, publishId, null, null, false);
    }

    /**
     * Scheduled every 12h: refreshes expiring long-lived tokens for IG Standalone, Threads, and TikTok.
     */
    @Transactional
    public void refreshExpiringDirectTokens() {
        List<SocialChannelEntity> channels = channelRepo.listAll();
        Instant now = Instant.now();
        for (SocialChannelEntity ch : channels) {
            if (!ch.active || !"ACTIVE".equalsIgnoreCase(ch.status) || !isDirectChannel(ch)) continue;
            String plat = ch.platform != null ? ch.platform.toLowerCase() : "";
            String token = decryptChannelToken(ch);
            if (token.isBlank()) continue;

            try {
                if ("instagram-standalone".equals(plat) && needsRefresh(ch.platformSettings, 40)) {
                    JsonNode res = getJson("https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=" + enc(token));
                    String nextTok = res.path("access_token").asText("");
                    if (!nextTok.isBlank()) saveRefreshedToken(ch, nextTok, null, now);
                } else if ("threads".equals(plat) && needsRefresh(ch.platformSettings, 40)) {
                    JsonNode res = getJson("https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=" + enc(token));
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
                            JsonNode res = postForm("https://open.tiktokapis.com/v2/oauth/token/", form);
                            String nextTok = res.path("access_token").asText("");
                            String nextRef = res.path("refresh_token").asText("");
                            if (!nextTok.isBlank()) saveRefreshedToken(ch, nextTok, nextRef, now);
                        }
                    }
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
            } else {
                JsonNode n = getJson(GRAPH_FB + "/" + enc(externalPostId)
                        + "?fields=likes.summary(true),comments.summary(true),shares&access_token=" + enc(token));
                metrics.put("likes", n.path("likes").path("summary").path("total_count").asLong(0L));
                metrics.put("comments", n.path("comments").path("summary").path("total_count").asLong(0L));
                metrics.put("shares", n.path("shares").path("count").asLong(0L));
            }
        } catch (Exception ignored) {}
        return metrics;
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
