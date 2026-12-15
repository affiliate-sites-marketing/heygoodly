package com.heygoodly.portal.modules.social.service;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

@ApplicationScoped
public class SocialPublishScheduler {

    private final SocialService socialService;

    @Inject
    public SocialPublishScheduler(SocialService socialService) {
        this.socialService = socialService;
    }

    @Scheduled(every = "60s", delayed = "30s")
    public void dispatchDueSocialPosts() {
        socialService.processDuePosts();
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
