-- SPRAYMAP v2.2 — Admin User Regulation (Suspend / Unsuspend)
-- Safe, idempotent migration for Neon PostgreSQL.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
