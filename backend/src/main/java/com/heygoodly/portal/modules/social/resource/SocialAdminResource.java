package com.heygoodly.portal.modules.social.resource;

import com.heygoodly.portal.common.dto.ApiResponse;
import com.heygoodly.portal.modules.social.entity.SocialChannelEntity;
import com.heygoodly.portal.modules.social.entity.SocialConnectionEntity;
import com.heygoodly.portal.modules.social.entity.SocialPostEntity;
import com.heygoodly.portal.modules.social.entity.SocialShareRuleEntity;
import com.heygoodly.portal.modules.social.service.DirectSocialAppService;
import com.heygoodly.portal.modules.social.service.DirectSocialOAuthService;
import com.heygoodly.portal.modules.social.service.SocialCommentService;
import com.heygoodly.portal.modules.social.service.SocialService;
import io.quarkus.runtime.annotations.RegisterForReflection;
import io.smallrye.common.annotation.RunOnVirtualThread;
import jakarta.inject.Inject;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Path("/api/v1/admin/social")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RunOnVirtualThread
public class SocialAdminResource {

    public record ConnectionRequest(String apiBaseUrl, String apiKey, String defaultTimezone, List<String> queueTimeSlots) {}
    public record ChannelSettingsRequest(Map<String, Object> platformSettings) {}
    public record ChannelToggleRequest(boolean active) {}
    public record EvergreenRequest(boolean enabled, Integer intervalDays) {}
    @RegisterForReflection
    public record DirectOAuthUrlRequest(String origin) {}
    @RegisterForReflection
    public record ConfirmConnectRequest(String sessionId, List<String> externalIds) {}
    public record ConnectIgTokenRequest(String directAppId, String accessToken, String igAccountId) {}
    @RegisterForReflection
    public record ReplyCommentRequest(String message) {}
    @RegisterForReflection
    public record SuggestReplyRequest(String customerComment, String lang) {}
    @RegisterForReflection
    public record HideCommentRequest(boolean hide) {}

    private final SocialService socialService;
    private final DirectSocialAppService directAppService;
    private final DirectSocialOAuthService directOAuthService;
    private final SocialCommentService commentService;
    private final String postizCookieDomain;

    @Inject
    public SocialAdminResource(
            SocialService socialService,
            DirectSocialAppService directAppService,
            DirectSocialOAuthService directOAuthService,
            SocialCommentService commentService,
            @ConfigProperty(name = "app.social.postiz-cookie-domain") Optional<String> postizCookieDomain
    ) {
        this.socialService = socialService;
        this.directAppService = directAppService;
        this.directOAuthService = directOAuthService;
        this.commentService = commentService;
        this.postizCookieDomain = postizCookieDomain.map(String::trim).orElse("");
    }

    @GET @Path("/overview")
    public ApiResponse<SocialService.SocialOverviewDto> overview() {
        return ApiResponse.ok(socialService.getOverview());
    }

    @GET @Path("/connection")
    public ApiResponse<SocialConnectionEntity> getConnection() {
        return ApiResponse.ok(socialService.getConnection());
    }

    @PUT @Path("/connection")
    public ApiResponse<SocialConnectionEntity> saveConnection(ConnectionRequest req) {
        return ApiResponse.ok(socialService.saveConnection(req.apiBaseUrl(), req.apiKey(), req.defaultTimezone(), req.queueTimeSlots()));
    }

    @POST @Path("/postiz/auto-connect")
    public Response autoConnectPostiz() {
        SocialService.PostizAutoConnectResult res = socialService.autoConnectPostizFromCoreHub();
        Response.ResponseBuilder builder = Response.ok(ApiResponse.ok(Map.of(
                "dashboardUrl", res.dashboardUrl(),
                "apiBaseUrl", res.apiBaseUrl(),
                "organizationId", res.organizationId(),
                "organizationName", res.organizationName(),
                "syncedChannels", res.syncedChannels(),
                "connected", true
        )));
        String domainAttr = !postizCookieDomain.isBlank() ? "; Domain=" + postizCookieDomain + "; Secure" : "";
        if (res.ssoAuthToken() != null && !res.ssoAuthToken().isBlank()) {
            builder.header("Set-Cookie", "auth=" + res.ssoAuthToken() + "; Path=/; Max-Age=604800; SameSite=Lax" + domainAttr);
        }
        if (res.organizationId() != null && !res.organizationId().isBlank()) {
            builder.header("Set-Cookie", "showorg=" + res.organizationId() + "; Path=/; Max-Age=604800; SameSite=Lax" + domainAttr);
        }
        return builder.build();
    }

    @GET @Path("/providers")
    public ApiResponse<List<SocialService.PostizProviderItem>> listProviders() {
        return ApiResponse.ok(socialService.listAvailablePostizProviders());
    }

    @POST @Path("/providers/{identifier}/connect-url")
    public Response requestProviderConnectUrl(@PathParam("identifier") String identifier) {
        SocialService.PostizConnectUrlDto res = socialService.requestPostizConnectUrl(identifier);
        Response.ResponseBuilder builder = Response.ok(ApiResponse.ok(Map.of(
                "identifier", res.identifier(),
                "oauthUrl", res.oauthUrl(),
                "organizationId", res.organizationId(),
                "organizationName", res.organizationName(),
                "dashboardUrl", res.dashboardUrl()
        )));
        String domainAttr = !postizCookieDomain.isBlank() ? "; Domain=" + postizCookieDomain + "; Secure" : "";
        if (res.ssoAuthToken() != null && !res.ssoAuthToken().isBlank()) {
            builder.header("Set-Cookie", "auth=" + res.ssoAuthToken() + "; Path=/; Max-Age=604800; SameSite=Lax" + domainAttr);
        }
        if (res.organizationId() != null && !res.organizationId().isBlank()) {
            builder.header("Set-Cookie", "showorg=" + res.organizationId() + "; Path=/; Max-Age=604800; SameSite=Lax" + domainAttr);
        }
        return builder.build();
    }

    @POST @Path("/channels/sync")
    public ApiResponse<List<SocialChannelEntity>> syncChannels() {
        return ApiResponse.ok(socialService.syncChannels());
    }

    @GET @Path("/channels")
    public ApiResponse<List<SocialChannelEntity>> listChannels() {
        return ApiResponse.ok(socialService.listChannels());
    }

    @PUT @Path("/channels/{id}/settings")
    public ApiResponse<SocialChannelEntity> saveChannelSettings(@PathParam("id") Long id, ChannelSettingsRequest req) {
        return ApiResponse.ok(socialService.saveChannelSettings(id, req != null ? req.platformSettings() : Map.of()));
    }

    @PUT @Path("/channels/{id}/toggle")
    public ApiResponse<SocialChannelEntity> toggleChannel(@PathParam("id") Long id, ChannelToggleRequest req) {
        return ApiResponse.ok(socialService.toggleChannelActive(id, req != null && req.active()));
    }

    @DELETE @Path("/channels/{id}")
    public ApiResponse<Void> disconnectChannel(@PathParam("id") Long id) {
        socialService.disconnectChannel(id);
        return ApiResponse.ok("Social channel disconnected", null);
    }

    // ---- Direct Multi-App Management (Facebook / Instagram Standalone — zero restart) ----

    @GET @Path("/direct/apps")
    public ApiResponse<List<DirectSocialAppService.DirectAppViewDto>> listDirectApps() {
        return ApiResponse.ok(directAppService.listApps());
    }

    @POST @Path("/direct/apps")
    public ApiResponse<DirectSocialAppService.DirectAppViewDto> saveDirectApp(DirectSocialAppService.SaveDirectAppRequest req) {
        return ApiResponse.ok(directAppService.saveApp(req));
    }

    @DELETE @Path("/direct/apps/{id}")
    public ApiResponse<Void> deleteDirectApp(@PathParam("id") String id) {
        directAppService.deleteApp(id);
        return ApiResponse.ok("App deleted", null);
    }

    @POST @Path("/direct/apps/{id}/oauth-url")
    public ApiResponse<Map<String, Object>> buildDirectOAuthUrl(@PathParam("id") String id, DirectOAuthUrlRequest req) {
        return ApiResponse.ok(directOAuthService.buildOAuthUrl(id, req != null ? req.origin() : ""));
    }

    @GET @Path("/direct/pending/{sessionId}")
    public ApiResponse<List<DirectSocialOAuthService.PendingAccountView>> listPendingDirectAccounts(@PathParam("sessionId") String sessionId) {
        return ApiResponse.ok(directOAuthService.getPendingAccounts(sessionId));
    }

    @POST @Path("/direct/connect-accounts")
    public ApiResponse<List<SocialChannelEntity>> confirmDirectAccounts(ConfirmConnectRequest req) {
        List<SocialChannelEntity> saved = directOAuthService.confirmConnectAccounts(
                req != null ? req.sessionId() : null,
                req != null ? req.externalIds() : List.of()
        );
        return ApiResponse.ok(saved.stream().map(socialService::sanitizeChannelForView).toList());
    }

    @POST @Path("/direct/connect-ig-token")
    public ApiResponse<List<SocialChannelEntity>> connectInstagramByToken(ConnectIgTokenRequest req) {
        List<SocialChannelEntity> saved = directOAuthService.connectInstagramByToken(
                req != null ? req.directAppId() : null,
                req != null ? req.accessToken() : null,
                req != null ? req.igAccountId() : null
        );
        return ApiResponse.ok(saved.stream().map(socialService::sanitizeChannelForView).toList());
    }

    // ---- Comment Inbox, AI Reply, Hide Spam & Keyword Auto-Reply ----

    @GET @Path("/targets/{targetId}/comments")
    public ApiResponse<List<SocialCommentService.SocialCommentDto>> listTargetComments(@PathParam("targetId") Long targetId) {
        return ApiResponse.ok(commentService.listComments(targetId));
    }

    @POST @Path("/targets/{targetId}/comments/{commentId}/reply")
    public ApiResponse<Map<String, Object>> replyTargetComment(
            @PathParam("targetId") Long targetId,
            @PathParam("commentId") String commentId,
            ReplyCommentRequest req
    ) {
        return ApiResponse.ok(commentService.replyToComment(targetId, commentId, req != null ? req.message() : ""));
    }

    @POST @Path("/targets/{targetId}/comments/ai-suggest")
    public ApiResponse<Map<String, Object>> suggestAiCommentReply(
            @PathParam("targetId") Long targetId,
            SuggestReplyRequest req
    ) {
        return ApiResponse.ok(commentService.suggestAiReply(
                targetId,
                req != null ? req.customerComment() : "",
                req != null ? req.lang() : "vi"
        ));
    }

    @POST @Path("/targets/{targetId}/comments/{commentId}/hide")
    public ApiResponse<Map<String, Object>> hideTargetComment(
            @PathParam("targetId") Long targetId,
            @PathParam("commentId") String commentId,
            HideCommentRequest req
    ) {
        return ApiResponse.ok(commentService.toggleHideComment(targetId, commentId, req != null && req.hide()));
    }

    @PUT @Path("/channels/{id}/auto-reply")
    public ApiResponse<SocialChannelEntity> saveChannelAutoReply(
            @PathParam("id") Long id,
            SocialCommentService.AutoReplyConfigRequest req
    ) {
        return ApiResponse.ok(socialService.sanitizeChannelForView(commentService.saveAutoReplyConfig(id, req)));
    }

    @GET @Path("/channels/{id}/options")
    public ApiResponse<List<Map<String, Object>>> fetchChannelOptions(
            @PathParam("id") Long id,
            @QueryParam("method") String method
    ) {
        return ApiResponse.ok(socialService.fetchChannelPlatformOptions(id, method));
    }

    @GET @Path("/channels/{id}/next-slot")
    public ApiResponse<Map<String, Object>> findNextSlot(@PathParam("id") Long id) {
        return ApiResponse.ok(socialService.findNextSlotForChannel(id));
    }

    @GET @Path("/channels/{id}/analytics")
    public ApiResponse<Map<String, Object>> getChannelAnalytics(
            @PathParam("id") Long id,
            @QueryParam("days") @DefaultValue("30") int days
    ) {
        return ApiResponse.ok(socialService.getChannelAnalytics(id, days));
    }

    @POST @Path("/channels/{id}/test")
    public ApiResponse<Map<String, Object>> testChannel(@PathParam("id") Long id) {
        return ApiResponse.ok(socialService.testChannelConnection(id));
    }

    @GET @Path("/rules")
    public ApiResponse<List<SocialShareRuleEntity>> listRules() {
        return ApiResponse.ok(socialService.listRules());
    }

    @POST @Path("/rules")
    public ApiResponse<SocialShareRuleEntity> saveRule(SocialShareRuleEntity req) {
        return ApiResponse.ok(socialService.saveRule(req));
    }

    @POST @Path("/generate-captions")
    public ApiResponse<Map<String, Object>> generateCaptions(SocialService.GenerateCaptionsRequest req) {
        return ApiResponse.ok(socialService.generateFourTones(req));
    }

    @GET @Path("/posts")
    public ApiResponse<List<SocialPostEntity>> listPosts(
            @QueryParam("status") String status,
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("30") int size
    ) {
        return ApiResponse.ok(socialService.listPosts(status, page, size));
    }

    @GET @Path("/posts/detailed")
    public ApiResponse<List<SocialService.SocialPostWithTargetsDto>> listPostsDetailed(
            @QueryParam("status") String status,
            @QueryParam("page") @DefaultValue("0") int page,
            @QueryParam("size") @DefaultValue("30") int size
    ) {
        return ApiResponse.ok(socialService.listPostsWithTargets(status, page, size));
    }

    @POST @Path("/posts/sync-status")
    public ApiResponse<Map<String, Object>> syncPostStatuses() {
        return ApiResponse.ok(socialService.syncRemoteStatusesAndAnalytics());
    }

    @POST @Path("/posts")
    public ApiResponse<SocialPostEntity> createPost(SocialService.CreateSocialPostRequest req) {
        return ApiResponse.created(socialService.createPost(req));
    }

    @POST @Path("/posts/{id}/retry")
    public ApiResponse<SocialPostEntity> retryPost(@PathParam("id") Long id) {
        return ApiResponse.ok(socialService.retryPost(id));
    }

    @PUT @Path("/posts/{id}/evergreen")
    public ApiResponse<SocialPostEntity> toggleEvergreen(@PathParam("id") Long id, EvergreenRequest req) {
        return ApiResponse.ok(socialService.toggleEvergreen(id, req != null && req.enabled(), req != null ? req.intervalDays() : null));
    }

    @POST @Path("/posts/{id}/repost-now")
    public ApiResponse<SocialPostEntity> repostNow(@PathParam("id") Long id) {
        return ApiResponse.created(socialService.triggerEvergreenRepostNow(id));
    }

    @DELETE @Path("/posts/{id}")
    public ApiResponse<Void> deletePost(@PathParam("id") Long id) {
        socialService.deletePost(id);
        return ApiResponse.ok("Social post deleted", null);
    }
}
