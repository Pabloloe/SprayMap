#!/usr/bin/env node
/**
 * SPRAYMAP — Neon PostgreSQL Migration Runner
 * - Nutzt bevorzugt `DATABASE_URL_UNPOOLED` über TCP (5432), und fällt bei Port-5432-Firewalls
 *   automatisch sicher & atomar auf `@neondatabase/serverless` über HTTPS (443) zurück.
 * - Gibt NIEMALS Connection Strings oder Passwörter aus.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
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

function splitSqlStatements(rawSql) {
  const withoutLineComments = rawSql
    .split(/\r?\n/)
    .filter((line) => !/^\s*--/.test(line))
    .join('\n');
  const statements = [];
  let cur = '';
  let inSingle = false;
  let inDollar = false;
  for (let i = 0; i < withoutLineComments.length; i++) {
    const ch = withoutLineComments[i];
    const next = withoutLineComments[i + 1];
    if (!inSingle && ch === '$' && next === '$') {
      inDollar = !inDollar;
      cur += '$$';
      i++;
      continue;
    }
    if (!inDollar && ch === "'") {
      if (inSingle && next === "'") {
        cur += "''";
        i++;
        continue;
      }
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (!inSingle && !inDollar && ch === ';') {
      const trimmed = cur.trim();
      if (trimmed) statements.push(trimmed);
      cur = '';
      continue;
    }
    cur += ch;
  }
  const tail = cur.trim();
  if (tail) statements.push(tail);
  return statements;
}

loadEnvFile('.env.local');
loadEnvFile('.env');

const directUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const httpUrl = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
if (!directUrl) {
  console.error('Fehler: Weder DATABASE_URL_UNPOOLED noch DATABASE_URL in .env.local/.env gefunden.');
  process.exit(1);
}

const migrationsDir = path.join(rootDir, 'migrations');
const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

async function runViaTcpPg() {
  const client = new pg.Client({
    connectionString: directUrl,
    connectionTimeoutMillis: 4500,
    ssl: directUrl.includes('localhost') || directUrl.includes('127.0.0.1') ? undefined : { rejectUnauthorized: false }
  });
  await client.connect();
  try {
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
      const sqlText = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sqlText);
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
    const userCount = await client.query('SELECT COUNT(*)::int AS count FROM users');
    const tableCount = await client.query(
      `SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'`
    );
    console.log(
      `\nMigration abgeschlossen (${ran} neu angewendet, TCP 5432). Tabellen: ${tableCount.rows[0].count}, Konten: ${userCount.rows[0].count}, Shops: ${storeCount.rows[0].count}.`
    );
  } finally {
    await client.end();
  }
}

async function runViaNeonHttps() {
  const sql = neon(httpUrl);
  await sql.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const appliedRows = await sql.query('SELECT name FROM schema_migrations');
  const applied = new Set(appliedRows.map((r) => r.name));

  let ran = 0;
  for (const file of files) {
    if (applied.has(file)) {
      console.log(`[SKIP] ${file} (bereits angewendet)`);
      continue;
    }
    const stmts = splitSqlStatements(fs.readFileSync(path.join(migrationsDir, file), 'utf8'));
    await sql.transaction((tx) => [
      ...stmts.map((s) => tx.query(s)),
      tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
    ]);
    console.log(`[OK]   ${file} angewendet (HTTPS 443 Transaktion)`);
    ran++;
  }
  const [storeRow] = await sql.query('SELECT COUNT(*)::int AS count FROM stores');
  const [userRow] = await sql.query('SELECT COUNT(*)::int AS count FROM users');
  const [tableRow] = await sql.query(
    `SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'`
  );
  console.log(
    `\nMigration abgeschlossen (${ran} neu angewendet, HTTPS 443). Tabellen: ${tableRow.count}, Konten: ${userRow.count}, Shops: ${storeRow.count}.`
  );
}

try {
  await runViaTcpPg();
} catch (tcpErr) {
  const msg = String(tcpErr?.code || tcpErr?.message || '');
  if (msg.includes('ECONNREFUSED') || msg.includes('ETIMEDOUT') || msg.includes('timeout')) {
    console.log('Hinweis: Port 5432 im Netzwerk blockiert — wechsle automatisch auf Neon HTTPS (443)…');
    await runViaNeonHttps();
  } else {
    throw tcpErr;
  }
}
