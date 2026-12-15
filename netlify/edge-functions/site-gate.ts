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
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/__gate")) {
    return "/";
  }
  return trimmed;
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
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 20px;
      background:
        radial-gradient(circle at 20% 20%, rgba(212, 255, 51, 0.08), transparent 42%),
        radial-gradient(circle at 80% 80%, rgba(56, 189, 248, 0.08), transparent 45%),
        #0e1014;
      color: #f3f4f6;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 410px;
      padding: 30px 26px;
      border-radius: 16px;
      background: #15181f;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.6);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      letter-spacing: 0.04em;
      font-size: 13px;
      color: #f3f4f6;
    }
    .mark {
      width: 10px;
      height: 10px;
      border-radius: 2.5px;
      background: #d4ff33;
    }
    .pill {
      align-self: flex-start;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(245, 165, 36, 0.15);
      color: #f5a524;
    }
    h1 { font-size: 20px; font-weight: 600; letter-spacing: -0.02em; }
    p { font-size: 13.5px; color: #98a0ae; line-height: 1.5; }
    .err {
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(229, 72, 77, 0.14);
      border: 1px solid rgba(229, 72, 77, 0.35);
      color: #fca5a5;
      font-size: 13px;
    }
    form { display: flex; flex-direction: column; gap: 12px; margin-top: 4px; }
    label { font-size: 12px; color: #98a0ae; display: block; margin-bottom: 5px; }
    input[type="password"] {
      width: 100%;
      padding: 11px 13px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #1c202a;
      color: #f3f4f6;
      font-size: 14px;
      outline: none;
    }
    input[type="password"]:focus {
      border-color: #d4ff33;
      box-shadow: 0 0 0 2px rgba(212, 255, 51, 0.18);
    }
    button {
      padding: 11px 16px;
      border-radius: 10px;
      border: none;
      background: #d4ff33;
      color: #101215;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: #e0ff66; }
    .note { font-size: 11.5px; color: #68707e; line-height: 1.45; }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand"><span class="mark"></span><span>SPRAYMAP</span></div>
    <span class="pill">Geschützter Testmodus</span>
    <h1>Zugangspasswort eingeben</h1>
    <p>Diese Testversion ist passwortgeschützt. Aus Sicherheitsgründen wird das Passwort bei jeder neuen Browser-Sitzung erneut abgefragt.</p>
    ${errorMessage ? `<div class="err" role="alert">${escapeHtml(errorMessage)}</div>` : ""}
    <form method="POST" action="/__gate/unlock" autocomplete="off">
      <input type="hidden" name="next" value="${escapeHtml(nextPath)}" />
      <div>
        <label for="gatePw">Test-Passwort</label>
        <input id="gatePw" name="password" type="password" placeholder="Passwort eingeben…" required autofocus autocomplete="off" />
      </div>
      <button type="submit">Website freischalten</button>
    </form>
    <p class="note">Es wird ausschließlich ein temporäres Sitzungs-Cookie gesetzt (ohne dauerhafte Speicherung, ohne Tracking).</p>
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
