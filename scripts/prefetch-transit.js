#!/usr/bin/env node
/**
 * SPRAYMAP — Lokaler ÖPNV-Netz-Importer (OpenStreetMap -> public/data/transit/*.json)
 * Lädt S-Bahn, U-Bahn, Metro, RER, Light Rail, Schwebebahn (und Tram-Fallback)
 * für alle 18 deutschen Städte + 30 europäischen Hauptstädte lokal auf die Festplatte.
 * Dadurch laden alle Netze im Browser in < 5 ms (komplett ohne Overpass-Bottleneck).
 */

const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, '..', 'public', 'data', 'transit');
fs.mkdirSync(OUT_DIR, { recursive: true });

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

const CITIES = {
  // Deutschland (18)
  berlin: { label: 'Berlin', center: [13.405, 52.512], halfLat: 0.18, halfLng: 0.27 },
  hamburg: { label: 'Hamburg', center: [9.993, 53.555], halfLat: 0.17, halfLng: 0.25 },
  muenchen: { label: 'München', center: [11.565, 48.140], halfLat: 0.17, halfLng: 0.25 },
  koeln: { label: 'Köln', center: [6.955, 50.945], halfLat: 0.16, halfLng: 0.24 },
  duesseldorf: { label: 'Düsseldorf', center: [6.782, 51.225], halfLat: 0.16, halfLng: 0.24 },
  frankfurt: { label: 'Frankfurt', center: [8.680, 50.112], halfLat: 0.16, halfLng: 0.24 },
  stuttgart: { label: 'Stuttgart', center: [9.180, 48.778], halfLat: 0.16, halfLng: 0.24 },
  dortmund: { label: 'Dortmund', center: [7.460, 51.515], halfLat: 0.15, halfLng: 0.23 },
  essen: { label: 'Essen / Bochum', center: [7.090, 51.460], halfLat: 0.15, halfLng: 0.24 },
  leipzig: { label: 'Leipzig', center: [12.378, 51.335], halfLat: 0.15, halfLng: 0.23 },
  dresden: { label: 'Dresden', center: [13.745, 51.058], halfLat: 0.15, halfLng: 0.23 },
  nuernberg: { label: 'Nürnberg', center: [11.072, 49.450], halfLat: 0.15, halfLng: 0.23 },
  hannover: { label: 'Hannover', center: [9.735, 52.376], halfLat: 0.15, halfLng: 0.23 },
  bremen: { label: 'Bremen', center: [8.807, 53.080], halfLat: 0.15, halfLng: 0.23 },
  bonn: { label: 'Bonn', center: [7.098, 50.735], halfLat: 0.14, halfLng: 0.21 },
  karlsruhe: { label: 'Karlsruhe', center: [8.404, 49.009], halfLat: 0.15, halfLng: 0.22 },
  mannheim: { label: 'Mannheim / Ludwigshafen', center: [8.466, 49.487], halfLat: 0.15, halfLng: 0.22 },
  wuppertal: { label: 'Wuppertal', center: [7.150, 51.256], halfLat: 0.12, halfLng: 0.19 },

  // Europäische Hauptstädte (30)
  amsterdam: { label: 'Amsterdam', center: [4.895, 52.370], halfLat: 0.15, halfLng: 0.22 },
  athen: { label: 'Athen', center: [23.728, 37.984], halfLat: 0.16, halfLng: 0.22 },
  belgrad: { label: 'Belgrad', center: [20.457, 44.812], halfLat: 0.14, halfLng: 0.20 },
  bern: { label: 'Bern', center: [7.447, 46.948], halfLat: 0.14, halfLng: 0.20 },
  bratislava: { label: 'Bratislava', center: [17.108, 48.149], halfLat: 0.13, halfLng: 0.19 },
  bruessel: { label: 'Brüssel', center: [4.352, 50.847], halfLat: 0.14, halfLng: 0.21 },
  budapest: { label: 'Budapest', center: [19.040, 47.498], halfLat: 0.16, halfLng: 0.23 },
  bukarest: { label: 'Bukarest', center: [26.103, 44.427], halfLat: 0.15, halfLng: 0.22 },
  dublin: { label: 'Dublin', center: [-6.260, 53.349], halfLat: 0.15, halfLng: 0.22 },
  helsinki: { label: 'Helsinki', center: [24.938, 60.170], halfLat: 0.16, halfLng: 0.26 },
  kiew: { label: 'Kiew', center: [30.523, 50.450], halfLat: 0.16, halfLng: 0.24 },
  kopenhagen: { label: 'Kopenhagen', center: [12.568, 55.676], halfLat: 0.16, halfLng: 0.24 },
  lissabon: { label: 'Lissabon', center: [-9.139, 38.722], halfLat: 0.15, halfLng: 0.22 },
  ljubljana: { label: 'Ljubljana', center: [14.506, 46.057], halfLat: 0.13, halfLng: 0.19 },
  london: { label: 'London', center: [-0.128, 51.507], halfLat: 0.17, halfLng: 0.27 },
  luxemburg: { label: 'Luxemburg', center: [6.132, 49.612], halfLat: 0.12, halfLng: 0.18 },
  madrid: { label: 'Madrid', center: [-3.704, 40.417], halfLat: 0.17, halfLng: 0.24 },
  oslo: { label: 'Oslo', center: [10.752, 59.914], halfLat: 0.16, halfLng: 0.26 },
  paris: { label: 'Paris', center: [2.352, 48.857], halfLat: 0.16, halfLng: 0.24 },
  prag: { label: 'Prag', center: [14.438, 50.076], halfLat: 0.15, halfLng: 0.22 },
  reykjavik: { label: 'Reykjavík', center: [-21.943, 64.147], halfLat: 0.12, halfLng: 0.22 },
  riga: { label: 'Riga', center: [24.105, 56.949], halfLat: 0.14, halfLng: 0.22 },
  rom: { label: 'Rom', center: [12.496, 41.903], halfLat: 0.16, halfLng: 0.23 },
  sofia: { label: 'Sofia', center: [23.322, 42.698], halfLat: 0.14, halfLng: 0.20 },
  stockholm: { label: 'Stockholm', center: [18.069, 59.329], halfLat: 0.16, halfLng: 0.26 },
  tallinn: { label: 'Tallinn', center: [24.754, 59.437], halfLat: 0.13, halfLng: 0.22 },
  vilnius: { label: 'Vilnius', center: [25.279, 54.687], halfLat: 0.14, halfLng: 0.22 },
  warschau: { label: 'Warschau', center: [21.012, 52.230], halfLat: 0.16, halfLng: 0.24 },
  wien: { label: 'Wien', center: [16.374, 48.208], halfLat: 0.16, halfLng: 0.24 },
  zagreb: { label: 'Zagreb', center: [15.982, 45.815], halfLat: 0.13, halfLng: 0.20 }
};

const SEED_LINES = [];

function getLineCenterCoord(line) {
  const pts = line.coordinates && line.coordinates.length ? line.coordinates : (line.multiCoordinates && line.multiCoordinates[0]) || [];
  if (!pts.length) return null;
  return pts[Math.floor(pts.length / 2)];
}

function normalizeTransitRef(rawRef) {
  let clean = String(rawRef || '').trim().replace(/\s+/g, '').toUpperCase();
  if (clean === 'S42') clean = 'S41';
  return clean;
}

function findMatchingSeedLine(canonicalRef, centerCoord) {
  if (!centerCoord) return null;
  for (const seed of SEED_LINES) {
    const sc = getLineCenterCoord(seed);
    if (!sc) continue;
    if (Math.abs(sc[1] - centerCoord[1]) < 0.35 && Math.abs(sc[0] - centerCoord[0]) < 0.45) {
      const refs = (seed.match_refs || []).map((r) => r.toUpperCase());
      if (refs.includes(canonicalRef)) return seed;
    }
  }
  return null;
}

function simplifyWayCoords(geometry) {
  const out = [];
  let prevLon = null;
  let prevLat = null;
  const lastIdx = geometry.length - 1;
  for (let i = 0; i <= lastIdx; i++) {
    const pt = geometry[i];
    if (typeof pt.lon !== 'number' || typeof pt.lat !== 'number') continue;
    const lon = Math.round(pt.lon * 10000) / 10000;
    const lat = Math.round(pt.lat * 10000) / 10000;
    if (i === 0 || i === lastIdx || Math.abs(lon - prevLon) >= 0.00035 || Math.abs(lat - prevLat) >= 0.00035) {
      out.push([lon, lat]);
      prevLon = lon;
      prevLat = lat;
    }
  }
  return out;
}

function parseOsmElements(elements, fallbackCity) {
  const palette = ['#30a46c', '#0091ff', '#e58e26', '#e5484d', '#8e4ec6', '#eab308', '#06b6d4', '#ec4899'];
  const candidates = new Map();

  for (const rel of elements || []) {
    if (rel.type !== 'relation' || !Array.isArray(rel.members)) continue;
    const tags = rel.tags || {};
    const routeType = (tags.route || '').toLowerCase();
    if (!['subway', 'light_rail', 'train', 'monorail', 'tram', 'trolleybus'].includes(routeType)) continue;

    let rawRef = (tags.ref || '').trim();
    if (!rawRef) {
      const shortName = (tags.short_name || tags.name || '')
        .replace(/^(London\s+Underground|Metro|Métro|U-Bahn|S-Bahn|RER|DLR|Tram|Line|Linie)\s*[-:]?\s*/i, '')
        .split(/[:(–—>-]|=>/)[0]
        .trim();
      if (!shortName) continue;
      rawRef = shortName.slice(0, 14);
    }

    const canonicalRef = normalizeTransitRef(rawRef);
    const seenWayIds = new Set();
    const segments = [];
    let totalPoints = 0;
    let sumLat = 0;
    let sumLng = 0;

    for (const m of rel.members) {
      if (m.type !== 'way' || !Array.isArray(m.geometry) || m.geometry.length < 2) continue;
      const role = (m.role || '').toLowerCase();
      if (role.includes('platform') || role.includes('stop')) continue;
      if (seenWayIds.has(m.ref)) continue;
      seenWayIds.add(m.ref);

      const coords = simplifyWayCoords(m.geometry);
      for (let i = 0; i < coords.length; i++) {
        sumLng += coords[i][0];
        sumLat += coords[i][1];
        totalPoints++;
      }
      if (coords.length >= 2) segments.push(coords);
    }

    if (segments.length === 0 || totalPoints === 0) continue;

    const centerCoord = [
      Math.round((sumLng / totalPoints) * 10000) / 10000,
      Math.round((sumLat / totalPoints) * 10000) / 10000
    ];
    const metroBucket = `${Math.round(centerCoord[1] * 2)},${Math.round(centerCoord[0] * 2)}`;
    const uniqueKey = `${metroBucket}::${canonicalRef}`;

    const existing = candidates.get(uniqueKey);
    if (existing && existing.wayCount >= segments.length) continue;

    const typeLabel =
      routeType === 'subway'
        ? 'Metro / U-Bahn'
        : routeType === 'monorail'
        ? 'Schwebebahn'
        : routeType === 'tram'
        ? 'Tram'
        : routeType === 'trolleybus'
        ? 'Trolleybus'
        : 'S-Bahn / Vorortbahn';
    const operator = (tags.operator || tags.network || typeLabel).trim();
    const colorHash = canonicalRef.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const rawColour = (tags.colour || '').trim();
    const validHex = /^#[0-9a-fA-F]{3,6}$/.test(rawColour) ? rawColour : palette[colorHash % palette.length];

    const displayCode = canonicalRef === 'S41' && Math.abs(centerCoord[1] - 52.51) < 0.3 ? 'S41 / S42' : rawRef;
    const matchedSeed = findMatchingSeedLine(canonicalRef, centerCoord);

    candidates.set(uniqueKey, {
      id: `osm_${uniqueKey.replace(/[^a-zA-Z0-9_]/g, '_')}`,
      alias_seed_id: matchedSeed ? matchedSeed.id : null,
      osm_relation_id: rel.id,
      canonical_ref: canonicalRef,
      city: matchedSeed ? matchedSeed.city : fallbackCity,
      code: displayCode.length > 14 ? displayCode.slice(0, 14) : displayCode,
      name: (tags.name || `${displayCode} (${operator})`).replace(/\s*=>\s*/g, ' – '),
      operator,
      color: validHex,
      is_osm_live: true,
      description: `${typeLabel} · ${operator}`,
      stations:
        matchedSeed && matchedSeed.stations && matchedSeed.stations.length
          ? matchedSeed.stations
          : [tags.from, tags.to].filter(Boolean),
      center: centerCoord,
      wayCount: segments.length,
      multiCoordinates: segments,
      coordinates: segments[Math.floor(segments.length / 2)]
    });
  }

  return Array.from(candidates.values()).sort((a, b) =>
    (a.code || '').localeCompare(b.code || '', 'de', { numeric: true })
  );
}

async function queryOverpass(query, retries = 3) {
  const body = 'data=' + encodeURIComponent(query);
  for (let attempt = 0; attempt < retries; attempt++) {
    // Race all mirrors in parallel and abort losers as soon as the fastest answers!
    const controllers = OVERPASS_ENDPOINTS.map(() => new AbortController());
    const timers = controllers.map((c) => setTimeout(() => c.abort(), 16000));
    try {
      const json = await Promise.any(
        OVERPASS_ENDPOINTS.map((endpoint, idx) =>
          fetch(endpoint, {
            method: 'POST',
            body,
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
              'User-Agent': 'SPRAYMAP-LocalPrefetch/1.0'
            },
            signal: controllers[idx].signal
          }).then(async (res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const parsed = await res.json();
            if (!parsed || !Array.isArray(parsed.elements)) throw new Error('Invalid JSON');
            controllers.forEach((c, i) => {
              if (i !== idx) c.abort();
            });
            return parsed;
          })
        )
      );
      timers.forEach((t) => clearTimeout(t));
      return json;
    } catch (_) {
      timers.forEach((t) => clearTimeout(t));
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }
  throw new Error('All Overpass mirrors failed');
}

function writeCurrentIndex() {
  const cities = [];
  for (const [key, cfg] of Object.entries(CITIES)) {
    const filePath = path.join(OUT_DIR, `${key}.json`);
    let count = 0;
    if (fs.existsSync(filePath)) {
      try {
        const d = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        count = Array.isArray(d.lines) ? d.lines.length : 0;
      } catch (_) {}
    }
    cities.push({ key, label: cfg.label, center: cfg.center, count });
  }
  fs.writeFileSync(
    path.join(OUT_DIR, 'index.json'),
    JSON.stringify({ updated_at: new Date().toISOString(), cities }, null, 2),
    'utf8'
  );
}

async function fetchCity(key, cfg) {
  const filePath = path.join(OUT_DIR, `${key}.json`);
  const minLinesToSkip = process.argv.includes('--refresh-small') ? 3 : 1;
  if (!process.argv.includes('--force') && fs.existsSync(filePath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (existing && Array.isArray(existing.lines) && existing.lines.length >= minLinesToSkip) {
        console.log(`[SKIP] ${cfg.label} (${existing.lines.length} Linien bereits lokal)`);
        return { key, label: cfg.label, center: cfg.center, count: existing.lines.length };
      }
    } catch (_) {}
  }

  const [lng, lat] = cfg.center;
  const s = +(lat - cfg.halfLat).toFixed(3);
  const n = +(lat + cfg.halfLat).toFixed(3);
  const w = +(lng - cfg.halfLng).toFixed(3);
  const e = +(lng + cfg.halfLng).toFixed(3);
  const bbox = `${s},${w},${n},${e}`;

  const railQuery = `[out:json][timeout:18];
(
  relation["route"~"^(subway|light_rail|monorail)$"](${bbox});
  relation["route"="train"]["ref"~"^(S|RS|C|FL|SKM|RER|R)[ -]?[0-9A-E]{1,2}[a-z]?$",i](${bbox});
  relation["route"="train"]["network"~"RER|Transilien|Overground|Elizabeth|TfL|S-tog|Pendeltåg|Cercan|DART|S-Bahn|HÉV|Rodalies|VVO|MDV",i](${bbox});
);
out geom;`;

  let lines = [];
  try {
    const json = await queryOverpass(railQuery);
    lines = parseOsmElements(json.elements, cfg.label);

    if (lines.length === 0) {
      const tramQuery = `[out:json][timeout:14];
(
  relation["route"~"^(tram|trolleybus)$"](${bbox});
);
out geom;`;
      const tramJson = await queryOverpass(tramQuery);
      lines = parseOsmElements(tramJson.elements, cfg.label);
    }

    const payload = {
      key,
      label: cfg.label,
      center: cfg.center,
      updated_at: new Date().toISOString(),
      lines
    };
    fs.writeFileSync(filePath, JSON.stringify(payload), 'utf8');
    writeCurrentIndex();
    const kb = Math.round(Buffer.byteLength(JSON.stringify(payload)) / 1024);
    console.log(`[OK]   ${cfg.label}: ${lines.length} Linien gespeichert (${kb} KB)`);
    return { key, label: cfg.label, center: cfg.center, count: lines.length };
  } catch (err) {
    console.error(`[FAIL] ${cfg.label}: ${err.message}`);
    return { key, label: cfg.label, center: cfg.center, count: 0, error: err.message };
  }
}

async function main() {
  writeCurrentIndex();
  const entries = Object.entries(CITIES);
  const results = [];
  const CONCURRENCY = 2;
  let cursor = 0;

  async function worker() {
    while (cursor < entries.length) {
      const idx = cursor++;
      const [key, cfg] = entries[idx];
      const res = await fetchCity(key, cfg);
      results.push(res);
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  console.log(`Starte lokalen ÖPNV-Import für ${entries.length} Städte (Concurrency=${CONCURRENCY}, Mirror-Racing)...`);
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  writeCurrentIndex();
  const okCount = results.filter((r) => r.count > 0).length;
  const totalLines = results.reduce((s, r) => s + r.count, 0);
  console.log(`\nFertig: ${okCount}/${entries.length} Städte mit insgesamt ${totalLines} Linien lokal gespeichert!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
