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
public class ImportPixabayImageRequest {
    private String imageUrl;
    private Long pixabayId;
    private String fileName;
    private String category;
    private List<String> tags;
    private String dimensions;
    private boolean forceUpload;
}
