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
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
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
    private final EntityManager em;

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
            PageRepository pageRepo,
            EntityManager em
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
        this.em = em;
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
        long trackingClicks = countTrackingClicks();
        long totalClicks = clickRepo.count() + trackingClicks;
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
        // Real Telemetry: 90-day Clicks & Conversions Series, Traffic Sources, Device Breakdown, Top Posts
        Map<LocalDate, Long> dailyClicks = queryDailyClicks(90);
        Map<LocalDate, Long> dailyConversions = queryDailyConversions(90);
        List<Map<String, Object>> chart7d = buildChart(7, dailyClicks, dailyConversions);
        List<Map<String, Object>> chart30d = buildChart(30, dailyClicks, dailyConversions);
        List<Map<String, Object>> chart90d = buildChart(90, dailyClicks, dailyConversions);

        long peakClicks = chart30d.stream()
                .mapToLong(p -> ((Number) p.getOrDefault("clicks", 0)).longValue())
                .max().orElse(0L);
        long sum30dClicks = chart30d.stream()
                .mapToLong(p -> ((Number) p.getOrDefault("clicks", 0)).longValue())
                .sum();
        long avgDailyClicks = Math.round(sum30dClicks / 30.0);

        long recent15d = chart30d.subList(15, 30).stream()
                .mapToLong(p -> ((Number) p.getOrDefault("clicks", 0)).longValue()).sum();
        long prev15d = chart30d.subList(0, 15).stream()
                .mapToLong(p -> ((Number) p.getOrDefault("clicks", 0)).longValue()).sum();
        double clicksGrowthRate = prev15d > 0
                ? Math.round(((recent15d - prev15d) * 1000.0) / prev15d) / 10.0
                : (recent15d > 0 ? 100.0 : 0.0);

        List<Map<String, Object>> clickSources = queryClickSources(90);
        List<Map<String, Object>> deviceBreakdown = queryDeviceBreakdown(90);
        List<Map<String, Object>> topConvertingPosts = queryTopPosts(6);

        stats.put("peakClicks", peakClicks);
        stats.put("avgDailyClicks", avgDailyClicks);
        stats.put("clicksGrowthRate", clicksGrowthRate);
        stats.put("usersCount", usersCount);
        stats.put("rolesCount", rolesCount);
        stats.put("auditLogsCount", auditLogsCount);
        stats.put("mediaCount", mediaCount);
        stats.put("menusCount", menusCount);
        stats.put("pagesCount", pagesCount);
        stats.put("topStores", topStores);
        stats.put("topOffers", topOffers);
        stats.put("recentActivities", recentActivities);
        stats.put("chart7d", chart7d);
        stats.put("chart30d", chart30d);
        stats.put("chart90d", chart90d);
        stats.put("clickSources", clickSources);
        stats.put("deviceBreakdown", deviceBreakdown);
        stats.put("topConvertingPosts", topConvertingPosts);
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

    private long countTrackingClicks() {
        try {
            Object res = em.createNativeQuery("SELECT COUNT(*) FROM affiliate_tracking_clicks").getSingleResult();
            return res instanceof Number n ? n.longValue() : 0L;
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private Map<LocalDate, Long> queryDailyClicks(int days) {
        Map<LocalDate, Long> map = new HashMap<>();
        Instant cutoff = Instant.now().minus(days, ChronoUnit.DAYS);
        String[] queries = {
                "SELECT CAST(created_at AT TIME ZONE 'UTC' AS DATE) AS d, COUNT(*) FROM affiliate_clicks WHERE created_at >= :cutoff GROUP BY d",
                "SELECT CAST(created_at AT TIME ZONE 'UTC' AS DATE) AS d, COUNT(*) FROM affiliate_tracking_clicks WHERE created_at >= :cutoff GROUP BY d"
        };
        for (String sql : queries) {
            try {
                @SuppressWarnings("unchecked")
                List<Object[]> rows = em.createNativeQuery(sql)
                        .setParameter("cutoff", cutoff)
                        .getResultList();
                for (Object[] row : rows) {
                    LocalDate d = toLocalDate(row[0]);
                    long cnt = row[1] instanceof Number n ? n.longValue() : 0L;
                    if (d != null) {
                        map.merge(d, cnt, Long::sum);
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return map;
    }

    private Map<LocalDate, Long> queryDailyConversions(int days) {
        Map<LocalDate, Long> map = new HashMap<>();
        Instant cutoff = Instant.now().minus(days, ChronoUnit.DAYS);
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery(
                    "SELECT CAST(created_at AT TIME ZONE 'UTC' AS DATE) AS d, COUNT(*) FROM affiliate_conversions WHERE created_at >= :cutoff GROUP BY d"
            ).setParameter("cutoff", cutoff).getResultList();
            for (Object[] row : rows) {
                LocalDate d = toLocalDate(row[0]);
                long cnt = row[1] instanceof Number n ? n.longValue() : 0L;
                if (d != null) {
                    map.merge(d, cnt, Long::sum);
                }
            }
        } catch (Exception ignored) {
        }
        return map;
    }

    private List<Map<String, Object>> queryClickSources(int days) {
        Map<String, Long> totals = new HashMap<>();
        Instant cutoff = Instant.now().minus(days, ChronoUnit.DAYS);
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery(
                    "SELECT utm_source, referer_url FROM affiliate_clicks WHERE created_at >= :cutoff"
            ).setParameter("cutoff", cutoff).getResultList();
            for (Object[] r : rows) {
                String src = classifySource(asStr(r[0]), asStr(r[1]), null);
                totals.merge(src, 1L, Long::sum);
            }
        } catch (Exception ignored) {
        }
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery(
                    "SELECT utm_source, source_domain, platform FROM affiliate_tracking_clicks WHERE created_at >= :cutoff"
            ).setParameter("cutoff", cutoff).getResultList();
            for (Object[] r : rows) {
                String src = classifySource(asStr(r[0]), asStr(r[1]), asStr(r[2]));
                totals.merge(src, 1L, Long::sum);
            }
        } catch (Exception ignored) {
        }

        long grandTotal = totals.values().stream().mapToLong(Long::longValue).sum();
        if (grandTotal == 0) return List.of();

        return totals.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
                .limit(6)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("source", e.getKey().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_"));
                    m.put("label", e.getKey());
                    m.put("clicks", e.getValue());
                    m.put("clicks30d", e.getValue());
                    m.put("sharePercent", Math.round((e.getValue() * 1000.0) / grandTotal) / 10.0);
                    return m;
                }).toList();
    }

    private List<Map<String, Object>> queryDeviceBreakdown(int days) {
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("Desktop", 0L);
        counts.put("Mobile", 0L);
        counts.put("Tablet", 0L);
        Instant cutoff = Instant.now().minus(days, ChronoUnit.DAYS);
        String[] queries = {
                "SELECT user_agent FROM affiliate_clicks WHERE created_at >= :cutoff",
                "SELECT user_agent FROM affiliate_tracking_clicks WHERE created_at >= :cutoff"
        };
        for (String sql : queries) {
            try {
                @SuppressWarnings("unchecked")
                List<Object> rows = em.createNativeQuery(sql)
                        .setParameter("cutoff", cutoff)
                        .getResultList();
                for (Object r : rows) {
                    String dev = classifyDevice(asStr(r));
                    counts.merge(dev, 1L, Long::sum);
                }
            } catch (Exception ignored) {
            }
        }

        long grandTotal = counts.values().stream().mapToLong(Long::longValue).sum();
        if (grandTotal == 0) return List.of();

        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, Long> e : counts.entrySet()) {
            if (e.getValue() <= 0) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("device", e.getKey().toLowerCase(Locale.ROOT));
            m.put("label", e.getKey());
            m.put("clicks", e.getValue());
            m.put("sharePercent", Math.round((e.getValue() * 1000.0) / grandTotal) / 10.0);
            out.add(m);
        }
        return out;
    }

    private List<Map<String, Object>> queryTopPosts(int limit) {
        try {
            @SuppressWarnings("unchecked")
            List<Object[]> rows = em.createNativeQuery(
                    "SELECT id, slug, title, COALESCE(view_count, 0) FROM posts WHERE is_deleted = false ORDER BY COALESCE(view_count, 0) DESC, created_at DESC LIMIT :lim"
            ).setParameter("lim", limit).getResultList();
            List<Map<String, Object>> out = new ArrayList<>(rows.size());
            for (Object[] r : rows) {
                long views = r[3] instanceof Number n ? n.longValue() : 0L;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("postId", r[0] instanceof Number n ? n.longValue() : null);
                m.put("slug", asStr(r[1]));
                m.put("title", asStr(r[2]));
                m.put("views", views);
                m.put("clicks", 0L);
                m.put("clicks30d", 0L);
                m.put("ctrPercent", 0.0);
                out.add(m);
            }
            return out;
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private static String classifySource(String utmSource, String refererOrDomain, String platform) {
        String combined = (
                (utmSource != null ? utmSource : "") + " " +
                (platform != null ? platform : "") + " " +
                (refererOrDomain != null ? refererOrDomain : "")
        ).toLowerCase(Locale.ROOT).trim();
        if (combined.isEmpty()) return "Direct";
        if (combined.contains("google") || combined.contains("bing") || combined.contains("duckduckgo") || combined.contains("yahoo")) {
            return "Google / Search";
        }
        if (combined.contains("facebook") || combined.contains("fb.") || combined.equals("fb") || combined.contains("meta")) {
            return "Facebook";
        }
        if (combined.contains("instagram") || combined.equals("ig")) return "Instagram";
        if (combined.contains("tiktok")) return "TikTok";
        if (combined.contains("pinterest") || combined.contains("pin.it")) return "Pinterest";
        if (combined.contains("threads")) return "Threads";
        if (combined.contains("twitter") || combined.contains("t.co") || combined.equals("x")) return "X / Twitter";
        if (combined.contains("youtube") || combined.contains("youtu.be")) return "YouTube";
        if (combined.contains("reddit")) return "Reddit";
        if (combined.contains("localhost") || combined.contains("127.0.0.1")) return "Direct";
        return "Referral / Organic";
    }

    private static String classifyDevice(String ua) {
        if (ua == null || ua.isBlank()) return "Desktop";
        String lower = ua.toLowerCase(Locale.ROOT);
        if (lower.contains("ipad") || lower.contains("tablet") || lower.contains("playbook") || lower.contains("silk")) {
            return "Tablet";
        }
        if (lower.contains("mobi") || lower.contains("android") || lower.contains("iphone") || lower.contains("ipod") || lower.contains("blackberry")) {
            return "Mobile";
        }
        return "Desktop";
    }

    private static String asStr(Object obj) {
        return obj == null ? "" : String.valueOf(obj);
    }

    private static LocalDate toLocalDate(Object obj) {
        if (obj == null) return null;
        if (obj instanceof LocalDate ld) return ld;
        if (obj instanceof java.sql.Date sd) return sd.toLocalDate();
        try {
            return LocalDate.parse(String.valueOf(obj).substring(0, 10));
        } catch (Exception ignored) {
            return null;
        }
    }

    private List<Map<String, Object>> buildChart(int days, Map<LocalDate, Long> dailyClicks, Map<LocalDate, Long> dailyConversions) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<Map<String, Object>> points = new ArrayList<>(days);
        for (int i = days - 1; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            Map<String, Object> pt = new LinkedHashMap<>();
            pt.put("date", d.format(LABEL_FMT));
            pt.put("clicks", dailyClicks.getOrDefault(d, 0L));
            pt.put("conversions", dailyConversions.getOrDefault(d, 0L));
            points.add(pt);
        }
        return points;
    }
}
