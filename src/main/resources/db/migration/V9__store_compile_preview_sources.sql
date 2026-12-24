ALTER TABLE compile_job_owners
    ADD COLUMN project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ADD COLUMN source_hash VARCHAR(64),
    ADD COLUMN state VARCHAR(16) NOT NULL DEFAULT 'QUEUED',
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX compile_previews_lookup_idx
    ON compile_job_owners(owner_id, project_id, source_hash, updated_at DESC)
    WHERE state = 'SUCCEEDED';
