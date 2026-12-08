/**
 * SPRAYMAP v2.0 — Bundled Idempotent PostgreSQL Schema
 * Direkt als Modul exportiert, damit es auf Netlify Functions ohne `fs.readFile` zuverlässig gebundelt wird.
 * Entspricht exakt `migrations/20261208100000_initial_schema.sql`.
 */

export const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#30a46c',
  avatar_text TEXT NOT NULL DEFAULT '#ffffff',
  avatar_initials TEXT NOT NULL DEFAULT 'SP',
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'MODERATOR', 'ADMIN')),
  allow_dms TEXT NOT NULL DEFAULT 'ALL' CHECK (allow_dms IN ('ALL', 'NONE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_lower TEXT NOT NULL UNIQUE,
  crew TEXT,
  linked_user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  bio TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS spots (
  id TEXT PRIMARY KEY,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  address_label TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_spots_lat_lng ON spots(lat, lng);

CREATE TABLE IF NOT EXISTS transit_lines (
  id TEXT PRIMARY KEY,
  city TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  operator TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#0091ff',
  description TEXT NOT NULL DEFAULT '',
  stations JSONB NOT NULL DEFAULT '[]'::jsonb,
  coordinates JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  hours TEXT NOT NULL DEFAULT '',
  brands JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_stores_lat_lng ON stores(lat, lng);

CREATE TABLE IF NOT EXISTS artworks (
  id TEXT PRIMARY KEY,
  uploader_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  spot_id TEXT REFERENCES spots(id) ON DELETE CASCADE,
  transit_line_id TEXT REFERENCES transit_lines(id) ON DELETE CASCADE,
  train_meta JSONB,
  artist_id TEXT REFERENCES artists(id) ON DELETE SET NULL,
  image_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  captured_at DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'OVERPAINTED', 'REMOVED', 'FADED', 'ROLLING', 'BUFFED')),
  style TEXT NOT NULL DEFAULT 'Wildstyle',
  surface TEXT NOT NULL DEFAULT 'Betonwand',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating_avg REAL NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  exif_stripped BOOLEAN NOT NULL DEFAULT TRUE,
  panorama_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
  anonymous_upload BOOLEAN NOT NULL DEFAULT FALSE,
  comments_disabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT artworks_target_xor CHECK ((spot_id IS NOT NULL) <> (transit_line_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_artworks_spot_captured ON artworks(spot_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_artworks_transit_captured ON artworks(transit_line_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_artworks_uploader ON artworks(uploader_id);
CREATE INDEX IF NOT EXISTS idx_artworks_created ON artworks(created_at DESC);

CREATE TABLE IF NOT EXISTS ratings (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, artwork_id)
);
CREATE INDEX IF NOT EXISTS idx_ratings_artwork ON ratings(artwork_id);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_comment_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_comments_artwork ON comments(artwork_id, created_at ASC);

CREATE TABLE IF NOT EXISTS status_requests (
  id TEXT PRIMARY KEY,
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proposed_status TEXT NOT NULL CHECK (proposed_status IN ('ACTIVE', 'OVERPAINTED', 'REMOVED', 'FADED', 'ROLLING', 'BUFFED')),
  reason TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_status_requests_artwork_state ON status_requests(artwork_id, state);

CREATE TABLE IF NOT EXISTS saved_artworks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artwork_id TEXT NOT NULL REFERENCES artworks(id) ON DELETE CASCADE,
  list_name TEXT NOT NULL DEFAULT 'Favoriten',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, artwork_id)
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_participants (
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_muted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_conv_participants_user ON conversation_participants(user_id);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL DEFAULT '',
  shared_artwork_id TEXT REFERENCES artworks(id) ON DELETE SET NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at ASC);

CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS user_mutes (
  muter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muted_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (muter_id, muted_id),
  CHECK (muter_id <> muted_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('ARTWORK', 'USER')),
  artwork_id TEXT REFERENCES artworks(id) ON DELETE SET NULL,
  reported_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEWED', 'RESOLVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;
