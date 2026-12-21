/* ==========================================================================
   SPRAYMAP E2EE — Browser-native Ende-zu-Ende-Verschlüsselung (Web Crypto)
   ECDH P-256 + HKDF-SHA-256 + AES-256-GCM + PBKDF2-SHA-256 Key-Vault
   Null externe Abhängigkeiten · Klartext verlässt niemals das Gerät.
   ========================================================================== */
(function initSprayMapE2EE(root) {
  'use strict';

  const IDB_NAME = 'spraymap_e2ee_v1';
  const IDB_STORE = 'identity_keys';
  const PBKDF2_ITERATIONS = 310000;

  const te = new TextEncoder();
  const td = new TextDecoder();

  const memIdentityKeys = new Map(); // userId -> CryptoKey (non-extractable)
  const memConvKeys = new Map(); // `${convId}:${version}` -> CryptoKey (AES-GCM)

  function getSubtle() {
    const c = root.crypto || (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
    if (!c || !c.subtle) {
      throw new Error('Web Crypto API (HTTPS) ist in diesem Browser nicht verfügbar.');
    }
    return { crypto: c, subtle: c.subtle };
  }

  function isAvailable() {
    const c = root.crypto || (typeof globalThis !== 'undefined' ? globalThis.crypto : null);
    return Boolean(c && c.subtle);
  }

  function toBase64(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (typeof Buffer !== 'undefined' && typeof btoa === 'undefined') {
      return Buffer.from(arr).toString('base64');
    }
    let bin = '';
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }

  function fromBase64(b64) {
    if (typeof Buffer !== 'undefined' && typeof atob === 'undefined') {
      return new Uint8Array(Buffer.from(String(b64), 'base64'));
    }
    const bin = atob(String(b64));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function canonicalPublicJwk(jwk) {
    if (!jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) {
      throw new Error('Ungültiger öffentlicher E2EE-Schlüssel.');
    }
    return { kty: 'EC', crv: 'P-256', x: String(jwk.x), y: String(jwk.y) };
  }

  // ==================== INDEXEDDB KEY STORAGE ====================
  let idbPromise = null;
  function openIdb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'userId' });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onclose = () => { idbPromise = null; };
          db.onversionchange = () => {
            try { db.close(); } catch (_) {}
            idbPromise = null;
          };
          resolve(db);
        };
        req.onerror = () => {
          idbPromise = null;
          resolve(null);
        };
      } catch (_) {
        idbPromise = null;
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function storePrivateKey(userId, nonExtractableKey) {
    if (!userId || !nonExtractableKey) return;
    memIdentityKeys.set(userId, nonExtractableKey);
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ userId, key: nonExtractableKey, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async function loadPrivateKey(userId) {
    if (!userId) return null;
    if (memIdentityKeys.has(userId)) return memIdentityKeys.get(userId);
    const db = await openIdb();
    if (!db) return null;
    const key = await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(userId);
        req.onsuccess = () => resolve(req.result ? req.result.key : null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
    if (key) memIdentityKeys.set(userId, key);
    return key || null;
  }

  async function clearPrivateKey(userId) {
    if (userId) memIdentityKeys.delete(userId);
    else memIdentityKeys.clear();
    memConvKeys.clear();
    const db = await openIdb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        if (userId) tx.objectStore(IDB_STORE).delete(userId);
        else tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  function clearConversationKeyCache() {
    memConvKeys.clear();
  }

  // ==================== IDENTITY KEYPAIR & PASSWORD VAULT ====================
  async function generateIdentityKeyPair() {
    const { subtle } = getSubtle();
    const pair = await subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits']
    );
    const pubRaw = await subtle.exportKey('jwk', pair.publicKey);
    const privJwk = await subtle.exportKey('jwk', pair.privateKey);
    const pubJwk = canonicalPublicJwk(pubRaw);
    const nonExtractablePrivateKey = await subtle.importKey(
      'jwk',
      privJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits']
    );
    return {
      publicKeyJson: JSON.stringify(pubJwk),
      privateJwk: privJwk,
      nonExtractablePrivateKey
    };
  }

  async function deriveVaultKey(password, saltBytes, iterations) {
    const { subtle } = getSubtle();
    const baseKey = await subtle.importKey('raw', te.encode(String(password)), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptPrivateKeyVault(privateJwk, password) {
    const { crypto, subtle } = getSubtle();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const vaultKey = await deriveVaultKey(password, salt, PBKDF2_ITERATIONS);
    const ctBuf = await subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: te.encode('spraymap:vault:v1') },
      vaultKey,
      te.encode(JSON.stringify(privateJwk))
    );
    return JSON.stringify({
      v: 1,
      alg: 'PBKDF2-AES-256-GCM',
      iter: PBKDF2_ITERATIONS,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(ctBuf))
    });
  }

  async function decryptPrivateKeyVault(vaultJson, password) {
    const { subtle } = getSubtle();
    const env = typeof vaultJson === 'string' ? JSON.parse(vaultJson) : vaultJson;
    if (!env || env.v !== 1 || !env.salt || !env.iv || !env.ct) {
      throw new Error('Ungültiges Schlüssel-Tresor-Format.');
    }
    const iter = Math.min(1000000, Math.max(100000, Number(env.iter) || PBKDF2_ITERATIONS));
    const salt = fromBase64(env.salt);
    const iv = fromBase64(env.iv);
    const ct = fromBase64(env.ct);
    const vaultKey = await deriveVaultKey(password, salt, iter);
    let plainBuf;
    try {
      plainBuf = await subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: te.encode('spraymap:vault:v1') },
        vaultKey,
        ct
      );
    } catch (_) {
      throw new Error('Passwort für den Schlüssel-Tresor stimmt nicht.');
    }
    const privateJwk = JSON.parse(td.decode(plainBuf));
    const nonExtractablePrivateKey = await subtle.importKey(
      'jwk',
      privateJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits']
    );
    return { privateJwk, nonExtractablePrivateKey };
  }

  async function createVaultBundle(password) {
    const { publicKeyJson, privateJwk, nonExtractablePrivateKey } = await generateIdentityKeyPair();
    const encryptedPrivateKey = await encryptPrivateKeyVault(privateJwk, password);
    return { publicKeyJson, encryptedPrivateKey, nonExtractablePrivateKey };
  }

  async function rewrapPrivateKeyVault(vaultJson, currentPassword, newPassword) {
    const { privateJwk, nonExtractablePrivateKey } = await decryptPrivateKeyVault(vaultJson, currentPassword);
    const encryptedPrivateKey = await encryptPrivateKeyVault(privateJwk, newPassword);
    return { encryptedPrivateKey, nonExtractablePrivateKey };
  }

  // ==================== CONVERSATION KEY WRAPPING (1:1 & GROUPS) ====================
  function generateConversationKeyBytes() {
    const { crypto } = getSubtle();
    return crypto.getRandomValues(new Uint8Array(32));
  }

  async function importConversationAesKey(rawBytes) {
    const { subtle } = getSubtle();
    return subtle.importKey('raw', rawBytes, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function deriveWrapKek(sharedBits, saltBytes, usages) {
    const { subtle } = getSubtle();
    const hkdfKey = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: saltBytes,
        info: te.encode('spraymap:keywrap:v1')
      },
      hkdfKey,
      { name: 'AES-GCM', length: 256 },
      false,
      usages
    );
  }

  async function wrapConversationKeyForUser(rawConvKeyBytes, recipientPublicKeyJson) {
    const { crypto, subtle } = getSubtle();
    const recJwk = canonicalPublicJwk(
      typeof recipientPublicKeyJson === 'string' ? JSON.parse(recipientPublicKeyJson) : recipientPublicKeyJson
    );
    const recPubKey = await subtle.importKey(
      'jwk',
      recJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    );
    const ephPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const ephPubRaw = await subtle.exportKey('jwk', ephPair.publicKey);
    const ephPubJwk = canonicalPublicJwk(ephPubRaw);

    const sharedBits = await subtle.deriveBits(
      { name: 'ECDH', public: recPubKey },
      ephPair.privateKey,
      256
    );
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const kek = await deriveWrapKek(sharedBits, salt, ['encrypt']);
    const ctBuf = await subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: te.encode('spraymap:keywrap:v1') },
      kek,
      rawConvKeyBytes
    );
    return JSON.stringify({
      v: 1,
      epk: ephPubJwk,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(ctBuf))
    });
  }

  async function wrapConversationKeyForUsers(rawConvKeyBytes, usersWithPublicKeys) {
    const envelopes = {};
    for (const u of usersWithPublicKeys) {
      if (!u || !u.id || !u.public_key) continue;
      envelopes[u.id] = await wrapConversationKeyForUser(rawConvKeyBytes, u.public_key);
    }
    return envelopes;
  }

  async function unwrapConversationKeyRaw(wrappedJson, myPrivateKey) {
    const { subtle } = getSubtle();
    if (!myPrivateKey) throw new Error('Privater Schlüssel nicht entsperrt.');
    const env = typeof wrappedJson === 'string' ? JSON.parse(wrappedJson) : wrappedJson;
    if (!env || env.v !== 1 || !env.epk || !env.salt || !env.iv || !env.ct) {
      throw new Error('Ungültiges Schlüssel-Paket.');
    }
    const epkJwk = canonicalPublicJwk(env.epk);
    const epkKey = await subtle.importKey('jwk', epkJwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const sharedBits = await subtle.deriveBits({ name: 'ECDH', public: epkKey }, myPrivateKey, 256);
    const salt = fromBase64(env.salt);
    const iv = fromBase64(env.iv);
    const ct = fromBase64(env.ct);
    const kek = await deriveWrapKek(sharedBits, salt, ['decrypt']);
    const rawBuf = await subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: te.encode('spraymap:keywrap:v1') },
      kek,
      ct
    );
    return new Uint8Array(rawBuf);
  }

  async function getConversationAesKey(convId, keyVersion, wrappedJson, myPrivateKey) {
    const cacheKey = `${convId}:${keyVersion}`;
    if (memConvKeys.has(cacheKey)) return memConvKeys.get(cacheKey);
    const rawBytes = await unwrapConversationKeyRaw(wrappedJson, myPrivateKey);
    const aesKey = await importConversationAesKey(rawBytes);
    memConvKeys.set(cacheKey, aesKey);
    return aesKey;
  }

  function cacheConversationAesKey(convId, keyVersion, aesKey) {
    if (convId && keyVersion && aesKey) {
      memConvKeys.set(`${convId}:${keyVersion}`, aesKey);
    }
  }

  // ==================== MESSAGE ENCRYPTION / DECRYPTION ====================
  async function encryptMessage(aesKey, plaintext, conversationId, keyVersion) {
    const { crypto, subtle } = getSubtle();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const aad = te.encode(`spraymap:msg:v1:${conversationId}:${keyVersion}`);
    const ctBuf = await subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      aesKey,
      te.encode(String(plaintext || ''))
    );
    return JSON.stringify({
      v: 1,
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(ctBuf))
    });
  }

  async function decryptMessage(aesKey, envelopeJson, conversationId, keyVersion) {
    const { subtle } = getSubtle();
    const env = typeof envelopeJson === 'string' ? JSON.parse(envelopeJson) : envelopeJson;
    if (!env || env.v !== 1 || !env.iv || !env.ct) {
      throw new Error('Ungültiges Chiffretext-Format.');
    }
    const iv = fromBase64(env.iv);
    const ct = fromBase64(env.ct);
    const aad = te.encode(`spraymap:msg:v1:${conversationId}:${keyVersion}`);
    const plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, aesKey, ct);
    return td.decode(plainBuf);
  }

  async function fingerprintPublicKey(publicKeyJson) {
    const { subtle } = getSubtle();
    const jwk = canonicalPublicJwk(typeof publicKeyJson === 'string' ? JSON.parse(publicKeyJson) : publicKeyJson);
    const digest = await subtle.digest('SHA-256', te.encode(JSON.stringify(jwk)));
    const hex = Array.from(new Uint8Array(digest))
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
      .join('');
    return `${hex.slice(0, 4)} · ${hex.slice(4, 8)} · ${hex.slice(8, 12)} · ${hex.slice(12, 16)}`;
  }

  const api = {
    isAvailable,
    storePrivateKey,
    loadPrivateKey,
    clearPrivateKey,
    clearConversationKeyCache,
    generateIdentityKeyPair,
    encryptPrivateKeyVault,
    decryptPrivateKeyVault,
    createVaultBundle,
    rewrapPrivateKeyVault,
    generateConversationKeyBytes,
    importConversationAesKey,
    wrapConversationKeyForUser,
    wrapConversationKeyForUsers,
    unwrapConversationKeyRaw,
    getConversationAesKey,
    cacheConversationAesKey,
    encryptMessage,
    decryptMessage,
    fingerprintPublicKey
  };

  root.SprayMapE2EE = api;
})(typeof window !== 'undefined' ? window : globalThis);
