package com.heygoodly.portal.modules.ai.knowledge.service;

import com.heygoodly.portal.common.exception.AppException;
import com.heygoodly.portal.modules.ai.automation.entity.AiPromptSettingsEntity;
import com.heygoodly.portal.modules.ai.automation.repository.AiPromptSettingsRepository;
import com.heygoodly.portal.modules.ai.knowledge.entity.AiFeedbackLogEntity;
import com.heygoodly.portal.modules.ai.knowledge.entity.AiKnowledgeDocEntity;
import com.heygoodly.portal.modules.ai.knowledge.enums.KnowledgeDocType;
import com.heygoodly.portal.modules.social.enums.SocialDefaults;
import io.quarkus.cache.CacheInvalidate;
import io.quarkus.cache.CacheResult;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.Response;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Per-Site AI Knowledge Base & 4-Tier Context Builder (<= 1,800 tokens, < 15ms).
 * Uses Postgres Native SQL FTS (GIN tsvector) with zero external vector DB overhead.
 */
@ApplicationScoped
public class AiKnowledgeService {

    private static final int MAX_CONTEXT_CHARS = 7000; // ~1,750 tokens hard cap
    private static final int CHUNK_CHAR_SIZE = 1200;

    private final EntityManager em;
    private final AiPromptSettingsRepository promptSettingsRepo;

    @Inject
    public AiKnowledgeService(EntityManager em, AiPromptSettingsRepository promptSettingsRepo) {
        this.em = em;
        this.promptSettingsRepo = promptSettingsRepo;
    }

    @CacheResult(cacheName = "ai-prompt-settings")
    public AiPromptSettingsEntity getCachedPromptSettings() {
        return promptSettingsRepo.find("ORDER BY id ASC").firstResultOptional().orElseGet(AiPromptSettingsEntity::new);
    }

    @CacheInvalidate(cacheName = "ai-prompt-settings")
    public void invalidatePromptSettingsCache() {
        // Evicted by Quarkus Caffeine annotation
    }

    public List<AiKnowledgeDocEntity> listDocs(String docType, Boolean activeOnly) {
        StringBuilder jpql = new StringBuilder("SELECT d FROM AiKnowledgeDocEntity d WHERE 1=1");
        if (docType != null && !docType.isBlank() && !SocialDefaults.FILTER_ALL.equalsIgnoreCase(docType)) {
            jpql.append(" AND UPPER(d.docType) = UPPER(:docType)");
        }
        if (Boolean.TRUE.equals(activeOnly)) {
            jpql.append(" AND d.isActive = true");
        }
        jpql.append(" ORDER BY d.isPinned DESC, d.priority DESC, d.updatedAt DESC");
        var q = em.createQuery(jpql.toString(), AiKnowledgeDocEntity.class);
        if (docType != null && !docType.isBlank() && !SocialDefaults.FILTER_ALL.equalsIgnoreCase(docType)) {
            q.setParameter("docType", docType.trim());
        }
        return q.getResultList();
    }

    @Transactional
    public AiKnowledgeDocEntity saveDoc(AiKnowledgeDocEntity req, String actor) {
        if (req == null || req.title == null || req.title.isBlank() || req.content == null || req.content.isBlank()) {
            throw new AppException(Response.Status.BAD_REQUEST, "INVALID_KB_DOC", "Vui lòng nhập Tiêu đề và Nội dung tài liệu kiến thức.");
        }
        AiKnowledgeDocEntity entity;
        if (req.id != null) {
            entity = em.find(AiKnowledgeDocEntity.class, req.id);
            if (entity == null) {
                throw new AppException(Response.Status.NOT_FOUND, "KB_DOC_NOT_FOUND", "Không tìm thấy tài liệu kiến thức #" + req.id);
            }
        } else {
            entity = new AiKnowledgeDocEntity();
            entity.createdBy = actor != null ? actor : "admin";
        }
        entity.docType = (req.docType == null || req.docType.isBlank()) ? KnowledgeDocType.BRAND_VOICE.name() : req.docType.trim().toUpperCase();
        entity.title = req.title.trim();
        entity.summary = req.summary == null ? null : req.summary.trim();
        entity.content = req.content.trim();
        entity.tags = req.tags == null ? new ArrayList<>() : req.tags;
        entity.priority = Math.max(1, Math.min(100, req.priority <= 0 ? 50 : req.priority));
        entity.isPinned = req.isPinned;
        entity.isActive = req.isActive;
        if (entity.id == null) {
            em.persist(entity);
            em.flush();
        } else {
            entity = em.merge(entity);
            em.flush();
        }
        reindexChunks(entity);
        return entity;
    }

    @Transactional
    public void deleteDoc(Long id) {
        AiKnowledgeDocEntity doc = em.find(AiKnowledgeDocEntity.class, id);
        if (doc == null) {
            throw new AppException(Response.Status.NOT_FOUND, "KB_DOC_NOT_FOUND", "Không tìm thấy tài liệu #" + id);
        }
        em.remove(doc);
    }

    @Transactional
    public void reindexChunks(AiKnowledgeDocEntity doc) {
        em.createNativeQuery("DELETE FROM ai_knowledge_chunks WHERE doc_id = :docId")
                .setParameter("docId", doc.id)
                .executeUpdate();
        List<String> chunks = splitIntoChunks(doc.title + "\n" + (doc.content == null ? "" : doc.content));
        for (int i = 0; i < chunks.size(); i++) {
            String chunk = chunks.get(i);
            int tokens = Math.max(1, chunk.length() / 4);
            em.createNativeQuery(
                    "INSERT INTO ai_knowledge_chunks (doc_id, chunk_index, chunk_text, token_estimate) VALUES (:docId, :idx, :txt, :tok)")
                    .setParameter("docId", doc.id)
                    .setParameter("idx", i)
                    .setParameter("txt", chunk)
                    .setParameter("tok", tokens)
                    .executeUpdate();
        }
    }

    private List<String> splitIntoChunks(String text) {
        List<String> out = new ArrayList<>();
        if (text == null || text.isBlank()) return out;
        String clean = text.trim();
        int start = 0;
        while (start < clean.length()) {
            int end = Math.min(clean.length(), start + CHUNK_CHAR_SIZE);
            if (end < clean.length()) {
                int lastBreak = clean.lastIndexOf('\n', end);
                if (lastBreak > start + 300) {
                    end = lastBreak;
                }
            }
            String piece = clean.substring(start, end).trim();
            if (!piece.isEmpty()) out.add(piece);
            start = Math.max(end, start + 200);
        }
        return out;
    }

    @Transactional
    public AiFeedbackLogEntity recordFeedback(AiFeedbackLogEntity req, String actor) {
        AiFeedbackLogEntity log = new AiFeedbackLogEntity();
        log.targetType = (req.targetType == null || req.targetType.isBlank()) ? "POST" : req.targetType.trim().toUpperCase();
        log.targetId = req.targetId;
        log.rating = req.rating < 0 ? (short) -1 : (short) 1;
        log.reasonCode = req.reasonCode;
        log.comment = req.comment;
        log.promotedRule = req.promotedRule;
        log.createdBy = actor != null ? actor : "admin";
        em.persist(log);
        // If admin promoted a feedback lesson directly to a rule, also persist as a KB Editorial Policy doc
        if (req.promotedRule != null && !req.promotedRule.isBlank()) {
            AiKnowledgeDocEntity ruleDoc = new AiKnowledgeDocEntity();
            ruleDoc.docType = KnowledgeDocType.EDITORIAL_POLICY.name();
            ruleDoc.title = "Lesson from Admin Feedback (" + log.targetType + ")";
            ruleDoc.summary = req.reasonCode;
            ruleDoc.content = req.promotedRule.trim();
            ruleDoc.priority = 80;
            ruleDoc.isPinned = false;
            ruleDoc.isActive = true;
            ruleDoc.createdBy = log.createdBy;
            em.persist(ruleDoc);
            em.flush();
            reindexChunks(ruleDoc);
        }
        return log;
    }

    public List<AiFeedbackLogEntity> listRecentFeedback(int limit) {
        return em.createQuery("SELECT f FROM AiFeedbackLogEntity f ORDER BY f.createdAt DESC", AiFeedbackLogEntity.class)
                .setMaxResults(Math.max(1, Math.min(100, limit)))
                .getResultList();
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> searchRelevantChunks(String query, int limit) {
        int cap = Math.max(1, Math.min(10, limit));
        List<Map<String, Object>> results = new ArrayList<>();
        if (query == null || query.isBlank()) return results;
        try {
            List<Object[]> rows = em.createNativeQuery("""
                    SELECT c.id, c.doc_id, d.doc_type, d.title, c.chunk_text,
                           ts_rank(c.fts_vector, plainto_tsquery('simple', :q)) AS score
                    FROM ai_knowledge_chunks c
                    JOIN ai_knowledge_docs d ON d.id = c.doc_id
                    WHERE d.is_active = TRUE
                      AND c.fts_vector @@ plainto_tsquery('simple', :q)
                    ORDER BY d.is_pinned DESC, score DESC, d.priority DESC
                    LIMIT :lim
                    """)
                    .setParameter("q", query.trim())
                    .setParameter("lim", cap)
                    .getResultList();
            for (Object[] r : rows) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("chunkId", ((Number) r[0]).longValue());
                m.put("docId", ((Number) r[1]).longValue());
                m.put("docType", String.valueOf(r[2]));
                m.put("title", String.valueOf(r[3]));
                m.put("text", String.valueOf(r[4]));
                m.put("score", r[5] == null ? 0.0 : ((Number) r[5]).doubleValue());
                results.add(m);
            }
        } catch (Exception ignored) {
        }
        return results;
    }

    /**
     * Builds the compact 4-Tier Site AI Context (hard-capped at ~1,750 tokens):
     * Tier 1: Pinned Brand Voice / Editorial Policy docs
     * Tier 2: Top FTS-matched Knowledge Chunks for the current topic/brand
     * Tier 3: Recent Admin Downvote Feedback Lessons (avoid repeating mistakes)
     * Tier 4: Live DB Site Inventory hint (optional caller-supplied store/category summary)
     */
    public String buildPromptContext(String topicQuery, String channelScope, String extraDbFacts) {
        StringBuilder sb = new StringBuilder();
        try {
            // Tier 1: Pinned docs (max 3)
            List<AiKnowledgeDocEntity> pinned = em.createQuery(
                    "SELECT d FROM AiKnowledgeDocEntity d WHERE d.isActive = true AND d.isPinned = true ORDER BY d.priority DESC, d.id DESC",
                    AiKnowledgeDocEntity.class)
                    .setMaxResults(3)
                    .getResultList();
            if (!pinned.isEmpty()) {
                sb.append("=== SITE BRAND VOICE & PINNED POLICIES ===\n");
                for (AiKnowledgeDocEntity d : pinned) {
                    appendBounded(sb, "[" + d.docType + "] " + d.title + ": " + trimTo(d.content, 1000) + "\n");
                }
            }

            // Tier 2: Relevant Knowledge Chunks via Postgres FTS (max 4)
            if (topicQuery != null && !topicQuery.isBlank()) {
                List<Map<String, Object>> chunks = searchRelevantChunks(topicQuery, 4);
                if (!chunks.isEmpty()) {
                    sb.append("\n=== RELEVANT SITE KNOWLEDGE BASE ===\n");
                    for (Map<String, Object> c : chunks) {
                        appendBounded(sb, "- (" + c.get("docType") + ") " + c.get("title") + ": " + trimTo(String.valueOf(c.get("text")), 900) + "\n");
                    }
                }
            }

            // Tier 3: Recent Admin Feedback Lessons (last 5 negative feedback comments)
            List<AiFeedbackLogEntity> lessons = em.createQuery(
                    "SELECT f FROM AiFeedbackLogEntity f WHERE f.rating < 0 AND (f.comment IS NOT NULL AND f.comment <> '') ORDER BY f.createdAt DESC",
                    AiFeedbackLogEntity.class)
                    .setMaxResults(5)
                    .getResultList();
            if (!lessons.isEmpty()) {
                sb.append("\n=== AVOID PAST MISTAKES (ADMIN FEEDBACK) ===\n");
                for (AiFeedbackLogEntity f : lessons) {
                    String note = (f.promotedRule != null && !f.promotedRule.isBlank()) ? f.promotedRule : f.comment;
                    appendBounded(sb, "- [" + f.targetType + "] " + trimTo(note, 220) + "\n");
                }
            }

            // Tier 4: Live DB facts
            if (extraDbFacts != null && !extraDbFacts.isBlank()) {
                sb.append("\n=== LIVE SITE DATABASE CONTEXT ===\n");
                appendBounded(sb, trimTo(extraDbFacts, 1200) + "\n");
            }

            if (channelScope != null && !channelScope.isBlank()) {
                AiPromptSettingsEntity settings = getCachedPromptSettings();
                if (settings.socialVoiceOverrides != null) {
                    String override = settings.socialVoiceOverrides.get(channelScope.toUpperCase());
                    if (override != null && !override.isBlank()) {
                        sb.append("\n=== CHANNEL VOICE OVERRIDE (").append(channelScope.toUpperCase()).append(") ===\n");
                        appendBounded(sb, trimTo(override, 400) + "\n");
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return sb.toString().trim();
    }

    public Map<String, Object> getStats() {
        long totalDocs = ((Number) em.createNativeQuery("SELECT COUNT(*) FROM ai_knowledge_docs").getSingleResult()).longValue();
        long activeDocs = ((Number) em.createNativeQuery("SELECT COUNT(*) FROM ai_knowledge_docs WHERE is_active = TRUE").getSingleResult()).longValue();
        long totalChunks = ((Number) em.createNativeQuery("SELECT COUNT(*) FROM ai_knowledge_chunks").getSingleResult()).longValue();
        long feedbackCount = ((Number) em.createNativeQuery("SELECT COUNT(*) FROM ai_feedback_logs").getSingleResult()).longValue();
        long upvotes = ((Number) em.createNativeQuery("SELECT COUNT(*) FROM ai_feedback_logs WHERE rating > 0").getSingleResult()).longValue();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalDocs", totalDocs);
        out.put("activeDocs", activeDocs);
        out.put("totalChunks", totalChunks);
        out.put("feedbackCount", feedbackCount);
        out.put("upvotes", upvotes);
        out.put("downvotes", Math.max(0, feedbackCount - upvotes));
        return out;
    }

    private void appendBounded(StringBuilder sb, String text) {
        if (sb.length() >= MAX_CONTEXT_CHARS) return;
        int remain = MAX_CONTEXT_CHARS - sb.length();
        if (text.length() <= remain) {
            sb.append(text);
        } else {
            sb.append(text, 0, Math.max(0, remain));
        }
    }

    private String trimTo(String s, int max) {
        if (s == null) return "";
        String t = s.trim();
        return t.length() <= max ? t : t.substring(0, max) + "...";
    }
}
