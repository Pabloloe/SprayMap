#!/usr/bin/env node
/**
 * SPRAYMAP — Promote or demote a user role (USER | MODERATOR | ADMIN)
 * Usage: node scripts/set-role.mjs <username> <USER|MODERATOR|ADMIN>
 * Unterstützt sowohl die lokale JSON-Datei (data/local-dev-db.json) als auch PostgreSQL (DATABASE_URL).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile(filename) {
  const fullPath = path.join(rootDir, filename);
  if (!fs.existsSync(fullPath)) return;
  for (const line of fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const [, , rawUsername, rawRole] = process.argv;
const role = String(rawRole || '').toUpperCase();
if (!rawUsername || !['USER', 'MODERATOR', 'ADMIN'].includes(role)) {
  console.error('Verwendung: node scripts/set-role.mjs <username> <USER|MODERATOR|ADMIN>');
  process.exit(1);
}

const lower = rawUsername.trim().replace(/^@+/, '').toLowerCase();
const connStr = (process.env.DATABASE_URL || '').trim().replace(/^['"]|['"]$/g, '');

if (connStr) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(connStr);
  const rows = await sql.query(
    `UPDATE users SET role = $2 WHERE username_lower = $1 RETURNING id, username, role`,
    [lower, role]
  );
  if (rows.length === 0) {
    console.error(`Kein Konto mit dem Nutzernamen @${lower} gefunden.`);
    process.exit(1);
  }
  console.log(`Rolle aktualisiert (PostgreSQL): @${rows[0].username} -> ${rows[0].role}`);
  process.exit(0);
}

// Lokaler Modus (data/local-dev-db.json)
const localDbPath = path.join(rootDir, 'data', 'local-dev-db.json');
if (!fs.existsSync(localDbPath)) {
  console.error('Lokale Datenbank (data/local-dev-db.json) existiert noch nicht. Bitte zuerst die Website starten und ein Konto registrieren.');
  process.exit(1);
}

const db = JSON.parse(fs.readFileSync(localDbPath, 'utf8'));
const user = (db.users || []).find((u) => u.username_lower === lower);
if (!user) {
  console.error(`Kein lokales Konto mit dem Nutzernamen @${lower} gefunden.`);
  process.exit(1);
}

user.role = role;
fs.writeFileSync(localDbPath, JSON.stringify(db, null, 2), 'utf8');
console.log(`Lokale Rolle aktualisiert: @${user.username} -> ${user.role}`);
console.log('Hinweis: Falls der lokale Server gerade läuft, bitte kurz neu starten, damit die Änderung aktiv wird.');
