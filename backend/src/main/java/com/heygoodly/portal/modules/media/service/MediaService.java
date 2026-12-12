package com.heygoodly.portal.modules.media.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.common.util.SlugUtils;
import com.heygoodly.portal.modules.media.dto.MediaDtos.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.MediaDtos.MediaUsageResponse;
import com.heygoodly.portal.modules.media.entity.MediaItemEntity;
import com.heygoodly.portal.modules.media.repository.MediaItemRepository;
import com.heygoodly.portal.modules.offer.repository.OfferRepository;
import com.heygoodly.portal.modules.post.repository.PostRepository;
import com.heygoodly.portal.modules.store.repository.StoreRepository;
import io.quarkus.hibernate.orm.panache.PanacheQuery;
import io.quarkus.panache.common.Page;
import io.quarkus.panache.common.Parameters;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.security.MessageDigest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 100% GraalVM Native-safe MediaService (zero java.awt / ImageIO dependencies).
 */
@ApplicationScoped
public class MediaService {

    private final MediaItemRepository mediaRepo;
    private final PostRepository postRepo;
    private final StoreRepository storeRepo;
    private final OfferRepository offerRepo;
    private final MinioStorageService storageService;

    @Inject
    public MediaService(
            MediaItemRepository mediaRepo,
            PostRepository postRepo,
            StoreRepository storeRepo,
            OfferRepository offerRepo,
            MinioStorageService storageService
    ) {
        this.mediaRepo = mediaRepo;
        this.postRepo = postRepo;
        this.storeRepo = storeRepo;
        this.offerRepo = offerRepo;
        this.storageService = storageService;
    }

    public PageResponse<MediaItemResponse> list(int page, int size, String category, String search, boolean includeDeleted) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        StringBuilder where = new StringBuilder(includeDeleted ? "1 = 1" : "isDeleted = false");
        Parameters params = new Parameters();
        if (category != null && !category.isBlank() && !"all".equalsIgnoreCase(category)) {
            where.append(" and lower(category) = lower(:cat)");
            params.and("cat", category.trim());
        }
        if (search != null && !search.isBlank()) {
            where.append(" and (lower(name) like lower(:q) or lower(objectKey) like lower(:q))");
            params.and("q", "%" + search.trim() + "%");
        }
        Sort sort = Sort.by("createdAt", Sort.Direction.Descending).and("id", Sort.Direction.Descending);
        PanacheQuery<MediaItemEntity> query = mediaRepo.find(where.toString(), sort, params);
        long total = query.count();
        List<MediaItemResponse> items = query.page(Page.of(safePage, safeSize)).list().stream().map(this::toDto).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    @Transactional
    public MediaItemResponse uploadBytes(
            byte[] rawBytes, String originalFilename, String contentType,
            String category, List<String> tags, Long uploadedBy, boolean forceUpload
    ) {
        if (rawBytes == null || rawBytes.length == 0) {
            throw AppException.badRequest("Uploaded file is empty.");
        }
        String sha256 = sha256Hex(rawBytes);
        if (!forceUpload) {
            MediaItemEntity dup = mediaRepo.find("fileSha256 = ?1 and isDeleted = false", sha256).firstResult();
            if (dup != null) {
                throw AppException.conflict("Duplicate image already exists in media library (id=" + dup.id + ", url=" + dup.url + ")");
            }
        }

        String finalMime = contentType != null ? contentType : "application/octet-stream";
        String dimensions = detectDimensionsFromHeader(rawBytes);

        String safeCat = (category != null && !category.isBlank()) ? SlugUtils.toSlug(category) : "articles";
        String ext = resolveExtension(originalFilename, finalMime);
        String safeName = (originalFilename != null && !originalFilename.isBlank()) ? originalFilename.trim() : ("media." + ext);
        String objectKey = safeCat + "/" + UUID.randomUUID().toString().replace("-", "").substring(0, 12) + "-" + SlugUtils.toSlug(stripExt(safeName)) + "." + ext;
        String url = storageService.uploadBytes(objectKey, rawBytes, finalMime);

        MediaItemEntity entity = new MediaItemEntity();
        entity.name = safeName;
        entity.objectKey = objectKey;
        entity.bucket = storageService.getBucketName();
        entity.url = url;
        entity.category = safeCat;
        entity.sizeBytes = (long) rawBytes.length;
        entity.mimeType = finalMime;
        entity.dimensions = dimensions;
        entity.fileSha256 = sha256;
        entity.tags = tags != null ? new ArrayList<>(tags) : new ArrayList<>();
        entity.uploadedBy = uploadedBy;
        mediaRepo.persist(entity);
        return toDto(entity);
    }

    @Transactional
    public MediaItemResponse updateTags(Long id, List<String> tags) {
        MediaItemEntity m = findActive(id);
        m.tags = tags != null ? new ArrayList<>(tags) : new ArrayList<>();
        return toDto(m);
    }

    @Transactional
    public MediaItemResponse replaceMedia(Long id, byte[] rawBytes, String originalFilename, String contentType) {
        MediaItemEntity m = findActive(id);
        if (rawBytes == null || rawBytes.length == 0) {
            throw AppException.badRequest("Replacement file is empty.");
        }
        String finalMime = contentType != null ? contentType : m.mimeType;
        String url = storageService.uploadBytes(m.objectKey, rawBytes, finalMime);
        m.url = url;
        if (originalFilename != null && !originalFilename.isBlank()) m.name = originalFilename.trim();
        m.sizeBytes = (long) rawBytes.length;
        m.mimeType = finalMime;
        m.dimensions = detectDimensionsFromHeader(rawBytes);
        m.fileSha256 = sha256Hex(rawBytes);
        return toDto(m);
    }

    public MediaUsageResponse getUsage(Long id) {
        MediaItemEntity m = findActive(id);
        String like = "%" + m.url + "%";
        long posts = postRepo.count("isDeleted = false and (image like ?1 or content like ?1)", like);
        long stores = storeRepo.count("isDeleted = false and (logo like ?1 or socialCardImage like ?1)", like);
        long offers = offerRepo.count("isDeleted = false and image like ?1", like);
        return new MediaUsageResponse(posts, stores, offers, posts + stores + offers);
    }

    @Transactional
    public void softDelete(Long id) {
        MediaItemEntity m = findActive(id);
        m.isDeleted = true;
        m.deletedAt = Instant.now();
    }

    @Transactional
    public void permanentDelete(Long id) {
        MediaItemEntity m = mediaRepo.findByIdOptional(id)
                .orElseThrow(() -> AppException.notFound("Media not found: " + id));
        storageService.deleteObject(m.objectKey);
        mediaRepo.delete(m);
    }

    public List<String> listAllTags() { return new ArrayList<>(getTagCounts().keySet()); }

    public Map<String, Long> getTagCounts() {
        List<MediaItemEntity> items = mediaRepo.list("isDeleted = false");
        Map<String, Long> counts = new LinkedHashMap<>();
        for (MediaItemEntity m : items) {
            if (m.tags == null) continue;
            for (String t : m.tags) {
                if (t != null && !t.isBlank()) counts.merge(t.trim(), 1L, Long::sum);
            }
        }
        return counts;
    }

    private MediaItemEntity findActive(Long id) {
        return mediaRepo.find("id = ?1 and isDeleted = false", id).firstResultOptional()
                .orElseThrow(() -> AppException.notFound("Media not found: " + id));
    }

    private MediaItemResponse toDto(MediaItemEntity m) {
        return new MediaItemResponse(
                m.id, m.name, m.objectKey, m.bucket, m.url, m.category,
                m.sizeBytes, m.mimeType, m.dimensions,
                m.tags != null ? m.tags : List.of(),
                m.uploadedBy, Boolean.TRUE.equals(m.isDeleted),
                m.createdAt, m.updatedAt
        );
    }

    private String sha256Hex(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (Exception e) {
            return null;
        }
    }

    private String detectDimensionsFromHeader(byte[] data) {
        if (data == null || data.length < 24) return null;
        if ((data[0] & 0xFF) == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47) {
            int w = ((data[16] & 0xFF) << 24) | ((data[17] & 0xFF) << 16) | ((data[18] & 0xFF) << 8) | (data[19] & 0xFF);
            int h = ((data[20] & 0xFF) << 24) | ((data[21] & 0xFF) << 16) | ((data[22] & 0xFF) << 8) | (data[23] & 0xFF);
            return w + "x" + h;
        }
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8) {
            int i = 2;
            while (i + 9 < data.length) {
                if ((data[i] & 0xFF) != 0xFF) break;
                int marker = data[i + 1] & 0xFF;
                int len = ((data[i + 2] & 0xFF) << 8) | (data[i + 3] & 0xFF);
                if (marker == 0xC0 || marker == 0xC2) {
                    int h = ((data[i + 5] & 0xFF) << 8) | (data[i + 6] & 0xFF);
                    int w = ((data[i + 7] & 0xFF) << 8) | (data[i + 8] & 0xFF);
                    return w + "x" + h;
                }
                if (len < 2) break;
                i += 2 + len;
            }
        }
        return null;
    }

    private String resolveExtension(String filename, String mime) {
        if (filename != null && filename.contains(".")) {
            String ext = filename.substring(filename.lastIndexOf('.') + 1).toLowerCase();
            if (ext.matches("[a-z0-9]{2,5}")) return ext;
        }
        if (mime != null && mime.contains("png")) return "png";
        if (mime != null && mime.contains("webp")) return "webp";
        return "jpg";
    }

    private String stripExt(String filename) {
        int idx = filename.lastIndexOf('.');
        return idx > 0 ? filename.substring(0, idx) : filename;
    }
}
