-- SPRAYMAP v2.1 — Legal Compliance (DSGVO Art. 7/8/17, § 22 KUG) & DSA Art. 16 Notice-and-Takedown
-- Safe, idempotent migration for Neon PostgreSQL.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS terms_version TEXT NOT NULL DEFAULT '';

ALTER TABLE artworks
  ADD COLUMN IF NOT EXISTS no_persons_confirmed BOOLEAN NOT NULL DEFAULT TRUE;

-- Allow unregistered non-users (Nicht-Nutzer / Betroffene / Behörden) to submit DSA Art. 16 reports
ALTER TABLE reports
  ALTER COLUMN reporter_id DROP NOT NULL;

ALTER TABLE reports
  DROP CONSTRAINT IF EXISTS reports_target_type_check;

ALTER TABLE reports
  ADD CONSTRAINT reports_target_type_check
  CHECK (target_type IN ('ARTWORK', 'USER', 'COMMENT', 'GENERAL'));

ALTER TABLE reports
  ADD COLUMN IF NOT EXISTS comment_id TEXT REFERENCES comments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS target_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reporter_contact TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS good_faith_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS resolution_note TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports(status, created_at DESC);
