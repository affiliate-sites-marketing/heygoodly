package com.heygoodly.portal.modules.subscriber.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.subscriber.entity.SubscriberEntity;
import com.heygoodly.portal.modules.subscriber.repository.SubscriberRepository;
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
public class SubscriberService {

    public record SubscriberRequest(@NotBlank @Email String email, String source) {}
    public record SubscriberResponse(Long id, String email, String status, String source, String ipAddress, Instant subscribedAt, Instant unsubscribedAt) {}

    private final SubscriberRepository subscriberRepo;

    @Inject
    public SubscriberService(SubscriberRepository subscriberRepo) {
        this.subscriberRepo = subscriberRepo;
    }

    @Transactional
    public SubscriberResponse subscribe(SubscriberRequest req, String xff) {
        String email = req.email().trim().toLowerCase();
        SubscriberEntity existing = subscriberRepo.findByEmailIgnoreCase(email).orElse(null);
        if (existing != null) {
            existing.status = "ACTIVE";
            existing.unsubscribedAt = null;
            return toDto(existing);
        }
        SubscriberEntity s = new SubscriberEntity();
        s.email = email;
        s.source = (req.source() != null && !req.source().isBlank()) ? req.source().trim() : "homepage_footer";
        s.ipAddress = (xff != null && !xff.isBlank()) ? xff.split(",")[0].trim() : null;
        subscriberRepo.persist(s);
        return toDto(s);
    }

    public PageResponse<SubscriberResponse> listAdmin(int page, int size, String status, String search) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder("1 = 1");
        Parameters params = new Parameters();
        if (status != null && !status.isBlank()) { where.append(" and upper(status) = upper(:status)"); params.and("status", status.trim()); }
        if (search != null && !search.isBlank()) { where.append(" and lower(email) like lower(:q)"); params.and("q", "%" + search.trim() + "%"); }
        PanacheQuery<SubscriberEntity> query = subscriberRepo.find(where.toString(), Sort.by("subscribedAt", Sort.Direction.Descending), params);
        long total = query.count();
        List<SubscriberResponse> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDto).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    @Transactional
    public SubscriberResponse unsubscribe(Long id) {
        SubscriberEntity s = subscriberRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Subscriber not found: " + id));
        s.status = "UNSUBSCRIBED";
        s.unsubscribedAt = Instant.now();
        return toDto(s);
    }

    @Transactional
    public void delete(Long id) {
        SubscriberEntity s = subscriberRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Subscriber not found: " + id));
        subscriberRepo.delete(s);
    }

    private SubscriberResponse toDto(SubscriberEntity s) {
        return new SubscriberResponse(s.id, s.email, s.status, s.source, s.ipAddress, s.subscribedAt, s.unsubscribedAt);
    }
}
