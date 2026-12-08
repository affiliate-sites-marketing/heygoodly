package com.heygoodly.portal.modules.media.service;

import com.heygoodly.portal.modules.media.dto.request.ImportStockImageRequest;
import com.heygoodly.portal.modules.media.dto.response.MediaItemResponse;
import com.heygoodly.portal.modules.media.dto.response.StockSearchResponse;

public interface StockMediaService {

    StockSearchResponse searchImages(String provider, String query, int page, int perPage, String orientation, String imageType);

    MediaItemResponse importImage(ImportStockImageRequest request, Long currentUserId);
}
