CREATE TABLE ai_user_settings (
    owner_id UUID PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
    custom_instructions TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (char_length(custom_instructions) <= 8000)
);

CREATE TABLE ai_conversations (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (char_length(title) BETWEEN 1 AND 120)
);

CREATE INDEX ai_conversations_owner_updated_idx
    ON ai_conversations(owner_id, updated_at DESC);

CREATE TABLE ai_chat_messages (
    id UUID PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role VARCHAR(12) NOT NULL,
    content TEXT NOT NULL,
    provider VARCHAR(32),
    model VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (role IN ('user', 'assistant')),
    CHECK (char_length(content) BETWEEN 1 AND 50000)
);

CREATE INDEX ai_chat_messages_conversation_created_idx
    ON ai_chat_messages(conversation_id, created_at, id);
