package com.heygoodly.portal.modules.tracking.service;

import java.math.BigDecimal;

/**
 * Decoupled port allowing modules/tracking to attribute clicks & conversions back to modules/social.
 */
public interface SocialAttributionPort {
    void incrementClick(Long socialPostId);
    void applyApprovedConversion(Long socialPostId, BigDecimal payout);
    void revertRejectedConversion(Long socialPostId, BigDecimal payout);
}
