package com.heygoodly.portal.modules.feedback.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.feedback.entity.FeedbackEntity;
import com.heygoodly.portal.modules.feedback.repository.FeedbackRepository;
import com.heygoodly.portal.modules.setting.service.TelegramNotificationService;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.List;

@ApplicationScoped
public class FeedbackService {

    public record FeedbackRequest(@NotBlank String name, @NotBlank @Email String email, String phone, String type, @NotBlank String message) {}
    public record FeedbackResponse(Long id, String name, String email, String phone, String type, String message, boolean isRead, Instant createdAt) {}

    private final FeedbackRepository feedbackRepo;
    private final TelegramNotificationService telegramService;

    @Inject
    public FeedbackService(FeedbackRepository feedbackRepo, TelegramNotificationService telegramService) {
        this.feedbackRepo = feedbackRepo;
        this.telegramService = telegramService;
    }

    @Transactional
    public FeedbackResponse submit(FeedbackRequest req) {
        FeedbackEntity f = new FeedbackEntity();
        f.name = req.name().trim();
        f.email = req.email().trim();
        f.phone = req.phone();
        f.type = (req.type() != null && !req.type().isBlank()) ? req.type().trim().toUpperCase() : "GENERAL";
        f.message = req.message().trim();
        feedbackRepo.persist(f);
        telegramService.notifyCustomerInquiry(f.name, f.email, f.type, f.message);
        return toDto(f);
    }

    public PageResponse<FeedbackResponse> listAdmin(int page, int size, Boolean isRead, String type, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder("1 = 1");
        Parameters params = new Parameters();
        if (isRead != null) { where.append(" and isRead = :isRead"); params.and("isRead", isRead); }
        if (type != null && !type.isBlank()) { where.append(" and upper(type) = upper(:type)"); params.and("type", type.trim()); }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(email) like lower(:q) or lower(message) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        PanacheQuery<FeedbackEntity> query = feedbackRepo.find(where.toString(), Sort.by("createdAt", Sort.Direction.Descending), params);
        long total = query.count();
        List<FeedbackResponse> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDto).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    @Transactional
    public FeedbackResponse markRead(Long id) {
        FeedbackEntity f = feedbackRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Feedback not found: " + id));
        f.isRead = true;
        return toDto(f);
    }

    @Transactional
    public void delete(Long id) {
        FeedbackEntity f = feedbackRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Feedback not found: " + id));
        feedbackRepo.delete(f);
    }

    private FeedbackResponse toDto(FeedbackEntity f) {
        return new FeedbackResponse(f.id, f.name, f.email, f.phone, f.type, f.message, Boolean.TRUE.equals(f.isRead), f.createdAt);
    }
}
