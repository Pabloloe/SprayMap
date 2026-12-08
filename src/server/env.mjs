/**
 * SPRAYMAP — Safe Runtime Environment Helper
 * Follows Netlify Functions best practices: prefers `Netlify.env.get()` with fallback to `process.env`.
 */

export function getEnv(key, fallback = undefined) {
  try {
    if (typeof globalThis.Netlify !== 'undefined' && globalThis.Netlify?.env?.get) {
      const val = globalThis.Netlify.env.get(key);
      if (val !== undefined && val !== '') return val;
    }
  } catch (_) {}
  const procVal = process.env[key];
  return procVal !== undefined && procVal !== '' ? procVal : fallback;
}

export function isNetlifyRuntime() {
  return Boolean(
    getEnv('NETLIFY') === 'true' ||
      getEnv('NETLIFY_LOCAL') === 'true' ||
      getEnv('NETLIFY_BLOBS_CONTEXT') ||
      getEnv('SITE_ID')
  );
}

export function getDeployContext() {
  return getEnv('CONTEXT', 'dev');
}

export function isProductionContext() {
  return getDeployContext() === 'production';
}
