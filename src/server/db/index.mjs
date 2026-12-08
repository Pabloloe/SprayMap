/**
 * SPRAYMAP — Database Adapter Selector
 * - Auf Netlify (Production, Deploy Preview, `netlify dev`): automatisch PostgreSQL via `@netlify/database` (`NETLIFY_DB_URL`).
 * - Lokal via `npm start` ohne Postgres: automatischer Fallback auf `LocalFileStore` (`data/local-dev-db.json`, gitignored).
 */
import { getEnv, isNetlifyRuntime } from '../env.mjs';
import { LocalFileStore } from './local-store.mjs';
import { PostgresStore } from './postgres-store.mjs';

let singletonStore = null;

export function getStoreAdapter() {
  if (singletonStore) return singletonStore;
  const hasNetlifyDb = Boolean(getEnv('NETLIFY_DB_URL'));
  if (hasNetlifyDb || isNetlifyRuntime()) {
    singletonStore = new PostgresStore();
  } else {
    singletonStore = new LocalFileStore();
  }
  return singletonStore;
}
