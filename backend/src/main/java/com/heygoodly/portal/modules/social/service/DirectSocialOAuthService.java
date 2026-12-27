package com.heygoodly.portal.modules.social.service;


import com.heygoodly.portal.common.http.SharedHttpClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.social.config.SocialApiProperties;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.entity.SocialConnectionEntity;
import com.heygoodly.portal.modules.social.enums.SocialChannelStatus;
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
import java.util.Locale;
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
        this.httpClient = SharedHttpClient.defaultClient();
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
                    + "&force_reauth=true"
                    + "&state=" + enc(state);
        } else if ("threads".equals(platform)) {
            String scopes = "threads_basic,threads_content_publish,threads_manage_replies,threads_read_replies,threads_manage_insights";
            oauthUrl = apiProps.threadsOauthUrl()
                    + "?client_id=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&force_reauth=true"
                    + "&state=" + enc(state);
        } else if ("tiktok".equals(platform)) {
            String scopes = "user.info.basic,video.list,video.publish,video.upload";
            oauthUrl = apiProps.tiktokOauthUrl()
                    + "?client_key=" + enc(app.appId())
                    + "&redirect_uri=" + enc(redirectUri)
                    + "&response_type=code"
                    + "&scope=" + enc(scopes)
                    + "&disable_auto_auth=1"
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
                    + "&auth_type=rerequest"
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
            return buildPopupResultHtml(false, null, translateSocialError(platform, msg));
        }
        if (code == null || code.isBlank() || state == null || state.isBlank()) {
            return buildPopupResultHtml(false, null,
                    "[Nguyên nhân] Thiếu mã xác thực (code/state) trả về từ Meta.\n[Cách khắc phục] Đóng cửa sổ này, kiểm tra lại Redirect URI đã dán đúng trong App Meta rồi bấm Kết nối lại.");
        }
        OAuthStateEntry entry = stateStore.remove(state);
        if (entry == null || entry.expiresAt().isBefore(Instant.now())) {
            return buildPopupResultHtml(false, null,
                    "[Nguyên nhân] Phiên kết nối OAuth đã hết hạn (quá 10 phút) hoặc đã được dùng trước đó.\n[Cách khắc phục] Đóng cửa sổ này và bấm nút Kết nối lại từ đầu.");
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
                        "[Nguyên nhân] Không tìm thấy Fanpage hoặc tài khoản Instagram nào được cấp quyền.\n[Cách khắc phục] Đảm bảo nick Facebook của bạn có Toàn quyền kiểm soát Fanpage và đã tích chọn đúng Fanpage ở hộp thoại xác thực của Meta.");
            }

            String sessionId = "ps_" + UUID.randomUUID().toString().replace("-", "");
            pendingSessions.put(sessionId, new PendingSession(app.id(), accounts, Instant.now().plusSeconds(600)));
            return buildPopupResultHtml(true, sessionId, "Đã tìm thấy " + accounts.size() + " kênh!");
        } catch (Exception e) {
            LOG.warnf("Direct OAuth callback failed for %s: %s", entry.platform(), e.getMessage());
            return buildPopupResultHtml(false, null, translateSocialError(entry.platform(), e.getMessage()));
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
            ch.status = SocialChannelStatus.ACTIVE.name();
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
        return connectInstagramByToken(directAppId, rawToken, igAccountIdHint, null, null);
    }

    @Transactional
    public List<SocialChannelEntity> connectInstagramByToken(
            String directAppId,
            String rawToken,
            String igAccountIdHint,
            String connectionMode,
            String bmLabel
    ) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "TOKEN_REQUIRED", "Vui lòng dán Mã truy cập (Access Token) Instagram.");
        }
        String token = rawToken.trim();
        boolean isIgStandaloneToken = token.startsWith("IGAA") || token.startsWith("IGQ");
        List<PendingAccountInternal> discovered = new ArrayList<>();

        try {
            String lastErr = null;
            // 1. If token is an IG Standalone token (IGAA.../IGQ...), always verify via graph.instagram.com/me first
            if (isIgStandaloneToken) {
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
                } catch (Exception ex) {
                    lastErr = ex.getMessage();
                }
            }

            // 2. Try direct IG Account ID via graph.facebook.com if user pasted it (for EAA... tokens)
            if (discovered.isEmpty() && !isIgStandaloneToken && igAccountIdHint != null && !igAccountIdHint.isBlank()) {
                try {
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
                } catch (Exception ex) {
                    lastErr = ex.getMessage();
                }
            }

            // 3. Fallback: try graph.instagram.com/me if not yet tried
            if (discovered.isEmpty() && !isIgStandaloneToken) {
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
                } catch (Exception ex) {
                    if (lastErr == null) lastErr = ex.getMessage();
                }
            }

            // 4. Try graph.facebook.com debug_token granular_scopes (SUAT Unified Login tokens EAA...)
            if (discovered.isEmpty() && directAppId != null && !directAppId.isBlank()) {
                DirectSocialAppService.StoredDirectApp app = appService.findById(directAppId).orElse(null);
                if (app != null) {
                    String secret = appService.decryptSecret(app);
                    if (!secret.isBlank()) {
                        discovered.addAll(discoverUnifiedIgAccounts(app.appId(), secret, token));
                    }
                }
            }

            // 5. Fallback: graph.facebook.com/me/accounts (with pagination) -> linked instagram_business_account
            if (discovered.isEmpty()) {
                try {
                    String nextUrl = apiProps.fbGraphVersioned() + "/me/accounts?fields="
                            + enc("id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}")
                            + "&limit=100&access_token=" + enc(token);
                    java.util.Set<String> seenIg = new java.util.HashSet<>();
                    int loops = 0;
                    while (nextUrl != null && !nextUrl.isBlank() && loops < 5) {
                        loops++;
                        JsonNode pages = getJson(nextUrl);
                        JsonNode data = pages.path("data");
                        if (data.isArray()) {
                            for (JsonNode p : data) {
                                JsonNode ig = p.path("instagram_business_account");
                                String igId = ig.path("id").asText("");
                                if (!igId.isBlank() && seenIg.add(igId)) {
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
                        nextUrl = pages.path("paging").path("next").asText("");
                    }
                } catch (Exception ex) {
                    if (lastErr == null) lastErr = ex.getMessage();
                }
            }
            if (discovered.isEmpty() && lastErr != null && !lastErr.isBlank()) {
                throw new IllegalStateException(lastErr);
            }
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "IG_TOKEN_INVALID",
                    translateSocialError("instagram", e.getMessage()));
        }

        if (discovered.isEmpty()) {
            throw new AppException(Response.Status.BAD_REQUEST, "NO_IG_FOUND",
                    "[Nguyên nhân] Không tìm thấy tài khoản Instagram nào từ Token này.\n[Cách khắc phục] Nếu dùng luồng Không BM: mở mục '2. Tạo mã truy cập' copy số ID màu xanh (1784...) dán vào ô ID tài khoản. Nếu dùng BM: vào BM → Người dùng hệ thống → Thêm tài sản → gán Fanpage/IG với Toàn quyền kiểm soát.");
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
            ch.status = SocialChannelStatus.ACTIVE.name();
            ch.active = true;

            Map<String, Object> settings = ch.platformSettings != null
                    ? new LinkedHashMap<>(ch.platformSettings)
                    : new LinkedHashMap<>();
            settings.put("_provider", PROVIDER_DIRECT_META);
            if (connectionMode != null && !connectionMode.isBlank()) {
                settings.put("_connectionMode", connectionMode);
            }
            if (bmLabel != null && !bmLabel.isBlank()) {
                settings.put("_bmLabel", bmLabel.trim());
            }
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

    /**
     * BM / System User / Direct Token connection for Facebook Pages, Instagram Business (BM), and Threads.
     * Gives users a clean second flow ("Có BM") alongside the independent "Không BM" OAuth flow.
     */
    @Transactional
    public List<SocialChannelEntity> connectByBmToken(
            String rawPlatform,
            String directAppId,
            String rawToken,
            String accountIdHint,
            String bmLabel
    ) {
        String plat = rawPlatform != null ? rawPlatform.trim().toLowerCase(Locale.ROOT) : "facebook";
        if (plat.contains("instagram")) {
            return connectInstagramByToken(directAppId, rawToken, accountIdHint, "BM_TOKEN", bmLabel);
        }
        if (rawToken == null || rawToken.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "TOKEN_REQUIRED",
                    "[Nguyên nhân] Bạn chưa nhập Mã truy cập (Access Token).\n[Cách khắc phục] Copy System User Token (EAA...) trong Business Manager hoặc Threads Token rồi dán vào ô Token.");
        }

        String token = rawToken.trim();
        String hint = accountIdHint != null ? accountIdHint.trim() : "";
        List<PendingAccountInternal> discovered = new ArrayList<>();

        try {
            if (plat.contains("thread")) {
                String path = !hint.isBlank() ? "/" + enc(hint) : "/me";
                JsonNode th = getJson(apiProps.threadsGraphV1() + path
                        + "?fields=" + enc("id,username,name,threads_profile_picture_url")
                        + "&access_token=" + enc(token));
                String thId = th.path("id").asText("");
                if (!thId.isBlank()) {
                    String uname = th.path("username").asText("");
                    String name = th.path("name").asText(uname.isBlank() ? "Threads " + thId : uname);
                    discovered.add(new PendingAccountInternal(
                            thId, "threads", name, uname.isBlank() ? null : "@" + uname,
                            th.path("threads_profile_picture_url").asText(null), token, null, false
                    ));
                }
            } else {
                // Facebook Page via BM System User Token
                if (!hint.isBlank()) {
                    JsonNode p = getJson(apiProps.fbGraphVersioned() + "/" + enc(hint)
                            + "?fields=" + enc("id,name,access_token,picture{url}")
                            + "&access_token=" + enc(token));
                    String pid = p.path("id").asText("");
                    if (!pid.isBlank()) {
                        String pageToken = p.path("access_token").asText(token);
                        discovered.add(new PendingAccountInternal(
                                pid, "facebook", p.path("name").asText("Facebook Page " + pid), null,
                                p.path("picture").path("data").path("url").asText(null), pageToken, null, false
                        ));
                    }
                }
                if (discovered.isEmpty()) {
                    String nextUrl = apiProps.fbGraphVersioned() + "/me/accounts?fields="
                            + enc("id,name,access_token,picture{url}") + "&limit=100&access_token=" + enc(token);
                    java.util.Set<String> seenPages = new java.util.HashSet<>();
                    int loops = 0;
                    while (nextUrl != null && !nextUrl.isBlank() && loops < 5) {
                        loops++;
                        JsonNode pages = getJson(nextUrl);
                        JsonNode data = pages.path("data");
                        if (data.isArray()) {
                            for (JsonNode p : data) {
                                String pid = p.path("id").asText("");
                                if (pid.isBlank() || !seenPages.add(pid)) continue;
                                String pageToken = p.path("access_token").asText(token);
                                discovered.add(new PendingAccountInternal(
                                        pid, "facebook", p.path("name").asText("Facebook Page " + pid), null,
                                        p.path("picture").path("data").path("url").asText(null), pageToken, null, false
                                ));
                            }
                        }
                        nextUrl = pages.path("paging").path("next").asText("");
                    }
                }
            }
        } catch (Exception e) {
            throw new AppException(Response.Status.BAD_REQUEST, "BM_TOKEN_INVALID",
                    translateSocialError(plat, e.getMessage()));
        }

        if (discovered.isEmpty()) {
            String msg = plat.contains("thread")
                    ? "[Nguyên nhân] Không đọc được hồ sơ Threads từ Token này.\n[Cách khắc phục] Kiểm tra lại Token Threads còn hạn và đã cấp quyền threads_basic, threads_content_publish."
                    : "[Nguyên nhân] System User Token trong BM chưa được gán Fanpage nào.\n[Cách khắc phục] Vào Business Manager → Người dùng hệ thống → Thêm tài sản → Chọn Trang Facebook → bật Toàn quyền kiểm soát (hoặc điền thêm Page ID).";
            throw new AppException(Response.Status.BAD_REQUEST, "NO_BM_ACCOUNT_FOUND", msg);
        }

        SocialConnectionEntity conn = ensureConnectionExists();
        List<SocialChannelEntity> saved = new ArrayList<>();
        for (PendingAccountInternal acc : discovered) {
            SocialChannelEntity ch = channelRepo.findByExternalId(conn.id, acc.externalId()).orElseGet(SocialChannelEntity::new);
            ch.connectionId = conn.id;
            ch.externalId = acc.externalId();
            ch.platform = acc.platform();
            ch.name = acc.name();
            ch.handle = acc.handle();
            ch.avatarUrl = acc.avatarUrl();
            ch.status = SocialChannelStatus.ACTIVE.name();
            ch.active = true;

            Map<String, Object> settings = ch.platformSettings != null
                    ? new LinkedHashMap<>(ch.platformSettings)
                    : new LinkedHashMap<>();
            settings.put("_provider", PROVIDER_DIRECT_META);
            settings.put("_connectionMode", "BM_TOKEN");
            if (bmLabel != null && !bmLabel.isBlank()) {
                settings.put("_bmLabel", bmLabel.trim());
            }
            settings.put("_encToken", crypto.encrypt(acc.accessToken()));
            settings.put("_tokenUpdatedAt", Instant.now().toString());
            if (directAppId != null && !directAppId.isBlank()) {
                settings.put("_directAppId", directAppId);
            }
            ch.platformSettings = settings;
            if (ch.id == null) channelRepo.persist(ch);
            saved.add(ch);
        }
        return saved;
    }

    public String translateSocialError(String platform, String rawError) {
        String raw = rawError != null ? rawError : "";
        String low = raw.toLowerCase(Locale.ROOT);
        if (low.contains("4476002")) {
            return "[Nguyên nhân] Dùng nhầm Meta App ID chính thay vì Threads App ID (mã 4476002).\n[Cách khắc phục] Vào App Meta → Trường hợp sử dụng → API Threads → Cài đặt → copy đúng ID ứng dụng Threads & Khóa bí mật Threads.";
        }
        if (low.contains("access_denied") || low.contains("user_denied") || low.contains("user cancelled") || low.contains("permissions error")) {
            return "[Nguyên nhân] Bạn đã bấm Hủy hoặc chưa đồng ý cấp đủ quyền Fanpage/Instagram ở hộp thoại Meta.\n[Cách khắc phục] Bấm Kết nối lại và nhấn Tiếp tục → Chọn tất cả Fanpage cần đăng bài → Lưu.";
        }
        if (low.contains("client_secret") || low.contains("validating client") || low.contains("(#101)") || low.contains("invalid app id")) {
            return "[Nguyên nhân] App ID hoặc App Secret bị sai (mã #101).\n[Cách khắc phục] Vào developers.facebook.com → Cài đặt ứng dụng → Cơ bản → copy lại chính xác ID ứng dụng và Khóa bí mật (không dư khoảng trắng).";
        }
        if (low.contains("app not setup") || low.contains("development mode") || low.contains("feature unavailable") || low.contains("not active")) {
            return "[Nguyên nhân] Ứng dụng Meta đang ở chế độ Phát triển (Development) hoặc chưa bật chế độ Công khai (Live).\n[Cách khắc phục] Thêm nick Facebook của bạn vào Vai trò ứng dụng → Người thử nghiệm (Testers), hoặc chuyển công tắc App sang Live Mode.";
        }
        if (low.contains("invalid scopes") || low.contains("permission") || low.contains("(#200)") || low.contains("(#10)")) {
            return "[Nguyên nhân] Token hoặc App đang thiếu quyền (Permission/Scope) từ Meta.\n[Cách khắc phục] Kiểm tra đã bật đủ quyền đăng bài & đọc tương tác cho " + platform.toUpperCase(Locale.ROOT) + " (FB: pages_show_list, pages_manage_posts, pages_read_engagement, pages_manage_engagement; IG: instagram_content_publish; Threads: threads_content_publish).";
        }
        if (low.contains("(#190)") || low.contains("expired") || low.contains("invalid oauth") || low.contains("malformed access token") || low.contains("failed to decode")) {
            return "[Nguyên nhân] Mã truy cập (Access Token) bị sai định dạng, đã hết hạn hoặc bị thu hồi (#190).\n[Cách khắc phục] Tạo lại Access Token mới (nếu dùng BM hãy tạo System User Token thời hạn Không bao giờ) rồi dán lại.";
        }
        if (low.contains("localhost") || low.contains("redirect_uri") || low.contains("url blocked")) {
            return "[Nguyên nhân] Redirect URI chưa khớp hoặc bị Meta/Threads chặn (Threads/TikTok yêu cầu https://).\n[Cách khắc phục] Copy đúng Redirect URI ở cột hướng dẫn dán vào App Meta, hoặc chuyển sang tab '🏢 Dùng BM / Direct Token' để dán Token trực tiếp.";
        }
        if (low.contains("unaudited_client_can_only_post_to_private_accounts")) {
            return "[Nguyên nhân] Ứng dụng TikTok chưa qua kiểm duyệt (Audit) nên TikTok chỉ cho phép đăng chế độ Chỉ mình tôi (SELF_ONLY).\n[Cách khắc phục] Vào Kết nối Mạng Xã Hội → bấm 'Cấu hình' trên thẻ kênh TikTok → chọn chế độ 'Chỉ mình tôi (An toàn)' hoặc 'Gửi vào Nháp TikTok'.";
        }
        if (low.contains("url_ownership_unverified") || low.contains("domain_not_verified")) {
            return "[Nguyên nhân] Tên miền chứa ảnh/video chưa được xác minh trên TikTok Developers (url_ownership_unverified).\n[Cách khắc phục] Vào TikTok Developers → Content Posting API → thêm & xác minh domain website HTTPS của bạn.";
        }
        if (low.contains("spam_risk_too_many_posts") || low.contains("rate_limit_exceeded")) {
            return "[Nguyên nhân] Tài khoản vừa đăng quá nhiều bài trong thời gian ngắn nên bị nền tảng tạm giới hạn (Rate Limit).\n[Cách khắc phục] Giãn cách lịch đăng tối thiểu 30–60 phút giữa các bài và thử lại sau.";
        }
        if (low.contains("media_url") || low.contains("aspect_ratio") || low.contains("invalid image")) {
            return "[Nguyên nhân] Ảnh/Video không phải URL HTTPS công khai hoặc sai tỷ lệ khung hình cho phép.\n[Cách khắc phục] Đảm bảo ảnh dùng link HTTPS công khai (không dùng localhost) và tỷ lệ 1:1 hoặc 4:5 cho Instagram.";
        }
        if (low.contains("unsupported get request") || low.contains("object with id")) {
            return "[Nguyên nhân] ID tài khoản (Page ID / IG ID 1784... / Threads ID) không tồn tại hoặc Token không có quyền truy cập ID này.\n[Cách khắc phục] Kiểm tra lại đúng dãy số ID và đảm bảo đã gán tài sản (Trang + Ứng dụng) cho System User với Toàn quyền kiểm soát.";
        }
        return "[Nguyên nhân] Meta API báo lỗi: " + raw + "\n[Cách khắc phục] Kiểm tra lại Token/App Secret, quyền (Scopes) và đảm bảo đã tắt Brave Shields (nếu dùng trình duyệt Brave).";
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

        // 3. Fetch Facebook Pages with pagination (up to 5 pages = 500 Fanpages / linked IGs)
        // First try with instagram_business_account; if Meta rejects that field (e.g. app lacks instagram_basic),
        // automatically retry with pure Facebook Page fields so Page linking never fails silently.
        String fieldsWithIg = "id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}";
        String fieldsPageOnly = "id,name,access_token,picture{url}";
        List<PendingAccountInternal> out = new ArrayList<>();
        java.util.Set<String> seenIds = new java.util.HashSet<>();

        boolean igFieldErrored = fetchFacebookAccountsPages(
                apiProps.fbGraphVersioned() + "/me/accounts?fields=" + enc(fieldsWithIg) + "&limit=100&access_token=" + enc(userToken),
                out,
                seenIds
        );
        if (igFieldErrored && out.isEmpty()) {
            LOG.infof("Retrying /me/accounts without instagram_business_account field for Facebook OAuth");
            fetchFacebookAccountsPages(
                    apiProps.fbGraphVersioned() + "/me/accounts?fields=" + enc(fieldsPageOnly) + "&limit=100&access_token=" + enc(userToken),
                    out,
                    seenIds
            );
        }

        // 4. Fallback for Meta New Pages Experience / Business Portfolio:
        // /me/accounts can return {"data":[]} even when user checked specific Pages in the OAuth dialog.
        // Inspect debug_token -> granular_scopes -> target_ids and resolve each granted Page directly.
        if (out.isEmpty()) {
            try {
                JsonNode dbg = getJson(apiProps.fbGraphVersioned() + "/debug_token"
                        + "?input_token=" + enc(userToken)
                        + "&access_token=" + enc(appId + "|" + appSecret));
                JsonNode dbgData = dbg.path("data");
                JsonNode gran = dbgData.path("granular_scopes");
                LOG.warnf("Facebook OAuth /me/accounts returned 0 pages; debug_token scopes=%s, granular_scopes=%s",
                        dbgData.path("scopes"), gran);
                if (gran.isArray()) {
                    for (JsonNode gs : gran) {
                        JsonNode targetIds = gs.path("target_ids");
                        if (!targetIds.isArray()) continue;
                        for (JsonNode tidNode : targetIds) {
                            String pid = tidNode.asText("");
                            if (pid.isBlank() || seenIds.contains("fb:" + pid)) continue;
                            try {
                                JsonNode p = getJson(apiProps.fbGraphVersioned() + "/" + enc(pid)
                                        + "?fields=" + enc(fieldsPageOnly)
                                        + "&access_token=" + enc(userToken));
                                String pageToken = p.path("access_token").asText("");
                                if (!pageToken.isBlank() && seenIds.add("fb:" + pid)) {
                                    out.add(new PendingAccountInternal(
                                            pid,
                                            "facebook",
                                            p.path("name").asText("Facebook Page " + pid),
                                            pid,
                                            p.path("picture").path("data").path("url").asText(""),
                                            pageToken,
                                            null,
                                            false
                                    ));
                                }
                            } catch (Exception pageEx) {
                                LOG.warnf("Failed resolving granular Page %s: %s", pid, pageEx.getMessage());
                            }
                        }
                    }
                }
            } catch (Exception dbgEx) {
                LOG.warnf("Facebook OAuth debug_token fallback failed: %s", dbgEx.getMessage());
            }
        }
        return out;
    }

    private boolean fetchFacebookAccountsPages(
            String firstUrl,
            List<PendingAccountInternal> out,
            java.util.Set<String> seenIds
    ) throws Exception {
        String nextUrl = firstUrl;
        int pageLoops = 0;
        while (nextUrl != null && !nextUrl.isBlank() && pageLoops < 5) {
            pageLoops++;
            JsonNode pagesJson = getJson(nextUrl);
            if (pagesJson.has("error")) {
                LOG.warnf("Facebook /me/accounts returned Meta error: %s", pagesJson.path("error"));
                return true;
            }
            JsonNode data = pagesJson.path("data");
            if (data.isArray()) {
                for (JsonNode p : data) {
                    String pageId = p.path("id").asText("");
                    String pageName = p.path("name").asText("Facebook Page");
                    String pageToken = p.path("access_token").asText("");
                    String pageAvatar = p.path("picture").path("data").path("url").asText("");
                    if (!pageId.isBlank() && !pageToken.isBlank() && seenIds.add("fb:" + pageId)) {
                        out.add(new PendingAccountInternal(
                                pageId, "facebook", pageName, pageId, pageAvatar, pageToken, null, false
                        ));
                        JsonNode ig = p.path("instagram_business_account");
                        if (ig != null && !ig.isMissingNode() && !ig.path("id").asText("").isBlank()) {
                            String igId = ig.path("id").asText("");
                            if (seenIds.add("ig:" + igId)) {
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
            }
            nextUrl = pagesJson.path("paging").path("next").asText("");
        }
        return false;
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
        if (me.has("error")) {
            LOG.warnf("Instagram Standalone /me returned error: %s", me.path("error"));
            throw new IllegalStateException(me.path("error").path("message").asText("Instagram /me error"));
        }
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
                + ",sessionId:\"" + safeSid + "\",message:\"" + safeMsg + "\"},window.location.origin);}}catch(e){}"
                + (ok ? "setTimeout(function(){window.close();},600);" : "")
                + "</script></body></html>";
    }

    private static String enc(String v) {
        return URLEncoder.encode(v == null ? "" : v, StandardCharsets.UTF_8);
    }
}
