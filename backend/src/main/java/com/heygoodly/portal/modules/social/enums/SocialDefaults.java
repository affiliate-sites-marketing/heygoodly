package com.heygoodly.portal.modules.social.enums;

import java.util.List;
import java.util.Map;

/**
 * Centralized immutable defaults and prompt mappings for Social Publishing & AI Copywriting.
 */
public final class SocialDefaults {

    private SocialDefaults() {}

    /** 4 core safe platforms (X & Pinterest retired from default distribution). */
    public static final List<String> CORE_PLATFORMS = List.of(
            SocialPlatform.FACEBOOK.code(),
            SocialPlatform.INSTAGRAM.code(),
            SocialPlatform.THREADS.code(),
            SocialPlatform.TIKTOK.code()
    );

    public static final List<String> DEFAULT_TEXT_PLATFORMS = List.of(
            SocialPlatform.FACEBOOK.code(),
            SocialPlatform.INSTAGRAM.code(),
            SocialPlatform.THREADS.code()
    );

    public static final List<String> DEFAULT_QUEUE_SLOTS = List.of("09:00", "13:00", "20:00");

    public static final List<String> FALLBACK_TONE_CYCLE = List.of(
            "STORY", "DEAL_ALERT", "LISTICLE", "QUESTION", "TIPS"
    );

    public static final List<String> DEFAULT_HOOK_CYCLE = List.of(
            "PAIN_POINT", "DEAL_URGENCY", "VERDICT", "DEBATE", "SURPRISE"
    );

    public static final String REVISE_CONTENT = "CONTENT";
    public static final String REVISE_IMAGE = "IMAGE";
    public static final String REVISE_BOTH = "BOTH";

    public static final String FILTER_ALL = "ALL";

    public static final Map<String, String> HOOK_INSTRUCTIONS = Map.of(
            "PAIN_POINT", "Open line 1 by calling out a frustrating buyer problem or mistake people make before buying.",
            "SURPRISE", "Open line 1 with a counterintuitive fact, unexpected test result, or honest catch.",
            "VERDICT", "Open line 1 with a clear, punchy bottom-line verdict (who should buy vs skip).",
            "DEAL_URGENCY", "Open line 1 with the concrete savings/promo value and why waiting costs more.",
            "DEBATE", "Open line 1 with a bold, relatable opinion that naturally invites people to agree or disagree."
    );

    public static final Map<String, String> TONE_INSTRUCTIONS = Map.of(
            "AIDA_CONCISE", "STRICT CONCISE AIDA (Attention -> Interest -> Desire -> Action): Line 1 = sharp Attention hook (1 sentence); Line 2 = concrete Interest proof/experience (1-2 short sentences); Line 3 = clear Desire/deal value (1 sentence); Line 4 = crisp Action CTA. Keep total length compact, punchy, zero fluff, no filler intros.",
            "DEAL_ALERT", "High-energy verified deal hunter: lead with exact value/savings, clear urgency without fake hype.",
            "LISTICLE", "Ultra-scannable breakdown: 3 crisp takeaways with clean spacing and checkmarks.",
            "QUESTION", "Conversational community-first voice: spark real replies and buyer discussion.",
            "TIPS", "Savvy insider buyer guide: practical advice people want to bookmark/save."
    );
}
