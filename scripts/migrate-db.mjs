#!/usr/bin/env node
/**
 * SPRAYMAP — Neon PostgreSQL Migration Runner
 * Folgt den Neon Agent Skill Best Practices:
 * - Verwendet zwingend die direkte (unpooled) Verbindung `DATABASE_URL_UNPOOLED` für DDL-Migrationen.
 * - Gibt NIEMALS Connection Strings oder Passwörter aus.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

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

const directUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!directUrl) {
  console.error('Fehler: Weder DATABASE_URL_UNPOOLED noch DATABASE_URL in .env.local/.env gefunden.');
  process.exit(1);
}

const isPooled = directUrl.includes('-pooler.');
if (isPooled) {
  console.warn('Hinweis: Verwende bevorzugt DATABASE_URL_UNPOOLED (direkte Verbindung) für Schema-Migrationen.');
}

const migrationsDir = path.join(rootDir, 'migrations');
const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

const client = new pg.Client({
  connectionString: directUrl,
  ssl: directUrl.includes('localhost') || directUrl.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false }
});

try {
  await client.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const appliedRes = await client.query('SELECT name FROM schema_migrations');
  const applied = new Set(appliedRes.rows.map((r) => r.name));

  let ran = 0;
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`[SKIP] ${file} (bereits angewendet)`);
      continue;
    }
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`[OK]   ${file} angewendet`);
      ran++;
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} fehlgeschlagen: ${err.message}`);
    }
  }

  const storeCount = await client.query('SELECT COUNT(*)::int AS count FROM stores');
  const tableCount = await client.query(
    `SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'`
  );
  console.log(`\nMigration abgeschlossen (${ran} neu angewendet). Tabellen: ${tableCount.rows[0].count}, Shops: ${storeCount.rows[0].count}.`);
} finally {
  await client.end();
}
