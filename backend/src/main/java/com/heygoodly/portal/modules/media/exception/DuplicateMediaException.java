package com.heygoodly.portal.modules.media.exception;

import com.heygoodly.portal.modules.media.dto.response.MediaItemResponse;
import lombok.Getter;

@Getter
public class DuplicateMediaException extends RuntimeException {

    private final MediaItemResponse existingMedia;
    private final int hammingDistance;

    public DuplicateMediaException(MediaItemResponse existingMedia, int hammingDistance) {
        super("Duplicate image already exists in media library: " + existingMedia.getName());
        this.existingMedia = existingMedia;
        this.hammingDistance = hammingDistance;
    }
}
