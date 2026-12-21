/**
 * SPRAYMAP — Media Validation, Binary EXIF/GPS Stripping & Netlify Blobs / Local Storage Adapter
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getDeployContext, isNetlifyRuntime } from './env.mjs';

export const MAX_IMAGE_BYTES = 4.2 * 1024 * 1024; // Sicher unter Netlify 6 MB Function-Payload-Grenze
const BLOBS_REGION = 'eu-central-1'; // Konsistente EU-Region für site-weite Blobs-Stores

function getLocalBaseDir() {
  try {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const candidate = path.resolve(dir, '..', '..');
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
  } catch (_) {
    // fallback to cwd
  }
  return process.cwd();
}

function getLocalUploadsDir() {
  const dir = path.join(getLocalBaseDir(), 'data', 'local-uploads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getLocalTransitCacheDir() {
  const dir = path.join(getLocalBaseDir(), 'data', 'transit-cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function getNetlifyBlobStore(baseName) {
  const { getStore } = await import('@netlify/blobs');
  // Kontext-isolierter Store-Name: Deploy Previews berühren NIEMALS Produktionsdaten!
  const ctx = getDeployContext();
  const suffix = ctx === 'production' ? 'prod' : 'preview';
  return getStore({
    name: `${baseName}-${suffix}`,
    region: BLOBS_REGION
  });
}

export function validateMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // Vollständige 8-Byte PNG-Signatur prüfen
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

/**
 * Echtes, strikt Fail-Closed binäres Entfernen von EXIF / GPS / XMP / IPTC / ICC / Kommentaren.
 * Gibt bei beschädigten oder unvollständigen Dateien IMMER null/Fehler zurück (niemals Rohdaten!).
 */
export function stripImageMetadata(buffer, mime) {
  try {
    let stripped = null;
    if (mime === 'image/jpeg') stripped = stripJpegMetadata(buffer);
    else if (mime === 'image/png') stripped = stripPngMetadata(buffer);
    else if (mime === 'image/webp') stripped = stripWebpMetadata(buffer);
    if (!stripped || stripped.length < 16) {
      return { ok: false, error: 'Bild-Metadaten konnten nicht sicher entfernt werden. Bitte als gültiges JPEG, PNG oder WebP speichern.' };
    }
    return { ok: true, buffer: stripped };
  } catch (_) {
    return { ok: false, error: 'Bild-Metadaten konnten nicht sicher entfernt werden. Bitte als gültiges JPEG, PNG oder WebP speichern.' };
  }
}

function stripJpegMetadata(buf) {
  if (!buf || buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const chunks = [buf.subarray(0, 2)]; // SOI
  let offset = 2;
  let sawSos = false;
  let sawEoi = false;

  while (offset < buf.length) {
    if (buf[offset] !== 0xff) return null;
    while (offset < buf.length && buf[offset] === 0xff) offset++;
    if (offset >= buf.length) return null;
    const marker = buf[offset];
    offset++;

    if (marker === 0xd9) {
      chunks.push(Buffer.from([0xff, 0xd9]));
      sawEoi = true;
      break; // Alles nach EOI (Trailing/Polyglot-Daten) wird verworfen
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(Buffer.from([0xff, marker]));
      continue;
    }
    if (offset + 2 > buf.length) return null;
    const segLen = buf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buf.length) return null;

    if (marker === 0xda) {
      // SOS (Start of Scan): Header behalten, danach Entropie-Daten bis zum nächsten echten Marker scannen
      sawSos = true;
      const sosStart = offset - 2;
      offset += segLen;
      let scanPos = offset;
      while (scanPos < buf.length) {
        if (buf[scanPos] === 0xff) {
          let nextIdx = scanPos + 1;
          while (nextIdx < buf.length && buf[nextIdx] === 0xff) nextIdx++;
          if (nextIdx >= buf.length) return null;
          const nextMarker = buf[nextIdx];
          // 0x00 = byte-stuffed 0xFF; 0xD0..0xD7 = RSTn-Marker innerhalb des Scans
          if (nextMarker === 0x00 || (nextMarker >= 0xd0 && nextMarker <= 0xd7)) {
            scanPos = nextIdx + 1;
            continue;
          }
          // Echter nächster Marker (z. B. EOI oder nächster Scan bei Progressive JPEG)
          chunks.push(buf.subarray(sosStart, scanPos));
          offset = scanPos;
          break;
        }
        scanPos++;
      }
      if (scanPos >= buf.length) return null; // Fehlender EOI-Marker -> Fail-Closed!
      continue;
    }

    // Alle APP1..APP15 (EXIF, XMP, IPTC, ICC, GPS) und COM (0xFE) strikt entfernen!
    const isMetadataMarker = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isMetadataMarker) {
      chunks.push(buf.subarray(offset - 2, offset + segLen));
    }
    offset += segLen;
  }

  if (!sawSos || !sawEoi) return null;
  const out = Buffer.concat(chunks);
  return out.length >= 16 ? out : null;
}

function stripPngMetadata(buf) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf || buf.length < 33 || !buf.subarray(0, 8).equals(sig)) return null;
  // iCCP, tEXt, zTXt, iTXt, eXIf, tIME usw. werden vollständig entfernt; nur reine Bild-/sRGB-Chunks bleiben
  const keepTypes = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'sRGB', 'cHRM']);
  const chunks = [sig];
  let offset = 8;
  let sawIhdr = false;
  let sawIdat = false;
  let sawIend = false;

  while (offset + 12 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const total = 12 + length;
    if (offset + total > buf.length) return null; // Abgeschnittener Chunk -> Fail-Closed!
    if (type === 'IHDR') sawIhdr = true;
    if (type === 'IDAT') sawIdat = true;
    if (keepTypes.has(type)) {
      chunks.push(buf.subarray(offset, offset + total));
    }
    offset += total;
    if (type === 'IEND') {
      sawIend = true;
      break; // Trailing-Daten nach IEND werden verworfen
    }
  }

  if (!sawIhdr || !sawIdat || !sawIend) return null;
  const out = Buffer.concat(chunks);
  return out.length >= 33 ? out : null;
}

function stripWebpMetadata(buf) {
  if (!buf || buf.length < 16 || buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
    return null;
  }
  // EXIF, XMP und fremde ICC-Farbprofile (ICCP) strippen -> einheitliches sRGB ohne Kamera-Metadaten
  const dropTypes = new Set(['EXIF', 'XMP ', 'ICCP']);
  const imageChunks = new Set(['VP8 ', 'VP8L', 'ALPH', 'ANMF']);
  const kept = [];
  let offset = 12;
  let sawImageData = false;

  while (offset + 8 <= buf.length) {
    const fourcc = buf.subarray(offset, offset + 4).toString('ascii');
    const size = buf.readUInt32LE(offset + 4);
    const padded = 8 + size + (size % 2);
    if (offset + 8 + size > buf.length) return null; // Abgeschnittener Chunk -> Fail-Closed!

    if (!dropTypes.has(fourcc)) {
      if (imageChunks.has(fourcc)) sawImageData = true;
      const slice = Buffer.from(buf.subarray(offset, Math.min(offset + padded, buf.length)));
      // In VP8X-Header die ICC (bit 5 = 0x20), EXIF (bit 3 = 0x08) und XMP (bit 2 = 0x04) Flags löschen
      if (fourcc === 'VP8X' && slice.length >= 12) {
        slice[8] = slice[8] & ~(0x20 | 0x08 | 0x04);
      }
      kept.push(slice);
    }
    offset += padded;
  }

  if (!sawImageData || kept.length === 0) return null;
  const body = Buffer.concat(kept);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(4 + body.length, 4);
  header.write('WEBP', 8, 'ascii');
  return Buffer.concat([header, body]);
}

export function decodeDataUrlImage(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
    return { ok: false, error: 'Ungültige Bilddaten.' };
  }
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return { ok: false, error: 'Ungültiges Data-URL-Format.' };
  const base64Part = dataUrl.slice(commaIdx + 1);
  const rawBuf = Buffer.from(base64Part, 'base64');
  if (rawBuf.length === 0) return { ok: false, error: 'Leere Bilddatei.' };
  if (rawBuf.length > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Bild ist zu groß (maximal 4 MB nach Komprimierung erlaubt).' };
  }
  const magic = validateMagicBytes(rawBuf);
  if (!magic) {
    return { ok: false, error: 'Ungültiges Bildformat (nur JPEG, PNG oder WebP erlaubt).' };
  }
  const stripped = stripImageMetadata(rawBuf, magic.mime);
  if (!stripped.ok) return stripped;
  return { ok: true, buffer: stripped.buffer, mime: magic.mime, ext: magic.ext };
}

export async function saveUploadedImage(dataUrl, prefix = 'art') {
  const decoded = decodeDataUrlImage(dataUrl);
  if (!decoded.ok) return decoded;

  const key = `${prefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${decoded.ext}`;

  if (isNetlifyRuntime()) {
    const store = await getNetlifyBlobStore('spraymap-media');
    await store.set(key, decoded.buffer, {
      metadata: {
        contentType: decoded.mime,
        uploadedAt: new Date().toISOString()
      }
    });
  } else {
    const dir = getLocalUploadsDir();
    fs.writeFileSync(path.join(dir, key), decoded.buffer);
    fs.writeFileSync(
      path.join(dir, `${key}.meta.json`),
      JSON.stringify({ contentType: decoded.mime, uploadedAt: new Date().toISOString() }),
      'utf8'
    );
  }

  return {
    ok: true,
    key,
    url: `/api/media/${key}`,
    mime: decoded.mime,
    bytes: decoded.buffer.length
  };
}

const SAFE_MEDIA_KEY_RE = /^(art|thumb)_\d+_[a-f0-9]{12}\.(jpg|png|webp)$/;
const ALLOWED_MEDIA_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function safeMimeFromKey(key, fallback = '') {
  if (ALLOWED_MEDIA_MIMES.has(fallback)) return fallback;
  const ext = path.extname(key).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'application/octet-stream';
}

export async function readMediaObject(rawKey) {
  const key = String(rawKey || '').trim();
  if (!SAFE_MEDIA_KEY_RE.test(key)) return null;

  if (isNetlifyRuntime()) {
    const store = await getNetlifyBlobStore('spraymap-media');
    const entry = await store.getWithMetadata(key, { type: 'arrayBuffer' });
    if (entry === null) return null;
    const contentType = safeMimeFromKey(key, entry.metadata?.contentType || '');
    return { data: Buffer.from(entry.data), contentType };
  }

  const dir = getLocalUploadsDir();
  const fullPath = path.join(dir, key);
  if (!fs.existsSync(fullPath)) return null;
  try {
    if (!fs.statSync(fullPath).isFile()) return null;
  } catch (_) {
    return null;
  }
  let metaMime = '';
  const metaPath = path.join(dir, `${key}.meta.json`);
  if (fs.existsSync(metaPath)) {
    try {
      metaMime = JSON.parse(fs.readFileSync(metaPath, 'utf8')).contentType || '';
    } catch (_) {}
  }
  const contentType = safeMimeFromKey(key, metaMime);
  return { data: fs.readFileSync(fullPath), contentType };
}

export function extractMediaKey(urlOrKey) {
  const raw = String(urlOrKey || '').trim();
  const key = raw.startsWith('/api/media/') ? raw.slice('/api/media/'.length) : raw;
  if (!SAFE_MEDIA_KEY_RE.test(key)) return null;
  return key;
}

export async function deleteMediaObject(urlOrKey) {
  const key = extractMediaKey(urlOrKey);
  if (!key) return false;

  if (isNetlifyRuntime()) {
    try {
      const store = await getNetlifyBlobStore('spraymap-media');
      await store.delete(key);
      return true;
    } catch (_) {
      return false;
    }
  }

  try {
    const dir = getLocalUploadsDir();
    const fullPath = path.join(dir, key);
    const metaPath = path.join(dir, `${key}.meta.json`);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    return true;
  } catch (_) {
    return false;
  }
}

export async function readCachedTransitCell(cellKey) {
  const safeCell = String(cellKey || '').replace(/[^a-zA-Z0-9_,-]/g, '');
  if (!safeCell) return null;

  if (isNetlifyRuntime()) {
    try {
      const store = await getNetlifyBlobStore('spraymap-transit');
      const data = await store.get(safeCell, { type: 'json' });
      return data || null;
    } catch (_) {
      return null;
    }
  }

  const filePath = path.join(getLocalTransitCacheDir(), `${safeCell}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_) {
    return null;
  }
}

export async function writeCachedTransitCell(cellKey, record) {
  const safeCell = String(cellKey || '').replace(/[^a-zA-Z0-9_,-]/g, '');
  if (!safeCell) return false;

  if (isNetlifyRuntime()) {
    try {
      const store = await getNetlifyBlobStore('spraymap-transit');
      await store.setJSON(safeCell, record);
      return true;
    } catch (_) {
      return false;
    }
  }

  const filePath = path.join(getLocalTransitCacheDir(), `${safeCell}.json`);
  fs.writeFileSync(filePath, JSON.stringify(record), 'utf8');
  return true;
}
