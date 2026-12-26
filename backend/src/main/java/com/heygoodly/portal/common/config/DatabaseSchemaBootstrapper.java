package com.heygoodly.portal.common.config;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import java.util.List;

/**
 * Lightweight, 100% GraalVM-Native-safe runtime schema bootstrapper.
 * Ensures idempotent DDL additions (columns/tables/seed updates from recent changelogs)
 * are always applied automatically on container startup in production VPS without Liquibase runtime overhead.
 */
@ApplicationScoped
public class DatabaseSchemaBootstrapper {

    private static final Logger LOG = Logger.getLogger(DatabaseSchemaBootstrapper.class);

    private static final List<String> IDEMPOTENT_STATEMENTS = List.of(
            // Changeset 021: AI Prompt pipeline_config + Knowledge Base + Feedback tables + AIDA_CONCISE rule
            "ALTER TABLE ai_prompt_settings ADD COLUMN IF NOT EXISTS pipeline_config JSONB NOT NULL DEFAULT '{}'::jsonb",
            """
            CREATE TABLE IF NOT EXISTS ai_knowledge_docs (
                id                  BIGSERIAL PRIMARY KEY,
                doc_type            VARCHAR(40)  NOT NULL DEFAULT 'BRAND_VOICE',
                title               VARCHAR(220) NOT NULL,
                summary             TEXT,
                content             TEXT         NOT NULL,
                tags                JSONB        NOT NULL DEFAULT '[]'::jsonb,
                priority            INT          NOT NULL DEFAULT 50,
                is_pinned           BOOLEAN      NOT NULL DEFAULT FALSE,
                is_active           BOOLEAN      NOT NULL DEFAULT TRUE,
                token_estimate      INT          NOT NULL DEFAULT 0,
                created_by          VARCHAR(100),
                created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
                updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_ai_kb_docs_active_prio ON ai_knowledge_docs (is_active, is_pinned DESC, priority DESC, id DESC)",
            """
            CREATE TABLE IF NOT EXISTS ai_knowledge_chunks (
                id                  BIGSERIAL PRIMARY KEY,
                doc_id              BIGINT       NOT NULL REFERENCES ai_knowledge_docs(id) ON DELETE CASCADE,
                chunk_index         INT          NOT NULL DEFAULT 0,
                chunk_text          TEXT         NOT NULL,
                token_estimate      INT          NOT NULL DEFAULT 0,
                fts_vector          TSVECTOR GENERATED ALWAYS AS (to_tsvector('simple', coalesce(chunk_text, ''))) STORED,
                created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_ai_kb_chunks_doc ON ai_knowledge_chunks (doc_id, chunk_index)",
            "CREATE INDEX IF NOT EXISTS idx_ai_kb_chunks_fts ON ai_knowledge_chunks USING GIN (fts_vector)",
            """
            CREATE TABLE IF NOT EXISTS ai_feedback_logs (
                id                  BIGSERIAL PRIMARY KEY,
                target_type         VARCHAR(32)  NOT NULL DEFAULT 'POST',
                target_id           BIGINT,
                rating              SMALLINT     NOT NULL DEFAULT 1,
                reason_code         VARCHAR(64),
                comment             TEXT,
                promoted_rule       TEXT,
                created_by          VARCHAR(100),
                created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_ai_feedback_created ON ai_feedback_logs (created_at DESC)",
            "CREATE INDEX IF NOT EXISTS idx_ai_feedback_target ON ai_feedback_logs (target_type, target_id)",
            """
            INSERT INTO ai_writing_rules (code, name, target_type, outline_prompt, is_active) VALUES
            ('AIDA_CONCISE', 'AIDA Concise High-Converting Review', 'BRAND_REVIEW', 'AIDA Concise (650-850 words, zero fluff): Attention (1-2 line sharp hook) -> Interest (3 bullet concrete specs/facts) -> Desire (honest Pros/Cons + who should buy) -> Action (clear verified deal CTA + 2 short FAQs).', TRUE)
            ON CONFLICT (code) DO NOTHING
            """,
            // Changeset 022: Update RBAC permission labels for Growth & AI
            "UPDATE permissions SET name = 'Create & Publish AI Reviews', description = 'Create AI Brand Reviews, run Excel/CSV/Sheet batch jobs, and approve AI drafts' WHERE code = 'ai.automation'",
            "UPDATE permissions SET name = 'AI Credit Wallet & Billing', description = 'View AI Credit balance, usage ledger, and create VietQR / USDT top-up orders' WHERE code = 'ai.billing'",
            "UPDATE permissions SET name = 'AI Voice, Rules & Knowledge Base', description = 'Configure AI persona, writing tone, per-site Knowledge Base, and auto-publish policies' WHERE code = 'ai.settings'",
            "UPDATE permissions SET name = 'View Social Timeline & Analytics', description = 'Inspect social overview, scheduled timeline, and engagement analytics' WHERE code = 'social.view'",
            "UPDATE permissions SET name = 'Compose & Publish Social Posts', description = 'Draft AI captions, attach images/posters/videos, schedule or publish to FB, IG, Threads & TikTok' WHERE code = 'social.publish'",
            "UPDATE permissions SET name = 'Manage Social Channels & Peak Slots', description = 'Connect (No-BM / BM), sync, pause, or disconnect FB/IG/Threads/TikTok channels, Auto-Comment & peak time slots' WHERE code = 'social.channels'"
    );

    private final DataSource dataSource;

    @Inject
    public DatabaseSchemaBootstrapper(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    void onStart(@Observes StartupEvent ev) {
        try (Connection conn = dataSource.getConnection(); Statement stmt = conn.createStatement()) {
            for (String sql : IDEMPOTENT_STATEMENTS) {
                stmt.execute(sql);
            }
            LOG.info("DatabaseSchemaBootstrapper verified/applied runtime schema updates (021-022).");
        } catch (Exception ex) {
            LOG.warnf("DatabaseSchemaBootstrapper encountered an issue (non-fatal): %s", ex.getMessage());
        }
    }
}
