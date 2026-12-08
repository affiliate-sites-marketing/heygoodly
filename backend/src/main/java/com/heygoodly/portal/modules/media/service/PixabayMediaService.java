package com.heygoodly.portal.modules.media.service;

import com.heygoodly.portal.modules.media.dto.request.ImportPixabayImageRequest;
import com.heygoodly.portal.modules.media.dto.response.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.response.PixabaySearchResponse;

public interface PixabayMediaService {

    PixabaySearchResponse searchImages(String query, int page, int perPage, String orientation, String imageType);

    MediaItemResponse importImage(ImportPixabayImageRequest request, Long currentUserId);
}
