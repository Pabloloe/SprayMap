-- SPRAYMAP: Legale Halls of Fame + vereinheitlichte Submit-Vorschläge (Shop & Hall of Fame)
CREATE TABLE IF NOT EXISTS halls (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  surface TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE store_submissions
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'STORE',
  ADD COLUMN IF NOT EXISTS approved_hall_id TEXT REFERENCES halls(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_store_submissions_kind ON store_submissions(kind, status);
