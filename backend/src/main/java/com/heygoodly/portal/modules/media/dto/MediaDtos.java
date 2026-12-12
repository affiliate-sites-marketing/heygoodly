package com.heygoodly.portal.modules.media.dto;

import java.time.Instant;
import java.util.List;

public final class MediaDtos {

    private MediaDtos() {}

    public record MediaItemResponse(
            Long id, String name, String objectKey, String bucket, String url,
            String category, Long sizeBytes, String mimeType, String dimensions,
            List<String> tags, Long uploadedBy, boolean isDeleted,
            Instant createdAt, Instant updatedAt
    ) {}

    public record UpdateMediaTagsRequest(List<String> tags) {}

    public record MediaUsageResponse(long postCount, long storeCount, long offerCount, long totalCount) {}

    public record StockImageItemResponse(
            String id, String provider, String previewUrl, String fullUrl,
            int width, int height, String author, String authorUrl,
            String pageUrl, String license, String tags
    ) {}

    public record StockSearchResponse(
            String provider, String query, int page, int perPage,
            long totalHits, List<StockImageItemResponse> hits
    ) {}

    public record ImportStockImageRequest(
            String provider, String imageUrl, String title, String category,
            List<String> tags, String downloadLocation, Boolean forceUpload
    ) {}
}
