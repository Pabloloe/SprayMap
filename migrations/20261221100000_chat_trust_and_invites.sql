-- SPRAYMAP — E2EE-Chat Trust-Gating & Einladungssystem
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS chat_invited_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS chat_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS chat_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS chat_revoked_reason TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS chat_invites (
  code TEXT PRIMARY KEY,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  used_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_invites_creator ON chat_invites(created_by);
CREATE INDEX IF NOT EXISTS idx_chat_invites_used_by ON chat_invites(used_by);
