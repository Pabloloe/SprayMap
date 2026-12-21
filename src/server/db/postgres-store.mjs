/**
 * SPRAYMAP — Neon Serverless PostgreSQL Store (`@neondatabase/serverless`)
 * Folgt den offiziellen Neon Agent Skill Best Practices für Netlify Functions:
 * - HTTP-Transport (`neon()`) über den Pooled-Endpoint (`DATABASE_URL`) für schnelle One-Shot-Queries ohne TCP-Cold-Start.
 * - WebSocket-`Pool` für mehrstufige Transaktionen (`createArtwork`).
 * - Explizite Spaltenlisten statt `SELECT *` zur Egress-Minimierung.
 */
import { neon, Pool } from '@neondatabase/serverless';
import { VERIFIED_HALLS } from '../halls-data.mjs';
import {
  CHAT_TRUST_CONFIG,
  distanceMeters,
  evaluateChatTrust,
  generateInviteCode,
  normalizeInviteCode,
  randomId,
  sanitizeOwnUser,
  sanitizePublicUser
} from '../security.mjs';

const ARTWORK_COLUMNS = `
  id, uploader_id, spot_id, transit_line_id, train_meta, artist_id,
  image_url, thumbnail_url, title, description, captured_at, status,
  style, surface, tags, rating_avg, rating_count, exif_stripped,
  panorama_confirmed, no_persons_confirmed, anonymous_upload, comments_disabled, created_at
`;

function toIsoDate(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  return new Date(val).toISOString().slice(0, 10);
}

function toIsoTs(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  return new Date(val).toISOString();
}

function formatArtworkRow(row, viewerId) {
  const isOwner = Boolean(viewerId && row.uploader_id && row.uploader_id === viewerId);
  const maskAnonymous = Boolean(row.anonymous_upload) && !isOwner;
  return {
    id: row.id,
    uploader_id: maskAnonymous ? null : row.uploader_id,
    is_mine: isOwner,
    spot_id: row.spot_id || null,
    transit_line_id: row.transit_line_id || null,
    train_meta: row.train_meta || null,
    artist_id: row.artist_id || null,
    image_url: row.image_url,
    thumbnail_url: row.thumbnail_url,
    title: row.title,
    description: row.description || '',
    captured_at: toIsoDate(row.captured_at),
    created_at: toIsoTs(row.created_at),
    status: row.status,
    style: row.style,
    surface: row.surface,
    tags: Array.isArray(row.tags) ? row.tags : [],
    rating_avg: Number(row.rating_avg || 0),
    rating_count: Number(row.rating_count || 0),
    exif_stripped: Boolean(row.exif_stripped),
    panorama_confirmed: Boolean(row.panorama_confirmed),
    no_persons_confirmed: row.no_persons_confirmed !== false,
    anonymous_upload: Boolean(row.anonymous_upload),
    comments_disabled: Boolean(row.comments_disabled)
  };
}

export class PostgresStore {
  constructor(connectionString) {
    this.connectionString = connectionString;
    // HTTP driver for fast, connectionless serverless queries over Neon's pooled URL
    this.sql = neon(connectionString);
  }

  async q(text, params = []) {
    return this.sql.query(text, params);
  }

  async isBlockedBetween(userA, userB) {
    if (!userA || !userB || userA === userB) return false;
    const rows = await this.q(
      `SELECT 1 FROM user_blocks
       WHERE (blocker_id = $1 AND blocked_id = $2)
          OR (blocker_id = $2 AND blocked_id = $1)
       LIMIT 1`,
      [userA, userB]
    );
    return rows.length > 0;
  }

  async getUserBySessionTokenHash(tokenHash) {
    const rows = await this.q(
      `SELECT u.id, u.username, u.username_lower, u.password_hash, u.bio,
              u.avatar_color, u.avatar_text, u.avatar_initials, u.role, u.allow_dms,
              u.public_key, u.encrypted_private_key,
              u.is_suspended, u.suspension_reason, u.suspended_at, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.expires_at > NOW()
         AND COALESCE(u.is_suspended, FALSE) = FALSE
       LIMIT 1`,
      [tokenHash]
    );
    return rows[0] || null;
  }

  async createSession(userId, tokenHash, expiresAtIso) {
    await this.q(
      `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`,
      [tokenHash, userId, expiresAtIso]
    );
  }

  async deleteSession(tokenHash) {
    await this.q(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
  }

  async deleteOtherSessions(userId, keepTokenHash = null) {
    if (keepTokenHash) {
      await this.q(`DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2`, [userId, keepTokenHash]);
    } else {
      await this.q(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
    }
  }

  async consumeRateLimit(bucketKey, maxCount, windowMs) {
    const resetIso = new Date(Date.now() + windowMs).toISOString();
    const rows = await this.q(
      `INSERT INTO rate_limits (bucket_key, hit_count, window_reset_at)
       VALUES ($1, 1, $2::timestamptz)
       ON CONFLICT (bucket_key) DO UPDATE SET
         hit_count = CASE WHEN rate_limits.window_reset_at <= NOW() THEN 1 ELSE rate_limits.hit_count + 1 END,
         window_reset_at = CASE WHEN rate_limits.window_reset_at <= NOW() THEN $2::timestamptz ELSE rate_limits.window_reset_at END
       RETURNING hit_count`,
      [String(bucketKey).slice(0, 120), resetIso]
    );
    const hits = Number(rows[0]?.hit_count || 1);
    // Gelegentlich abgelaufene Buckets bereinigen (ca. 2% der Calls)
    if (Math.random() < 0.02) {
      this.q(`DELETE FROM rate_limits WHERE window_reset_at < NOW() - INTERVAL '1 hour'`).catch(() => {});
    }
    return hits <= maxCount;
  }

  async getUserByUsernameLower(lower) {
    const rows = await this.q(
      `SELECT id, username, username_lower, password_hash, bio,
              avatar_color, avatar_text, avatar_initials, role, allow_dms,
              public_key, encrypted_private_key,
              is_suspended, suspension_reason, suspended_at, created_at
       FROM users WHERE username_lower = $1 LIMIT 1`,
      [lower]
    );
    return rows[0] || null;
  }

  async getUserById(id) {
    const rows = await this.q(
      `SELECT id, username, username_lower, password_hash, bio,
              avatar_color, avatar_text, avatar_initials, role, allow_dms,
              public_key, encrypted_private_key,
              is_suspended, suspension_reason, suspended_at,
              chat_invited_by, chat_verified_at, COALESCE(chat_revoked, FALSE) AS chat_revoked,
              COALESCE(chat_revoked_reason, '') AS chat_revoked_reason, created_at
       FROM users WHERE id = $1 LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  }

  async getUserChatTrust(userId) {
    const user = await this.getUserById(userId);
    if (!user) return evaluateChatTrust(null);
    const [pubAwRows, cmtRows, ratRows, folRows, invRows, directRows] = await Promise.all([
      this.q(`SELECT COUNT(*)::int AS cnt FROM artworks WHERE uploader_id = $1 AND COALESCE(anonymous_upload, FALSE) = FALSE`, [userId]),
      this.q(`SELECT COUNT(*)::int AS cnt FROM comments WHERE user_id = $1`, [userId]),
      this.q(`SELECT COUNT(*)::int AS cnt FROM ratings WHERE user_id = $1`, [userId]),
      this.q(`SELECT COUNT(*)::int AS cnt FROM user_follows WHERE following_id = $1`, [userId]),
      this.q(`SELECT COUNT(*)::int AS cnt FROM chat_invites WHERE created_by = $1 AND (used_by IS NOT NULL OR expires_at > NOW())`, [userId]).catch(() => [{ cnt: 0 }]),
      this.q(`SELECT COUNT(*)::int AS cnt FROM users u WHERE u.chat_invited_by = $1 AND NOT EXISTS (SELECT 1 FROM chat_invites ci WHERE ci.used_by = u.id)`, [userId]).catch(() => [{ cnt: 0 }])
    ]);
    return evaluateChatTrust(user, {
      public_uploads: Number(pubAwRows[0]?.cnt || 0),
      comments: Number(cmtRows[0]?.cnt || 0),
      ratings: Number(ratRows[0]?.cnt || 0),
      followers: Number(folRows[0]?.cnt || 0),
      invites_used: Number(invRows[0]?.cnt || 0) + Number(directRows[0]?.cnt || 0)
    });
  }

  async listActiveChatInvites() {
    await this.q(`DELETE FROM chat_invites WHERE used_by IS NOT NULL OR expires_at <= NOW()`).catch(() => []);
    const rows = await this.q(
      `SELECT ci.code, ci.created_by, u.username AS created_by_username, ci.created_at, ci.expires_at
       FROM chat_invites ci
       LEFT JOIN users u ON u.id = ci.created_by
       WHERE ci.used_by IS NULL AND ci.expires_at > NOW()
       ORDER BY ci.created_at DESC
       LIMIT 200`
    ).catch(() => []);
    return rows.map((inv) => ({
      code: inv.code,
      created_by: inv.created_by,
      created_by_username: inv.created_by_username || 'Admin',
      created_at: toIsoTs(inv.created_at),
      expires_at: toIsoTs(inv.expires_at)
    }));
  }

  async createChatInvite(creatorId, { ttlDays = CHAT_TRUST_CONFIG.INVITE_TTL_DAYS } = {}) {
    const creator = await this.getUserById(creatorId);
    if (!creator || creator.role !== 'ADMIN') {
      throw Object.assign(new Error('Nur Admins können Chat-Einladungscodes erstellen.'), { statusCode: 403 });
    }
    await this.q(`DELETE FROM chat_invites WHERE used_by IS NOT NULL OR expires_at <= NOW()`).catch(() => []);
    const safeTtl = Math.max(1, Math.min(90, Math.round(Number(ttlDays) || CHAT_TRUST_CONFIG.INVITE_TTL_DAYS)));
    const code = generateInviteCode();
    const expiresAt = new Date(Date.now() + safeTtl * 86400000).toISOString();
    const [row] = await this.q(
      `INSERT INTO chat_invites (code, created_by, expires_at) VALUES ($1, $2, $3::timestamptz) RETURNING code, created_by, created_at, expires_at`,
      [code, creatorId, expiresAt]
    );
    return {
      code: row.code,
      created_by: row.created_by,
      created_by_username: creator.username,
      created_at: toIsoTs(row.created_at),
      expires_at: toIsoTs(row.expires_at)
    };
  }

  async deleteChatInvite(rawCode) {
    const code = normalizeInviteCode(rawCode);
    if (!code) throw Object.assign(new Error('Ungültiger Einladungscode.'), { statusCode: 400 });
    const rows = await this.q(`DELETE FROM chat_invites WHERE code = $1 RETURNING code`, [code]);
    if (rows.length === 0) {
      throw Object.assign(new Error('Einladungscode nicht gefunden oder bereits gelöscht.'), { statusCode: 404 });
    }
    return { deleted_code: rows[0].code };
  }

  async redeemChatInvite(userId, rawCode) {
    const code = normalizeInviteCode(rawCode);
    if (!code) throw Object.assign(new Error('Ungültiger Einladungscode.'), { statusCode: 400 });
    const user = await this.getUserById(userId);
    if (!user) throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    if (user.chat_revoked || user.is_suspended) {
      throw Object.assign(new Error('Dein Chat-Zugang wurde administrativ gesperrt.'), { statusCode: 403 });
    }
    const currentTrust = await this.getUserChatTrust(userId);
    if (currentTrust.trusted) {
      throw Object.assign(new Error('Dein E2EE-Chat ist bereits freigeschaltet — der Code wurde nicht verbraucht.'), { statusCode: 400 });
    }
    // Abgelaufene / bereits verbrauchte Codes aufräumen
    await this.q(`DELETE FROM chat_invites WHERE used_by IS NOT NULL OR expires_at <= NOW()`).catch(() => []);
    // Atomarer Einmal-Verbrauch: Code wird beim Einlösen sofort und endgültig gelöscht
    const deletedRows = await this.q(
      `DELETE FROM chat_invites WHERE code = $1 AND used_by IS NULL AND expires_at > NOW() RETURNING code, created_by, created_at, expires_at`,
      [code]
    );
    const inv = deletedRows[0];
    if (!inv) {
      throw Object.assign(new Error('Einladungscode ungültig, bereits eingelöst oder abgelaufen.'), { statusCode: 404 });
    }
    await this.q(
      `UPDATE users SET chat_invited_by = $2, chat_verified_at = NOW(), chat_revoked = FALSE, chat_revoked_reason = '' WHERE id = $1`,
      [userId, inv.created_by]
    );
    return { redeemed_code: inv.code, trust: await this.getUserChatTrust(userId) };
  }

  async createUser({
    username,
    usernameLower,
    passwordHash,
    bio,
    avatarColor,
    avatarText,
    avatarInitials,
    termsVersion = '2026-12',
    publicKey = null,
    encryptedPrivateKey = null
  }) {
    const id = randomId('usr');
    const [row] = await this.q(
      `INSERT INTO users (
         id, username, username_lower, password_hash, bio,
         avatar_color, avatar_text, avatar_initials, role, allow_dms,
         terms_accepted_at, terms_version, public_key, encrypted_private_key, e2ee_updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'USER', 'ALL', NOW(), $9, $10::text, $11::text, CASE WHEN $10::text IS NOT NULL THEN NOW() ELSE NULL END)
       RETURNING id, username, bio, avatar_color, avatar_text, avatar_initials, role, allow_dms,
                 public_key, encrypted_private_key, terms_accepted_at, terms_version, created_at`,
      [id, username, usernameLower, passwordHash, bio, avatarColor, avatarText, avatarInitials, termsVersion, publicKey, encryptedPrivateKey]
    );
    return row;
  }

  async updateUserProfile(userId, { bio, avatarColor, avatarText, allowDms, passwordHash, publicKey, encryptedPrivateKey }) {
    const current = await this.getUserById(userId);
    if (!current) return null;
    const [row] = await this.q(
      `UPDATE users
       SET bio = $2,
           avatar_color = $3,
           avatar_text = $4,
           allow_dms = $5,
           password_hash = $6,
           public_key = $7::text,
           encrypted_private_key = $8::text,
           e2ee_updated_at = CASE WHEN $7::text IS DISTINCT FROM public_key OR $8::text IS DISTINCT FROM encrypted_private_key THEN NOW() ELSE e2ee_updated_at END
       WHERE id = $1
       RETURNING id, username, bio, avatar_color, avatar_text, avatar_initials, role, allow_dms,
                 public_key, encrypted_private_key, created_at`,
      [
        userId,
        bio !== undefined ? bio : current.bio,
        avatarColor !== undefined ? avatarColor : current.avatar_color,
        avatarText !== undefined ? avatarText : current.avatar_text,
        allowDms !== undefined ? allowDms : current.allow_dms,
        passwordHash !== undefined ? passwordHash : current.password_hash,
        publicKey !== undefined ? publicKey : current.public_key,
        encryptedPrivateKey !== undefined ? encryptedPrivateKey : current.encrypted_private_key
      ]
    );
    return row;
  }

  async deleteUserAccount(userId, { deleteUploads = true } = {}) {
    const deletedMediaUrls = [];
    if (deleteUploads) {
      const ownArtworks = await this.q(
        `SELECT id, spot_id, image_url, thumbnail_url FROM artworks WHERE uploader_id = $1`,
        [userId]
      );
      const affectedSpotIds = new Set();
      for (const aw of ownArtworks) {
        if (aw.image_url) deletedMediaUrls.push(aw.image_url);
        if (aw.thumbnail_url && aw.thumbnail_url !== aw.image_url) deletedMediaUrls.push(aw.thumbnail_url);
        if (aw.spot_id) affectedSpotIds.add(aw.spot_id);
      }
      if (ownArtworks.length > 0) {
        await this.q(`DELETE FROM artworks WHERE uploader_id = $1`, [userId]);
        for (const spotId of affectedSpotIds) {
          const rem = await this.q(`SELECT 1 FROM artworks WHERE spot_id = $1 LIMIT 1`, [spotId]);
          if (rem.length === 0) {
            await this.q(`DELETE FROM spots WHERE id = $1`, [spotId]);
          }
        }
      }
    }
    await this.q(`DELETE FROM users WHERE id = $1`, [userId]);
    return { ok: true, deletedMediaUrls };
  }

  async exportUserData(userId) {
    const [userRows, artworksRows, commentsRows, ratingsRows, savedRows, reportsRows, msgRows, followingRows, followerRows] = await Promise.all([
      this.q(
        `SELECT id, username, bio, avatar_color, role, allow_dms, terms_accepted_at, terms_version, created_at
         FROM users WHERE id = $1 LIMIT 1`,
        [userId]
      ),
      this.q(`SELECT ${ARTWORK_COLUMNS} FROM artworks WHERE uploader_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT id, artwork_id, parent_comment_id, content, created_at FROM comments WHERE user_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT artwork_id, score, created_at FROM ratings WHERE user_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT artwork_id, list_name, created_at FROM saved_artworks WHERE user_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT id, target_type, artwork_id, comment_id, reported_user_id, reason, details, status, created_at FROM reports WHERE reporter_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT id, conversation_id, body, shared_artwork_id, created_at FROM messages WHERE sender_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT following_id, created_at FROM user_follows WHERE follower_id = $1 ORDER BY created_at DESC`, [userId]),
      this.q(`SELECT follower_id, created_at FROM user_follows WHERE following_id = $1 ORDER BY created_at DESC`, [userId])
    ]);
    return {
      exported_at: new Date().toISOString(),
      legal_basis: 'Art. 15 & Art. 20 DSGVO (Selbstauskunft & Datenübertragbarkeit)',
      account: userRows[0] || null,
      artworks: artworksRows.map((a) => formatArtworkRow(a, userId)),
      comments: commentsRows,
      ratings: ratingsRows,
      saved_artworks: savedRows,
      following: followingRows,
      followers: followerRows,
      reports: reportsRows,
      sent_messages: msgRows
    };
  }

  async getBootstrapState(viewerId = null) {
    const [usersRows, artistsRows, spotsRows, transitRows, storesRows, artworksRows, ratingsRows, commentsRows, followsRows, currentUserRow] =
      await Promise.all([
        this.q(`SELECT id, username, bio, avatar_color, avatar_text, avatar_initials, role, allow_dms, public_key, chat_invited_by, chat_verified_at, COALESCE(chat_revoked, FALSE) AS chat_revoked, COALESCE(chat_revoked_reason, '') AS chat_revoked_reason, created_at FROM users WHERE COALESCE(is_suspended, FALSE) = FALSE ORDER BY created_at DESC LIMIT 500`),
        this.q(`SELECT id, name, crew, linked_user_id, bio FROM artists ORDER BY name ASC`),
        this.q(`SELECT id, lat, lng, address_label, district, description, created_at FROM spots ORDER BY created_at DESC LIMIT 1000`),
        this.q(`SELECT id, city, code, name, operator, color, description, stations, coordinates FROM transit_lines LIMIT 300`),
        this.q(`SELECT id, name, city, address, lat, lng, hours, brands, description FROM stores ORDER BY city ASC, name ASC`),
        this.q(`SELECT ${ARTWORK_COLUMNS} FROM artworks ORDER BY created_at DESC LIMIT 1000`),
        this.q(`SELECT user_id, artwork_id, score, created_at FROM ratings`),
        this.q(`SELECT id, artwork_id, user_id, parent_comment_id, content, created_at FROM comments ORDER BY created_at ASC LIMIT 2000`),
        this.q(`SELECT follower_id, following_id, created_at FROM user_follows ORDER BY created_at DESC LIMIT 5000`),
        viewerId ? this.getUserById(viewerId) : Promise.resolve(null)
      ]);

    const currentTrust = currentUserRow ? await this.getUserChatTrust(currentUserRow.id) : null;
    const currentUser = sanitizeOwnUser(currentUserRow, { chatTrust: currentTrust });

    let conversations = [];
    let messages = [];
    let statusRequests = [];
    let reports = [];
    let savedArtworks = [];
    let mutedConversationIds = [];
    let myChatInvites = [];
    let moderationOpenCount = 0;
    let safety = { blocked_ids: [], blocked_by_ids: [], muted_ids: [] };

    if (currentUser) {
      const isMod = currentUser.role === 'MODERATOR' || currentUser.role === 'ADMIN';
      const [
        partRows,
        keyEnvRows,
        statusReqRows,
        savedRows,
        blocksOutRows,
        blocksInRows,
        mutesRows,
        myReportsRows,
        modOpenRows,
        myInvitesRows
      ] = await Promise.all([
        this.q(
          `SELECT cp.conversation_id, cp.user_id, cp.is_muted, COALESCE(cp.role, 'MEMBER') AS role,
                  cp.last_read_at, c.is_group, c.title, c.avatar_color, c.created_by,
                  COALESCE(c.current_key_version, 0) AS current_key_version, c.created_at
           FROM conversation_participants cp
           JOIN conversations c ON c.id = cp.conversation_id
           WHERE cp.conversation_id IN (
             SELECT conversation_id FROM conversation_participants
             WHERE user_id = $1 AND deleted_at IS NULL
           )
           ORDER BY cp.joined_at ASC, cp.user_id ASC`,
          [currentUser.id]
        ),
        this.q(
          `SELECT conversation_id, key_version, wrapped_key
           FROM conversation_key_envelopes
           WHERE user_id = $1
           ORDER BY key_version ASC`,
          [currentUser.id]
        ),
        this.q(
          `SELECT sr.id, sr.artwork_id, sr.requester_id, sr.proposed_status, sr.reason, sr.state, sr.created_at
           FROM status_requests sr
           JOIN artworks a ON a.id = sr.artwork_id
           WHERE sr.state = 'PENDING' AND (a.uploader_id = $1 OR sr.requester_id = $1)
           ORDER BY sr.created_at DESC`,
          [currentUser.id]
        ),
        this.q(
          `SELECT user_id, artwork_id, list_name, created_at
           FROM saved_artworks
           WHERE user_id = $1
           ORDER BY created_at DESC`,
          [currentUser.id]
        ),
        this.q(`SELECT blocked_id FROM user_blocks WHERE blocker_id = $1`, [currentUser.id]),
        this.q(`SELECT blocker_id FROM user_blocks WHERE blocked_id = $1`, [currentUser.id]),
        this.q(`SELECT muted_id FROM user_mutes WHERE muter_id = $1`, [currentUser.id]),
        this.q(
          `SELECT id, target_type, artwork_id, reported_user_id, comment_id, reporter_id, reason, details, status, created_at
           FROM reports WHERE reporter_id = $1 ORDER BY created_at DESC LIMIT 50`,
          [currentUser.id]
        ),
        isMod
          ? this.q(
              `SELECT ((SELECT COUNT(*)::int FROM reports WHERE status = 'OPEN') + COALESCE((SELECT COUNT(*)::int FROM store_submissions WHERE status = 'PENDING'), 0)) AS cnt`
            ).catch(() => this.q(`SELECT COUNT(*)::int AS cnt FROM reports WHERE status = 'OPEN'`))
          : Promise.resolve([{ cnt: 0 }]),
        currentUser.role === 'ADMIN' ? this.listActiveChatInvites() : Promise.resolve([])
      ]);

      moderationOpenCount = Number(modOpenRows[0]?.cnt || 0);
      myChatInvites = myInvitesRows;

      safety = {
        blocked_ids: blocksOutRows.map((r) => r.blocked_id),
        blocked_by_ids: blocksInRows.map((r) => r.blocker_id),
        muted_ids: mutesRows.map((r) => r.muted_id)
      };

      const convMap = new Map();
      for (const p of partRows) {
        if (!convMap.has(p.conversation_id)) {
          convMap.set(p.conversation_id, {
            id: p.conversation_id,
            is_group: Boolean(p.is_group),
            title: p.title || '',
            avatar_color: p.avatar_color || '#38bdf8',
            created_by: p.created_by || null,
            current_key_version: Number(p.current_key_version || 0),
            my_key_envelopes: {},
            participant_ids: [],
            admin_ids: [],
            my_last_read_at: null,
            created_at: toIsoTs(p.created_at)
          });
        }
        const entry = convMap.get(p.conversation_id);
        entry.participant_ids.push(p.user_id);
        if (p.role === 'ADMIN' || (p.is_group && p.created_by && p.user_id === p.created_by)) {
          if (!entry.admin_ids.includes(p.user_id)) entry.admin_ids.push(p.user_id);
        }
        if (p.user_id === currentUser.id) {
          entry.my_last_read_at = toIsoTs(p.last_read_at);
          if (p.is_muted) mutedConversationIds.push(p.conversation_id);
        }
      }
      for (const ke of keyEnvRows) {
        const entry = convMap.get(ke.conversation_id);
        if (entry) {
          entry.my_key_envelopes[String(ke.key_version)] = ke.wrapped_key;
        }
      }
      conversations = Array.from(convMap.values());

      if (conversations.length > 0) {
        const msgRows = await this.q(
          `SELECT id, conversation_id, sender_id, body, shared_artwork_id,
                  COALESCE(is_encrypted, FALSE) AS is_encrypted,
                  COALESCE(key_version, 0) AS key_version,
                  read_at, created_at
           FROM messages
           WHERE conversation_id IN (
             SELECT conversation_id FROM conversation_participants
             WHERE user_id = $1 AND deleted_at IS NULL
           )
           ORDER BY created_at ASC`,
          [currentUser.id]
        );
        messages = msgRows.map((m) => ({
          id: m.id,
          conversation_id: m.conversation_id,
          sender_id: m.sender_id,
          body: m.body,
          shared_artwork_id: m.shared_artwork_id || null,
          is_encrypted: Boolean(m.is_encrypted),
          key_version: Number(m.key_version || 0),
          read_at: toIsoTs(m.read_at),
          created_at: toIsoTs(m.created_at)
        }));
      }

      statusRequests = statusReqRows.map((sr) => ({
        id: sr.id,
        artwork_id: sr.artwork_id,
        requester_id: sr.requester_id,
        proposed_status: sr.proposed_status,
        reason: sr.reason,
        state: sr.state,
        created_at: toIsoTs(sr.created_at)
      }));

      savedArtworks = savedRows.map((s) => ({
        user_id: s.user_id,
        artwork_id: s.artwork_id,
        list_name: s.list_name,
        created_at: toIsoTs(s.created_at)
      }));

      reports = myReportsRows.map((r) => ({
        id: r.id,
        target_type: r.target_type,
        artwork_id: r.artwork_id || null,
        reported_user_id: r.reported_user_id || null,
        reporter_id: r.reporter_id,
        reason: r.reason,
        details: r.details,
        status: r.status,
        created_at: toIsoTs(r.created_at)
      }));
    }

    const blockedSet = new Set([...safety.blocked_ids, ...safety.blocked_by_ids]);
    const artworks = artworksRows
      .filter((a) => !a.uploader_id || a.uploader_id === viewerId || !blockedSet.has(a.uploader_id))
      .map((a) => formatArtworkRow(a, viewerId));

    const defaultStyles = ['Train', 'Wildstyle', 'Piece', 'Throw-up', 'Mural', 'Stencil', 'Tag'];
    const styles = [...new Set([...defaultStyles, ...artworks.map((a) => a.style).filter(Boolean)])];
    const defaultSurfaces = ['Betonwand', 'Hall of Fame', 'Hausfassade', 'Brücke', 'Stromkasten', 'Zug / S-Bahn', 'Sonstige'];
    const surfaces = [...new Set([...defaultSurfaces, ...artworks.map((a) => a.surface).filter(Boolean)])];
    const statuses = ['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED'];

    const viewerIsMod = Boolean(currentUser && (currentUser.role === 'MODERATOR' || currentUser.role === 'ADMIN'));
    const pubUploadsByUser = new Map();
    for (const a of artworksRows) {
      if (a.uploader_id && !a.anonymous_upload) {
        pubUploadsByUser.set(a.uploader_id, (pubUploadsByUser.get(a.uploader_id) || 0) + 1);
      }
    }
    const commentsByUser = new Map();
    for (const c of commentsRows) {
      if (c.user_id) commentsByUser.set(c.user_id, (commentsByUser.get(c.user_id) || 0) + 1);
    }
    const ratingsByUser = new Map();
    for (const r of ratingsRows) {
      if (r.user_id) ratingsByUser.set(r.user_id, (ratingsByUser.get(r.user_id) || 0) + 1);
    }
    const followersByUser = new Map();
    for (const f of followsRows) {
      if (f.following_id) followersByUser.set(f.following_id, (followersByUser.get(f.following_id) || 0) + 1);
    }

    return {
      currentUser,
      users: usersRows.map((u) => {
        const trust = evaluateChatTrust(u, {
          public_uploads: pubUploadsByUser.get(u.id) || 0,
          comments: commentsByUser.get(u.id) || 0,
          ratings: ratingsByUser.get(u.id) || 0,
          followers: followersByUser.get(u.id) || 0,
          invites_used: 0
        });
        return sanitizePublicUser(u, { includeRole: viewerIsMod, chatTrust: trust });
      }),
      artists: artistsRows,
      spots: spotsRows.map((s) => ({
        id: s.id,
        lat: Number(s.lat),
        lng: Number(s.lng),
        address_label: s.address_label,
        district: s.district || '',
        description: s.description || '',
        created_at: toIsoDate(s.created_at)
      })),
      transit_lines: transitRows.map((l) => ({
        id: l.id,
        city: l.city || '',
        code: l.code,
        name: l.name,
        operator: l.operator || '',
        color: l.color || '#0091ff',
        description: l.description || '',
        stations: Array.isArray(l.stations) ? l.stations : [],
        coordinates: Array.isArray(l.coordinates) ? l.coordinates : []
      })),
      stores: storesRows.map((st) => ({
        id: st.id,
        name: st.name,
        city: st.city,
        address: st.address,
        lat: Number(st.lat),
        lng: Number(st.lng),
        hours: st.hours || '',
        brands: Array.isArray(st.brands) ? st.brands : [],
        description: st.description || ''
      })),
      halls: await (async () => {
        const dbHalls = await this.q(
          `SELECT id, name, city, address, lat, lng, surface, rules, description FROM halls ORDER BY created_at ASC`
        ).catch(() => []);
        const baseIds = new Set(VERIFIED_HALLS.map((h) => h.id));
        const extra = dbHalls
          .filter((h) => h && h.id && !baseIds.has(h.id))
          .map((h) => ({
            id: h.id,
            name: h.name,
            city: h.city,
            address: h.address,
            lat: Number(h.lat),
            lng: Number(h.lng),
            surface: h.surface || '',
            rules: h.rules || '',
            description: h.description || ''
          }));
        return [...structuredClone(VERIFIED_HALLS), ...extra];
      })(),
      artworks,
      ratings: ratingsRows.map((r) => ({
        user_id: r.user_id,
        artwork_id: r.artwork_id,
        score: Number(r.score),
        created_at: toIsoDate(r.created_at)
      })),
      comments: commentsRows
        .filter((c) => !blockedSet.has(c.user_id))
        .map((c) => ({
          id: c.id,
          artwork_id: c.artwork_id,
          user_id: c.user_id,
          parent_comment_id: c.parent_comment_id || null,
          content: c.content,
          created_at: toIsoTs(c.created_at)
        })),
      conversations,
      messages,
      status_requests: statusRequests,
      reports,
      saved_artworks: savedArtworks,
      follows: followsRows
        .filter((f) => !blockedSet.has(f.follower_id) && !blockedSet.has(f.following_id))
        .map((f) => ({
          follower_id: f.follower_id,
          following_id: f.following_id,
          created_at: toIsoTs(f.created_at)
        })),
      muted_conversation_ids: mutedConversationIds,
      my_chat_invites: myChatInvites,
      moderation_open_count: moderationOpenCount,
      safety,
      facets: { styles, surfaces, statuses }
    };
  }

  async findNearbySpots(lat, lng, radiusM = 15) {
    const deltaLat = (radiusM / 111000) * 2 + 0.0005;
    const deltaLng = (radiusM / (111000 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)))) * 2 + 0.0008;

    const spotRows = await this.q(
      `SELECT id, lat, lng, address_label, district, description, created_at
       FROM spots
       WHERE lat BETWEEN $1 AND $2 AND lng BETWEEN $3 AND $4`,
      [lat - deltaLat, lat + deltaLat, lng - deltaLng, lng + deltaLng]
    );

    const matches = [];
    for (const s of spotRows) {
      const dist = distanceMeters(lat, lng, Number(s.lat), Number(s.lng));
      if (dist > radiusM) continue;
      const awRows = await this.q(
        `SELECT ${ARTWORK_COLUMNS} FROM artworks WHERE spot_id = $1 ORDER BY captured_at DESC, created_at DESC`,
        [s.id]
      );
      const latest = awRows.find((a) => a.status === 'ACTIVE') || awRows[0] || null;
      matches.push({
        spot: {
          id: s.id,
          lat: Number(s.lat),
          lng: Number(s.lng),
          address_label: s.address_label,
          district: s.district || '',
          description: s.description || '',
          created_at: toIsoDate(s.created_at)
        },
        distance_m: Math.round(dist * 10) / 10,
        artwork_count: awRows.length,
        latest_artwork: latest ? formatArtworkRow(latest, null) : null
      });
    }
    return matches.sort((a, b) => a.distance_m - b.distance_m);
  }

  async searchAll(q, viewerId = null) {
    const state = await this.getBootstrapState(viewerId);
    const term = q.toLowerCase();
    const blockedSet = new Set([...state.safety.blocked_ids, ...state.safety.blocked_by_ids]);

    const users = state.users
      .filter((u) => !blockedSet.has(u.id))
      .filter((u) => u.username.toLowerCase().includes(term) || u.bio.toLowerCase().includes(term))
      .slice(0, 6);

    const lines = state.transit_lines
      .filter(
        (l) =>
          l.code.toLowerCase().includes(term) ||
          l.name.toLowerCase().includes(term) ||
          l.city.toLowerCase().includes(term) ||
          l.operator.toLowerCase().includes(term) ||
          l.stations.some((st) => st.toLowerCase().includes(term))
      )
      .map((l) => ({
        ...l,
        artwork_count: state.artworks.filter((a) => a.transit_line_id === l.id).length
      }))
      .slice(0, 6);

    const stores = state.stores
      .filter(
        (st) =>
          st.name.toLowerCase().includes(term) ||
          st.city.toLowerCase().includes(term) ||
          st.address.toLowerCase().includes(term) ||
          st.brands.some((b) => b.toLowerCase().includes(term)) ||
          'shop'.includes(term) ||
          'store'.includes(term) ||
          'dosen'.includes(term)
      )
      .slice(0, 5);

    const halls = (state.halls || [])
      .filter(
        (h) =>
          h.name.toLowerCase().includes(term) ||
          h.city.toLowerCase().includes(term) ||
          h.address.toLowerCase().includes(term) ||
          (h.surface || '').toLowerCase().includes(term) ||
          'hall'.includes(term) ||
          'hof'.includes(term) ||
          'legal'.includes(term)
      )
      .slice(0, 5);

    const categories = [];
    for (const artist of state.artists) {
      if (artist.name.toLowerCase().includes(term) || (artist.crew && artist.crew.toLowerCase().includes(term))) {
        categories.push({
          type: 'ARTIST',
          id: artist.id,
          label: artist.name,
          sublabel: artist.crew ? `Crew: ${artist.crew}` : 'Writer',
          count: state.artworks.filter((a) => a.artist_id === artist.id).length
        });
      }
    }
    for (const st of state.facets.styles) {
      if (st.toLowerCase().includes(term)) {
        categories.push({
          type: 'STYLE',
          id: st,
          label: st,
          sublabel: 'Style',
          count: state.artworks.filter((a) => a.style === st).length
        });
      }
    }
    const tagCounts = new Map();
    for (const aw of state.artworks) {
      for (const t of aw.tags || []) {
        if (t.toLowerCase().includes(term)) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      }
    }
    for (const [tag, count] of tagCounts.entries()) {
      categories.push({ type: 'TAG', id: tag, label: `#${tag}`, sublabel: 'Tag', count });
    }

    const artworks = state.artworks
      .filter((aw) => {
        const spot = state.spots.find((s) => s.id === aw.spot_id);
        const line = state.transit_lines.find((l) => l.id === aw.transit_line_id);
        const artist = state.artists.find((ar) => ar.id === aw.artist_id);
        return (
          aw.title.toLowerCase().includes(term) ||
          aw.description.toLowerCase().includes(term) ||
          aw.style.toLowerCase().includes(term) ||
          aw.surface.toLowerCase().includes(term) ||
          (aw.tags || []).some((t) => t.toLowerCase().includes(term)) ||
          (spot && (spot.address_label.toLowerCase().includes(term) || spot.district.toLowerCase().includes(term))) ||
          (line && (line.code.toLowerCase().includes(term) || line.name.toLowerCase().includes(term))) ||
          (artist && artist.name.toLowerCase().includes(term))
        );
      })
      .slice(0, 8);

    return { query: term, users, lines, stores, halls, categories: categories.slice(0, 8), artworks };
  }

  async createArtwork(userId, input) {
    // WebSocket Pool scoped to transaction so BEGIN/COMMIT run atomically on the same session
    const pool = new Pool({ connectionString: this.connectionString });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      let spotId = null;
      let transitLineId = null;
      let trainMeta = null;

      if (input.targetType === 'TRANSIT') {
        const lineId = input.transitLineId;
        const { rows: existingLines } = await client.query('SELECT id FROM transit_lines WHERE id = $1', [lineId]);
        if (existingLines.length === 0) {
          if (!input.osmLine || !input.osmLine.id) {
            throw Object.assign(new Error('Bitte eine gültige S-Bahn- oder U-Bahn-Linie wählen.'), { statusCode: 400 });
          }
          await client.query(
            `INSERT INTO transit_lines (id, city, code, name, operator, color, description, stations, coordinates)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)
             ON CONFLICT (id) DO NOTHING`,
            [
              String(input.osmLine.id),
              String(input.osmLine.city || ''),
              String(input.osmLine.code || 'S/U'),
              String(input.osmLine.name || 'ÖPNV-Linie'),
              String(input.osmLine.operator || 'ÖPNV'),
              String(input.osmLine.color || '#0091ff'),
              String(input.osmLine.description || ''),
              JSON.stringify(Array.isArray(input.osmLine.stations) ? input.osmLine.stations.slice(0, 30) : []),
              JSON.stringify(Array.isArray(input.osmLine.coordinates) ? input.osmLine.coordinates.slice(0, 200) : [])
            ]
          );
          transitLineId = String(input.osmLine.id);
        } else {
          transitLineId = lineId;
        }
        trainMeta = {
          rolling_stock: input.rollingStock || 'S-/U-Bahn',
          format: input.trainFormat || 'Panel Piece',
          sighting_station: input.sightingStation || ''
        };
      } else {
        if (input.spotId) {
          const { rows: spotCheck } = await client.query('SELECT id FROM spots WHERE id = $1', [input.spotId]);
          if (spotCheck.length > 0) spotId = input.spotId;
        }
        if (!spotId) {
          spotId = randomId('spot');
          await client.query(
            `INSERT INTO spots (id, lat, lng, address_label, district, description, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [spotId, input.lat, input.lng, input.addressLabel, input.district, input.spotDescription || '', userId]
          );
        } else if (input.markPreviousOverpainted) {
          if (input.actorIsModerator) {
            await client.query(
              `UPDATE artworks SET status = 'OVERPAINTED' WHERE spot_id = $1 AND status = 'ACTIVE'`,
              [spotId]
            );
          } else {
            // Eigene Werke am Spot direkt auf OVERPAINTED setzen
            await client.query(
              `UPDATE artworks SET status = 'OVERPAINTED' WHERE spot_id = $1 AND status = 'ACTIVE' AND uploader_id = $2`,
              [spotId, userId]
            );
            // Fuer fremde aktive Werke am selben Spot geordnet eine Uploader-Freigabe (status_request) anlegen
            const { rows: foreignActive } = await client.query(
              `SELECT id FROM artworks WHERE spot_id = $1 AND status = 'ACTIVE' AND (uploader_id IS NULL OR uploader_id <> $2)`,
              [spotId, userId]
            );
            for (const faw of foreignActive) {
              const { rows: existsReq } = await client.query(
                `SELECT 1 FROM status_requests WHERE artwork_id = $1 AND state = 'PENDING' AND proposed_status = 'OVERPAINTED' LIMIT 1`,
                [faw.id]
              );
              if (existsReq.length === 0) {
                await client.query(
                  `INSERT INTO status_requests (id, artwork_id, requester_id, proposed_status, reason, state)
                   VALUES ($1, $2, $3, 'OVERPAINTED', 'Neues Foto an diesem Spot hochgeladen', 'PENDING')`,
                  [randomId('sreq'), faw.id, userId]
                );
              }
            }
          }
        }
      }

      let artistId = null;
      const isOwnArt = Boolean(input.isOwnArtwork) && !input.anonymousUpload;
      if (isOwnArt) {
        const { rows: linked } = await client.query('SELECT id FROM artists WHERE linked_user_id = $1 LIMIT 1', [userId]);
        if (linked.length > 0) {
          artistId = linked[0].id;
        } else {
          const { rows: uRows } = await client.query('SELECT username FROM users WHERE id = $1', [userId]);
          const fallbackName = input.artistName || (uRows[0] ? uRows[0].username : 'WRITER');
          const { rows: byName } = await client.query('SELECT id, linked_user_id FROM artists WHERE name_lower = $1 LIMIT 1', [
            fallbackName.toLowerCase()
          ]);
          if (byName.length > 0 && !byName[0].linked_user_id) {
            await client.query('UPDATE artists SET linked_user_id = $1 WHERE id = $2', [userId, byName[0].id]);
            artistId = byName[0].id;
          } else {
            artistId = randomId('art');
            const uniqueName = byName.length > 0 ? `${fallbackName}_${artistId.slice(-4)}` : fallbackName;
            await client.query(
              `INSERT INTO artists (id, name, name_lower, crew, linked_user_id, bio) VALUES ($1, $2, $3, $4, $5, $6)`,
              [artistId, uniqueName, uniqueName.toLowerCase(), input.crew || null, userId, '']
            );
          }
        }
      } else if (input.artistName) {
        const lower = input.artistName.toLowerCase();
        const { rows: existing } = await client.query('SELECT id FROM artists WHERE name_lower = $1 LIMIT 1', [lower]);
        if (existing.length > 0) {
          artistId = existing[0].id;
        } else {
          artistId = randomId('art');
          await client.query(
            `INSERT INTO artists (id, name, name_lower, crew, linked_user_id, bio) VALUES ($1, $2, $3, $4, NULL, '')`,
            [artistId, input.artistName, lower, input.crew || null]
          );
        }
      }

      const artworkId = randomId('aw');
      const status = input.targetType === 'TRANSIT' ? 'ROLLING' : input.status || 'ACTIVE';
      const style = input.targetType === 'TRANSIT' ? 'Train' : input.style || 'Wildstyle';
      const surface = input.targetType === 'TRANSIT' ? 'Zug / S-Bahn' : input.surface || 'Betonwand';

      const { rows: inserted } = await client.query(
        `INSERT INTO artworks (
          id, uploader_id, spot_id, transit_line_id, train_meta, artist_id,
          image_url, thumbnail_url, title, description, captured_at, status,
          style, surface, tags, exif_stripped, panorama_confirmed, no_persons_confirmed, anonymous_upload, comments_disabled
        ) VALUES (
          $1, $2, $3, $4, $5::jsonb, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15::jsonb, TRUE, TRUE, TRUE, $16, $17
        ) RETURNING ${ARTWORK_COLUMNS}`,
        [
          artworkId,
          userId,
          spotId,
          transitLineId,
          trainMeta ? JSON.stringify(trainMeta) : null,
          artistId,
          input.imageUrl,
          input.thumbnailUrl || input.imageUrl,
          input.title,
          input.description || '',
          input.capturedAt,
          status,
          style,
          surface,
          JSON.stringify(input.tags || []),
          Boolean(input.anonymousUpload),
          Boolean(input.commentsDisabled)
        ]
      );

      await client.query('COMMIT');
      return formatArtworkRow(inserted[0], userId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
      await pool.end().catch(() => {});
    }
  }

  async deleteArtwork(userId, artworkId, { forceModerator = false } = {}) {
    const rows = await this.q(
      `SELECT id, uploader_id, spot_id, image_url, thumbnail_url FROM artworks WHERE id = $1 LIMIT 1`,
      [artworkId]
    );
    if (rows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (!forceModerator && rows[0].uploader_id !== userId) {
      throw Object.assign(new Error('Nur der Uploader kann dieses Werk löschen.'), { statusCode: 403 });
    }
    const deletedMediaUrls = [rows[0].image_url];
    if (rows[0].thumbnail_url && rows[0].thumbnail_url !== rows[0].image_url) {
      deletedMediaUrls.push(rows[0].thumbnail_url);
    }
    await this.q(`DELETE FROM artworks WHERE id = $1`, [artworkId]);
    if (rows[0].spot_id) {
      const remaining = await this.q(`SELECT 1 FROM artworks WHERE spot_id = $1 LIMIT 1`, [rows[0].spot_id]);
      if (remaining.length === 0) {
        await this.q(`DELETE FROM spots WHERE id = $1`, [rows[0].spot_id]);
      }
    }
    return { ok: true, deletedMediaUrls };
  }

  async deleteComment(userId, commentId, { forceModerator = false } = {}) {
    const rows = await this.q(`SELECT id, user_id FROM comments WHERE id = $1 LIMIT 1`, [commentId]);
    if (rows.length === 0) throw Object.assign(new Error('Kommentar nicht gefunden.'), { statusCode: 404 });
    if (!forceModerator && rows[0].user_id !== userId) {
      throw Object.assign(new Error('Nur der Verfasser oder die Moderation kann diesen Kommentar löschen.'), { statusCode: 403 });
    }
    await this.q(`DELETE FROM comments WHERE id = $1`, [commentId]);
    return { ok: true };
  }

  async updateArtworkStatus(userId, artworkId, { status, reason }) {
    const rows = await this.q(`SELECT ${ARTWORK_COLUMNS} FROM artworks WHERE id = $1 LIMIT 1`, [artworkId]);
    if (rows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    const aw = rows[0];

    if (aw.uploader_id === userId) {
      const [updated] = await this.q(`UPDATE artworks SET status = $2 WHERE id = $1 RETURNING ${ARTWORK_COLUMNS}`, [artworkId, status]);
      await this.q(`UPDATE status_requests SET state = 'APPROVED' WHERE artwork_id = $1 AND state = 'PENDING'`, [artworkId]);
      return { statusCode: 200, pending_approval: false, artwork: formatArtworkRow(updated, userId) };
    }

    const existing = await this.q(
      `SELECT id, artwork_id, requester_id, proposed_status, reason, state, created_at
       FROM status_requests WHERE artwork_id = $1 AND state = 'PENDING' AND proposed_status = $2 LIMIT 1`,
      [artworkId, status]
    );
    if (existing.length > 0) {
      return { statusCode: 200, pending_approval: true, status_request: existing[0] };
    }

    const reqId = randomId('sreq');
    const [reqRow] = await this.q(
      `INSERT INTO status_requests (id, artwork_id, requester_id, proposed_status, reason, state)
       VALUES ($1, $2, $3, $4, $5, 'PENDING')
       RETURNING id, artwork_id, requester_id, proposed_status, reason, state, created_at`,
      [reqId, artworkId, userId, status, reason || 'Status-Änderung vorgeschlagen']
    );
    return { statusCode: 202, pending_approval: true, status_request: reqRow };
  }

  async resolveStatusRequest(userId, requestId, action) {
    const reqRows = await this.q(
      `SELECT id, artwork_id, requester_id, proposed_status, reason, state, created_at FROM status_requests WHERE id = $1 LIMIT 1`,
      [requestId]
    );
    if (reqRows.length === 0) throw Object.assign(new Error('Änderungsvorschlag nicht gefunden.'), { statusCode: 404 });
    const sr = reqRows[0];

    const awRows = await this.q(`SELECT ${ARTWORK_COLUMNS} FROM artworks WHERE id = $1 LIMIT 1`, [sr.artwork_id]);
    if (awRows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (awRows[0].uploader_id !== userId) {
      throw Object.assign(new Error('Nur der ursprüngliche Uploader kann diese Status-Änderung freigeben.'), { statusCode: 403 });
    }

    const nextState = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const [updatedSr] = await this.q(
      `UPDATE status_requests SET state = $2 WHERE id = $1 RETURNING id, artwork_id, requester_id, proposed_status, reason, state, created_at`,
      [requestId, nextState]
    );
    let updatedAw = awRows[0];
    if (action === 'APPROVE') {
      const [aw] = await this.q(`UPDATE artworks SET status = $2 WHERE id = $1 RETURNING ${ARTWORK_COLUMNS}`, [sr.artwork_id, sr.proposed_status]);
      updatedAw = aw;
    }
    return { status_request: updatedSr, artwork: formatArtworkRow(updatedAw, userId) };
  }

  async rateArtwork(userId, artworkId, score) {
    const awRows = await this.q(`SELECT id FROM artworks WHERE id = $1 LIMIT 1`, [artworkId]);
    if (awRows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });

    await this.q(
      `INSERT INTO ratings (user_id, artwork_id, score)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, artwork_id)
       DO UPDATE SET score = EXCLUDED.score, created_at = NOW()`,
      [userId, artworkId, score]
    );

    const [agg] = await this.q(
      `SELECT COUNT(*)::int AS cnt, ROUND(AVG(score)::numeric, 1)::float AS avg FROM ratings WHERE artwork_id = $1`,
      [artworkId]
    );
    const [updated] = await this.q(
      `UPDATE artworks SET rating_count = $2, rating_avg = $3 WHERE id = $1 RETURNING ${ARTWORK_COLUMNS}`,
      [artworkId, agg.cnt || 0, agg.avg || 0]
    );
    return formatArtworkRow(updated, userId);
  }

  async addComment(userId, artworkId, { parentCommentId, content }) {
    const awRows = await this.q(`SELECT id, uploader_id, comments_disabled FROM artworks WHERE id = $1 LIMIT 1`, [artworkId]);
    if (awRows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (awRows[0].comments_disabled) {
      throw Object.assign(new Error('Kommentare sind für dieses Werk deaktiviert.'), { statusCode: 403 });
    }
    if (awRows[0].uploader_id && (await this.isBlockedBetween(userId, awRows[0].uploader_id))) {
      throw Object.assign(new Error('Interaktion durch Blockierung gesperrt.'), { statusCode: 403 });
    }

    const id = randomId('cmt');
    const [row] = await this.q(
      `INSERT INTO comments (id, artwork_id, user_id, parent_comment_id, content)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, artwork_id, user_id, parent_comment_id, content, created_at`,
      [id, artworkId, userId, parentCommentId || null, content]
    );
    return row;
  }

  async toggleSaveArtwork(userId, { artworkId, listName, forceSave, remove }) {
    const existing = await this.q(
      `SELECT list_name FROM saved_artworks WHERE user_id = $1 AND artwork_id = $2 LIMIT 1`,
      [userId, artworkId]
    );
    if (existing.length > 0 && (remove || (!forceSave && existing[0].list_name === listName))) {
      await this.q(`DELETE FROM saved_artworks WHERE user_id = $1 AND artwork_id = $2`, [userId, artworkId]);
      return { saved: false, list_name: listName };
    }
    if (remove) return { saved: false, list_name: listName };

    await this.q(
      `INSERT INTO saved_artworks (user_id, artwork_id, list_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, artwork_id)
       DO UPDATE SET list_name = EXCLUDED.list_name, created_at = NOW()`,
      [userId, artworkId, listName]
    );
    return { saved: true, list_name: listName };
  }

  async upsertKeyEnvelopes(conversationId, keyVersion, keyEnvelopes, allowedUserIds = null) {
    if (!keyEnvelopes || typeof keyEnvelopes !== 'object' || !keyVersion) return;
    const allowedSet = allowedUserIds ? new Set(allowedUserIds) : null;
    let storedCount = 0;
    for (const [uid, wrapped] of Object.entries(keyEnvelopes)) {
      if (!uid || !wrapped) continue;
      if (allowedSet && !allowedSet.has(uid)) continue;
      // Unveraenderlich (DO NOTHING): bestehende Schluesselpakete koennen nicht durch Dritte ueberschrieben/sabotiert werden!
      await this.q(
        `INSERT INTO conversation_key_envelopes (conversation_id, user_id, key_version, wrapped_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (conversation_id, user_id, key_version) DO NOTHING`,
        [conversationId, uid, keyVersion, wrapped]
      );
      storedCount++;
    }
    if (storedCount > 0) {
      await this.q(
        `UPDATE conversations SET current_key_version = GREATEST(COALESCE(current_key_version, 0), $2) WHERE id = $1`,
        [conversationId, keyVersion]
      );
    }
  }

  async ensureDirectConversation(senderId, targetUserId, { keyEnvelopes = null } = {}) {
    if (!targetUserId || targetUserId === senderId) {
      throw Object.assign(new Error('Gültiger Empfänger erforderlich.'), { statusCode: 400 });
    }
    if (await this.isBlockedBetween(senderId, targetUserId)) {
      throw Object.assign(new Error('Chat blockiert: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
    }
    const targetUser = await this.getUserById(targetUserId);
    if (!targetUser || targetUser.is_suspended) {
      throw Object.assign(new Error('Empfänger nicht gefunden.'), { statusCode: 404 });
    }
    if (targetUser.allow_dms === 'NONE') {
      throw Object.assign(new Error(`@${targetUser.username} hat Direktnachrichten deaktiviert.`), { statusCode: 403 });
    }

    const existing = await this.q(
      `SELECT cp1.conversation_id, COALESCE(c.current_key_version, 0) AS current_key_version
       FROM conversation_participants cp1
       JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
       JOIN conversations c ON c.id = cp1.conversation_id
       WHERE COALESCE(c.is_group, FALSE) = FALSE
         AND cp1.user_id = $1
         AND cp2.user_id = $2
       LIMIT 1`,
      [senderId, targetUserId]
    );

    let convId;
    let curVer = 0;
    if (existing.length > 0) {
      convId = existing[0].conversation_id;
      curVer = Number(existing[0].current_key_version || 0);
      await this.q(`UPDATE conversation_participants SET deleted_at = NULL WHERE conversation_id = $1`, [convId]);
    } else {
      convId = randomId('conv');
      await this.q(`INSERT INTO conversations (id, is_group, current_key_version) VALUES ($1, FALSE, 0)`, [convId]);
      await this.q(
        `INSERT INTO conversation_participants (conversation_id, user_id, role, last_read_at)
         VALUES ($1, $2, 'MEMBER', NOW()), ($1, $3, 'MEMBER', NULL)`,
        [convId, senderId, targetUserId]
      );
    }

    if (curVer === 0 && keyEnvelopes && keyEnvelopes[senderId] && keyEnvelopes[targetUserId]) {
      await this.upsertKeyEnvelopes(convId, 1, keyEnvelopes, [senderId, targetUserId]);
      curVer = 1;
    }

    const envRows = await this.q(
      `SELECT key_version, wrapped_key FROM conversation_key_envelopes WHERE conversation_id = $1 AND user_id = $2`,
      [convId, senderId]
    );
    const myKeyEnvelopes = {};
    for (const r of envRows) myKeyEnvelopes[String(r.key_version)] = r.wrapped_key;

    return { conversation_id: convId, current_key_version: curVer, my_key_envelopes: myKeyEnvelopes };
  }

  async setConversationKeys(actorId, conversationId, { keyVersion, keyEnvelopes, isSiteAdmin = false }) {
    const convRows = await this.q(
      `SELECT id, is_group, created_by, COALESCE(current_key_version, 0) AS current_key_version FROM conversations WHERE id = $1 LIMIT 1`,
      [conversationId]
    );
    if (convRows.length === 0) throw Object.assign(new Error('Chat nicht gefunden.'), { statusCode: 404 });
    const conv = convRows[0];
    const parts = await this.q(`SELECT user_id, role FROM conversation_participants WHERE conversation_id = $1`, [conversationId]);
    const myPart = parts.find((p) => p.user_id === actorId);
    if (!myPart && !isSiteAdmin) {
      throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
    }
    const curVer = Number(conv.current_key_version || 0);
    const expectedNextVer = curVer + 1;
    const ver = Number(keyVersion || expectedNextVer);
    if (!Number.isInteger(ver) || ver !== expectedNextVer) {
      throw Object.assign(
        new Error(`Ungültige Schlüssel-Version (erwartet Version ${expectedNextVer}; bestehende Schlüssel können nicht überschrieben werden).`),
        { statusCode: 409 }
      );
    }
    if (conv.is_group && curVer > 0) {
      const isGroupAdmin = Boolean(myPart && (myPart.role === 'ADMIN' || conv.created_by === actorId));
      if (!isGroupAdmin && !isSiteAdmin) {
        throw Object.assign(new Error('Nur Gruppen-Admins können den Gruppenschlüssel rotieren.'), { statusCode: 403 });
      }
    }
    await this.upsertKeyEnvelopes(
      conversationId,
      ver,
      keyEnvelopes,
      parts.map((p) => p.user_id)
    );
    return { conversation_id: conversationId, current_key_version: ver };
  }

  async sendMessage(senderId, { recipientId, conversationId, body, sharedArtworkId, isEncrypted = false, keyVersion = 0 }) {
    let targetUserId = recipientId || null;
    let convId = conversationId || null;
    let isGroup = false;

    if (convId) {
      const convRows = await this.q(`SELECT id, is_group FROM conversations WHERE id = $1 LIMIT 1`, [convId]);
      if (convRows.length === 0) {
        throw Object.assign(new Error('Chat nicht gefunden oder bereits gelöscht.'), { statusCode: 404 });
      }
      isGroup = Boolean(convRows[0].is_group);
      const parts = await this.q(`SELECT user_id FROM conversation_participants WHERE conversation_id = $1`, [convId]);
      if (!parts.some((p) => p.user_id === senderId)) {
        throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
      }
      if (!isGroup) {
        targetUserId = parts.find((p) => p.user_id !== senderId)?.user_id || null;
      }
    }

    if (!isGroup) {
      if (!targetUserId || targetUserId === senderId) {
        throw Object.assign(new Error('Gültiger Empfänger erforderlich.'), { statusCode: 400 });
      }
      if (await this.isBlockedBetween(senderId, targetUserId)) {
        throw Object.assign(new Error('Nachricht blockiert: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
      }
      const targetUser = await this.getUserById(targetUserId);
      if (!targetUser || targetUser.is_suspended) {
        throw Object.assign(new Error('Empfänger nicht gefunden.'), { statusCode: 404 });
      }
      if (targetUser.allow_dms === 'NONE') {
        throw Object.assign(new Error(`@${targetUser.username} hat Direktnachrichten deaktiviert.`), { statusCode: 403 });
      }

      if (!convId) {
        const existing = await this.q(
          `SELECT cp1.conversation_id
           FROM conversation_participants cp1
           JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
           JOIN conversations c ON c.id = cp1.conversation_id
           WHERE COALESCE(c.is_group, FALSE) = FALSE
             AND cp1.user_id = $1
             AND cp2.user_id = $2
           LIMIT 1`,
          [senderId, targetUserId]
        );
        if (existing.length > 0) {
          convId = existing[0].conversation_id;
          await this.q(`UPDATE conversation_participants SET deleted_at = NULL WHERE conversation_id = $1`, [convId]);
        } else {
          convId = randomId('conv');
          await this.q(`INSERT INTO conversations (id, is_group) VALUES ($1, FALSE)`, [convId]);
          await this.q(
            `INSERT INTO conversation_participants (conversation_id, user_id, role, last_read_at)
             VALUES ($1, $2, 'MEMBER', NOW()), ($1, $3, 'MEMBER', NULL)`,
            [convId, senderId, targetUserId]
          );
        }
      }
    }

    const msgId = randomId('msg');
    const [msg] = await this.q(
      `INSERT INTO messages (id, conversation_id, sender_id, body, shared_artwork_id, is_encrypted, key_version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, conversation_id, sender_id, body, shared_artwork_id, is_encrypted, key_version, read_at, created_at`,
      [msgId, convId, senderId, body, sharedArtworkId || null, Boolean(isEncrypted), isEncrypted ? Number(keyVersion || 1) : 0]
    );
    await this.q(
      `UPDATE conversation_participants SET last_read_at = NOW(), deleted_at = NULL WHERE conversation_id = $1 AND user_id = $2`,
      [convId, senderId]
    );
    return { message: msg, conversation_id: convId };
  }

  async createGroupConversation(creatorId, { title, memberIds = [], avatarColor = '#38bdf8', keyEnvelopes = null }) {
    const uniqueOthers = [...new Set((Array.isArray(memberIds) ? memberIds : []).map(String).filter((id) => id && id !== creatorId))];
    if (uniqueOthers.length === 0) {
      throw Object.assign(new Error('Wähle mindestens ein Mitglied für die Gruppe aus.'), { statusCode: 400 });
    }
    if (uniqueOthers.length > 49) {
      throw Object.assign(new Error('Eine Gruppe kann maximal 50 Mitglieder haben.'), { statusCode: 400 });
    }

    const validMembers = [];
    for (const uid of uniqueOthers) {
      const u = await this.getUserById(uid);
      if (!u || u.is_suspended) continue;
      if (u.allow_dms === 'NONE') {
        throw Object.assign(new Error(`@${u.username} erlaubt keine Direktnachrichten oder Gruppeneinladungen.`), { statusCode: 403 });
      }
      if (await this.isBlockedBetween(creatorId, uid)) {
        throw Object.assign(new Error(`@${u.username} kann wegen einer Blockierung nicht hinzugefügt werden.`), { statusCode: 403 });
      }
      validMembers.push(u.id);
    }
    if (validMembers.length === 0) {
      throw Object.assign(new Error('Keine gültigen Mitglieder ausgewählt.'), { statusCode: 400 });
    }

    const convId = randomId('grp');
    const allMembers = [creatorId, ...validMembers];
    await this.q(
      `INSERT INTO conversations (id, is_group, title, avatar_color, created_by, current_key_version)
       VALUES ($1, TRUE, $2, $3, $4, 0)`,
      [convId, title, avatarColor || '#38bdf8', creatorId]
    );
    await this.q(
      `INSERT INTO conversation_participants (conversation_id, user_id, role, last_read_at)
       VALUES ($1, $2, 'ADMIN', NOW())`,
      [convId, creatorId]
    );
    for (const uid of validMembers) {
      await this.q(
        `INSERT INTO conversation_participants (conversation_id, user_id, role)
         VALUES ($1, $2, 'MEMBER')
         ON CONFLICT (conversation_id, user_id) DO NOTHING`,
        [convId, uid]
      );
    }
    let keyVer = 0;
    if (keyEnvelopes && allMembers.every((uid) => Boolean(keyEnvelopes[uid]))) {
      await this.upsertKeyEnvelopes(convId, 1, keyEnvelopes, allMembers);
      keyVer = 1;
    }
    return {
      conversation_id: convId,
      conversation: {
        id: convId,
        is_group: true,
        title,
        avatar_color: avatarColor || '#38bdf8',
        created_by: creatorId,
        current_key_version: keyVer,
        participant_ids: allMembers,
        admin_ids: [creatorId]
      }
    };
  }

  async updateGroupConversation(actorId, conversationId, { title, avatarColor, isSiteAdmin = false }) {
    const convRows = await this.q(`SELECT id, is_group, title, avatar_color, created_by FROM conversations WHERE id = $1 LIMIT 1`, [conversationId]);
    if (convRows.length === 0 || !convRows[0].is_group) {
      throw Object.assign(new Error('Gruppe nicht gefunden.'), { statusCode: 404 });
    }
    const conv = convRows[0];
    const partRows = await this.q(
      `SELECT role FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2 LIMIT 1`,
      [conversationId, actorId]
    );
    const isGroupAdmin = partRows.length > 0 && (partRows[0].role === 'ADMIN' || conv.created_by === actorId);
    if (!isGroupAdmin && !isSiteAdmin) {
      throw Object.assign(new Error('Nur Gruppen-Admins können diese Gruppe bearbeiten.'), { statusCode: 403 });
    }
    const nextTitle = title !== undefined && title ? title : conv.title;
    const nextColor = avatarColor || conv.avatar_color || '#38bdf8';
    await this.q(`UPDATE conversations SET title = $2, avatar_color = $3 WHERE id = $1`, [conversationId, nextTitle, nextColor]);
    return { id: conversationId, title: nextTitle, avatar_color: nextColor };
  }

  async addGroupMembers(actorId, conversationId, userIds = [], { isSiteAdmin = false, keyVersion = 0, keyEnvelopes = null } = {}) {
    const convRows = await this.q(
      `SELECT id, is_group, created_by, COALESCE(current_key_version, 0) AS current_key_version FROM conversations WHERE id = $1 LIMIT 1`,
      [conversationId]
    );
    if (convRows.length === 0 || !convRows[0].is_group) {
      throw Object.assign(new Error('Gruppe nicht gefunden.'), { statusCode: 404 });
    }
    const conv = convRows[0];
    const parts = await this.q(`SELECT user_id, role FROM conversation_participants WHERE conversation_id = $1`, [conversationId]);
    const actorPart = parts.find((p) => p.user_id === actorId);
    const isGroupAdmin = Boolean(actorPart && (actorPart.role === 'ADMIN' || conv.created_by === actorId));
    if (!isGroupAdmin && !isSiteAdmin) {
      throw Object.assign(new Error('Nur Gruppen-Admins können Mitglieder hinzufügen.'), { statusCode: 403 });
    }
    const existingSet = new Set(parts.map((p) => p.user_id));
    const toAdd = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))].filter((uid) => uid && !existingSet.has(uid));
    if (existingSet.size + toAdd.length > 50) {
      throw Object.assign(new Error('Eine Gruppe kann maximal 50 Mitglieder haben.'), { statusCode: 400 });
    }

    const added = [];
    for (const uid of toAdd) {
      const u = await this.getUserById(uid);
      if (!u || u.is_suspended) continue;
      if (u.allow_dms === 'NONE') {
        throw Object.assign(new Error(`@${u.username} erlaubt keine Gruppeneinladungen.`), { statusCode: 403 });
      }
      if (await this.isBlockedBetween(actorId, uid)) {
        throw Object.assign(new Error(`@${u.username} kann wegen einer Blockierung nicht hinzugefügt werden.`), { statusCode: 403 });
      }
      await this.q(
        `INSERT INTO conversation_participants (conversation_id, user_id, role)
         VALUES ($1, $2, 'MEMBER')
         ON CONFLICT (conversation_id, user_id) DO NOTHING`,
        [conversationId, uid]
      );
      added.push(uid);
    }
    if (keyEnvelopes && added.length > 0) {
      const ver = Number(keyVersion || conv.current_key_version || 1);
      await this.upsertKeyEnvelopes(conversationId, ver, keyEnvelopes, [...existingSet, ...added]);
    }
    return { added };
  }

  async removeGroupMember(actorId, conversationId, targetUserId, { isSiteAdmin = false } = {}) {
    const convRows = await this.q(`SELECT id, is_group, created_by FROM conversations WHERE id = $1 LIMIT 1`, [conversationId]);
    if (convRows.length === 0 || !convRows[0].is_group) {
      throw Object.assign(new Error('Gruppe nicht gefunden.'), { statusCode: 404 });
    }
    const conv = convRows[0];
    const parts = await this.q(`SELECT user_id, role FROM conversation_participants WHERE conversation_id = $1 ORDER BY joined_at ASC`, [conversationId]);
    const actorPart = parts.find((p) => p.user_id === actorId);
    const isSelf = actorId === targetUserId;
    const isGroupAdmin = Boolean(actorPart && (actorPart.role === 'ADMIN' || conv.created_by === actorId));
    if (!isSelf && !isGroupAdmin && !isSiteAdmin) {
      throw Object.assign(new Error('Keine Berechtigung, dieses Mitglied zu entfernen.'), { statusCode: 403 });
    }
    if (!parts.some((p) => p.user_id === targetUserId)) {
      throw Object.assign(new Error('Nutzer ist kein Mitglied dieser Gruppe.'), { statusCode: 404 });
    }

    await this.q(
      `DELETE FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, targetUserId]
    );
    await this.q(
      `DELETE FROM conversation_key_envelopes WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, targetUserId]
    );
    const remaining = parts.filter((p) => p.user_id !== targetUserId);
    if (remaining.length === 0) {
      await this.q(`DELETE FROM conversations WHERE id = $1`, [conversationId]);
      return { ok: true, deleted_group: true };
    }
    if (!remaining.some((p) => p.role === 'ADMIN')) {
      const nextAdmin = remaining[0].user_id;
      await this.q(
        `UPDATE conversation_participants SET role = 'ADMIN' WHERE conversation_id = $1 AND user_id = $2`,
        [conversationId, nextAdmin]
      );
      await this.q(`UPDATE conversations SET created_by = $2 WHERE id = $1`, [conversationId, nextAdmin]);
    }
    return { ok: true, deleted_group: false };
  }

  async markConversationRead(userId, conversationId) {
    await this.q(
      `UPDATE conversation_participants SET last_read_at = NOW() WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId]
    );
    await this.q(
      `UPDATE messages SET read_at = NOW() WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL`,
      [conversationId, userId]
    );
  }

  async setConversationMuted(userId, conversationId, muted) {
    await this.q(
      `UPDATE conversation_participants SET is_muted = $3 WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId, Boolean(muted)]
    );
  }

  async deleteConversationForUser(userId, conversationId, { isSiteAdmin = false, mode = 'auto' } = {}) {
    const convRows = await this.q(`SELECT id, is_group, created_by FROM conversations WHERE id = $1 LIMIT 1`, [conversationId]);
    if (convRows.length === 0) return { ok: true, deleted: true };
    const conv = convRows[0];
    const parts = await this.q(`SELECT user_id, role FROM conversation_participants WHERE conversation_id = $1`, [conversationId]);
    const myPart = parts.find((p) => p.user_id === userId);
    if (!myPart && !isSiteAdmin) {
      throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
    }

    if (!conv.is_group) {
      // Echtes Hard-Delete fuer 1:1-Chats: entfernt Konversation & ALLE Nachrichten dauerhaft!
      await this.q(`DELETE FROM conversations WHERE id = $1`, [conversationId]);
      return { ok: true, deleted: true };
    }

    const isGroupAdmin = Boolean(myPart && (myPart.role === 'ADMIN' || conv.created_by === userId));
    if (mode === 'delete_all' && (isGroupAdmin || isSiteAdmin)) {
      await this.q(`DELETE FROM conversations WHERE id = $1`, [conversationId]);
      return { ok: true, deleted: true };
    }
    return this.removeGroupMember(userId, conversationId, userId, { isSiteAdmin });
  }

  async deleteMessage(userId, messageId, { isSiteAdmin = false } = {}) {
    const rows = await this.q(
      `SELECT m.id, m.conversation_id, m.sender_id, c.is_group, c.created_by
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       WHERE m.id = $1
       LIMIT 1`,
      [messageId]
    );
    if (rows.length === 0) {
      throw Object.assign(new Error('Nachricht nicht gefunden.'), { statusCode: 404 });
    }
    const msg = rows[0];
    let allowed = msg.sender_id === userId || isSiteAdmin;
    if (!allowed && msg.is_group) {
      const p = await this.q(
        `SELECT role FROM conversation_participants WHERE conversation_id = $1 AND user_id = $2 LIMIT 1`,
        [msg.conversation_id, userId]
      );
      if (p.length > 0 && (p[0].role === 'ADMIN' || msg.created_by === userId)) allowed = true;
    }
    if (!allowed) {
      throw Object.assign(new Error('Du darfst nur deine eigenen Nachrichten löschen.'), { statusCode: 403 });
    }
    await this.q(`DELETE FROM messages WHERE id = $1`, [messageId]);
    return { ok: true, id: messageId, conversation_id: msg.conversation_id };
  }

  async blockUser(userId, targetId) {
    await this.q(
      `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT (blocker_id, blocked_id) DO NOTHING`,
      [userId, targetId]
    );
    await this.q(
      `DELETE FROM user_follows
       WHERE (follower_id = $1 AND following_id = $2)
          OR (follower_id = $2 AND following_id = $1)`,
      [userId, targetId]
    );
  }

  async toggleFollowUser(followerId, targetUserId) {
    if (!targetUserId || followerId === targetUserId) {
      throw Object.assign(new Error('Du kannst dir nicht selbst folgen.'), { statusCode: 400 });
    }
    if (await this.isBlockedBetween(followerId, targetUserId)) {
      throw Object.assign(new Error('Folgen nicht möglich: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
    }
    const target = await this.getUserById(targetUserId);
    if (!target || target.is_suspended) {
      throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    }

    const existing = await this.q(
      `SELECT 1 FROM user_follows WHERE follower_id = $1 AND following_id = $2 LIMIT 1`,
      [followerId, targetUserId]
    );

    let following = false;
    if (existing.length > 0) {
      await this.q(`DELETE FROM user_follows WHERE follower_id = $1 AND following_id = $2`, [followerId, targetUserId]);
      following = false;
    } else {
      await this.q(
        `INSERT INTO user_follows (follower_id, following_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [followerId, targetUserId]
      );
      following = true;
    }

    const [counts] = await this.q(
      `SELECT
         (SELECT COUNT(*)::int FROM user_follows WHERE following_id = $1) AS follower_count,
         (SELECT COUNT(*)::int FROM user_follows WHERE follower_id = $1) AS following_count`,
      [targetUserId]
    );
    return {
      following,
      target_user_id: targetUserId,
      follower_count: Number(counts?.follower_count || 0),
      following_count: Number(counts?.following_count || 0)
    };
  }

  async unblockUser(userId, targetId) {
    await this.q(`DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2`, [userId, targetId]);
  }

  async muteUser(userId, targetId) {
    await this.q(
      `INSERT INTO user_mutes (muter_id, muted_id) VALUES ($1, $2) ON CONFLICT (muter_id, muted_id) DO NOTHING`,
      [userId, targetId]
    );
  }

  async unmuteUser(userId, targetId) {
    await this.q(`DELETE FROM user_mutes WHERE muter_id = $1 AND muted_id = $2`, [userId, targetId]);
  }

  async createReport(
    reporterId,
    { targetType, artworkId, reportedUserId, commentId, targetUrl, reporterContact, goodFaithConfirmed = true, reason, details }
  ) {
    const id = randomId('rep');
    const [row] = await this.q(
      `INSERT INTO reports (
         id, target_type, artwork_id, reported_user_id, comment_id, reporter_id,
         target_url, reporter_contact, good_faith_confirmed, reason, details, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'OPEN')
       RETURNING id, target_type, artwork_id, reported_user_id, comment_id, reporter_id,
                 target_url, reason, details, status, created_at`,
      [
        id,
        targetType,
        artworkId || null,
        reportedUserId || null,
        commentId || null,
        reporterId || null,
        targetUrl || '',
        reporterContact || '',
        Boolean(goodFaithConfirmed),
        reason,
        details || ''
      ]
    );
    return row;
  }

  async listModerationReports() {
    const rows = await this.q(
      `SELECT r.id, r.target_type, r.artwork_id, r.reported_user_id, r.comment_id, r.reporter_id,
              r.target_url, r.reporter_contact, r.good_faith_confirmed, r.reason, r.details,
              r.status, r.resolution_note, r.resolved_at, r.created_at,
              a.title AS artwork_title, a.thumbnail_url AS artwork_thumbnail_url,
              c.content AS comment_content,
              ru.username AS reported_username,
              rep.username AS reporter_username
       FROM reports r
       LEFT JOIN artworks a ON a.id = r.artwork_id
       LEFT JOIN comments c ON c.id = r.comment_id
       LEFT JOIN users ru ON ru.id = r.reported_user_id
       LEFT JOIN users rep ON rep.id = r.reporter_id
       ORDER BY (r.status = 'OPEN') DESC, r.created_at DESC
       LIMIT 100`
    );
    return rows.map((r) => ({
      id: r.id,
      target_type: r.target_type,
      artwork_id: r.artwork_id || null,
      artwork_title: r.artwork_title || null,
      artwork_thumbnail_url: r.artwork_thumbnail_url || null,
      comment_id: r.comment_id || null,
      comment_content: r.comment_content || null,
      reported_user_id: r.reported_user_id || null,
      reported_username: r.reported_username || null,
      reporter_id: r.reporter_id || null,
      reporter_username: r.reporter_username || null,
      target_url: r.target_url || '',
      reporter_contact: r.reporter_contact || '',
      good_faith_confirmed: Boolean(r.good_faith_confirmed),
      reason: r.reason,
      details: r.details || '',
      status: r.status,
      resolution_note: r.resolution_note || '',
      resolved_at: toIsoTs(r.resolved_at),
      created_at: toIsoTs(r.created_at)
    }));
  }

  async resolveModerationReport(moderatorId, reportId, { status = 'RESOLVED', action = 'NONE', resolutionNote = '' }) {
    const rows = await this.q(
      `SELECT id, target_type, artwork_id, comment_id, reported_user_id FROM reports WHERE id = $1 LIMIT 1`,
      [reportId]
    );
    if (rows.length === 0) throw Object.assign(new Error('Meldung nicht gefunden.'), { statusCode: 404 });
    const rep = rows[0];

    let deletedMediaUrls = [];
    if (action === 'DELETE_ARTWORK' && rep.artwork_id) {
      const del = await this.deleteArtwork(moderatorId, rep.artwork_id, { forceModerator: true }).catch(() => null);
      if (del?.deletedMediaUrls) deletedMediaUrls = del.deletedMediaUrls;
    } else if (action === 'DELETE_COMMENT' && rep.comment_id) {
      await this.deleteComment(moderatorId, rep.comment_id, { forceModerator: true }).catch(() => null);
    } else if (action === 'SUSPEND_USER' && rep.reported_user_id && rep.reported_user_id !== moderatorId) {
      await this.adminUpdateUser(rep.reported_user_id, {
        isSuspended: true,
        suspensionReason: resolutionNote || 'Verstoß gegen Community-Regeln / AGB'
      });
    }

    const nextStatus = status === 'REVIEWED' ? 'REVIEWED' : 'RESOLVED';
    const [updated] = await this.q(
      `UPDATE reports
       SET status = $2,
           resolution_note = $3,
           resolved_at = NOW(),
           resolved_by = $4
       WHERE id = $1
       RETURNING id, status, resolution_note, resolved_at`,
      [reportId, nextStatus, resolutionNote || '', moderatorId]
    );
    return { report: updated, deletedMediaUrls };
  }

  async getAdminOverview() {
    const [statsRows, usersRows, artworksRows, commentsRows, reports, storeSubsRows, extraHallsRows, activeChatInvites] = await Promise.all([
      this.q(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_users,
          (SELECT COUNT(*)::int FROM users WHERE COALESCE(is_suspended, FALSE) = TRUE) AS suspended_users,
          (SELECT COUNT(*)::int FROM artworks) AS total_artworks,
          (SELECT COUNT(*)::int FROM spots) AS total_spots,
          (SELECT COUNT(*)::int FROM comments) AS total_comments,
          (SELECT COUNT(*)::int FROM messages) AS total_messages,
          (SELECT COUNT(*)::int FROM reports WHERE status = 'OPEN') AS open_reports,
          (SELECT COUNT(*)::int FROM reports) AS total_reports,
          (SELECT COUNT(*)::int FROM stores) AS total_stores
      `),
      this.q(`
        SELECT u.id, u.username, u.bio, u.avatar_color, u.avatar_text, u.avatar_initials,
               u.role, u.allow_dms, COALESCE(u.is_suspended, FALSE) AS is_suspended,
               COALESCE(u.suspension_reason, '') AS suspension_reason, u.suspended_at,
               u.chat_invited_by, u.chat_verified_at,
               COALESCE(u.chat_revoked, FALSE) AS chat_revoked,
               COALESCE(u.chat_revoked_reason, '') AS chat_revoked_reason,
               inv.username AS chat_invited_by_username,
               u.terms_version, u.terms_accepted_at, u.created_at,
               (SELECT COUNT(*)::int FROM artworks a WHERE a.uploader_id = u.id) AS artwork_count,
               (SELECT COUNT(*)::int FROM artworks a WHERE a.uploader_id = u.id AND COALESCE(a.anonymous_upload, FALSE) = FALSE) AS public_upload_count,
               (SELECT COUNT(*)::int FROM comments c WHERE c.user_id = u.id) AS comment_count,
               (SELECT COUNT(*)::int FROM ratings rt WHERE rt.user_id = u.id) AS rating_count,
               (SELECT COUNT(*)::int FROM user_follows uf WHERE uf.following_id = u.id) AS follower_count,
               (SELECT COUNT(*)::int FROM reports r WHERE r.reported_user_id = u.id) AS times_reported
        FROM users u
        LEFT JOIN users inv ON inv.id = u.chat_invited_by
        ORDER BY u.created_at DESC
        LIMIT 500
      `),
      this.q(`
        SELECT a.id, a.title, a.description, a.status, a.style, a.surface, a.tags, a.train_meta,
               a.image_url, a.thumbnail_url, a.captured_at, a.created_at,
               a.anonymous_upload, a.comments_disabled, a.rating_avg, a.rating_count,
               a.uploader_id, u.username AS uploader_username,
               a.artist_id, ar.name AS artist_name,
               a.spot_id, s.address_label AS spot_label, s.district AS spot_district,
               a.transit_line_id, t.code AS transit_code, t.city AS transit_city,
               (SELECT COUNT(*)::int FROM comments c WHERE c.artwork_id = a.id) AS comment_count
        FROM artworks a
        LEFT JOIN users u ON u.id = a.uploader_id
        LEFT JOIN artists ar ON ar.id = a.artist_id
        LEFT JOIN spots s ON s.id = a.spot_id
        LEFT JOIN transit_lines t ON t.id = a.transit_line_id
        ORDER BY a.created_at DESC
        LIMIT 500
      `),
      this.q(`
        SELECT c.id, c.artwork_id, c.user_id, c.content, c.created_at,
               u.username, a.title AS artwork_title
        FROM comments c
        LEFT JOIN users u ON u.id = c.user_id
        LEFT JOIN artworks a ON a.id = c.artwork_id
        ORDER BY c.created_at DESC
        LIMIT 300
      `),
      this.listModerationReports(),
      this.q(
        `SELECT ss.*, u.username AS submitter_username
         FROM store_submissions ss
         LEFT JOIN users u ON u.id = ss.submitted_by
         ORDER BY CASE WHEN ss.status = 'PENDING' THEN 0 ELSE 1 END, ss.created_at DESC
         LIMIT 200`
      ).catch(() => []),
      this.q(`SELECT id FROM halls`).catch(() => []),
      this.listActiveChatInvites()
    ]);

    const baseHallIds = new Set(VERIFIED_HALLS.map((h) => h.id));
    const totalHalls = VERIFIED_HALLS.length + extraHallsRows.filter((h) => h && !baseHallIds.has(h.id)).length;
    const storeSubs = storeSubsRows.map((s) => {
      const k = String(s.kind || 'STORE').toUpperCase();
      return {
        ...s,
        kind: k === 'HOF' ? 'HOF' : k === 'FEATURE' ? 'FEATURE' : 'STORE',
        lat: s.lat !== null && s.lat !== undefined ? Number(s.lat) : null,
        lng: s.lng !== null && s.lng !== undefined ? Number(s.lng) : null,
        brands: Array.isArray(s.brands) ? s.brands : [],
        created_at: toIsoTs(s.created_at),
        reviewed_at: toIsoTs(s.reviewed_at)
      };
    });

    const baseStats = statsRows[0] || {
      total_users: 0,
      suspended_users: 0,
      total_artworks: 0,
      total_spots: 0,
      total_comments: 0,
      total_messages: 0,
      open_reports: 0,
      total_reports: 0,
      total_stores: 0
    };

    return {
      stats: {
        ...baseStats,
        pending_store_submissions: storeSubs.filter((s) => s.status === 'PENDING').length,
        total_halls: totalHalls,
        active_chat_invites: activeChatInvites.length
      },
      users: usersRows.map((u) => {
        const trust = evaluateChatTrust(u, {
          public_uploads: Number(u.public_upload_count || 0),
          comments: Number(u.comment_count || 0),
          ratings: Number(u.rating_count || 0),
          followers: Number(u.follower_count || 0),
          invites_used: 0
        });
        return {
          id: u.id,
          username: u.username,
          bio: u.bio || '',
          avatar_color: u.avatar_color,
          avatar_text: u.avatar_text,
          avatar_initials: u.avatar_initials,
          role: u.role,
          allow_dms: u.allow_dms,
          is_suspended: Boolean(u.is_suspended),
          suspension_reason: u.suspension_reason || '',
          suspended_at: toIsoTs(u.suspended_at),
          chat_trusted: trust.trusted,
          chat_trust_reason: trust.reason,
          chat_revoked: Boolean(u.chat_revoked),
          chat_invited_by_username: u.chat_invited_by_username || null,
          terms_version: u.terms_version || '',
          terms_accepted_at: toIsoTs(u.terms_accepted_at),
          created_at: toIsoTs(u.created_at),
          artwork_count: Number(u.artwork_count || 0),
          comment_count: Number(u.comment_count || 0),
          times_reported: Number(u.times_reported || 0)
        };
      }),
      artworks: artworksRows.map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description || '',
        status: a.status,
        style: a.style,
        surface: a.surface,
        tags: Array.isArray(a.tags) ? a.tags : [],
        train_meta: a.train_meta || null,
        image_url: a.image_url,
        thumbnail_url: a.thumbnail_url,
        captured_at: toIsoDate(a.captured_at),
        created_at: toIsoTs(a.created_at),
        anonymous_upload: Boolean(a.anonymous_upload),
        comments_disabled: Boolean(a.comments_disabled),
        rating_avg: Number(a.rating_avg || 0),
        rating_count: Number(a.rating_count || 0),
        uploader_id: a.uploader_id || null,
        uploader_username: a.uploader_username || null,
        artist_id: a.artist_id || null,
        artist_name: a.artist_name || '',
        spot_id: a.spot_id || null,
        spot_label: a.spot_label || null,
        spot_district: a.spot_district || '',
        transit_line_id: a.transit_line_id || null,
        transit_code: a.transit_code || null,
        transit_city: a.transit_city || '',
        comment_count: Number(a.comment_count || 0)
      })),
      comments: commentsRows.map((c) => ({
        id: c.id,
        artwork_id: c.artwork_id,
        artwork_title: c.artwork_title || '',
        user_id: c.user_id,
        username: c.username || 'nutzer',
        content: c.content,
        created_at: toIsoTs(c.created_at)
      })),
      reports,
      store_submissions: storeSubs,
      chat_invites: activeChatInvites
    };
  }

  async createStoreSubmission(submitterId, input) {
    const rawKind = String(input.kind || 'STORE').toUpperCase();
    const kind = rawKind === 'HOF' ? 'HOF' : rawKind === 'FEATURE' ? 'FEATURE' : 'STORE';
    const id = randomId(kind === 'HOF' ? 'hofsub' : kind === 'FEATURE' ? 'ftsub' : 'stsub');
    const [row] = await this.q(
      `INSERT INTO store_submissions (id, kind, name, city, address, lat, lng, hours, brands, description, contact_info, submitted_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        id,
        kind,
        input.name,
        input.city,
        input.address,
        Number.isFinite(input.lat) ? input.lat : null,
        Number.isFinite(input.lng) ? input.lng : null,
        input.hours || '',
        Array.isArray(input.brands) ? input.brands : [],
        input.description || '',
        input.contactInfo || '',
        submitterId || null
      ]
    );
    return { ...row, created_at: toIsoTs(row.created_at) };
  }

  async reviewStoreSubmission(reviewerId, submissionId, { decision, lat, lng, reviewNote = '' }) {
    const rows = await this.q(`SELECT * FROM store_submissions WHERE id = $1 LIMIT 1`, [submissionId]);
    const sub = rows[0];
    if (!sub) throw Object.assign(new Error('Vorschlag nicht gefunden.'), { statusCode: 404 });
    if (sub.status !== 'PENDING') {
      throw Object.assign(new Error('Dieser Vorschlag wurde bereits bearbeitet.'), { statusCode: 409 });
    }
    const rawKind = String(sub.kind || 'STORE').toUpperCase();
    const kind = rawKind === 'HOF' ? 'HOF' : rawKind === 'FEATURE' ? 'FEATURE' : 'STORE';
    let createdStore = null;
    let createdHall = null;
    if (decision === 'APPROVE') {
      if (kind === 'FEATURE') {
        await this.q(
          `UPDATE store_submissions SET status = 'APPROVED', review_note = $2, reviewed_by = $3, reviewed_at = NOW() WHERE id = $1`,
          [submissionId, reviewNote || 'Als Feature-Idee übernommen / geplant', reviewerId]
        );
      } else {
        const finalLat = Number.isFinite(lat) ? lat : Number(sub.lat);
        const finalLng = Number.isFinite(lng) ? lng : Number(sub.lng);
        if (!Number.isFinite(finalLat) || !Number.isFinite(finalLng) || finalLat < -90 || finalLat > 90 || finalLng < -180 || finalLng > 180) {
          throw Object.assign(new Error('Zum Freigeben auf der Karte sind gültige Koordinaten erforderlich.'), { statusCode: 400 });
        }
        if (kind === 'HOF') {
          const hallId = randomId('hof');
          const rulesText =
            (Array.isArray(sub.brands) && sub.brands.length > 0 ? sub.brands.join(' · ') + ' — ' : '') +
            'Bitte immer aktuelle Beschilderung & Wandgrenzen vor Ort prüfen und leere Dosen mitnehmen.';
          const [hl] = await this.q(
            `INSERT INTO halls (id, name, city, address, lat, lng, surface, rules, description)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [
              hallId,
              sub.name,
              sub.city,
              sub.address,
              finalLat,
              finalLng,
              sub.hours || 'Freigegebene Wandfläche',
              rulesText,
              sub.description || 'Von der Community eingereichte und geprüfte legale Hall of Fame.'
            ]
          );
          createdHall = hl;
          await this.q(
            `UPDATE store_submissions SET status = 'APPROVED', lat = $2, lng = $3, review_note = $4, approved_hall_id = $5, reviewed_by = $6, reviewed_at = NOW() WHERE id = $1`,
            [submissionId, finalLat, finalLng, reviewNote || '', hallId, reviewerId]
          );
        } else {
          const storeId = randomId('store');
          const brands = Array.isArray(sub.brands) && sub.brands.length > 0 ? sub.brands : ['Lokaler Graffiti- & Kunstbedarf'];
          const [st] = await this.q(
            `INSERT INTO stores (id, name, city, address, lat, lng, hours, brands, description)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [
              storeId,
              sub.name,
              sub.city,
              sub.address,
              finalLat,
              finalLng,
              sub.hours || 'Öffnungszeiten vor Ort erfragen',
              brands,
              sub.description || 'Von der Community eingereichter und geprüfter lokaler Shop.'
            ]
          );
          createdStore = st;
          await this.q(
            `UPDATE store_submissions SET status = 'APPROVED', lat = $2, lng = $3, review_note = $4, approved_store_id = $5, reviewed_by = $6, reviewed_at = NOW() WHERE id = $1`,
            [submissionId, finalLat, finalLng, reviewNote || '', storeId, reviewerId]
          );
        }
      }
    } else {
      await this.q(
        `UPDATE store_submissions SET status = 'REJECTED', review_note = $2, reviewed_by = $3, reviewed_at = NOW() WHERE id = $1`,
        [submissionId, reviewNote || '', reviewerId]
      );
    }
    const [updated] = await this.q(`SELECT * FROM store_submissions WHERE id = $1 LIMIT 1`, [submissionId]);
    return { submission: updated, store: createdStore, hall: createdHall };
  }

  async adminUpdateUser(targetUserId, { role, isSuspended, suspensionReason, chatTrusted, actorId = null }) {
    const target = await this.getUserById(targetUserId);
    if (!target) throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });

    const nextRole = role && ['USER', 'MODERATOR', 'ADMIN'].includes(role) ? role : target.role;
    const nextSuspended = isSuspended !== undefined ? Boolean(isSuspended) : Boolean(target.is_suspended);
    const nextReason =
      isSuspended === false
        ? ''
        : suspensionReason !== undefined
          ? String(suspensionReason)
          : target.suspension_reason || '';

    const [updated] = await this.q(
      `UPDATE users
       SET role = $2,
           is_suspended = $3,
           suspension_reason = $4,
           suspended_at = CASE WHEN $3 = TRUE THEN COALESCE(suspended_at, NOW()) ELSE NULL END
       WHERE id = $1
       RETURNING id, username, role, is_suspended, suspension_reason, suspended_at`,
      [targetUserId, nextRole, nextSuspended, nextReason]
    );

    if (chatTrusted !== undefined) {
      if (chatTrusted) {
        await this.q(
          `UPDATE users SET chat_revoked = FALSE, chat_revoked_reason = '', chat_verified_at = COALESCE(chat_verified_at, NOW()), chat_invited_by = COALESCE(chat_invited_by, $2) WHERE id = $1`,
          [targetUserId, actorId]
        );
      } else {
        await this.q(
          `UPDATE users SET chat_revoked = TRUE, chat_revoked_reason = 'Durch Moderation gesperrt' WHERE id = $1`,
          [targetUserId]
        );
      }
    }

    if (nextSuspended) {
      await this.q(`DELETE FROM sessions WHERE user_id = $1`, [targetUserId]);
    }
    return updated;
  }

  async adminDeleteUserUploads(targetUserId) {
    const ownArtworks = await this.q(
      `SELECT id, spot_id, image_url, thumbnail_url FROM artworks WHERE uploader_id = $1`,
      [targetUserId]
    );
    const deletedMediaUrls = [];
    const affectedSpotIds = new Set();
    for (const aw of ownArtworks) {
      if (aw.image_url) deletedMediaUrls.push(aw.image_url);
      if (aw.thumbnail_url && aw.thumbnail_url !== aw.image_url) deletedMediaUrls.push(aw.thumbnail_url);
      if (aw.spot_id) affectedSpotIds.add(aw.spot_id);
    }
    if (ownArtworks.length > 0) {
      await this.q(`DELETE FROM artworks WHERE uploader_id = $1`, [targetUserId]);
      for (const spotId of affectedSpotIds) {
        const rem = await this.q(`SELECT 1 FROM artworks WHERE spot_id = $1 LIMIT 1`, [spotId]);
        if (rem.length === 0) await this.q(`DELETE FROM spots WHERE id = $1`, [spotId]);
      }
    }
    return { ok: true, deletedCount: ownArtworks.length, deletedMediaUrls };
  }

  async adminSetArtworkStatus(artworkId, status) {
    const rows = await this.q(
      `UPDATE artworks SET status = $2 WHERE id = $1 RETURNING ${ARTWORK_COLUMNS}`,
      [artworkId, status]
    );
    if (rows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    await this.q(`UPDATE status_requests SET state = 'APPROVED' WHERE artwork_id = $1 AND state = 'PENDING'`, [artworkId]);
    return formatArtworkRow(rows[0], null);
  }

  async adminUpdateArtwork(artworkId, patch = {}) {
    const existingRows = await this.q(`SELECT ${ARTWORK_COLUMNS} FROM artworks WHERE id = $1 LIMIT 1`, [artworkId]);
    if (existingRows.length === 0) {
      throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    }
    const cur = existingRows[0];

    let nextArtistId = cur.artist_id || null;
    if (patch.artistName !== undefined) {
      const cleanedArtist = String(patch.artistName || '').trim();
      if (!cleanedArtist) {
        nextArtistId = null;
      } else {
        const lower = cleanedArtist.toLowerCase();
        const found = await this.q(`SELECT id FROM artists WHERE name_lower = $1 LIMIT 1`, [lower]);
        if (found.length > 0) {
          nextArtistId = found[0].id;
        } else {
          nextArtistId = randomId('art');
          await this.q(
            `INSERT INTO artists (id, name, name_lower, crew, linked_user_id, bio) VALUES ($1, $2, $3, NULL, NULL, '')`,
            [nextArtistId, cleanedArtist, lower]
          );
        }
      }
    }

    let nextTrainMeta = cur.train_meta || null;
    if (cur.transit_line_id && (patch.rollingStock !== undefined || patch.trainFormat !== undefined || patch.sightingStation !== undefined)) {
      const base = cur.train_meta && typeof cur.train_meta === 'object' ? { ...cur.train_meta } : {};
      if (patch.rollingStock !== undefined) base.rolling_stock = patch.rollingStock;
      if (patch.trainFormat !== undefined) base.format = patch.trainFormat;
      if (patch.sightingStation !== undefined) base.sighting_station = patch.sightingStation;
      nextTrainMeta = base;
    }

    const nextTitle = patch.title !== undefined && patch.title ? patch.title : cur.title;
    const nextDescription = patch.description !== undefined ? patch.description : cur.description || '';
    const nextStyle = patch.style !== undefined && patch.style ? patch.style : cur.style;
    const nextSurface = patch.surface !== undefined && patch.surface ? patch.surface : cur.surface;
    const nextStatus = patch.status !== undefined && patch.status ? patch.status : cur.status;
    const nextCapturedAt = patch.capturedAt !== undefined && patch.capturedAt ? patch.capturedAt : toIsoDate(cur.captured_at);
    const nextTags = patch.tags !== undefined ? patch.tags : Array.isArray(cur.tags) ? cur.tags : [];
    const nextCommentsDisabled = patch.commentsDisabled !== undefined ? Boolean(patch.commentsDisabled) : Boolean(cur.comments_disabled);
    const nextAnonymousUpload = patch.anonymousUpload !== undefined ? Boolean(patch.anonymousUpload) : Boolean(cur.anonymous_upload);

    const [updated] = await this.q(
      `UPDATE artworks
       SET title = $2,
           description = $3,
           style = $4,
           surface = $5,
           status = $6,
           captured_at = $7,
           artist_id = $8,
           tags = $9::jsonb,
           train_meta = $10::jsonb,
           comments_disabled = $11,
           anonymous_upload = $12
       WHERE id = $1
       RETURNING ${ARTWORK_COLUMNS}`,
      [
        artworkId,
        nextTitle,
        nextDescription,
        nextStyle,
        nextSurface,
        nextStatus,
        nextCapturedAt,
        nextArtistId,
        JSON.stringify(nextTags),
        nextTrainMeta ? JSON.stringify(nextTrainMeta) : null,
        nextCommentsDisabled,
        nextAnonymousUpload
      ]
    );

    if (cur.spot_id && (patch.spotAddressLabel !== undefined || patch.spotDistrict !== undefined)) {
      const spRows = await this.q(`SELECT address_label, district FROM spots WHERE id = $1 LIMIT 1`, [cur.spot_id]);
      if (spRows.length > 0) {
        const nextLabel = patch.spotAddressLabel !== undefined && patch.spotAddressLabel ? patch.spotAddressLabel : spRows[0].address_label;
        const nextDistrict = patch.spotDistrict !== undefined ? patch.spotDistrict : spRows[0].district || '';
        await this.q(`UPDATE spots SET address_label = $2, district = $3 WHERE id = $1`, [cur.spot_id, nextLabel, nextDistrict]);
      }
    }

    if (patch.status && patch.status !== cur.status) {
      await this.q(`UPDATE status_requests SET state = 'APPROVED' WHERE artwork_id = $1 AND state = 'PENDING'`, [artworkId]);
    }

    return formatArtworkRow(updated, null);
  }
}
