package com.heygoodly.portal.common.dto;

import java.util.List;

public record PageResponse<T>(
        List<T> content,
        int pageNumber,
        int pageSize,
        long totalElements,
        int totalPages,
        boolean isFirst,
        boolean isLast,
        boolean hasNext,
        boolean hasPrevious
) {
    public static <T> PageResponse<T> of(List<T> content, int pageNumber, int pageSize, long totalElements) {
        int safeSize = Math.max(1, pageSize);
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / (double) safeSize);
        boolean isFirst = pageNumber == 0;
        boolean isLast = totalPages == 0 || pageNumber >= totalPages - 1;
        boolean hasNext = pageNumber < totalPages - 1;
        boolean hasPrevious = pageNumber > 0;

        return new PageResponse<>(
                content,
                pageNumber,
                safeSize,
                totalElements,
                totalPages,
                isFirst,
                isLast,
                hasNext,
                hasPrevious
        );
    }
}
