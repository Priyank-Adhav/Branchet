CREATE TABLE career_library_entries (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    category VARCHAR(40) NOT NULL,
    title VARCHAR(120) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (char_length(category) BETWEEN 1 AND 40),
    CHECK (char_length(title) BETWEEN 1 AND 120),
    CHECK (char_length(content) BETWEEN 1 AND 20000)
);

CREATE INDEX career_library_entries_owner_updated_idx
    ON career_library_entries(owner_id, updated_at DESC);
