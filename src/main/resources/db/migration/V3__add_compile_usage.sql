CREATE TABLE compile_usage (
    owner_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    window_start TIMESTAMPTZ NOT NULL,
    compile_count INTEGER NOT NULL CHECK (compile_count > 0),
    PRIMARY KEY (owner_id, window_start)
);
