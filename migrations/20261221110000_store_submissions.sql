-- SPRAYMAP — Lokale Shop-Vorschläge zur Prüfung & Freigabe durch Admins
CREATE TABLE IF NOT EXISTS store_submissions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  hours TEXT NOT NULL DEFAULT '',
  brands TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  description TEXT NOT NULL DEFAULT '',
  contact_info TEXT NOT NULL DEFAULT '',
  submitted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  review_note TEXT NOT NULL DEFAULT '',
  approved_store_id TEXT REFERENCES stores(id) ON DELETE SET NULL,
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_submissions_status ON store_submissions(status, created_at DESC);
