/**
 * SPRAYMAP — Local Development File Store (Clean Start, 1:1 API-compatible mit PostgresStore)
 * Aktiv, wenn lokal via `npm start` ohne PostgreSQL gestartet wird.
 * Enthält KEINE Demo-User oder Fake-Chats — nur die 14 echten Graffiti-Shops!
 */
import fs from 'node:fs';
import path from 'node:path';
import { VERIFIED_STORES } from '../stores-data.mjs';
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

function createCleanLocalData() {
  return {
    schema_version: 2,
    users: [],
    sessions: [],
    artists: [],
    spots: [],
    transit_lines: [],
    stores: structuredClone(VERIFIED_STORES),
    halls: structuredClone(VERIFIED_HALLS),
    artworks: [],
    ratings: [],
    comments: [],
    status_requests: [],
    saved_artworks: [],
    conversations: [],
    messages: [],
    muted_conversations: [],
    deleted_conversations: [],
    user_blocks: [],
    user_mutes: [],
    user_follows: [],
    reports: [],
    chat_invites: [],
    store_submissions: []
  };
}

function formatArtworkForViewer(aw, viewerId) {
  const isOwner = Boolean(viewerId && aw.uploader_id && aw.uploader_id === viewerId);
  const maskAnonymous = Boolean(aw.anonymous_upload) && !isOwner;
  return {
    ...aw,
    uploader_id: maskAnonymous ? null : aw.uploader_id,
    is_mine: isOwner
  };
}

export class LocalFileStore {
  constructor() {
    this.dbPath = path.join(process.cwd(), 'data', 'local-dev-db.json');
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.data = this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
        if (parsed && parsed.schema_version === 2 && Array.isArray(parsed.users)) {
          // Seed-Shops aktuell halten + freigegebene Community-Shops dauerhaft bewahren
          const baseIds = new Set(VERIFIED_STORES.map((s) => s.id));
          const customStores = Array.isArray(parsed.stores)
            ? parsed.stores.filter((s) => s && s.id && !baseIds.has(s.id))
            : [];
          parsed.stores = [...structuredClone(VERIFIED_STORES), ...customStores];
          const baseHallIds = new Set(VERIFIED_HALLS.map((h) => h.id));
          const customHalls = Array.isArray(parsed.halls)
            ? parsed.halls.filter(
                (h) => h && h.id && !baseHallIds.has(h.id) && (h.is_custom === true || /^hof_[0-9a-f]{12}$/.test(h.id))
              )
            : [];
          parsed.halls = [...structuredClone(VERIFIED_HALLS), ...customHalls];
          parsed.store_submissions = Array.isArray(parsed.store_submissions) ? parsed.store_submissions : [];
          return parsed;
        }
      }
    } catch (_) {}
    const fresh = createCleanLocalData();
    this.save(fresh);
    return fresh;
  }

  save(data = this.data) {
    const tmpPath = `${this.dbPath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  isBlockedBetweenSync(userA, userB) {
    if (!userA || !userB || userA === userB) return false;
    return this.data.user_blocks.some(
      (b) =>
        (b.blocker_id === userA && b.blocked_id === userB) ||
        (b.blocker_id === userB && b.blocked_id === userA)
    );
  }

  async getUserBySessionTokenHash(tokenHash) {
    const now = Date.now();
    this.data.sessions = this.data.sessions.filter((s) => new Date(s.expires_at).getTime() > now);
    const sess = this.data.sessions.find((s) => s.token_hash === tokenHash);
    if (!sess) return null;
    const u = this.data.users.find((x) => x.id === sess.user_id) || null;
    if (!u || u.is_suspended) return null;
    return u;
  }

  async createSession(userId, tokenHash, expiresAtIso) {
    this.data.sessions.push({
      token_hash: tokenHash,
      user_id: userId,
      created_at: new Date().toISOString(),
      expires_at: expiresAtIso
    });
    this.save();
  }

  async deleteSession(tokenHash) {
    this.data.sessions = this.data.sessions.filter((s) => s.token_hash !== tokenHash);
    this.save();
  }

  async deleteOtherSessions(userId, keepTokenHash = null) {
    this.data.sessions = this.data.sessions.filter(
      (s) => s.user_id !== userId || (keepTokenHash && s.token_hash === keepTokenHash)
    );
    this.save();
  }

  async consumeRateLimit(bucketKey, maxCount, windowMs) {
    this.rateBuckets = this.rateBuckets || new Map();
    const now = Date.now();
    if (this.rateBuckets.size > 500) {
      for (const [k, v] of this.rateBuckets.entries()) {
        if (!v || v.resetAt <= now) this.rateBuckets.delete(k);
      }
    }
    const key = String(bucketKey).slice(0, 120);
    const cur = this.rateBuckets.get(key);
    if (!cur || cur.resetAt <= now) {
      this.rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return 1 <= maxCount;
    }
    cur.count += 1;
    return cur.count <= maxCount;
  }

  async getUserByUsernameLower(lower) {
    return this.data.users.find((u) => u.username_lower === lower) || null;
  }

  async getUserById(id) {
    return this.data.users.find((u) => u.id === id) || null;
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
    const user = {
      id: randomId('usr'),
      username,
      username_lower: usernameLower,
      password_hash: passwordHash,
      bio: bio || '',
      avatar_color: avatarColor,
      avatar_text: avatarText,
      avatar_initials: avatarInitials,
      role: 'USER',
      allow_dms: 'ALL',
      public_key: publicKey || null,
      encrypted_private_key: encryptedPrivateKey || null,
      is_suspended: false,
      suspension_reason: '',
      suspended_at: null,
      terms_accepted_at: new Date().toISOString(),
      terms_version: termsVersion,
      chat_invited_by: null,
      chat_verified_at: null,
      chat_revoked: false,
      chat_revoked_reason: '',
      created_at: new Date().toISOString()
    };
    this.data.users.unshift(user);
    this.save();
    return user;
  }

  async updateUserProfile(userId, { bio, avatarColor, avatarText, allowDms, passwordHash, publicKey, encryptedPrivateKey }) {
    const u = this.data.users.find((x) => x.id === userId);
    if (!u) return null;
    if (bio !== undefined) u.bio = bio;
    if (avatarColor !== undefined) u.avatar_color = avatarColor;
    if (avatarText !== undefined) u.avatar_text = avatarText;
    if (allowDms !== undefined) u.allow_dms = allowDms;
    if (passwordHash !== undefined) u.password_hash = passwordHash;
    if (publicKey !== undefined) u.public_key = publicKey;
    if (encryptedPrivateKey !== undefined) u.encrypted_private_key = encryptedPrivateKey;
    this.save();
    return u;
  }

  async deleteUserAccount(userId, { deleteUploads = true } = {}) {
    const deletedMediaUrls = [];
    const ratedArtworkIds = new Set(
      this.data.ratings.filter((r) => r.user_id === userId).map((r) => r.artwork_id)
    );
    if (deleteUploads) {
      const ownArtworks = this.data.artworks.filter((a) => a.uploader_id === userId);
      const affectedSpotIds = new Set();
      for (const aw of ownArtworks) {
        if (aw.image_url) deletedMediaUrls.push(aw.image_url);
        if (aw.thumbnail_url && aw.thumbnail_url !== aw.image_url) deletedMediaUrls.push(aw.thumbnail_url);
        if (aw.spot_id) affectedSpotIds.add(aw.spot_id);
      }
      const ownIds = new Set(ownArtworks.map((a) => a.id));
      this.data.artworks = this.data.artworks.filter((a) => a.uploader_id !== userId);
      this.data.ratings = this.data.ratings.filter((r) => !ownIds.has(r.artwork_id));
      this.data.comments = this.data.comments.filter((c) => !ownIds.has(c.artwork_id));
      this.data.saved_artworks = this.data.saved_artworks.filter((s) => !ownIds.has(s.artwork_id));
      this.data.status_requests = this.data.status_requests.filter((sr) => !ownIds.has(sr.artwork_id));
      for (const spotId of affectedSpotIds) {
        if (!this.data.artworks.some((a) => a.spot_id === spotId)) {
          this.data.spots = this.data.spots.filter((s) => s.id !== spotId);
        }
      }
    } else {
      this.data.artworks.forEach((a) => {
        if (a.uploader_id === userId) {
          a.uploader_id = null;
          a.anonymous_upload = true;
        }
      });
    }
    this.data.users = this.data.users.filter((u) => u.id !== userId);
    this.data.sessions = this.data.sessions.filter((s) => s.user_id !== userId);
    this.data.artists.forEach((a) => {
      if (a.linked_user_id === userId) a.linked_user_id = null;
    });
    this.data.ratings = this.data.ratings.filter((r) => r.user_id !== userId);
    for (const awId of ratedArtworkIds) {
      const aw = this.data.artworks.find((a) => a.id === awId);
      if (!aw) continue;
      const list = this.data.ratings.filter((r) => r.artwork_id === awId);
      aw.rating_count = list.length;
      aw.rating_avg = list.length ? Math.round((list.reduce((s, r) => s + r.score, 0) / list.length) * 10) / 10 : 0;
    }
    this.data.comments = this.data.comments.filter((c) => c.user_id !== userId);
    this.data.saved_artworks = this.data.saved_artworks.filter((s) => s.user_id !== userId);
    this.data.user_blocks = this.data.user_blocks.filter((b) => b.blocker_id !== userId && b.blocked_id !== userId);
    this.data.user_mutes = this.data.user_mutes.filter((m) => m.muter_id !== userId && m.muted_id !== userId);
    this.data.user_follows = (this.data.user_follows || []).filter((f) => f.follower_id !== userId && f.following_id !== userId);
    this.data.muted_conversations = this.data.muted_conversations.filter((m) => m.user_id !== userId);
    this.data.deleted_conversations = (this.data.deleted_conversations || []).filter((d) => d.user_id !== userId);
    // DSGVO Art. 17: Personenbezogene Kontaktdaten in Einreichungen & Meldungen anonymisieren
    for (const sub of this.data.store_submissions || []) {
      if (sub.submitted_by === userId) {
        sub.submitted_by = null;
        sub.contact_info = '';
      }
    }
    for (const rep of this.data.reports || []) {
      if (rep.reporter_id === userId) {
        rep.reporter_id = null;
        rep.reporter_contact = '';
      }
      if (rep.reported_user_id === userId) {
        rep.reported_user_id = null;
      }
    }
    // 1:1-Chats hart löschen; aus Gruppen sauber austreten, damit die Gruppe für andere Mitglieder erhalten bleibt!
    const keptConvs = [];
    for (const c of this.data.conversations) {
      if (!c.participant_ids.includes(userId)) {
        keptConvs.push(c);
        continue;
      }
      if (!c.is_group) continue; // 1:1-DM vollständig entfernen
      c.participant_ids = c.participant_ids.filter((id) => id !== userId);
      const curAdmins = Array.isArray(c.admin_ids) ? c.admin_ids : c.created_by ? [c.created_by] : [];
      c.admin_ids = curAdmins.filter((id) => id !== userId);
      if (c.key_envelopes) {
        for (const byUser of Object.values(c.key_envelopes)) {
          if (byUser && userId in byUser) delete byUser[userId];
        }
      }
      if (c.participant_ids.length === 0) continue;
      if (c.admin_ids.length === 0) {
        c.admin_ids = [c.participant_ids[0]];
        c.created_by = c.participant_ids[0];
      }
      keptConvs.push(c);
    }
    this.data.conversations = keptConvs;
    const validConvIds = new Set(this.data.conversations.map((c) => c.id));
    this.data.messages = this.data.messages.filter((m) => validConvIds.has(m.conversation_id) && m.sender_id !== userId);
    this.save();
    return { ok: true, deletedMediaUrls };
  }

  async exportUserData(userId) {
    const user = this.data.users.find((u) => u.id === userId);
    const safeAccount = user
      ? {
          id: user.id,
          username: user.username,
          bio: user.bio,
          avatar_color: user.avatar_color,
          role: user.role,
          allow_dms: user.allow_dms,
          public_key: user.public_key || null,
          encrypted_private_key: user.encrypted_private_key || null,
          is_suspended: Boolean(user.is_suspended),
          suspension_reason: user.suspension_reason || '',
          suspended_at: user.suspended_at || null,
          chat_invited_by: user.chat_invited_by || null,
          chat_verified_at: user.chat_verified_at || null,
          chat_revoked: Boolean(user.chat_revoked),
          chat_revoked_reason: user.chat_revoked_reason || '',
          terms_accepted_at: user.terms_accepted_at || null,
          terms_version: user.terms_version || '',
          created_at: user.created_at
        }
      : null;
    const userConvs = this.data.conversations.filter((c) => c.participant_ids.includes(userId));
    const keyEnvelopes = [];
    for (const c of userConvs) {
      for (const [ver, byUser] of Object.entries(c.key_envelopes || {})) {
        if (byUser && byUser[userId]) {
          keyEnvelopes.push({ conversation_id: c.id, key_version: Number(ver), wrapped_key: byUser[userId] });
        }
      }
    }
    const activeChatInvites = user?.role === 'ADMIN' ? await this.listActiveChatInvites() : [];
    return {
      exported_at: new Date().toISOString(),
      legal_basis: 'Art. 15 & Art. 20 DSGVO (Selbstauskunft & Datenübertragbarkeit)',
      account: safeAccount,
      linked_artist: this.data.artists.find((a) => a.linked_user_id === userId) || null,
      artworks: this.data.artworks.filter((a) => a.uploader_id === userId).map((a) => formatArtworkForViewer(a, userId)),
      created_spots: this.data.spots.filter((s) => s.created_by === userId),
      comments: this.data.comments.filter((c) => c.user_id === userId),
      ratings: this.data.ratings.filter((r) => r.user_id === userId),
      saved_artworks: this.data.saved_artworks.filter((s) => s.user_id === userId),
      status_requests: this.data.status_requests.filter((sr) => sr.requester_id === userId),
      following: (this.data.user_follows || []).filter((f) => f.follower_id === userId),
      followers: (this.data.user_follows || []).filter((f) => f.following_id === userId),
      blocked_users: this.data.user_blocks.filter((b) => b.blocker_id === userId),
      muted_users: this.data.user_mutes.filter((m) => m.muter_id === userId),
      store_submissions: (this.data.store_submissions || []).filter((s) => s.submitted_by === userId),
      reports: this.data.reports.filter((r) => r.reporter_id === userId),
      conversations: userConvs.map((c) => ({
        conversation_id: c.id,
        is_group: Boolean(c.is_group),
        title: c.title || '',
        current_key_version: Number(c.current_key_version || 0),
        last_read_at: (c.last_read_by && c.last_read_by[userId]) || null,
        created_at: c.created_at
      })),
      conversation_key_envelopes: keyEnvelopes,
      sent_messages: this.data.messages.filter((m) => m.sender_id === userId),
      sessions: this.data.sessions
        .filter((s) => s.user_id === userId)
        .map((s) => ({ created_at: s.created_at, expires_at: s.expires_at })),
      ...(user?.role === 'ADMIN' ? { active_chat_invites: activeChatInvites } : {})
    };
  }

  evaluateUserChatTrustSync(user) {
    if (!user) return evaluateChatTrust(null);
    const uid = user.id;
    const publicUploads = this.data.artworks.filter((a) => a.uploader_id === uid && !a.anonymous_upload).length;
    const comments = this.data.comments.filter((c) => c.user_id === uid).length;
    const ratings = this.data.ratings.filter((r) => r.user_id === uid).length;
    const followers = (this.data.user_follows || []).filter((f) => f.following_id === uid).length;
    const nowMs = Date.now();
    const invites = this.data.chat_invites || [];
    const activeCodeCount = invites.filter(
      (inv) => inv.created_by === uid && (inv.used_by || Date.parse(inv.expires_at) > nowMs)
    ).length;
    const directVouchCount = this.data.users.filter(
      (other) => other.id !== uid && other.chat_invited_by === uid && !invites.some((inv) => inv.used_by === other.id)
    ).length;
    return evaluateChatTrust(user, {
      public_uploads: publicUploads,
      comments,
      ratings,
      followers,
      invites_used: activeCodeCount + directVouchCount
    });
  }

  async getUserChatTrust(userId) {
    const u = this.data.users.find((x) => x.id === userId) || null;
    return this.evaluateUserChatTrustSync(u);
  }

  pruneExpiredChatInvitesSync() {
    const list = this.data.chat_invites || [];
    const nowMs = Date.now();
    const cleaned = list.filter((inv) => inv && !inv.used_by && Date.parse(inv.expires_at) > nowMs);
    if (cleaned.length !== list.length) {
      this.data.chat_invites = cleaned;
      this.save();
    }
    return cleaned;
  }

  async listActiveChatInvites() {
    const active = this.pruneExpiredChatInvitesSync();
    return active.map((inv) => {
      const creator = this.data.users.find((u) => u.id === inv.created_by);
      return {
        code: inv.code,
        created_by: inv.created_by,
        created_by_username: creator ? creator.username : 'Admin',
        created_at: inv.created_at,
        expires_at: inv.expires_at
      };
    });
  }

  async createChatInvite(creatorId, { ttlDays = CHAT_TRUST_CONFIG.INVITE_TTL_DAYS } = {}) {
    const creator = this.data.users.find((x) => x.id === creatorId);
    if (!creator || creator.role !== 'ADMIN') {
      throw Object.assign(new Error('Nur Admins können Chat-Einladungscodes erstellen.'), { statusCode: 403 });
    }
    this.pruneExpiredChatInvitesSync();
    this.data.chat_invites = this.data.chat_invites || [];
    let code = generateInviteCode();
    while (this.data.chat_invites.some((i) => i.code === code)) code = generateInviteCode();
    const safeTtl = Math.max(1, Math.min(90, Math.round(Number(ttlDays) || CHAT_TRUST_CONFIG.INVITE_TTL_DAYS)));
    const now = new Date();
    const exp = new Date(now.getTime() + safeTtl * 86400000);
    const invite = {
      code,
      created_by: creatorId,
      created_at: now.toISOString(),
      expires_at: exp.toISOString()
    };
    this.data.chat_invites.unshift(invite);
    this.save();
    return {
      ...invite,
      created_by_username: creator.username
    };
  }

  async deleteChatInvite(rawCode) {
    const code = normalizeInviteCode(rawCode);
    if (!code) throw Object.assign(new Error('Ungültiger Einladungscode.'), { statusCode: 400 });
    this.data.chat_invites = this.data.chat_invites || [];
    const idx = this.data.chat_invites.findIndex((i) => i.code === code);
    if (idx < 0) {
      throw Object.assign(new Error('Einladungscode nicht gefunden oder bereits gelöscht.'), { statusCode: 404 });
    }
    this.data.chat_invites.splice(idx, 1);
    this.save();
    return { deleted_code: code };
  }

  async redeemChatInvite(userId, rawCode) {
    const code = normalizeInviteCode(rawCode);
    if (!code) throw Object.assign(new Error('Ungültiger Einladungscode.'), { statusCode: 400 });
    const user = this.data.users.find((x) => x.id === userId);
    if (!user) throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    if (user.chat_revoked || user.is_suspended) {
      throw Object.assign(new Error('Dein Chat-Zugang wurde administrativ gesperrt und kann nicht per Code freigeschaltet werden.'), { statusCode: 403 });
    }
    const currentTrust = this.evaluateUserChatTrustSync(user);
    if (currentTrust.trusted) {
      throw Object.assign(new Error('Dein E2EE-Chat ist bereits freigeschaltet — der Code wurde nicht verbraucht.'), { statusCode: 400 });
    }
    this.pruneExpiredChatInvitesSync();
    this.data.chat_invites = this.data.chat_invites || [];
    const idx = this.data.chat_invites.findIndex((i) => i.code === code);
    if (idx < 0) {
      throw Object.assign(new Error('Einladungscode ungültig, bereits eingelöst oder abgelaufen.'), { statusCode: 404 });
    }
    // Einmal-Verbrauch: Code sofort und endgültig entfernen
    const [inv] = this.data.chat_invites.splice(idx, 1);
    user.chat_invited_by = inv.created_by;
    user.chat_verified_at = new Date().toISOString();
    user.chat_revoked = false;
    user.chat_revoked_reason = '';
    this.save();
    return { redeemed_code: inv.code, trust: this.evaluateUserChatTrustSync(user) };
  }

  async getBootstrapState(viewerId = null) {
    const rawCurrent = viewerId ? this.data.users.find((u) => u.id === viewerId) || null : null;
    const currentTrust = rawCurrent ? this.evaluateUserChatTrustSync(rawCurrent) : null;
    const currentUser = sanitizeOwnUser(rawCurrent, { chatTrust: currentTrust });

    let safety = { blocked_ids: [], blocked_by_ids: [], muted_ids: [] };
    let conversations = [];
    let messages = [];
    let statusRequests = [];
    let savedArtworks = [];
    let mutedConversationIds = [];
    let reports = [];

    if (currentUser) {
      safety = {
        blocked_ids: this.data.user_blocks.filter((b) => b.blocker_id === currentUser.id).map((b) => b.blocked_id),
        blocked_by_ids: this.data.user_blocks.filter((b) => b.blocked_id === currentUser.id).map((b) => b.blocker_id),
        muted_ids: this.data.user_mutes.filter((m) => m.muter_id === currentUser.id).map((m) => m.muted_id)
      };

      const deletedSet = new Set(
        (this.data.deleted_conversations || [])
          .filter((dc) => dc.user_id === currentUser.id)
          .map((dc) => dc.conversation_id)
      );

      conversations = this.data.conversations
        .filter((c) => c.participant_ids.includes(currentUser.id) && !deletedSet.has(c.id))
        .map((c) => {
          const envs = {};
          for (const [ver, byUser] of Object.entries(c.key_envelopes || {})) {
            if (byUser && byUser[currentUser.id]) envs[ver] = byUser[currentUser.id];
          }
          return {
            id: c.id,
            is_group: Boolean(c.is_group),
            title: c.title || '',
            avatar_color: c.avatar_color || '#38bdf8',
            created_by: c.created_by || null,
            current_key_version: Number(c.current_key_version || 0),
            my_key_envelopes: envs,
            participant_ids: c.participant_ids,
            admin_ids: Array.isArray(c.admin_ids) ? c.admin_ids : c.created_by ? [c.created_by] : [],
            my_last_read_at: (c.last_read_by && c.last_read_by[currentUser.id]) || null,
            created_at: c.created_at
          };
        });
      const convIdSet = new Set(conversations.map((c) => c.id));
      messages = this.data.messages
        .filter((m) => convIdSet.has(m.conversation_id))
        .map((m) => ({
          ...m,
          is_encrypted: Boolean(m.is_encrypted),
          key_version: Number(m.key_version || 0)
        }));

      mutedConversationIds = this.data.muted_conversations
        .filter((mc) => mc.user_id === currentUser.id)
        .map((mc) => mc.conversation_id);

      savedArtworks = this.data.saved_artworks.filter((s) => s.user_id === currentUser.id);
      statusRequests = this.data.status_requests.filter((sr) => {
        if (sr.state !== 'PENDING') return false;
        const aw = this.data.artworks.find((a) => a.id === sr.artwork_id);
        return (aw && aw.uploader_id === currentUser.id) || sr.requester_id === currentUser.id;
      });
      reports = this.data.reports.filter((r) => r.reporter_id === currentUser.id);
    }

    const blockedSet = new Set([...safety.blocked_ids, ...safety.blocked_by_ids]);
    // Anonyme Uploads NICHT nach blockedSet filtern (schließt De-Anonymisierungs-Oracle!)
    const artworks = this.data.artworks
      .filter((a) => !a.uploader_id || a.anonymous_upload || a.uploader_id === viewerId || !blockedSet.has(a.uploader_id))
      .map((a) => formatArtworkForViewer(a, viewerId));

    const defaultStyles = ['Train', 'Wildstyle', 'Piece', 'Throw-up', 'Mural', 'Stencil', 'Tag'];
    const styles = [...new Set([...defaultStyles, ...artworks.map((a) => a.style).filter(Boolean)])];
    const defaultSurfaces = ['Betonwand', 'Hall of Fame', 'Hausfassade', 'Brücke', 'Stromkasten', 'Zug / S-Bahn', 'Sonstige'];
    const surfaces = [...new Set([...defaultSurfaces, ...artworks.map((a) => a.surface).filter(Boolean)])];
    const statuses = ['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED'];

    const viewerIsMod = Boolean(currentUser && (currentUser.role === 'MODERATOR' || currentUser.role === 'ADMIN'));
    const myChatInvites = currentUser && currentUser.role === 'ADMIN' ? await this.listActiveChatInvites() : [];
    return {
      currentUser,
      users: this.data.users
        .filter((u) => !u.is_suspended)
        .map((u) => sanitizePublicUser(u, { includeRole: viewerIsMod, chatTrust: this.evaluateUserChatTrustSync(u) })),
      artists: this.data.artists,
      spots: this.data.spots,
      transit_lines: this.data.transit_lines,
      stores: this.data.stores,
      halls: this.data.halls || structuredClone(VERIFIED_HALLS),
      artworks,
      ratings: viewerId ? this.data.ratings.filter((r) => r.user_id === viewerId) : [],
      comments: this.data.comments.filter((c) => !blockedSet.has(c.user_id)),
      conversations,
      messages,
      status_requests: statusRequests,
      reports,
      saved_artworks: savedArtworks,
      follows: (this.data.user_follows || []).filter((f) => !blockedSet.has(f.follower_id) && !blockedSet.has(f.following_id)),
      muted_conversation_ids: mutedConversationIds,
      my_chat_invites: myChatInvites,
      moderation_open_count:
        currentUser && (currentUser.role === 'MODERATOR' || currentUser.role === 'ADMIN')
          ? this.data.reports.filter((r) => r.status === 'OPEN').length +
            (this.data.store_submissions || []).filter((s) => s.status === 'PENDING').length
          : 0,
      safety,
      facets: { styles, surfaces, statuses }
    };
  }

  async findNearbySpots(lat, lng, radiusM = 15) {
    return this.data.spots
      .map((spot) => {
        const dist = distanceMeters(lat, lng, spot.lat, spot.lng);
        const spotArtworks = this.data.artworks
          .filter((a) => a.spot_id === spot.id)
          .sort((a, b) => b.captured_at.localeCompare(a.captured_at));
        const latest = spotArtworks.find((a) => a.status === 'ACTIVE') || spotArtworks[0] || null;
        return {
          spot,
          distance_m: Math.round(dist * 10) / 10,
          artwork_count: spotArtworks.length,
          latest_artwork: latest ? formatArtworkForViewer(latest, null) : null
        };
      })
      .filter((m) => m.distance_m <= radiusM)
      .sort((a, b) => a.distance_m - b.distance_m);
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
          (l.city && l.city.toLowerCase().includes(term)) ||
          l.operator.toLowerCase().includes(term)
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
          (h.description || '').toLowerCase().includes(term) ||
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
    let spotId = null;
    let transitLineId = null;
    let trainMeta = null;

    if (input.targetType === 'TRANSIT') {
      let line = this.data.transit_lines.find((l) => l.id === input.transitLineId);
      if (!line && input.osmLine && input.osmLine.id) {
        line = {
          id: String(input.osmLine.id),
          city: String(input.osmLine.city || ''),
          code: String(input.osmLine.code || 'S/U'),
          name: String(input.osmLine.name || 'ÖPNV-Linie'),
          operator: String(input.osmLine.operator || 'ÖPNV'),
          color: String(input.osmLine.color || '#0091ff'),
          description: String(input.osmLine.description || ''),
          stations: Array.isArray(input.osmLine.stations) ? input.osmLine.stations.slice(0, 30) : [],
          coordinates: Array.isArray(input.osmLine.coordinates) ? input.osmLine.coordinates.slice(0, 200) : []
        };
        this.data.transit_lines.push(line);
      }
      if (!line) throw Object.assign(new Error('Bitte eine gültige S-Bahn- oder U-Bahn-Linie wählen.'), { statusCode: 400 });
      transitLineId = line.id;
      trainMeta = {
        rolling_stock: input.rollingStock || 'S-/U-Bahn',
        format: input.trainFormat || 'Panel Piece',
        sighting_station: input.sightingStation || ''
      };
    } else {
      spotId = input.spotId && this.data.spots.some((s) => s.id === input.spotId) ? input.spotId : null;
      if (!spotId) {
        if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng) || input.lat < -90 || input.lat > 90 || input.lng < -180 || input.lng > 180) {
          throw Object.assign(new Error('Bitte einen gültigen Standort auf der Karte auswählen.'), { statusCode: 400 });
        }
        spotId = randomId('spot');
        this.data.spots.unshift({
          id: spotId,
          lat: Math.round(input.lat * 100000) / 100000,
          lng: Math.round(input.lng * 100000) / 100000,
          address_label: input.addressLabel,
          district: input.district,
          description: input.spotDescription || '',
          created_by: userId,
          created_at: new Date().toISOString().slice(0, 10)
        });
      } else if (input.markPreviousOverpainted) {
        for (const aw of this.data.artworks) {
          if (aw.spot_id !== spotId || aw.status !== 'ACTIVE') continue;
          if (input.actorIsModerator || aw.uploader_id === userId) {
            aw.status = 'OVERPAINTED';
          } else {
            const existsReq = this.data.status_requests.some(
              (sr) => sr.artwork_id === aw.id && sr.state === 'PENDING' && sr.proposed_status === 'OVERPAINTED'
            );
            if (!existsReq) {
              this.data.status_requests.unshift({
                id: randomId('sreq'),
                artwork_id: aw.id,
                requester_id: userId,
                proposed_status: 'OVERPAINTED',
                reason: 'Neues Foto an diesem Spot hochgeladen',
                state: 'PENDING',
                created_at: new Date().toISOString()
              });
            }
          }
        }
      }
    }

    let artistId = null;
    const isOwnArt = Boolean(input.isOwnArtwork) && !input.anonymousUpload;
    if (isOwnArt) {
      let linked = this.data.artists.find((ar) => ar.linked_user_id === userId);
      if (!linked) {
        const uploader = this.data.users.find((u) => u.id === userId);
        const name = input.artistName || (uploader ? uploader.username : 'WRITER');
        linked = {
          id: randomId('art'),
          name,
          crew: input.crew || null,
          linked_user_id: userId,
          bio: ''
        };
        this.data.artists.push(linked);
      }
      artistId = linked.id;
    } else if (input.artistName) {
      let existing = this.data.artists.find((ar) => ar.name.toLowerCase() === input.artistName.toLowerCase());
      if (!existing) {
        existing = {
          id: randomId('art'),
          name: input.artistName,
          crew: input.crew || null,
          linked_user_id: null,
          bio: ''
        };
        this.data.artists.push(existing);
      }
      artistId = existing.id;
    }

    const newAw = {
      id: randomId('aw'),
      uploader_id: userId,
      spot_id: spotId,
      transit_line_id: transitLineId,
      train_meta: trainMeta,
      artist_id: artistId,
      image_url: input.imageUrl,
      thumbnail_url: input.thumbnailUrl || input.imageUrl,
      title: input.title,
      description: input.description || '',
      captured_at: input.capturedAt,
      created_at: new Date().toISOString(),
      status: input.targetType === 'TRANSIT' ? 'ROLLING' : input.status || 'ACTIVE',
      style: input.targetType === 'TRANSIT' ? 'Train' : input.style || 'Wildstyle',
      surface: input.targetType === 'TRANSIT' ? 'Zug / S-Bahn' : input.surface || 'Betonwand',
      tags: input.tags || [],
      rating_avg: 0,
      rating_count: 0,
      exif_stripped: true,
      panorama_confirmed: true,
      no_persons_confirmed: true,
      anonymous_upload: Boolean(input.anonymousUpload),
      comments_disabled: Boolean(input.commentsDisabled)
    };
    this.data.artworks.unshift(newAw);
    this.save();
    return formatArtworkForViewer(newAw, userId);
  }

  async deleteArtwork(userId, artworkId, { forceModerator = false } = {}) {
    const aw = this.data.artworks.find((a) => a.id === artworkId);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (!forceModerator && aw.uploader_id !== userId) {
      throw Object.assign(new Error('Nur der Uploader kann dieses Werk löschen.'), { statusCode: 403 });
    }
    const deletedMediaUrls = [aw.image_url];
    if (aw.thumbnail_url && aw.thumbnail_url !== aw.image_url) deletedMediaUrls.push(aw.thumbnail_url);
    this.data.artworks = this.data.artworks.filter((a) => a.id !== artworkId);
    this.data.ratings = this.data.ratings.filter((r) => r.artwork_id !== artworkId);
    this.data.comments = this.data.comments.filter((c) => c.artwork_id !== artworkId);
    this.data.saved_artworks = this.data.saved_artworks.filter((s) => s.artwork_id !== artworkId);
    this.data.status_requests = this.data.status_requests.filter((sr) => sr.artwork_id !== artworkId);
    if (aw.spot_id && !this.data.artworks.some((a) => a.spot_id === aw.spot_id)) {
      this.data.spots = this.data.spots.filter((s) => s.id !== aw.spot_id);
    }
    this.save();
    return { ok: true, deletedMediaUrls };
  }

  async deleteComment(userId, commentId, { forceModerator = false } = {}) {
    const cmt = this.data.comments.find((c) => c.id === commentId);
    if (!cmt) throw Object.assign(new Error('Kommentar nicht gefunden.'), { statusCode: 404 });
    if (!forceModerator && cmt.user_id !== userId) {
      throw Object.assign(new Error('Nur der Verfasser oder die Moderation kann diesen Kommentar löschen.'), { statusCode: 403 });
    }
    // Rekursiv alle verschachtelten Antworten mitlöschen (analog Postgres ON DELETE CASCADE)
    const toRemove = new Set([commentId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of this.data.comments) {
        if (c.parent_comment_id && toRemove.has(c.parent_comment_id) && !toRemove.has(c.id)) {
          toRemove.add(c.id);
          grew = true;
        }
      }
    }
    this.data.comments = this.data.comments.filter((c) => !toRemove.has(c.id));
    this.save();
    return { ok: true };
  }

  async updateArtworkStatus(userId, artworkId, { status, reason }) {
    const aw = this.data.artworks.find((a) => a.id === artworkId);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });

    if (aw.uploader_id === userId) {
      aw.status = status;
      for (const sr of this.data.status_requests) {
        if (sr.artwork_id === artworkId && sr.state === 'PENDING') sr.state = 'APPROVED';
      }
      this.save();
      return { statusCode: 200, pending_approval: false, artwork: formatArtworkForViewer(aw, userId) };
    }

    const existing = this.data.status_requests.find(
      (sr) => sr.artwork_id === artworkId && sr.state === 'PENDING' && sr.proposed_status === status
    );
    if (existing) {
      return { statusCode: 200, pending_approval: true, status_request: existing };
    }

    const reqObj = {
      id: randomId('sreq'),
      artwork_id: artworkId,
      requester_id: userId,
      proposed_status: status,
      reason: reason || 'Status-Änderung vorgeschlagen',
      state: 'PENDING',
      created_at: new Date().toISOString()
    };
    this.data.status_requests.unshift(reqObj);
    this.save();
    return { statusCode: 202, pending_approval: true, status_request: reqObj };
  }

  async resolveStatusRequest(userId, requestId, action) {
    const sr = this.data.status_requests.find((r) => r.id === requestId);
    if (!sr) throw Object.assign(new Error('Änderungsvorschlag nicht gefunden.'), { statusCode: 404 });
    if (sr.state !== 'PENDING') {
      throw Object.assign(new Error('Dieser Änderungsvorschlag wurde bereits bearbeitet.'), { statusCode: 409 });
    }
    const aw = this.data.artworks.find((a) => a.id === sr.artwork_id);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (aw.uploader_id !== userId) {
      throw Object.assign(new Error('Nur der ursprüngliche Uploader kann diese Status-Änderung freigeben.'), { statusCode: 403 });
    }
    sr.state = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    if (action === 'APPROVE') aw.status = sr.proposed_status;
    this.save();
    return { status_request: sr, artwork: formatArtworkForViewer(aw, userId) };
  }

  async rateArtwork(userId, artworkId, score) {
    const aw = this.data.artworks.find((a) => a.id === artworkId);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    const existing = this.data.ratings.find((r) => r.user_id === userId && r.artwork_id === artworkId);
    if (existing) {
      existing.score = score;
      existing.created_at = new Date().toISOString().slice(0, 10);
    } else {
      this.data.ratings.push({
        user_id: userId,
        artwork_id: artworkId,
        score,
        created_at: new Date().toISOString().slice(0, 10)
      });
    }
    const list = this.data.ratings.filter((r) => r.artwork_id === artworkId);
    aw.rating_count = list.length;
    aw.rating_avg = list.length ? Math.round((list.reduce((s, r) => s + r.score, 0) / list.length) * 10) / 10 : 0;
    this.save();
    return formatArtworkForViewer(aw, userId);
  }

  async addComment(userId, artworkId, { parentCommentId, content }) {
    const aw = this.data.artworks.find((a) => a.id === artworkId);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (aw.comments_disabled) {
      throw Object.assign(new Error('Kommentare sind für dieses Werk deaktiviert.'), { statusCode: 403 });
    }
    // Bei anonymen Uploads KEINE Block-Prüfung gegen uploader_id (schließt De-Anonymisierungs-Oracle!)
    if (!aw.anonymous_upload && aw.uploader_id && this.isBlockedBetweenSync(userId, aw.uploader_id)) {
      throw Object.assign(new Error('Interaktion durch Blockierung gesperrt.'), { statusCode: 403 });
    }
    let validParentId = null;
    if (parentCommentId) {
      const parent = this.data.comments.find((c) => c.id === parentCommentId && c.artwork_id === artworkId);
      if (!parent) {
        throw Object.assign(new Error('Eltern-Kommentar nicht gefunden oder gehört nicht zu diesem Werk.'), { statusCode: 400 });
      }
      validParentId = parent.id;
    }
    const cmt = {
      id: randomId('cmt'),
      artwork_id: artworkId,
      user_id: userId,
      parent_comment_id: validParentId,
      content,
      created_at: new Date().toISOString()
    };
    this.data.comments.push(cmt);
    this.save();
    return cmt;
  }

  async toggleSaveArtwork(userId, { artworkId, listName, forceSave, remove }) {
    const idx = this.data.saved_artworks.findIndex((s) => s.user_id === userId && s.artwork_id === artworkId);
    if (idx >= 0 && (remove || (!forceSave && this.data.saved_artworks[idx].list_name === listName))) {
      this.data.saved_artworks.splice(idx, 1);
      this.save();
      return { saved: false, list_name: listName };
    }
    if (remove) return { saved: false, list_name: listName };
    if (!this.data.artworks.some((a) => a.id === artworkId)) {
      throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    }
    if (idx >= 0) {
      this.data.saved_artworks[idx].list_name = listName;
    } else {
      this.data.saved_artworks.unshift({
        user_id: userId,
        artwork_id: artworkId,
        list_name: listName,
        created_at: new Date().toISOString()
      });
    }
    this.save();
    return { saved: true, list_name: listName };
  }

  upsertKeyEnvelopesSync(conv, keyVersion, keyEnvelopes, allowedUserIds = null) {
    if (!conv || !keyEnvelopes || typeof keyEnvelopes !== 'object' || !keyVersion) return 0;
    const allowedSet = allowedUserIds ? new Set(allowedUserIds) : null;
    conv.key_envelopes = conv.key_envelopes || {};
    const vKey = String(keyVersion);
    conv.key_envelopes[vKey] = conv.key_envelopes[vKey] || {};
    let stored = 0;
    for (const [uid, wrapped] of Object.entries(keyEnvelopes)) {
      if (!uid || !wrapped) continue;
      if (allowedSet && !allowedSet.has(uid)) continue;
      // Unveraenderlich: bestehende Schluesselpakete koennen niemals ueberschrieben werden!
      if (conv.key_envelopes[vKey][uid]) continue;
      conv.key_envelopes[vKey][uid] = wrapped;
      stored++;
    }
    if (stored > 0) {
      conv.current_key_version = Math.max(Number(conv.current_key_version || 0), Number(keyVersion));
    }
    return stored;
  }

  async ensureDirectConversation(senderId, targetId, { keyEnvelopes = null } = {}) {
    if (!targetId || targetId === senderId) {
      throw Object.assign(new Error('Gültiger Empfänger erforderlich.'), { statusCode: 400 });
    }
    if (this.isBlockedBetweenSync(senderId, targetId)) {
      throw Object.assign(new Error('Chat blockiert: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
    }
    const targetUser = this.data.users.find((u) => u.id === targetId && !u.is_suspended);
    if (!targetUser) throw Object.assign(new Error('Empfänger nicht gefunden.'), { statusCode: 404 });
    if (targetUser.allow_dms === 'NONE') {
      throw Object.assign(new Error(`@${targetUser.username} hat Direktnachrichten deaktiviert.`), { statusCode: 403 });
    }

    let conv = this.data.conversations.find(
      (c) => !c.is_group && c.participant_ids.length === 2 && c.participant_ids.includes(senderId) && c.participant_ids.includes(targetId)
    );
    if (!conv) {
      conv = {
        id: randomId('conv'),
        is_group: false,
        title: '',
        avatar_color: '#38bdf8',
        created_by: null,
        current_key_version: 0,
        key_envelopes: {},
        participant_ids: [senderId, targetId],
        admin_ids: [],
        last_read_by: { [senderId]: new Date().toISOString() },
        created_at: new Date().toISOString()
      };
      this.data.conversations.push(conv);
    } else {
      this.data.deleted_conversations = (this.data.deleted_conversations || []).filter((dc) => dc.conversation_id !== conv.id);
    }
    if (Number(conv.current_key_version || 0) === 0 && keyEnvelopes && keyEnvelopes[senderId] && keyEnvelopes[targetId]) {
      this.upsertKeyEnvelopesSync(conv, 1, keyEnvelopes, [senderId, targetId]);
    }
    this.save();
    const myKeyEnvelopes = {};
    for (const [ver, byUser] of Object.entries(conv.key_envelopes || {})) {
      if (byUser && byUser[senderId]) myKeyEnvelopes[ver] = byUser[senderId];
    }
    return {
      conversation_id: conv.id,
      current_key_version: Number(conv.current_key_version || 0),
      my_key_envelopes: myKeyEnvelopes
    };
  }

  async setConversationKeys(actorId, conversationId, { keyVersion, keyEnvelopes, isSiteAdmin = false }) {
    const conv = this.data.conversations.find((c) => c.id === conversationId);
    if (!conv) throw Object.assign(new Error('Chat nicht gefunden.'), { statusCode: 404 });
    if (!conv.participant_ids.includes(actorId) && !isSiteAdmin) {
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
    const adminIds = Array.isArray(conv.admin_ids) ? conv.admin_ids : conv.created_by ? [conv.created_by] : [];
    if (conv.is_group && curVer > 0) {
      if (!adminIds.includes(actorId) && !isSiteAdmin) {
        throw Object.assign(new Error('Nur Gruppen-Admins können den Gruppenschlüssel rotieren.'), { statusCode: 403 });
      }
    }
    const stored = this.upsertKeyEnvelopesSync(conv, ver, keyEnvelopes, conv.participant_ids);
    if (stored === 0) {
      throw Object.assign(new Error('Mindestens ein gültiges Schlüssel-Paket für aktive Teilnehmer erforderlich.'), { statusCode: 400 });
    }
    this.save();
    return { conversation_id: conv.id, current_key_version: Number(conv.current_key_version || ver) };
  }

  async sendMessage(senderId, { recipientId, conversationId, body, sharedArtworkId, isEncrypted = false, keyVersion = 0 }) {
    let targetId = recipientId || null;
    let convId = conversationId || null;
    let convObj = null;

    if (sharedArtworkId && !this.data.artworks.some((a) => a.id === sharedArtworkId)) {
      throw Object.assign(new Error('Geteiltes Werk nicht gefunden.'), { statusCode: 404 });
    }

    if (convId) {
      convObj = this.data.conversations.find((c) => c.id === convId);
      if (!convObj) {
        throw Object.assign(new Error('Chat nicht gefunden oder bereits gelöscht.'), { statusCode: 404 });
      }
      if (!convObj.participant_ids.includes(senderId)) {
        throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
      }
      if (!convObj.is_group) {
        targetId = convObj.participant_ids.find((id) => id !== senderId);
      }
    }

    if (!convObj || !convObj.is_group) {
      if (!targetId || targetId === senderId) {
        throw Object.assign(new Error('Gültiger Empfänger erforderlich.'), { statusCode: 400 });
      }
      if (this.isBlockedBetweenSync(senderId, targetId)) {
        throw Object.assign(new Error('Nachricht blockiert: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
      }
      const targetUser = this.data.users.find((u) => u.id === targetId && !u.is_suspended);
      if (!targetUser) throw Object.assign(new Error('Empfänger nicht gefunden.'), { statusCode: 404 });
      if (targetUser.allow_dms === 'NONE') {
        throw Object.assign(new Error(`@${targetUser.username} hat Direktnachrichten deaktiviert.`), { statusCode: 403 });
      }

      if (!convId) {
        convObj = this.data.conversations.find(
          (c) => !c.is_group && c.participant_ids.length === 2 && c.participant_ids.includes(senderId) && c.participant_ids.includes(targetId)
        );
        if (!convObj) {
          convObj = {
            id: randomId('conv'),
            is_group: false,
            title: '',
            avatar_color: '#38bdf8',
            created_by: null,
            current_key_version: 0,
            key_envelopes: {},
            participant_ids: [senderId, targetId],
            admin_ids: [],
            last_read_by: {},
            created_at: new Date().toISOString()
          };
          this.data.conversations.push(convObj);
        }
        convId = convObj.id;
        this.data.deleted_conversations = (this.data.deleted_conversations || []).filter((dc) => dc.conversation_id !== convId);
      }
    }

    const convKeyVer = Number(convObj?.current_key_version || 0);
    // Serverseitige Verhinderung von E2EE-Klartext-Downgrades!
    if (convKeyVer > 0 && !isEncrypted) {
      throw Object.assign(
        new Error('Dieser Chat ist Ende-zu-Ende-verschlüsselt. Bitte entsperre zuerst deinen E2EE-Tresor — unverschlüsselte Nachrichten werden nicht akzeptiert.'),
        { statusCode: 400 }
      );
    }
    if (isEncrypted && convKeyVer > 0 && (!Number.isInteger(keyVersion) || keyVersion < 1 || keyVersion > convKeyVer)) {
      throw Object.assign(new Error('Ungültige E2EE-Schlüsselversion für diesen Chat.'), { statusCode: 400 });
    }

    const now = new Date().toISOString();
    const msg = {
      id: randomId('msg'),
      conversation_id: convId,
      sender_id: senderId,
      body,
      shared_artwork_id: sharedArtworkId || null,
      is_encrypted: Boolean(isEncrypted),
      key_version: isEncrypted ? Number(keyVersion || 1) : 0,
      read_at: null,
      created_at: now
    };
    this.data.messages.push(msg);
    if (convObj) {
      convObj.last_read_by = convObj.last_read_by || {};
      convObj.last_read_by[senderId] = now;
    }
    this.save();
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
      const u = this.data.users.find((x) => x.id === uid && !x.is_suspended);
      if (!u) continue;
      if (u.allow_dms === 'NONE') {
        throw Object.assign(new Error(`@${u.username} erlaubt keine Direktnachrichten oder Gruppeneinladungen.`), { statusCode: 403 });
      }
      if (this.isBlockedBetweenSync(creatorId, uid)) {
        throw Object.assign(new Error(`@${u.username} kann wegen einer Blockierung nicht hinzugefügt werden.`), { statusCode: 403 });
      }
      validMembers.push(u.id);
    }
    if (validMembers.length === 0) {
      throw Object.assign(new Error('Keine gültigen Mitglieder ausgewählt.'), { statusCode: 400 });
    }
    const now = new Date().toISOString();
    const allMembers = [creatorId, ...validMembers];
    const conv = {
      id: randomId('grp'),
      is_group: true,
      title,
      avatar_color: avatarColor || '#38bdf8',
      created_by: creatorId,
      current_key_version: 0,
      key_envelopes: {},
      participant_ids: allMembers,
      admin_ids: [creatorId],
      last_read_by: { [creatorId]: now },
      created_at: now
    };
    if (keyEnvelopes && allMembers.every((uid) => Boolean(keyEnvelopes[uid]))) {
      this.upsertKeyEnvelopesSync(conv, 1, keyEnvelopes, allMembers);
    }
    this.data.conversations.push(conv);
    this.save();
    return { conversation_id: conv.id, conversation: conv };
  }

  async updateGroupConversation(actorId, conversationId, { title, avatarColor, isSiteAdmin = false }) {
    const conv = this.data.conversations.find((c) => c.id === conversationId && c.is_group);
    if (!conv) throw Object.assign(new Error('Gruppe nicht gefunden.'), { statusCode: 404 });
    const adminIds = Array.isArray(conv.admin_ids) ? conv.admin_ids : conv.created_by ? [conv.created_by] : [];
    if (!adminIds.includes(actorId) && !isSiteAdmin) {
      throw Object.assign(new Error('Nur Gruppen-Admins können diese Gruppe bearbeiten.'), { statusCode: 403 });
    }
    if (title !== undefined && title) conv.title = title;
    if (avatarColor) conv.avatar_color = avatarColor;
    this.save();
    return { id: conv.id, title: conv.title, avatar_color: conv.avatar_color };
  }

  async addGroupMembers(actorId, conversationId, userIds = [], { isSiteAdmin = false, keyVersion = 0, keyEnvelopes = null } = {}) {
    const conv = this.data.conversations.find((c) => c.id === conversationId && c.is_group);
    if (!conv) throw Object.assign(new Error('Gruppe nicht gefunden.'), { statusCode: 404 });
    const adminIds = Array.isArray(conv.admin_ids) ? conv.admin_ids : conv.created_by ? [conv.created_by] : [];
    if (!adminIds.includes(actorId) && !isSiteAdmin) {
      throw Object.assign(new Error('Nur Gruppen-Admins können Mitglieder hinzufügen.'), { statusCode: 403 });
    }
    const toAdd = [...new Set((Array.isArray(userIds) ? userIds : []).map(String))].filter(
      (uid) => uid && !conv.participant_ids.includes(uid)
    );
    if (conv.participant_ids.length + toAdd.length > 50) {
      throw Object.assign(new Error('Eine Gruppe kann maximal 50 Mitglieder haben.'), { statusCode: 400 });
    }
    const added = [];
    for (const uid of toAdd) {
      const u = this.data.users.find((x) => x.id === uid && !x.is_suspended);
      if (!u) continue;
      if (u.allow_dms === 'NONE') {
        throw Object.assign(new Error(`@${u.username} erlaubt keine Gruppeneinladungen.`), { statusCode: 403 });
      }
      if (this.isBlockedBetweenSync(actorId, uid)) {
        throw Object.assign(new Error(`@${u.username} kann wegen einer Blockierung nicht hinzugefügt werden.`), { statusCode: 403 });
      }
      conv.participant_ids.push(uid);
      added.push(uid);
    }
    if (keyEnvelopes && added.length > 0) {
      const curVer = Number(conv.current_key_version || 0);
      const ver = Number(keyVersion || (curVer || 1));
      const allowedVer = curVer === 0 ? ver === 1 : ver === curVer || ver === curVer + 1;
      if (!Number.isInteger(ver) || !allowedVer) {
        throw Object.assign(new Error('Ungültige Schlüssel-Version beim Hinzufügen von Mitgliedern.'), { statusCode: 409 });
      }
      this.upsertKeyEnvelopesSync(conv, ver, keyEnvelopes, conv.participant_ids);
    }
    this.save();
    return { added };
  }

  async removeGroupMember(actorId, conversationId, targetUserId, { isSiteAdmin = false } = {}) {
    const conv = this.data.conversations.find((c) => c.id === conversationId && c.is_group);
    if (!conv) throw Object.assign(new Error('Gruppe nicht gefunden.'), { statusCode: 404 });
    const adminIds = Array.isArray(conv.admin_ids) ? conv.admin_ids : conv.created_by ? [conv.created_by] : [];
    const isSelf = actorId === targetUserId;
    if (!isSelf && !adminIds.includes(actorId) && !isSiteAdmin) {
      throw Object.assign(new Error('Keine Berechtigung, dieses Mitglied zu entfernen.'), { statusCode: 403 });
    }
    if (!conv.participant_ids.includes(targetUserId)) {
      throw Object.assign(new Error('Nutzer ist kein Mitglied dieser Gruppe.'), { statusCode: 404 });
    }
    conv.participant_ids = conv.participant_ids.filter((id) => id !== targetUserId);
    conv.admin_ids = adminIds.filter((id) => id !== targetUserId);
    if (conv.key_envelopes) {
      for (const byUser of Object.values(conv.key_envelopes)) {
        if (byUser && targetUserId in byUser) delete byUser[targetUserId];
      }
    }
    if (conv.participant_ids.length === 0) {
      this.data.conversations = this.data.conversations.filter((c) => c.id !== conversationId);
      this.data.messages = this.data.messages.filter((m) => m.conversation_id !== conversationId);
      this.data.muted_conversations = this.data.muted_conversations.filter((mc) => mc.conversation_id !== conversationId);
      this.save();
      return { ok: true, deleted_group: true };
    }
    if (conv.admin_ids.length === 0) {
      conv.admin_ids = [conv.participant_ids[0]];
      conv.created_by = conv.participant_ids[0];
    }
    this.save();
    return { ok: true, deleted_group: false };
  }

  async markConversationRead(userId, conversationId) {
    const now = new Date().toISOString();
    const conv = this.data.conversations.find((c) => c.id === conversationId);
    if (!conv || !conv.participant_ids.includes(userId)) {
      throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
    }
    conv.last_read_by = conv.last_read_by || {};
    conv.last_read_by[userId] = now;
    for (const m of this.data.messages) {
      if (m.conversation_id === conversationId && m.sender_id !== userId && !m.read_at) {
        m.read_at = now;
      }
    }
    this.save();
  }

  async setConversationMuted(userId, conversationId, muted) {
    const conv = this.data.conversations.find((c) => c.id === conversationId);
    if (!conv || !conv.participant_ids.includes(userId)) {
      throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
    }
    this.data.muted_conversations = this.data.muted_conversations.filter(
      (mc) => !(mc.user_id === userId && mc.conversation_id === conversationId)
    );
    if (muted) {
      this.data.muted_conversations.push({
        user_id: userId,
        conversation_id: conversationId,
        created_at: new Date().toISOString()
      });
    }
    this.save();
  }

  async deleteConversationForUser(userId, conversationId, { isSiteAdmin = false, mode = 'auto' } = {}) {
    const conv = this.data.conversations.find((c) => c.id === conversationId);
    if (!conv) return { ok: true, deleted: true };
    if (!conv.participant_ids.includes(userId) && !isSiteAdmin) {
      throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
    }
    if (!conv.is_group) {
      // Echtes Hard-Delete fuer 1:1-Chats inkl. aller Nachrichten!
      this.data.conversations = this.data.conversations.filter((c) => c.id !== conversationId);
      this.data.messages = this.data.messages.filter((m) => m.conversation_id !== conversationId);
      this.data.muted_conversations = this.data.muted_conversations.filter((mc) => mc.conversation_id !== conversationId);
      this.data.deleted_conversations = (this.data.deleted_conversations || []).filter((dc) => dc.conversation_id !== conversationId);
      this.save();
      return { ok: true, deleted: true };
    }
    const adminIds = Array.isArray(conv.admin_ids) ? conv.admin_ids : conv.created_by ? [conv.created_by] : [];
    if (mode === 'delete_all' && (adminIds.includes(userId) || isSiteAdmin)) {
      this.data.conversations = this.data.conversations.filter((c) => c.id !== conversationId);
      this.data.messages = this.data.messages.filter((m) => m.conversation_id !== conversationId);
      this.data.muted_conversations = this.data.muted_conversations.filter((mc) => mc.conversation_id !== conversationId);
      this.save();
      return { ok: true, deleted: true };
    }
    return this.removeGroupMember(userId, conversationId, userId, { isSiteAdmin });
  }

  async deleteMessage(userId, messageId, { isSiteAdmin = false } = {}) {
    const idx = this.data.messages.findIndex((m) => m.id === messageId);
    if (idx < 0) throw Object.assign(new Error('Nachricht nicht gefunden.'), { statusCode: 404 });
    const msg = this.data.messages[idx];
    const conv = this.data.conversations.find((c) => c.id === msg.conversation_id);
    const adminIds = conv && conv.is_group ? (Array.isArray(conv.admin_ids) ? conv.admin_ids : conv.created_by ? [conv.created_by] : []) : [];
    const allowed = msg.sender_id === userId || isSiteAdmin || adminIds.includes(userId);
    if (!allowed) {
      throw Object.assign(new Error('Du darfst nur deine eigenen Nachrichten löschen.'), { statusCode: 403 });
    }
    this.data.messages.splice(idx, 1);
    this.save();
    return { ok: true, id: messageId, conversation_id: msg.conversation_id };
  }

  async blockUser(userId, targetId) {
    if (!this.data.users.some((u) => u.id === targetId)) {
      throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    }
    if (!this.data.user_blocks.some((b) => b.blocker_id === userId && b.blocked_id === targetId)) {
      this.data.user_blocks.push({ blocker_id: userId, blocked_id: targetId, created_at: new Date().toISOString() });
    }
    this.data.user_follows = (this.data.user_follows || []).filter(
      (f) => !(f.follower_id === userId && f.following_id === targetId) && !(f.follower_id === targetId && f.following_id === userId)
    );
    this.save();
  }

  async toggleFollowUser(followerId, targetUserId) {
    if (!targetUserId || followerId === targetUserId) {
      throw Object.assign(new Error('Du kannst dir nicht selbst folgen.'), { statusCode: 400 });
    }
    if (this.isBlockedBetweenSync(followerId, targetUserId)) {
      throw Object.assign(new Error('Folgen nicht möglich: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
    }
    const target = this.data.users.find((u) => u.id === targetUserId);
    if (!target || target.is_suspended) {
      throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    }
    this.data.user_follows = this.data.user_follows || [];
    const idx = this.data.user_follows.findIndex((f) => f.follower_id === followerId && f.following_id === targetUserId);
    let following = false;
    if (idx >= 0) {
      this.data.user_follows.splice(idx, 1);
      following = false;
    } else {
      this.data.user_follows.unshift({
        follower_id: followerId,
        following_id: targetUserId,
        created_at: new Date().toISOString()
      });
      following = true;
    }
    this.save();
    return {
      following,
      target_user_id: targetUserId,
      follower_count: this.data.user_follows.filter((f) => f.following_id === targetUserId).length,
      following_count: this.data.user_follows.filter((f) => f.follower_id === targetUserId).length
    };
  }

  async unblockUser(userId, targetId) {
    this.data.user_blocks = this.data.user_blocks.filter((b) => !(b.blocker_id === userId && b.blocked_id === targetId));
    this.save();
  }

  async muteUser(userId, targetId) {
    if (!this.data.users.some((u) => u.id === targetId)) {
      throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    }
    if (!this.data.user_mutes.some((m) => m.muter_id === userId && m.muted_id === targetId)) {
      this.data.user_mutes.push({ muter_id: userId, muted_id: targetId, created_at: new Date().toISOString() });
      this.save();
    }
  }

  async unmuteUser(userId, targetId) {
    this.data.user_mutes = this.data.user_mutes.filter((m) => !(m.muter_id === userId && m.muted_id === targetId));
    this.save();
  }

  async createReport(
    reporterId,
    { targetType, artworkId, reportedUserId, commentId, targetUrl, reporterContact, goodFaithConfirmed = true, reason, details }
  ) {
    if (artworkId && !this.data.artworks.some((a) => a.id === artworkId)) {
      throw Object.assign(new Error('Gemeldetes Werk nicht gefunden.'), { statusCode: 404 });
    }
    if (reportedUserId && !this.data.users.some((u) => u.id === reportedUserId)) {
      throw Object.assign(new Error('Gemeldeter Nutzer nicht gefunden.'), { statusCode: 404 });
    }
    if (commentId && !this.data.comments.some((c) => c.id === commentId)) {
      throw Object.assign(new Error('Gemeldeter Kommentar nicht gefunden.'), { statusCode: 404 });
    }
    const rep = {
      id: randomId('rep'),
      target_type: targetType,
      artwork_id: artworkId || null,
      reported_user_id: reportedUserId || null,
      comment_id: commentId || null,
      reporter_id: reporterId || null,
      target_url: targetUrl || '',
      reporter_contact: reporterContact || '',
      good_faith_confirmed: Boolean(goodFaithConfirmed),
      reason,
      details: details || '',
      status: 'OPEN',
      resolution_note: '',
      resolved_at: null,
      created_at: new Date().toISOString()
    };
    this.data.reports.unshift(rep);
    this.save();
    return rep;
  }

  async listModerationReports() {
    return this.data.reports.slice(0, 100).map((r) => {
      const aw = r.artwork_id ? this.data.artworks.find((a) => a.id === r.artwork_id) : null;
      const cmt = r.comment_id ? this.data.comments.find((c) => c.id === r.comment_id) : null;
      const ru = r.reported_user_id ? this.data.users.find((u) => u.id === r.reported_user_id) : null;
      const rep = r.reporter_id ? this.data.users.find((u) => u.id === r.reporter_id) : null;
      return {
        ...r,
        artwork_title: aw ? aw.title : null,
        artwork_thumbnail_url: aw ? aw.thumbnail_url : null,
        comment_content: cmt ? cmt.content : null,
        reported_username: ru ? ru.username : null,
        reporter_username: rep ? rep.username : null
      };
    });
  }

  async resolveModerationReport(moderatorId, reportId, { status = 'RESOLVED', action = 'NONE', resolutionNote = '', actorRole = 'MODERATOR' }) {
    const rep = this.data.reports.find((r) => r.id === reportId);
    if (!rep) throw Object.assign(new Error('Meldung nicht gefunden.'), { statusCode: 404 });
    let deletedMediaUrls = [];
    if (action === 'DELETE_ARTWORK' && rep.artwork_id) {
      const del = await this.deleteArtwork(moderatorId, rep.artwork_id, { forceModerator: true }).catch(() => null);
      if (del?.deletedMediaUrls) deletedMediaUrls = del.deletedMediaUrls;
    } else if (action === 'DELETE_COMMENT' && rep.comment_id) {
      await this.deleteComment(moderatorId, rep.comment_id, { forceModerator: true }).catch(() => null);
    } else if (action === 'SUSPEND_USER' && rep.reported_user_id && rep.reported_user_id !== moderatorId) {
      if (actorRole !== 'ADMIN') {
        throw Object.assign(new Error('Nur Administratoren dürfen Benutzerkonten sperren.'), { statusCode: 403 });
      }
      const targetUser = this.data.users.find((u) => u.id === rep.reported_user_id);
      if (targetUser && (targetUser.role === 'ADMIN' || targetUser.role === 'MODERATOR')) {
        throw Object.assign(new Error('Admin- und Moderatorenkonten können nicht über eine Meldung gesperrt werden.'), { statusCode: 403 });
      }
      if (targetUser) {
        await this.adminUpdateUser(rep.reported_user_id, {
          isSuspended: true,
          suspensionReason: resolutionNote || 'Verstoß gegen Community-Regeln / AGB'
        });
      }
    }
    rep.status = status === 'REVIEWED' ? 'REVIEWED' : 'RESOLVED';
    rep.resolution_note = resolutionNote || '';
    rep.resolved_at = new Date().toISOString();
    rep.resolved_by = moderatorId;
    this.save();
    return { report: rep, deletedMediaUrls };
  }

  async createStoreSubmission(submitterId, input) {
    this.data.store_submissions = this.data.store_submissions || [];
    const rawKind = String(input.kind || 'STORE').toUpperCase();
    const kind = rawKind === 'HOF' ? 'HOF' : rawKind === 'FEATURE' ? 'FEATURE' : 'STORE';
    const sub = {
      id: randomId(kind === 'HOF' ? 'hofsub' : kind === 'FEATURE' ? 'ftsub' : 'stsub'),
      kind,
      name: input.name,
      city: input.city,
      address: input.address,
      lat: Number.isFinite(input.lat) ? input.lat : null,
      lng: Number.isFinite(input.lng) ? input.lng : null,
      hours: input.hours || '',
      brands: Array.isArray(input.brands) ? input.brands : [],
      description: input.description || '',
      contact_info: input.contactInfo || '',
      submitted_by: submitterId || null,
      status: 'PENDING',
      review_note: '',
      approved_store_id: null,
      approved_hall_id: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: new Date().toISOString()
    };
    this.data.store_submissions.unshift(sub);
    this.save();
    return sub;
  }

  async reviewStoreSubmission(reviewerId, submissionId, { decision, lat, lng, reviewNote = '' }) {
    this.data.store_submissions = this.data.store_submissions || [];
    this.data.halls = this.data.halls || structuredClone(VERIFIED_HALLS);
    const sub = this.data.store_submissions.find((s) => s.id === submissionId);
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
        sub.status = 'APPROVED';
      } else {
        const finalLat = Number.isFinite(lat) ? lat : sub.lat;
        const finalLng = Number.isFinite(lng) ? lng : sub.lng;
        if (!Number.isFinite(finalLat) || !Number.isFinite(finalLng) || finalLat < -90 || finalLat > 90 || finalLng < -180 || finalLng > 180) {
          throw Object.assign(new Error('Zum Freigeben auf der Karte sind gültige Koordinaten (Breitengrad & Längengrad) erforderlich.'), { statusCode: 400 });
        }
        sub.lat = finalLat;
        sub.lng = finalLng;
        if (kind === 'HOF') {
          createdHall = {
            id: randomId('hof'),
            is_custom: true,
            name: sub.name,
            city: sub.city,
            address: sub.address,
            lat: finalLat,
            lng: finalLng,
            surface: sub.hours || 'Freigegebene Wandfläche',
            rules:
              (Array.isArray(sub.brands) && sub.brands.length > 0 ? sub.brands.join(' · ') + ' — ' : '') +
              'Bitte immer aktuelle Beschilderung & Wandgrenzen vor Ort prüfen und leere Dosen mitnehmen.',
            description: sub.description || 'Von der Community eingereichte und geprüfte legale Hall of Fame.'
          };
          this.data.halls.push(createdHall);
          sub.approved_hall_id = createdHall.id;
        } else {
          createdStore = {
            id: randomId('store'),
            name: sub.name,
            city: sub.city,
            address: sub.address,
            lat: finalLat,
            lng: finalLng,
            hours: sub.hours || 'Öffnungszeiten vor Ort erfragen',
            brands: Array.isArray(sub.brands) && sub.brands.length > 0 ? sub.brands : ['Lokaler Graffiti- & Kunstbedarf'],
            description: sub.description || 'Von der Community eingereichter und geprüfter lokaler Shop.'
          };
          this.data.stores.push(createdStore);
          sub.approved_store_id = createdStore.id;
        }
        sub.status = 'APPROVED';
      }
    } else {
      sub.status = 'REJECTED';
    }
    sub.review_note = reviewNote || (kind === 'FEATURE' && decision === 'APPROVE' ? 'Als Feature-Idee übernommen / geplant' : '');
    sub.reviewed_by = reviewerId;
    sub.reviewed_at = new Date().toISOString();
    this.save();
    return { submission: sub, store: createdStore, hall: createdHall };
  }

  async getAdminOverview() {
    const reports = await this.listModerationReports();
    const activeChatInvites = await this.listActiveChatInvites();
    const storeSubs = (this.data.store_submissions || []).map((s) => {
      const u = s.submitted_by ? this.data.users.find((x) => x.id === s.submitted_by) : null;
      return {
        ...s,
        submitter_username: u ? u.username : null
      };
    });
    return {
      stats: {
        total_users: this.data.users.length,
        suspended_users: this.data.users.filter((u) => u.is_suspended).length,
        total_artworks: this.data.artworks.length,
        total_spots: this.data.spots.length,
        total_comments: this.data.comments.length,
        total_messages: this.data.messages.length,
        open_reports: this.data.reports.filter((r) => r.status === 'OPEN').length,
        total_reports: this.data.reports.length,
        pending_store_submissions: storeSubs.filter((s) => s.status === 'PENDING').length,
        total_stores: this.data.stores.length,
        total_halls: (this.data.halls || []).length,
        active_chat_invites: activeChatInvites.length
      },
      users: this.data.users.map((u) => {
        const trust = this.evaluateUserChatTrustSync(u);
        const inviter = u.chat_invited_by ? this.data.users.find((x) => x.id === u.chat_invited_by) : null;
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
          suspended_at: u.suspended_at || null,
          chat_trusted: trust.trusted,
          chat_trust_reason: trust.reason,
          chat_revoked: Boolean(u.chat_revoked),
          chat_invited_by_username: inviter ? inviter.username : null,
          terms_version: u.terms_version || '',
          terms_accepted_at: u.terms_accepted_at || null,
          created_at: u.created_at,
          artwork_count: this.data.artworks.filter((a) => a.uploader_id === u.id).length,
          comment_count: this.data.comments.filter((c) => c.user_id === u.id).length,
          times_reported: this.data.reports.filter((r) => r.reported_user_id === u.id).length
        };
      }),
      artworks: this.data.artworks.map((a) => {
        const up = a.uploader_id ? this.data.users.find((u) => u.id === a.uploader_id) : null;
        const ar = a.artist_id ? this.data.artists.find((x) => x.id === a.artist_id) : null;
        const sp = a.spot_id ? this.data.spots.find((s) => s.id === a.spot_id) : null;
        const tl = a.transit_line_id ? this.data.transit_lines.find((t) => t.id === a.transit_line_id) : null;
        return {
          ...a,
          uploader_username: up ? up.username : null,
          artist_name: ar ? ar.name : '',
          spot_label: sp ? sp.address_label : null,
          spot_district: sp ? sp.district : '',
          transit_code: tl ? tl.code : null,
          transit_city: tl ? tl.city : '',
          comment_count: this.data.comments.filter((c) => c.artwork_id === a.id).length
        };
      }),
      comments: this.data.comments.slice().reverse().slice(0, 300).map((c) => {
        const u = this.data.users.find((x) => x.id === c.user_id);
        const aw = this.data.artworks.find((x) => x.id === c.artwork_id);
        return {
          id: c.id,
          artwork_id: c.artwork_id,
          artwork_title: aw ? aw.title : '',
          user_id: c.user_id,
          username: u ? u.username : 'nutzer',
          content: c.content,
          created_at: c.created_at
        };
      }),
      reports,
      store_submissions: storeSubs,
      chat_invites: activeChatInvites
    };
  }

  async adminUpdateUser(targetUserId, { role, isSuspended, suspensionReason, chatTrusted, actorId = null }) {
    const u = this.data.users.find((x) => x.id === targetUserId);
    if (!u) throw Object.assign(new Error('Nutzer nicht gefunden.'), { statusCode: 404 });
    if (role && ['USER', 'MODERATOR', 'ADMIN'].includes(role)) u.role = role;
    if (isSuspended !== undefined) {
      u.is_suspended = Boolean(isSuspended);
      u.suspended_at = u.is_suspended ? (u.suspended_at || new Date().toISOString()) : null;
      if (!u.is_suspended) u.suspension_reason = '';
    }
    if (suspensionReason !== undefined && u.is_suspended) {
      u.suspension_reason = String(suspensionReason);
    }
    if (chatTrusted !== undefined) {
      if (chatTrusted) {
        u.chat_revoked = false;
        u.chat_revoked_reason = '';
        u.chat_verified_at = u.chat_verified_at || new Date().toISOString();
        if (!u.chat_invited_by && actorId) u.chat_invited_by = actorId;
      } else {
        u.chat_revoked = true;
        u.chat_revoked_reason = 'Durch Moderation gesperrt';
      }
    }
    if (u.is_suspended) {
      this.data.sessions = this.data.sessions.filter((s) => s.user_id !== targetUserId);
    }
    this.save();
    return {
      id: u.id,
      username: u.username,
      role: u.role,
      is_suspended: Boolean(u.is_suspended),
      suspension_reason: u.suspension_reason || '',
      suspended_at: u.suspended_at || null
    };
  }

  async adminDeleteUserUploads(targetUserId) {
    const own = this.data.artworks.filter((a) => a.uploader_id === targetUserId);
    const deletedMediaUrls = [];
    const spotIds = new Set();
    for (const aw of own) {
      if (aw.image_url) deletedMediaUrls.push(aw.image_url);
      if (aw.thumbnail_url && aw.thumbnail_url !== aw.image_url) deletedMediaUrls.push(aw.thumbnail_url);
      if (aw.spot_id) spotIds.add(aw.spot_id);
    }
    const ownIds = new Set(own.map((a) => a.id));
    this.data.artworks = this.data.artworks.filter((a) => a.uploader_id !== targetUserId);
    this.data.ratings = this.data.ratings.filter((r) => !ownIds.has(r.artwork_id));
    this.data.comments = this.data.comments.filter((c) => !ownIds.has(c.artwork_id));
    this.data.saved_artworks = this.data.saved_artworks.filter((s) => !ownIds.has(s.artwork_id));
    this.data.status_requests = this.data.status_requests.filter((sr) => !ownIds.has(sr.artwork_id));
    for (const sid of spotIds) {
      if (!this.data.artworks.some((a) => a.spot_id === sid)) {
        this.data.spots = this.data.spots.filter((s) => s.id !== sid);
      }
    }
    this.save();
    return { ok: true, deletedCount: own.length, deletedMediaUrls };
  }

  async adminSetArtworkStatus(artworkId, status) {
    const aw = this.data.artworks.find((a) => a.id === artworkId);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    aw.status = status;
    for (const sr of this.data.status_requests) {
      if (sr.artwork_id === artworkId && sr.state === 'PENDING') sr.state = 'APPROVED';
    }
    this.save();
    return formatArtworkForViewer(aw, null);
  }

  async adminUpdateArtwork(artworkId, patch = {}) {
    const aw = this.data.artworks.find((a) => a.id === artworkId);
    if (!aw) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });

    if (patch.artistName !== undefined) {
      const cleaned = String(patch.artistName || '').trim();
      if (!cleaned) {
        aw.artist_id = null;
      } else {
        let artist = this.data.artists.find((a) => a.name.toLowerCase() === cleaned.toLowerCase());
        if (!artist) {
          artist = { id: randomId('art'), name: cleaned, crew: null, linked_user_id: null, bio: '' };
          this.data.artists.push(artist);
        }
        aw.artist_id = artist.id;
      }
    }
    if (patch.title !== undefined && patch.title) aw.title = patch.title;
    if (patch.description !== undefined) aw.description = patch.description;
    if (patch.style !== undefined && patch.style) aw.style = patch.style;
    if (patch.surface !== undefined && patch.surface) aw.surface = patch.surface;
    if (patch.status !== undefined && patch.status) {
      if (patch.status !== aw.status) {
        for (const sr of this.data.status_requests) {
          if (sr.artwork_id === artworkId && sr.state === 'PENDING') sr.state = 'APPROVED';
        }
      }
      aw.status = patch.status;
    }
    if (patch.capturedAt !== undefined && patch.capturedAt) aw.captured_at = patch.capturedAt;
    if (patch.tags !== undefined) aw.tags = patch.tags;
    if (patch.commentsDisabled !== undefined) aw.comments_disabled = Boolean(patch.commentsDisabled);
    if (patch.anonymousUpload !== undefined) aw.anonymous_upload = Boolean(patch.anonymousUpload);

    if (aw.transit_line_id && (patch.rollingStock !== undefined || patch.trainFormat !== undefined || patch.sightingStation !== undefined)) {
      aw.train_meta = aw.train_meta && typeof aw.train_meta === 'object' ? { ...aw.train_meta } : {};
      if (patch.rollingStock !== undefined) aw.train_meta.rolling_stock = patch.rollingStock;
      if (patch.trainFormat !== undefined) aw.train_meta.format = patch.trainFormat;
      if (patch.sightingStation !== undefined) aw.train_meta.sighting_station = patch.sightingStation;
    }

    if (aw.spot_id && (patch.spotAddressLabel !== undefined || patch.spotDistrict !== undefined)) {
      const sp = this.data.spots.find((s) => s.id === aw.spot_id);
      if (sp) {
        if (patch.spotAddressLabel !== undefined && patch.spotAddressLabel) sp.address_label = patch.spotAddressLabel;
        if (patch.spotDistrict !== undefined) sp.district = patch.spotDistrict;
      }
    }

    this.save();
    return formatArtworkForViewer(aw, null);
  }
}
