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
public class StockImageItemResponse {
    private String provider;
    private String id;
    private String title;
    private String pageUrl;
    private List<String> tags;
    private String previewUrl;
    private String regularUrl;
    private String fullUrl;
    private String downloadTrackUrl;
    private Integer width;
    private Integer height;
    private String author;
    private String authorUrl;
    private String license;
}
