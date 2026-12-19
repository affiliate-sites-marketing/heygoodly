package com.heygoodly.portal.modules.social.service;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

@ApplicationScoped
public class SocialPublishScheduler {

    private final SocialService socialService;
    private final SocialCommentService commentService;
    private final DirectMetaPublisher directPublisher;

    @Inject
    public SocialPublishScheduler(
            SocialService socialService,
            SocialCommentService commentService,
            DirectMetaPublisher directPublisher
    ) {
        this.socialService = socialService;
        this.commentService = commentService;
        this.directPublisher = directPublisher;
    }

    @Scheduled(every = "60s", delayed = "30s")
    public void dispatchDueSocialPosts() {
        socialService.processDuePosts();
    }

    @Scheduled(every = "5m", delayed = "2m")
    public void processKeywordAutoReplies() {
        try {
            commentService.processKeywordAutoReplies();
        } catch (Exception ignored) {}
    }

    @Scheduled(every = "12h", delayed = "10m")
    public void refreshDirectSocialTokens() {
        try {
            directPublisher.refreshExpiringDirectTokens();
        } catch (Exception ignored) {}
    }

    @Scheduled(every = "30m", delayed = "5m")
    public void syncPostizStatusesAndEvergreen() {
        try {
            socialService.syncRemoteStatusesAndAnalytics();
        } catch (Exception ignored) {}
        try {
            socialService.processDueEvergreenReposts();
        } catch (Exception ignored) {}
    }
}
