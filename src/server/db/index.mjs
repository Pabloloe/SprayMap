/**
 * SPRAYMAP — Database Adapter Selector
 * 1. `DATABASE_URL` (z. B. Neon / Supabase / eigenes Postgres) oder `NETLIFY_DB_URL` -> PostgresStore (`pg`)
 * 2. Auf Netlify ohne `DATABASE_URL` -> UnconfiguredStore (Karte, 46 ÖPNV-Netze & 14 Shops laufen sofort, Schreibaktionen melden 503)
 * 3. Lokal (`npm start`) ohne Postgres -> LocalFileStore (`data/local-dev-db.json`, gitignored)
 */
import { getEnv, isNetlifyRuntime } from '../env.mjs';
import { LocalFileStore } from './local-store.mjs';
import { PostgresStore } from './postgres-store.mjs';
import { UnconfiguredStore } from './unconfigured-store.mjs';

let singletonStore = null;

export function getStoreAdapter() {
  if (singletonStore) return singletonStore;
  const connStr = getEnv('DATABASE_URL') || getEnv('NETLIFY_DB_URL');
  if (connStr) {
    singletonStore = new PostgresStore(connStr);
  } else if (isNetlifyRuntime()) {
    singletonStore = new UnconfiguredStore();
  } else {
    singletonStore = new LocalFileStore();
  }
  return singletonStore;
}
