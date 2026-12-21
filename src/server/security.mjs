/**
 * SPRAYMAP — Cryptography, Sessions, Rate Limiting & Security Helpers
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { getEnv, isNetlifyRuntime, isProductionContext } from './env.mjs';

const scryptAsync = promisify(crypto.scrypt);
const DUMMY_SALT = '00112233445566778899aabbccddeeff';

export const SESSION_COOKIE_NAME = 'spraymap_sid';
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 Tage

export const AVATAR_PALETTE = [
  { bg: '#30a46c', text: '#ffffff' },
  { bg: '#0091ff', text: '#ffffff' },
  { bg: '#e58e26', text: '#101215' },
  { bg: '#e5484d', text: '#ffffff' },
  { bg: '#8e4ec6', text: '#ffffff' },
  { bg: '#06b6d4', text: '#101215' },
  { bg: '#c8f53b', text: '#101215' },
  { bg: '#ec4899', text: '#ffffff' }
];

// Async Scrypt password hashing (blockiert nicht den Node.js Event Loop)
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(String(password), salt, 64, { N: 16384, r: 8, p: 1 })).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') {
    await scryptAsync(String(password || ''), DUMMY_SALT, 64, { N: 16384, r: 8, p: 1 }).catch(() => {});
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    await scryptAsync(String(password || ''), DUMMY_SALT, 64, { N: 16384, r: 8, p: 1 }).catch(() => {});
    return false;
  }
  const [, salt, expectedHex] = parts;
  const derived = await scryptAsync(String(password), salt, 64, { N: 16384, r: 8, p: 1 });
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// Pseudonymisierter IP-Hash für Rate-Limits (keine Klartext-IPs in PostgreSQL!)
export function hashRateLimitIp(ip) {
  const daySalt = new Date().toISOString().slice(0, 10);
  const raw = String(ip || 'unknown').trim();
  const pepper = getEnv('SESSION_SECRET', '') || 'spraymap-local-rl-pepper';
  return crypto.createHmac('sha256', `${pepper}:rl:${daySalt}`).update(raw).digest('hex').slice(0, 24);
}

// Streng geprüfte Kalenderdaten (verhindert z. B. 2026-02-31 -> Postgres 22008)
export function isValidIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(rawToken) {
  const configured = getEnv('SESSION_SECRET', '');
  const isRemoteProd =
    isProductionContext() ||
    getEnv('NODE_ENV') === 'production' ||
    (isNetlifyRuntime() && getEnv('NETLIFY_LOCAL') !== 'true');
  if (!configured && isRemoteProd) {
    throw new Error('SESSION_SECRET ist in der Produktionsumgebung nicht konfiguriert.');
  }
  const pepper = configured || 'spraymap-local-dev-pepper-change-in-prod';
  return crypto.createHmac('sha256', pepper).update(String(rawToken)).digest('hex');
}

export function parseCookies(req) {
  const header = req.headers.get('cookie') || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        map[k] = decodeURIComponent(v);
      } catch (_) {
        map[k] = v;
      }
    }
  }
  return map;
}

export function shouldUseSecureCookie(req) {
  if (isProductionContext()) return true;
  const proto = req.headers.get('x-forwarded-proto') || '';
  if (proto.toLowerCase() === 'https') return true;
  try {
    return new URL(req.url).protocol === 'https:';
  } catch (_) {
    return false;
  }
}

export function buildSetSessionCookie(rawToken, req, maxAgeSeconds = SESSION_TTL_SECONDS) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`
  ];
  if (shouldUseSecureCookie(req)) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(req) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (shouldUseSecureCookie(req)) parts.push('Secure');
  return parts.join('; ');
}

export function getClientIp(req, context = null) {
  if (context?.ip) return String(context.ip);
  const forwarded = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || '';
  return forwarded.split(',')[0].trim() || 'local';
}

// Lightweight sliding-window rate limiter per container instance
const rateBuckets = new Map();
export function checkRateLimit(key, maxCount, windowMs) {
  const now = Date.now();
  const cutoff = now - windowMs;
  let arr = rateBuckets.get(key);
  if (!arr) {
    arr = [];
    rateBuckets.set(key, arr);
  }
  while (arr.length > 0 && arr[0] < cutoff) arr.shift();
  if (arr.length >= maxCount) return false;
  arr.push(now);
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.length === 0 || v[v.length - 1] < cutoff) rateBuckets.delete(k);
    }
  }
  return true;
}

export function validateUsername(raw) {
  const clean = String(raw || '').trim().replace(/^@+/, '');
  if (clean.length < 3 || clean.length > 24) {
    return { ok: false, error: 'Nutzername muss zwischen 3 und 24 Zeichen lang sein.' };
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/.test(clean)) {
    return { ok: false, error: 'Erlaubt sind Buchstaben, Zahlen, _, . und - (ohne Sonderzeichen am Rand).' };
  }
  const reserved = new Set(['admin', 'moderator', 'system', 'support', 'spraymap', 'anonymous', 'anonym', 'null', 'root']);
  if (reserved.has(clean.toLowerCase())) {
    return { ok: false, error: 'Dieser Nutzername ist reserviert.' };
  }
  return { ok: true, username: clean, lower: clean.toLowerCase() };
}

export function validatePassword(raw) {
  const pw = String(raw || '');
  if (pw.length < 8) return { ok: false, error: 'Passwort muss mindestens 8 Zeichen lang sein.' };
  if (pw.length > 128) return { ok: false, error: 'Passwort ist zu lang (max. 128 Zeichen).' };
  return { ok: true, password: pw };
}

export function sanitizeText(raw, maxLen = 500) {
  return String(raw ?? '').replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

export function sanitizeHexColor(raw, fallback = '#30a46c') {
  const s = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

export function getContrastingTextColor(hex) {
  const clean = sanitizeHexColor(hex, '#30a46c').slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#101215' : '#ffffff';
}

export function makeInitials(username) {
  const clean = String(username || 'SP').replace(/[^a-zA-Z0-9]/g, '');
  if (clean.length >= 2) return clean.slice(0, 2).toUpperCase();
  return (clean || 'SP').toUpperCase();
}

export function randomId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const CHAT_TRUST_CONFIG = {
  MIN_ACCOUNT_AGE_DAYS: 14,
  MIN_INTERACTION_POINTS: 5,
  MAX_INVITES_PER_USER: 3,
  INVITE_TTL_DAYS: 30
};

export function generateInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) raw += alphabet[bytes[i] % alphabet.length];
  return `SM-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizeInviteCode(raw) {
  const cleaned = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned || cleaned.length > 24) return '';
  return cleaned;
}

export function evaluateChatTrust(user, stats = {}) {
  const cfg = CHAT_TRUST_CONFIG;
  if (!user) {
    return {
      trusted: false,
      reason: 'GUEST',
      revoked: false,
      invited_by: null,
      account_age_days: 0,
      min_age_days: cfg.MIN_ACCOUNT_AGE_DAYS,
      public_uploads: 0,
      comments: 0,
      ratings: 0,
      followers: 0,
      interaction_points: 0,
      min_points: cfg.MIN_INTERACTION_POINTS,
      meets_activity_min: false,
      invites_used: 0,
      invites_max: 0,
      invites_remaining: 0
    };
  }

  const createdMs = user.created_at ? Date.parse(user.created_at) : Date.now();
  const accountAgeDays = Number.isFinite(createdMs) ? Math.max(0, Math.floor((Date.now() - createdMs) / 86400000)) : 0;
  const publicUploads = Number(stats.public_uploads || 0);
  const comments = Number(stats.comments || 0);
  const ratings = Number(stats.ratings || 0);
  const followers = Number(stats.followers || 0);
  const invitesUsed = Number(stats.invites_used || 0);

  // Anonyme Uploads zählen bewusst NICHT; nur öffentliche Beiträge & echte Community-Interaktionen!
  const interactionPoints = publicUploads * 3 + comments * 1 + ratings * 1 + followers * 1;
  const meetsActivityMin = publicUploads >= 1 || comments >= 3;
  const isStaff = user.role === 'ADMIN' || user.role === 'MODERATOR';
  const revoked = Boolean(user.is_suspended || user.chat_revoked);
  const invited = Boolean(user.chat_verified_at || user.chat_invited_by);

  let trusted = false;
  let reason = 'NEW_ACCOUNT';

  if (revoked) {
    trusted = false;
    reason = 'REVOKED';
  } else if (isStaff) {
    trusted = true;
    reason = 'STAFF';
  } else if (invited) {
    trusted = true;
    reason = 'INVITED';
  } else if (accountAgeDays >= cfg.MIN_ACCOUNT_AGE_DAYS && interactionPoints >= cfg.MIN_INTERACTION_POINTS && meetsActivityMin) {
    trusted = true;
    reason = 'ESTABLISHED';
  }

  const isAdmin = user.role === 'ADMIN';
  const invitesMax = isAdmin ? 999 : 0;
  const invitesRemaining = isAdmin ? 999 : 0;

  return {
    trusted,
    reason,
    revoked,
    revoked_reason: user.chat_revoked_reason || '',
    invited_by: user.chat_invited_by || null,
    account_age_days: accountAgeDays,
    min_age_days: cfg.MIN_ACCOUNT_AGE_DAYS,
    public_uploads: publicUploads,
    comments,
    ratings,
    followers,
    interaction_points: interactionPoints,
    min_points: cfg.MIN_INTERACTION_POINTS,
    meets_activity_min: meetsActivityMin,
    invites_used: invitesUsed,
    invites_max: invitesMax,
    invites_remaining: invitesRemaining
  };
}

export function sanitizePublicUser(u, { includeRole = false, chatTrust = null } = {}) {
  if (!u) return null;
  const out = {
    id: u.id,
    username: u.username,
    bio: u.bio || '',
    avatar_color: sanitizeHexColor(u.avatar_color, '#30a46c'),
    avatar_text: sanitizeHexColor(u.avatar_text, '#ffffff'),
    avatar_initials: u.avatar_initials || makeInitials(u.username),
    allow_dms: u.allow_dms || 'ALL',
    public_key: u.public_key || null,
    chat_trusted: chatTrust ? Boolean(chatTrust.trusted) : Boolean(u.chat_trusted),
    chat_trust_reason: chatTrust ? chatTrust.reason : (u.chat_trust_reason || 'NEW_ACCOUNT'),
    created_at: typeof u.created_at === 'string' ? u.created_at.slice(0, 10) : new Date(u.created_at).toISOString().slice(0, 10)
  };
  if (includeRole) out.role = u.role || 'USER';
  return out;
}

export function sanitizeOwnUser(u, { chatTrust = null } = {}) {
  if (!u) return null;
  return {
    ...sanitizePublicUser(u, { includeRole: true, chatTrust }),
    encrypted_private_key: u.encrypted_private_key || null,
    chat_trust: chatTrust || null
  };
}

export function sanitizeTransitLine(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = sanitizeText(raw.id, 80);
  if (!id || !/^[a-zA-Z0-9_.:-]{2,80}$/.test(id)) return null;
  const stations = Array.isArray(raw.stations)
    ? raw.stations.slice(0, 30).map((s) => sanitizeText(s, 60)).filter(Boolean)
    : [];
  const coordinates = Array.isArray(raw.coordinates)
    ? raw.coordinates
        .slice(0, 200)
        .filter((pt) => Array.isArray(pt) && pt.length >= 2)
        .map((pt) => [Number(pt[0]), Number(pt[1])])
        .filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat) && lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90)
    : [];
  const multiCoordinates = Array.isArray(raw.multiCoordinates)
    ? raw.multiCoordinates
        .slice(0, 20)
        .filter((seg) => Array.isArray(seg))
        .map((seg) =>
          seg
            .slice(0, 120)
            .filter((pt) => Array.isArray(pt) && pt.length >= 2)
            .map((pt) => [Number(pt[0]), Number(pt[1])])
            .filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat) && lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90)
        )
        .filter((seg) => seg.length >= 2)
    : undefined;

  const clean = {
    id,
    city: sanitizeText(raw.city, 60),
    code: sanitizeText(raw.code, 20) || 'S/U',
    name: sanitizeText(raw.name, 80) || 'ÖPNV-Linie',
    operator: sanitizeText(raw.operator, 60) || 'ÖPNV',
    color: sanitizeHexColor(raw.color, '#0091ff'),
    description: sanitizeText(raw.description, 200),
    stations,
    coordinates
  };
  if (multiCoordinates && multiCoordinates.length > 0) clean.multiCoordinates = multiCoordinates;
  return clean;
}

export function validatePublicKeyJwkString(raw) {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
  const str = String(raw).trim();
  if (str.length > 1200) return { ok: false, error: 'Öffentlicher Schlüssel ist zu groß.' };
  try {
    const obj = JSON.parse(str);
    if (!obj || obj.kty !== 'EC' || obj.crv !== 'P-256' || typeof obj.x !== 'string' || typeof obj.y !== 'string') {
      return { ok: false, error: 'Ungültiges Public-Key-Format (ECDH P-256 erwartet).' };
    }
    if ('d' in obj) {
      return { ok: false, error: 'Privater Schlüssel darf niemals als Public Key übertragen werden.' };
    }
    return { ok: true, value: JSON.stringify({ kty: 'EC', crv: 'P-256', x: obj.x, y: obj.y }) };
  } catch (_) {
    return { ok: false, error: 'Öffentlicher Schlüssel ist kein gültiges JSON.' };
  }
}

export function validateEncryptedVaultString(raw) {
  if (raw === null || raw === undefined || raw === '') return { ok: true, value: null };
  const str = String(raw).trim();
  if (str.length > 4096) return { ok: false, error: 'Schlüssel-Tresor ist zu groß.' };
  try {
    const obj = JSON.parse(str);
    if (!obj || obj.v !== 1 || typeof obj.salt !== 'string' || typeof obj.iv !== 'string' || typeof obj.ct !== 'string') {
      return { ok: false, error: 'Ungültiges Tresor-Format.' };
    }
    return { ok: true, value: str };
  } catch (_) {
    return { ok: false, error: 'Schlüssel-Tresor ist kein gültiges JSON.' };
  }
}

export function validateWrappedKeyString(raw) {
  const str = String(raw || '').trim();
  if (!str || str.length > 2048) return { ok: false, error: 'Ungültige Größe des Schlüssel-Pakets.' };
  try {
    const obj = JSON.parse(str);
    if (
      !obj ||
      obj.v !== 1 ||
      !obj.epk ||
      obj.epk.kty !== 'EC' ||
      obj.epk.crv !== 'P-256' ||
      'd' in obj.epk ||
      typeof obj.salt !== 'string' ||
      typeof obj.iv !== 'string' ||
      typeof obj.ct !== 'string'
    ) {
      return { ok: false, error: 'Ungültiges E2EE-Schlüssel-Paket.' };
    }
    return { ok: true, value: str };
  } catch (_) {
    return { ok: false, error: 'E2EE-Schlüssel-Paket ist kein gültiges JSON.' };
  }
}

export function validateKeyEnvelopesMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: true, value: null };
  const out = {};
  const entries = Object.entries(raw);
  if (entries.length === 0) return { ok: true, value: null };
  if (entries.length > 60) return { ok: false, error: 'Zu viele Schlüssel-Empfänger.' };
  for (const [uid, val] of entries) {
    if (!uid) continue;
    const chk = validateWrappedKeyString(val);
    if (!chk.ok) return chk;
    out[String(uid)] = chk.value;
  }
  return { ok: true, value: out };
}

export function validateEncryptedMessageBody(raw) {
  const str = String(raw || '').trim();
  if (!str || str.length > 8192) return { ok: false, error: 'Verschlüsselte Nachricht ist leer oder zu groß.' };
  try {
    const obj = JSON.parse(str);
    if (!obj || obj.v !== 1 || typeof obj.iv !== 'string' || typeof obj.ct !== 'string' || !obj.iv || !obj.ct) {
      return { ok: false, error: 'Ungültiges verschlüsseltes Nachrichtenformat.' };
    }
    return { ok: true, value: JSON.stringify({ v: 1, iv: obj.iv, ct: obj.ct }) };
  } catch (_) {
    return { ok: false, error: 'Verschlüsselte Nachricht ist kein gültiges JSON.' };
  }
}

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'",
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders
  });
  return new Response(JSON.stringify(data), { status, headers });
}
