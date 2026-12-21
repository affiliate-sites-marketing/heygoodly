package com.heygoodly.portal.modules.social.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.social.config.SocialApiProperties;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.entity.SocialConnectionEntity;
import com.heygoodly.portal.modules.social.repository.SocialChannelRepository;
import com.heygoodly.portal.modules.social.repository.SocialConnectionRepository;
import io.quarkus.runtime.annotations.RegisterForReflection;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;
import org.jboss.logging.Logger;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Direct OAuth 2.0 handler for Multi-App Facebook Page, Facebook-linked Instagram, and Instagram Standalone.
 * Stores never-expiring Page Access Tokens encrypted in social_channels (zero BM required).
 */
@ApplicationScoped
public class DirectSocialOAuthService {

    private static final Logger LOG = Logger.getLogger(DirectSocialOAuthService.class);
    public static final String GRAPH_VERSION = "v22.0";
    public static final String PROVIDER_DIRECT_META = "DIRECT_META";

    private record OAuthStateEntry(String directAppId, String platform, String redirectUri, String codeVerifier, Instant expiresAt) {}

    private record PendingSession(String directAppId, List<PendingAccountInternal> accounts, Instant expiresAt) {}

    private record PendingAccountInternal(
            String externalId,
            String platform,
            String name,
            String handle,
            String avatarUrl,
            String accessToken,
            String refreshToken,
            boolean igStandalone,
            String boardId
    ) {
        PendingAccountInternal(
                String externalId, String platform, String name, String handle,
                String avatarUrl, String accessToken, String refreshToken, boolean igStandalone
        ) {
            this(externalId, platform, name, handle, avatarUrl, accessToken, refreshToken, igStandalone, null);
        }
    }

    @RegisterForReflection
    public record PendingAccountView(
            String externalId,
            String platform,
            String name,
            String handle,
            String avatarUrl
    ) {}

    private final Map<String, OAuthStateEntry> stateStore = new ConcurrentHashMap<>();
    private final Map<String, PendingSession> pendingSessions = new ConcurrentHashMap<>();

    private final DirectSocialAppService appService;
    private final SocialTokenCrypto crypto;
    private final SocialConnectionRepository connRepo;
    private final SocialChannelRepository channelRepo;
    private final SocialApiProperties apiProps;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Inject
    public DirectSocialOAuthService(
            DirectSocialAppService appService,
            SocialTokenCrypto crypto,
            SocialConnectionRepository connRepo,
            SocialChannelRepository channelRepo,
            SocialApiProperties apiProps,
            ObjectMapper objectMapper
    ) {
        this.appService = appService;
        this.crypto = crypto;
        this.connRepo = connRepo;
        this.channelRepo = channelRepo;
        this.apiProps = apiProps;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(12)).build();
    }

    public Map<String, Object> buildOAuthUrl(String directAppId, String siteOrigin) {
        DirectSocialAppService.StoredDirectApp app = appService.findById(directAppId)
                .orElseThrow(() -> new AppException(Response.Status.NOT_FOUND, "DIRECT_APP_NOT_FOUND", "Không tìm thấy App này."));
        String cleanOrigin = (siteOrigin != null ? siteOrigin.trim() : "").replaceAll("/+$", "");
        if (cleanOrigin.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "ORIGIN_REQUIRED", "Missing site origin for OAuth callback.");
        }
        String platform = app.platform();
        String redirectUri = cleanOrigin + "/api/v1/social/oauth/callback/" + platform;
        String state = "st_" + UUID.randomUUID().toString().replace("-", "");
        String codeVerifier = "x".equals(platform) ? generatePkceVerifier() : null;

        cleanupExpired();
        stateStore.put(state, new OAuthStateEntry(app.id(), platform, redirectUri, codeVerifier, Instant.now().plusSeconds(600)));

        String oauthUrl;
        String cfgId = app.configId() != null ? app.configId().trim() : "";
        if (!cfgId.isBlank() && ("instagram-standalone".equals(platform) || "facebook".equals(platform))) {
            oauthUrl = apiProps.facebookOauthUrl() + "/" + apiProps.metaGraphVersion() + "/dialog/oauth"
                    + "?client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&config_id=" + enc(cfgId)
                    + "&response_type=code"
                    + "&override_default_response_type=true"
                    + "&state=" + enc(state);
        } else if ("instagram-standalone".equals(platform)) {
            String scopes = "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_comments";
            oauthUrl = apiProps.instagramOauthUrl()
                    + "?client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&state=" + enc(state);
        } else if ("threads".equals(platform)) {
            String scopes = "threads_basic,threads_content_publish,threads_manage_replies,threads_read_replies,threads_manage_insights";
            oauthUrl = apiProps.threadsOauthUrl()
                    + "?client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&state=" + enc(state);
        } else if ("tiktok".equals(platform)) {
            String scopes = "user.info.basic,video.list,video.publish,video.upload";
            oauthUrl = apiProps.tiktokOauthUrl()
                    + "?client_key=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&state=" + enc(state);
        } else if ("x".equals(platform)) {
            String scopes = "tweet.read tweet.write users.read media.write offline.access";
            String challenge = pkceChallengeS256(codeVerifier);
            oauthUrl = apiProps.xOauthUrl()
                    + "?response_type=code"
                    + "&client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&scope=" + enc(scopes)
                    + "&state=" + enc(state)
                    + "&code_challenge=" + enc(challenge)
                    + "&code_challenge_method=S256";
        } else if ("pinterest".equals(platform)) {
            String scopes = "boards:read,boards:write,pins:read,pins:write,user_accounts:read";
            oauthUrl = apiProps.pinterestOauthUrl()
                    + "?client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&state=" + enc(state);
        } else {
            String scopes = "pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_engagement";
            oauthUrl = apiProps.facebookOauthUrl() + "/" + apiProps.metaGraphVersion() + "/dialog/oauth"
                    + "?client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&state=" + enc(state);
        }

        return Map.of(
                "oauthUrl", oauthUrl,
                "redirectUri", redirectUri,
                "platform", platform,
                "appName", app.name()
        );
    }

    public String handleOAuthCallbackHtml(String platform, String code, String state, String error, String errorDesc) {
        if (error != null && !error.isBlank()) {
            String msg = (errorDesc != null && !errorDesc.isBlank()) ? errorDesc : error;
            return buildPopupResultHtml(false, null, "Facebook/Instagram từ chối kết nối: " + msg);
        }
        if (code == null || code.isBlank() || state == null || state.isBlank()) {
            return buildPopupResultHtml(false, null, "Thiếu mã xác thực (code/state) từ Meta.");
        }
        OAuthStateEntry entry = stateStore.remove(state);
        if (entry == null || entry.expiresAt().isBefore(Instant.now())) {
            return buildPopupResultHtml(false, null, "Phiên kết nối đã hết hạn. Vui lòng đóng cửa sổ và thử lại.");
        }

        DirectSocialAppService.StoredDirectApp app = appService.findById(entry.directAppId()).orElse(null);
        if (app == null) {
            return buildPopupResultHtml(false, null, "App không còn tồn tại trong hệ thống.");
        }
        String appSecret = appService.decryptSecret(app);
        if (appSecret.isBlank()) {
            return buildPopupResultHtml(false, null, "App Secret bị trống hoặc không giải mã được.");
        }

        try {
            String cfgId = app.configId() != null ? app.configId().trim() : "";
            List<PendingAccountInternal> accounts = (!cfgId.isBlank() && ("instagram-standalone".equals(entry.platform()) || "facebook".equals(entry.platform())))
                    ? exchangeMetaUnifiedLogin(app.appId(), appSecret, entry.redirectUri(), code)
                    : switch (entry.platform()) {
                        case "instagram-standalone" -> exchangeInstagramStandalone(app.appId(), appSecret, entry.redirectUri(), code);
                        case "threads" -> exchangeThreads(app.appId(), appSecret, entry.redirectUri(), code);
                        case "tiktok" -> exchangeTikTok(app.appId(), appSecret, entry.redirectUri(), code);
                        case "x" -> exchangeX(app.appId(), appSecret, entry.redirectUri(), code, entry.codeVerifier());
                        case "pinterest" -> exchangePinterest(app.appId(), appSecret, entry.redirectUri(), code);
                        default -> exchangeFacebookPagesAndIg(app.appId(), appSecret, entry.redirectUri(), code);
                    };

            if (accounts.isEmpty()) {
                return buildPopupResultHtml(false, null,
                        "Không tìm thấy Fanpage hoặc tài khoản Instagram nào. Hãy đảm bảo nick Facebook của bạn là Admin Fanpage và đã tích chọn Page khi cấp quyền.");
            }

            String sessionId = "ps_" + UUID.randomUUID().toString().replace("-", "");
            pendingSessions.put(sessionId, new PendingSession(app.id(), accounts, Instant.now().plusSeconds(600)));
            return buildPopupResultHtml(true, sessionId, "Đã tìm thấy " + accounts.size() + " kênh!");
        } catch (Exception e) {
            LOG.warnf("Direct OAuth callback failed for %s: %s", entry.platform(), e.getMessage());
            return buildPopupResultHtml(false, null, "Lỗi xác thực Meta API: " + e.getMessage());
        }
    }

    public List<PendingAccountView> getPendingAccounts(String sessionId) {
        if (sessionId == null || sessionId.isBlank()) return List.of();
        PendingSession s = pendingSessions.get(sessionId);
        if (s == null || s.expiresAt().isBefore(Instant.now())) {
            pendingSessions.remove(sessionId);
            return List.of();
        }
        return s.accounts().stream()
                .map(a -> new PendingAccountView(a.externalId(), a.platform(), a.name(), a.handle(), a.avatarUrl()))
                .toList();
    }

    @Transactional
    public List<SocialChannelEntity> confirmConnectAccounts(String sessionId, List<String> selectedExternalIds) {
        PendingSession session = pendingSessions.get(sessionId);
        if (session == null || session.expiresAt().isBefore(Instant.now())) {
            throw new AppException(Response.Status.BAD_REQUEST, "OAUTH_SESSION_EXPIRED",
                    "Phiên chọn kênh đã hết hạn. Vui lòng bấm Kết nối lại.");
        }
        if (selectedExternalIds == null || selectedExternalIds.isEmpty()) {
            throw new AppException(Response.Status.BAD_REQUEST, "NO_ACCOUNT_SELECTED", "Vui lòng chọn ít nhất 1 Fanpage hoặc Instagram.");
        }

        SocialConnectionEntity conn = ensureConnectionExists();
        List<SocialChannelEntity> saved = new ArrayList<>();
        for (PendingAccountInternal acc : session.accounts()) {
            if (!selectedExternalIds.contains(acc.externalId())) continue;

            SocialChannelEntity ch = channelRepo.findByExternalId(conn.id, acc.externalId()).orElseGet(SocialChannelEntity::new);
            ch.connectionId = conn.id;
            ch.externalId = acc.externalId();
            ch.platform = acc.platform();
            ch.name = acc.name();
            ch.handle = acc.handle();
            ch.avatarUrl = acc.avatarUrl();
            ch.status = "ACTIVE";
            ch.active = true;

            Map<String, Object> settings = ch.platformSettings != null
                    ? new LinkedHashMap<>(ch.platformSettings)
                    : new LinkedHashMap<>();
            settings.put("_provider", PROVIDER_DIRECT_META);
            settings.put("_directAppId", session.directAppId());
            settings.put("_encToken", crypto.encrypt(acc.accessToken()));
            if (acc.refreshToken() != null && !acc.refreshToken().isBlank()) {
                settings.put("_encRefreshToken", crypto.encrypt(acc.refreshToken()));
            }
            settings.put("_igStandalone", acc.igStandalone());
            if (acc.boardId() != null && !acc.boardId().isBlank()) {
                settings.put("_pinterestBoardId", acc.boardId());
            }
            settings.put("_tokenUpdatedAt", Instant.now().toString());
            ch.platformSettings = settings;

            if (ch.id == null) {
                channelRepo.persist(ch);
            }
            saved.add(ch);
        }
        pendingSessions.remove(sessionId);
        return saved;
    }

    /**
     * Direct 1-click Instagram connection using a System User / IG Access Token generated from Meta Developers
     * ("2. Tạo mã truy cập" in API setup with Unified login) — zero OAuth friction, works without linking IG to a FB Page.
     */
    @Transactional
    public List<SocialChannelEntity> connectInstagramByToken(String directAppId, String rawToken, String igAccountIdHint) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "TOKEN_REQUIRED", "Vui lòng dán Mã truy cập (Access Token) Instagram.");
        }
        String token = rawToken.trim();
        List<PendingAccountInternal> discovered = new ArrayList<>();

        try {
            // 1. Try direct IG Account ID if user pasted it
            if (igAccountIdHint != null && !igAccountIdHint.isBlank()) {
                String id = igAccountIdHint.trim();
                JsonNode ig = getJson(apiProps.fbGraphVersioned() + "/" + enc(id)
                        + "?fields=" + enc("id,username,name,profile_picture_url") + "&access_token=" + enc(token));
                String resolvedId = ig.path("id").asText("");
                if (!resolvedId.isBlank()) {
                    String uname = ig.path("username").asText("");
                    String name = ig.path("name").asText(uname.isBlank() ? "Instagram " + resolvedId : uname);
                    discovered.add(new PendingAccountInternal(
                            resolvedId, "instagram", name, uname.isBlank() ? null : "@" + uname,
                            ig.path("profile_picture_url").asText(null), token, null, false
                    ));
                }
            }

            // 2. Try graph.instagram.com/me (IGAA... tokens)
            if (discovered.isEmpty()) {
                try {
                    JsonNode me = getJson(apiProps.igGraphVersioned() + "/me?fields="
                            + enc("id,user_id,username,name,profile_picture_url") + "&access_token=" + enc(token));
                    String igId = me.path("user_id").asText(me.path("id").asText(""));
                    if (!igId.isBlank()) {
                        String uname = me.path("username").asText("");
                        String name = me.path("name").asText(uname.isBlank() ? "Instagram" : uname);
                        discovered.add(new PendingAccountInternal(
                                igId, "instagram", name, uname.isBlank() ? null : "@" + uname,
                                me.path("profile_picture_url").asText(null), token, null, true
                        ));
                    }
                } catch (Exception ignored) {
                }
            }

            // 3. Try graph.facebook.com debug_token granular_scopes (SUAT Unified Login tokens EAA...)
            if (discovered.isEmpty() && directAppId != null && !directAppId.isBlank()) {
                DirectSocialAppService.StoredDirectApp app = appService.findById(directAppId).orElse(null);
                if (app != null) {
                    String secret = appService.decryptSecret(app);
                    if (!secret.isBlank()) {
                        discovered.addAll(discoverUnifiedIgAccounts(app.appId(), secret, token));
                    }
                }
            }

            // 4. Fallback: graph.facebook.com/me/accounts -> linked instagram_business_account
            if (discovered.isEmpty()) {
                try {
                    JsonNode pages = getJson(apiProps.fbGraphVersioned() + "/me/accounts?fields="
                            + enc("id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}")
                            + "&limit=100&access_token=" + enc(token));
                    JsonNode data = pages.path("data");
                    if (data.isArray()) {
                        for (JsonNode p : data) {
                            JsonNode ig = p.path("instagram_business_account");
                            String igId = ig.path("id").asText("");
                            if (!igId.isBlank()) {
                                String uname = ig.path("username").asText("");
                                String name = ig.path("name").asText(uname.isBlank() ? p.path("name").asText("Instagram") : uname);
                                String pageToken = p.path("access_token").asText(token);
                                discovered.add(new PendingAccountInternal(
                                        igId, "instagram", name, uname.isBlank() ? null : "@" + uname,
                                        ig.path("profile_picture_url").asText(null), pageToken, null, false
                                ));
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "IG_TOKEN_INVALID",
                    "Không xác thực được Mã truy cập Instagram: " + e.getMessage());
        }

        if (discovered.isEmpty()) {
            throw new AppException(Response.Status.BAD_REQUEST, "NO_IG_FOUND",
                    "Không tìm thấy tài khoản Instagram nào từ Token này. Hãy thử điền thêm ID tài khoản Instagram (vd: 1784...) hoặc kiểm tra lại quyền token.");
        }

        SocialConnectionEntity conn = ensureConnectionExists();
        List<SocialChannelEntity> saved = new ArrayList<>();
        for (PendingAccountInternal acc : discovered) {
            SocialChannelEntity ch = channelRepo.findByExternalId(conn.id, acc.externalId()).orElseGet(SocialChannelEntity::new);
            ch.connectionId = conn.id;
            ch.externalId = acc.externalId();
            ch.platform = "instagram";
            ch.name = acc.name();
            ch.handle = acc.handle();
            ch.avatarUrl = acc.avatarUrl();
            ch.status = "ACTIVE";
            ch.active = true;

            Map<String, Object> settings = ch.platformSettings != null
                    ? new LinkedHashMap<>(ch.platformSettings)
                    : new LinkedHashMap<>();
            settings.put("_provider", PROVIDER_DIRECT_META);
            if (directAppId != null && !directAppId.isBlank()) {
                settings.put("_directAppId", directAppId);
            }
            settings.put("_encToken", crypto.encrypt(acc.accessToken()));
            settings.put("_igStandalone", acc.igStandalone());
            if (acc.boardId() != null && !acc.boardId().isBlank()) {
                settings.put("_pinterestBoardId", acc.boardId());
            }
            settings.put("_tokenUpdatedAt", Instant.now().toString());
            ch.platformSettings = settings;
            if (ch.id == null) channelRepo.persist(ch);
            saved.add(ch);
        }
        return saved;
    }

    private List<PendingAccountInternal> exchangeMetaUnifiedLogin(String appId, String appSecret, String redirectUri, String code) throws Exception {
        String tokenUrl = apiProps.fbGraphVersioned() + "/oauth/access_token"
                + "?client_id=" + enc(appId)
                + "&redirect_uri=" + enc(redirectUri)
                + "&client_secret=" + enc(appSecret)
                + "&code=" + enc(code);
        JsonNode tokenJson = getJson(tokenUrl);
        String accessToken = tokenJson.path("access_token").asText("");
        if (accessToken.isBlank()) {
            throw new IllegalStateException("Meta Unified Login did not return access_token");
        }

        List<PendingAccountInternal> out = new ArrayList<>(discoverUnifiedIgAccounts(appId, appSecret, accessToken));

        // Also check me/accounts in case pages + linked IGs were granted
        try {
            JsonNode pagesJson = getJson(apiProps.fbGraphVersioned() + "/me/accounts?fields="
                    + enc("id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}")
                    + "&limit=100&access_token=" + enc(accessToken));
            JsonNode data = pagesJson.path("data");
            if (data.isArray()) {
                java.util.Set<String> seen = new java.util.HashSet<>();
                for (PendingAccountInternal existing : out) seen.add(existing.externalId());
                for (JsonNode p : data) {
                    JsonNode ig = p.path("instagram_business_account");
                    String igId = ig.path("id").asText("");
                    if (!igId.isBlank() && seen.add(igId)) {
                        String uname = ig.path("username").asText("");
                        String name = ig.path("name").asText(uname.isBlank() ? p.path("name").asText("Instagram") : uname);
                        out.add(new PendingAccountInternal(
                                igId, "instagram", name, uname.isBlank() ? null : "@" + uname,
                                ig.path("profile_picture_url").asText(null),
                                p.path("access_token").asText(accessToken), null, false
                        ));
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    private List<PendingAccountInternal> discoverUnifiedIgAccounts(String appId, String appSecret, String userOrSuatToken) {
        List<PendingAccountInternal> out = new ArrayList<>();
        try {
            String appToken = appId + "|" + appSecret;
            JsonNode dbg = getJson(apiProps.fbGraphVersioned() + "/debug_token?input_token="
                    + enc(userOrSuatToken) + "&access_token=" + enc(appToken));
            JsonNode gran = dbg.path("data").path("granular_scopes");
            java.util.Set<String> igIds = new java.util.LinkedHashSet<>();
            if (gran.isArray()) {
                for (JsonNode g : gran) {
                    String scope = g.path("scope").asText("");
                    if (scope.startsWith("instagram_")) {
                        JsonNode tids = g.path("target_ids");
                        if (tids.isArray()) {
                            for (JsonNode tid : tids) {
                                String id = tid.asText("").trim();
                                if (!id.isBlank()) igIds.add(id);
                            }
                        }
                    }
                }
            }
            for (String igId : igIds) {
                try {
                    JsonNode ig = getJson(apiProps.fbGraphVersioned() + "/" + enc(igId)
                            + "?fields=" + enc("id,username,name,profile_picture_url")
                            + "&access_token=" + enc(userOrSuatToken));
                    String resolvedId = ig.path("id").asText(igId);
                    String uname = ig.path("username").asText("");
                    String name = ig.path("name").asText(uname.isBlank() ? "Instagram " + resolvedId : uname);
                    out.add(new PendingAccountInternal(
                            resolvedId, "instagram", name, uname.isBlank() ? null : "@" + uname,
                            ig.path("profile_picture_url").asText(null), userOrSuatToken, null, false
                    ));
                } catch (Exception ignored) {
                }
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    private SocialConnectionEntity ensureConnectionExists() {
        return connRepo.findActive().orElseGet(() -> {
            SocialConnectionEntity c = new SocialConnectionEntity();
            c.apiBaseUrl = apiProps.fbGraphVersioned();
            c.apiKey = "direct-multi-app";
            c.defaultTimezone = "Asia/Ho_Chi_Minh";
            c.active = true;
            connRepo.persist(c);
            return c;
        });
    }

    private List<PendingAccountInternal> exchangeFacebookPagesAndIg(
            String appId, String appSecret, String redirectUri, String code
    ) throws Exception {
        // 1. Exchange code -> short-lived user token
        String tokenUrl = apiProps.fbGraphVersioned() + "/oauth/access_token"
                + "?client_id=" + enc(appId)
                + "&redirect_uri=" + enc(redirectUri)
                + "&client_secret=" + enc(appSecret)
                + "&code=" + enc(code);
        JsonNode tokenJson = getJson(tokenUrl);
        String shortToken = tokenJson.path("access_token").asText("");
        if (shortToken.isBlank()) {
            throw new IllegalStateException(tokenJson.path("error").path("message").asText("Cannot obtain Facebook user token"));
        }

        // 2. Upgrade -> long-lived user token (so Page tokens returned by /me/accounts are NEVER-EXPIRING!)
        String longUrl = apiProps.fbGraphVersioned() + "/oauth/access_token"
                + "?grant_type=fb_exchange_token"
                + "&client_id=" + enc(appId)
                + "&client_secret=" + enc(appSecret)
                + "&fb_exchange_token=" + enc(shortToken);
        String userToken = shortToken;
        try {
            JsonNode longJson = getJson(longUrl);
            String lt = longJson.path("access_token").asText("");
            if (!lt.isBlank()) userToken = lt;
        } catch (Exception ignored) {
            // fallback to short token if exchange fails
        }

        // 3. Fetch Facebook Pages (pure Facebook Pages API — decoupled from Instagram/BM)
        String fields = "id,name,access_token,picture{url}";
        String pagesUrl = apiProps.fbGraphVersioned() + "/me/accounts"
                + "?fields=" + enc(fields)
                + "&limit=100"
                + "&access_token=" + enc(userToken);
        JsonNode pagesJson = getJson(pagesUrl);
        JsonNode data = pagesJson.path("data");
        List<PendingAccountInternal> out = new ArrayList<>();
        if (data.isArray()) {
            for (JsonNode p : data) {
                String pageId = p.path("id").asText("");
                String pageName = p.path("name").asText("Facebook Page");
                String pageToken = p.path("access_token").asText("");
                String pageAvatar = p.path("picture").path("data").path("url").asText("");
                if (!pageId.isBlank() && !pageToken.isBlank()) {
                    out.add(new PendingAccountInternal(
                            pageId, "facebook", pageName, pageId, pageAvatar, pageToken, null, false
                    ));
                    JsonNode ig = p.path("instagram_business_account");
                    if (ig != null && !ig.isMissingNode() && !ig.path("id").asText("").isBlank()) {
                        String igId = ig.path("id").asText("");
                        String igUser = ig.path("username").asText("");
                        String igName = ig.path("name").asText(igUser.isBlank() ? pageName + " (IG)" : igUser);
                        String igAvatar = ig.path("profile_picture_url").asText(pageAvatar);
                        out.add(new PendingAccountInternal(
                                igId, "instagram", igName, igUser.isBlank() ? igId : "@" + igUser, igAvatar, pageToken, null, false
                        ));
                    }
                }
            }
        }
        return out;
    }

    private List<PendingAccountInternal> exchangeInstagramStandalone(
            String appId, String appSecret, String redirectUri, String code
    ) throws Exception {
        String form = "client_id=" + enc(appId)
                + "&client_secret=" + enc(appSecret)
                + "&grant_type=authorization_code"
                + "&redirect_uri=" + enc(redirectUri)
                + "&code=" + enc(code);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.instagramTokenUrl()))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        String shortToken = root.path("access_token").asText("");
        if (shortToken.isBlank()) {
            throw new IllegalStateException(root.path("error_message").asText("Cannot obtain Instagram access token"));
        }

        // Upgrade to 60-day long-lived IG token
        String finalToken = shortToken;
        try {
            JsonNode longJson = getJson(apiProps.instagramGraphUrl() + "/access_token"
                    + "?grant_type=ig_exchange_token"
                    + "&client_secret=" + enc(appSecret)
                    + "&access_token=" + enc(shortToken));
            String lt = longJson.path("access_token").asText("");
            if (!lt.isBlank()) finalToken = lt;
        } catch (Exception ignored) {}

        JsonNode me = getJson(apiProps.igGraphVersioned() + "/me"
                + "?fields=user_id,id,username,name,profile_picture_url"
                + "&access_token=" + enc(finalToken));
        String igId = me.path("user_id").asText(me.path("id").asText(""));
        String username = me.path("username").asText("instagram");
        String name = me.path("name").asText(username);
        String avatar = me.path("profile_picture_url").asText("");
        if (igId.isBlank()) return List.of();

        return List.of(new PendingAccountInternal(
                igId, "instagram-standalone", name, "@" + username, avatar, finalToken, null, true
        ));
    }

    private List<PendingAccountInternal> exchangeThreads(
            String appId, String appSecret, String redirectUri, String code
    ) throws Exception {
        String cleanCode = code != null ? code.replace("#_", "").trim() : "";
        String form = "client_id=" + enc(appId)
                + "&client_secret=" + enc(appSecret)
                + "&grant_type=authorization_code"
                + "&redirect_uri=" + enc(redirectUri)
                + "&code=" + enc(cleanCode);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.threadsGraphUrl() + "/oauth/access_token"))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        String shortToken = root.path("access_token").asText("");
        if (shortToken.isBlank()) {
            String errMsg = root.path("error_message").asText(
                    root.path("error").path("message").asText("Cannot obtain Threads access token"));
            throw new IllegalStateException(errMsg);
        }

        String finalToken = shortToken;
        try {
            JsonNode longJson = getJson(apiProps.threadsGraphUrl() + "/access_token"
                    + "?grant_type=th_exchange_token"
                    + "&client_secret=" + enc(appSecret)
                    + "&access_token=" + enc(shortToken));
            String lt = longJson.path("access_token").asText("");
            if (!lt.isBlank()) finalToken = lt;
        } catch (Exception ignored) {}

        JsonNode me = getJson(apiProps.threadsGraphV1() + "/me"
                + "?fields=id,username,name,threads_profile_picture_url"
                + "&access_token=" + enc(finalToken));
        String thId = me.path("id").asText("");
        String username = me.path("username").asText("threads");
        String name = me.path("name").asText(username);
        String avatar = me.path("threads_profile_picture_url").asText("");
        if (thId.isBlank()) return List.of();

        return List.of(new PendingAccountInternal(
                thId, "threads", name, "@" + username, avatar, finalToken, null, false
        ));
    }

    private List<PendingAccountInternal> exchangeTikTok(
            String clientKey, String clientSecret, String redirectUri, String code
    ) throws Exception {
        String form = "client_key=" + enc(clientKey)
                + "&client_secret=" + enc(clientSecret)
                + "&code=" + enc(code)
                + "&grant_type=authorization_code"
                + "&redirect_uri=" + enc(redirectUri);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.tiktokApi() + "/oauth/token/"))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        String accessToken = root.path("access_token").asText("");
        String refreshToken = root.path("refresh_token").asText("");
        String openId = root.path("open_id").asText("");
        if (accessToken.isBlank()) {
            throw new IllegalStateException(root.path("error_description").asText(root.path("message").asText("Cannot obtain TikTok access token")));
        }

        String displayName = "TikTok Account";
        String handle = openId;
        String avatar = "";
        try {
            HttpRequest uReq = HttpRequest.newBuilder()
                    .uri(URI.create(apiProps.tiktokApi() + "/user/info/?fields=open_id,display_name,avatar_url,username"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET()
                    .build();
            HttpResponse<String> uResp = httpClient.send(uReq, HttpResponse.BodyHandlers.ofString());
            JsonNode user = objectMapper.readTree(uResp.body()).path("data").path("user");
            if (!user.isMissingNode()) {
                displayName = user.path("display_name").asText(displayName);
                String uname = user.path("username").asText("");
                if (!uname.isBlank()) handle = "@" + uname;
                avatar = user.path("avatar_url").asText("");
            }
        } catch (Exception ignored) {}

        if (openId.isBlank()) openId = "tt_" + UUID.randomUUID().toString().substring(0, 8);
        return List.of(new PendingAccountInternal(
                openId, "tiktok", displayName, handle, avatar, accessToken, refreshToken, false
        ));
    }

    private List<PendingAccountInternal> exchangeX(
            String clientId, String clientSecret, String redirectUri, String code, String codeVerifier
    ) throws Exception {
        String form = "code=" + enc(code)
                + "&grant_type=authorization_code"
                + "&client_id=" + enc(clientId)
                + "&redirect_uri=" + enc(redirectUri)
                + "&code_verifier=" + enc(codeVerifier != null ? codeVerifier : "");
        String basicAuth = Base64.getEncoder().encodeToString((clientId + ":" + clientSecret).getBytes(StandardCharsets.UTF_8));
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.xApi() + "/oauth2/token"))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("Authorization", "Basic " + basicAuth)
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        String accessToken = root.path("access_token").asText("");
        String refreshToken = root.path("refresh_token").asText("");
        if (accessToken.isBlank()) {
            throw new IllegalStateException(root.path("error_description").asText(root.path("error").asText("Cannot obtain X access token")));
        }

        HttpRequest meReq = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.xApi() + "/users/me?user.fields=profile_image_url,username,name"))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + accessToken)
                .GET()
                .build();
        HttpResponse<String> meResp = httpClient.send(meReq, HttpResponse.BodyHandlers.ofString());
        JsonNode me = objectMapper.readTree(meResp.body()).path("data");
        String xId = me.path("id").asText("");
        String username = me.path("username").asText("x_user");
        String displayName = me.path("name").asText("@" + username);
        String avatar = me.path("profile_image_url").asText("");
        if (xId.isBlank()) return List.of();

        return List.of(new PendingAccountInternal(
                xId, "x", displayName, "@" + username, avatar, accessToken, refreshToken, false
        ));
    }

    private List<PendingAccountInternal> exchangePinterest(
            String appId, String appSecret, String redirectUri, String code
    ) throws Exception {
        String form = "grant_type=authorization_code"
                + "&code=" + enc(code)
                + "&redirect_uri=" + enc(redirectUri);
        String basicAuth = Base64.getEncoder().encodeToString((appId + ":" + appSecret).getBytes(StandardCharsets.UTF_8));
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(apiProps.pinterestApi() + "/oauth/token"))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("Authorization", "Basic " + basicAuth)
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode root = objectMapper.readTree(resp.body());
        String accessToken = root.path("access_token").asText("");
        String refreshToken = root.path("refresh_token").asText("");
        if (accessToken.isBlank()) {
            throw new IllegalStateException(root.path("message").asText(root.path("error_description").asText("Cannot obtain Pinterest access token")));
        }

        String username = "pinterest";
        String avatar = "";
        try {
            HttpRequest meReq = HttpRequest.newBuilder()
                    .uri(URI.create(apiProps.pinterestApi() + "/user_account"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET()
                    .build();
            JsonNode me = objectMapper.readTree(httpClient.send(meReq, HttpResponse.BodyHandlers.ofString()).body());
            username = me.path("username").asText(me.path("business_name").asText("pinterest"));
            avatar = me.path("profile_image").asText("");
        } catch (Exception ignored) {}

        List<PendingAccountInternal> out = new ArrayList<>();
        try {
            HttpRequest bReq = HttpRequest.newBuilder()
                    .uri(URI.create(apiProps.pinterestApi() + "/boards?page_size=25"))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + accessToken)
                    .GET()
                    .build();
            JsonNode items = objectMapper.readTree(httpClient.send(bReq, HttpResponse.BodyHandlers.ofString()).body()).path("items");
            if (items.isArray()) {
                for (JsonNode b : items) {
                    String boardId = b.path("id").asText("");
                    String boardName = b.path("name").asText("Pinterest Board");
                    if (!boardId.isBlank()) {
                        out.add(new PendingAccountInternal(
                                "pin_board_" + boardId, "pinterest",
                                username + " · " + boardName, "@" + username, avatar,
                                accessToken, refreshToken, false, boardId
                        ));
                    }
                }
            }
        } catch (Exception ignored) {}

        if (out.isEmpty()) {
            out.add(new PendingAccountInternal(
                    "pin_" + username, "pinterest", username, "@" + username, avatar,
                    accessToken, refreshToken, false, null
            ));
        }
        return out;
    }

    private static String generatePkceVerifier() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String pkceChallengeS256(String verifier) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest((verifier != null ? verifier : "").getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (Exception e) {
            return verifier != null ? verifier : "";
        }
    }

    private JsonNode getJson(String url) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode node = objectMapper.readTree(resp.body());
        if (resp.statusCode() >= 400 && node.has("error")) {
            throw new IllegalStateException(node.path("error").path("message").asText("HTTP " + resp.statusCode()));
        }
        return node;
    }

    private void cleanupExpired() {
        Instant now = Instant.now();
        stateStore.entrySet().removeIf(e -> e.getValue().expiresAt().isBefore(now));
        pendingSessions.entrySet().removeIf(e -> e.getValue().expiresAt().isBefore(now));
    }

    private String buildPopupResultHtml(boolean ok, String sessionId, String message) {
        String safeMsg = (message == null ? "" : message)
                .replace("\\", "\\\\").replace("\"", "\\\"").replace("<", "\\u003c").replace("\n", " ");
        String safeSid = sessionId == null ? "" : sessionId.replace("\"", "");
        return "<!doctype html><html lang=\"vi\"><head><meta charset=\"utf-8\"><title>Kết nối MXH</title>"
                + "<style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#0f172a;color:#f8fafc}"
                + ".card{max-width:420px;padding:28px;border-radius:16px;background:#1e293b;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.35)}"
                + ".btn{margin-top:16px;padding:10px 20px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-weight:700;cursor:pointer}</style></head>"
                + "<body><div class=\"card\"><h3>" + (ok ? "✓ Xác thực thành công!" : "⚠ Không thể kết nối") + "</h3>"
                + "<p style=\"font-size:13px;color:#cbd5e1;line-height:1.5\">" + safeMsg + "</p>"
                + "<button class=\"btn\" onclick=\"window.close()\">Đóng cửa sổ</button></div>"
                + "<script>try{if(window.opener){window.opener.postMessage({type:'DIRECT_SOCIAL_OAUTH_RESULT',ok:" + ok
                + ",sessionId:\"" + safeSid + "\",message:\"" + safeMsg + "\"},'*');}}catch(e){}"
                + (ok ? "setTimeout(function(){window.close();},600);" : "")
                + "</script></body></html>";
    }

    private static String enc(String v) {
        return URLEncoder.encode(v == null ? "" : v, StandardCharsets.UTF_8);
    }
}
