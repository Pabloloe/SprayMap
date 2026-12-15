#!/usr/bin/env node
/**
 * SPRAYMAP v2.0 — Lokaler Standalone-Server (`npm start`)
 * Nutzt exakt denselben API-Router (`src/server/router.mjs`) wie Netlify Functions,
 * plus statische Auslieferung von `public/` (inkl. aller 46 lokalen ÖPNV-Netze).
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Lädt lokale `.env.local` (Neon CLI) und `.env` ohne externe Abhängigkeiten
for (const envFile of ['.env.local', '.env']) {
  const envPath = path.join(__dirname, envFile);
  if (!fs.existsSync(envPath)) continue;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const PORT = Number(process.env.PORT) || 3456;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveStatic(res, pathname) {
  const safeRel = pathname === '/' ? '/index.html' : pathname;
  let fullPath = path.normalize(path.join(PUBLIC_DIR, safeRel));
  if (fullPath !== PUBLIC_DIR && !fullPath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    // SPA fallback nur für Navigationsrouten ohne Dateiendung
    if (!path.extname(safeRel)) {
      fullPath = path.join(PUBLIC_DIR, 'index.html');
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
  }

  const ext = path.extname(fullPath).toLowerCase();
  const isTransit = pathname.startsWith('/data/transit/');
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': isTransit
      ? 'public, max-age=86400'
      : ext === '.html' || ext === '.js' || ext === '.css'
      ? 'no-cache'
      : 'public, max-age=3600',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com https://*.cartocdn.com; font-src 'self' data: https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com https://*.cartocdn.com; connect-src 'self' blob: https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com https://*.cartocdn.com https://overpass-api.de https://overpass.kumi.systems; worker-src 'self' blob:; child-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  fs.createReadStream(fullPath).pipe(res);
}

async function readNodeBody(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

(async () => {
  const { handleApiRequest } = await import('./src/server/router.mjs');

  const server = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || `localhost:${PORT}`;
      const fullUrl = `http://${host}${req.url || '/'}`;
      const parsed = new URL(fullUrl);

      if (parsed.pathname.startsWith('/api/')) {
        const hasBody = !['GET', 'HEAD'].includes((req.method || 'GET').toUpperCase());
        const bodyBuf = hasBody ? await readNodeBody(req) : undefined;
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (Array.isArray(v)) v.forEach((val) => headers.append(k, val));
          else if (v !== undefined) headers.set(k, v);
        }
        const webReq = new Request(fullUrl, {
          method: req.method,
          headers,
          body: hasBody && bodyBuf && bodyBuf.length > 0 ? bodyBuf : undefined
        });

        const webRes = await handleApiRequest(webReq, { ip: req.socket.remoteAddress || '127.0.0.1' });

        const outHeaders = {};
        webRes.headers.forEach((val, key) => {
          if (key.toLowerCase() === 'set-cookie') return;
          outHeaders[key] = val;
        });
        const setCookies = typeof webRes.headers.getSetCookie === 'function' ? webRes.headers.getSetCookie() : [];
        if (setCookies.length > 0) outHeaders['Set-Cookie'] = setCookies;

        res.writeHead(webRes.status, outHeaders);
        const resBuf = Buffer.from(await webRes.arrayBuffer());
        res.end(resBuf);
        return;
      }

      if ((req.method || 'GET').toUpperCase() === 'GET') {
        serveStatic(res, parsed.pathname);
        return;
      }

      res.writeHead(405);
      res.end('Method Not Allowed');
    } catch (err) {
      console.error('[Local Server Error]', err);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Interner Serverfehler.' }));
    }
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`SPRAYMAP v2.0 running at http://localhost:${PORT}`);
  });
})();
