-- Ende-zu-Ende-Verschluesselung (E2EE) fuer 1:1 & Gruppen-Chats (Web Crypto ECDH P-256 + AES-256-GCM)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS public_key TEXT,
  ADD COLUMN IF NOT EXISTS encrypted_private_key TEXT,
  ADD COLUMN IF NOT EXISTS e2ee_updated_at TIMESTAMPTZ;

ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS current_key_version INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS conversation_key_envelopes (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key_version INT NOT NULL,
  wrapped_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (conversation_id, user_id, key_version)
);
CREATE INDEX IF NOT EXISTS idx_conv_key_env_user ON conversation_key_envelopes(user_id, conversation_id);

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS is_encrypted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS key_version INT NOT NULL DEFAULT 0;
