#!/usr/bin/env node
/**
 * SPRAYMAP — Promote or demote a user role (USER | MODERATOR | ADMIN)
 * Usage: node scripts/set-role.mjs <username> <USER|MODERATOR|ADMIN>
 * Never prints connection strings or secrets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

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

const connStr = (process.env.DATABASE_URL || '').trim().replace(/^['"]|['"]$/g, '');
if (!connStr) {
  console.error('Fehler: DATABASE_URL nicht in .env.local oder .env gefunden.');
  process.exit(1);
}

const sql = neon(connStr);
const lower = rawUsername.trim().replace(/^@+/, '').toLowerCase();
const rows = await sql.query(
  `UPDATE users SET role = $2 WHERE username_lower = $1 RETURNING id, username, role`,
  [lower, role]
);

if (rows.length === 0) {
  console.error(`Kein Konto mit dem Nutzernamen @${lower} gefunden.`);
  process.exit(1);
}

console.log(`Rolle aktualisiert: @${rows[0].username} -> ${rows[0].role}`);
