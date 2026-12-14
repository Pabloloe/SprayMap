/**
 * SPRAYMAP — Legal Constants, Proactive Content Safety & Moderation Helpers
 * Erste automatische Schutzebene gegen offenkundige Hassrede, Volksverhetzung (§ 130 StGB)
 * und verfassungsfeindliche Parolen/Symbole (§ 86a StGB), ergänzend zur manuellen Moderation.
 */

export const TERMS_VERSION = '2026-12';

export const ALLOWED_REPORT_REASONS = new Set([
  'PERSON_ERKENNBAR',
  'HASSREDE_SYMBOLE',
  'STRAFTAT_GEWALT',
  'DOXXING_PRIVATSPHAERE',
  'DOXXING_KLARNAMEN',
  'URHEBERRECHT',
  'BELEIDIGUNG_SPAM',
  'BELAESTIGUNG',
  'CREW_BEDROHUNG',
  'SONSTIGES'
]);

export function isModerator(user) {
  return Boolean(user && (user.role === 'MODERATOR' || user.role === 'ADMIN'));
}

export function isAdmin(user) {
  return Boolean(user && user.role === 'ADMIN');
}

// Direct prohibited unicode symbols (e.g. swastika / SS runes)
const BANNED_SYMBOLS = /[卐卍]/u;

// Normalized whole-word / phrase patterns for severe hate speech, Nazi slogans & incitement to violence.
// Carefully scoped to avoid false positives on harmless German or street-art terminology.
const BANNED_PATTERNS = [
  /\bheil\s*hitler\b/i,
  /\bsieg\s*heil\b/i,
  /\barbeit\s+macht\s+frei\b/i,
  /\bblut\s+und\s+ehre\b/i,
  /\bmeine\s+ehre\s+hei(ss|ß)t\s+treue\b/i,
  /\bnsdap\b/i,
  /\bwaffen[\s-]*ss\b/i,
  /\bwhite\s+power\b/i,
  /\bausl(a|ä)nder\s+raus\b/i,
  /\bjuden\s+raus\b/i,
  /\bkanaken?\s+raus\b/i,
  /\bvergast\b/i,
  /\bholocaust[\s-]*(l(u|ü)ge|hoax)\b/i,
  /\bnigger[sn]?\b/i,
  /\bkanake[n]?\b/i,
  /\bschwuchtel[n]?\b/i,
  /\bdrecksjude[n]?\b/i,
  /\bsaujud(e|en)\b/i,
  /\bhurensohn\b/i,
  /\bt(o|ö)tet\s+alle\b/i,
  /\bbring\s+dich\s+um\b/i,
  /\bknallt\s+sie\s+ab\b/i
];

function stripZeroWidth(str) {
  return String(str || '').replace(/[\u200B-\u200D\uFEFF]/g, '');
}

export function checkContentSafety(...values) {
  for (const raw of values) {
    if (!raw) continue;
    const text = stripZeroWidth(raw);
    if (BANNED_SYMBOLS.test(text)) {
      return {
        ok: false,
        error: 'Dieser Inhalt enthält verbotene Symbole (§ 86a StGB) und verstößt gegen unsere Community-Regeln.'
      };
    }
    for (const pattern of BANNED_PATTERNS) {
      if (pattern.test(text)) {
        return {
          ok: false,
          error: 'Dieser Text verstößt gegen unsere Regeln gegen Hassrede, Gewaltaufrufe oder verbotene Inhalte und konnte nicht gespeichert werden.'
        };
      }
    }
  }
  return { ok: true };
}
