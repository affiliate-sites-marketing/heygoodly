package com.heygoodly.portal.modules.subscriber.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "subscribers")
public class SubscriberEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, unique = true, length = 150)
    public String email;

    @Column(nullable = false, length = 20)
    public String status = "ACTIVE";

    @Column(length = 100)
    public String source = "homepage_footer";

    @Column(name = "ip_address", length = 50)
    public String ipAddress;

    @Column(name = "subscribed_at", nullable = false)
    public Instant subscribedAt;

    @Column(name = "unsubscribed_at")
    public Instant unsubscribedAt;

    @PrePersist
    protected void onCreate() {
        if (this.subscribedAt == null) this.subscribedAt = Instant.now();
        if (this.status == null || this.status.isBlank()) this.status = "ACTIVE";
        if (this.source == null || this.source.isBlank()) this.source = "homepage_footer";
    }
}
