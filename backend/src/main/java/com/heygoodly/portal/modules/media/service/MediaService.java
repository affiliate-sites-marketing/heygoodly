package com.heygoodly.portal.modules.media.service;

import com.heygoodly.portal.common.dto.PageResponse;
import com.heygoodly.portal.modules.media.dto.request.MediaQueryCriteria;
import com.heygoodly.portal.modules.media.dto.response.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.response.MediaUsageResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

public interface MediaService {

    PageResponse<MediaItemResponse> getMediaItems(MediaQueryCriteria criteria);

    MediaItemResponse uploadMedia(MultipartFile file, String category, List<String> tags, String dimensions, Long currentUserId);

    default MediaItemResponse uploadMedia(MultipartFile file, String category, List<String> tags, String dimensions, Long currentUserId, boolean forceUpload) {
        return uploadMedia(file, category, tags, dimensions, currentUserId);
    }

    MediaItemResponse replaceMedia(Long id, MultipartFile file, String dimensions, Long currentUserId);

    MediaItemResponse updateTags(Long id, List<String> tags);

    MediaUsageResponse getMediaUsage(Long id);

    void deleteMedia(Long id);

    void purgeMedia(Long id);

    List<String> getAllUniqueTags();

    Map<String, Long> getTagCounts();
}

