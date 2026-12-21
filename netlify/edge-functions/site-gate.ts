import type { Config, Context } from "@netlify/edge-functions";

const GATE_COOKIE_NAME = "spraymap_gate";
const GATE_TOKEN_MAX_AGE_SECONDS = 12 * 60 * 60; // Serverseitiges Maximum: 12 Stunden
const GATE_MAX_ATTEMPTS = 10;
const GATE_WINDOW_MS = 10 * 60 * 1000;
const gateRateBuckets = new Map<string, number[]>();

function isEdgeRateLimited(ip: string): boolean {
  const now = Date.now();
  const cutoff = now - GATE_WINDOW_MS;
  const hits = (gateRateBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (hits.length === 0) {
    gateRateBuckets.delete(ip);
    return false;
  }
  gateRateBuckets.set(ip, hits);
  return hits.length >= GATE_MAX_ATTEMPTS;
}

function recordEdgeFailedAttempt(ip: string): void {
  const now = Date.now();
  const cutoff = now - GATE_WINDOW_MS;
  const hits = (gateRateBuckets.get(ip) || []).filter((t) => t > cutoff);
  hits.push(now);
  gateRateBuckets.set(ip, hits);
  if (gateRateBuckets.size > 2000) {
    for (const [k, v] of gateRateBuckets.entries()) {
      if (v.length === 0 || v[v.length - 1] < cutoff) gateRateBuckets.delete(k);
    }
  }
}

async function createSignedGateToken(signingSecret: string): Promise<string> {
  const issuedAt = Math.floor(Date.now() / 1000);
  const sig = await computeHmacHex(signingSecret, `spraymap-gate-v2:${issuedAt}`);
  return `v2.${issuedAt}.${sig}`;
}

async function verifySignedGateToken(signingSecret: string, rawCookie: string): Promise<boolean> {
  if (!rawCookie) return false;
  const parts = rawCookie.split(".");
  if (parts.length !== 3 || parts[0] !== "v2") return false;
  const issuedAt = Number(parts[1]);
  if (!Number.isFinite(issuedAt)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (issuedAt > nowSec + 60 || nowSec - issuedAt > GATE_TOKEN_MAX_AGE_SECONDS) return false;
  const expectedSig = await computeHmacHex(signingSecret, `spraymap-gate-v2:${issuedAt}`);
  return constantTimeEqual(parts[2], expectedSig);
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return toHex(sig);
}

function sanitizeNextPath(raw: string): string {
  const trimmed = String(raw || "/").trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.startsWith("/__gate") ||
    trimmed.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "https://gate.local");
    if (parsed.origin !== "https://gate.local") return "/";
    return parsed.pathname + parsed.search;
  } catch {
    return "/";
  }
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderGatePage(nextPath: string, errorMessage = ""): Response {
  const html = `<!DOCTYPE html>
<html lang="de">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>SPRAYMAP — Geschützter Testzugang</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f4f4f2;
      --surface: #ffffff;
      --border: rgba(17, 19, 23, 0.14);
      --border-strong: rgba(17, 19, 23, 0.28);
      --grid-line: rgba(17, 19, 23, 0.06);
      --text: #0d0f12;
      --text-muted: #4b5058;
      --text-dim: #6c727d;
      --accent: #111317;
      --accent-hover: #2b303a;
      --signal: #d9480f;
      --red: #c92a2a;
      --font-sans: -apple-system, BlinkMacSystemFont, "Inter", "Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif;
      --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace;
      --ease-tech: cubic-bezier(0.16, 1, 0.3, 1);
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    ::selection { background: #111317; color: #ffffff; }
    body {
      min-height: 100vh;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 20px;
      background-color: var(--bg);
      background-image:
        linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
        linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
      background-size: 28px 28px;
      color: var(--text);
      font-family: var(--font-sans);
      -webkit-font-smoothing: antialiased;
      position: relative;
    }
    body::before {
      content: "";
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: var(--accent);
      pointer-events: none;
    }
    .card {
      position: relative;
      width: 100%;
      max-width: 430px;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-top: 3px solid var(--accent);
      border-radius: 0;
      box-shadow: 6px 6px 0 rgba(17, 19, 23, 0.12), 0 22px 48px rgba(17, 19, 23, 0.10);
      display: flex;
      flex-direction: column;
    }
    /* Technische Fluchtlinien-Ecken */
    .card::before,
    .card::after {
      content: "";
      position: absolute;
      width: 12px;
      height: 12px;
      pointer-events: none;
    }
    .card::before {
      bottom: -5px;
      left: -5px;
      border-left: 1.5px solid var(--accent);
      border-bottom: 1.5px solid var(--accent);
    }
    .card::after {
      bottom: -5px;
      right: -5px;
      border-right: 1.5px solid var(--accent);
      border-bottom: 1.5px solid var(--accent);
    }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 22px;
      border-bottom: 1px solid var(--border);
      background: #fafaf8;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-family: var(--font-mono);
      font-weight: 800;
      letter-spacing: 0.12em;
      font-size: 13.5px;
      color: var(--text);
    }
    .brand-mark {
      position: relative;
      width: 15px;
      height: 15px;
      border: 1.5px solid var(--text);
      background: var(--surface);
      flex-shrink: 0;
    }
    .brand-mark::before {
      content: "";
      position: absolute;
      inset: 3px;
      background: var(--signal);
    }
    .brand-mark::after {
      content: "";
      position: absolute;
      top: 50%;
      left: -4px;
      right: -4px;
      height: 1px;
      background: var(--text);
      opacity: 0.35;
      transform: translateY(-50%);
    }
    .status-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border: 1px solid var(--border-strong);
      background: var(--surface);
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--text);
    }
    .status-dot {
      width: 6px;
      height: 6px;
      background: var(--signal);
      display: inline-block;
    }
    .card-body {
      padding: 24px 22px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .eyebrow {
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: var(--text-dim);
    }
    h1 {
      font-size: 21px;
      font-weight: 700;
      letter-spacing: -0.025em;
      line-height: 1.2;
      color: var(--text);
    }
    p {
      font-size: 13.5px;
      color: var(--text-muted);
      line-height: 1.52;
    }
    .err {
      padding: 10px 12px;
      border: 1px solid rgba(201, 42, 42, 0.35);
      border-left: 3px solid var(--red);
      background: #fef2f2;
      color: #991b1b;
      font-size: 13px;
      font-weight: 500;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 2px;
    }
    label {
      display: block;
      margin-bottom: 6px;
      font-family: var(--font-mono);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--text-muted);
    }
    input[type="password"] {
      width: 100%;
      padding: 11px 13px;
      border-radius: 0;
      border: 1px solid var(--border-strong);
      background: var(--bg);
      color: var(--text);
      font-family: var(--font-sans);
      font-size: 16px;
      outline: none;
      transition: border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease;
    }
    input[type="password"]::placeholder { color: var(--text-dim); }
    input[type="password"]:focus {
      background: var(--surface);
      border-color: var(--accent);
      box-shadow: 3px 3px 0 rgba(17, 19, 23, 0.15);
    }
    button {
      width: 100%;
      padding: 12px 16px;
      border-radius: 0;
      border: 1px solid var(--accent);
      background: var(--accent);
      color: #ffffff;
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      cursor: pointer;
      transition: background-color 0.14s ease, box-shadow 0.16s var(--ease-tech);
    }
    button:hover {
      background: var(--accent-hover);
      box-shadow: 3px 3px 0 rgba(17, 19, 23, 0.25);
    }
    @media (prefers-reduced-motion: no-preference) {
      button { transition: transform 0.16s var(--ease-tech), background-color 0.14s ease, box-shadow 0.16s var(--ease-tech); }
      button:hover { transform: translate(-1px, -1px); }
      button:active { transform: translate(0, 0); }
    }
    .card-foot {
      padding: 12px 22px;
      border-top: 1px solid var(--border);
      background: #fafaf8;
      font-family: var(--font-mono);
      font-size: 10.5px;
      color: var(--text-dim);
      line-height: 1.5;
    }
    @media (max-width: 480px) {
      body { padding: 14px; }
      .card-head, .card-body, .card-foot { padding-left: 16px; padding-right: 16px; }
      .card::before, .card::after { display: none; }
    }
  </style>
</head>
<body>
  <main class="card">
    <header class="card-head">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true"></span>
        <span>SPRAYMAP</span>
      </div>
      <span class="status-chip"><span class="status-dot" aria-hidden="true"></span>Testmodus</span>
    </header>
    <div class="card-body">
      <div class="eyebrow">00 // Geschützter Zugang</div>
      <h1>Zugangspasswort eingeben</h1>
      <p>Diese Vorschau ist passwortgeschützt. Aus Sicherheitsgründen wird das Zugangspasswort bei jeder neuen Browser-Sitzung erneut abgefragt.</p>
      ${errorMessage ? `<div class="err" role="alert">${escapeHtml(errorMessage)}</div>` : ""}
      <form method="POST" action="/__gate/unlock" autocomplete="off">
        <input type="hidden" name="next" value="${escapeHtml(nextPath)}" />
        <div>
          <label for="gatePw">Test-Passwort</label>
          <input id="gatePw" name="password" type="password" placeholder="Passwort eingeben…" required autofocus autocomplete="off" />
        </div>
        <button type="submit">Website freischalten →</button>
      </form>
    </div>
    <footer class="card-foot">
      Technisches Sitzungs-Cookie (HttpOnly) · keine dauerhafte Speicherung · kein Tracking.
    </footer>
  </main>
</body>
</html>`;

  return new Response(html, {
    status: 401,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "same-origin"
    }
  });
}

export default async (request: Request, context: Context) => {
  const gatePassword = (Netlify.env.get("SITE_GATE_PASSWORD") || "").trim();
  // Wenn kein SITE_GATE_PASSWORD gesetzt ist, läuft die Website normal öffentlich weiter.
  if (!gatePassword) {
    return;
  }

  const url = new URL(request.url);
  const signingSecret = (Netlify.env.get("SESSION_SECRET") || "") + "::" + gatePassword;
  const clientIp = context.ip || request.headers.get("x-nf-client-connection-ip") || "unknown";

  // Sitzung manuell sperren / abmelden (blockiert Cross-Site-Logout-CSRF)
  if (url.pathname === "/__gate/logout") {
    const fetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
    const origin = request.headers.get("origin");
    if (fetchSite === "cross-site" || (origin && origin !== "null" && origin !== url.origin)) {
      return new Response("Forbidden", { status: 403 });
    }
    const isHttps = url.protocol === "https:";
    const clearCookie = `${GATE_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? "; Secure" : ""}`;
    return new Response(null, {
      status: 303,
      headers: {
        Location: "/",
        "Set-Cookie": clearCookie,
        "Cache-Control": "no-store"
      }
    });
  }

  // Passwort-Formular verarbeiten
  if (url.pathname === "/__gate/unlock" && request.method.toUpperCase() === "POST") {
    const fetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
    const origin = request.headers.get("origin");
    if (fetchSite === "cross-site" || (origin && origin !== "null" && origin !== url.origin)) {
      return renderGatePage("/", "Ungültige Anfragequelle.");
    }
    if (isEdgeRateLimited(clientIp)) {
      return renderGatePage("/", "Zu viele Fehlversuche. Bitte 10 Minuten warten.");
    }

    let submitted = "";
    let nextPath = "/";
    try {
      const form = await request.formData();
      submitted = String(form.get("password") || "");
      nextPath = sanitizeNextPath(String(form.get("next") || "/"));
    } catch {
      return renderGatePage("/", "Ungültige Anfrage. Bitte erneut versuchen.");
    }

    const submittedDigest = await computeHmacHex(signingSecret, "pw:" + submitted);
    const expectedDigest = await computeHmacHex(signingSecret, "pw:" + gatePassword);

    if (!constantTimeEqual(submittedDigest, expectedDigest)) {
      recordEdgeFailedAttempt(clientIp);
      await new Promise((r) => setTimeout(r, 400));
      return renderGatePage(nextPath, "Falsches Passwort. Bitte erneut versuchen.");
    }

    // Strikter Browser-Session-Cookie (KEIN Max-Age / KEIN Expires) + serverseitiger 12h-Ablauf im Token
    const isHttps = url.protocol === "https:";
    const signedToken = await createSignedGateToken(signingSecret);
    const sessionCookie = `${GATE_COOKIE_NAME}=${signedToken}; Path=/; HttpOnly; SameSite=Lax${isHttps ? "; Secure" : ""}`;
    return new Response(null, {
      status: 303,
      headers: {
        Location: nextPath,
        "Set-Cookie": sessionCookie,
        "Cache-Control": "no-store"
      }
    });
  }

  // Prüfen, ob gültiges, nicht abgelaufenes Sitzungscookie vorhanden ist
  const cookieVal = context.cookies.get(GATE_COOKIE_NAME) || "";
  if (cookieVal && (await verifySignedGateToken(signingSecret, cookieVal))) {
    return;
  }

  // Nicht freigeschaltet: API-Requests mit 401 JSON blocken, alles andere zeigt die Passwort-Sperre
  if (url.pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({ error: "Geschützter Testzugang: Bitte gib zuerst das Zugangspasswort ein." }),
      {
        status: 401,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex, nofollow"
        }
      }
    );
  }

  const requestedPath = sanitizeNextPath(url.pathname + url.search);
  return renderGatePage(requestedPath);
};

export const config: Config = {
  path: "/*"
};
