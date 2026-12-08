/**
 * SPRAYMAP v2.0 — Core Production API Router (Web Request -> Web Response)
 * Läuft identisch auf Netlify Functions (`netlify/functions/api.mts`) und lokal (`server.js`).
 */
import { getStoreAdapter } from './db/index.mjs';
import {
  AVATAR_PALETTE,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  buildClearSessionCookie,
  buildSetSessionCookie,
  checkRateLimit,
  generateSessionToken,
  getClientIp,
  getContrastingTextColor,
  hashPassword,
  hashSessionToken,
  jsonResponse,
  makeInitials,
  parseCookies,
  sanitizeHexColor,
  sanitizePublicUser,
  sanitizeText,
  validatePassword,
  validateUsername,
  verifyPassword
} from './security.mjs';
import {
  readCachedTransitCell,
  readMediaObject,
  saveUploadedImage,
  writeCachedTransitCell
} from './media.mjs';

const ALLOWED_STATUSES = new Set(['ACTIVE', 'OVERPAINTED', 'REMOVED', 'FADED', 'ROLLING', 'BUFFED']);

async function readJson(req) {
  try {
    return await req.json();
  } catch (_) {
    throw Object.assign(new Error('Ungültiger JSON-Request.'), { statusCode: 400 });
  }
}

async function resolveSessionUser(req, store) {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return { user: null, tokenHash: null };
  const tokenHash = hashSessionToken(rawToken);
  const user = await store.getUserBySessionTokenHash(tokenHash);
  return { user: user || null, tokenHash };
}

function requireAuth(user) {
  if (!user) {
    throw Object.assign(new Error('Bitte melde dich an, um diese Aktion auszuführen.'), { statusCode: 401 });
  }
  return user;
}

export async function handleApiRequest(req, context = null) {
  const url = new URL(req.url);
  const pathname = url.pathname;
  const method = req.method.toUpperCase();
  const ip = getClientIp(req, context);
  const store = getStoreAdapter();

  try {
    // ==================== HEALTH CHECK ====================
    if (method === 'GET' && pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        version: '2.0.0',
        db: store.constructor.name,
        time: new Date().toISOString()
      });
    }

    // ==================== MEDIA DELIVERY (Netlify Blobs / Local) ====================
    const mediaMatch = pathname.match(/^\/api\/media\/([^/]+)$/);
    if (method === 'GET' && mediaMatch) {
      const obj = await readMediaObject(mediaMatch[1]);
      if (!obj) {
        return new Response('Not Found', {
          status: 404,
          headers: { 'X-Content-Type-Options': 'nosniff' }
        });
      }
      return new Response(obj.data, {
        status: 200,
        headers: {
          'Content-Type': obj.contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin'
        }
      });
    }

    // ==================== DYNAMIC TRANSIT CACHE (Fallback für Kleinstädte) ====================
    if (method === 'GET' && pathname === '/api/transit') {
      const cellKey = url.searchParams.get('cell') || '';
      const cached = cellKey ? await readCachedTransitCell(cellKey) : null;
      if (cached && Array.isArray(cached.lines)) {
        return jsonResponse({ cached: true, source: 'blob-cache', city: cached.city || '', lines: cached.lines });
      }
      return jsonResponse({ cached: false, source: 'miss', lines: [] });
    }

    if (method === 'POST' && pathname === '/api/transit/cache') {
      if (!checkRateLimit(`transit:${ip}`, 20, 10 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Cache-Anfragen.' }, 429);
      }
      const body = await readJson(req);
      const cellKey = sanitizeText(body.cell_key, 40);
      const lines = Array.isArray(body.lines) ? body.lines.slice(0, 120) : [];
      if (!cellKey) return jsonResponse({ error: 'cell_key erforderlich.' }, 400);
      await writeCachedTransitCell(cellKey, {
        cell_key: cellKey,
        city: sanitizeText(body.city, 60),
        updated_at: new Date().toISOString(),
        lines
      });
      return jsonResponse({ ok: true, count: lines.length });
    }

    // Resolve authenticated session (optional for read endpoints, required for write endpoints)
    const { user: authUser, tokenHash } = await resolveSessionUser(req, store);

    // ==================== AUTHENTICATION (Pseudonym + Passwort, keine E-Mail) ====================
    if (method === 'POST' && pathname === '/api/auth/register') {
      if (!checkRateLimit(`reg:${ip}`, 8, 15 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Registrierungsversuche. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      const uCheck = validateUsername(body.username);
      if (!uCheck.ok) return jsonResponse({ error: uCheck.error }, 400);
      const pCheck = validatePassword(body.password);
      if (!pCheck.ok) return jsonResponse({ error: pCheck.error }, 400);

      const existing = await store.getUserByUsernameLower(uCheck.lower);
      if (existing) {
        return jsonResponse({ error: 'Dieser Nutzername ist bereits vergeben.' }, 409);
      }

      const palettePick = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
      const avatarColor = sanitizeHexColor(body.avatar_color, palettePick.bg);
      const avatarText = getContrastingTextColor(avatarColor);
      const passwordHash = hashPassword(pCheck.password);

      const created = await store.createUser({
        username: uCheck.username,
        usernameLower: uCheck.lower,
        passwordHash,
        bio: sanitizeText(body.bio, 240),
        avatarColor,
        avatarText,
        avatarInitials: makeInitials(uCheck.username)
      });

      const rawToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
      await store.createSession(created.id, hashSessionToken(rawToken), expiresAt);

      const state = await store.getBootstrapState(created.id);
      return jsonResponse(
        { user: sanitizePublicUser(created), state },
        201,
        { 'Set-Cookie': buildSetSessionCookie(rawToken, req) }
      );
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      if (!checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Anmeldeversuche. Bitte 15 Minuten warten.' }, 429);
      }
      const body = await readJson(req);
      const rawUser = String(body.username || '').trim().replace(/^@+/, '').toLowerCase();
      const rawPw = String(body.password || '');
      if (!rawUser || !rawPw) {
        return jsonResponse({ error: 'Nutzername und Passwort sind erforderlich.' }, 400);
      }

      const found = await store.getUserByUsernameLower(rawUser);
      if (!found || !verifyPassword(rawPw, found.password_hash)) {
        return jsonResponse({ error: 'Nutzername oder Passwort ungültig.' }, 401);
      }

      const rawToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
      await store.createSession(found.id, hashSessionToken(rawToken), expiresAt);

      const state = await store.getBootstrapState(found.id);
      return jsonResponse(
        { user: sanitizePublicUser(found), state },
        200,
        { 'Set-Cookie': buildSetSessionCookie(rawToken, req) }
      );
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      if (tokenHash) await store.deleteSession(tokenHash);
      const state = await store.getBootstrapState(null);
      return jsonResponse(
        { ok: true, state },
        200,
        { 'Set-Cookie': buildClearSessionCookie(req) }
      );
    }

    // ==================== PROFILE SETTINGS & ACCOUNT DELETION ====================
    if (method === 'PATCH' && (pathname === '/api/users/me' || pathname === '/api/users/privacy')) {
      const me = requireAuth(authUser);
      const body = await readJson(req);

      const patch = {};
      if (body.bio !== undefined) patch.bio = sanitizeText(body.bio, 240);
      if (body.avatar_color !== undefined) {
        patch.avatarColor = sanitizeHexColor(body.avatar_color, me.avatar_color);
        patch.avatarText = getContrastingTextColor(patch.avatarColor);
      }
      if (body.allow_dms === 'ALL' || body.allow_dms === 'NONE') {
        patch.allowDms = body.allow_dms;
      }
      if (body.new_password) {
        if (!verifyPassword(String(body.current_password || ''), me.password_hash)) {
          return jsonResponse({ error: 'Aktuelles Passwort ist nicht korrekt.' }, 403);
        }
        const pwCheck = validatePassword(body.new_password);
        if (!pwCheck.ok) return jsonResponse({ error: pwCheck.error }, 400);
        patch.passwordHash = hashPassword(pwCheck.password);
      }

      await store.updateUserProfile(me.id, patch);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
    }

    if (method === 'DELETE' && pathname === '/api/users/me') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (!verifyPassword(String(body.password || ''), me.password_hash)) {
        return jsonResponse({ error: 'Passwort zur Bestätigung ist nicht korrekt.' }, 403);
      }
      await store.deleteUserAccount(me.id);
      const state = await store.getBootstrapState(null);
      return jsonResponse(
        { ok: true, state },
        200,
        { 'Set-Cookie': buildClearSessionCookie(req) }
      );
    }

    // ==================== BOOTSTRAP (Public + Authenticated State) ====================
    if (method === 'GET' && pathname === '/api/bootstrap') {
      const state = await store.getBootstrapState(authUser ? authUser.id : null);
      return jsonResponse(state);
    }

    // ==================== 15M SPOT MATCHING ====================
    if (method === 'GET' && pathname === '/api/spots/nearby') {
      const lat = parseFloat(url.searchParams.get('lat'));
      const lng = parseFloat(url.searchParams.get('lng'));
      const radius = Math.min(Math.max(parseFloat(url.searchParams.get('radius') || '15'), 1), 500);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        return jsonResponse({ error: 'lat und lng erforderlich.' }, 400);
      }
      const matches = await store.findNearbySpots(lat, lng, radius);
      return jsonResponse({ radius_m: radius, query: { lat, lng }, matches });
    }

    // ==================== GLOBAL SEARCH ====================
    if (method === 'GET' && pathname === '/api/search') {
      const q = sanitizeText(url.searchParams.get('q'), 80);
      if (!q) {
        return jsonResponse({ query: '', users: [], lines: [], stores: [], categories: [], artworks: [] });
      }
      const results = await store.searchAll(q, authUser ? authUser.id : null);
      return jsonResponse(results);
    }

    // ==================== UPLOAD ARTWORK ====================
    if (method === 'POST' && pathname === '/api/artworks') {
      const me = requireAuth(authUser);
      if (!checkRateLimit(`upload:${me.id}`, 12, 10 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Uploads in kurzer Zeit. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      const title = sanitizeText(body.title, 90);
      if (!title) return jsonResponse({ error: 'Titel ist erforderlich.' }, 400);
      if (!body.panorama_confirmed) {
        return jsonResponse({ error: 'Bitte bestätige Eigenaufnahme & Panoramafreiheit (§ 59 UrhG).' }, 400);
      }
      if (!body.image_data_url) {
        return jsonResponse({ error: 'Bitte wähle ein Foto zum Hochladen aus.' }, 400);
      }

      const savedMain = await saveUploadedImage(body.image_data_url, 'art');
      if (!savedMain.ok) return jsonResponse({ error: savedMain.error }, 400);

      let thumbUrl = savedMain.url;
      if (body.thumbnail_data_url && typeof body.thumbnail_data_url === 'string') {
        const savedThumb = await saveUploadedImage(body.thumbnail_data_url, 'thumb');
        if (savedThumb.ok) thumbUrl = savedThumb.url;
      }

      const targetType = body.target_type === 'TRANSIT' ? 'TRANSIT' : 'SPOT';
      const lat = parseFloat(body.lat);
      const lng = parseFloat(body.lng);
      if (targetType === 'SPOT' && !body.spot_id && (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)) {
        return jsonResponse({ error: 'Gültige GPS-Koordinaten auf der Karte wählen.' }, 400);
      }

      const tags = String(body.tags || '')
        .split(',')
        .map((t) => t.trim().replace(/^#/, '').toLowerCase().slice(0, 32))
        .filter(Boolean)
        .slice(0, 12);

      const capturedAt = /^\d{4}-\d{2}-\d{2}$/.test(String(body.captured_at || ''))
        ? String(body.captured_at)
        : new Date().toISOString().slice(0, 10);

      const artwork = await store.createArtwork(me.id, {
        targetType,
        imageUrl: savedMain.url,
        thumbnailUrl: thumbUrl,
        spotId: body.spot_id || null,
        markPreviousOverpainted: Boolean(body.mark_previous_overpainted),
        lat,
        lng,
        addressLabel: sanitizeText(body.address_label, 120) || 'Kartierter Spot',
        district: sanitizeText(body.district, 60),
        spotDescription: sanitizeText(body.spot_description, 240),
        transitLineId: body.transit_line_id || null,
        osmLine: body.osm_line || null,
        rollingStock: sanitizeText(body.rolling_stock, 60),
        trainFormat: sanitizeText(body.train_format, 40),
        sightingStation: sanitizeText(body.sighting_station, 80),
        title,
        description: sanitizeText(body.description, 1000),
        capturedAt,
        style: sanitizeText(body.style, 40),
        surface: sanitizeText(body.surface, 40),
        artistName: sanitizeText(body.artist_name, 60),
        crew: sanitizeText(body.crew, 40),
        isOwnArtwork: Boolean(body.is_own_artwork),
        anonymousUpload: Boolean(body.anonymous_upload),
        commentsDisabled: Boolean(body.comments_disabled),
        tags
      });

      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ artwork, state }, 201);
    }

    // ==================== DELETE OWN ARTWORK ====================
    const deleteAwMatch = pathname.match(/^\/api\/artworks\/([^/]+)$/);
    if (method === 'DELETE' && deleteAwMatch) {
      const me = requireAuth(authUser);
      await store.deleteArtwork(me.id, deleteAwMatch[1]);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
    }

    // ==================== STATUS UPDATE & UPLOADER APPROVAL ====================
    const statusMatch = pathname.match(/^\/api\/artworks\/([^/]+)\/status$/);
    if (method === 'PATCH' && statusMatch) {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (!ALLOWED_STATUSES.has(body.status)) {
        return jsonResponse({ error: 'Ungültiger Status.' }, 400);
      }
      const result = await store.updateArtworkStatus(me.id, statusMatch[1], {
        status: body.status,
        reason: sanitizeText(body.reason, 240)
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state }, result.statusCode);
    }

    const resolveReqMatch = pathname.match(/^\/api\/status-requests\/([^/]+)\/resolve$/);
    if (method === 'POST' && resolveReqMatch) {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      const action = body.action === 'APPROVE' ? 'APPROVE' : 'REJECT';
      const result = await store.resolveStatusRequest(me.id, resolveReqMatch[1], action);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state });
    }

    // ==================== RATE ARTWORK ====================
    const rateMatch = pathname.match(/^\/api\/artworks\/([^/]+)\/rate$/);
    if (method === 'POST' && rateMatch) {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      const score = Number(body.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        return jsonResponse({ error: 'Bewertung muss zwischen 1 und 5 liegen.' }, 400);
      }
      const artwork = await store.rateArtwork(me.id, rateMatch[1], score);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ artwork, state });
    }

    // ==================== COMMENTS ====================
    const commentMatch = pathname.match(/^\/api\/artworks\/([^/]+)\/comments$/);
    if (method === 'POST' && commentMatch) {
      const me = requireAuth(authUser);
      if (!checkRateLimit(`cmt:${me.id}`, 25, 5 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Kommentare in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      const content = sanitizeText(body.content, 600);
      if (!content) return jsonResponse({ error: 'Kommentar darf nicht leer sein.' }, 400);
      const comment = await store.addComment(me.id, commentMatch[1], {
        parentCommentId: body.parent_comment_id || null,
        content
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ comment, state }, 201);
    }

    // ==================== SAVED LISTS ====================
    if (method === 'POST' && pathname === '/api/saves/toggle') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (!body.artwork_id) return jsonResponse({ error: 'artwork_id erforderlich.' }, 400);
      const listName = sanitizeText(body.list_name, 40) || 'Favoriten';
      const res = await store.toggleSaveArtwork(me.id, {
        artworkId: String(body.artwork_id),
        listName,
        forceSave: Boolean(body.force_save),
        remove: Boolean(body.remove)
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...res, state });
    }

    // ==================== DIRECT MESSAGES ====================
    if (method === 'POST' && pathname === '/api/messages') {
      const me = requireAuth(authUser);
      if (!checkRateLimit(`dm:${me.id}`, 40, 5 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Nachrichten in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      const text = sanitizeText(body.body, 1500);
      const sharedArtworkId = body.shared_artwork_id ? String(body.shared_artwork_id) : null;
      if (!text && !sharedArtworkId) {
        return jsonResponse({ error: 'Nachricht oder geteilter Beitrag erforderlich.' }, 400);
      }
      const result = await store.sendMessage(me.id, {
        recipientId: body.recipient_id || null,
        conversationId: body.conversation_id || null,
        body: text,
        sharedArtworkId
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state }, 201);
    }

    if (method === 'POST' && pathname === '/api/conversations/read') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (body.conversation_id) await store.markConversationRead(me.id, String(body.conversation_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/conversations/mute') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (body.conversation_id) {
        await store.setConversationMuted(me.id, String(body.conversation_id), Boolean(body.muted));
      }
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/conversations/delete') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (body.conversation_id) {
        await store.deleteConversationForUser(me.id, String(body.conversation_id));
      }
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
    }

    // ==================== SAFETY (BLOCK / MUTE / REPORTS) ====================
    if (method === 'POST' && pathname === '/api/safety/block') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (!body.target_user_id || body.target_user_id === me.id) {
        return jsonResponse({ error: 'Ungültiger Nutzer.' }, 400);
      }
      await store.blockUser(me.id, String(body.target_user_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/safety/unblock') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (body.target_user_id) await store.unblockUser(me.id, String(body.target_user_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/safety/mute') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (!body.target_user_id || body.target_user_id === me.id) {
        return jsonResponse({ error: 'Ungültiger Nutzer.' }, 400);
      }
      await store.muteUser(me.id, String(body.target_user_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/safety/unmute') {
      const me = requireAuth(authUser);
      const body = await readJson(req);
      if (body.target_user_id) await store.unmuteUser(me.id, String(body.target_user_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/reports') {
      const me = requireAuth(authUser);
      if (!checkRateLimit(`rep:${me.id}`, 10, 15 * 60 * 1000)) {
        return jsonResponse({ error: 'Zu viele Meldungen in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      const targetType = body.target_type === 'USER' ? 'USER' : 'ARTWORK';
      const report = await store.createReport(me.id, {
        targetType,
        artworkId: targetType === 'ARTWORK' ? body.artwork_id : null,
        reportedUserId: targetType === 'USER' ? body.reported_user_id : null,
        reason: sanitizeText(body.reason, 60) || 'SONSTIGES',
        details: sanitizeText(body.details, 600)
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ report, state }, 201);
    }

    return jsonResponse({ error: 'Endpunkt nicht gefunden.' }, 404);
  } catch (err) {
    const status = err && err.statusCode ? err.statusCode : 500;
    if (status === 500) console.error('[SPRAYMAP API Error]', err);
    return jsonResponse({ error: status === 500 ? 'Interner Serverfehler.' : err.message }, status);
  }
}
