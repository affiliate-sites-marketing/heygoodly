package com.heygoodly.portal.modules.media.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PixabaySearchResponse {
    private long total;
    private long totalHits;
    private int page;
    private int perPage;
    private int totalPages;
    private List<PixabayImageItemResponse> hits;
}
