CREATE TABLE resume_share_links (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version_id VARCHAR(40) NOT NULL,
    owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    view_count BIGINT NOT NULL DEFAULT 0 CHECK (view_count >= 0),
    CHECK (expires_at > created_at)
);
CREATE INDEX resume_share_links_project_owner_idx ON resume_share_links(project_id, owner_id, created_at DESC);
