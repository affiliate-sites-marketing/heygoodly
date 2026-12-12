package com.heygoodly.portal.modules.dashboard.service;

import com.heygoodly.portal.modules.affiliate.repository.AffiliateClickRepository;
import com.heygoodly.portal.modules.audit.entity.AuditLogEntity;
import com.heygoodly.portal.modules.audit.repository.AuditLogRepository;
import com.heygoodly.portal.modules.category.repository.CategoryRepository;
import com.heygoodly.portal.modules.feedback.repository.FeedbackRepository;
import com.heygoodly.portal.modules.media.repository.MediaItemRepository;
import com.heygoodly.portal.modules.menu.repository.MenuRepository;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.page.repository.PageRepository;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.role.repository.RoleRepository;
import com.heygoodly.portal.modules.store.entity.StoreEntity;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import com.heygoodly.portal.modules.subscriber.repository.SubscriberRepository;
import com.heygoodly.portal.modules.user.repository.UserRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@ApplicationScoped
public class DashboardService {

    private static final DateTimeFormatter LABEL_FMT = DateTimeFormatter.ofPattern("MMM dd");

    private final StoreRepository storeRepo;
    private final OfferRepository offerRepo;
    private final PostRepository postRepo;
    private final CategoryRepository categoryRepo;
    private final AffiliateClickRepository clickRepo;
    private final FeedbackRepository feedbackRepo;
    private final SubscriberRepository subscriberRepo;
    private final UserRepository userRepo;
    private final RoleRepository roleRepo;
    private final AuditLogRepository auditRepo;
    private final MediaItemRepository mediaRepo;
    private final MenuRepository menuRepo;
    private final PageRepository pageRepo;

    @Inject
    public DashboardService(
            StoreRepository storeRepo,
            OfferRepository offerRepo,
            PostRepository postRepo,
            CategoryRepository categoryRepo,
            AffiliateClickRepository clickRepo,
            FeedbackRepository feedbackRepo,
            SubscriberRepository subscriberRepo,
            UserRepository userRepo,
            RoleRepository roleRepo,
            AuditLogRepository auditRepo,
            MediaItemRepository mediaRepo,
            MenuRepository menuRepo,
            PageRepository pageRepo
    ) {
        this.storeRepo = storeRepo;
        this.offerRepo = offerRepo;
        this.postRepo = postRepo;
        this.categoryRepo = categoryRepo;
        this.clickRepo = clickRepo;
        this.feedbackRepo = feedbackRepo;
        this.subscriberRepo = subscriberRepo;
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.auditRepo = auditRepo;
        this.mediaRepo = mediaRepo;
        this.menuRepo = menuRepo;
        this.pageRepo = pageRepo;
    }

    public Map<String, Object> getStats(int days) {
        long totalStores = storeRepo.countAllNotDeleted();
        long activeStores = storeRepo.countActive();
        long featuredStores = storeRepo.countFeatured();
        long totalOffers = offerRepo.countAllNotDeleted();
        long activeOffers = offerRepo.countActive();
        long couponCodes = offerRepo.countActiveCouponCodes();
        long deals = Math.max(0L, activeOffers - couponCodes);
        long verifiedOffers = offerRepo.countVerified();
        long exclusiveOffers = offerRepo.countExclusive();
        long totalPosts = postRepo.countAllNotDeleted();
        long publishedPosts = postRepo.countPublished();
        long totalViews = postRepo.sumTotalViews();
        long totalCategories = categoryRepo.countAllNotDeleted();
        long totalClicks = clickRepo.count();
        long unreadFeedbacks = feedbackRepo.countUnread();
        long pendingReports = feedbackRepo.countUnreadByType("BROKEN_CODE");
        long activeSubscribers = subscriberRepo.countActive();
        long usersCount = userRepo.countAllNotDeleted();
        long rolesCount = roleRepo.count();
        long auditLogsCount = auditRepo.count();
        long mediaCount = mediaRepo.count();
        long menusCount = menuRepo.count();
        long pagesCount = pageRepo.countAllNotDeleted();

        Map<Long, Long> storeOfferCounts = offerRepo.countActiveByStoreIds();
        Map<Long, String> storeNames = new HashMap<>();
        for (StoreEntity s : storeRepo.findAllNotDeleted()) {
            storeNames.put(s.id, s.name);
        }

        List<Map<String, Object>> topStores = storeRepo.findTopByVisits(5).stream()
                .map(s -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", s.id);
                    m.put("name", s.name);
                    m.put("slug", s.slug);
                    m.put("logo", s.logo);
                    m.put("website", s.afWebsite);
                    m.put("clicks", s.afVisitCount != null ? s.afVisitCount : 0L);
                    m.put("ratingScore", s.ratingScore != null ? s.ratingScore : 0);
                    m.put("ratingCount", s.ratingCount != null ? s.ratingCount : 0);
                    m.put("activeOffersCount", storeOfferCounts.getOrDefault(s.id, 0L));
                    return m;
                }).toList();

        List<Map<String, Object>> topOffers = offerRepo.findTopActive(5).stream()
                .map(o -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", o.id);
                    m.put("storeId", o.storeId);
                    m.put("storeName", storeNames.getOrDefault(o.storeId, ""));
                    m.put("name", o.name);
                    m.put("discountValue", o.discountValue);
                    m.put("code", o.code);
                    m.put("usesCount", 0);
                    return m;
                }).toList();

        List<Map<String, Object>> recentActivities = auditRepo.findRecent(10).stream()
                .map(DashboardService::toActivityMap).toList();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalClicks", totalClicks);
        stats.put("activeStoresCount", activeStores);
        stats.put("featuredStoresCount", featuredStores);
        stats.put("activeOffersCount", activeOffers);
        stats.put("couponCodesCount", couponCodes);
        stats.put("dealsCount", deals);
        stats.put("exclusiveOffersCount", exclusiveOffers);
        stats.put("verifiedOffersCount", verifiedOffers);
        stats.put("totalArticleViews", totalViews);
        stats.put("postsCount", totalPosts);
        stats.put("categoriesCount", totalCategories);
        stats.put("subscribersCount", activeSubscribers);
        stats.put("unreadFeedbackCount", unreadFeedbacks);
        stats.put("pendingUserReportsCount", pendingReports);
        stats.put("unreadInquiriesCount", Math.max(0L, unreadFeedbacks - pendingReports));
        stats.put("peakClicks", 0L);
        stats.put("avgDailyClicks", 0L);
        stats.put("clicksGrowthRate", 0.0);
        stats.put("usersCount", usersCount);
        stats.put("rolesCount", rolesCount);
        stats.put("auditLogsCount", auditLogsCount);
        stats.put("mediaCount", mediaCount);
        stats.put("menusCount", menusCount);
        stats.put("pagesCount", pagesCount);
        stats.put("topStores", topStores);
        stats.put("topOffers", topOffers);
        stats.put("recentActivities", recentActivities);
        stats.put("chart7d", buildEmptyChart(7));
        stats.put("chart30d", buildEmptyChart(30));
        stats.put("chart90d", buildEmptyChart(90));
        stats.put("clickSources", List.of());
        stats.put("topConvertingPosts", List.of());
        stats.put("topSubIds", List.of());

        stats.put("totalStores", totalStores);
        stats.put("totalOffers", totalOffers);
        stats.put("publishedPosts", publishedPosts);
        stats.put("rangeDays", days);
        return stats;
    }

    private static Map<String, Object> toActivityMap(AuditLogEntity a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.id);
        m.put("action", a.action);
        m.put("module", a.module);
        m.put("resourceName", a.resourceName);
        m.put("userEmail", a.userEmail);
        m.put("createdAt", a.createdAt != null ? a.createdAt.toString() : Instant.now().toString());
        return m;
    }

    private List<Map<String, Object>> buildEmptyChart(int days) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<Map<String, Object>> points = new ArrayList<>(days);
        for (int i = days - 1; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("date", d.format(LABEL_FMT));
            pt.put("clicks", 0);
            pt.put("conversions", 0);
            points.add(pt);
        }
        return points;
    }
}
