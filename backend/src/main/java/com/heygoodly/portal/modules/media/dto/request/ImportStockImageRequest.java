package com.heygoodly.portal.modules.media.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportStockImageRequest {
    private String provider;
    private String externalId;
    private String imageUrl;
    private String downloadTrackUrl;
    private String fileName;
    private String category;
    private List<String> tags;
    private String dimensions;
    private boolean forceUpload;
}
