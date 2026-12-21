-- SPRAYMAP Audit Hardening: Performance-Indizes & DSGVO/DSA-Integrität
-- 1. Fehlende Indizes für schnelle Lookups & Admin-Aggregationen
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocked ON user_blocks(blocked_id);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_reported_user ON reports(reported_user_id);
CREATE INDEX IF NOT EXISTS idx_status_requests_requester ON status_requests(requester_id);

-- 2. DSA Art. 16 Meldungen bleiben bei Kontolöschung anonymisiert erhalten (ON DELETE SET NULL statt CASCADE)
DO $$
DECLARE
  fk_name TEXT;
BEGIN
  SELECT tc.constraint_name INTO fk_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
   AND tc.table_schema = kcu.table_schema
  WHERE tc.table_name = 'reports'
    AND tc.constraint_type = 'FOREIGN KEY'
    AND kcu.column_name = 'reporter_id'
  LIMIT 1;
  IF fk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE reports DROP CONSTRAINT %I', fk_name);
  END IF;
  ALTER TABLE reports ALTER COLUMN reporter_id DROP NOT NULL;
  ALTER TABLE reports
    ADD CONSTRAINT reports_reporter_id_fkey
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL;
END $$;
