package com.heygoodly.portal.modules.media.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "media_items")
public class MediaItemEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(nullable = false, length = 255)
    public String name;

    @Column(name = "object_key", nullable = false, unique = true, length = 500)
    public String objectKey;

    @Column(nullable = false, length = 100)
    public String bucket = "heygoodly-media";

    @Column(nullable = false, length = 500)
    public String url;

    @Column(nullable = false, length = 50)
    public String category = "articles";

    @Column(name = "size_bytes")
    public Long sizeBytes;

    @Column(name = "mime_type", length = 100)
    public String mimeType;

    @Column(length = 50)
    public String dimensions;

    @Column(name = "file_sha256", length = 64)
    public String fileSha256;

    @Column(name = "phash", length = 16)
    public String phash;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    public List<String> tags = new ArrayList<>();

    @Column(name = "uploaded_by")
    public Long uploadedBy;

    @Column(name = "is_deleted", nullable = false)
    public Boolean isDeleted = false;

    @Column(name = "deleted_at")
    public Instant deletedAt;

    @Column(name = "created_at", nullable = false)
    public Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        this.updatedAt = now;
        if (this.isDeleted == null) this.isDeleted = false;
        if (this.tags == null) this.tags = new ArrayList<>();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
