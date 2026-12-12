package com.heygoodly.portal.modules.feedback.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "feedbacks")
public class FeedbackEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 150)
    public String name;

    @Column(nullable = false, length = 150)
    public String email;

    @Column(length = 50)
    public String phone;

    @Column(nullable = false, length = 50)
    public String type = "GENERAL";

    @Column(nullable = false, columnDefinition = "text")
    public String message;

    @Column(name = "is_read", nullable = false)
    public Boolean isRead = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    public Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) this.createdAt = Instant.now();
        if (this.isRead == null) this.isRead = false;
        if (this.type == null || this.type.isBlank()) this.type = "GENERAL";
    }
}
