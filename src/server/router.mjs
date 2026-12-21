/**
 * SPRAYMAP v2.0 — Core Production API Router (Web Request -> Web Response)
 * Läuft identisch auf Netlify Functions (`netlify/functions/api.mts`) und lokal (`server.js`).
 */
import { getStoreAdapter } from './db/index.mjs';
import { isNetlifyRuntime } from './env.mjs';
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
  hashRateLimitIp,
  hashSessionToken,
  isValidIsoDate,
  jsonResponse,
  makeInitials,
  parseCookies,
  sanitizeHexColor,
  sanitizeOwnUser,
  sanitizePublicUser,
  sanitizeText,
  sanitizeTransitLine,
  validateEncryptedMessageBody,
  validateEncryptedVaultString,
  validateKeyEnvelopesMap,
  validatePassword,
  validatePublicKeyJwkString,
  validateUsername,
  verifyPassword
} from './security.mjs';
import {
  deleteMediaObject,
  extractMediaKey,
  readCachedTransitCell,
  readMediaObject,
  saveUploadedImage,
  writeCachedTransitCell
} from './media.mjs';
import {
  ALLOWED_REPORT_REASONS,
  TERMS_VERSION,
  checkContentSafety,
  isAdmin,
  isModerator
} from './moderation.mjs';

const ALLOWED_STATUSES = new Set(['ACTIVE', 'OVERPAINTED', 'REMOVED', 'FADED', 'ROLLING', 'BUFFED']);

async function purgeMediaUrls(urls) {
  if (!Array.isArray(urls) || urls.length === 0) return;
  const cleanUrls = urls.filter(Boolean);
  await Promise.all(cleanUrls.map((u) => deleteMediaObject(u).catch(() => false)));
  if (isNetlifyRuntime()) {
    const tags = cleanUrls.map((u) => extractMediaKey(u)).filter(Boolean).map((k) => `media-${k}`);
    if (tags.length > 0) {
      try {
        const { purgeCache } = await import('@netlify/functions');
        await purgeCache({ tags });
      } catch (_) {}
    }
  }
}

function requireModerator(user) {
  const me = requireAuth(user);
  if (!isModerator(me)) {
    throw Object.assign(new Error('Nur für die Moderation freigeschaltet.'), { statusCode: 403 });
  }
  return me;
}

function requireAdmin(user) {
  const me = requireAuth(user);
  if (!isAdmin(me)) {
    throw Object.assign(new Error('Nur für Administratoren freigeschaltet.'), { statusCode: 403 });
  }
  return me;
}

async function requireChatTrust(store, user) {
  const me = requireAuth(user);
  if (typeof store?.getUserChatTrust !== 'function') return me;
  const trust = await store.getUserChatTrust(me.id);
  if (trust && trust.trusted) return me;
  if (trust && trust.revoked) {
    throw Object.assign(
      new Error('Dein E2EE-Chat-Zugang wurde administrativ gesperrt.'),
      { statusCode: 403 }
    );
  }
  throw Object.assign(
    new Error(
      `Der E2EE-Chat ist zum Schutz vor Missbrauch für neue Konten gesperrt. Freischaltung ab ${trust?.min_age_days || 14} Tagen Mitgliedschaft + ${trust?.min_points || 5} Community-Punkten (akt. ${trust?.account_age_days || 0} Tage, ${trust?.interaction_points || 0} Punkte) oder per Admin-Einmal-Code.`
    ),
    { statusCode: 403 }
  );
}

async function readJson(req, maxBytes = 64 * 1024) {
  const cl = Number(req.headers.get('content-length') || 0);
  if (cl > maxBytes) {
    throw Object.assign(new Error('Anfrage ist zu groß.'), { statusCode: 413 });
  }
  try {
    let raw = '';
    if (req.body && typeof req.body.getReader === 'function') {
      const reader = req.body.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch (_) {}
          throw Object.assign(new Error('Anfrage ist zu groß.'), { statusCode: 413 });
        }
        chunks.push(Buffer.from(value));
      }
      raw = Buffer.concat(chunks).toString('utf8');
    } else {
      raw = await req.text();
      if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
        throw Object.assign(new Error('Anfrage ist zu groß.'), { statusCode: 413 });
      }
    }
    if (!raw || !raw.trim()) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw Object.assign(new Error('JSON-Objekt erwartet.'), { statusCode: 400 });
    }
    return parsed;
  } catch (err) {
    if (err && err.statusCode) throw err;
    throw Object.assign(new Error('Ungültiger JSON-Request.'), { statusCode: 400 });
  }
}

async function enforceRateLimit(store, key, maxCount, windowMs) {
  if (typeof store?.consumeRateLimit === 'function') {
    try {
      return await store.consumeRateLimit(key, maxCount, windowMs);
    } catch (_) {
      return checkRateLimit(key, maxCount, windowMs);
    }
  }
  return checkRateLimit(key, maxCount, windowMs);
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
  const ipKey = hashRateLimitIp(ip);
  const store = getStoreAdapter();

  try {
    // ==================== CSRF DEFENSE-IN-DEPTH (Origin & Sec-Fetch-Site) ====================
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
      const origin = req.headers.get('origin');
      if (origin && origin !== url.origin) {
        return jsonResponse({ error: 'Ungültige Anfragequelle (CSRF-Schutz).' }, 403);
      }
      const fetchSite = (req.headers.get('sec-fetch-site') || '').toLowerCase();
      if (fetchSite === 'cross-site' || fetchSite === 'same-site') {
        return jsonResponse({ error: 'Cross-Site-Schreibzugriff blockiert (CSRF-Schutz).' }, 403);
      }
    }

    // ==================== HEALTH CHECK ====================
    if (method === 'GET' && pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        version: '2.0.0',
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
      const safeKey = extractMediaKey(mediaMatch[1]) || mediaMatch[1];
      return new Response(obj.data, {
        status: 200,
        headers: {
          'Content-Type': obj.contentType,
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          'Netlify-CDN-Cache-Control': 'public, durable, max-age=31536000',
          'Netlify-Cache-Tag': `media-${safeKey}`,
          'Content-Security-Policy': "default-src 'none'; sandbox",
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin'
        }
      });
    }

    // ==================== DYNAMIC TRANSIT CACHE (Fallback für Kleinstädte) ====================
    if (method === 'GET' && pathname === '/api/transit') {
      const cellKey = url.searchParams.get('cell') || '';
      const cached = cellKey && /^-?\d{1,4},-?\d{1,4}$/.test(cellKey) ? await readCachedTransitCell(cellKey) : null;
      if (cached && Array.isArray(cached.lines)) {
        return jsonResponse({ cached: true, source: 'blob-cache', city: cached.city || '', lines: cached.lines });
      }
      return jsonResponse({ cached: false, source: 'miss', lines: [] });
    }

    // Resolve authenticated session (optional for read endpoints, required for write endpoints)
    const { user: authUser, tokenHash } = await resolveSessionUser(req, store);

    if (method === 'POST' && pathname === '/api/transit/cache') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `transit:${me.id}`, 20, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Cache-Anfragen.' }, 429);
      }
      const body = await readJson(req, 512 * 1024);
      const cellKey = sanitizeText(body.cell_key, 32);
      if (!cellKey || !/^-?\d{1,4},-?\d{1,4}$/.test(cellKey)) {
        return jsonResponse({ error: 'Ungültiger cell_key.' }, 400);
      }
      const existing = await readCachedTransitCell(cellKey);
      if (existing && existing.updated_at && Date.now() - Date.parse(existing.updated_at) < 7 * 86400000 && Array.isArray(existing.lines) && existing.lines.length > 0) {
        return jsonResponse({ ok: true, count: existing.lines.length, skipped: true });
      }
      const rawLines = Array.isArray(body.lines) ? body.lines.slice(0, 100) : [];
      const cleanLines = rawLines.map(sanitizeTransitLine).filter(Boolean);
      if (cleanLines.length === 0) {
        return jsonResponse({ error: 'Mindestens eine gültige ÖPNV-Linie erforderlich.' }, 400);
      }
      const cityClean = sanitizeText(body.city, 60);
      const textSample = cleanLines
        .slice(0, 40)
        .map((l) => `${l.code} ${l.name} ${l.operator} ${l.description} ${(l.stations || []).slice(0, 10).join(' ')}`)
        .join(' ');
      const safetyCheck = checkContentSafety(cityClean, textSample);
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);
      await writeCachedTransitCell(cellKey, {
        cell_key: cellKey,
        city: cityClean,
        updated_at: new Date().toISOString(),
        lines: cleanLines
      });
      return jsonResponse({ ok: true, count: cleanLines.length });
    }

    // ==================== AUTHENTICATION (Pseudonym + Passwort, keine E-Mail) ====================
    if (method === 'POST' && pathname === '/api/auth/register') {
      if (!(await enforceRateLimit(store, `reg:${ipKey}`, 8, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Registrierungsversuche. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      if (body.terms_accepted !== true) {
        return jsonResponse({ error: 'Bitte akzeptiere die Nutzungsbedingungen (AGB) und nimm die Datenschutzerklärung zur Kenntnis.' }, 400);
      }
      if (body.min_age_confirmed !== true) {
        return jsonResponse({ error: 'Für die Registrierung musst du mindestens 16 Jahre alt sein (Art. 8 DSGVO).' }, 400);
      }
      const uCheck = validateUsername(body.username);
      if (!uCheck.ok) return jsonResponse({ error: uCheck.error }, 400);
      const pCheck = validatePassword(body.password);
      if (!pCheck.ok) return jsonResponse({ error: pCheck.error }, 400);
      const cleanBio = sanitizeText(body.bio, 240);
      const safetyCheck = checkContentSafety(uCheck.username, cleanBio);
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);

      const existing = await store.getUserByUsernameLower(uCheck.lower);
      if (existing) {
        return jsonResponse({ error: 'Dieser Nutzername ist bereits vergeben.' }, 409);
      }

      const palettePick = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
      const avatarColor = sanitizeHexColor(body.avatar_color, palettePick.bg);
      const avatarText = getContrastingTextColor(avatarColor);
      const passwordHash = await hashPassword(pCheck.password);

      const pubCheck = validatePublicKeyJwkString(body.public_key);
      if (!pubCheck.ok) return jsonResponse({ error: pubCheck.error }, 400);
      const vaultCheck = validateEncryptedVaultString(body.encrypted_private_key);
      if (!vaultCheck.ok) return jsonResponse({ error: vaultCheck.error }, 400);

      const created = await store.createUser({
        username: uCheck.username,
        usernameLower: uCheck.lower,
        passwordHash,
        bio: cleanBio,
        avatarColor,
        avatarText,
        avatarInitials: makeInitials(uCheck.username),
        termsVersion: TERMS_VERSION,
        publicKey: pubCheck.value,
        encryptedPrivateKey: pubCheck.value ? vaultCheck.value : null
      });

      let inviteApplied = false;
      let inviteError = null;
      const rawInvite = sanitizeText(body.invite_code, 32);
      if (rawInvite && typeof store.redeemChatInvite === 'function') {
        try {
          await store.redeemChatInvite(created.id, rawInvite);
          inviteApplied = true;
        } catch (invErr) {
          inviteError = invErr.message || 'Einladungscode ungültig.';
        }
      }

      if (tokenHash) await store.deleteSession(tokenHash).catch(() => {});
      const rawToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
      await store.createSession(created.id, hashSessionToken(rawToken), expiresAt);

      const state = await store.getBootstrapState(created.id);
      return jsonResponse(
        { user: state.currentUser || sanitizeOwnUser(created), invite_applied: inviteApplied, invite_error: inviteError, state },
        201,
        { 'Set-Cookie': buildSetSessionCookie(rawToken, req) }
      );
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      if (!(await enforceRateLimit(store, `login:ip:${ipKey}`, 15, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Anmeldeversuche. Bitte 15 Minuten warten.' }, 429);
      }
      const body = await readJson(req);
      const rawUser = String(body.username || '').trim().replace(/^@+/, '').toLowerCase();
      const rawPw = String(body.password || '');
      if (!rawUser || !rawPw) {
        return jsonResponse({ error: 'Nutzername und Passwort sind erforderlich.' }, 400);
      }
      // IP+Username-Limit verhindert globalen Account-Lockout-DoS durch fremde Angreifer
      if (!(await enforceRateLimit(store, `login:ipu:${ipKey}:${rawUser.slice(0, 32)}`, 10, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Anmeldeversuche für dieses Konto. Bitte 15 Minuten warten.' }, 429);
      }
      if (!(await enforceRateLimit(store, `login:u:${rawUser.slice(0, 32)}`, 45, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Anmeldeversuche für dieses Konto. Bitte 15 Minuten warten.' }, 429);
      }

      const found = await store.getUserByUsernameLower(rawUser);
      const pwValid = await verifyPassword(rawPw, found ? found.password_hash : null);
      if (!found || !pwValid) {
        return jsonResponse({ error: 'Nutzername oder Passwort ungültig.' }, 401);
      }
      if (found.is_suspended) {
        const why = found.suspension_reason ? ` Grund: ${found.suspension_reason}` : '';
        return jsonResponse({ error: `Dieses Konto wurde durch die Moderation gesperrt.${why}` }, 403);
      }

      if (tokenHash) await store.deleteSession(tokenHash).catch(() => {});
      const rawToken = generateSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
      await store.createSession(found.id, hashSessionToken(rawToken), expiresAt);

      const state = await store.getBootstrapState(found.id);
      return jsonResponse(
        { user: state.currentUser || sanitizeOwnUser(found), state },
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
      if (!(await enforceRateLimit(store, `prof:${me.id}`, 25, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Profil-Änderungen in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);

      const patch = {};
      if (body.bio !== undefined) {
        patch.bio = sanitizeText(body.bio, 240);
        const safetyCheck = checkContentSafety(patch.bio);
        if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);
      }
      if (body.avatar_color !== undefined) {
        patch.avatarColor = sanitizeHexColor(body.avatar_color, me.avatar_color);
        patch.avatarText = getContrastingTextColor(patch.avatarColor);
      }
      if (body.allow_dms === 'ALL' || body.allow_dms === 'NONE') {
        patch.allowDms = body.allow_dms;
      }
      let passwordChanged = false;
      if (body.new_password) {
        if (!(await enforceRateLimit(store, `pw:${me.id}`, 8, 15 * 60 * 1000))) {
          return jsonResponse({ error: 'Zu viele Passwort-Änderungsversuche. Bitte kurz warten.' }, 429);
        }
        if (!(await verifyPassword(String(body.current_password || ''), me.password_hash))) {
          return jsonResponse({ error: 'Aktuelles Passwort ist nicht korrekt.' }, 403);
        }
        const pwCheck = validatePassword(body.new_password);
        if (!pwCheck.ok) return jsonResponse({ error: pwCheck.error }, 400);
        patch.passwordHash = await hashPassword(pwCheck.password);
        passwordChanged = true;
        if (body.encrypted_private_key !== undefined) {
          const vaultCheck = validateEncryptedVaultString(body.encrypted_private_key);
          if (!vaultCheck.ok) return jsonResponse({ error: vaultCheck.error }, 400);
          patch.encryptedPrivateKey = vaultCheck.value;
        }
      }

      await store.updateUserProfile(me.id, patch);
      let rotatedCookie = null;
      if (passwordChanged) {
        // Alte Sessions inkl. aktuellem Token invalidieren & frisches Session-Token ausstellen (Session Rotation)
        const nextRawToken = generateSessionToken();
        const nextTokenHash = hashSessionToken(nextRawToken);
        const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
        await store.createSession(me.id, nextTokenHash, expiresAt);
        if (typeof store.deleteOtherSessions === 'function') {
          await store.deleteOtherSessions(me.id, nextTokenHash);
        } else if (tokenHash) {
          await store.deleteSession(tokenHash).catch(() => {});
        }
        rotatedCookie = buildSetSessionCookie(nextRawToken, req);
      }
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state }, 200, rotatedCookie ? { 'Set-Cookie': rotatedCookie } : {});
    }

    if (method === 'POST' && pathname === '/api/users/me/keys') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `keys:${me.id}`, 8, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Schlüssel-Anfragen. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      if (!(await verifyPassword(String(body.password || ''), me.password_hash))) {
        return jsonResponse({ error: 'Passwort ist nicht korrekt.' }, 403);
      }
      const pubCheck = validatePublicKeyJwkString(body.public_key);
      if (!pubCheck.ok || !pubCheck.value) {
        return jsonResponse({ error: pubCheck.error || 'Öffentlicher Schlüssel erforderlich.' }, 400);
      }
      const vaultCheck = validateEncryptedVaultString(body.encrypted_private_key);
      if (!vaultCheck.ok || !vaultCheck.value) {
        return jsonResponse({ error: vaultCheck.error || 'Verschlüsselter Schlüssel-Tresor erforderlich.' }, 400);
      }
      await store.updateUserProfile(me.id, {
        publicKey: pubCheck.value,
        encryptedPrivateKey: vaultCheck.value
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
    }

    // Separates Zero-Knowledge Tresor-Passwort (Chat-PIN) aktualisieren — neuer Tresor-Schlüssel erreicht nie den Server!
    if (method === 'POST' && pathname === '/api/users/me/vault') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `vault:${me.id}`, 8, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Tresor-Aktualisierungen. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      // Account-Passwort als Re-Authentifizierung prüfen, damit ein gekapertes Cookie den Tresor nicht überschreiben kann
      if (!(await verifyPassword(String(body.account_password || ''), me.password_hash))) {
        return jsonResponse({ error: 'Bitte bestätige die Änderung mit deinem Account-Login-Passwort.' }, 403);
      }
      const vaultCheck = validateEncryptedVaultString(body.encrypted_private_key);
      if (!vaultCheck.ok || !vaultCheck.value) {
        return jsonResponse({ error: vaultCheck.error || 'Verschlüsselter Schlüssel-Tresor erforderlich.' }, 400);
      }
      await store.updateUserProfile(me.id, { encryptedPrivateKey: vaultCheck.value });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
    }

    if (method === 'GET' && pathname === '/api/users/me/export') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `export:${me.id}`, 6, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Datenexport-Anfragen. Bitte kurz warten.' }, 429);
      }
      const exported = await store.exportUserData(me.id);
      return jsonResponse(exported, 200, {
        'Content-Disposition': `attachment; filename="spraymap-datenexport-${me.username}.json"`
      });
    }

    if (method === 'DELETE' && pathname === '/api/users/me') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `delacc:${me.id}`, 5, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Versuche. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      if (!(await verifyPassword(String(body.password || ''), me.password_hash))) {
        return jsonResponse({ error: 'Passwort zur Bestätigung ist nicht korrekt.' }, 403);
      }
      const deleteUploads = body.delete_uploads !== false;
      const result = await store.deleteUserAccount(me.id, { deleteUploads });
      await purgeMediaUrls(result?.deletedMediaUrls);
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
      const rateKey = authUser ? `nearby:${authUser.id}` : `nearby:ip:${ipKey}`;
      if (!(await enforceRateLimit(store, rateKey, 60, 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Anfragen. Bitte kurz warten.' }, 429);
      }
      const lat = parseFloat(url.searchParams.get('lat'));
      const lng = parseFloat(url.searchParams.get('lng'));
      const rawRadius = parseFloat(url.searchParams.get('radius') || '15');
      const radius = Number.isFinite(rawRadius) ? Math.min(Math.max(rawRadius, 1), 500) : 15;
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return jsonResponse({ error: 'Gültige lat und lng erforderlich.' }, 400);
      }
      const matches = await store.findNearbySpots(lat, lng, radius);
      return jsonResponse({ radius_m: radius, query: { lat, lng }, matches });
    }

    // ==================== GLOBAL SEARCH ====================
    if (method === 'GET' && pathname === '/api/search') {
      const rateKey = authUser ? `search:${authUser.id}` : `search:ip:${ipKey}`;
      if (!(await enforceRateLimit(store, rateKey, 50, 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Suchanfragen. Bitte kurz warten.' }, 429);
      }
      const q = sanitizeText(url.searchParams.get('q'), 80);
      if (!q) {
        return jsonResponse({ query: '', users: [], lines: [], stores: [], halls: [], categories: [], artworks: [] });
      }
      const results = await store.searchAll(q, authUser ? authUser.id : null);
      return jsonResponse(results);
    }

    // ==================== UPLOAD ARTWORK ====================
    if (method === 'POST' && pathname === '/api/artworks') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `upload:${me.id}`, 12, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Uploads in kurzer Zeit. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req, 6 * 1024 * 1024);
      const title = sanitizeText(body.title, 90);
      if (!title) return jsonResponse({ error: 'Titel ist erforderlich.' }, 400);
      if (body.panorama_confirmed !== true) {
        return jsonResponse({ error: 'Bitte bestätige Eigenaufnahme & Panoramafreiheit (§ 59 UrhG).' }, 400);
      }
      if (body.no_persons_confirmed !== true) {
        return jsonResponse({ error: 'Bitte bestätige, dass keine erkennbaren Personen, keine Kfz-Kennzeichen und keine verbotenen Inhalte im Bild sind (§ 22 KUG / DSGVO).' }, 400);
      }
      if (!body.image_data_url) {
        return jsonResponse({ error: 'Bitte wähle ein Foto zum Hochladen aus.' }, 400);
      }

      const targetType = body.target_type === 'TRANSIT' ? 'TRANSIT' : 'SPOT';
      const lat = parseFloat(body.lat);
      const lng = parseFloat(body.lng);
      if (targetType === 'SPOT' && !body.spot_id && (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180)) {
        return jsonResponse({ error: 'Gültige GPS-Koordinaten auf der Karte wählen.' }, 400);
      }

      const cleanOsmLine = body.osm_line ? sanitizeTransitLine(body.osm_line) : null;
      const descriptionClean = sanitizeText(body.description, 1000);
      const addressClean = sanitizeText(body.address_label, 120) || 'Kartierter Spot';
      const districtClean = sanitizeText(body.district, 60);
      const spotDescriptionClean = sanitizeText(body.spot_description, 240);
      const rollingStockClean = sanitizeText(body.rolling_stock, 60);
      const trainFormatClean = sanitizeText(body.train_format, 40);
      const sightingStationClean = sanitizeText(body.sighting_station, 80);
      const artistClean = sanitizeText(body.artist_name, 60);
      const crewClean = sanitizeText(body.crew, 40);
      const tags = String(body.tags || '')
        .slice(0, 600)
        .split(',')
        .map((t) => t.trim().replace(/^#/, '').toLowerCase().slice(0, 32))
        .filter(Boolean)
        .slice(0, 12);

      const safetyCheck = checkContentSafety(
        title,
        descriptionClean,
        addressClean,
        districtClean,
        spotDescriptionClean,
        rollingStockClean,
        trainFormatClean,
        sightingStationClean,
        artistClean,
        crewClean,
        tags.join(' '),
        cleanOsmLine ? `${cleanOsmLine.name} ${cleanOsmLine.code} ${cleanOsmLine.description}` : ''
      );
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);

      const savedMain = await saveUploadedImage(body.image_data_url, 'art');
      if (!savedMain.ok) return jsonResponse({ error: savedMain.error }, 400);

      let thumbUrl = savedMain.url;
      if (body.thumbnail_data_url && typeof body.thumbnail_data_url === 'string') {
        const savedThumb = await saveUploadedImage(body.thumbnail_data_url, 'thumb');
        if (savedThumb.ok) thumbUrl = savedThumb.url;
      }

      const rawCap = String(body.captured_at || '').trim();
      const capturedAt = isValidIsoDate(rawCap) ? rawCap : new Date().toISOString().slice(0, 10);

      let artwork;
      try {
        artwork = await store.createArtwork(me.id, {
          targetType,
          actorIsModerator: isModerator(me),
          imageUrl: savedMain.url,
          thumbnailUrl: thumbUrl,
          spotId: body.spot_id || null,
          markPreviousOverpainted: Boolean(body.mark_previous_overpainted),
          lat,
          lng,
          addressLabel: addressClean,
          district: districtClean,
          spotDescription: spotDescriptionClean,
          transitLineId: body.transit_line_id ? sanitizeText(body.transit_line_id, 80) : null,
          osmLine: cleanOsmLine,
          rollingStock: rollingStockClean,
          trainFormat: trainFormatClean,
          sightingStation: sightingStationClean,
          title,
          description: descriptionClean,
          capturedAt,
          style: sanitizeText(body.style, 40),
          surface: sanitizeText(body.surface, 40),
          artistName: artistClean,
          crew: crewClean,
          isOwnArtwork: Boolean(body.is_own_artwork),
          anonymousUpload: Boolean(body.anonymous_upload),
          commentsDisabled: Boolean(body.comments_disabled),
          tags
        });
      } catch (err) {
        // Verwaiste Blobs bei DB-Fehler sofort bereinigen!
        await purgeMediaUrls(thumbUrl !== savedMain.url ? [savedMain.url, thumbUrl] : [savedMain.url]);
        throw err;
      }

      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ artwork, state }, 201);
    }

    // ==================== DELETE OWN ARTWORK (OR MODERATOR TAKEDOWN) ====================
    const deleteAwMatch = pathname.match(/^\/api\/artworks\/([^/]+)$/);
    if (method === 'DELETE' && deleteAwMatch) {
      const me = requireAuth(authUser);
      const delRes = await store.deleteArtwork(me.id, deleteAwMatch[1], { forceModerator: isModerator(me) });
      await purgeMediaUrls(delRes?.deletedMediaUrls);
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
      if (!(await enforceRateLimit(store, `rate:${me.id}`, 60, 5 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Bewertungen in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      const score = Number(body.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) {
        return jsonResponse({ error: 'Bewertung muss zwischen 1 und 5 liegen.' }, 400);
      }
      const artwork = await store.rateArtwork(me.id, rateMatch[1], score);
      const chatTrust = typeof store.getUserChatTrust === 'function' ? await store.getUserChatTrust(me.id) : null;
      return jsonResponse({
        ok: true,
        artwork,
        my_rating: { user_id: me.id, artwork_id: rateMatch[1], score },
        chat_trust: chatTrust
      });
    }

    // ==================== COMMENTS ====================
    const commentMatch = pathname.match(/^\/api\/artworks\/([^/]+)\/comments$/);
    if (method === 'POST' && commentMatch) {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `cmt:${me.id}`, 25, 5 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Kommentare in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      const content = sanitizeText(body.content, 600);
      if (!content) return jsonResponse({ error: 'Kommentar darf nicht leer sein.' }, 400);
      const safetyCheck = checkContentSafety(content);
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);
      const comment = await store.addComment(me.id, commentMatch[1], {
        parentCommentId: body.parent_comment_id || null,
        content
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ comment, state }, 201);
    }

    const deleteCmtMatch = pathname.match(/^\/api\/comments\/([^/]+)$/);
    if (method === 'DELETE' && deleteCmtMatch) {
      const me = requireAuth(authUser);
      await store.deleteComment(me.id, deleteCmtMatch[1], { forceModerator: isModerator(me) });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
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

    // ==================== E2EE CHAT TRUST & INVITES ====================
    // Nur Admins dürfen Einmal-Einladungscodes erstellen (wird nach 1× Einlösen automatisch gelöscht)
    if (method === 'POST' && (pathname === '/api/chat-invites' || pathname === '/api/admin/chat-invites')) {
      const admin = requireAdmin(authUser);
      if (!(await enforceRateLimit(store, `inv-create:${admin.id}`, 30, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Einladungscodes in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req).catch(() => ({}));
      const rawTtl = Number(body.ttl_days);
      const ttlDays = Number.isFinite(rawTtl) ? Math.max(1, Math.min(90, Math.round(rawTtl))) : 30;
      const invite = await store.createChatInvite(admin.id, { ttlDays });
      const state = await store.getBootstrapState(admin.id);
      return jsonResponse({ ok: true, invite, state }, 201);
    }

    const adminDelInviteMatch = pathname.match(/^\/api\/admin\/chat-invites\/([^/]+)$/);
    if (method === 'DELETE' && adminDelInviteMatch) {
      const admin = requireAdmin(authUser);
      let decodedCode = '';
      try {
        decodedCode = decodeURIComponent(adminDelInviteMatch[1]);
      } catch (_) {
        return jsonResponse({ error: 'Ungültiger Einladungscode.' }, 400);
      }
      const deleted = await store.deleteChatInvite(decodedCode);
      const state = await store.getBootstrapState(admin.id);
      return jsonResponse({ ok: true, ...deleted, state }, 200);
    }

    if (method === 'POST' && pathname === '/api/chat-invites/redeem') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `inv-redeem:${me.id}`, 10, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Versuche. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      const res = await store.redeemChatInvite(me.id, body.code);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, ...res, state }, 200);
    }

    // ==================== DIRECT MESSAGES & GROUP CHATS (E2EE) ====================
    if (method === 'POST' && pathname === '/api/conversations/direct') {
      const me = await requireChatTrust(store, authUser);
      const body = await readJson(req);
      const recipientId = body.recipient_id ? String(body.recipient_id) : '';
      const envCheck = validateKeyEnvelopesMap(body.key_envelopes);
      if (!envCheck.ok) return jsonResponse({ error: envCheck.error }, 400);
      const result = await store.ensureDirectConversation(me.id, recipientId, { keyEnvelopes: envCheck.value });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state }, 200);
    }

    if (method === 'POST' && pathname === '/api/messages') {
      const me = await requireChatTrust(store, authUser);
      if (!(await enforceRateLimit(store, `dm:${me.id}`, 40, 5 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Nachrichten in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      const isEncrypted = Boolean(body.is_encrypted);
      const sharedArtworkId = body.shared_artwork_id ? String(body.shared_artwork_id) : null;
      let storedBody = '';
      let keyVersion = 0;

      if (isEncrypted) {
        const encCheck = validateEncryptedMessageBody(body.body);
        if (!encCheck.ok) return jsonResponse({ error: encCheck.error }, 400);
        storedBody = encCheck.value;
        const parsedVer = Number(body.key_version ?? 1);
        if (!Number.isInteger(parsedVer) || parsedVer < 1 || parsedVer > 1000000) {
          return jsonResponse({ error: 'Ungültige Schlüssel-Version.' }, 400);
        }
        keyVersion = parsedVer;
      } else {
        const text = sanitizeText(body.body, 1500);
        if (!text && !sharedArtworkId) {
          return jsonResponse({ error: 'Nachricht oder geteilter Beitrag erforderlich.' }, 400);
        }
        const safetyCheck = checkContentSafety(text);
        if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);
        storedBody = text;
      }

      const result = await store.sendMessage(me.id, {
        recipientId: body.recipient_id || null,
        conversationId: body.conversation_id || null,
        body: storedBody,
        sharedArtworkId,
        isEncrypted,
        keyVersion
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state }, 201);
    }

    const delMsgMatch = pathname.match(/^\/api\/messages\/([^/]+)$/);
    if (method === 'DELETE' && delMsgMatch) {
      const me = requireAuth(authUser);
      const result = await store.deleteMessage(me.id, delMsgMatch[1], { isSiteAdmin: false });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state });
    }

    if (method === 'POST' && pathname === '/api/conversations/group') {
      const me = await requireChatTrust(store, authUser);
      if (!(await enforceRateLimit(store, `grp:${me.id}`, 12, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Gruppen in kurzer Zeit erstellt.' }, 429);
      }
      const body = await readJson(req);
      const title = sanitizeText(body.title, 60);
      if (title.length < 2) {
        return jsonResponse({ error: 'Bitte gib einen Gruppennamen (mind. 2 Zeichen) ein.' }, 400);
      }
      const safetyCheck = checkContentSafety(title);
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);
      const memberIds = Array.isArray(body.member_ids) ? body.member_ids.map(String) : [];
      const avatarColor = sanitizeHexColor(body.avatar_color, '#38bdf8');
      const envCheck = validateKeyEnvelopesMap(body.key_envelopes);
      if (!envCheck.ok) return jsonResponse({ error: envCheck.error }, 400);
      const result = await store.createGroupConversation(me.id, {
        title,
        memberIds,
        avatarColor,
        keyEnvelopes: envCheck.value
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state }, 201);
    }

    const convKeysMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/keys$/);
    if (method === 'POST' && convKeysMatch) {
      const me = await requireChatTrust(store, authUser);
      const body = await readJson(req);
      const keyVersion = Number(body.key_version ?? 1);
      if (!Number.isInteger(keyVersion) || keyVersion < 1 || keyVersion > 1000000) {
        return jsonResponse({ error: 'Ungültige Schlüssel-Version.' }, 400);
      }
      const envCheck = validateKeyEnvelopesMap(body.key_envelopes);
      if (!envCheck.ok || !envCheck.value) {
        return jsonResponse({ error: envCheck.error || 'Schlüssel-Pakete erforderlich.' }, 400);
      }
      // Strikt Zero-Knowledge: niemals Admin-/Mod-Bypass für fremde E2EE-Chats!
      const res = await store.setConversationKeys(me.id, convKeysMatch[1], {
        keyVersion,
        keyEnvelopes: envCheck.value,
        isSiteAdmin: false
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, ...res, state });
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
        await store.deleteConversationForUser(me.id, String(body.conversation_id), {
          isSiteAdmin: false,
          mode: body.mode === 'delete_all' ? 'delete_all' : body.mode === 'leave' ? 'leave' : 'auto'
        });
      }
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, state });
    }

    const convMembersMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/members$/);
    if (method === 'POST' && convMembersMatch) {
      const me = await requireChatTrust(store, authUser);
      const body = await readJson(req);
      const userIds = Array.isArray(body.user_ids)
        ? body.user_ids.map(String)
        : body.user_id
          ? [String(body.user_id)]
          : [];
      if (userIds.length === 0) {
        return jsonResponse({ error: 'Bitte wähle mindestens einen Nutzer aus.' }, 400);
      }
      const rawKv = body.key_version !== undefined && body.key_version !== null ? Number(body.key_version) : 0;
      if (!Number.isInteger(rawKv) || rawKv < 0 || rawKv > 1000000) {
        return jsonResponse({ error: 'Ungültige Schlüssel-Version.' }, 400);
      }
      const envCheck = validateKeyEnvelopesMap(body.key_envelopes);
      if (!envCheck.ok) return jsonResponse({ error: envCheck.error }, 400);
      const res = await store.addGroupMembers(me.id, convMembersMatch[1], userIds, {
        isSiteAdmin: false,
        keyVersion: rawKv,
        keyEnvelopes: envCheck.value
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, ...res, state });
    }

    const convMemberItemMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/members\/([^/]+)$/);
    if (method === 'DELETE' && convMemberItemMatch) {
      const me = requireAuth(authUser);
      const targetMemberId = convMemberItemMatch[2];
      // Selbst-Austritt bleibt immer erlaubt; andere entfernen erfordert aktiven Chat-Trust
      if (targetMemberId !== me.id) await requireChatTrust(store, authUser);
      const res = await store.removeGroupMember(me.id, convMemberItemMatch[1], targetMemberId, {
        isSiteAdmin: false
      });
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...res, state });
    }

    const convItemMatch = pathname.match(/^\/api\/conversations\/([^/]+)$/);
    if (method === 'PATCH' && convItemMatch) {
      const me = await requireChatTrust(store, authUser);
      const body = await readJson(req);
      const patch = { isSiteAdmin: false };
      if (body.title !== undefined) {
        const title = sanitizeText(body.title, 60);
        if (title.length < 2) {
          return jsonResponse({ error: 'Gruppenname muss mindestens 2 Zeichen lang sein.' }, 400);
        }
        const safetyCheck = checkContentSafety(title);
        if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);
        patch.title = title;
      }
      if (body.avatar_color !== undefined) {
        patch.avatarColor = sanitizeHexColor(body.avatar_color, '#38bdf8');
      }
      const updated = await store.updateGroupConversation(me.id, convItemMatch[1], patch);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ok: true, conversation: updated, state });
    }

    // ==================== FOLLOWS (FOLGEN / ENTFOLGEN) ====================
    if (method === 'POST' && pathname === '/api/follows/toggle') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `follow:${me.id}`, 40, 5 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Aktionen in kurzer Zeit. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      const targetUserId = body.target_user_id ? String(body.target_user_id) : '';
      const result = await store.toggleFollowUser(me.id, targetUserId);
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ ...result, state });
    }

    // ==================== SAFETY (BLOCK / MUTE / REPORTS) ====================
    if (method === 'POST' && pathname === '/api/safety/block') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `safety:${me.id}`, 30, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Aktionen in kurzer Zeit.' }, 429);
      }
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
      if (!(await enforceRateLimit(store, `safety:${me.id}`, 30, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Aktionen in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      if (body.target_user_id) await store.unblockUser(me.id, String(body.target_user_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    if (method === 'POST' && pathname === '/api/safety/mute') {
      const me = requireAuth(authUser);
      if (!(await enforceRateLimit(store, `safety:${me.id}`, 30, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Aktionen in kurzer Zeit.' }, 429);
      }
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
      if (!(await enforceRateLimit(store, `safety:${me.id}`, 30, 10 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Aktionen in kurzer Zeit.' }, 429);
      }
      const body = await readJson(req);
      if (body.target_user_id) await store.unmuteUser(me.id, String(body.target_user_id));
      const state = await store.getBootstrapState(me.id);
      return jsonResponse({ state });
    }

    // ==================== DSA ART. 16 NOTICE-AND-TAKEDOWN (NUTZER & NICHT-NUTZER!) ====================
    if (method === 'POST' && pathname === '/api/reports') {
      const rateKey = authUser ? `rep:${authUser.id}` : `rep:ip:${ipKey}`;
      if (!(await enforceRateLimit(store, rateKey, 10, 15 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Meldungen in kurzer Zeit. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      const rawType = String(body.target_type || 'GENERAL').toUpperCase();
      const targetType = ['ARTWORK', 'USER', 'COMMENT', 'GENERAL'].includes(rawType) ? rawType : 'GENERAL';
      const rawReason = String(body.reason || 'SONSTIGES').toUpperCase();
      const reason = ALLOWED_REPORT_REASONS.has(rawReason) ? rawReason : 'SONSTIGES';
      const details = sanitizeText(body.details, 1200);
      const targetUrl = sanitizeText(body.target_url, 300);
      const reporterContact = sanitizeText(body.reporter_contact, 160);

      if (body.good_faith_confirmed !== true) {
        return jsonResponse({ error: 'Bitte bestätige die Richtigkeit deiner Angaben nach bestem Wissen und Gewissen (Art. 16 DSA).' }, 400);
      }
      if (targetType === 'GENERAL' && details.length < 10) {
        return jsonResponse({ error: 'Bitte beschreibe kurz (mind. 10 Zeichen), welcher Inhalt oder Verstoß gemeldet wird.' }, 400);
      }

      const report = await store.createReport(authUser ? authUser.id : null, {
        targetType,
        artworkId: targetType === 'ARTWORK' && body.artwork_id ? String(body.artwork_id) : null,
        reportedUserId: targetType === 'USER' && body.reported_user_id ? String(body.reported_user_id) : null,
        commentId: targetType === 'COMMENT' && body.comment_id ? String(body.comment_id) : null,
        targetUrl,
        reporterContact,
        goodFaithConfirmed: true,
        reason,
        details
      });
      const state = await store.getBootstrapState(authUser ? authUser.id : null);
      return jsonResponse({ report, receipt_id: report.id, state }, 201);
    }

    // ==================== MODERATION QUEUE & TAKEDOWN (MODERATOR / ADMIN) ====================
    if (method === 'GET' && pathname === '/api/moderation/reports') {
      requireModerator(authUser);
      const reports = await store.listModerationReports();
      return jsonResponse({ reports });
    }

    const resolveModReportMatch = pathname.match(/^\/api\/moderation\/reports\/([^/]+)\/resolve$/);
    if (method === 'POST' && resolveModReportMatch) {
      const mod = requireModerator(authUser);
      const body = await readJson(req);
      const action = ['DELETE_ARTWORK', 'DELETE_COMMENT', 'SUSPEND_USER', 'NONE'].includes(body.action)
        ? body.action
        : 'NONE';
      if (action === 'SUSPEND_USER' && !isAdmin(mod)) {
        return jsonResponse({ error: 'Nur Administratoren dürfen Benutzerkonten sperren.' }, 403);
      }
      const status = body.status === 'REVIEWED' ? 'REVIEWED' : 'RESOLVED';
      const result = await store.resolveModerationReport(mod.id, resolveModReportMatch[1], {
        status,
        action,
        actorRole: mod.role,
        resolutionNote: sanitizeText(body.resolution_note, 500)
      });
      await purgeMediaUrls(result?.deletedMediaUrls);
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, report: result.report, state });
    }

    const modDelAwMatch = pathname.match(/^\/api\/moderation\/artworks\/([^/]+)$/);
    if (method === 'DELETE' && modDelAwMatch) {
      const mod = requireModerator(authUser);
      const delRes = await store.deleteArtwork(mod.id, modDelAwMatch[1], { forceModerator: true });
      await purgeMediaUrls(delRes?.deletedMediaUrls);
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, state });
    }

    const modDelCmtMatch = pathname.match(/^\/api\/moderation\/comments\/([^/]+)$/);
    if (method === 'DELETE' && modDelCmtMatch) {
      const mod = requireModerator(authUser);
      await store.deleteComment(mod.id, modDelCmtMatch[1], { forceModerator: true });
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, state });
    }

    // ==================== SUBMIT: SHOPS, HALLS OF FAME & FEATURE-IDEEN (MIT & OHNE KONTO) ====================
    if (method === 'POST' && (pathname === '/api/store-submissions' || pathname === '/api/place-submissions')) {
      const rateKey = authUser ? `stsub:${authUser.id}` : `stsub:ip:${ipKey}`;
      if (!(await enforceRateLimit(store, rateKey, 6, 30 * 60 * 1000))) {
        return jsonResponse({ error: 'Zu viele Einreichungen in kurzer Zeit. Bitte kurz warten.' }, 429);
      }
      const body = await readJson(req);
      const rawKind = String(body.kind || 'STORE').toUpperCase();
      const kind = rawKind === 'HOF' ? 'HOF' : rawKind === 'FEATURE' ? 'FEATURE' : 'STORE';

      let name = '';
      let city = '';
      let address = '';
      let hours = '';
      let description = '';
      let contactInfo = '';
      let brands = [];
      let lat = null;
      let lng = null;

      if (kind === 'FEATURE') {
        name = sanitizeText(body.name || body.title, 100);
        city = sanitizeText(body.city || body.category, 60) || 'Allgemein';
        address = sanitizeText(body.address || body.priority, 60) || 'Wichtig';
        description = sanitizeText(body.description, 1000);
        contactInfo = sanitizeText(body.contact_info, 160);
        if (name.length < 3) {
          return jsonResponse({ error: 'Bitte gib einen kurzen Titel für deine Feature-Idee an (mind. 3 Zeichen).' }, 400);
        }
        if (description.length < 8) {
          return jsonResponse({ error: 'Bitte beschreibe kurz, was dir fehlt oder wie das Feature funktionieren soll (mind. 8 Zeichen).' }, 400);
        }
      } else {
        if (kind === 'HOF') {
          if (body.is_legal_hall_confirmed !== true && body.is_physical_store_confirmed !== true) {
            return jsonResponse({ error: 'Bitte bestätige, dass es sich nach deinem Kenntnisstand um eine legal freigegebene Hall of Fame handelt.' }, 400);
          }
        } else if (body.is_physical_store_confirmed !== true) {
          return jsonResponse({ error: 'Bitte bestätige, dass es sich um ein reales, lokales Ladengeschäft vor Ort handelt (kein reiner Online-Shop).' }, 400);
        }
        name = sanitizeText(body.name, 90);
        city = sanitizeText(body.city, 60);
        address = sanitizeText(body.address, 160);
        if (name.length < 2 || city.length < 2 || address.length < 5) {
          return jsonResponse({ error: 'Bitte gib Name, Stadt und Adresse / genaue Lage an.' }, 400);
        }
        hours = sanitizeText(body.hours || body.surface, 120);
        description = sanitizeText(body.description, 500);
        contactInfo = sanitizeText(body.contact_info, 160);
        const rawBrands = Array.isArray(body.brands) ? body.brands : String(body.brands || body.rules || '').split(',');
        brands = [...new Set(rawBrands.map((b) => sanitizeText(b, 60)).filter(Boolean))].slice(0, 12);

        if (body.lat !== undefined && body.lat !== null && body.lat !== '' && body.lng !== undefined && body.lng !== null && body.lng !== '') {
          const pLat = Number(body.lat);
          const pLng = Number(body.lng);
          if (!Number.isFinite(pLat) || !Number.isFinite(pLng) || pLat < -90 || pLat > 90 || pLng < -180 || pLng > 180) {
            return jsonResponse({ error: 'Ungültige Koordinaten angegeben.' }, 400);
          }
          lat = pLat;
          lng = pLng;
        }
      }

      const safetyCheck = checkContentSafety(name, city, address, hours, description, brands.join(' '));
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);

      const submission = await store.createStoreSubmission(authUser ? authUser.id : null, {
        kind,
        name,
        city,
        address,
        lat,
        lng,
        hours,
        brands,
        description,
        contactInfo
      });
      return jsonResponse({ ok: true, submission }, 201);
    }

    const adminStoreSubMatch = pathname.match(/^\/api\/admin\/store-submissions\/([^/]+)\/review$/);
    if (method === 'POST' && adminStoreSubMatch) {
      const mod = requireModerator(authUser);
      const body = await readJson(req);
      const decision = String(body.decision || '').toUpperCase() === 'APPROVE' ? 'APPROVE' : 'REJECT';
      const lat = body.lat !== undefined && body.lat !== null && body.lat !== '' ? Number(body.lat) : undefined;
      const lng = body.lng !== undefined && body.lng !== null && body.lng !== '' ? Number(body.lng) : undefined;
      const reviewNote = sanitizeText(body.review_note, 300);
      const result = await store.reviewStoreSubmission(mod.id, adminStoreSubMatch[1], {
        decision,
        lat: Number.isFinite(lat) ? lat : undefined,
        lng: Number.isFinite(lng) ? lng : undefined,
        reviewNote
      });
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, ...result, state }, 200);
    }

    // ==================== FULL ADMIN MANAGEMENT CONSOLE (/api/admin/*) ====================
    if (method === 'GET' && pathname === '/api/admin/overview') {
      const mod = requireModerator(authUser);
      const overview = await store.getAdminOverview();
      if (!isAdmin(mod)) {
        overview.chat_invites = [];
        if (overview.stats) overview.stats.active_chat_invites = 0;
      }
      return jsonResponse(overview);
    }

    const adminUserUploadsMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/uploads$/);
    if (method === 'DELETE' && adminUserUploadsMatch) {
      const admin = requireAdmin(authUser);
      const targetId = adminUserUploadsMatch[1];
      const delRes = await store.adminDeleteUserUploads(targetId);
      await purgeMediaUrls(delRes?.deletedMediaUrls);
      const state = await store.getBootstrapState(admin.id);
      return jsonResponse({ ok: true, deleted_count: delRes.deletedCount, state });
    }

    const adminUserMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (method === 'PATCH' && adminUserMatch) {
      const admin = requireAdmin(authUser);
      const targetId = adminUserMatch[1];
      if (targetId === admin.id) {
        return jsonResponse({ error: 'Du kannst deine eigene Admin-Rolle oder Sperrung hier nicht ändern.' }, 400);
      }
      const body = await readJson(req);
      const role = body.role && ['USER', 'MODERATOR', 'ADMIN'].includes(String(body.role).toUpperCase())
        ? String(body.role).toUpperCase()
        : undefined;
      const isSuspended = body.is_suspended !== undefined ? Boolean(body.is_suspended) : undefined;
      const suspensionReason = body.suspension_reason !== undefined ? sanitizeText(body.suspension_reason, 240) : undefined;
      const chatTrusted = body.chat_trusted !== undefined ? Boolean(body.chat_trusted) : undefined;
      const updated = await store.adminUpdateUser(targetId, {
        role,
        isSuspended,
        suspensionReason,
        chatTrusted,
        actorId: admin.id
      });
      const safeUpdated = updated
        ? {
            id: updated.id,
            username: updated.username,
            role: updated.role,
            is_suspended: Boolean(updated.is_suspended),
            suspension_reason: updated.suspension_reason || '',
            suspended_at: updated.suspended_at || null
          }
        : null;
      const state = await store.getBootstrapState(admin.id);
      return jsonResponse({ ok: true, user: safeUpdated, state });
    }

    if (method === 'DELETE' && adminUserMatch) {
      const admin = requireAdmin(authUser);
      const targetId = adminUserMatch[1];
      if (targetId === admin.id) {
        return jsonResponse({ error: 'Du kannst dein eigenes Admin-Konto nicht im Admin-Center löschen.' }, 400);
      }
      const body = await readJson(req).catch(() => ({}));
      const deleteUploads = body.delete_uploads !== false;
      const delRes = await store.deleteUserAccount(targetId, { deleteUploads });
      await purgeMediaUrls(delRes?.deletedMediaUrls);
      const state = await store.getBootstrapState(admin.id);
      return jsonResponse({ ok: true, state });
    }

    const adminAwStatusMatch = pathname.match(/^\/api\/admin\/artworks\/([^/]+)\/status$/);
    if (method === 'PATCH' && adminAwStatusMatch) {
      const mod = requireModerator(authUser);
      const body = await readJson(req);
      if (!ALLOWED_STATUSES.has(body.status)) {
        return jsonResponse({ error: 'Ungültiger Status.' }, 400);
      }
      const artwork = await store.adminSetArtworkStatus(adminAwStatusMatch[1], body.status);
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, artwork, state });
    }

    const adminAwMatch = pathname.match(/^\/api\/admin\/artworks\/([^/]+)$/);
    if (method === 'PATCH' && adminAwMatch) {
      const mod = requireModerator(authUser);
      const body = await readJson(req);
      const patch = {};
      if (body.title !== undefined) {
        const title = sanitizeText(body.title, 100);
        if (!title) return jsonResponse({ error: 'Titel darf nicht leer sein.' }, 400);
        patch.title = title;
      }
      if (body.description !== undefined) patch.description = sanitizeText(body.description, 600);
      if (body.style !== undefined) patch.style = sanitizeText(body.style, 40) || 'Wildstyle';
      if (body.surface !== undefined) patch.surface = sanitizeText(body.surface, 40) || 'Betonwand';
      if (body.status !== undefined) {
        if (!ALLOWED_STATUSES.has(body.status)) return jsonResponse({ error: 'Ungültiger Status.' }, 400);
        patch.status = body.status;
      }
      if (body.captured_at !== undefined) {
        const cap = sanitizeText(body.captured_at, 20);
        if (isValidIsoDate(cap)) patch.capturedAt = cap;
      }
      if (body.artist_name !== undefined) patch.artistName = sanitizeText(body.artist_name, 60);
      if (body.tags !== undefined) {
        const rawTags = Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',');
        patch.tags = [...new Set(rawTags.map((t) => sanitizeText(t, 28).toLowerCase()).filter(Boolean))].slice(0, 10);
      }
      if (body.rolling_stock !== undefined) patch.rollingStock = sanitizeText(body.rolling_stock, 60);
      if (body.train_format !== undefined) patch.trainFormat = sanitizeText(body.train_format, 40);
      if (body.sighting_station !== undefined) patch.sightingStation = sanitizeText(body.sighting_station, 80);
      if (body.spot_address_label !== undefined) patch.spotAddressLabel = sanitizeText(body.spot_address_label, 120);
      if (body.spot_district !== undefined) patch.spotDistrict = sanitizeText(body.spot_district, 60);
      if (body.comments_disabled !== undefined) patch.commentsDisabled = Boolean(body.comments_disabled);
      if (body.anonymous_upload !== undefined) patch.anonymousUpload = Boolean(body.anonymous_upload);

      const safetyCheck = checkContentSafety(
        [patch.title, patch.description, patch.artistName, ...(patch.tags || []), patch.spotAddressLabel].filter(Boolean).join(' ')
      );
      if (!safetyCheck.ok) return jsonResponse({ error: safetyCheck.error }, 400);

      const artwork = await store.adminUpdateArtwork(adminAwMatch[1], patch);
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, artwork, state });
    }

    if (method === 'DELETE' && adminAwMatch) {
      const mod = requireModerator(authUser);
      const delRes = await store.deleteArtwork(mod.id, adminAwMatch[1], { forceModerator: true });
      await purgeMediaUrls(delRes?.deletedMediaUrls);
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, state });
    }

    const adminCmtMatch = pathname.match(/^\/api\/admin\/comments\/([^/]+)$/);
    if (method === 'DELETE' && adminCmtMatch) {
      const mod = requireModerator(authUser);
      await store.deleteComment(mod.id, adminCmtMatch[1], { forceModerator: true });
      const state = await store.getBootstrapState(mod.id);
      return jsonResponse({ ok: true, state });
    }

    return jsonResponse({ error: 'Endpunkt nicht gefunden.' }, 404);
  } catch (err) {
    const status = err && err.statusCode ? err.statusCode : 500;
    if (status === 500) console.error('[SPRAYMAP API Error]', err);
    return jsonResponse({ error: status === 500 ? 'Interner Serverfehler.' : err.message }, status);
  }
}
