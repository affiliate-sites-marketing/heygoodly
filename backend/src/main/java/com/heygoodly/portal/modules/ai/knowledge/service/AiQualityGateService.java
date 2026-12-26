package com.heygoodly.portal.modules.ai.knowledge.service;

import com.heygoodly.portal.modules.ai.automation.entity.AiPromptSettingsEntity;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Zero-Token, <5ms Deterministic Quality Gate for AI-generated posts.
 * Checks forbidden phrases, word-count bounds, HTML heading structure, and CTA/affiliate link presence.
 */
@ApplicationScoped
public class AiQualityGateService {

    public Map<String, Object> evaluatePost(String title, String htmlContent, AiPromptSettingsEntity settings) {
        List<String> issues = new ArrayList<>();
        int score = 100;

        String rawHtml = htmlContent == null ? "" : htmlContent;
        String plain = rawHtml.replaceAll("<[^>]+>", " ").replaceAll("\\s+", " ").trim();
        int wordCount = plain.isEmpty() ? 0 : plain.split("\\s+").length;

        int minWords = settings != null && settings.minWords > 0 ? settings.minWords : 600;
        int maxWords = settings != null && settings.maxWords > minWords ? settings.maxWords : 1800;

        if (title == null || title.trim().length() < 15) {
            score -= 15;
            issues.add("Tiêu đề quá ngắn (< 15 ký tự).");
        }
        if (wordCount < Math.max(300, minWords - 150)) {
            score -= 20;
            issues.add("Nội dung ngắn hơn chuẩn (" + wordCount + " từ, mục tiêu >= " + minWords + " từ).");
        } else if (wordCount > maxWords + 600) {
            score -= 8;
            issues.add("Nội dung hơi dài (" + wordCount + " từ, mục tiêu <= " + maxWords + " từ).");
        }

        String lowerHtml = rawHtml.toLowerCase(Locale.ROOT);
        if (!lowerHtml.contains("<h2")) {
            score -= 15;
            issues.add("Thiếu thẻ tiêu đề phụ <h2> chuẩn SEO.");
        }
        if (!lowerHtml.contains("<a ") && !lowerHtml.contains("/r/") && !lowerHtml.contains("/go/")) {
            score -= 10;
            issues.add("Chưa có liên kết nội bộ hoặc nút CTA Affiliate (/r/ hoặc /go/).");
        }

        if (settings != null && settings.forbiddenPhrases != null) {
            String lowerPlain = plain.toLowerCase(Locale.ROOT);
            for (String phrase : settings.forbiddenPhrases) {
                if (phrase != null && !phrase.isBlank() && lowerPlain.contains(phrase.trim().toLowerCase(Locale.ROOT))) {
                    score -= 12;
                    issues.add("Chứa cụm từ cấm: \"" + phrase.trim() + "\"");
                }
            }
        }

        score = Math.max(0, Math.min(100, score));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("score", score);
        result.put("wordCount", wordCount);
        result.put("passed", score >= 70);
        result.put("issues", issues);
        return result;
    }
}
