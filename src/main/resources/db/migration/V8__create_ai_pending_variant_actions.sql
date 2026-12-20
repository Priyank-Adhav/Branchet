CREATE TABLE ai_pending_variant_actions (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    source_variant VARCHAR(120) NOT NULL,
    source_head VARCHAR(40) NOT NULL,
    target_variant VARCHAR(120) NOT NULL,
    version_message VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'STALE')),
    CHECK (char_length(content) BETWEEN 1 AND 512000)
);

CREATE INDEX ai_pending_variant_actions_owner_conversation_idx
    ON ai_pending_variant_actions(owner_id, conversation_id, created_at DESC);
