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
public class PixabayImageItemResponse {
    private Long id;
    private String pageUrl;
    private String type;
    private List<String> tags;
    private String previewUrl;
    private String webformatUrl;
    private String largeImageUrl;
    private Integer imageWidth;
    private Integer imageHeight;
    private Long imageSize;
    private Long views;
    private Long downloads;
    private Long likes;
    private String user;
    private String userImageUrl;
}
