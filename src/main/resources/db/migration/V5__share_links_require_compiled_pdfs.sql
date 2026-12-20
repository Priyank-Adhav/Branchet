ALTER TABLE resume_share_links ADD COLUMN compile_id UUID;

-- Invalidate earlier source-only links: reviewer URLs must open PDFs exclusively.
UPDATE resume_share_links SET revoked_at = now() WHERE compile_id IS NULL;

CREATE INDEX resume_share_links_compile_idx ON resume_share_links(compile_id);
