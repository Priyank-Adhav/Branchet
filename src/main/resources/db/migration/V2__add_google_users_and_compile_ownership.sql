CREATE TABLE app_users (
    id UUID PRIMARY KEY,
    google_subject VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(320),
    display_name VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Projects created before authentication were disposable local development data.
DELETE FROM projects;

ALTER TABLE projects
    ADD CONSTRAINT projects_owner_fk
    FOREIGN KEY (owner_id) REFERENCES app_users(id) ON DELETE CASCADE;

CREATE TABLE compile_job_owners (
    job_id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX compile_job_owners_owner_created_idx ON compile_job_owners(owner_id, created_at DESC);
