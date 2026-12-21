/* ==========================================================================
   SPRAYMAP — Street-Art Karte, Wand-Historie, ÖPNV-Linien & Community
   ========================================================================== */

const TRANSIT_MIN_ZOOM = 8.8;
const OSM_FETCH_MIN_ZOOM = 9.2;
const STORES_MIN_ZOOM = 11.5;
const HALLS_MIN_ZOOM = STORES_MIN_ZOOM;
const OSM_CACHE_KEY = 'spraymap_osm_transit_v3';
const OSM_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const CITY_VIEWS = {
  // Übersicht
  germany: { label: 'Deutschland', center: [10.45, 51.16], zoom: 5.5, isOverview: true },
  europe: { label: 'Europa', center: [10.5, 50.2], zoom: 4.1, isOverview: true },

  // Deutschland
  berlin: { label: 'Berlin', center: [13.405, 52.512], zoom: 12.2 },
  hamburg: { label: 'Hamburg', center: [9.993, 53.555], zoom: 12.2 },
  muenchen: { label: 'München', center: [11.565, 48.140], zoom: 12.3 },
  koeln: { label: 'Köln', center: [6.955, 50.945], zoom: 12.2 },
  duesseldorf: { label: 'Düsseldorf', center: [6.782, 51.225], zoom: 12.2 },
  frankfurt: { label: 'Frankfurt', center: [8.680, 50.112], zoom: 12.3 },
  stuttgart: { label: 'Stuttgart', center: [9.180, 48.778], zoom: 12.3 },
  dortmund: { label: 'Dortmund', center: [7.460, 51.515], zoom: 12.1 },
  essen: { label: 'Essen / Bochum', center: [7.090, 51.460], zoom: 11.9 },
  leipzig: { label: 'Leipzig', center: [12.378, 51.335], zoom: 12.2 },
  dresden: { label: 'Dresden', center: [13.745, 51.058], zoom: 12.3 },
  nuernberg: { label: 'Nürnberg', center: [11.072, 49.450], zoom: 12.3 },
  hannover: { label: 'Hannover', center: [9.735, 52.376], zoom: 12.2 },
  bremen: { label: 'Bremen', center: [8.807, 53.080], zoom: 12.1 },
  bonn: { label: 'Bonn', center: [7.098, 50.735], zoom: 12.4 },
  karlsruhe: { label: 'Karlsruhe', center: [8.404, 49.009], zoom: 12.3 },
  mannheim: { label: 'Mannheim / Ludwigshafen', center: [8.466, 49.487], zoom: 12.2 },
  wuppertal: { label: 'Wuppertal', center: [7.150, 51.256], zoom: 12.4 },

  // Europäische Hauptstädte
  amsterdam: { label: 'Amsterdam', center: [4.895, 52.370], zoom: 12.2 },
  athen: { label: 'Athen', center: [23.728, 37.984], zoom: 12.1 },
  belgrad: { label: 'Belgrad', center: [20.457, 44.812], zoom: 12.2 },
  bern: { label: 'Bern', center: [7.447, 46.948], zoom: 12.4 },
  bratislava: { label: 'Bratislava', center: [17.108, 48.149], zoom: 12.3 },
  bruessel: { label: 'Brüssel', center: [4.352, 50.847], zoom: 12.2 },
  budapest: { label: 'Budapest', center: [19.040, 47.498], zoom: 12.1 },
  bukarest: { label: 'Bukarest', center: [26.103, 44.427], zoom: 12.0 },
  dublin: { label: 'Dublin', center: [-6.260, 53.349], zoom: 12.1 },
  helsinki: { label: 'Helsinki', center: [24.938, 60.170], zoom: 12.1 },
  kiew: { label: 'Kiew', center: [30.523, 50.450], zoom: 11.8 },
  kopenhagen: { label: 'Kopenhagen', center: [12.568, 55.676], zoom: 12.1 },
  lissabon: { label: 'Lissabon', center: [-9.139, 38.722], zoom: 12.2 },
  ljubljana: { label: 'Ljubljana', center: [14.506, 46.057], zoom: 12.5 },
  london: { label: 'London', center: [-0.128, 51.507], zoom: 11.6 },
  luxemburg: { label: 'Luxemburg', center: [6.132, 49.612], zoom: 12.6 },
  madrid: { label: 'Madrid', center: [-3.704, 40.417], zoom: 11.9 },
  oslo: { label: 'Oslo', center: [10.752, 59.914], zoom: 12.1 },
  paris: { label: 'Paris', center: [2.352, 48.857], zoom: 11.9 },
  prag: { label: 'Prag', center: [14.438, 50.076], zoom: 12.1 },
  reykjavik: { label: 'Reykjavík', center: [-21.943, 64.147], zoom: 12.3 },
  riga: { label: 'Riga', center: [24.105, 56.949], zoom: 12.3 },
  rom: { label: 'Rom', center: [12.496, 41.903], zoom: 11.9 },
  sofia: { label: 'Sofia', center: [23.322, 42.698], zoom: 12.1 },
  stockholm: { label: 'Stockholm', center: [18.069, 59.329], zoom: 12.0 },
  tallinn: { label: 'Tallinn', center: [24.754, 59.437], zoom: 12.4 },
  vilnius: { label: 'Vilnius', center: [25.279, 54.687], zoom: 12.3 },
  warschau: { label: 'Warschau', center: [21.012, 52.230], zoom: 12.0 },
  wien: { label: 'Wien', center: [16.374, 48.208], zoom: 12.1 },
  zagreb: { label: 'Zagreb', center: [15.982, 45.815], zoom: 12.3 }
};

// Nur EU-nahe Overpass-Endpunkte (keine Drittland-Server wie mail.ru)
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

const MAP_CONSENT_KEY = 'spraymap_map_consent_v1';

const SVG = {
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  bookmarkFilled: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
  expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="15 18 9 12 15 6"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="12" height="12"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
};

const state = {
  activeUserId: null,
  currentUser: null,
  users: [],
  artists: [],
  spots: [],
  transitLines: [],
  osmTransitLines: new Map(),
  osmFetchedCells: new Set(),
  osmActiveFetches: 0,
  osmLoading: false,
  osmLoadingCity: '',
  focusedCityCenter: null,
  stores: [],
  halls: [],
  artworks: [],
  ratings: [],
  comments: [],
  conversations: [],
  messages: [],
  statusRequests: [],
  reports: [],
  moderationOpenCount: 0,
  sessionMapConsent: false,
  mapConsentPersistent: false,
  admin: {
    tab: 'reports',
    reportFilter: 'OPEN',
    query: '',
    data: null,
    loading: false
  },
  savedArtworks: [],
  follows: [],
  mutedConversationIds: [],
  guideTab: 'manifest',
  safety: { blocked_ids: [], blocked_by_ids: [], muted_ids: [] },
  facets: { styles: [], surfaces: [], statuses: [] },
  dirtyViews: new Set(),
  indexes: {
    users: new Map(),
    artists: new Map(),
    spots: new Map(),
    stores: new Map(),
    halls: new Map(),
    artworks: new Map(),
    savedByArtwork: new Map(),
    blockedSet: new Set(),
    blockedByMeSet: new Set(),
    mutedSet: new Set(),
    mutedConvSet: new Set(),
    followersByUser: new Map(),
    followingByUser: new Map(),
    artworksBySpot: new Map()
  },

  activeView: 'map',
  drawerMode: null, // 'SPOT' | 'TRANSIT' | 'STORE' | 'HOF' | null
  selectedSpotId: null,
  selectedTransitLineId: null,
  selectedStoreId: null,
  selectedHallId: null,
  selectedArtworkId: null,
  compareMode: false,
  comparePercent: 50,
  replyingToCommentId: null,

  pickingOnMainMap: false,
  lightbox: { open: false, items: [], index: 0 },

  mapFilters: {
    style: 'ALL',
    status: 'ALL',
    historyOnly: false,
    showStores: true,
    showHalls: true
  },
  mapZoom: 12.2,

  exploreFilters: {
    query: '',
    style: 'ALL',
    surface: 'ALL',
    status: 'ALL',
    minRating: 0,
    artistId: null,
    tag: null,
    followingOnly: false,
    sort: 'newest'
  },

  activeConversationId: null,
  draftChatRecipientId: null,
  mobileThreadOpen: false,
  dmInfoOpen: false,

  e2ee: {
    userId: null,
    privateKey: null,
    unlocked: false,
    decryptedMap: new Map(), // msgId -> plaintext
    failedMap: new Map(), // msgId -> reason
    fingerprints: new Map() // userId -> 'A4F9 · ...'
  },

  profileUserId: null,
  profileReturnView: null,
  profileTab: 'found',
  savedListFilter: 'ALL',
  openUserListModalState: null,

  upload: {
    targetMode: 'SPOT',
    imageDataUrl: null,
    thumbnailDataUrl: null,
    imageMetaText: '',
    nearbyMatches: [],
    selectedMatchedSpotId: null,
    attachToMatched: true,
    markPreviousOverpainted: true
  },
  miniMap: null,
  miniMapMarker: null,

  map: null,
  mapStyleLoaded: false,
  mapMarkers: [],
  mapMarkerMap: new Map(),
  lastTransitGeoKey: '',
  mapFallbackTimer: null,
  useFallbackMap: false
};

const AVATAR_SWATCHES = ['#30a46c', '#0091ff', '#e58e26', '#e5484d', '#8e4ec6', '#06b6d4', '#c8f53b', '#ec4899'];

// ==================== HELPERS ====================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeCssColor(raw, fallback = '#0091ff') {
  const s = String(raw || '').trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : fallback;
}

function safeMediaUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
  if (/^https:\/\//i.test(s)) return s;
  return '';
}

const VALID_ARTWORK_STATUSES = new Set(['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED']);
function safeStatusClass(status) {
  return VALID_ARTWORK_STATUSES.has(status) ? status : 'ACTIVE';
}

function byId(id) { return document.getElementById(id); }
function isMobile() { return window.innerWidth < 900; }
function getUser(id) { return state.indexes.users.get(id); }
function getArtist(id) { return state.indexes.artists.get(id); }
function getSpot(id) { return state.indexes.spots.get(id); }
function getStore(id) { return state.indexes.stores.get(id); }
function getHall(id) { return state.indexes.halls.get(id); }
function getArtwork(id) { return state.indexes.artworks.get(id); }

function rebuildStateIndexes() {
  const idx = state.indexes;
  idx.users = new Map(state.users.map((u) => [u.id, u]));
  idx.artists = new Map(state.artists.map((a) => [a.id, a]));
  idx.spots = new Map(state.spots.map((s) => [s.id, s]));
  idx.stores = new Map(state.stores.map((s) => [s.id, s]));
  idx.halls = new Map(state.halls.map((h) => [h.id, h]));
  idx.artworks = new Map(state.artworks.map((a) => [a.id, a]));
  idx.savedByArtwork = new Map(state.savedArtworks.map((s) => [s.artwork_id, s]));
  idx.blockedByMeSet = new Set(state.safety.blocked_ids || []);
  idx.blockedSet = new Set([...(state.safety.blocked_ids || []), ...(state.safety.blocked_by_ids || [])]);
  idx.mutedSet = new Set(state.safety.muted_ids || []);
  idx.mutedConvSet = new Set(state.mutedConversationIds || []);

  const followersByUser = new Map();
  const followingByUser = new Map();
  for (const f of state.follows || []) {
    if (!idx.blockedSet.has(f.follower_id)) {
      let arr = followersByUser.get(f.following_id);
      if (!arr) { arr = []; followersByUser.set(f.following_id, arr); }
      arr.push(f.follower_id);
    }
    if (!idx.blockedSet.has(f.following_id)) {
      let arr = followingByUser.get(f.follower_id);
      if (!arr) { arr = []; followingByUser.set(f.follower_id, arr); }
      arr.push(f.following_id);
    }
  }
  idx.followersByUser = followersByUser;
  idx.followingByUser = followingByUser;

  const artworksBySpot = new Map();
  for (const aw of state.artworks) {
    if (!aw.spot_id) continue;
    let arr = artworksBySpot.get(aw.spot_id);
    if (!arr) { arr = []; artworksBySpot.set(aw.spot_id, arr); }
    arr.push(aw);
  }
  idx.artworksBySpot = artworksBySpot;
}

function getLineCenterCoord(line) {
  const pts = line.coordinates && line.coordinates.length ? line.coordinates : (line.multiCoordinates && line.multiCoordinates[0]) || [];
  if (!pts.length) return null;
  return pts[Math.floor(pts.length / 2)];
}

function isSeedCoveredByLiveOsm(seedLine) {
  if (!seedLine || state.osmTransitLines.size === 0) return false;
  const seedCenter = getLineCenterCoord(seedLine);
  if (!seedCenter) return false;
  const matchRefs = (seedLine.match_refs || []).map((r) => r.toUpperCase());

  let nearbyOsmCount = 0;
  for (const osmLine of state.osmTransitLines.values()) {
    const c = osmLine.center || getLineCenterCoord(osmLine);
    if (!c) continue;
    const dLat = Math.abs(c[1] - seedCenter[1]);
    const dLng = Math.abs(c[0] - seedCenter[0]);
    if (dLat < 0.28 && dLng < 0.36) {
      nearbyOsmCount++;
      const osmRef = (osmLine.canonical_ref || osmLine.code || '').replace(/\s+/g, '').toUpperCase();
      if (matchRefs.includes(osmRef)) return true;
    }
  }
  // If 4+ real OSM lines have already loaded in this metro area, suppress coarse seed lines so nothing renders twice!
  return nearbyOsmCount >= 4;
}

function getAllTransitLines() {
  const result = [];
  const seenIds = new Set();

  // 1. Live OpenStreetMap lines first (exact tracks, deduplicated per city+line)
  for (const osmLine of state.osmTransitLines.values()) {
    result.push(osmLine);
    seenIds.add(osmLine.id);
    if (osmLine.alias_seed_id) seenIds.add(osmLine.alias_seed_id);
  }

  // 2. Built-in / backend lines ONLY if not already covered by live OSM tracks in the same city!
  for (const seedLine of state.transitLines) {
    if (seenIds.has(seedLine.id)) continue;
    if (isSeedCoveredByLiveOsm(seedLine)) continue;
    result.push(seedLine);
    seenIds.add(seedLine.id);
  }

  return result;
}

function getNearestCityEntry(center) {
  if (!center) return null;
  let bestKey = null;
  let bestCity = null;
  let bestDist = Infinity;
  for (const [key, city] of Object.entries(CITY_VIEWS)) {
    if (city.isOverview) continue;
    const dLat = Math.abs(city.center[1] - center.lat);
    const dLng = Math.abs(city.center[0] - center.lng);
    const dist = Math.hypot(dLat, dLng * 0.65);
    if (dist < bestDist) {
      bestDist = dist;
      bestKey = key;
      bestCity = city;
    }
  }
  if (bestDist <= 0.42) return { key: bestKey, ...bestCity };
  return null;
}

function getFocusedTransitLines() {
  if (!state.map || state.useFallbackMap) return getAllTransitLines();
  const zoom = state.map.getZoom();
  if (zoom < TRANSIT_MIN_ZOOM && !state.focusedCityCenter) return [];

  const focusCenter = state.focusedCityCenter || state.map.getCenter();
  const maxLatDelta = 0.42;
  const maxLngDelta = 0.65;

  return getAllTransitLines().filter((line) => {
    if (
      state.drawerMode === 'TRANSIT' &&
      (state.selectedTransitLineId === line.id || (line.alias_seed_id && state.selectedTransitLineId === line.alias_seed_id))
    ) {
      return true;
    }
    const c = line.center || getLineCenterCoord(line);
    if (!c) return false;
    return Math.abs(c[1] - focusCenter.lat) <= maxLatDelta && Math.abs(c[0] - focusCenter.lng) <= maxLngDelta;
  });
}

function syncCityDropdownToViewport() {
  const select = byId('mapCityJump');
  if (!select || !state.map || state.useFallbackMap) return;
  const zoom = state.map.getZoom();
  if (zoom < 6.5) {
    select.value = zoom < 4.9 ? 'europe' : 'germany';
    return;
  }
  const nearest = getNearestCityEntry(state.map.getCenter());
  if (nearest && select.querySelector(`option[value="${nearest.key}"]`)) {
    select.value = nearest.key;
  }
}

function getTransitLine(id) {
  // Prefer upgraded live OSM geometry if an OSM line aliases this seed line!
  for (const osmLine of state.osmTransitLines.values()) {
    if (osmLine.id === id || osmLine.alias_seed_id === id) return osmLine;
  }
  return state.transitLines.find((l) => l.id === id) || null;
}

function getSavedRecord(artworkId) {
  return state.indexes.savedByArtwork.get(artworkId) || null;
}

function isUserBlocked(userId) {
  if (!userId || userId === state.activeUserId) return false;
  return state.indexes.blockedSet.has(userId);
}
function isUserBlockedByMe(userId) { return state.indexes.blockedByMeSet.has(userId); }
function isUserMuted(userId) { return state.indexes.mutedSet.has(userId); }
function isConversationMuted(convId) { return state.indexes.mutedConvSet.has(convId); }

// ==================== FOLLOW & MENTION HELPERS ====================
function getFollowerIds(userId) {
  if (!userId) return [];
  return state.indexes.followersByUser.get(userId) || [];
}
function getFollowingIds(userId) {
  if (!userId) return [];
  return state.indexes.followingByUser.get(userId) || [];
}
function getFollowerCount(userId) { return getFollowerIds(userId).length; }
function getFollowingCount(userId) { return getFollowingIds(userId).length; }
function isFollowingUser(targetId) {
  if (!state.activeUserId || !targetId || state.activeUserId === targetId) return false;
  return getFollowingIds(state.activeUserId).includes(targetId);
}
function isFollowedByUser(targetId) {
  if (!state.activeUserId || !targetId || state.activeUserId === targetId) return false;
  return getFollowerIds(state.activeUserId).includes(targetId);
}
function isMutualFriend(targetId) {
  return isFollowingUser(targetId) && isFollowedByUser(targetId);
}
function isGroupAdmin(conv, userId = state.activeUserId) {
  if (!conv || !conv.is_group || !userId) return false;
  return (Array.isArray(conv.admin_ids) && conv.admin_ids.includes(userId)) || conv.created_by === userId;
}
function makeGroupInitials(title) {
  const words = String(title || 'GR')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(title || 'GR').trim().slice(0, 2).toUpperCase() || 'GR';
}
function groupAvatarHtml(conv, sizeClass = '') {
  const bg = safeCssColor(conv?.avatar_color, '#38bdf8');
  const initials = makeGroupInitials(conv?.title || 'Gruppe');
  return `<span class="avatar-circle group-avatar ${sizeClass}" style="background:${bg};color:#101215" title="${esc(conv?.title || 'Gruppe')}">${esc(initials)}</span>`;
}

function followButtonHtml(targetUserId, extraClass = '') {
  if (!targetUserId || targetUserId === state.activeUserId || isUserBlocked(targetUserId)) return '';
  const following = isFollowingUser(targetUserId);
  if (following) {
    return `<button type="button" class="btn btn-sm btn-follow-active ${extraClass}" data-toggle-follow="${esc(targetUserId)}" aria-pressed="true"><span class="follow-label-default">Gefolgt ✓</span><span class="follow-label-hover">Entfolgen</span></button>`;
  }
  return `<button type="button" class="btn btn-sm btn-primary ${extraClass}" data-toggle-follow="${esc(targetUserId)}" aria-pressed="false">Folgen</button>`;
}

function linkifyUserMentionsHtml(rawText) {
  const safe = esc(rawText || '');
  return safe.replace(/(^|[\s(])@([a-zA-Z0-9][a-zA-Z0-9_.-]{1,23})/g, (match, prefix, handle) => {
    const found = state.users.find((u) => u.username.toLowerCase() === handle.toLowerCase());
    if (!found || isUserBlocked(found.id)) return match;
    return `${prefix}<button type="button" class="mention-link" data-open-profile="${esc(found.id)}">@${esc(found.username)}</button>`;
  });
}

async function toggleFollowUser(targetUserId) {
  if (!requireSignedIn('Melde dich an, um Accounts zu folgen.')) return;
  if (!targetUserId || targetUserId === state.activeUserId) return;
  const u = getUser(targetUserId);
  try {
    const res = await api('/api/follows/toggle', {
      method: 'POST',
      body: JSON.stringify({ target_user_id: targetUserId })
    });
    applyBootstrap(res.state);
    if (state.openUserListModalState && !byId('userListModal').classList.contains('hidden')) {
      renderUserListModal();
    }
    toast(res.following ? `Du folgst jetzt @${u ? u.username : 'Nutzer'}.` : `Du folgst @${u ? u.username : 'Nutzer'} nicht mehr.`);
  } catch (err) {
    toast(err.message, true);
  }
}

function openFollowListModal(userId, tab = 'followers') {
  const targetUser = getUser(userId);
  if (!targetUser) return;
  state.openUserListModalState = { mode: 'follows', userId, tab };
  renderUserListModal();
  byId('userListModal').classList.remove('hidden');
}

function openNewChatModal(initialMode = 'newChat') {
  if (!requireSignedIn('Melde dich an, um einen Chat oder eine Gruppe zu starten.')) return;
  if (!isMyChatTrusted()) {
    openChatLockedModal('Um einen neuen Chat oder eine Gruppe zu starten');
    return;
  }
  state.openUserListModalState = {
    mode: initialMode === 'createGroup' ? 'createGroup' : 'newChat',
    query: '',
    groupTitle: '',
    groupColor: AVATAR_SWATCHES[1],
    selectedIds: []
  };
  renderUserListModal();
  byId('userListModal').classList.remove('hidden');
  setTimeout(() => (initialMode === 'createGroup' ? byId('groupTitleInput') : byId('userListSearchInput'))?.focus(), 40);
}

function openAddGroupMemberModal(convId) {
  if (!requireSignedIn()) return;
  if (!isMyChatTrusted()) {
    openChatLockedModal('Um Mitglieder hinzuzufügen');
    return;
  }
  state.openUserListModalState = {
    mode: 'addGroupMember',
    convId,
    query: '',
    selectedIds: []
  };
  renderUserListModal();
  byId('userListModal').classList.remove('hidden');
  setTimeout(() => byId('userListSearchInput')?.focus(), 40);
}

function sortUsersByFriendship(list) {
  return list.slice().sort((a, b) => {
    const score = (u) => (isMutualFriend(u.id) ? 3 : isFollowingUser(u.id) ? 2 : isFollowedByUser(u.id) ? 1 : 0);
    return score(b) - score(a) || getFollowerCount(b.id) - getFollowerCount(a.id) || a.username.localeCompare(b.username);
  });
}

function userRelationBadgeHtml(uid) {
  if (isMutualFriend(uid)) return `<span class="friend-pill">Freund</span>`;
  if (isFollowingUser(uid)) return `<span class="follows-you-pill">Gefolgt</span>`;
  if (isFollowedByUser(uid)) return `<span class="follows-you-pill">Folgt dir</span>`;
  return '';
}

function renderUserListModal() {
  const st = state.openUserListModalState;
  if (!st) return;
  const titleEl = byId('userListModalTitle');
  const body = byId('userListModalBody');

  if (st.mode === 'follows') {
    const targetUser = getUser(st.userId);
    const followerIds = getFollowerIds(st.userId);
    const followingIds = getFollowingIds(st.userId);
    const activeIds = st.tab === 'following' ? followingIds : followerIds;
    const users = activeIds.map(getUser).filter(Boolean);

    titleEl.textContent = `@${targetUser ? targetUser.username : 'Profil'}`;
    body.innerHTML = `
      <div class="target-toggle" style="margin-bottom:14px">
        <button type="button" class="target-toggle-btn${st.tab === 'followers' ? ' active' : ''}" data-fl-tab="followers">Follower (${followerIds.length})</button>
        <button type="button" class="target-toggle-btn${st.tab === 'following' ? ' active' : ''}" data-fl-tab="following">Folgt (${followingIds.length})</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:380px;overflow-y:auto">
        ${
          users.length === 0
            ? `<div class="muted" style="padding:20px 6px;text-align:center">${
                st.tab === 'followers' ? 'Noch keine Follower.' : 'Folgt aktuell noch niemandem.'
              }</div>`
            : users
                .map((u) => {
                  const fCount = getFollowerCount(u.id);
                  return `
                    <div class="user-list-row">
                      <button type="button" class="user-list-identity" data-open-profile="${esc(u.id)}">
                        ${avatarHtml(u, 'sm')}
                        <div style="min-width:0">
                          <div class="user-list-name">
                            <span>@${esc(u.username)}</span>
                            ${isMutualFriend(u.id) ? `<span class="friend-pill">Freund</span>` : isFollowedByUser(u.id) ? `<span class="follows-you-pill">Folgt dir</span>` : ''}
                          </div>
                          <div class="user-list-sub">${fCount} Follower${u.bio ? ` · ${esc(u.bio)}` : ''}</div>
                        </div>
                      </button>
                      ${followButtonHtml(u.id)}
                    </div>
                  `;
                })
                .join('')
        }
      </div>
    `;
    body.querySelectorAll('[data-fl-tab]').forEach((btn) =>
      btn.addEventListener('click', () => {
        st.tab = btn.dataset.flTab;
        renderUserListModal();
      })
    );
  } else if (st.mode === 'newChat') {
    const renderNewChatList = () => {
      const listWrap = byId('userListResults');
      if (!listWrap) return;
      const q = (st.query || '').trim().toLowerCase();
      const candidates = sortUsersByFriendship(
        state.users
          .filter((u) => u.id !== state.activeUserId && !isUserBlocked(u.id) && u.allow_dms !== 'NONE')
          .filter((u) => !q || u.username.toLowerCase().includes(q) || (u.bio || '').toLowerCase().includes(q))
      );
      listWrap.innerHTML =
        candidates.length === 0
          ? `<div class="muted" style="padding:18px 6px;text-align:center">Keine passenden Nutzer für Direktnachrichten gefunden.</div>`
          : candidates
              .map(
                (u) => `
                  <div class="user-list-row">
                    <button type="button" class="user-list-identity" data-open-profile="${esc(u.id)}">
                      ${avatarHtml(u, 'sm')}
                      <div style="min-width:0">
                        <div class="user-list-name">
                          <span>@${esc(u.username)}</span>
                          ${userRelationBadgeHtml(u.id)}
                        </div>
                        <div class="user-list-sub">${getFollowerCount(u.id)} Follower${u.bio ? ` · ${esc(u.bio)}` : ''}</div>
                      </div>
                    </button>
                    <button type="button" class="btn btn-sm btn-primary" data-pick-chat-user="${esc(u.id)}">Chat</button>
                  </div>
                `
              )
              .join('');
      listWrap.querySelectorAll('[data-pick-chat-user]').forEach((btn) =>
        btn.addEventListener('click', () => {
          byId('userListModal').classList.add('hidden');
          startOrOpenChatWith(btn.dataset.pickChatUser);
        })
      );
    };

    titleEl.textContent = 'Neuer Chat';
    body.innerHTML = `
      <div class="target-toggle" style="margin-bottom:12px">
        <button type="button" class="target-toggle-btn active" data-chat-modal-mode="newChat">Direktchat</button>
        <button type="button" class="target-toggle-btn" data-chat-modal-mode="createGroup">Neue Gruppe</button>
      </div>
      <div class="form-field" style="margin-bottom:12px">
        <input type="search" id="userListSearchInput" class="input-dark" placeholder="@Nutzername suchen…" value="${esc(st.query || '')}" autocomplete="off" />
      </div>
      <div id="userListResults" style="display:flex;flex-direction:column;gap:8px;max-height:340px;overflow-y:auto"></div>
    `;
    renderNewChatList();
    body.querySelectorAll('[data-chat-modal-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        st.mode = btn.dataset.chatModalMode;
        st.selectedIds = st.selectedIds || [];
        st.groupColor = st.groupColor || AVATAR_SWATCHES[1];
        renderUserListModal();
      })
    );
    byId('userListSearchInput')?.addEventListener('input', (e) => {
      st.query = e.target.value;
      renderNewChatList();
    });
  } else if (st.mode === 'createGroup') {
    const renderGroupCandidates = () => {
      const q = (st.query || '').trim().toLowerCase();
      const selectedSet = new Set(st.selectedIds || []);
      const candidates = sortUsersByFriendship(
        state.users
          .filter((u) => u.id !== state.activeUserId && !isUserBlocked(u.id) && u.allow_dms !== 'NONE')
          .filter((u) => !q || u.username.toLowerCase().includes(q) || (u.bio || '').toLowerCase().includes(q))
      );
      const selectedUsers = (st.selectedIds || []).map(getUser).filter(Boolean);

      const chipsWrap = byId('groupSelectedChipsWrap');
      if (chipsWrap) {
        chipsWrap.innerHTML =
          selectedUsers.length > 0
            ? `<div class="group-selected-chips">
                ${selectedUsers
                  .map(
                    (u) => `<span class="group-member-chip">@${esc(u.username)} <button type="button" data-unpick-member="${esc(u.id)}" aria-label="Entfernen">×</button></span>`
                  )
                  .join('')}
              </div>`
            : '';
        chipsWrap.querySelectorAll('[data-unpick-member]').forEach((btn) =>
          btn.addEventListener('click', () => togglePick(btn.dataset.unpickMember))
        );
      }
      const countLbl = byId('groupSelectedCountLabel');
      if (countLbl) countLbl.textContent = `Freunde & Mitglieder auswählen (${selectedUsers.length} gewählt)`;
      const submitBtn = byId('createGroupSubmitBtn');
      if (submitBtn) {
        submitBtn.disabled = selectedUsers.length === 0;
        submitBtn.textContent = `Gruppe erstellen (${selectedUsers.length} ${selectedUsers.length === 1 ? 'Mitglied' : 'Mitglieder'})`;
      }
      const listWrap = byId('userListResults');
      if (!listWrap) return;
      listWrap.innerHTML =
        candidates.length === 0
          ? `<div class="muted" style="padding:14px 6px;text-align:center">Keine passenden Nutzer gefunden.</div>`
          : candidates
              .map((u) => {
                const picked = selectedSet.has(u.id);
                return `
                  <div class="user-list-row${picked ? ' selected' : ''}">
                    <div class="user-list-identity" style="cursor:pointer" data-toggle-grp-member="${esc(u.id)}">
                      ${avatarHtml(u, 'sm')}
                      <div style="min-width:0">
                        <div class="user-list-name">
                          <span>@${esc(u.username)}</span>
                          ${userRelationBadgeHtml(u.id)}
                        </div>
                        <div class="user-list-sub">${getFollowerCount(u.id)} Follower${u.bio ? ` · ${esc(u.bio)}` : ''}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-sm ${picked ? 'btn-primary' : 'btn-ghost'}" data-toggle-grp-member="${esc(u.id)}">${picked ? '✓ Gewählt' : '+ Hinzufügen'}</button>
                  </div>
                `;
              })
              .join('');
      listWrap.querySelectorAll('[data-toggle-grp-member]').forEach((el) =>
        el.addEventListener('click', () => togglePick(el.dataset.toggleGrpMember))
      );
    };

    const togglePick = (uid) => {
      const list = new Set(st.selectedIds || []);
      if (list.has(uid)) list.delete(uid);
      else list.add(uid);
      st.selectedIds = Array.from(list);
      renderGroupCandidates();
    };

    titleEl.textContent = 'Neue Gruppe erstellen';
    body.innerHTML = `
      <div class="target-toggle" style="margin-bottom:12px">
        <button type="button" class="target-toggle-btn" data-chat-modal-mode="newChat">Direktchat</button>
        <button type="button" class="target-toggle-btn active" data-chat-modal-mode="createGroup">Neue Gruppe</button>
      </div>
      <form id="createGroupForm" style="display:flex;flex-direction:column;gap:11px">
        <div class="form-field">
          <label class="mini-label" for="groupTitleInput">Gruppenname *</label>
          <input type="text" id="groupTitleInput" class="input-dark" maxlength="60" placeholder="z. B. Berlin Crew, Spot-Hunt…" value="${esc(st.groupTitle || '')}" required />
        </div>
        <div class="form-field">
          <label class="mini-label">Gruppenfarbe</label>
          <div class="color-swatches">
            ${AVATAR_SWATCHES.map(
              (col) => `<button type="button" class="color-swatch${(st.groupColor || AVATAR_SWATCHES[1]) === col ? ' active' : ''}" data-grp-color="${col}" style="background:${col}" aria-label="Farbe ${col}"></button>`
            ).join('')}
          </div>
        </div>
        <div id="groupSelectedChipsWrap"></div>
        <div class="form-field">
          <label class="mini-label" id="groupSelectedCountLabel" for="userListSearchInput">Freunde & Mitglieder auswählen</label>
          <input type="search" id="userListSearchInput" class="input-dark" placeholder="Freunde oder @Nutzername suchen…" value="${esc(st.query || '')}" autocomplete="off" />
        </div>
        <div id="userListResults" style="display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto"></div>
        <button type="submit" class="btn btn-primary" id="createGroupSubmitBtn">Gruppe erstellen</button>
      </form>
    `;
    renderGroupCandidates();

    body.querySelectorAll('[data-chat-modal-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        st.mode = btn.dataset.chatModalMode;
        renderUserListModal();
      })
    );
    byId('groupTitleInput')?.addEventListener('input', (e) => {
      st.groupTitle = e.target.value;
    });
    body.querySelectorAll('[data-grp-color]').forEach((btn) =>
      btn.addEventListener('click', () => {
        st.groupColor = btn.dataset.grpColor;
        body.querySelectorAll('[data-grp-color]').forEach((b) => b.classList.toggle('active', b === btn));
      })
    );
    byId('userListSearchInput')?.addEventListener('input', (e) => {
      st.query = e.target.value;
      renderGroupCandidates();
    });

    byId('createGroupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = (st.groupTitle || byId('groupTitleInput')?.value || '').trim();
      if (title.length < 2) return toast('Bitte gib einen Gruppennamen (mind. 2 Zeichen) ein.', true);
      if (!st.selectedIds || st.selectedIds.length === 0) return toast('Bitte wähle mindestens ein Mitglied aus.', true);
      const submitBtn = byId('createGroupSubmitBtn');
      if (submitBtn) submitBtn.disabled = true;
      try {
        let keyEnvelopes = null;
        const memberIds = st.selectedIds.slice();
        const allIds = [state.activeUserId, ...memberIds];
        let rawGroupKey = null;
        if (canEncryptForParticipants(allIds)) {
          rawGroupKey = window.SprayMapE2EE.generateConversationKeyBytes();
          const participants = getParticipantUsersWithKeys(allIds);
          keyEnvelopes = await window.SprayMapE2EE.wrapConversationKeyForUsers(rawGroupKey, participants);
        }
        const res = await api('/api/conversations/group', {
          method: 'POST',
          body: JSON.stringify({
            title,
            member_ids: memberIds,
            avatar_color: st.groupColor || AVATAR_SWATCHES[1],
            key_envelopes: keyEnvelopes
          })
        });
        if (rawGroupKey && res.conversation_id) {
          const aesKey = await window.SprayMapE2EE.importConversationAesKey(rawGroupKey);
          window.SprayMapE2EE.cacheConversationAesKey(res.conversation_id, 1, aesKey);
        }
        byId('userListModal').classList.add('hidden');
        state.draftChatRecipientId = null;
        state.activeConversationId = res.conversation_id;
        state.mobileThreadOpen = true;
        state.dmInfoOpen = false;
        applyBootstrap(res.state);
        switchView('messages');
        toast(keyEnvelopes ? `🔒 Verschlüsselte Gruppe „${title}“ erstellt.` : `Gruppe „${title}“ erstellt.`);
      } catch (err) {
        toast(err.message, true);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  } else if (st.mode === 'addGroupMember') {
    const conv = state.conversations.find((c) => c.id === st.convId);
    if (!conv) {
      byId('userListModal').classList.add('hidden');
      return;
    }
    const existingSet = new Set(conv.participant_ids || []);

    const renderAddList = () => {
      const selectedSet = new Set(st.selectedIds || []);
      const q = (st.query || '').trim().toLowerCase();
      const candidates = sortUsersByFriendship(
        state.users
          .filter((u) => !existingSet.has(u.id) && !isUserBlocked(u.id) && u.allow_dms !== 'NONE')
          .filter((u) => !q || u.username.toLowerCase().includes(q) || (u.bio || '').toLowerCase().includes(q))
      );
      const confirmBtn = byId('confirmAddMembersBtn');
      if (confirmBtn) {
        confirmBtn.disabled = selectedSet.size === 0;
        confirmBtn.textContent = `Hinzufügen (${selectedSet.size})`;
      }
      const listWrap = byId('userListResults');
      if (!listWrap) return;
      listWrap.innerHTML =
        candidates.length === 0
          ? `<div class="muted" style="padding:18px 6px;text-align:center">Keine weiteren Nutzer zum Hinzufügen verfügbar.</div>`
          : candidates
              .map((u) => {
                const picked = selectedSet.has(u.id);
                return `
                  <div class="user-list-row${picked ? ' selected' : ''}">
                    <div class="user-list-identity" style="cursor:pointer" data-toggle-add-member="${esc(u.id)}">
                      ${avatarHtml(u, 'sm')}
                      <div style="min-width:0">
                        <div class="user-list-name">
                          <span>@${esc(u.username)}</span>
                          ${userRelationBadgeHtml(u.id)}
                        </div>
                        <div class="user-list-sub">${getFollowerCount(u.id)} Follower${u.bio ? ` · ${esc(u.bio)}` : ''}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-sm ${picked ? 'btn-primary' : 'btn-ghost'}" data-toggle-add-member="${esc(u.id)}">${picked ? '✓ Gewählt' : '+ Hinzufügen'}</button>
                  </div>
                `;
              })
              .join('');
      listWrap.querySelectorAll('[data-toggle-add-member]').forEach((el) =>
        el.addEventListener('click', () => {
          const uid = el.dataset.toggleAddMember;
          const set = new Set(st.selectedIds || []);
          if (set.has(uid)) set.delete(uid);
          else set.add(uid);
          st.selectedIds = Array.from(set);
          renderAddList();
        })
      );
    };

    titleEl.textContent = `Mitglieder hinzufügen · ${conv.title || 'Gruppe'}`;
    body.innerHTML = `
      <div class="form-field" style="margin-bottom:10px">
        <input type="search" id="userListSearchInput" class="input-dark" placeholder="Freunde oder @Nutzername suchen…" value="${esc(st.query || '')}" autocomplete="off" />
      </div>
      <div id="userListResults" style="display:flex;flex-direction:column;gap:7px;max-height:280px;overflow-y:auto;margin-bottom:12px"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="userListModal">Abbrechen</button>
        <button type="button" class="btn btn-primary" id="confirmAddMembersBtn" disabled>Hinzufügen (0)</button>
      </div>
    `;
    renderAddList();
    body.querySelector('[data-close-modal]')?.addEventListener('click', () => byId('userListModal').classList.add('hidden'));
    byId('userListSearchInput')?.addEventListener('input', (e) => {
      st.query = e.target.value;
      renderAddList();
    });
    byId('confirmAddMembersBtn')?.addEventListener('click', async () => {
      const btn = byId('confirmAddMembersBtn');
      const curVer = Number(conv.current_key_version || 0);
      if (curVer > 0 && (!state.e2ee.unlocked || !state.e2ee.privateKey)) {
        byId('userListModal').classList.add('hidden');
        openE2eeUnlockModal(state.currentUser?.encrypted_private_key ? 'unlock' : 'setup');
        toast('Bitte entsperre zuerst deinen E2EE-Schlüssel, damit neue Mitglieder den Gruppenschlüssel erhalten.', true);
        return;
      }
      if (btn) btn.disabled = true;
      try {
        let keyEnvelopes = null;
        if (curVer > 0 && state.e2ee.unlocked && state.e2ee.privateKey && conv.my_key_envelopes?.[String(curVer)]) {
          const newUsers = (st.selectedIds || []).map(getUser).filter((u) => u && u.public_key);
          if (newUsers.length > 0) {
            const rawBytes = await window.SprayMapE2EE.unwrapConversationKeyRaw(
              conv.my_key_envelopes[String(curVer)],
              state.e2ee.privateKey
            );
            keyEnvelopes = await window.SprayMapE2EE.wrapConversationKeyForUsers(rawBytes, newUsers);
          }
        }
        const res = await api(`/api/conversations/${encodeURIComponent(conv.id)}/members`, {
          method: 'POST',
          body: JSON.stringify({
            user_ids: st.selectedIds,
            key_version: curVer || 0,
            key_envelopes: keyEnvelopes
          })
        });
        byId('userListModal').classList.add('hidden');
        applyBootstrap(res.state);
        toast(`${(res.added || []).length} Mitglied(er) hinzugefügt.`);
      } catch (err) {
        toast(err.message, true);
        if (btn) btn.disabled = false;
      }
    });
  } else if (st.mode === 'shareProfile') {
    const sharedUser = getUser(st.sharedUserId);
    if (!sharedUser) {
      byId('userListModal').classList.add('hidden');
      return;
    }
    const renderShareTargets = () => {
      const listWrap = byId('userListResults');
      if (!listWrap) return;
      const q = (st.query || '').trim().toLowerCase();
      const myGroups = state.conversations.filter(
        (c) => c.is_group && c.participant_ids.includes(state.activeUserId) && (!q || (c.title || '').toLowerCase().includes(q))
      );
      const candidates = sortUsersByFriendship(
        state.users
          .filter((u) => u.id !== state.activeUserId && u.id !== sharedUser.id && !isUserBlocked(u.id) && u.allow_dms !== 'NONE')
          .filter((u) => !q || u.username.toLowerCase().includes(q) || (u.bio || '').toLowerCase().includes(q))
      );
      if (myGroups.length === 0 && candidates.length === 0) {
        listWrap.innerHTML = `<div class="muted" style="padding:18px 6px;text-align:center">Keine passenden Kontakte oder Gruppen verfügbar.</div>`;
        return;
      }
      listWrap.innerHTML =
        myGroups
          .map(
            (g) => `
              <div class="user-list-row">
                <div class="user-list-identity">
                  ${groupAvatarHtml(g, 'sm')}
                  <div style="min-width:0">
                    <div class="user-list-name"><span>${esc(g.title || 'Gruppe')}</span><span class="group-tag-pill">Gruppe</span></div>
                    <div class="user-list-sub">${g.participant_ids.length} Mitglieder</div>
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-primary" data-send-prof-conv="${esc(g.id)}">Senden</button>
              </div>
            `
          )
          .join('') +
        candidates
          .map(
            (u) => `
              <div class="user-list-row">
                <div class="user-list-identity">
                  ${avatarHtml(u, 'sm')}
                  <div style="min-width:0">
                    <div class="user-list-name"><span>@${esc(u.username)}</span>${userRelationBadgeHtml(u.id)}</div>
                    <div class="user-list-sub">${getFollowerCount(u.id)} Follower</div>
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-primary" data-send-prof-user="${esc(u.id)}">Senden</button>
              </div>
            `
          )
          .join('');
      const dispatchShare = async (btn, opts) => {
        btn.disabled = true;
        try {
          const res = await sendChatMessage({
            ...opts,
            plaintext: `Profil-Empfehlung: @${sharedUser.username}`
          });
          byId('userListModal').classList.add('hidden');
          state.draftChatRecipientId = null;
          state.activeConversationId = res.conversation_id;
          state.mobileThreadOpen = true;
          applyBootstrap(res.state);
          switchView('messages');
          toast(`@${sharedUser.username} im Chat geteilt.`);
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
        }
      };
      listWrap.querySelectorAll('[data-send-prof-conv]').forEach((btn) =>
        btn.addEventListener('click', () => dispatchShare(btn, { conversationId: btn.dataset.sendProfConv }))
      );
      listWrap.querySelectorAll('[data-send-prof-user]').forEach((btn) =>
        btn.addEventListener('click', () => dispatchShare(btn, { recipientId: btn.dataset.sendProfUser }))
      );
    };

    titleEl.textContent = `@${sharedUser.username} teilen`;
    body.innerHTML = `
      <div class="form-field" style="margin-bottom:10px">
        <input type="search" id="userListSearchInput" class="input-dark" placeholder="Kontakt oder Gruppe suchen…" value="${esc(st.query || '')}" autocomplete="off" />
      </div>
      <div id="userListResults" style="display:flex;flex-direction:column;gap:8px;max-height:340px;overflow-y:auto"></div>
    `;
    renderShareTargets();
    byId('userListSearchInput')?.addEventListener('input', (e) => {
      st.query = e.target.value;
      renderShareTargets();
    });
  }
}

function isArtworkHiddenBySafety(aw) {
  if (!aw) return true;
  if (aw.uploader_id === state.activeUserId) return false;
  return isUserBlocked(aw.uploader_id) || isUserMuted(aw.uploader_id);
}

function getSpotArtworks(spotId) {
  return (state.indexes.artworksBySpot.get(spotId) || [])
    .filter((a) => !isArtworkHiddenBySafety(a))
    .sort((a, b) => b.captured_at.localeCompare(a.captured_at) || b.created_at.localeCompare(a.created_at));
}

function getTransitLineArtworks(lineId) {
  const line = getTransitLine(lineId);
  const ids = new Set([lineId]);
  if (line) {
    ids.add(line.id);
    if (line.alias_seed_id) ids.add(line.alias_seed_id);
  }
  return state.artworks
    .filter((a) => a.transit_line_id && ids.has(a.transit_line_id) && !isArtworkHiddenBySafety(a))
    .sort((a, b) => b.captured_at.localeCompare(a.captured_at) || b.created_at.localeCompare(a.created_at));
}

function getPendingRequestsForArtwork(artworkId) {
  return state.statusRequests.filter((sr) => sr.artwork_id === artworkId && sr.state === 'PENDING');
}

function getMyPendingApprovals() {
  return state.statusRequests.filter((sr) => {
    if (sr.state !== 'PENDING') return false;
    const aw = getArtwork(sr.artwork_id);
    return aw && aw.uploader_id === state.activeUserId;
  });
}

function isOwnArtwork(artwork, userId) {
  if (!artwork || artwork.uploader_id !== userId) return false;
  if (artwork.anonymous_upload && userId !== state.activeUserId) return false;
  const artist = getArtist(artwork.artist_id);
  return Boolean(artist && artist.linked_user_id === userId);
}

function statusLabel(status) {
  const map = {
    ACTIVE: 'Aktiv',
    OVERPAINTED: 'Übermalt',
    FADED: 'Verblasst',
    REMOVED: 'Entfernt',
    ROLLING: 'Rollt',
    BUFFED: 'Gebufft'
  };
  return map[status] || status;
}

function formatDateDE(iso) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatTimeShort(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

function avatarHtml(user, sizeClass = '') {
  if (!user) return `<span class="avatar-circle ${sizeClass}" style="background:#e2e8f0;color:#475569">?</span>`;
  return `<span class="avatar-circle ${sizeClass}" style="background:${safeCssColor(user.avatar_color, '#30a46c')};color:${safeCssColor(user.avatar_text, '#101215')}">${esc(user.avatar_initials)}</span>`;
}

function getMapPadding() {
  const drawerOpen = Boolean(state.drawerMode);
  if (isMobile()) {
    return {
      top: 100,
      bottom: drawerOpen ? Math.round(window.innerHeight * 0.56) : 70,
      left: 24,
      right: 24
    };
  }
  return {
    top: 76,
    bottom: 70,
    left: 36,
    right: drawerOpen ? 460 : 36
  };
}

function toast(message, isError = false) {
  const stack = byId('toastStack');
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function isSignedIn() {
  return Boolean(state.currentUser && state.activeUserId);
}

function requireSignedIn(hintText = 'Melde dich an oder erstelle ein anonymes Konto, um fortzufahren.') {
  if (isSignedIn()) return true;
  openAuthModal('register', hintText);
  return false;
}

function isMyChatTrusted() {
  if (!state.currentUser) return false;
  if (state.currentUser.chat_trust) return Boolean(state.currentUser.chat_trust.trusted);
  return Boolean(state.currentUser.chat_trusted);
}

function formatMemberDuration(iso) {
  if (!iso) return '';
  const ts = Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z');
  if (!Number.isFinite(ts)) return '';
  const days = Math.max(0, Math.floor((Date.now() - ts) / 86400000));
  if (days === 0) return 'seit heute';
  if (days === 1) return 'seit 1 Tag';
  if (days < 30) return `seit ${days} Tagen`;
  const months = Math.floor(days / 30);
  if (months === 1) return 'seit 1 Monat';
  if (months < 12) return `seit ${months} Monaten`;
  const years = Math.floor(months / 12);
  return years === 1 ? 'seit 1 Jahr' : `seit ${years} Jahren`;
}

function chatTrustBadgeHtml(user) {
  if (!user) return '';
  const reason = user.chat_trust?.reason || user.chat_trust_reason || (user.chat_trusted ? 'ESTABLISHED' : 'NEW_ACCOUNT');
  const trusted = user.chat_trust ? Boolean(user.chat_trust.trusted) : Boolean(user.chat_trusted);
  if (reason === 'REVOKED') {
    return `<span class="trust-badge revoked" title="E2EE-Chat administrativ gesperrt">Chat gesperrt</span>`;
  }
  if (trusted) {
    const label = reason === 'STAFF' ? '✓ Team · E2EE frei' : reason === 'INVITED' ? '✓ Eingeladen · E2EE frei' : '✓ Vertrauenswürdig · E2EE frei';
    return `<span class="trust-badge verified" title="Vertrauensstatus aktiv: darf Ende-zu-Ende-verschlüsselte Chats nutzen">${label}</span>`;
  }
  return `<span class="trust-badge pending" title="Neues Konto: E2EE-Chat nach Bewährung (14 Tage + Interaktionen) oder Einladung">E2EE-Chat noch gesperrt</span>`;
}

function updateUnreadBadges() {
  const desktopBadge = byId('unreadBadge');
  const mobileBadge = byId('mobileUnreadBadge');
  if (!isSignedIn() || !isMyChatTrusted()) {
    desktopBadge?.classList.add('hidden');
    mobileBadge?.classList.add('hidden');
    return;
  }
  const totalUnread = getMyConversations().reduce((sum, c) => sum + c.unread, 0);
  if (desktopBadge) {
    desktopBadge.textContent = String(totalUnread);
    desktopBadge.classList.toggle('hidden', totalUnread === 0);
  }
  if (mobileBadge) {
    mobileBadge.textContent = String(totalUnread);
    mobileBadge.classList.toggle('hidden', totalUnread === 0);
  }
}

function flushDirtyView(viewName) {
  if (!state.dirtyViews.has(viewName)) return;
  state.dirtyViews.delete(viewName);
  if (viewName === 'map') {
    renderMapFilters();
    updateTransitMapLayers();
    renderMapPins();
    renderMapSpotStrip();
  } else if (viewName === 'explore') {
    renderExplore();
  } else if (viewName === 'messages') {
    renderMessages();
  } else if (viewName === 'profile') {
    renderProfile();
  } else if (viewName === 'guide') {
    renderGuideView();
  }
}

function applyBootstrap(data) {
  state.currentUser = data.currentUser || null;
  state.activeUserId = data.currentUser ? data.currentUser.id : null;
  state.users = data.users || [];
  state.artists = data.artists || [];
  state.spots = data.spots || [];
  state.transitLines = data.transit_lines || [];
  state.stores = data.stores || [];
  state.halls = data.halls || [];
  state.artworks = data.artworks || [];
  state.ratings = data.ratings || [];
  state.comments = data.comments || [];
  state.conversations = data.conversations || [];
  state.messages = data.messages || [];
  state.statusRequests = data.status_requests || [];
  state.reports = data.reports || [];
  state.moderationOpenCount = Number(data.moderation_open_count || 0);
  state.savedArtworks = data.saved_artworks || [];
  state.follows = data.follows || [];
  state.mutedConversationIds = data.muted_conversation_ids || [];
  state.safety = data.safety || { blocked_ids: [], blocked_by_ids: [], muted_ids: [] };
  state.facets = data.facets || { styles: [], surfaces: [], statuses: [] };

  rebuildStateIndexes();
  state.lastTransitGeoKey = '';

  renderTopbar();
  updateUnreadBadges();
  ['map', 'explore', 'messages', 'profile', 'guide'].forEach((v) => state.dirtyViews.add(v));
  flushDirtyView(state.activeView);
  if (state.drawerMode) renderActiveDrawer();
  if (state.lightbox.open) renderLightbox();
  syncE2eeSessionAndDecrypt();
}

// ==================== E2EE SESSION, DECRYPTION & SENDING ====================
function hasE2eeSupport() {
  return Boolean(window.SprayMapE2EE && window.SprayMapE2EE.isAvailable());
}

function resetLocalE2eeMemory() {
  state.e2ee.userId = null;
  state.e2ee.privateKey = null;
  state.e2ee.unlocked = false;
  state.e2ee.decryptedMap.clear();
  state.e2ee.failedMap.clear();
  if (window.SprayMapE2EE) window.SprayMapE2EE.clearConversationKeyCache();
}

function getParticipantUsersWithKeys(participantIds) {
  return (participantIds || []).map((uid) => (uid === state.activeUserId ? state.currentUser : getUser(uid))).filter(Boolean);
}

function canEncryptForParticipants(participantIds) {
  if (!hasE2eeSupport() || !state.e2ee.unlocked || !state.e2ee.privateKey || !state.currentUser?.public_key) return false;
  const users = getParticipantUsersWithKeys(participantIds);
  if (users.length < 2) return false;
  return users.every((u) => Boolean(u && u.public_key));
}

function getDecryptedMessageState(msg) {
  if (!msg) return { text: '', encrypted: false, locked: false, failed: false };
  if (!msg.is_encrypted) return { text: msg.body || '', encrypted: false, locked: false, failed: false };
  if (state.e2ee.decryptedMap.has(msg.id)) {
    return { text: state.e2ee.decryptedMap.get(msg.id), encrypted: true, locked: false, failed: false };
  }
  if (!state.e2ee.unlocked) {
    return { text: '', encrypted: true, locked: true, failed: false };
  }
  if (state.e2ee.failedMap.has(msg.id)) {
    return { text: '', encrypted: true, locked: false, failed: true };
  }
  return { text: '', encrypted: true, locked: false, failed: false, pending: true };
}

let e2eeDecryptRunId = 0;
async function syncE2eeSessionAndDecrypt() {
  if (!hasE2eeSupport()) return;
  const uid = state.activeUserId;
  if (!uid || !state.currentUser) {
    resetLocalE2eeMemory();
    return;
  }

  const runId = ++e2eeDecryptRunId;

  if (state.e2ee.userId !== uid || !state.e2ee.privateKey) {
    const cachedKey = await window.SprayMapE2EE.loadPrivateKey(uid);
    if (runId !== e2eeDecryptRunId) return;
    if (cachedKey && state.currentUser.public_key) {
      state.e2ee.userId = uid;
      state.e2ee.privateKey = cachedKey;
      state.e2ee.unlocked = true;
    } else {
      state.e2ee.userId = uid;
      state.e2ee.privateKey = null;
      state.e2ee.unlocked = false;
    }
  }

  // Compute fingerprints lazily for current user & active chat partners
  const fpTargets = [state.currentUser, ...state.users.filter((u) => u.public_key && !state.e2ee.fingerprints.has(u.id))].slice(0, 25);
  let fpUpdated = false;
  for (const u of fpTargets) {
    if (!u || !u.public_key || state.e2ee.fingerprints.has(u.id)) continue;
    try {
      const fp = await window.SprayMapE2EE.fingerprintPublicKey(u.public_key);
      state.e2ee.fingerprints.set(u.id, fp);
      fpUpdated = true;
    } catch (_) {}
  }

  if (!state.e2ee.unlocked || !state.e2ee.privateKey) {
    if (fpUpdated && (state.activeView === 'messages' || state.activeView === 'profile')) {
      renderMessages();
      renderProfile();
    }
    return;
  }

  const convById = new Map(state.conversations.map((c) => [c.id, c]));
  let anyChanged = fpUpdated;

  for (const m of state.messages) {
    if (!m.is_encrypted || state.e2ee.decryptedMap.has(m.id) || state.e2ee.failedMap.has(m.id)) continue;
    const conv = convById.get(m.conversation_id);
    const keyVer = Number(m.key_version || conv?.current_key_version || 1);
    const wrapped = conv?.my_key_envelopes?.[String(keyVer)];
    if (!wrapped) {
      state.e2ee.failedMap.set(m.id, 'no_key');
      anyChanged = true;
      continue;
    }
    try {
      const aesKey = await window.SprayMapE2EE.getConversationAesKey(m.conversation_id, keyVer, wrapped, state.e2ee.privateKey);
      const plain = await window.SprayMapE2EE.decryptMessage(aesKey, m.body, m.conversation_id, keyVer);
      if (runId !== e2eeDecryptRunId) return;
      state.e2ee.decryptedMap.set(m.id, plain);
      state.e2ee.failedMap.delete(m.id);
      anyChanged = true;
    } catch (_) {
      state.e2ee.failedMap.set(m.id, 'decrypt_error');
      anyChanged = true;
    }
  }

  if (anyChanged && runId === e2eeDecryptRunId) {
    if (state.activeView === 'messages') renderMessages();
    else state.dirtyViews.add('messages');
    if (state.activeView === 'profile' && state.profileTab === 'safety') renderProfile();
    else state.dirtyViews.add('profile');
  }
}

async function ensureConversationAesKeyReady(convId, recipientId) {
  // Returns { conversationId, aesKey, keyVersion } if E2EE is possible, otherwise null
  if (!hasE2eeSupport() || !state.e2ee.unlocked || !state.e2ee.privateKey || !state.currentUser?.public_key) {
    return null;
  }

  // Case 1: Draft 1:1 chat without conversationId yet
  if (!convId && recipientId) {
    const recipient = getUser(recipientId);
    if (!recipient || !recipient.public_key) return null;
    const rawBytes = window.SprayMapE2EE.generateConversationKeyBytes();
    const keyEnvelopes = await window.SprayMapE2EE.wrapConversationKeyForUsers(rawBytes, [state.currentUser, recipient]);
    const ensured = await api('/api/conversations/direct', {
      method: 'POST',
      body: JSON.stringify({ recipient_id: recipientId, key_envelopes: keyEnvelopes })
    });
    const finalConvId = ensured.conversation_id;
    const keyVer = Number(ensured.current_key_version || 1);
    const myWrapped = ensured.my_key_envelopes?.[String(keyVer)];
    if (ensured.state) {
      state.conversations = ensured.state.conversations || state.conversations;
    }
    if (myWrapped) {
      const aesKey = await window.SprayMapE2EE.getConversationAesKey(finalConvId, keyVer, myWrapped, state.e2ee.privateKey);
      return { conversationId: finalConvId, aesKey, keyVersion: keyVer };
    }
    return null;
  }

  // Case 2: Existing conversation (1:1 or Group)
  const conv = state.conversations.find((c) => c.id === convId);
  if (!conv) return null;
  const curVer = Number(conv.current_key_version || 0);
  if (curVer > 0 && conv.my_key_envelopes?.[String(curVer)]) {
    const aesKey = await window.SprayMapE2EE.getConversationAesKey(
      conv.id,
      curVer,
      conv.my_key_envelopes[String(curVer)],
      state.e2ee.privateKey
    );
    return { conversationId: conv.id, aesKey, keyVersion: curVer };
  }

  // Upgrade unencrypted conversation to E2EE if all participants now have public keys!
  if (curVer === 0 && canEncryptForParticipants(conv.participant_ids)) {
    const participants = getParticipantUsersWithKeys(conv.participant_ids);
    const rawBytes = window.SprayMapE2EE.generateConversationKeyBytes();
    const keyEnvelopes = await window.SprayMapE2EE.wrapConversationKeyForUsers(rawBytes, participants);
    const res = await api(`/api/conversations/${encodeURIComponent(conv.id)}/keys`, {
      method: 'POST',
      body: JSON.stringify({ key_version: 1, key_envelopes: keyEnvelopes })
    });
    if (res.state) state.conversations = res.state.conversations || state.conversations;
    const aesKey = await window.SprayMapE2EE.importConversationAesKey(rawBytes);
    window.SprayMapE2EE.cacheConversationAesKey(conv.id, 1, aesKey);
    return { conversationId: conv.id, aesKey, keyVersion: 1 };
  }

  return null;
}

async function sendChatMessage({ conversationId = null, recipientId = null, plaintext = '', sharedArtworkId = null }) {
  const cleanText = String(plaintext || '').trim();
  const conv = conversationId ? state.conversations.find((c) => c.id === conversationId) : null;
  const requiresE2ee = Boolean(conv && Number(conv.current_key_version || 0) > 0);

  // Niemals einen bereits E2EE-verschlüsselten Chat auf Klartext herabstufen!
  if (requiresE2ee && !state.e2ee.unlocked) {
    openE2eeUnlockModal(state.currentUser?.encrypted_private_key ? 'unlock' : 'setup');
    throw new Error('Bitte entsperre zuerst deinen Chat-Schlüssel, um verschlüsselt zu schreiben.');
  }

  let payload = {
    conversation_id: conversationId || null,
    recipient_id: conversationId ? null : recipientId || null,
    body: cleanText,
    shared_artwork_id: sharedArtworkId || null,
    is_encrypted: false,
    key_version: 0
  };

  if (cleanText || requiresE2ee) {
    const keyCtx = await ensureConversationAesKeyReady(conversationId, recipientId);
    if (keyCtx && keyCtx.aesKey) {
      const ciphertext = await window.SprayMapE2EE.encryptMessage(keyCtx.aesKey, cleanText, keyCtx.conversationId, keyCtx.keyVersion);
      payload = {
        conversation_id: keyCtx.conversationId,
        recipient_id: null,
        body: ciphertext,
        shared_artwork_id: sharedArtworkId || null,
        is_encrypted: true,
        key_version: keyCtx.keyVersion
      };
    } else if (requiresE2ee) {
      throw new Error('E2EE-Schlüssel für diesen Chat fehlt oder konnte nicht entschlüsselt werden — Versand abgebrochen (kein Klartext-Fallback).');
    }
  }

  const res = await api('/api/messages', { method: 'POST', body: JSON.stringify(payload) });
  if (payload.is_encrypted && res.message?.id) {
    state.e2ee.decryptedMap.set(res.message.id, cleanText);
  }
  return res;
}

async function rotateGroupKeyAfterRemoval(convId) {
  if (!hasE2eeSupport() || !state.e2ee.unlocked || !state.e2ee.privateKey) return false;
  const conv = state.conversations.find((c) => c.id === convId && c.is_group);
  if (!conv || Number(conv.current_key_version || 0) === 0) return false;
  if (!canEncryptForParticipants(conv.participant_ids)) return false;
  try {
    const nextVer = Number(conv.current_key_version || 0) + 1;
    const rawBytes = window.SprayMapE2EE.generateConversationKeyBytes();
    const participants = getParticipantUsersWithKeys(conv.participant_ids);
    const keyEnvelopes = await window.SprayMapE2EE.wrapConversationKeyForUsers(rawBytes, participants);
    const res = await api(`/api/conversations/${encodeURIComponent(conv.id)}/keys`, {
      method: 'POST',
      body: JSON.stringify({ key_version: nextVer, key_envelopes: keyEnvelopes })
    });
    const aesKey = await window.SprayMapE2EE.importConversationAesKey(rawBytes);
    window.SprayMapE2EE.cacheConversationAesKey(conv.id, nextVer, aesKey);
    applyBootstrap(res.state);
    return true;
  } catch (_) {
    return false;
  }
}

function openE2eeUnlockModal(mode = 'unlock') {
  if (!requireSignedIn() || !hasE2eeSupport()) return;
  const isSetup = mode === 'setup' || !state.currentUser?.encrypted_private_key;
  byId('confirmTitle').textContent = isSetup ? 'Ende-zu-Ende-Verschlüsselung aktivieren' : 'Chat-Schlüssel entsperren';
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:12px">
      ${
        isSetup
          ? 'Erstelle jetzt dein persönliches Schlüsselpaar (ECDH P-256 + AES-256-GCM). Dein privater Schlüssel wird ausschließlich lokal in deinem Browser mit deinem Passwort verschlüsselt – der Server kann deine Nachrichten niemals lesen.'
          : 'Gib einmalig dein Account-Passwort ein, um deinen verschlüsselten Schlüssel-Tresor auf diesem Gerät lokal zu entsperren und deine Chats zu lesen.'
      }
    </p>
    <form id="e2eeVaultForm" style="display:flex;flex-direction:column;gap:12px">
      <div class="form-field">
        <label class="mini-label">Dein Account-Passwort *</label>
        <input type="password" id="e2eeVaultPassword" class="input-dark" autocomplete="current-password" placeholder="Passwort eingeben…" required />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary" id="e2eeVaultSubmitBtn">${isSetup ? '🔒 E2EE jetzt aktivieren' : '🔓 Entsperren'}</button>
      </div>
    </form>
  `;
  body.querySelector('[data-close-modal]')?.addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('e2eeVaultForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = byId('e2eeVaultPassword').value;
    const btn = byId('e2eeVaultSubmitBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = isSetup ? 'Schlüssel wird erzeugt…' : 'Wird entsperrt…';
    }
    try {
      if (isSetup) {
        const bundle = await window.SprayMapE2EE.createVaultBundle(pw);
        const res = await api('/api/users/me/keys', {
          method: 'POST',
          body: JSON.stringify({
            password: pw,
            public_key: bundle.publicKeyJson,
            encrypted_private_key: bundle.encryptedPrivateKey
          })
        });
        await window.SprayMapE2EE.storePrivateKey(state.activeUserId, bundle.nonExtractablePrivateKey);
        state.e2ee.userId = state.activeUserId;
        state.e2ee.privateKey = bundle.nonExtractablePrivateKey;
        state.e2ee.unlocked = true;
        byId('confirmModal').classList.add('hidden');
        applyBootstrap(res.state);
        toast('🔒 Ende-zu-Ende-Verschlüsselung aktiviert!');
      } else {
        const { nonExtractablePrivateKey } = await window.SprayMapE2EE.decryptPrivateKeyVault(
          state.currentUser.encrypted_private_key,
          pw
        );
        await window.SprayMapE2EE.storePrivateKey(state.activeUserId, nonExtractablePrivateKey);
        state.e2ee.userId = state.activeUserId;
        state.e2ee.privateKey = nonExtractablePrivateKey;
        state.e2ee.unlocked = true;
        state.e2ee.failedMap.clear();
        byId('confirmModal').classList.add('hidden');
        await syncE2eeSessionAndDecrypt();
        renderMessages();
        toast('🔓 Chat-Schlüssel auf diesem Gerät entsperrt.');
      }
    } catch (err) {
      toast(err.message, true);
      if (btn) {
        btn.disabled = false;
        btn.textContent = isSetup ? '🔒 E2EE jetzt aktivieren' : '🔓 Entsperren';
      }
    }
  });
  byId('confirmModal').classList.remove('hidden');
  setTimeout(() => byId('e2eeVaultPassword')?.focus(), 40);
}

function openE2eeSeparatePassphraseModal() {
  if (!requireSignedIn() || !hasE2eeSupport() || !state.currentUser?.encrypted_private_key) return;
  byId('confirmTitle').textContent = 'Eigenes Tresor-Passwort (Zero-Knowledge)';
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:12px">
      Lege ein separates Passwort ausschließlich für deinen lokalen E2EE-Schlüssel-Tresor fest. Das neue Tresor-Passwort wird <strong>niemals</strong> an den Server übertragen — dadurch bleibt dein Tresor selbst bei einem kompromittierten Server unknackbar. Merke es dir gut (keine Wiederherstellung).
    </p>
    <form id="e2eeRewrapForm" style="display:flex;flex-direction:column;gap:11px">
      <div class="form-field">
        <label class="mini-label" for="e2eeAccountLoginPw">Dein aktuelles Account-Login-Passwort (zur Bestätigung) *</label>
        <input type="password" id="e2eeAccountLoginPw" class="input-dark" autocomplete="current-password" required />
      </div>
      <div class="form-field">
        <label class="mini-label" for="e2eeOldVaultPw">Aktuelles Tresor-Passwort (Standard: dein Login-Passwort) *</label>
        <input type="password" id="e2eeOldVaultPw" class="input-dark" autocomplete="current-password" required />
      </div>
      <div class="form-field">
        <label class="mini-label" for="e2eeNewVaultPw">Neues separates Tresor-Passwort (mind. 8 Zeichen) *</label>
        <input type="password" id="e2eeNewVaultPw" class="input-dark" minlength="8" autocomplete="new-password" required />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary" id="e2eeRewrapSubmitBtn">🔒 Tresor neu verschlüsseln</button>
      </div>
    </form>
  `;
  body.querySelector('[data-close-modal]')?.addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('e2eeRewrapForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const accountPw = byId('e2eeAccountLoginPw').value;
    const oldPw = byId('e2eeOldVaultPw').value;
    const newPw = byId('e2eeNewVaultPw').value;
    const btn = byId('e2eeRewrapSubmitBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Wird neu verschlüsselt…';
    }
    try {
      const rw = await window.SprayMapE2EE.rewrapPrivateKeyVault(state.currentUser.encrypted_private_key, oldPw, newPw);
      const res = await api('/api/users/me/vault', {
        method: 'POST',
        body: JSON.stringify({ account_password: accountPw, encrypted_private_key: rw.encryptedPrivateKey })
      });
      await window.SprayMapE2EE.storePrivateKey(state.activeUserId, rw.nonExtractablePrivateKey);
      state.e2ee.privateKey = rw.nonExtractablePrivateKey;
      state.e2ee.unlocked = true;
      byId('confirmModal').classList.add('hidden');
      applyBootstrap(res.state);
      toast('🔒 E2EE-Tresor jetzt mit separatem Zero-Knowledge-Passwort geschützt.');
    } catch (err) {
      toast(err.message, true);
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🔒 Tresor neu verschlüsseln';
      }
    }
  });
  byId('confirmModal').classList.remove('hidden');
  setTimeout(() => byId('e2eeAccountLoginPw')?.focus(), 40);
}

function isModeratorUser() {
  return Boolean(state.currentUser && (state.currentUser.role === 'MODERATOR' || state.currentUser.role === 'ADMIN'));
}

function isAdminUser() {
  return Boolean(state.currentUser && state.currentUser.role === 'ADMIN');
}

function hasMapConsent() {
  if (state.sessionMapConsent) return true;
  try {
    const granted = window.localStorage.getItem(MAP_CONSENT_KEY) === 'granted';
    if (granted) state.mapConsentPersistent = true;
    return granted;
  } catch (_) {
    return false;
  }
}

function updateMapConsentGateUI() {
  const gate = byId('mapConsentGate');
  if (!gate) return;
  gate.classList.toggle('hidden', hasMapConsent());
}

function grantMapConsent(persist = true) {
  state.sessionMapConsent = true;
  state.mapConsentPersistent = Boolean(persist);
  if (persist) {
    try {
      window.localStorage.setItem(MAP_CONSENT_KEY, 'granted');
    } catch (_) {}
  }
  updateMapConsentGateUI();
  if (!state.map && !state.useFallbackMap) {
    initMap();
  }
  toast(persist ? 'Interaktive Karte geladen (Einwilligung gespeichert).' : 'Interaktive Karte für diese Sitzung geladen (ohne lokale Speicherung).');
}

function revokeMapConsent() {
  state.sessionMapConsent = false;
  state.mapConsentPersistent = false;
  clearTimeout(osmCacheSaveTimer);
  clearTimeout(state.mapFallbackTimer);
  state.mapFallbackTimer = null;
  try {
    window.localStorage.removeItem(MAP_CONSENT_KEY);
    window.localStorage.removeItem(OSM_CACHE_KEY);
  } catch (_) {}
  abortActiveOsmFetches();
  state.osmFetchedCells.clear();
  for (const entry of state.mapMarkerMap.values()) {
    try { entry.marker.remove(); } catch (_) {}
  }
  state.mapMarkerMap.clear();
  state.mapMarkers = [];
  if (state.map) {
    try { state.map.remove(); } catch (_) {}
    state.map = null;
    state.mapStyleLoaded = false;
  }
  if (state.miniMap) {
    try { state.miniMap.remove(); } catch (_) {}
    state.miniMap = null;
    state.miniMapMarker = null;
  }
  state.lastTransitGeoKey = '';
  updateMapConsentGateUI();
  toast('Karten-Einwilligung widerrufen & lokaler Karten-Cache gelöscht.');
}

// ==================== INIT ====================
async function init() {
  document.body.dataset.activeView = state.activeView;
  loadOsmCacheFromStorage();
  bindStaticEvents();
  updateMapConsentGateUI();
  try {
    const data = await api('/api/bootstrap');
    applyBootstrap(data);
    if (hasMapConsent()) {
      initMap();
    }

    // Optionaler Deep-Link ?profile=username, ?view=guide&tab=..., ?view=explore oder ?q=... (SEO SearchAction)
    const params = new URLSearchParams(window.location.search);
    const profName = params.get('profile');
    const viewParam = params.get('view');
    const tabParam = params.get('tab');
    const queryParam = params.get('q');
    if (profName) {
      const target = state.users.find((u) => u.username.toLowerCase() === profName.toLowerCase());
      if (target) openUserProfile(target.id);
    } else if (queryParam && queryParam.trim()) {
      state.exploreFilters.query = queryParam.trim();
      switchView('explore', { skipHistory: true });
      renderExplore();
    } else if (viewParam === 'guide') {
      if (tabParam && ['manifest', 'graffiti', 'legal'].includes(tabParam)) {
        state.guideTab = tabParam;
      }
      switchView('guide', { skipHistory: true });
    } else if (viewParam && ['explore', 'messages', 'profile', 'admin'].includes(viewParam)) {
      switchView(viewParam, { skipHistory: true });
    } else {
      updateSeoMetaForCurrentState();
    }
  } catch (err) {
    toast(`Verbindungsfehler: ${err.message}`, true);
  }
}

// ==================== LIVE OPENSTREETMAP (OVERPASS API) S-/U-BAHN (DESKTOP & MOBILE) ====================
function loadOsmCacheFromStorage() {
  try {
    const raw = window.localStorage.getItem(OSM_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.savedAt || Date.now() - parsed.savedAt > OSM_CACHE_TTL_MS) {
      window.localStorage.removeItem(OSM_CACHE_KEY);
      return;
    }
    if (Array.isArray(parsed.cells)) {
      for (const c of parsed.cells) state.osmFetchedCells.add(c);
    }
    if (Array.isArray(parsed.lines)) {
      for (const line of parsed.lines) {
        if (line && line.id) state.osmTransitLines.set(line.id, line);
      }
    }
  } catch (_) {}
}

let osmCacheSaveTimer = null;
function scheduleSaveOsmCache() {
  // TDDDG § 25: Bei „Nur für diese Sitzung“ KEINE dauerhafte Speicherung in localStorage!
  if (!state.mapConsentPersistent) return;
  clearTimeout(osmCacheSaveTimer);
  osmCacheSaveTimer = setTimeout(() => {
    if (!state.mapConsentPersistent) return;
    try {
      const allLines = Array.from(state.osmTransitLines.values());
      const payload = {
        savedAt: Date.now(),
        cells: Array.from(state.osmFetchedCells).slice(-80),
        lines: allLines.slice(-180)
      };
      window.localStorage.setItem(OSM_CACHE_KEY, JSON.stringify(payload));
    } catch (_) {
      try {
        const allLines = Array.from(state.osmTransitLines.values()).slice(-80);
        window.localStorage.setItem(
          OSM_CACHE_KEY,
          JSON.stringify({ savedAt: Date.now(), cells: Array.from(state.osmFetchedCells).slice(-30), lines: allLines })
        );
      } catch (__) {}
    }
  }, 400);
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
    if (i === 0 || i === lastIdx || Math.abs(lon - prevLon) >= 0.0003 || Math.abs(lat - prevLat) >= 0.0003) {
      out.push([lon, lat]);
      prevLon = lon;
      prevLat = lat;
    }
  }
  return out;
}

let activeOsmControllers = [];
let activeOsmRequestSeq = 0;

function abortActiveOsmFetches() {
  activeOsmRequestSeq++;
  for (const c of activeOsmControllers) {
    try { c.abort(); } catch (_) {}
  }
  activeOsmControllers = [];
  state.osmActiveFetches = 0;
  state.osmLoading = false;
  state.osmLoadingCity = '';
}

async function fetchOverpassFastest(query, seq) {
  const controllers = OVERPASS_ENDPOINTS.map(() => new AbortController());
  activeOsmControllers.push(...controllers);
  const timers = controllers.map((c) => setTimeout(() => c.abort(), 14000));
  const body = 'data=' + encodeURIComponent(query);

  const attempts = OVERPASS_ENDPOINTS.map((endpoint, idx) =>
    fetch(endpoint, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      signal: controllers[idx].signal
    }).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json || !Array.isArray(json.elements)) throw new Error('Invalid Overpass payload');
      // Cancel all slower mirrors as soon as the fastest mirror responds
      controllers.forEach((c, i) => {
        if (i !== idx) c.abort();
      });
      if (seq !== activeOsmRequestSeq) throw new Error('Stale city request');
      return json;
    })
  );

  try {
    return await Promise.any(attempts);
  } finally {
    timers.forEach((t) => clearTimeout(t));
    activeOsmControllers = activeOsmControllers.filter((c) => !controllers.includes(c));
  }
}

let osmDebounce = null;
function scheduleOsmTransitFetch(immediate = false, overrideCenter = null, overrideLabel = '', overrideCityKey = '') {
  if (!state.map || !state.mapStyleLoaded || state.useFallbackMap) return;
  if (!overrideCenter && state.map.getZoom() < OSM_FETCH_MIN_ZOOM) {
    clearTimeout(osmDebounce);
    if (state.osmLoading) {
      abortActiveOsmFetches();
      updateMapHintPill();
    }
    return;
  }
  if (state.mapFilters.style !== 'ALL' && state.mapFilters.style !== 'Train') return;

  clearTimeout(osmDebounce);
  if (immediate) {
    fetchOsmTransitForViewport(overrideCenter, overrideLabel, overrideCityKey);
  } else {
    osmDebounce = setTimeout(() => fetchOsmTransitForViewport(overrideCenter, overrideLabel, overrideCityKey), 120);
  }
}

function mergeParsedLinesIntoState(lines) {
  let count = 0;
  for (const line of lines || []) {
    if (!line || !line.id) continue;
    const prev = state.osmTransitLines.get(line.id);
    if (!prev || (line.wayCount || 0) >= (prev.wayCount || 0)) {
      state.osmTransitLines.set(line.id, line);
    }
    count++;
  }
  return count;
}

async function fetchOsmTransitForViewport(overrideCenter = null, overrideLabel = '', overrideCityKey = '') {
  if (!state.map) return;
  if (!overrideCenter && state.map.getZoom() < OSM_FETCH_MIN_ZOOM) return;

  // Always clamp around the currently focused city center so only THIS city's network loads
  const center = overrideCenter || state.map.getCenter();
  let halfLat = 0.16;
  let halfLng = 0.24;
  if (!overrideCenter) {
    const b = state.map.getBounds();
    halfLat = Math.min(Math.max((b.getNorth() - b.getSouth()) / 2, 0.08), 0.19);
    halfLng = Math.min(Math.max((b.getEast() - b.getWest()) / 2, 0.12), 0.28);
  }

  const s = +(center.lat - halfLat).toFixed(3);
  const n = +(center.lat + halfLat).toFixed(3);
  const w = +(center.lng - halfLng).toFixed(3);
  const e = +(center.lng + halfLng).toFixed(3);

  // Snap cache key to ~14km grid cells so panning within the same city stays instant
  const cellKey = `${Math.round(center.lat * 8)},${Math.round(center.lng * 5)}`;
  if (state.osmFetchedCells.has(cellKey)) {
    updateTransitMapLayers();
    renderMapPins();
    renderMapSpotStrip();
    return;
  }

  // Cancel any in-flight Overpass request from a previously viewed city!
  abortActiveOsmFetches();
  const reqSeq = activeOsmRequestSeq;
  state.osmFetchedCells.add(cellKey);

  const nearest = getNearestCityEntry(center);
  const cityKey = overrideCityKey || (nearest ? nearest.key : '');
  const cityLabel = overrideLabel || (nearest ? nearest.label : '');

  // STEP 1A: Static CDN Transit Pack (/data/transit/<city>.json — 0 ms cold start, Netlify Edge CDN!)
  if (cityKey) {
    try {
      const staticRes = await fetch(`/data/transit/${encodeURIComponent(cityKey)}.json`).then((r) => (r.ok ? r.json() : null));
      if (reqSeq !== activeOsmRequestSeq) {
        state.osmFetchedCells.delete(cellKey);
        return;
      }
      if (staticRes && Array.isArray(staticRes.lines)) {
        mergeParsedLinesIntoState(staticRes.lines);
        updateMapHintPill();
        updateTransitMapLayers();
        renderMapPins();
        renderMapSpotStrip();
        return;
      }
    } catch (_) {}
  }

  // STEP 1B: Dynamic Server / Netlify Blobs Cache for previously visited towns outside the 46 CDN cities
  try {
    const localRes = await fetch(`/api/transit?cell=${encodeURIComponent(cellKey)}`).then((r) => (r.ok ? r.json() : null));
    if (reqSeq !== activeOsmRequestSeq) {
      state.osmFetchedCells.delete(cellKey);
      return;
    }
    if (localRes && localRes.cached) {
      mergeParsedLinesIntoState(localRes.lines);
      updateMapHintPill();
      updateTransitMapLayers();
      renderMapPins();
      renderMapSpotStrip();
      return;
    }
  } catch (_) {}

  // STEP 2: Fallback to live Overpass ONLY for unknown towns outside the 48 pre-fetched local cities,
  // and ONLY if the visitor explicitly consented to external map services!
  if (!hasMapConsent()) return;
  const bbox = `${s},${w},${n},${e}`;
  const query = `[out:json][timeout:15];
(
  relation["route"~"^(subway|light_rail|monorail)$"](${bbox});
  relation["route"="train"]["ref"~"^(S|RS|C-?|FL|SKM|RER|R)[0-9A-E]{1,2}[a-z]?$",i](${bbox});
  relation["route"="train"]["network"~"RER|Transilien|Overground|Elizabeth|TfL|S-tog|Pendeltåg|Cercan|DART|S-Bahn|HÉV|Rodalies",i](${bbox});
);
out geom;`;

  state.osmActiveFetches = 1;
  state.osmLoading = true;
  state.osmLoadingCity = cityLabel;
  updateMapHintPill();

  let succeeded = false;
  let freshlyParsedLines = [];
  try {
    const json = await fetchOverpassFastest(query, reqSeq);
    if (reqSeq !== activeOsmRequestSeq) {
      state.osmFetchedCells.delete(cellKey);
      return;
    }
    freshlyParsedLines = parseOsmTransitResponse(json, cityLabel);

    // Fallback for cities whose main urban rail network is Tram
    if (freshlyParsedLines.length === 0 && reqSeq === activeOsmRequestSeq) {
      const tramQuery = `[out:json][timeout:12];
(
  relation["route"="tram"](${bbox});
);
out geom;`;
      try {
        const tramJson = await fetchOverpassFastest(tramQuery, reqSeq);
        if (reqSeq === activeOsmRequestSeq) {
          freshlyParsedLines = parseOsmTransitResponse(tramJson, cityLabel);
        }
      } catch (_) {}
    }

    succeeded = true;
    scheduleSaveOsmCache();

    // Nur angemeldet im Server-Cache persistieren (verhindert unauthentifiziertes Cache-Poisoning)
    if (isSignedIn()) {
      fetch('/api/transit/cache', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cell_key: cellKey, city: cityLabel, lines: freshlyParsedLines })
      }).catch(() => {});
    }
  } catch (_) {}

  if (reqSeq !== activeOsmRequestSeq) {
    if (!succeeded) state.osmFetchedCells.delete(cellKey);
    return;
  }

  if (!succeeded) {
    state.osmFetchedCells.delete(cellKey);
  }

  state.osmActiveFetches = 0;
  state.osmLoading = false;
  state.osmLoadingCity = '';
  updateMapHintPill();
  updateTransitMapLayers();
  renderMapPins();
  renderMapSpotStrip();
}

function normalizeTransitRef(rawRef) {
  let clean = String(rawRef || '').trim().replace(/\s+/g, '').toUpperCase();
  // Merge Berlin Ringbahn S41 & S42 into a single route so it is never drawn twice
  if (clean === 'S42') clean = 'S41';
  return clean;
}

function findMatchingSeedLine(canonicalRef, centerCoord) {
  if (!centerCoord) return null;
  for (const seed of state.transitLines) {
    const sc = getLineCenterCoord(seed);
    if (!sc) continue;
    const dLat = Math.abs(sc[1] - centerCoord[1]);
    const dLng = Math.abs(sc[0] - centerCoord[0]);
    if (dLat < 0.35 && dLng < 0.45) {
      const refs = (seed.match_refs || []).map((r) => r.toUpperCase());
      if (refs.includes(canonicalRef)) return seed;
    }
  }
  return null;
}

function parseOsmTransitResponse(json, fallbackCity = '') {
  if (!json || !Array.isArray(json.elements)) return [];

  const palette = ['#30a46c', '#0091ff', '#e58e26', '#e5484d', '#8e4ec6', '#eab308', '#06b6d4', '#ec4899'];

  // Collect best (longest) single direction per (metroRegion, canonicalRef) -> ZERO double-drawn tracks!
  const candidates = new Map();

  for (const rel of json.elements) {
    if (rel.type !== 'relation' || !Array.isArray(rel.members)) continue;
    const tags = rel.tags || {};
    const routeType = (tags.route || '').toLowerCase();
    if (!['subway', 'light_rail', 'train', 'monorail', 'tram'].includes(routeType)) continue;

    let rawRef = (tags.ref || '').trim();
    if (!rawRef) {
      // Support named lines without numeric ref (e.g. London Underground: Victoria, Piccadilly, Elizabeth, DLR)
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
      // Exclude station platforms and stop areas so only clean railway tracks are drawn!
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

    const centerCoord = [sumLng / totalPoints, sumLat / totalPoints];
    const metroBucket = `${Math.round(centerCoord[1] * 2)},${Math.round(centerCoord[0] * 2)}`;
    const uniqueKey = `${metroBucket}::${canonicalRef}`;

    // Keep ONLY the single longest/most complete direction relation for this line in this metro area!
    const existing = candidates.get(uniqueKey);
    if (existing && existing.wayCount >= segments.length) continue;

    const typeLabel =
      routeType === 'subway'
        ? 'Metro / U-Bahn'
        : routeType === 'monorail'
        ? 'Schwebebahn'
        : routeType === 'tram'
        ? 'Tram'
        : 'S-Bahn / Vorortbahn';
    const operator = (tags.operator || tags.network || typeLabel).trim();
    const colorHash = canonicalRef.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const rawColour = (tags.colour || '').trim();
    const validHex = /^#[0-9a-fA-F]{3,6}$/.test(rawColour) ? rawColour : palette[colorHash % palette.length];

    const displayCode = canonicalRef === 'S41' && Math.abs(centerCoord[1] - 52.51) < 0.3 ? 'S41 / S42' : rawRef;
    const matchedSeed = findMatchingSeedLine(canonicalRef, centerCoord);

    const lineObj = {
      id: `osm_${uniqueKey.replace(/[^a-zA-Z0-9_]/g, '_')}`,
      alias_seed_id: matchedSeed ? matchedSeed.id : null,
      osm_relation_id: rel.id,
      canonical_ref: canonicalRef,
      city: matchedSeed ? matchedSeed.city : fallbackCity || (tags.network ? tags.network.replace(/S-Bahn\s*/i, '').trim() : ''),
      code: displayCode.length > 14 ? displayCode.slice(0, 14) : displayCode,
      name: (tags.name || `${displayCode} (${operator})`).replace(/\s*=>\s*/g, ' – '),
      operator,
      color: validHex,
      is_osm_live: true,
      description: `${typeLabel} · ${operator}`,
      stations: matchedSeed && matchedSeed.stations && matchedSeed.stations.length ? matchedSeed.stations : [tags.from, tags.to].filter(Boolean),
      center: centerCoord,
      wayCount: segments.length,
      multiCoordinates: segments,
      coordinates: segments[Math.floor(segments.length / 2)]
    };

    candidates.set(uniqueKey, lineObj);
  }

  // Merge into persistent session map — never overwrite a longer already-cached line with a shorter clipped fragment!
  const parsedList = Array.from(candidates.values());
  mergeParsedLinesIntoState(parsedList);
  return parsedList;
}

// ==================== MAP ENGINE ====================
function initMap() {
  const mapEl = byId('mapCanvas');
  if (typeof window.maplibregl === 'undefined') {
    activateFallbackMap();
    return;
  }

  try {
    const map = new window.maplibregl.Map({
      container: mapEl,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: CITY_VIEWS.berlin.center,
      zoom: CITY_VIEWS.berlin.zoom,
      attributionControl: true
    });

    map.addControl(new window.maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('load', () => {
      clearTimeout(state.mapFallbackTimer);
      state.mapFallbackTimer = null;
      state.mapStyleLoaded = true;
      setupTransitMapLayers();
      renderMapPins();
      scheduleOsmTransitFetch(true);
    });

    map.on('click', (e) => {
      if (!state.pickingOnMainMap) return;
      const { lat, lng } = e.lngLat;
      setMainMapPickingMode(false);
      openUploadModal({ presetCoords: { lat, lng } });
    });

    let renderRaf = null;
    const onViewChanged = () => {
      state.mapZoom = map.getZoom();
      state.focusedCityCenter = null;
      syncCityDropdownToViewport();
      if (renderRaf) cancelAnimationFrame(renderRaf);
      renderRaf = requestAnimationFrame(() => {
        updateTransitMapLayers();
        renderMapPins();
        renderMapSpotStrip();
        updateMapHintPill();
      });
      scheduleOsmTransitFetch();
    };

    map.on('zoomend', onViewChanged);
    map.on('moveend', onViewChanged);

    map.on('error', () => {
      if (!state.mapStyleLoaded) activateFallbackMap();
    });

    clearTimeout(state.mapFallbackTimer);
    state.mapFallbackTimer = setTimeout(() => {
      if (!state.mapStyleLoaded && state.map === map) activateFallbackMap();
    }, 4500);

    state.map = map;
  } catch (err) {
    activateFallbackMap();
  }
}

function updateMapHintPill() {
  const pill = byId('mapHintPill');
  if (!pill) return;
  if (state.osmLoading) {
    pill.textContent = state.osmLoadingCity
      ? `Lade ÖPNV-Netz (${state.osmLoadingCity})…`
      : 'Lade ÖPNV-Netz…';
    pill.classList.remove('hidden');
  } else if (state.mapFilters.style === 'Train' && state.mapZoom < TRANSIT_MIN_ZOOM) {
    pill.textContent = 'In eine Stadt zoomen, um das ÖPNV-Netz zu sehen';
    pill.classList.remove('hidden');
  } else {
    pill.classList.add('hidden');
  }
}

function setMainMapPickingMode(enabled) {
  if (enabled && !requireSignedIn('Erstelle ein anonymes Konto oder melde dich an, um einen neuen Spot zu markieren.')) {
    return;
  }
  state.pickingOnMainMap = enabled;
  byId('mapPickBanner').classList.toggle('hidden', !enabled);
  byId('pickOnMainMapBtn').classList.toggle('active', enabled);
  document.querySelector('.map-container-wrap')?.classList.toggle('picking-mode', enabled);
  if (enabled && state.activeView !== 'map') switchView('map');
}

function buildTransitGeoJson() {
  const isTrainFocus = state.mapFilters.style === 'Train';
  const features = [];

  // Render ONLY the transit network of the currently focused / zoomed city!
  for (const line of getFocusedTransitLines()) {
    const selected = state.drawerMode === 'TRANSIT' && state.selectedTransitLineId === line.id ? 1 : 0;
    const geometry =
      line.multiCoordinates && line.multiCoordinates.length > 0
        ? { type: 'MultiLineString', coordinates: line.multiCoordinates }
        : { type: 'LineString', coordinates: line.coordinates || [] };

    if (!geometry.coordinates || geometry.coordinates.length === 0) continue;

    features.push({
      type: 'Feature',
      properties: {
        id: line.id,
        code: line.code,
        name: line.name,
        color: line.color,
        selected,
        emphasized: isTrainFocus ? 1 : 0
      },
      geometry
    });
  }

  return { type: 'FeatureCollection', features };
}

function setupTransitMapLayers() {
  if (!state.map || !state.mapStyleLoaded) return;
  if (state.map.getSource('transit-lines')) {
    updateTransitMapLayers();
    return;
  }

  state.map.addSource('transit-lines', { type: 'geojson', data: buildTransitGeoJson() });

  state.map.addLayer({
    id: 'transit-lines-casing',
    type: 'line',
    source: 'transit-lines',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': '#ffffff',
      'line-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        8.8, ['case', ['==', ['get', 'selected'], 1], 5.6, ['==', ['get', 'emphasized'], 1], 4.0, 2.8],
        12.5, ['case', ['==', ['get', 'selected'], 1], 7.8, ['==', ['get', 'emphasized'], 1], 5.8, 4.2],
        15.0, ['case', ['==', ['get', 'selected'], 1], 9.2, ['==', ['get', 'emphasized'], 1], 6.8, 5.2]
      ],
      'line-opacity': ['case', ['==', ['get', 'selected'], 1], 0.96, ['==', ['get', 'emphasized'], 1], 0.9, 0.72]
    }
  });

  state.map.addLayer({
    id: 'transit-lines-core',
    type: 'line',
    source: 'transit-lines',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        8.8, ['case', ['==', ['get', 'selected'], 1], 3.4, ['==', ['get', 'emphasized'], 1], 2.2, 1.4],
        12.5, ['case', ['==', ['get', 'selected'], 1], 5.0, ['==', ['get', 'emphasized'], 1], 3.5, 2.3],
        15.0, ['case', ['==', ['get', 'selected'], 1], 6.0, ['==', ['get', 'emphasized'], 1], 4.2, 3.0]
      ],
      'line-opacity': ['case', ['==', ['get', 'selected'], 1], 1, ['==', ['get', 'emphasized'], 1], 0.92, 0.65]
    }
  });

  state.map.addLayer({
    id: 'transit-lines-hit',
    type: 'line',
    source: 'transit-lines',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': 20, 'line-opacity': 0.001 }
  });

  state.map.on('mouseenter', 'transit-lines-hit', () => {
    if (!state.pickingOnMainMap) state.map.getCanvas().style.cursor = 'pointer';
  });
  state.map.on('mouseleave', 'transit-lines-hit', () => {
    if (!state.pickingOnMainMap) state.map.getCanvas().style.cursor = '';
  });
  state.map.on('click', 'transit-lines-hit', (e) => {
    if (state.pickingOnMainMap) return;
    const feat = e.features && e.features[0];
    if (feat && feat.properties && feat.properties.id) {
      openTransitLineDrawer(feat.properties.id);
    }
  });

  updateTransitMapLayers();
}

function updateTransitMapLayers() {
  if (!state.map || !state.mapStyleLoaded) return;
  const src = state.map.getSource('transit-lines');
  if (!src) return;

  const zoom = state.map.getZoom();
  const showLines =
    zoom >= TRANSIT_MIN_ZOOM &&
    (state.mapFilters.style === 'ALL' || state.mapFilters.style === 'Train');
  const vis = showLines ? 'visible' : 'none';

  ['transit-lines-casing', 'transit-lines-core', 'transit-lines-hit'].forEach((layerId) => {
    if (state.map.getLayer(layerId)) state.map.setLayoutProperty(layerId, 'visibility', vis);
  });

  if (!showLines) return;
  const focused = getFocusedTransitLines();
  const geoKey = `${state.mapFilters.style === 'Train' ? 1 : 0}|${state.drawerMode === 'TRANSIT' ? state.selectedTransitLineId || '' : ''}|${focused.map((l) => l.id).join(',')}`;
  if (geoKey !== state.lastTransitGeoKey) {
    state.lastTransitGeoKey = geoKey;
    src.setData(buildTransitGeoJson());
  }
}

function activateFallbackMap() {
  if (state.useFallbackMap) return;
  state.useFallbackMap = true;
  byId('mapCanvas').classList.add('hidden');
  byId('fallbackMap').classList.remove('hidden');
  renderMapPins();
}

function getFilteredSpotsForMap() {
  const { style, status, historyOnly } = state.mapFilters;
  if (style === 'Train') return [];

  return state.spots
    .map((spot) => {
      const allArtworks = getSpotArtworks(spot.id);
      const matching = allArtworks.filter((aw) => {
        if (style !== 'ALL' && aw.style !== style) return false;
        if (status !== 'ALL' && aw.status !== status) return false;
        return true;
      });
      if (historyOnly && allArtworks.length < 2) return null;
      if (matching.length === 0) return null;
      const displayArtwork = matching.find((a) => a.status === 'ACTIVE') || matching[0];
      return { spot, allArtworks, displayArtwork };
    })
    .filter(Boolean);
}

function clusterSpotItems(items) {
  if (!state.map || state.useFallbackMap) return items.map((item) => ({ type: 'SINGLE', item }));
  const zoom = state.map.getZoom();
  if (zoom >= 12.15) return items.map((item) => ({ type: 'SINGLE', item }));

  const pixelRadius = zoom < 8 ? 78 : zoom < 10.5 ? 155 : zoom < 11.4 ? 115 : 84;
  const projected = items.map((item) => ({ item, pt: state.map.project([item.spot.lng, item.spot.lat]) }));

  const used = new Set();
  const output = [];

  for (let i = 0; i < projected.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const group = [projected[i]];
    for (let j = i + 1; j < projected.length; j++) {
      if (used.has(j)) continue;
      if (Math.hypot(projected[i].pt.x - projected[j].pt.x, projected[i].pt.y - projected[j].pt.y) <= pixelRadius) {
        used.add(j);
        group.push(projected[j]);
      }
    }
    if (group.length === 1 && zoom >= 11.0) {
      output.push({ type: 'SINGLE', item: group[0].item });
    } else {
      const groupItems = group.map((g) => g.item);
      output.push({
        type: 'CLUSTER',
        lat: groupItems.reduce((s, x) => s + x.spot.lat, 0) / groupItems.length,
        lng: groupItems.reduce((s, x) => s + x.spot.lng, 0) / groupItems.length,
        items: groupItems,
        spotCount: groupItems.length,
        artworkCount: groupItems.reduce((s, x) => s + x.allArtworks.length, 0)
      });
    }
  }
  return output;
}

function isPointInPaddedBounds(bounds, lng, lat, padRatio = 0.25) {
  if (!bounds) return true;
  const sw = bounds.getSouthWest();
  const ne = bounds.getNorthEast();
  const dLat = Math.max(0.02, (ne.lat - sw.lat) * padRatio);
  const dLng = Math.max(0.02, (ne.lng - sw.lng) * padRatio);
  return lat >= sw.lat - dLat && lat <= ne.lat + dLat && lng >= sw.lng - dLng && lng <= ne.lng + dLng;
}

function renderMapPins() {
  const filtered = getFilteredSpotsForMap();
  if (state.useFallbackMap) {
    renderFallbackMapPins(filtered);
    return;
  }
  if (!state.map) return;

  const zoom = state.map.getZoom();
  const bounds = state.map.getBounds();
  const nextKeys = new Set();

  const ensureMarker = (key, lngLat, anchor, buildEl) => {
    nextKeys.add(key);
    const existing = state.mapMarkerMap.get(key);
    if (existing) {
      if (existing.lng !== lngLat[0] || existing.lat !== lngLat[1]) {
        existing.marker.setLngLat(lngLat);
        existing.lng = lngLat[0];
        existing.lat = lngLat[1];
      }
      return;
    }
    const el = buildEl();
    const marker = new window.maplibregl.Marker({ element: el, anchor }).setLngLat(lngLat).addTo(state.map);
    state.mapMarkerMap.set(key, { marker, lng: lngLat[0], lat: lngLat[1] });
  };

  // 1. Spots & Clusters (Viewport-gecullt + Marker-Reconciliation ohne DOM-Flackern)
  const visibleSpots = filtered.filter((item) => isPointInPaddedBounds(bounds, item.spot.lng, item.spot.lat, 0.35));
  const clustered = clusterSpotItems(visibleSpots);
  for (const entry of clustered) {
    if (entry.type === 'CLUSTER') {
      const key = `cl:${entry.items.map((x) => x.spot.id).sort().join(',')}:${entry.artworkCount}`;
      ensureMarker(key, [entry.lng, entry.lat], 'center', () => createClusterElement(entry));
    } else {
      const isSel = state.drawerMode === 'SPOT' && state.selectedSpotId === entry.item.spot.id ? 1 : 0;
      const key = `sp:${entry.item.spot.id}:${entry.item.displayArtwork.id}:${entry.item.displayArtwork.status}:${entry.item.allArtworks.length}:${isSel}`;
      ensureMarker(key, [entry.item.spot.lng, entry.item.spot.lat], 'bottom', () => createPinElement(entry.item));
    }
  }

  // 2. Transit line pins in Train mode (zoom >= TRANSIT_MIN_ZOOM) with pixel collision avoidance
  if (state.mapFilters.style === 'Train' && zoom >= TRANSIT_MIN_ZOOM) {
    const placedPts = [];
    const candidateLines = getFocusedTransitLines()
      .map((line) => {
        const segs = line.multiCoordinates && line.multiCoordinates.length ? line.multiCoordinates : line.coordinates ? [line.coordinates] : [];
        let anchor = null;
        for (const seg of segs) {
          const mid = seg[Math.floor(seg.length / 2)];
          if (mid && bounds.contains(mid)) { anchor = mid; break; }
        }
        return { line, anchor, count: getTransitLineArtworks(line.id).length };
      })
      .filter((x) => x.anchor)
      .sort((a, b) => b.count - a.count || (a.line.code || '').localeCompare(b.line.code || ''));

    let shownLabels = 0;
    for (const { line, anchor, count } of candidateLines) {
      if (shownLabels >= 20) break;
      const pt = state.map.project(anchor);
      if (placedPts.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 56)) continue;
      placedPts.push(pt);
      shownLabels++;

      const isSel = state.drawerMode === 'TRANSIT' && (state.selectedTransitLineId === line.id || state.selectedTransitLineId === line.alias_seed_id);
      const key = `tr:${line.id}:${count}:${isSel ? 1 : 0}`;
      ensureMarker(key, anchor, 'bottom', () => {
        const el = document.createElement('div');
        el.className = `store-pin${isSel ? ' selected' : ''}`;
        el.innerHTML = `
          <div class="store-pin-inner">
            <div class="store-pin-badge" style="background:${safeCssColor(line.color)}">
              ${esc(line.code)}${count > 0 ? ` · ${count}` : ''}
            </div>
            <div class="store-pin-tip" style="background:${safeCssColor(line.color)}"></div>
          </div>
        `;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          openTransitLineDrawer(line.id);
        });
        return el;
      });
    }
  }

  // 3. Real Graffiti Shops (Viewport-gecullt, nur ab Zoom >= STORES_MIN_ZOOM)
  if (state.mapFilters.showStores && zoom >= STORES_MIN_ZOOM) {
    for (const store of state.stores) {
      if (!isPointInPaddedBounds(bounds, store.lng, store.lat, 0.25)) continue;
      const isSel = state.drawerMode === 'STORE' && state.selectedStoreId === store.id ? 1 : 0;
      ensureMarker(`st:${store.id}:${isSel}`, [store.lng, store.lat], 'bottom', () => createStorePinElement(store));
    }
  }

  // 4. Legale Halls of Fame (Viewport-gecullt, exakt wie Shops ab Zoom >= HALLS_MIN_ZOOM)
  if (state.mapFilters.showHalls && zoom >= HALLS_MIN_ZOOM) {
    for (const hall of state.halls) {
      if (!isPointInPaddedBounds(bounds, hall.lng, hall.lat, 0.25)) continue;
      const isSel = state.drawerMode === 'HOF' && state.selectedHallId === hall.id ? 1 : 0;
      ensureMarker(`hf:${hall.id}:${isSel}`, [hall.lng, hall.lat], 'bottom', () => createHallPinElement(hall));
    }
  }

  // Nicht mehr sichtbare Marker sauber entfernen
  for (const [key, entry] of state.mapMarkerMap.entries()) {
    if (!nextKeys.has(key)) {
      entry.marker.remove();
      state.mapMarkerMap.delete(key);
    }
  }
  state.mapMarkers = Array.from(state.mapMarkerMap.values()).map((v) => v.marker);
}

function createHallPinElement(hall) {
  const el = document.createElement('div');
  const isSelected = state.drawerMode === 'HOF' && state.selectedHallId === hall.id;
  const shortName = hall.name.split('—')[0].split('/')[0].trim();
  el.className = `hof-pin${isSelected ? ' selected' : ''}`;
  el.title = `Legale Hall of Fame: ${hall.name} (${hall.city})`;
  el.innerHTML = `
    <div class="hof-pin-inner">
      <div class="hof-pin-badge">HOF · ${esc(shortName)}</div>
      <div class="hof-pin-tip"></div>
    </div>
  `;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    openHallDrawer(hall.id);
  });
  return el;
}

function createStorePinElement(store) {
  const el = document.createElement('div');
  const isSelected = state.drawerMode === 'STORE' && state.selectedStoreId === store.id;
  el.className = `store-pin${isSelected ? ' selected' : ''}`;
  el.innerHTML = `
    <div class="store-pin-inner">
      <div class="store-pin-badge">Shop · ${esc(store.name.split('(')[0].trim())}</div>
      <div class="store-pin-tip"></div>
    </div>
  `;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    openStoreDrawer(store.id);
  });
  return el;
}

function createClusterElement(cluster) {
  const el = document.createElement('div');
  el.className = 'cluster-pin';
  const isLarge = cluster.artworkCount >= 5;
  el.innerHTML = `
    <div class="cluster-pin-inner" title="${cluster.artworkCount} Bilder in diesem Bereich">
      <div class="cluster-bubble${isLarge ? ' lg' : ''}">${cluster.artworkCount}</div>
    </div>
  `;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!state.map) return;
    if (cluster.items.length === 1) {
      openSpotDrawer(cluster.items[0].spot.id);
      return;
    }
    const bounds = new window.maplibregl.LngLatBounds();
    cluster.items.forEach((it) => bounds.extend([it.spot.lng, it.spot.lat]));
    state.map.fitBounds(bounds, { padding: getMapPadding(), maxZoom: 13.4, duration: 600 });
  });
  return el;
}

function createPinElement({ spot, allArtworks, displayArtwork }) {
  const el = document.createElement('div');
  const isSelected = state.drawerMode === 'SPOT' && state.selectedSpotId === spot.id;
  el.className = `spot-pin pin-status-${safeStatusClass(displayArtwork.status)}${isSelected ? ' selected' : ''}`;
  el.innerHTML = `
    <div class="spot-pin-inner">
      <div style="position:relative;display:inline-block">
        <div class="spot-pin-frame">
          <img src="${esc(safeMediaUrl(displayArtwork.thumbnail_url))}" alt="${esc(displayArtwork.title)}" />
        </div>
        ${allArtworks.length > 1 ? `<span class="spot-pin-history-badge">${allArtworks.length}</span>` : ''}
      </div>
      <div class="spot-pin-pointer"></div>
      <div class="spot-pin-label">${esc(spot.address_label.split(',')[0])}</div>
    </div>
  `;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    openSpotDrawer(spot.id, displayArtwork.id);
  });
  return el;
}

function renderFallbackMapPins(filtered) {
  const container = byId('fallbackMap');
  const minLng = 6.0, maxLng = 14.5, minLat = 47.6, maxLat = 54.1;
  container.innerHTML = '';
  for (const item of filtered) {
    const xPct = Math.min(92, Math.max(8, ((item.spot.lng - minLng) / (maxLng - minLng)) * 84 + 8));
    const yPct = Math.min(84, Math.max(16, (1 - (item.spot.lat - minLat) / (maxLat - minLat)) * 68 + 16));
    const pin = createPinElement(item);
    pin.style.position = 'absolute';
    pin.style.left = `${xPct}%`;
    pin.style.top = `${yPct}%`;
    pin.style.transform = 'translate(-50%, -100%)';
    container.appendChild(pin);
  }
}

function renderMapFilters() {
  const chips = byId('mapStyleChips');
  const isTrain = state.mapFilters.style === 'Train';
  const primaryModes = [
    { key: 'ALL', label: 'Alle', active: !isTrain },
    { key: 'Train', label: 'Train', active: isTrain }
  ];
  chips.innerHTML = primaryModes
    .map((m) => `<button class="btn-chip${m.active ? ' active' : ''}" data-map-style="${esc(m.key)}">${esc(m.label)}</button>`)
    .join('');

  chips.querySelectorAll('[data-map-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapFilters.style = btn.dataset.mapStyle;
      renderMapFilters();
      updateTransitMapLayers();
      renderMapPins();
      renderMapSpotStrip();
      updateMapHintPill();
      if (state.mapFilters.style === 'Train' && state.map) {
        if (state.map.getZoom() < TRANSIT_MIN_ZOOM) {
          state.map.easeTo({ zoom: 12.1, duration: 500 });
        } else {
          scheduleOsmTransitFetch();
        }
      }
    });
  });

  const styleSelect = byId('mapStyleFilter');
  if (styleSelect) {
    const subStyles = state.facets.styles.filter((s) => s !== 'Train');
    styleSelect.innerHTML = `<option value="ALL">Alle Styles</option>${subStyles
      .map((s) => `<option value="${esc(s)}">${esc(s)}</option>`)
      .join('')}`;
    styleSelect.value = state.mapFilters.style !== 'Train' && subStyles.includes(state.mapFilters.style) ? state.mapFilters.style : 'ALL';
  }

  byId('toggleHallsBtn')?.classList.toggle('active', state.mapFilters.showHalls);
  byId('toggleStoresBtn')?.classList.toggle('active', state.mapFilters.showStores);
  byId('toggleHistoryOnlyCheck').checked = state.mapFilters.historyOnly;
  const subStyleActive = state.mapFilters.style !== 'ALL' && state.mapFilters.style !== 'Train';
  const filterActive = state.mapFilters.status !== 'ALL' || state.mapFilters.historyOnly || subStyleActive;
  byId('mapFilterToggleBtn').classList.toggle('active', filterActive);
}

function renderMapSpotStrip() {
  const strip = byId('mapSpotStrip');
  if (state.mapFilters.style !== 'Train') {
    strip.classList.add('hidden');
    strip.innerHTML = '';
    return;
  }

  strip.classList.remove('hidden');
  const mapCenter = state.map && !state.useFallbackMap ? state.map.getCenter() : null;
  const allLines = getFocusedTransitLines().sort((a, b) => {
    if (mapCenter) {
      const ca = a.center || getLineCenterCoord(a);
      const cb = b.center || getLineCenterCoord(b);
      const da = ca ? Math.hypot(ca[1] - mapCenter.lat, ca[0] - mapCenter.lng) : 99;
      const db = cb ? Math.hypot(cb[1] - mapCenter.lat, cb[0] - mapCenter.lng) : 99;
      if (Math.abs(da - db) > 0.15) return da - db;
    }
    return (a.code || '').localeCompare(b.code || '', 'de', { numeric: true });
  });

  strip.innerHTML = allLines
    .slice(0, 28)
    .map((line) => {
      const count = getTransitLineArtworks(line.id).length;
      const active = state.drawerMode === 'TRANSIT' && (state.selectedTransitLineId === line.id || state.selectedTransitLineId === line.alias_seed_id) ? ' active' : '';
      return `
        <button class="spot-pill-card${active}" data-jump-line="${esc(line.id)}">
          <span class="transit-code-badge" style="background:${safeCssColor(line.color)}">${esc(line.code)}</span>
          <div>
            <div class="spot-pill-name">${esc(line.city || line.operator)}</div>
            <div class="spot-pill-meta">${count} ${count === 1 ? 'Bild' : 'Bilder'}</div>
          </div>
        </button>
      `;
    })
    .join('');

  strip.querySelectorAll('[data-jump-line]').forEach((btn) => btn.addEventListener('click', () => openTransitLineDrawer(btn.dataset.jumpLine)));
}

// ==================== OPEN SPOT / TRANSIT / STORE DRAWERS ====================
function openArtworkOnMap(artworkId) {
  const aw = getArtwork(artworkId);
  if (!aw) return;
  if (aw.transit_line_id) openTransitLineDrawer(aw.transit_line_id, aw.id);
  else if (aw.spot_id) openSpotDrawer(aw.spot_id, aw.id);
}

function openSpotDrawer(spotId, artworkId = null) {
  const spot = getSpot(spotId);
  if (!spot) return;
  const spotArtworks = getSpotArtworks(spotId);
  if (spotArtworks.length === 0) {
    toast('Keine sichtbaren Bilder an diesem Ort.');
    return;
  }

  state.drawerMode = 'SPOT';
  state.selectedSpotId = spotId;
  state.selectedTransitLineId = null;
  state.selectedStoreId = null;
  state.selectedHallId = null;
  state.selectedArtworkId =
    artworkId && spotArtworks.some((a) => a.id === artworkId)
      ? artworkId
      : (spotArtworks.find((a) => a.status === 'ACTIVE') || spotArtworks[0]).id;
  state.compareMode = false;
  state.replyingToCommentId = null;

  const switchedFromOtherView = state.activeView !== 'map';
  if (switchedFromOtherView) switchView('map');
  if (state.mapFilters.style === 'Train') {
    state.mapFilters.style = 'ALL';
    renderMapFilters();
  }

  byId('spotDrawer').classList.remove('hidden');
  document.querySelector('.map-container-wrap')?.classList.add('drawer-open');
  updateTransitMapLayers();
  renderMapSpotStrip();
  renderActiveDrawer();

  if (state.map && !state.useFallbackMap) {
    requestAnimationFrame(() => {
      state.map.resize();
      state.map.flyTo({
        center: [spot.lng, spot.lat],
        zoom: Math.max(state.map.getZoom(), 13.4),
        padding: getMapPadding(),
        duration: switchedFromOtherView ? 420 : 620
      });
      renderMapPins();
    });
  } else {
    renderMapPins();
  }
}

function openTransitLineDrawer(lineId, artworkId = null) {
  const line = getTransitLine(lineId);
  if (!line) return;

  const lineArtworks = getTransitLineArtworks(lineId);
  state.drawerMode = 'TRANSIT';
  state.selectedTransitLineId = lineId;
  state.selectedSpotId = null;
  state.selectedStoreId = null;
  state.selectedHallId = null;
  state.selectedArtworkId =
    artworkId && lineArtworks.some((a) => a.id === artworkId)
      ? artworkId
      : (lineArtworks.find((a) => a.status === 'ROLLING') || lineArtworks[0] || {}).id || null;
  state.compareMode = false;
  state.replyingToCommentId = null;

  const switchedFromOtherView = state.activeView !== 'map';
  if (switchedFromOtherView) switchView('map');

  byId('spotDrawer').classList.remove('hidden');
  document.querySelector('.map-container-wrap')?.classList.add('drawer-open');
  updateTransitMapLayers();
  renderMapSpotStrip();
  renderActiveDrawer();

  if (state.map && !state.useFallbackMap) {
    requestAnimationFrame(() => {
      state.map.resize();
      const coords =
        line.multiCoordinates && line.multiCoordinates.length > 0
          ? line.multiCoordinates.flat()
          : line.coordinates || [];
      if (coords.length > 0) {
        const bounds = new window.maplibregl.LngLatBounds();
        coords.forEach((coord) => bounds.extend(coord));
        state.map.fitBounds(bounds, { padding: getMapPadding(), maxZoom: 12.6, minZoom: 11.6, duration: 620 });
      }
      renderMapPins();
    });
  } else {
    renderMapPins();
  }
}

function openStoreDrawer(storeId) {
  const store = getStore(storeId);
  if (!store) return;

  state.drawerMode = 'STORE';
  state.selectedStoreId = storeId;
  state.selectedSpotId = null;
  state.selectedTransitLineId = null;
  state.selectedHallId = null;
  state.selectedArtworkId = null;

  const switchedFromOtherView = state.activeView !== 'map';
  if (switchedFromOtherView) switchView('map');

  byId('spotDrawer').classList.remove('hidden');
  document.querySelector('.map-container-wrap')?.classList.add('drawer-open');
  updateTransitMapLayers();
  renderActiveDrawer();

  if (state.map && !state.useFallbackMap) {
    requestAnimationFrame(() => {
      state.map.resize();
      state.map.flyTo({
        center: [store.lng, store.lat],
        zoom: Math.max(state.map.getZoom(), 14.0),
        padding: getMapPadding(),
        duration: 620
      });
      renderMapPins();
    });
  } else {
    renderMapPins();
  }
}

function openHallDrawer(hallId) {
  const hall = getHall(hallId);
  if (!hall) return;

  state.drawerMode = 'HOF';
  state.selectedHallId = hallId;
  state.selectedStoreId = null;
  state.selectedSpotId = null;
  state.selectedTransitLineId = null;
  state.selectedArtworkId = null;

  const switchedFromOtherView = state.activeView !== 'map';
  if (switchedFromOtherView) switchView('map');

  byId('spotDrawer').classList.remove('hidden');
  document.querySelector('.map-container-wrap')?.classList.add('drawer-open');
  updateTransitMapLayers();
  renderActiveDrawer();

  if (state.map && !state.useFallbackMap) {
    requestAnimationFrame(() => {
      state.map.resize();
      state.map.flyTo({
        center: [hall.lng, hall.lat],
        zoom: Math.max(state.map.getZoom(), 14.0),
        padding: getMapPadding(),
        duration: 620
      });
      renderMapPins();
    });
  } else {
    renderMapPins();
  }
}

function closeSpotDrawer() {
  state.drawerMode = null;
  state.selectedSpotId = null;
  state.selectedTransitLineId = null;
  state.selectedStoreId = null;
  state.selectedHallId = null;
  state.selectedArtworkId = null;
  state.replyingToCommentId = null;
  byId('spotDrawer').classList.add('hidden');
  document.querySelector('.map-container-wrap')?.classList.remove('drawer-open');
  updateTransitMapLayers();
  renderMapPins();
  renderMapSpotStrip();
}

function renderActiveDrawer() {
  if (state.drawerMode === 'TRANSIT') renderTransitDrawerContent();
  else if (state.drawerMode === 'SPOT') renderSpotDrawerContent();
  else if (state.drawerMode === 'STORE') renderStoreDrawerContent();
  else if (state.drawerMode === 'HOF') renderHallDrawerContent();
}

// ==================== HALL OF FAME DRAWER ====================
function renderHallDrawerContent() {
  const hall = getHall(state.selectedHallId);
  if (!hall) return;

  const fullDest = `${hall.name}, ${hall.address}`;
  const mapsDirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullDest)}`;

  // Finde dokumentierte Werke im Umkreis von ca. 350 m dieser Hall
  const nearbyArtworks = state.artworks
    .filter((aw) => {
      if (!aw.spot_id || isArtworkHiddenBySafety(aw)) return false;
      const sp = getSpot(aw.spot_id);
      if (!sp) return false;
      const dLat = (sp.lat - hall.lat) * 111000;
      const dLng = (sp.lng - hall.lng) * 111000 * Math.cos((hall.lat * Math.PI) / 180);
      return Math.hypot(dLat, dLng) <= 350;
    })
    .sort((a, b) => b.captured_at.localeCompare(a.captured_at))
    .slice(0, 8);

  byId('drawerSpotMeta').textContent = `Legale Hall of Fame · ${hall.city}`;
  byId('drawerSpotAddress').textContent = hall.name;

  const container = byId('drawerContent');
  container.innerHTML = `
    <div class="info-box">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <span class="hof-tag-pill">Legale Wand / Hall of Fame</span>
        <span class="subtle-meta">${hall.lat.toFixed(4)}, ${hall.lng.toFixed(4)}</span>
      </div>
      <div style="font-weight:600;margin-top:2px">${esc(hall.address)}</div>
      ${hall.surface ? `<div class="muted">${esc(hall.surface)}</div>` : ''}
      ${hall.description ? `<p class="muted">${esc(hall.description)}</p>` : ''}
    </div>

    <div class="hof-rules-box">
      <strong>Hinweis vor Ort (ohne Gewähr):</strong> ${esc(hall.rules || 'Bitte immer aktuelle Beschilderung & Wandgrenzen vor Ort prüfen und leere Dosen mitnehmen.')}
      <div class="subtle-meta" style="margin-top:6px">Der rechtliche Freigabe-Status kann sich durch Stadt oder Eigentümer jederzeit ändern — SPRAYMAP übernimmt keine Gewähr für die aktuelle Zulässigkeit vor Ort.</div>
    </div>

    <div style="display:flex;flex-direction:column;gap:8px">
      <button type="button" class="btn btn-primary" id="uploadAtHallBtn" style="width:100%">+ Foto an dieser Hall hochladen</button>
      <a href="${esc(mapsDirUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="width:100%;text-decoration:none">
        Route in Google Maps öffnen
      </a>
    </div>

    <div class="timeline-card">
      <div class="timeline-title" style="margin-bottom:8px">Dokumentierte Werke hier (${nearbyArtworks.length})</div>
      ${
        nearbyArtworks.length === 0
          ? `<div class="muted" style="font-size:12.5px">An dieser Hall wurden noch keine Werke hochgeladen — mach den Anfang!</div>`
          : `<div class="timeline-strip">
              ${nearbyArtworks
                .map(
                  (aw) => `
                <button class="timeline-node" data-open-hall-aw="${esc(aw.id)}">
                  <img src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="${esc(aw.title)}" />
                  <div class="timeline-date">${esc(formatDateDE(aw.captured_at))}</div>
                  <div class="timeline-status"><span>${esc(aw.title.slice(0, 14))}</span></div>
                </button>
              `
                )
                .join('')}
            </div>`
      }
    </div>

    <div class="timeline-card">
      <div class="timeline-title" style="margin-bottom:8px">Weitere Halls of Fame</div>
      <div style="display:flex;flex-direction:column;gap:6px">
        ${state.halls
          .filter((h) => h.id !== hall.id)
          .slice(0, 6)
          .map(
            (h) => `
          <button class="safety-list-item" style="cursor:pointer;text-align:left;width:100%;color:var(--text)" data-jump-hall="${esc(h.id)}">
            <div>
              <div style="font-weight:500;font-size:13px">${esc(h.name)}</div>
              <div class="subtle-meta">${esc(h.city)}</div>
            </div>
            <span class="subtle-meta">→</span>
          </button>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="info-box">
      <div style="font-weight:700;font-size:13px">Fehlt eine Hall oder hat sich der Status geändert?</div>
      <p class="muted" style="font-size:12px">Reiche fehlende legale Wände, lokale Shops oder Feature-Ideen über Submit ein — oder melde gesperrte/veraltete Einträge direkt ohne Konto.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm btn-ghost" data-open-store-submit="HOF">+ Submit</button>
        <button type="button" class="btn btn-sm btn-ghost" id="reportHallEntryBtn">${SVG.flag}<span>Statusänderung melden</span></button>
      </div>
    </div>
  `;

  byId('uploadAtHallBtn')?.addEventListener('click', () => openUploadModal({ presetHall: hall }));
  byId('reportHallEntryBtn')?.addEventListener('click', () =>
    openLegalModal('report', { prefillDetails: `Hall of Fame „${hall.name}“ (${hall.city}, ${hall.address}): ` })
  );
  container.querySelectorAll('[data-open-hall-aw]').forEach((btn) => btn.addEventListener('click', () => openArtworkOnMap(btn.dataset.openHallAw)));
  container.querySelectorAll('[data-jump-hall]').forEach((btn) => btn.addEventListener('click', () => openHallDrawer(btn.dataset.jumpHall)));
}

// ==================== STORE DRAWER ====================
function renderStoreDrawerContent() {
  const store = getStore(state.selectedStoreId);
  if (!store) return;

  const fullDest = `${store.name}, ${store.address}`;
  const mapsDirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullDest)}`;
  const mapsPlaceUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullDest)}`;

  byId('drawerSpotMeta').textContent = `Graffiti-Shop · ${store.city}`;
  byId('drawerSpotAddress').textContent = store.name;

  const container = byId('drawerContent');
  container.innerHTML = `
    <div class="info-box">
      <div style="font-weight:600">${esc(store.address)}</div>
      <div class="muted">${esc(store.hours)}</div>
      <p class="muted">${esc(store.description)}</p>
    </div>

    <a href="${esc(mapsDirUrl)}" target="_blank" rel="noopener noreferrer" class="gmaps-route-btn">
      Route in Google Maps öffnen
    </a>

    <a href="${esc(mapsPlaceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost" style="width:100%;text-decoration:none">
      In Google Maps ansehen
    </a>

    <div class="timeline-card">
      <div class="timeline-title" style="margin-bottom:8px">Sortiment</div>
      <div class="tag-row">
        ${store.brands.map((b) => `<span class="pill-tag">${esc(b)}</span>`).join('')}
      </div>
    </div>

    <div class="timeline-card">
      <div class="timeline-title" style="margin-bottom:8px">Weitere Shops</div>
      <div style="display:flex;flex-direction:column;gap:6px">
        ${state.stores
          .filter((s) => s.id !== store.id)
          .slice(0, 6)
          .map(
            (s) => `
          <button class="safety-list-item" style="cursor:pointer;text-align:left;width:100%;color:var(--text)" data-jump-store="${esc(s.id)}">
            <div>
              <div style="font-weight:500;font-size:13px">${esc(s.name)}</div>
              <div class="subtle-meta">${esc(s.city)}</div>
            </div>
            <span class="subtle-meta">→</span>
          </button>
        `
          )
          .join('')}
      </div>
    </div>

    <div class="info-box">
      <div style="font-weight:700;font-size:13px">Fehlt ein Shop, eine Hall oder ein Feature?</div>
      <p class="muted" style="font-size:12px">Reiche lokale Läden, legale Halls oder Feature-Ideen ein — oder melde veraltete Angaben direkt ohne Konto.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm btn-primary" data-open-store-submit="STORE">+ Submit</button>
        <button type="button" class="btn btn-sm btn-ghost" id="reportStoreEntryBtn">${SVG.flag}<span>Eintrag melden</span></button>
      </div>
    </div>
  `;

  byId('reportStoreEntryBtn')?.addEventListener('click', () =>
    openLegalModal('report', { prefillDetails: `Shop-Eintrag „${store.name}“ (${store.city}, ${store.address}): ` })
  );
  container.querySelectorAll('[data-jump-store]').forEach((btn) => btn.addEventListener('click', () => openStoreDrawer(btn.dataset.jumpStore)));
}

// ==================== TRANSIT LINE DRAWER ====================
function renderTransitDrawerContent() {
  const line = getTransitLine(state.selectedTransitLineId);
  if (!line) return;

  const artworks = getTransitLineArtworks(line.id);
  const artwork = artworks.find((a) => a.id === state.selectedArtworkId) || artworks[0] || null;
  if (artwork) state.selectedArtworkId = artwork.id;

  byId('drawerSpotMeta').textContent = `${line.city ? line.city + ' · ' : ''}${line.operator}`;
  byId('drawerSpotAddress').textContent = `${line.code} — ${line.name}`;

  const container = byId('drawerContent');
  const routeBox = `
    <div class="info-box">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <span class="transit-code-badge" style="background:${safeCssColor(line.color)}">${esc(line.code)}</span>
        <span class="subtle-meta">${artworks.length} ${artworks.length === 1 ? 'Bild' : 'Bilder'}</span>
      </div>
      ${line.stations && line.stations.length ? `<div class="station-chips">${line.stations.map((st) => `<span class="station-chip">${esc(st)}</span>`).join('')}</div>` : ''}
    </div>
  `;

  if (!artwork) {
    container.innerHTML = `
      ${routeBox}
      <p class="muted">Auf dieser Linie gibt es noch keine Bilder.</p>
      <button class="btn btn-primary" id="uploadOnLineBtn">Erstes Bild auf ${esc(line.code)} hochladen</button>
    `;
    byId('uploadOnLineBtn').addEventListener('click', () => openUploadModal({ presetTransitLine: line }));
    return;
  }

  container.innerHTML = `
    ${renderArtworkHeroHtml(artwork, null)}
    ${renderPendingApprovalBannerHtml(artwork)}
    ${routeBox}

    <div class="timeline-card">
      <div class="timeline-head">
        <div class="timeline-title">Sichtungen (${artworks.length})</div>
        <button class="text-link" id="openDrawerGalleryBtn">Alle groß ansehen</button>
      </div>
      <div class="timeline-strip">
        ${artworks
          .map(
            (aw) => `
          <button class="timeline-node${aw.id === artwork.id ? ' selected' : ''}" data-select-aw="${esc(aw.id)}">
            <img src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="${esc(aw.title)}" />
            <div class="timeline-date">${esc(formatDateDE(aw.captured_at))}</div>
            <div class="timeline-status">
              <span class="dot-sm dot-${safeStatusClass(aw.status)}"></span>
              <span>${esc(statusLabel(aw.status))}</span>
            </div>
          </button>
        `
          )
          .join('')}
      </div>
      <div class="timeline-actions">
        <button class="btn btn-sm btn-ghost" id="uploadOnLineBtn">Bild hinzufügen</button>
        ${
          artwork.status === 'ROLLING'
            ? `<button class="btn btn-sm btn-danger" id="requestBuffedBtn">Als gebufft melden</button>`
            : `<button class="btn btn-sm btn-ghost" id="requestRollingBtn">Als rollend melden</button>`
        }
      </div>
    </div>

    ${
      artwork.train_meta
        ? `<div class="entity-split">
            <div class="entity-box">
              <div class="entity-label">Zug & Format</div>
              <div style="font-weight:600;font-size:13px">${esc(artwork.train_meta.rolling_stock)}</div>
              <span class="subtle-tag">${esc(artwork.train_meta.format)}</span>
            </div>
            <div class="entity-box">
              <div class="entity-label">Gesehen bei</div>
              <div style="font-weight:600;font-size:13px">${esc(artwork.train_meta.sighting_station)}</div>
              <span class="subtle-tag">Linie ${esc(line.code)}</span>
            </div>
          </div>`
        : ''
    }

    ${renderArtworkDetailsAndSocialHtml(artwork)}
  `;

  wireCommonDrawerHandlers(container, artwork, artworks);
  byId('uploadOnLineBtn')?.addEventListener('click', () => openUploadModal({ presetTransitLine: line }));
  byId('requestBuffedBtn')?.addEventListener('click', () => openStatusConfirmModal(artwork, 'BUFFED'));
  byId('requestRollingBtn')?.addEventListener('click', () => openStatusConfirmModal(artwork, 'ROLLING'));
}

// ==================== SPOT DRAWER ====================
function renderSpotDrawerContent() {
  const spot = getSpot(state.selectedSpotId);
  if (!spot) return;

  const spotArtworks = getSpotArtworks(spot.id);
  const artwork = spotArtworks.find((a) => a.id === state.selectedArtworkId) || spotArtworks[0];
  if (!artwork) return;
  state.selectedArtworkId = artwork.id;

  const currentIdx = spotArtworks.findIndex((a) => a.id === artwork.id);
  const compareTarget = spotArtworks.length > 1 ? spotArtworks[currentIdx + 1] || spotArtworks[0] : null;

  byId('drawerSpotMeta').textContent = spot.district;
  byId('drawerSpotAddress').textContent = spot.address_label;

  const container = byId('drawerContent');
  container.innerHTML = `
    ${renderArtworkHeroHtml(artwork, compareTarget)}
    ${renderPendingApprovalBannerHtml(artwork)}

    <div class="timeline-card">
      <div class="timeline-head">
        <div class="timeline-title">Wand-Historie (${spotArtworks.length})</div>
        <div style="display:flex;gap:10px;align-items:center">
          ${compareTarget ? `<button class="text-link" id="toggleCompareBtn">${state.compareMode ? 'Vergleich beenden' : 'Vorher/Nachher'}</button>` : ''}
          <button class="text-link" id="openDrawerGalleryBtn">Großansicht</button>
        </div>
      </div>

      <div class="timeline-strip">
        ${spotArtworks
          .map(
            (aw) => `
          <button class="timeline-node${aw.id === artwork.id ? ' selected' : ''}" data-select-aw="${esc(aw.id)}">
            <img src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="${esc(aw.title)}" />
            <div class="timeline-date">${esc(formatDateDE(aw.captured_at))}</div>
            <div class="timeline-status">
              <span class="dot-sm dot-${safeStatusClass(aw.status)}"></span>
              <span>${esc(statusLabel(aw.status))}</span>
            </div>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="timeline-actions">
        <button class="btn btn-sm btn-ghost" id="uploadSuccessorBtn">Foto an dieser Wand hinzufügen</button>
        ${
          artwork.status === 'ACTIVE'
            ? `<button class="btn btn-sm btn-danger" id="requestOverpaintedBtn">Als übermalt melden</button>`
            : `<button class="btn btn-sm btn-ghost" id="requestActiveBtn">Als aktiv melden</button>`
        }
      </div>
    </div>

    ${renderArtworkDetailsAndSocialHtml(artwork)}
  `;

  wireCommonDrawerHandlers(container, artwork, spotArtworks);

  byId('toggleCompareBtn')?.addEventListener('click', () => {
    state.compareMode = !state.compareMode;
    renderActiveDrawer();
  });

  const compareInput = byId('compareRangeInput');
  if (compareInput) {
    compareInput.addEventListener('input', (e) => {
      state.comparePercent = Number(e.target.value);
      byId('compareAfterLayer').style.clipPath = `inset(0 ${100 - state.comparePercent}% 0 0)`;
      byId('compareHandle').style.left = `${state.comparePercent}%`;
    });
  }

  byId('uploadSuccessorBtn')?.addEventListener('click', () => openUploadModal({ presetSpot: spot }));
  byId('requestOverpaintedBtn')?.addEventListener('click', () => openStatusConfirmModal(artwork, 'OVERPAINTED'));
  byId('requestActiveBtn')?.addEventListener('click', () => openStatusConfirmModal(artwork, 'ACTIVE'));
}

function renderArtworkHeroHtml(artwork, compareTarget) {
  return `
    <div class="hero-stage${!state.compareMode ? ' clickable-hero' : ''}" id="heroStage">
      ${
        state.compareMode && compareTarget
          ? `
        <div class="compare-wrap">
          <img src="${esc(safeMediaUrl(compareTarget.image_url))}" alt="Vorher" />
          <div class="compare-after-layer" id="compareAfterLayer" style="clip-path: inset(0 ${100 - state.comparePercent}% 0 0)">
            <img src="${esc(safeMediaUrl(artwork.image_url))}" alt="Nachher" />
          </div>
          <div class="compare-handle" id="compareHandle" style="left:${state.comparePercent}%">
            <div class="compare-knob">↔</div>
          </div>
          <input type="range" min="5" max="95" value="${state.comparePercent}" class="compare-range" id="compareRangeInput" />
          <span class="compare-label-left">${esc(formatDateDE(artwork.captured_at))}</span>
          <span class="compare-label-right">${esc(formatDateDE(compareTarget.captured_at))}</span>
        </div>
      `
          : `
        <img src="${esc(safeMediaUrl(artwork.image_url))}" alt="${esc(artwork.title)}" id="heroClickableImg" fetchpriority="high" decoding="async" />
        <div class="hero-badges-top">
          <span class="status-badge status-${safeStatusClass(artwork.status)}">${esc(statusLabel(artwork.status))}</span>
        </div>
        <button type="button" class="hero-expand-btn" id="heroExpandBtn">Großansicht</button>
      `
      }
    </div>
  `;
}

function renderPendingApprovalBannerHtml(artwork) {
  const pending = getPendingRequestsForArtwork(artwork.id);
  if (pending.length === 0) return '';
  const sr = pending[0];
  const requester = getUser(sr.requester_id);
  const isUploader = Boolean(artwork.is_mine || (state.activeUserId && artwork.uploader_id === state.activeUserId));

  return `
    <div class="approval-banner">
      <div>
        <strong>Vorgeschlagene Änderung: ${esc(statusLabel(sr.proposed_status))}</strong>
        <div class="muted" style="margin-top:2px;font-size:12px">
          ${requester ? `<button type="button" class="mention-link" data-open-profile="${esc(requester.id)}">@${esc(requester.username)}</button>` : '@nutzer'}: „${esc(sr.reason)}“
        </div>
      </div>
      ${
        isUploader
          ? `<div class="approval-actions">
              <button class="btn btn-sm btn-primary" data-resolve-req="${esc(sr.id)}" data-resolve-act="APPROVE">Bestätigen</button>
              <button class="btn btn-sm btn-danger" data-resolve-req="${esc(sr.id)}" data-resolve-act="REJECT">Ablehnen</button>
            </div>`
          : `<div class="subtle-meta">Wartet auf Bestätigung durch den Uploader.</div>`
      }
    </div>
  `;
}

function renderArtworkDetailsAndSocialHtml(artwork) {
  const artist = getArtist(artwork.artist_id);
  const uploader = getUser(artwork.uploader_id);
  const myRating = state.ratings.find((r) => r.user_id === state.activeUserId && r.artwork_id === artwork.id);
  const savedRec = getSavedRecord(artwork.id);
  const awComments = state.comments.filter((c) => c.artwork_id === artwork.id && !isUserBlocked(c.user_id));
  const topComments = awComments.filter((c) => !c.parent_comment_id);

  return `
    <div>
      <div class="artwork-title-row">
        <h3>${esc(artwork.title)}</h3>
        <span class="subtle-meta">${esc(formatDateDE(artwork.captured_at))}</span>
      </div>
      ${artwork.description ? `<p class="muted" style="margin-top:6px">${linkifyUserMentionsHtml(artwork.description)}</p>` : ''}
      <div class="tag-row" style="margin-top:10px">
        <button class="pill-tag" data-filter-style="${esc(artwork.style)}">${esc(artwork.style)}</button>
        <button class="pill-tag" data-filter-surface="${esc(artwork.surface)}">${esc(artwork.surface)}</button>
        ${(artwork.tags || []).map((t) => `<button class="pill-tag" data-filter-tag="${esc(t)}">#${esc(t)}</button>`).join('')}
      </div>
    </div>

    <div class="entity-split">
      <div class="entity-box">
        <div class="entity-label">Künstler / Crew</div>
        ${
          artist
            ? `
          <button class="entity-link" data-filter-artist="${esc(artist.id)}">${esc(artist.name)}</button>
          <div>
            ${
              artist.linked_user_id && !isUserBlocked(artist.linked_user_id)
                ? `<button class="text-link" style="font-size:11px;margin-top:2px" data-open-profile="${esc(artist.linked_user_id)}">Profil ansehen</button>`
                : `<span class="subtle-tag">${artist.crew ? esc(artist.crew) : 'Ohne Account'}</span>`
            }
          </div>
        `
            : `<span class="muted">Unbekannt</span>`
        }
      </div>
      <div class="entity-box">
        <div class="entity-label">Hochgeladen von</div>
        ${
          artwork.anonymous_upload
            ? `<div style="font-weight:500;font-size:13px">Anonym</div>`
            : uploader
            ? `
          <div class="drawer-uploader-row">
            <button class="entity-link" data-open-profile="${esc(uploader.id)}">
              ${avatarHtml(uploader, 'sm')}
              <span>@${esc(uploader.username)}</span>
            </button>
            ${followButtonHtml(uploader.id)}
          </div>
          <div><span class="subtle-tag">${isOwnArtwork(artwork, uploader.id) ? 'Eigenes Werk' : 'Fotografiert'} · ${getFollowerCount(uploader.id)} Follower</span></div>
        `
            : ''
        }
      </div>
    </div>

    <div class="social-bar">
      <div class="rating-control" data-rating-artwork="${esc(artwork.id)}">
        <div class="star-group" id="drawerStars" role="radiogroup" aria-label="Werk bewerten">
          ${[1, 2, 3, 4, 5]
            .map((n) => {
              const activeVal = myRating ? myRating.score : Math.round(artwork.rating_avg);
              const isFilled = activeVal >= n;
              const isMine = Boolean(myRating && myRating.score >= n);
              const checked = Boolean(myRating && myRating.score === n);
              return `<button type="button" class="star-btn${isFilled ? ' filled' : ''}${isMine ? ' mine' : ''}" data-rate="${n}" style="--star-i:${n}" role="radio" aria-checked="${checked ? 'true' : 'false'}" aria-label="${n} von 5 Sternen"><span class="star-glyph" aria-hidden="true">★</span></button>`;
            })
            .join('')}
        </div>
        <div class="rating-summary" id="drawerRatingSummary">
          <strong>${artwork.rating_avg > 0 ? artwork.rating_avg.toFixed(1) : '–'}</strong>
          <span>(${artwork.rating_count})</span>
          ${myRating ? `<span class="rating-mine-tag">Du: ${myRating.score}★</span>` : ''}
        </div>
      </div>
      <div class="social-actions">
        <button class="btn btn-sm btn-ghost btn-save${savedRec ? ' saved' : ''}" id="saveArtworkBtn">
          ${savedRec ? SVG.bookmarkFilled : SVG.bookmark}
          <span>${savedRec ? esc(savedRec.list_name) : 'Speichern'}</span>
        </button>
        <button class="btn btn-sm btn-ghost" id="shareArtworkBtn">${SVG.share}<span>Teilen</span></button>
        ${
          isModeratorUser()
            ? `<button class="btn btn-sm btn-ghost" id="adminEditArtworkBtn" aria-label="Werk bearbeiten">${SVG.edit}<span>Bearbeiten</span></button>`
            : ''
        }
        ${
          artwork.is_mine || (state.activeUserId && artwork.uploader_id === state.activeUserId) || isModeratorUser()
            ? `<button class="btn btn-sm btn-danger" id="deleteArtworkBtn" aria-label="Werk löschen">${
                isModeratorUser() && !artwork.is_mine && artwork.uploader_id !== state.activeUserId ? 'Mod: Entfernen' : 'Löschen'
              }</button>`
            : ''
        }
        ${
          !(artwork.is_mine || (state.activeUserId && artwork.uploader_id === state.activeUserId))
            ? `<button class="btn btn-sm btn-ghost" id="reportArtworkBtn" title="Inhalt melden (auch ohne Konto)" aria-label="Inhalt melden">${SVG.flag}</button>`
            : ''
        }
      </div>
    </div>

    <div class="comments-section">
      <h4 style="font-size:14px">Kommentare (${awComments.length})</h4>
      ${
        artwork.comments_disabled
          ? `<div class="muted-placeholder">Kommentare sind für dieses Bild deaktiviert.</div>`
          : `
        <form id="newCommentForm" class="comment-form">
          <input type="text" id="newCommentInput" class="input-dark" placeholder="${
            isSignedIn() ? (state.replyingToCommentId ? 'Antwort schreiben…' : 'Kommentar schreiben…') : 'Zum Kommentieren anmelden…'
          }" required />
          <button type="submit" class="btn btn-sm btn-primary">Senden</button>
        </form>
        ${
          state.replyingToCommentId
            ? `<div style="display:flex;justify-content:space-between;font-size:12px" class="muted">
                <span>Antwort auf Kommentar</span>
                <button type="button" class="text-link" id="cancelReplyBtn">Abbrechen</button>
              </div>`
            : ''
        }
        ${topComments.length === 0 ? `<p class="muted">Noch keine Kommentare.</p>` : topComments.map((c) => renderCommentThread(c, awComments)).join('')}
      `
      }
    </div>
  `;
}

function wireCommonDrawerHandlers(container, artwork, galleryList) {
  const openCurrentInLightbox = () => {
    const idx = Math.max(0, galleryList.findIndex((a) => a.id === artwork.id));
    openLightbox(galleryList, idx);
  };
  byId('heroClickableImg')?.addEventListener('click', openCurrentInLightbox);
  byId('heroExpandBtn')?.addEventListener('click', openCurrentInLightbox);
  byId('openDrawerGalleryBtn')?.addEventListener('click', openCurrentInLightbox);

  container.querySelectorAll('[data-select-aw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedArtworkId = btn.dataset.selectAw;
      state.compareMode = false;
      state.replyingToCommentId = null;
      renderActiveDrawer();
    });
  });

  container.querySelectorAll('[data-resolve-req]').forEach((btn) => btn.addEventListener('click', () => resolveStatusRequest(btn.dataset.resolveReq, btn.dataset.resolveAct)));
  wireRatingStars(container, artwork);

  byId('saveArtworkBtn')?.addEventListener('click', () => openSaveListModal(artwork.id));
  byId('shareArtworkBtn')?.addEventListener('click', () => openShareModal(artwork.id));
  byId('reportArtworkBtn')?.addEventListener('click', () => openReportModal({ type: 'ARTWORK', artworkId: artwork.id }));
  byId('adminEditArtworkBtn')?.addEventListener('click', () => openAdminEditArtworkModal(artwork));
  byId('deleteArtworkBtn')?.addEventListener('click', () => confirmDeleteArtwork(artwork));

  container.querySelectorAll('[data-filter-style]').forEach((el) => el.addEventListener('click', () => jumpToExploreFilter({ style: el.dataset.filterStyle })));
  container.querySelectorAll('[data-filter-surface]').forEach((el) => el.addEventListener('click', () => jumpToExploreFilter({ surface: el.dataset.filterSurface })));
  container.querySelectorAll('[data-filter-tag]').forEach((el) => el.addEventListener('click', () => jumpToExploreFilter({ tag: el.dataset.filterTag })));
  container.querySelectorAll('[data-filter-artist]').forEach((el) => el.addEventListener('click', () => jumpToExploreFilter({ artistId: el.dataset.filterArtist })));

  container.querySelectorAll('[data-mute-user]').forEach((btn) => btn.addEventListener('click', () => muteUser(btn.dataset.muteUser)));
  container.querySelectorAll('[data-unmute-user]').forEach((btn) => btn.addEventListener('click', () => unmuteUser(btn.dataset.unmuteUser)));
  container.querySelectorAll('[data-block-user]').forEach((btn) => btn.addEventListener('click', () => confirmBlockUser(btn.dataset.blockUser)));
  container.querySelectorAll('[data-report-comment]').forEach((btn) =>
    btn.addEventListener('click', () => openReportModal({ type: 'COMMENT', commentId: btn.dataset.reportComment, artworkId: artwork.id }))
  );
  container.querySelectorAll('[data-delete-comment]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      try {
        const res = await api(`/api/comments/${encodeURIComponent(btn.dataset.deleteComment)}`, { method: 'DELETE' });
        applyBootstrap(res.state);
        toast('Kommentar entfernt.');
      } catch (err) { toast(err.message, true); }
    })
  );

  container.querySelectorAll('[data-reply-to]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.replyingToCommentId = btn.dataset.replyTo;
      renderActiveDrawer();
      byId('newCommentInput')?.focus();
    });
  });

  byId('cancelReplyBtn')?.addEventListener('click', () => {
    state.replyingToCommentId = null;
    renderActiveDrawer();
  });

  byId('newCommentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireSignedIn('Melde dich an, um Kommentare zu schreiben.')) return;
    const input = byId('newCommentInput');
    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    const content = input.value.trim();
    if (!content) return;
    if (submitBtn) submitBtn.disabled = true;
    try {
      const res = await api(`/api/artworks/${encodeURIComponent(artwork.id)}/comments`, {
        method: 'POST',
        body: JSON.stringify({ parent_comment_id: state.replyingToCommentId, content })
      });
      state.replyingToCommentId = null;
      applyBootstrap(res.state);
    } catch (err) {
      toast(err.message, true);
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

// ==================== SAVED LISTS ====================
function getExistingSavedListNames() {
  const defaults = ['Favoriten', 'Inspiration', 'Trains'];
  const custom = state.savedArtworks.map((s) => s.list_name).filter(Boolean);
  return [...new Set([...defaults, ...custom])];
}

function openSaveListModal(artworkId) {
  if (!requireSignedIn('Melde dich an, um Bilder in eigenen Listen zu speichern.')) return;
  const aw = getArtwork(artworkId);
  if (!aw) return;
  const currentSave = getSavedRecord(artworkId);
  const lists = getExistingSavedListNames();

  const body = byId('saveListBody');
  body.innerHTML = `
    <div class="shared-artwork-card" style="cursor:default;margin-bottom:14px">
      <img src="${esc(aw.thumbnail_url)}" alt="" />
      <div class="shared-aw-info">
        <div class="shared-aw-title">${esc(aw.title)}</div>
        <div class="shared-aw-sub">${currentSave ? `Gespeichert in „${esc(currentSave.list_name)}“` : 'Liste zum Speichern wählen'}</div>
      </div>
    </div>

    <div class="option-menu-list" style="margin-bottom:12px">
      ${lists
        .map((name) => {
          const isCur = currentSave && currentSave.list_name === name;
          return `
          <button class="option-menu-btn" data-save-to-list="${esc(name)}" style="${isCur ? 'border-color:var(--accent)' : ''}">
            <span>${esc(name)}</span>
            <span class="subtle-meta">${isCur ? 'Ausgewählt' : 'Speichern'}</span>
          </button>
        `;
        })
        .join('')}
    </div>

    <form id="customSaveListForm" style="display:flex;gap:8px;margin-bottom:10px">
      <input type="text" id="customSaveListName" class="input-dark" placeholder="Neue Liste erstellen…" />
      <button type="submit" class="btn btn-sm btn-primary">Anlegen</button>
    </form>

    ${currentSave ? `<button type="button" class="btn btn-sm btn-danger" style="width:100%" id="removeSavedBtn">Nicht mehr speichern</button>` : ''}
  `;

  body.querySelectorAll('[data-save-to-list]').forEach((btn) => btn.addEventListener('click', () => saveArtworkToList(artworkId, btn.dataset.saveToList, false)));
  byId('customSaveListForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = byId('customSaveListName').value.trim();
    if (val) saveArtworkToList(artworkId, val, false);
  });
  byId('removeSavedBtn')?.addEventListener('click', () => saveArtworkToList(artworkId, currentSave.list_name, true));

  byId('saveListModal').classList.remove('hidden');
}

async function saveArtworkToList(artworkId, listName, remove = false) {
  try {
    const res = await api('/api/saves/toggle', {
      method: 'POST',
      body: JSON.stringify({ artwork_id: artworkId, list_name: listName, force_save: !remove, remove })
    });
    byId('saveListModal').classList.add('hidden');
    applyBootstrap(res.state);
    toast(res.saved ? `In „${res.list_name}“ gespeichert` : 'Aus gespeicherten Bildern entfernt');
  } catch (err) {
    toast(err.message, true);
  }
}

// ==================== FULLSCREEN LIGHTBOX (WITH MOBILE SWIPE!) ====================
function openLightbox(items, startIndex = 0) {
  if (!items || items.length === 0) return;
  state.lightbox = { open: true, items, index: Math.max(0, Math.min(startIndex, items.length - 1)) };
  byId('lightboxModal').classList.remove('hidden');
  renderLightbox();
}

function closeLightbox() {
  state.lightbox.open = false;
  byId('lightboxModal').classList.add('hidden');
}

function stepLightbox(delta) {
  if (!state.lightbox.open || state.lightbox.items.length === 0) return;
  const len = state.lightbox.items.length;
  state.lightbox.index = (state.lightbox.index + delta + len) % len;
  renderLightbox();
}

function renderLightbox() {
  const { items, index } = state.lightbox;
  const aw = items[index];
  if (!aw) return;
  const spot = aw.spot_id ? getSpot(aw.spot_id) : null;
  const line = aw.transit_line_id ? getTransitLine(aw.transit_line_id) : null;
  const artist = getArtist(aw.artist_id);
  const savedRec = getSavedRecord(aw.id);

  byId('lightboxCounter').textContent = `${index + 1} / ${items.length}`;
  byId('lightboxTitle').textContent = aw.title;
  byId('lightboxImg').src = safeMediaUrl(aw.image_url);

  byId('lightboxPrevBtn').classList.toggle('hidden', items.length <= 1);
  byId('lightboxNextBtn').classList.toggle('hidden', items.length <= 1);

  byId('lightboxCaption').innerHTML = `
    <span class="status-badge status-${safeStatusClass(aw.status)}">${esc(statusLabel(aw.status))}</span>
    ${artist ? `<span>${esc(artist.name)}</span>` : ''}
    <span>${esc(line ? `${line.city ? line.city + ' ' : ''}${line.code}` : spot ? spot.address_label : '')}</span>
    <span>${esc(formatDateDE(aw.captured_at))}</span>
    <button type="button" class="btn btn-sm btn-ghost btn-save${savedRec ? ' saved' : ''}" id="lightboxSaveBtn">
      ${savedRec ? SVG.bookmarkFilled : SVG.bookmark}
      <span>${savedRec ? esc(savedRec.list_name) : 'Speichern'}</span>
    </button>
  `;
  byId('lightboxSaveBtn').addEventListener('click', () => openSaveListModal(aw.id));

  const thumbs = byId('lightboxThumbs');
  thumbs.innerHTML = items
    .map((item, i) => `<button class="lightbox-thumb${i === index ? ' active' : ''}" data-lb-idx="${i}"><img src="${esc(safeMediaUrl(item.thumbnail_url))}" alt="" /></button>`)
    .join('');
  thumbs.querySelectorAll('[data-lb-idx]').forEach((btn) => btn.addEventListener('click', () => { state.lightbox.index = Number(btn.dataset.lbIdx); renderLightbox(); }));
}

// ==================== CONFIRMATION & APPROVALS ====================
function openStatusConfirmModal(artwork, newStatus) {
  if (!requireSignedIn('Melde dich an, um den Status eines Werks zu aktualisieren.')) return;
  const isUploader = Boolean(artwork.is_mine || (state.activeUserId && artwork.uploader_id === state.activeUserId));
  byId('confirmTitle').textContent = isUploader
    ? `Status auf „${statusLabel(newStatus)}“ setzen?`
    : `Änderung auf „${statusLabel(newStatus)}“ vorschlagen?`;

  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:14px">
      ${
        isUploader
          ? `Bitte bestätige, dass „${esc(artwork.title)}“ jetzt den Status „${esc(statusLabel(newStatus))}“ erhalten soll.`
          : `Der ursprüngliche Uploader muss diese Änderung erst bestätigen, bevor der Status geändert wird.`
      }
    </p>
    <form id="confirmStatusForm" style="display:flex;flex-direction:column;gap:12px">
      <div>
        <label class="mini-label">Kurze Begründung ${isUploader ? '(optional)' : '*'}</label>
        <input type="text" id="confirmStatusReason" class="input-dark" placeholder="z. B. Heute vor Ort gesehen…" ${isUploader ? '' : 'required'} />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary">${isUploader ? 'Bestätigen' : 'Vorschlag senden'}</button>
      </div>
    </form>
  `;

  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('confirmStatusForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api(`/api/artworks/${encodeURIComponent(artwork.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus, reason: byId('confirmStatusReason').value.trim() })
      });
      byId('confirmModal').classList.add('hidden');
      applyBootstrap(res.state);
      toast(res.pending_approval ? 'Vorschlag gesendet — wartet auf Bestätigung.' : `Status auf „${statusLabel(newStatus)}“ geändert.`);
    } catch (err) {
      toast(err.message, true);
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

async function resolveStatusRequest(reqId, action) {
  if (!requireSignedIn()) return;
  try {
    const res = await api(`/api/status-requests/${encodeURIComponent(reqId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ action })
    });
    applyBootstrap(res.state);
    toast(action === 'APPROVE' ? 'Änderung bestätigt.' : 'Vorschlag abgelehnt.');
  } catch (err) {
    toast(err.message, true);
  }
}

function confirmDeleteArtwork(artwork) {
  if (!requireSignedIn()) return;
  byId('confirmTitle').textContent = 'Beitrag endgültig löschen?';
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:16px">
      „${esc(artwork.title)}“ inklusive Bilddatei, aller Kommentare und Bewertungen wird dauerhaft entfernt.
    </p>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
      <button type="button" class="btn btn-danger" id="executeDeleteAwBtn">Löschen</button>
    </div>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('executeDeleteAwBtn').addEventListener('click', async () => {
    byId('confirmModal').classList.add('hidden');
    try {
      const res = await api(`/api/artworks/${encodeURIComponent(artwork.id)}`, { method: 'DELETE' });
      closeSpotDrawer();
      applyBootstrap(res.state);
      toast('Beitrag gelöscht.');
    } catch (err) {
      toast(err.message, true);
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

function confirmBlockUser(targetUserId) {
  if (!requireSignedIn('Melde dich an, um Nutzer zu blockieren.')) return;
  const u = getUser(targetUserId);
  byId('confirmTitle').textContent = `@${u ? u.username : 'Nutzer'} blockieren?`;
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:16px">
      Beiträge, Kommentare und Nachrichten zwischen dir und @${esc(u ? u.username : 'nutzer')} werden gegenseitig gesperrt.
    </p>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
      <button type="button" class="btn btn-danger" id="executeBlockConfirmBtn">Blockieren</button>
    </div>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('executeBlockConfirmBtn').addEventListener('click', async () => {
    byId('confirmModal').classList.add('hidden');
    await blockUser(targetUserId);
  });
  byId('confirmModal').classList.remove('hidden');
}

function confirmDeleteConversation(convId, label, { isGroup = false, mode = 'auto' } = {}) {
  if (!requireSignedIn()) return;
  const isLeave = isGroup && mode === 'leave';
  const isGroupDeleteAll = isGroup && mode === 'delete_all';
  byId('confirmTitle').textContent = isLeave
    ? `Gruppe „${label}“ verlassen?`
    : isGroupDeleteAll
      ? `Gruppe „${label}“ endgültig löschen?`
      : `Chat mit @${label} endgültig löschen?`;
  const desc = isLeave
    ? 'Du wirst aus der Gruppe entfernt und erhältst keine neuen Nachrichten mehr. Wenn kein Mitglied mehr übrig ist, wird die Gruppe komplett gelöscht.'
    : isGroupDeleteAll
      ? 'Die gesamte Gruppe inklusive aller Nachrichten wird dauerhaft aus der Datenbank gelöscht und kann nicht wiederhergestellt werden.'
      : 'Der gesamte Chatverlauf inklusive aller Nachrichten wird endgültig gelöscht. Wenn du später erneut mit dieser Person schreibst, startet ein komplett leerer Chat.';

  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:16px">${desc}</p>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
      <button type="button" class="btn btn-danger" id="executeDeleteChatBtn">${isLeave ? 'Gruppe verlassen' : 'Endgültig löschen'}</button>
    </div>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('executeDeleteChatBtn').addEventListener('click', async () => {
    byId('confirmModal').classList.add('hidden');
    try {
      const res = await api('/api/conversations/delete', {
        method: 'POST',
        body: JSON.stringify({ conversation_id: convId, mode })
      });
      state.activeConversationId = null;
      state.draftChatRecipientId = null;
      state.mobileThreadOpen = false;
      state.dmInfoOpen = false;
      applyBootstrap(res.state);
      toast(isLeave ? 'Gruppe verlassen.' : isGroupDeleteAll ? 'Gruppe endgültig gelöscht.' : 'Chat endgültig gelöscht.');
    } catch (err) {
      toast(err.message, true);
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

function confirmDeleteMessage(msg) {
  if (!requireSignedIn() || !msg) return;
  byId('confirmTitle').textContent = 'Nachricht löschen?';
  const dec = getDecryptedMessageState(msg);
  const shown = msg.is_encrypted
    ? dec.text
      ? dec.text
      : 'Verschlüsselte Nachricht'
    : msg.body || '';
  const preview = shown ? `„${esc(shown.slice(0, 120))}${shown.length > 120 ? '…' : ''}“` : 'Geteilter Beitrag';
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:16px">Diese Nachricht wird endgültig für alle Chat-Teilnehmer gelöscht:<br/><strong>${preview}</strong></p>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
      <button type="button" class="btn btn-danger" id="executeDeleteMsgBtn">Löschen</button>
    </div>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('executeDeleteMsgBtn').addEventListener('click', async () => {
    byId('confirmModal').classList.add('hidden');
    try {
      const res = await api(`/api/messages/${encodeURIComponent(msg.id)}`, { method: 'DELETE' });
      applyBootstrap(res.state);
      toast('Nachricht gelöscht.');
    } catch (err) {
      toast(err.message, true);
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

function renderCommentThread(comment, allComments) {
  const author = getUser(comment.user_id);
  const replies = allComments.filter((c) => c.parent_comment_id === comment.id);
  const isMe = comment.user_id === state.activeUserId;

  if (isUserMuted(comment.user_id)) {
    return `
      <div class="muted-placeholder">
        <span>Kommentar von @${esc(author ? author.username : 'nutzer')} ausgeblendet</span>
        <button type="button" class="text-link" data-unmute-user="${esc(comment.user_id)}">Aufheben</button>
      </div>
    `;
  }

  return `
    <div class="comment-item">
      <div class="comment-meta">
        <button class="comment-author" data-open-profile="${esc(comment.user_id)}">
          ${avatarHtml(author, 'sm')}
          <span>@${esc(author ? author.username : 'nutzer')}</span>
        </button>
        <span class="subtle-meta">${formatDateDE(comment.created_at)}</span>
      </div>
      <p class="comment-body">${linkifyUserMentionsHtml(comment.content)}</p>
      <div class="comment-footer">
        <button type="button" class="text-link" data-reply-to="${esc(comment.id)}">Antworten</button>
        <span class="comment-safety-actions">
          ${
            !isMe && isSignedIn()
              ? `<button type="button" class="comment-safety-btn" data-mute-user="${esc(comment.user_id)}">Stumm</button>
                 <button type="button" class="comment-safety-btn" data-block-user="${esc(comment.user_id)}">Blockieren</button>`
              : ''
          }
          ${
            !isMe
              ? `<button type="button" class="comment-safety-btn" data-report-comment="${esc(comment.id)}">Melden</button>`
              : ''
          }
          ${
            isMe || isModeratorUser()
              ? `<button type="button" class="comment-safety-btn" style="color:var(--red)" data-delete-comment="${esc(comment.id)}">${isModeratorUser() && !isMe ? 'Mod: Löschen' : 'Löschen'}</button>`
              : ''
          }
        </span>
      </div>
      ${replies
        .map((r) => {
          const rAuthor = getUser(r.user_id);
          const rIsMe = r.user_id === state.activeUserId;
          if (isUserMuted(r.user_id)) return `<div class="muted-placeholder" style="margin-left:18px;margin-top:8px">Antwort ausgeblendet</div>`;
          return `
          <div class="comment-item comment-reply">
            <div class="comment-meta">
              <button class="comment-author" data-open-profile="${esc(r.user_id)}">
                ${avatarHtml(rAuthor, 'sm')}
                <span>@${esc(rAuthor ? rAuthor.username : 'nutzer')}</span>
              </button>
              <span class="subtle-meta">${formatDateDE(r.created_at)}</span>
            </div>
            <p class="comment-body">${linkifyUserMentionsHtml(r.content)}</p>
            <div class="comment-footer" style="margin-top:4px">
              <span class="comment-safety-actions">
                ${!rIsMe ? `<button type="button" class="comment-safety-btn" data-report-comment="${esc(r.id)}">Melden</button>` : ''}
                ${rIsMe || isModeratorUser() ? `<button type="button" class="comment-safety-btn" style="color:var(--red)" data-delete-comment="${esc(r.id)}">Löschen</button>` : ''}
              </span>
            </div>
          </div>
        `;
        })
        .join('')}
    </div>
  `;
}

const RATING_LABELS = { 1: '1/5', 2: '2/5', 3: '3/5', 4: '4/5', 5: '5/5' };
const ratingRequestSeq = new Map();

function syncRatingWidgetDom(artworkId, { animateUpTo = 0, saving = false } = {}) {
  const aw = getArtwork(artworkId);
  if (!aw) return;
  const myRating = state.activeUserId
    ? state.ratings.find((r) => r.artwork_id === artworkId && r.user_id === state.activeUserId)
    : null;
  const control = document.querySelector(`.rating-control[data-rating-artwork="${CSS.escape(artworkId)}"]`);
  if (control) {
    const activeVal = myRating ? myRating.score : Math.round(aw.rating_avg || 0);
    const stars = control.querySelectorAll('.star-btn[data-rate]');
    stars.forEach((btn) => {
      const n = Number(btn.dataset.rate);
      btn.classList.remove('preview', 'preview-tip', 'preview-dim', 'pop');
      btn.classList.toggle('filled', activeVal >= n);
      btn.classList.toggle('mine', Boolean(myRating && myRating.score >= n));
      btn.setAttribute('aria-checked', myRating && myRating.score === n ? 'true' : 'false');
    });
    if (animateUpTo > 0) {
      // Genau ein einziger Reflow für alle 5 Sterne statt 5x Layout-Thrash
      void control.offsetWidth;
      stars.forEach((btn) => {
        if (Number(btn.dataset.rate) <= animateUpTo) btn.classList.add('pop');
      });
    }
    const summary = control.querySelector('.rating-summary');
    if (summary) {
      summary.classList.remove('is-preview');
      summary.classList.toggle('saving', saving);
      summary.innerHTML = `
        <strong>${aw.rating_avg > 0 ? aw.rating_avg.toFixed(1) : '–'}</strong>
        <span>(${aw.rating_count})</span>
        ${myRating ? `<span class="rating-mine-tag">Du: ${myRating.score}★</span>` : ''}
      `;
    }
  }
  document.querySelectorAll(`[data-card-rating="${CSS.escape(artworkId)}"]`).forEach((el) => {
    el.textContent = `★ ${aw.rating_avg > 0 ? aw.rating_avg.toFixed(1) : '–'}`;
  });
}

function wireRatingStars(container, artwork) {
  const group = container.querySelector('#drawerStars');
  const summary = container.querySelector('#drawerRatingSummary');
  if (!group) return;
  const buttons = [...group.querySelectorAll('.star-btn[data-rate]')];
  let previewVal = 0;
  let draggingTouch = false;
  let suppressClickUntil = 0;

  const setPreview = (val) => {
    if (previewVal === val) return;
    previewVal = val;
    buttons.forEach((btn) => {
      const n = Number(btn.dataset.rate);
      if (val > 0) {
        btn.classList.toggle('preview', n <= val);
        btn.classList.toggle('preview-tip', n === val);
        btn.classList.toggle('preview-dim', n > val);
      } else {
        btn.classList.remove('preview', 'preview-tip', 'preview-dim');
      }
    });
    if (summary) {
      if (val > 0) {
        summary.classList.add('is-preview');
        summary.innerHTML = `<strong>${RATING_LABELS[val] || `${val}/5`}</strong><span>tippen</span>`;
      } else {
        syncRatingWidgetDom(artwork.id);
      }
    }
  };

  const starAtPoint = (clientX, clientY) => {
    const el = document.elementFromPoint(clientX, clientY);
    const btn = el && el.closest ? el.closest('.star-btn[data-rate]') : null;
    return btn && group.contains(btn) ? Number(btn.dataset.rate) : 0;
  };

  buttons.forEach((btn) => {
    const n = Number(btn.dataset.rate);
    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') setPreview(n);
    });
    btn.addEventListener('click', () => {
      if (Date.now() < suppressClickUntil) return;
      previewVal = 0;
      rateArtwork(artwork.id, n);
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = Math.min(5, n + 1);
        buttons[next - 1]?.focus();
        rateArtwork(artwork.id, next);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        const prev = Math.max(1, n - 1);
        buttons[prev - 1]?.focus();
        rateArtwork(artwork.id, prev);
      }
    });
  });

  group.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'touch') setPreview(0);
  });

  // Smooth thumb-slide rating on touch devices
  group.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    draggingTouch = true;
    try { group.setPointerCapture(e.pointerId); } catch (_) {}
    const hit = starAtPoint(e.clientX, e.clientY);
    if (hit) setPreview(hit);
  });
  group.addEventListener('pointermove', (e) => {
    if (!draggingTouch || e.pointerType !== 'touch') return;
    const hit = starAtPoint(e.clientX, e.clientY);
    if (hit) setPreview(hit);
  });
  const finishTouch = (e) => {
    if (!draggingTouch) return;
    draggingTouch = false;
    try { group.releasePointerCapture(e.pointerId); } catch (_) {}
    const chosen = starAtPoint(e.clientX, e.clientY) || previewVal;
    previewVal = 0;
    if (chosen >= 1 && chosen <= 5) {
      suppressClickUntil = Date.now() + 350;
      rateArtwork(artwork.id, chosen);
    } else {
      syncRatingWidgetDom(artwork.id);
    }
  };
  group.addEventListener('pointerup', finishTouch);
  group.addEventListener('pointercancel', () => {
    draggingTouch = false;
    setPreview(0);
  });
}

async function rateArtwork(artworkId, score) {
  if (!requireSignedIn('Melde dich an, um Bilder zu bewerten.')) {
    syncRatingWidgetDom(artworkId);
    return;
  }
  const aw = getArtwork(artworkId);
  if (!aw) return;

  // Snapshot for clean rollback on error
  const prevAvg = Number(aw.rating_avg || 0);
  const prevCount = Number(aw.rating_count || 0);
  const existingIdx = state.ratings.findIndex((r) => r.artwork_id === artworkId && r.user_id === state.activeUserId);
  const prevRatingObj = existingIdx >= 0 ? { ...state.ratings[existingIdx] } : null;

  // Instant optimistic local state update
  if (existingIdx >= 0) {
    const oldScore = Number(state.ratings[existingIdx].score || 0);
    state.ratings[existingIdx].score = score;
    const nextAvg = prevCount > 0 ? Math.round(((prevAvg * prevCount - oldScore + score) / prevCount) * 10) / 10 : score;
    aw.rating_avg = Math.max(1, Math.min(5, nextAvg));
  } else {
    state.ratings.push({ user_id: state.activeUserId, artwork_id: artworkId, score, created_at: new Date().toISOString().slice(0, 10) });
    const nextCount = prevCount + 1;
    aw.rating_count = nextCount;
    aw.rating_avg = Math.round(((prevAvg * prevCount + score) / nextCount) * 10) / 10;
  }

  // Zero-flicker in-place DOM update with staggered star pop
  syncRatingWidgetDom(artworkId, { animateUpTo: score, saving: true });

  const seq = (ratingRequestSeq.get(artworkId) || 0) + 1;
  ratingRequestSeq.set(artworkId, seq);

  try {
    const res = await api(`/api/artworks/${encodeURIComponent(artworkId)}/rate`, {
      method: 'POST',
      body: JSON.stringify({ score })
    });
    if (ratingRequestSeq.get(artworkId) !== seq) return; // Newer tap won
    if (res.artwork) {
      aw.rating_avg = Number(res.artwork.rating_avg || 0);
      aw.rating_count = Number(res.artwork.rating_count || 0);
    }
    if (res.chat_trust && state.currentUser) {
      const wasTrusted = Boolean(state.currentUser.chat_trust?.trusted);
      state.currentUser.chat_trust = res.chat_trust;
      if (!wasTrusted && res.chat_trust.trusted) {
        renderTopbar();
        toast('Bewertung gespeichert — dein E2EE-Chat wurde jetzt automatisch freigeschaltet!');
      }
    }
    syncRatingWidgetDom(artworkId, { animateUpTo: 0, saving: false });
  } catch (err) {
    if (ratingRequestSeq.get(artworkId) !== seq) return;
    // Rollback on failure
    aw.rating_avg = prevAvg;
    aw.rating_count = prevCount;
    const curIdx = state.ratings.findIndex((r) => r.artwork_id === artworkId && r.user_id === state.activeUserId);
    if (prevRatingObj) {
      if (curIdx >= 0) state.ratings[curIdx] = prevRatingObj;
      else state.ratings.push(prevRatingObj);
    } else if (curIdx >= 0) {
      state.ratings.splice(curIdx, 1);
    }
    syncRatingWidgetDom(artworkId, { animateUpTo: 0, saving: false });
    toast(err.message, true);
  }
}

// ==================== SAFETY API CALLS ====================
async function blockUser(targetUserId) {
  if (!requireSignedIn('Melde dich an, um Nutzer zu blockieren.')) return;
  const u = getUser(targetUserId);
  try {
    const res = await api('/api/safety/block', { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId }) });
    applyBootstrap(res.state);
    toast(`@${u ? u.username : 'Nutzer'} blockiert.`);
  } catch (err) { toast(err.message, true); }
}

async function unblockUser(targetUserId) {
  if (!requireSignedIn()) return;
  const u = getUser(targetUserId);
  try {
    const res = await api('/api/safety/unblock', { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId }) });
    applyBootstrap(res.state);
    toast(`@${u ? u.username : 'Nutzer'} nicht mehr blockiert.`);
  } catch (err) { toast(err.message, true); }
}

async function muteUser(targetUserId) {
  if (!requireSignedIn('Melde dich an, um Nutzer stummzuschalten.')) return;
  const u = getUser(targetUserId);
  try {
    const res = await api('/api/safety/mute', { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId }) });
    applyBootstrap(res.state);
    toast(`@${u ? u.username : 'Nutzer'} stummgeschaltet.`);
  } catch (err) { toast(err.message, true); }
}

async function unmuteUser(targetUserId) {
  if (!requireSignedIn()) return;
  const u = getUser(targetUserId);
  try {
    const res = await api('/api/safety/unmute', { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId }) });
    applyBootstrap(res.state);
    toast(`Stummschaltung für @${u ? u.username : 'Nutzer'} aufgehoben.`);
  } catch (err) { toast(err.message, true); }
}

async function toggleChatMute(convId, muted) {
  if (!requireSignedIn()) return;
  try {
    const res = await api('/api/conversations/mute', { method: 'POST', body: JSON.stringify({ conversation_id: convId, muted }) });
    applyBootstrap(res.state);
    toast(muted ? 'Chat stummgeschaltet.' : 'Chat-Benachrichtigungen aktiviert.');
  } catch (err) { toast(err.message, true); }
}

async function toggleDmPrivacy(allowDms) {
  if (!requireSignedIn()) return;
  try {
    const res = await api('/api/users/me', { method: 'PATCH', body: JSON.stringify({ allow_dms: allowDms }) });
    applyBootstrap(res.state);
    toast(allowDms === 'NONE' ? 'Direktnachrichten deaktiviert.' : 'Direktnachrichten aktiviert.');
  } catch (err) { toast(err.message, true); }
}

// ==================== VIEW 2: EXPLORE ====================
function jumpToExploreFilter(partial) {
  state.exploreFilters = { query: '', style: 'ALL', surface: 'ALL', status: 'ALL', minRating: 0, artistId: null, tag: null, followingOnly: false, sort: 'newest', ...partial };
  switchView('explore');
  renderExplore();
}

function renderExplore() {
  const f = state.exploreFilters;
  byId('exploreQueryInput').value = f.query;
  byId('exploreMinRating').value = String(f.minRating);
  byId('exploreSort').value = f.sort;

  byId('exploreStylePills').innerHTML = ['ALL', ...state.facets.styles]
    .map((s) => `<button class="btn-chip${f.style === s ? ' active' : ''}" data-ex-style="${esc(s)}">${s === 'ALL' ? 'Alle' : esc(s)}</button>`)
    .join('');

  byId('exploreSurfacePills').innerHTML = ['ALL', ...state.facets.surfaces]
    .map((s) => `<button class="btn-chip${f.surface === s ? ' active' : ''}" data-ex-surface="${esc(s)}">${s === 'ALL' ? 'Alle' : esc(s)}</button>`)
    .join('');

  byId('exploreStatusPills').innerHTML = ['ALL', ...state.facets.statuses]
    .map((s) => `<button class="btn-chip${f.status === s ? ' active' : ''}" data-ex-status="${esc(s)}">${s === 'ALL' ? 'Alle' : esc(statusLabel(s))}</button>`)
    .join('');

  document.querySelectorAll('[data-ex-style]').forEach((b) => b.addEventListener('click', () => { state.exploreFilters.style = b.dataset.exStyle; renderExplore(); }));
  document.querySelectorAll('[data-ex-surface]').forEach((b) => b.addEventListener('click', () => { state.exploreFilters.surface = b.dataset.exSurface; renderExplore(); }));
  document.querySelectorAll('[data-ex-status]').forEach((b) => b.addEventListener('click', () => { state.exploreFilters.status = b.dataset.exStatus; renderExplore(); }));

  const activeChips = [];
  if (isSignedIn()) {
    const myFollowingCount = getFollowingCount(state.activeUserId);
    activeChips.push(`<button class="btn-chip${f.followingOnly ? ' active' : ''}" id="toggleFollowingOnlyExploreBtn">Gefolgt (${myFollowingCount})</button>`);
  }
  if (f.artistId) {
    const ar = getArtist(f.artistId);
    activeChips.push(`<button class="btn-chip active" id="clearArtistFilter">${esc(ar ? ar.name : f.artistId)} ✕</button>`);
  }
  if (f.tag) activeChips.push(`<button class="btn-chip active" id="clearTagFilter">#${esc(f.tag)} ✕</button>`);
  byId('exploreActiveTags').innerHTML = activeChips.join('');
  byId('toggleFollowingOnlyExploreBtn')?.addEventListener('click', () => {
    state.exploreFilters.followingOnly = !state.exploreFilters.followingOnly;
    renderExplore();
  });
  byId('clearArtistFilter')?.addEventListener('click', () => { state.exploreFilters.artistId = null; renderExplore(); });
  byId('clearTagFilter')?.addEventListener('click', () => { state.exploreFilters.tag = null; renderExplore(); });

  const myFollowingSet = f.followingOnly && isSignedIn() ? new Set(getFollowingIds(state.activeUserId)) : null;
  const q = f.query.trim().toLowerCase();
  let list = state.artworks.filter((aw) => {
    if (isArtworkHiddenBySafety(aw)) return false;
    if (myFollowingSet && (!aw.uploader_id || aw.anonymous_upload || !myFollowingSet.has(aw.uploader_id))) return false;
    if (f.style !== 'ALL' && aw.style !== f.style) return false;
    if (f.surface !== 'ALL' && aw.surface !== f.surface) return false;
    if (f.status !== 'ALL' && aw.status !== f.status) return false;
    if (f.minRating > 0 && aw.rating_avg < f.minRating) return false;
    if (f.artistId && aw.artist_id !== f.artistId) return false;
    if (f.tag && !(aw.tags || []).includes(f.tag)) return false;
    if (q) {
      const spot = getSpot(aw.spot_id);
      const line = getTransitLine(aw.transit_line_id);
      const artist = getArtist(aw.artist_id);
      const up = !aw.anonymous_upload ? getUser(aw.uploader_id) : null;
      const hay = [
        aw.title, aw.description, aw.style, aw.surface, ...(aw.tags || []),
        up ? `@${up.username} ${up.username}` : '',
        spot ? `${spot.address_label} ${spot.district} ${spot.city || ''}` : '',
        line ? `${line.city || ''} ${line.code} ${line.name} ${(line.stations || []).join(' ')}` : '',
        artist ? `${artist.name} ${artist.crew || ''}` : ''
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (f.sort === 'newest') list.sort((a, b) => b.captured_at.localeCompare(a.captured_at));
  else if (f.sort === 'rating') list.sort((a, b) => b.rating_avg - a.rating_avg || b.rating_count - a.rating_count);
  else if (f.sort === 'history') {
    const countOf = (aw) => (aw.spot_id ? getSpotArtworks(aw.spot_id).length : getTransitLineArtworks(aw.transit_line_id).length);
    list.sort((a, b) => countOf(b) - countOf(a));
  }

  byId('exploreSubtitle').textContent = `${list.length} ${list.length === 1 ? 'Eintrag' : 'Einträge'}`;
  const grid = byId('exploreGrid');
  if (list.length === 0) {
    if (state.artworks.length === 0) {
      grid.innerHTML = `
        <div class="guest-empty-card" style="grid-column:1 / -1">
          <h2>Noch keine Beiträge im Archiv</h2>
          <p>Lade das erste Foto einer Wand oder eines Zugs hoch — alle EXIF- & GPS-Daten werden automatisch entfernt.</p>
          <div class="guest-empty-actions">
            <button type="button" class="btn btn-primary" id="emptyExploreUploadBtn">Ersten Beitrag erstellen</button>
          </div>
        </div>
      `;
      byId('emptyExploreUploadBtn')?.addEventListener('click', () => openUploadModal());
    } else {
      grid.innerHTML = `<div class="muted" style="padding:36px 0">Keine Ergebnisse für diese Filter.</div>`;
    }
    return;
  }

  grid.innerHTML = list.map((aw) => renderArtworkCard(aw)).join('');
  wireCardGridActions(grid, list);
}

function wireCardGridActions(container, list) {
  container.querySelectorAll('[data-open-artwork]').forEach((card) =>
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-profile], [data-toggle-follow], [data-save-card], [data-zoom-artwork]')) return;
      openArtworkOnMap(card.dataset.openArtwork);
    })
  );
  container.querySelectorAll('[data-zoom-artwork]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = list.findIndex((a) => a.id === btn.dataset.zoomArtwork);
      openLightbox(list, idx >= 0 ? idx : 0);
    });
  });
  container.querySelectorAll('[data-save-card]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSaveListModal(btn.dataset.saveCard);
    });
  });
}

function renderArtworkCard(aw) {
  const spot = aw.spot_id ? getSpot(aw.spot_id) : null;
  const line = aw.transit_line_id ? getTransitLine(aw.transit_line_id) : null;
  const artist = getArtist(aw.artist_id);
  const uploader = !aw.anonymous_upload && aw.uploader_id ? getUser(aw.uploader_id) : null;
  const savedRec = getSavedRecord(aw.id);
  const locationLabel = line
    ? `${line.city ? line.city + ' · ' : ''}${line.code}`
    : spot
    ? `${spot.address_label.split(',')[0]}, ${spot.city || spot.district}`
    : '';

  return `
    <article class="art-card" data-open-artwork="${esc(aw.id)}">
      <div class="art-card-img-wrap">
        <img src="${esc(safeMediaUrl(aw.image_url))}" alt="${esc(aw.title)} — ${esc(aw.style)} Street-Art${locationLabel ? ` (${esc(locationLabel)})` : ''}" loading="lazy" decoding="async" />
        <div class="art-card-overlay">
          <span class="status-badge status-${safeStatusClass(aw.status)}">${esc(statusLabel(aw.status))}</span>
          ${line ? `<span class="transit-code-badge" style="background:${safeCssColor(line.color)}">${esc(line.code)}</span>` : ''}
        </div>
        <div class="card-action-btns">
          <button type="button" class="card-icon-btn${savedRec ? ' saved' : ''}" data-save-card="${esc(aw.id)}" aria-label="Speichern">${savedRec ? SVG.bookmarkFilled : SVG.bookmark}</button>
          <button type="button" class="card-icon-btn" data-zoom-artwork="${esc(aw.id)}" aria-label="Großansicht">${SVG.expand}</button>
        </div>
      </div>
      <div class="art-card-body">
        <div class="art-card-title">${esc(aw.title)}</div>
        <div class="art-card-loc">${esc(locationLabel)}</div>
        <div class="art-card-footer">
          ${
            uploader
              ? `<button type="button" class="card-user-link" data-open-profile="${esc(uploader.id)}">@${esc(uploader.username)}</button>`
              : `<span>${esc(artist ? artist.name : aw.style)}</span>`
          }
          <span data-card-rating="${esc(aw.id)}">★ ${aw.rating_avg > 0 ? aw.rating_avg.toFixed(1) : '–'}</span>
        </div>
      </div>
    </article>
  `;
}

// ==================== VIEW 3: CHATS & GRUPPEN (DESKTOP + MOBILE 2-SCREEN + SETTINGS) ====================
function getMyConversations() {
  return state.conversations
    .filter((c) => c.participant_ids.includes(state.activeUserId))
    .map((conv) => {
      const isGroup = Boolean(conv.is_group);
      const msgs = state.messages
        .filter((m) => m.conversation_id === conv.id && (!isGroup || !isUserBlocked(m.sender_id)))
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
      const otherId = isGroup ? null : conv.participant_ids.find((id) => id !== state.activeUserId) || state.activeUserId;
      const otherUser = otherId ? getUser(otherId) : null;
      const blocked = !isGroup && otherId ? isUserBlocked(otherId) : false;
      const userMuted = !isGroup && otherId ? isUserMuted(otherId) : false;
      const chatMuted = isConversationMuted(conv.id);
      const lastReadTs = conv.my_last_read_at || null;
      const unread =
        chatMuted || userMuted || blocked
          ? 0
          : msgs.filter((m) => {
              if (m.sender_id === state.activeUserId) return false;
              if (isGroup) return !lastReadTs || m.created_at > lastReadTs;
              return !m.read_at && (!lastReadTs || m.created_at > lastReadTs);
            }).length;
      return { conv, isGroup, msgs, lastMsg: msgs[msgs.length - 1] || null, otherUser, unread, blocked, userMuted, chatMuted };
    })
    .sort((a, b) => (b.lastMsg ? b.lastMsg.created_at : b.conv.created_at).localeCompare(a.lastMsg ? a.lastMsg.created_at : a.conv.created_at));
}

function renderChatTrustCompactHtml(contextLabel = 'Um den E2EE-Chat zu nutzen') {
  if (!isSignedIn()) {
    return `
      <div class="trust-compact-box">
        <div class="trust-summary-banner">
          <div>
            <div class="trust-summary-count">E2EE-CHAT FÜR GÄSTE & NEUE KONTEN GESPERRT</div>
            <div class="subtle-meta" style="margin-top:2px">${esc(contextLabel)}, brauchst du ein freigeschaltetes Konto.</div>
          </div>
        </div>
        <div class="trust-compact-list">
          <div class="trust-compact-row"><span>1. Konto anlegen & mind. 14 Tage Mitglied sein</span><span class="stat">14 Tage</span></div>
          <div class="trust-compact-row"><span>2. 1 öffentlicher Upload ODER 3 Kommentare</span><span class="stat">Aktivität</span></div>
          <div class="trust-compact-row"><span>3. Mind. 5 Community-Punkte sammeln</span><span class="stat">5 Punkte</span></div>
          <div class="trust-compact-row"><span>Oder sofort: Einmal-Code eines Admins</span><span class="stat">Sofort</span></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px">
          <button type="button" class="btn btn-sm btn-primary" data-trust-action="register">Konto erstellen</button>
          <button type="button" class="btn btn-sm btn-ghost" data-trust-action="login">Anmelden</button>
        </div>
      </div>
    `;
  }

  const myTrust = state.currentUser?.chat_trust || {};
  if (myTrust.revoked) {
    return `
      <div class="trust-compact-box">
        <div class="trust-summary-banner revoked">
          <div>
            <div class="trust-summary-count">CHAT ADMINISTRATIV GESPERRT</div>
            <div class="subtle-meta" style="margin-top:2px">${myTrust.revoked_reason ? esc(myTrust.revoked_reason) : 'Dein Zugang zum E2EE-Chat wurde durch die Moderation gesperrt.'}</div>
          </div>
        </div>
      </div>
    `;
  }

  const ageDone = (myTrust.account_age_days || 0) >= (myTrust.min_age_days || 14);
  const activityDone = Boolean(myTrust.meets_activity_min);
  const pointsDone = (myTrust.interaction_points || 0) >= (myTrust.min_points || 5);
  const doneCount = (ageDone ? 1 : 0) + (activityDone ? 1 : 0) + (pointsDone ? 1 : 0);
  const daysLeft = Math.max(0, (myTrust.min_age_days || 14) - (myTrust.account_age_days || 0));
  const ptsLeft = Math.max(0, (myTrust.min_points || 5) - (myTrust.interaction_points || 0));

  return `
    <div class="trust-compact-box">
      <div class="trust-summary-banner">
        <div>
          <div class="trust-summary-count">E2EE-CHAT GESPERRT · STAND: ${doneCount} / 3 SCHRITTEN</div>
          <div class="subtle-meta" style="margin-top:2px">${esc(contextLabel)}, erfülle die 3 Punkte oder löse einen Einladungscode ein:</div>
        </div>
      </div>

      <div class="trust-compact-list">
        <div class="trust-compact-row${ageDone ? ' done' : ''}">
          <span>${ageDone ? '✓' : '1.'} Mind. ${myTrust.min_age_days || 14} Tage Mitglied${ageDone ? '' : ` (noch ${daysLeft} T.)`}</span>
          <span class="stat">${myTrust.account_age_days || 0} / ${myTrust.min_age_days || 14} T.</span>
        </div>
        <div class="trust-compact-row${activityDone ? ' done' : ''}">
          <span>${activityDone ? '✓' : '2.'} 1 öffentl. Upload ODER 3 Kommentare</span>
          <span class="stat">${myTrust.public_uploads || 0}/1 · ${myTrust.comments || 0}/3</span>
        </div>
        <div class="trust-compact-row${pointsDone ? ' done' : ''}">
          <span>${pointsDone ? '✓' : '3.'} Mind. ${myTrust.min_points || 5} Punkte${pointsDone ? '' : ` (noch ${ptsLeft} Pkt)`}</span>
          <span class="stat">${myTrust.interaction_points || 0} / ${myTrust.min_points || 5} Pkt</span>
        </div>
      </div>

      <div class="trust-points-inline">
        <span>Upload +3</span>
        <span>Kommentar +1</span>
        <span>Bewertung +1</span>
        <span>Follower +1</span>
      </div>

      <form class="trust-invite-form" data-compact-redeem-form="1">
        <input type="text" class="input-dark" data-compact-redeem-input="1" placeholder="Einladungscode: SM-XXXX-XXXX" maxlength="24" required autocomplete="off" />
        <button type="submit" class="btn btn-sm btn-primary">Freischalten</button>
      </form>

      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-sm btn-ghost" data-trust-action="upload">+ Upload</button>
          <button type="button" class="btn btn-sm btn-ghost" data-trust-action="explore">Entdecken</button>
        </div>
        <button type="button" class="text-link" data-trust-action="open-chat">Details im Chat →</button>
      </div>
    </div>
  `;
}

function wireChatTrustCompactHandlers(container, { closeModalId = null, onUnlocked = null } = {}) {
  if (!container) return;
  const closeNow = () => {
    if (closeModalId) byId(closeModalId)?.classList.add('hidden');
  };
  container.querySelector('[data-trust-action="register"]')?.addEventListener('click', () => {
    closeNow();
    openAuthModal('register');
  });
  container.querySelector('[data-trust-action="login"]')?.addEventListener('click', () => {
    closeNow();
    openAuthModal('login');
  });
  container.querySelector('[data-trust-action="upload"]')?.addEventListener('click', () => {
    closeNow();
    openUploadModal();
  });
  container.querySelector('[data-trust-action="explore"]')?.addEventListener('click', () => {
    closeNow();
    switchView('explore');
  });
  container.querySelector('[data-trust-action="open-chat"]')?.addEventListener('click', () => {
    closeNow();
    switchView('messages');
  });
  const form = container.querySelector('[data-compact-redeem-form]');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.querySelector('[data-compact-redeem-input]');
    const btn = form.querySelector('button[type="submit"]');
    const code = input?.value.trim() || '';
    if (!code) return;
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/chat-invites/redeem', {
        method: 'POST',
        body: JSON.stringify({ code })
      });
      applyBootstrap(res.state);
      toast('Einladung eingelöst — dein E2EE-Chat ist ab sofort freigeschaltet!');
      if (typeof onUnlocked === 'function') {
        onUnlocked();
      } else {
        closeNow();
      }
    } catch (err) {
      toast(err.message, true);
      if (btn) btn.disabled = false;
    }
  });
}

function openChatLockedModal(contextLabel = 'Um im Chat zu schreiben') {
  byId('confirmTitle').textContent = 'E2EE-Chat noch gesperrt';
  const body = byId('confirmBody');
  body.innerHTML = renderChatTrustCompactHtml(contextLabel);
  wireChatTrustCompactHandlers(body, { closeModalId: 'confirmModal' });
  byId('confirmModal').classList.remove('hidden');
}

function renderMessages() {
  const dmLayout = byId('dmLayout');
  if (!isSignedIn()) {
    dmLayout.classList.add('trust-locked', 'mobile-thread-open');
    byId('unreadBadge').classList.add('hidden');
    byId('mobileUnreadBadge').classList.add('hidden');
    byId('dmThreadPanel').innerHTML = `
      <div style="overflow-y:auto;height:100%">
        <div class="trust-gate-wrap wide">
          <div class="trust-gate-card">
            <span class="trust-badge pending" style="align-self:flex-start">E2EE-Chat geschützt</span>
            <div>
              <h2>Vertrauensbasierte E2EE-Chats</h2>
              <p style="margin-top:6px">
                Zum Schutz vor Missbrauch sind verschlüsselte Chats für Gäste und ganz neue Konten zunächst gesperrt. Nach dem Erstellen eines Kontos schaltet sich der Chat automatisch frei — oder sofort per Einladung.
              </p>
            </div>
            ${renderChatTrustCompactHtml('Um den verschlüsselten Chat freizuschalten')}
            <div><button type="button" class="text-link" data-open-guide="manifest">Warum diese Regel? → Leitfaden lesen</button></div>
            <div class="inline-legal-footer" style="margin-top:4px;padding-top:10px">
              <button type="button" data-open-legal="privacy">Datenschutz</button>
              <span aria-hidden="true">·</span>
              <button type="button" data-open-legal="terms">AGB</button>
              <span aria-hidden="true">·</span>
              <button type="button" data-open-legal="disclaimer">Disclaimer</button>
              <span aria-hidden="true">·</span>
              <button type="button" class="legal-report-link" data-open-legal="report">Inhalt melden</button>
            </div>
          </div>
        </div>
      </div>
    `;
    wireChatTrustCompactHandlers(byId('dmThreadPanel'));
    return;
  }

  // E2EE-Chat-Vertrauens-Sperre: übersichtliche Checkliste mit Live-Stand & Direkt-Aktionen
  const myTrust = state.currentUser?.chat_trust;
  if (myTrust && !myTrust.trusted) {
    dmLayout.classList.add('trust-locked', 'mobile-thread-open');
    byId('unreadBadge').classList.add('hidden');
    byId('mobileUnreadBadge').classList.add('hidden');

    const ageDone = myTrust.account_age_days >= myTrust.min_age_days;
    const activityDone = Boolean(myTrust.meets_activity_min);
    const pointsDone = myTrust.interaction_points >= myTrust.min_points;
    const completedSteps = (ageDone ? 1 : 0) + (activityDone ? 1 : 0) + (pointsDone ? 1 : 0);
    const agePct = Math.min(100, Math.round((myTrust.account_age_days / Math.max(1, myTrust.min_age_days)) * 100));
    const ptsPct = Math.min(100, Math.round((myTrust.interaction_points / Math.max(1, myTrust.min_points)) * 100));
    const daysLeft = Math.max(0, myTrust.min_age_days - myTrust.account_age_days);
    const ptsLeft = Math.max(0, myTrust.min_points - myTrust.interaction_points);
    const commentsNeeded = Math.max(0, 3 - myTrust.comments);

    byId('dmThreadPanel').innerHTML = `
      <div style="overflow-y:auto;height:100%">
        <div class="trust-gate-wrap wide">
          <div class="trust-gate-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <span class="trust-badge ${myTrust.revoked ? 'revoked' : 'pending'}">${myTrust.revoked ? 'Chat administrativ gesperrt' : 'E2EE-Chat noch gesperrt'}</span>
              <span class="subtle-meta">@${esc(state.currentUser.username)} · Beigetreten ${esc(formatDateDE(state.currentUser.created_at))}</span>
            </div>

            <div>
              <h2>${myTrust.revoked ? 'Dein Chat-Zugang wurde gesperrt' : 'So schaltest du den E2EE-Chat frei'}</h2>
              <p style="margin-top:5px">
                ${
                  myTrust.revoked
                    ? `Dein Zugang zum verschlüsselten Chat wurde von der Moderation gesperrt${myTrust.revoked_reason ? ` (${esc(myTrust.revoked_reason)})` : ''}. Karte, Archiv und Leitfaden bleiben vollständig nutzbar.`
                    : 'Erfülle <strong>Weg A (alle 3 Punkte)</strong> für die automatische Freischaltung oder nutze <strong>Weg B (Einladung)</strong> für sofortigen Zugriff.'
                }
              </p>
            </div>

            ${
              !myTrust.revoked
                ? `
              <div class="trust-summary-banner">
                <div>
                  <div class="trust-summary-count">AKTUELLER STAND: ${completedSteps} VON 3 SCHRITTEN ERLEDIGT</div>
                  <div class="subtle-meta" style="margin-top:2px">
                    ${
                      completedSteps === 0
                        ? 'Starte mit einem öffentlichen Foto oder 3 Kommentaren — oder löse rechts einen Code ein.'
                        : completedSteps < 3
                          ? 'Du bist auf dem Weg — unten siehst du genau, was noch offen ist.'
                          : 'Alle Bedingungen erfüllt — lade kurz neu.'
                    }
                  </div>
                </div>
                <span class="trust-badge pending">${Math.round((completedSteps / 3) * 100)}%</span>
              </div>

              <div class="trust-two-paths">
                <div class="trust-path-col">
                  <span class="trust-path-eyebrow">WEG A // AUTOMATISCH (3 PUNKTE)</span>

                  <div class="trust-checklist">
                    <div class="trust-step${ageDone ? ' done' : ''}">
                      <div class="trust-step-head">
                        <span class="trust-step-title">
                          <span class="trust-step-check">${ageDone ? '✓' : '1'}</span>
                          <span>Mindestens ${myTrust.min_age_days} Tage Mitglied</span>
                        </span>
                        <span class="trust-step-stat">${myTrust.account_age_days} / ${myTrust.min_age_days} Tage</span>
                      </div>
                      <div class="trust-meter-bar"><div class="trust-meter-fill${ageDone ? ' done' : ''}" style="width:${agePct}%"></div></div>
                      <span class="subtle-meta">${ageDone ? 'Erledigt.' : `Noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'} offen.`}</span>
                    </div>

                    <div class="trust-step${activityDone ? ' done' : ''}">
                      <div class="trust-step-head">
                        <span class="trust-step-title">
                          <span class="trust-step-check">${activityDone ? '✓' : '2'}</span>
                          <span>1 öffentlicher Upload ODER 3 Kommentare</span>
                        </span>
                        <span class="trust-step-stat">${myTrust.public_uploads}/1 Upload · ${myTrust.comments}/3 Komm.</span>
                      </div>
                      <span class="subtle-meta">
                        ${
                          activityDone
                            ? 'Erledigt.'
                            : `Noch offen: 1 sichtbares Foto (nicht anonym) oder ${commentsNeeded} ${commentsNeeded === 1 ? 'Kommentar' : 'Kommentare'}.`
                        }
                      </span>
                      ${
                        !activityDone
                          ? `<div class="trust-step-actions">
                              <button type="button" class="btn btn-sm btn-primary" id="dmTrustUploadBtn">+ Hochladen</button>
                              <button type="button" class="btn btn-sm btn-ghost" id="dmTrustExploreBtn">Zu Entdecken</button>
                            </div>`
                          : ''
                      }
                    </div>

                    <div class="trust-step${pointsDone ? ' done' : ''}">
                      <div class="trust-step-head">
                        <span class="trust-step-title">
                          <span class="trust-step-check">${pointsDone ? '✓' : '3'}</span>
                          <span>Mindestens ${myTrust.min_points} Community-Punkte</span>
                        </span>
                        <span class="trust-step-stat">${myTrust.interaction_points} / ${myTrust.min_points} Punkte</span>
                      </div>
                      <div class="trust-meter-bar"><div class="trust-meter-fill${pointsDone ? ' done' : ''}" style="width:${ptsPct}%"></div></div>
                      <div class="trust-points-inline">
                        <span>Upload +3: <strong>${myTrust.public_uploads * 3}</strong></span>
                        <span>Komm. +1: <strong>${myTrust.comments}</strong></span>
                        <span>Bew. +1: <strong>${myTrust.ratings}</strong></span>
                        <span>Follower +1: <strong>${myTrust.followers}</strong></span>
                      </div>
                      <span class="subtle-meta">${pointsDone ? 'Erledigt.' : `Noch ${ptsLeft} ${ptsLeft === 1 ? 'Punkt' : 'Punkte'} offen (anonyme Uploads zählen nicht).`}</span>
                    </div>
                  </div>
                </div>

                <div class="trust-path-col">
                  <span class="trust-path-eyebrow">WEG B // SOFORT PER ADMIN-CODE</span>
                  <div class="trust-invite-box">
                    <strong style="font-size:13px">Einmal-Einladungscode einlösen</strong>
                    <p class="muted" style="font-size:12px">Gib einen Einmal-Code eines Admins ein — nach der Nutzung wird der Code automatisch gelöscht:</p>
                    <form id="dmRedeemInviteForm" class="trust-invite-form">
                      <input type="text" id="dmRedeemInviteInput" class="input-dark" placeholder="SM-XXXX-XXXX" maxlength="24" required autocomplete="off" />
                      <button type="submit" class="btn btn-primary" id="dmRedeemInviteBtn" style="width:100%">Jetzt freischalten</button>
                    </form>
                  </div>

                  <div style="margin-top:auto;padding-top:4px">
                    <button type="button" class="text-link" data-open-guide="manifest">Warum diese Regel? → Leitfaden</button>
                  </div>
                </div>
              </div>
            `
                : `
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn btn-sm btn-ghost" data-open-guide="manifest">Leitfaden lesen</button>
                <button type="button" class="btn btn-sm btn-ghost" id="dmTrustExploreBtn">Zu Entdecken</button>
              </div>
            `
            }
            <div class="inline-legal-footer" style="margin-top:4px;padding-top:10px">
              <button type="button" data-open-legal="privacy">Datenschutz</button>
              <span aria-hidden="true">·</span>
              <button type="button" data-open-legal="terms">AGB</button>
              <span aria-hidden="true">·</span>
              <button type="button" data-open-legal="disclaimer">Disclaimer</button>
              <span aria-hidden="true">·</span>
              <button type="button" class="legal-report-link" data-open-legal="report">Inhalt melden</button>
            </div>
          </div>
        </div>
      </div>
    `;
    byId('dmTrustUploadBtn')?.addEventListener('click', () => openUploadModal());
    byId('dmTrustExploreBtn')?.addEventListener('click', () => switchView('explore'));
    byId('dmRedeemInviteForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = byId('dmRedeemInviteInput').value.trim();
      const btn = byId('dmRedeemInviteBtn');
      if (!code) return;
      btn.disabled = true;
      try {
        const res = await api('/api/chat-invites/redeem', {
          method: 'POST',
          body: JSON.stringify({ code })
        });
        applyBootstrap(res.state);
        toast('Einladung eingelöst — dein E2EE-Chat ist ab sofort freigeschaltet!');
      } catch (err) {
        toast(err.message, true);
      } finally {
        btn.disabled = false;
      }
    });
    return;
  }

  dmLayout.classList.remove('trust-locked');

  const convs = getMyConversations();
  const totalUnread = convs.reduce((sum, c) => sum + c.unread, 0);
  byId('unreadBadge').textContent = String(totalUnread);
  byId('unreadBadge').classList.toggle('hidden', totalUnread === 0);
  byId('mobileUnreadBadge').textContent = String(totalUnread);
  byId('mobileUnreadBadge').classList.toggle('hidden', totalUnread === 0);

  if (state.activeConversationId && !convs.some((c) => c.conv.id === state.activeConversationId)) {
    state.activeConversationId = null;
  }
  if (!state.activeConversationId && !state.draftChatRecipientId && convs.length > 0) {
    state.activeConversationId = convs[0].conv.id;
  }

  byId('dmLayout').classList.toggle('mobile-thread-open', Boolean(state.mobileThreadOpen && (state.activeConversationId || state.draftChatRecipientId)));

  const listEl = byId('dmConversationList');
  let e2eeBannerHtml = '';
  if (hasE2eeSupport() && state.currentUser) {
    if (!state.currentUser.public_key) {
      e2eeBannerHtml = `
        <div class="e2ee-banner">
          <div class="e2ee-banner-text"><strong>${SVG.lock} E2EE aktivieren</strong><span>Schütze deine Chats Ende-zu-Ende mit deinem Passwort.</span></div>
          <button type="button" class="btn btn-sm btn-primary" id="dmE2eeSetupBtn">Aktivieren</button>
        </div>
      `;
    } else if (!state.e2ee.unlocked && state.currentUser.encrypted_private_key) {
      e2eeBannerHtml = `
        <div class="e2ee-banner">
          <div class="e2ee-banner-text"><strong>${SVG.lock} Chats gesperrt</strong><span>Entsperre deinen Schlüssel lokal auf diesem Gerät.</span></div>
          <button type="button" class="btn btn-sm btn-primary" id="dmE2eeUnlockBtn">Entsperren</button>
        </div>
      `;
    }
  }

  if (convs.length === 0) {
    listEl.innerHTML = `${e2eeBannerHtml}<div class="muted" style="padding:18px">Noch keine Chats oder Gruppen. Starte oben einen neuen Chat oder erstelle eine Gruppe mit Freunden.</div>`;
  } else {
    listEl.innerHTML =
      e2eeBannerHtml +
      convs
        .map(({ conv, isGroup, lastMsg, otherUser, unread, blocked, chatMuted }) => {
          let preview = '';
          if (blocked) {
            preview = 'Blockiert';
          } else if (lastMsg) {
            const senderObj = isGroup ? getUser(lastMsg.sender_id) : null;
            const prefix = isGroup ? (lastMsg.sender_id === state.activeUserId ? 'Du: ' : senderObj ? `@${senderObj.username}: ` : '') : '';
            const dec = getDecryptedMessageState(lastMsg);
            const msgText = dec.locked
              ? '🔒 Verschlüsselte Nachricht'
              : dec.failed
                ? '🔒 Nicht entschlüsselbar'
                : dec.pending
                  ? '🔒 Wird entschlüsselt…'
                  : dec.text;
            preview = lastMsg.shared_artwork_id
              ? `${prefix}Beitrag geteilt${msgText ? ' · ' + msgText : ''}`
              : `${prefix}${msgText}`;
          } else {
            preview = isGroup ? `${conv.participant_ids.length} Mitglieder · Neue Gruppe` : 'Neuer Chat';
          }

          const displayName = isGroup
            ? `${conv.title || 'Gruppe'}${chatMuted ? ' · Stumm' : ''}`
            : `@${otherUser ? otherUser.username : 'chat'}${chatMuted ? ' · Stumm' : ''}`;
          const isE2eeConv = Number(conv.current_key_version || 0) > 0;

          return `
            <button class="dm-conv-item${state.activeConversationId === conv.id && !state.draftChatRecipientId ? ' active' : ''}" data-open-conv="${esc(conv.id)}">
              ${isGroup ? groupAvatarHtml(conv) : avatarHtml(otherUser)}
              <div class="dm-conv-info">
                <div class="dm-conv-top">
                  <span class="dm-conv-name">${isGroup ? `<span class="group-tag-pill">Gruppe</span> ` : ''}${isE2eeConv ? `<span class="e2ee-lock-inline" title="Ende-zu-Ende-verschlüsselt">${SVG.lock}</span> ` : ''}${esc(displayName)}</span>
                  ${unread > 0 ? `<span class="nav-badge">${unread}</span>` : `<span class="subtle-meta">${lastMsg ? formatTimeShort(lastMsg.created_at) : ''}</span>`}
                </div>
                <div class="dm-conv-preview">${esc(preview)}</div>
              </div>
            </button>
          `;
        })
        .join('');
    listEl.querySelectorAll('[data-open-conv]').forEach((btn) => btn.addEventListener('click', () => selectConversation(btn.dataset.openConv)));
  }

  byId('dmE2eeSetupBtn')?.addEventListener('click', () => openE2eeUnlockModal('setup'));
  byId('dmE2eeUnlockBtn')?.addEventListener('click', () => openE2eeUnlockModal('unlock'));

  renderActiveThread(convs);
}

async function selectConversation(convId) {
  state.draftChatRecipientId = null;
  state.activeConversationId = convId;
  state.mobileThreadOpen = true;
  state.dmInfoOpen = false;
  const convObj = state.conversations.find((c) => c.id === convId);
  renderMessages();
  const hasUnread = state.messages.some((m) => {
    if (m.conversation_id !== convId || m.sender_id === state.activeUserId) return false;
    if (convObj?.is_group) return !convObj.my_last_read_at || m.created_at > convObj.my_last_read_at;
    return !m.read_at;
  });
  if (hasUnread) {
    try {
      const res = await api('/api/conversations/read', { method: 'POST', body: JSON.stringify({ conversation_id: convId }) });
      applyBootstrap(res.state);
    } catch (_) {}
  }
}

function renderActiveThread(convs) {
  const panel = byId('dmThreadPanel');
  const prevScrollBox = byId('dmMessagesScroll');
  const prevConvKey = prevScrollBox?.dataset?.convKey || '';
  const prevScrollTop = prevScrollBox ? prevScrollBox.scrollTop : 0;
  const wasNearBottom = prevScrollBox
    ? prevScrollBox.scrollHeight - prevScrollBox.scrollTop - prevScrollBox.clientHeight < 100
    : true;

  const current = state.draftChatRecipientId ? null : convs.find((c) => c.conv.id === state.activeConversationId);
  const draftUser = !current && state.draftChatRecipientId ? getUser(state.draftChatRecipientId) : null;

  if (!current && !draftUser) {
    panel.innerHTML = `<div class="dm-empty">Wähle einen Chat aus, erstelle eine Gruppe oder teile einen Beitrag von der Karte.</div>`;
    return;
  }

  const isDraft = Boolean(draftUser);
  const conv = current ? current.conv : null;
  const nextConvKey = isDraft ? `draft:${draftUser.id}` : `conv:${conv.id}`;
  const isGroup = Boolean(conv && conv.is_group);
  const msgs = current ? current.msgs : [];
  const otherUser = !isGroup ? (current ? current.otherUser : draftUser) : null;
  if (!isGroup && !otherUser) {
    panel.innerHTML = `<div class="dm-empty">Dieser Nutzer ist nicht mehr verfügbar.</div>`;
    return;
  }
  const blocked = !isGroup ? (current ? current.blocked : isUserBlocked(otherUser.id)) : false;
  const chatMuted = current ? current.chatMuted : false;
  const blockedByMe = !isGroup && otherUser ? isUserBlockedByMe(otherUser.id) : false;
  const sharedArtworksInChat = msgs.map((m) => (m.shared_artwork_id ? getArtwork(m.shared_artwork_id) : null)).filter(Boolean);
  const otherFollowers = otherUser ? getFollowerCount(otherUser.id) : 0;
  const myGroupAdmin = isGroup && isGroupAdmin(conv);
  const groupMembers = isGroup ? (conv.participant_ids || []).map(getUser).filter(Boolean) : [];
  const participantIdsForE2ee = isGroup
    ? conv.participant_ids || []
    : otherUser
      ? [state.activeUserId, otherUser.id]
      : [];
  const convKeyVer = Number(conv?.current_key_version || 0);
  const e2eeActiveNow =
    (convKeyVer > 0 && state.e2ee.unlocked && Boolean(conv?.my_key_envelopes?.[String(convKeyVer)])) ||
    (convKeyVer === 0 && canEncryptForParticipants(participantIdsForE2ee));
  const e2eeLockedForMe = (convKeyVer > 0 || msgs.some((m) => m.is_encrypted)) && !state.e2ee.unlocked;
  const e2eeStatusPill = e2eeActiveNow
    ? `<span class="e2ee-pill" title="Nachrichten werden lokal im Browser Ende-zu-Ende verschlüsselt (ECDH P-256 + AES-256-GCM)">${SVG.lock}<span>E2EE</span></span>`
    : e2eeLockedForMe
      ? `<button type="button" class="e2ee-pill warn" id="threadHeaderUnlockBtn" title="Schlüssel entsperren">${SVG.lock}<span>Entsperren</span></button>`
      : '';

  const headerIdentityHtml = isGroup
    ? `
      <button type="button" class="dm-user-trigger" id="dmGroupHeaderInfoBtn" title="Gruppen-Infos öffnen">
        ${groupAvatarHtml(conv)}
        <div style="min-width:0">
          <div class="dm-user-name" style="font-weight:600;font-size:14px;display:flex;align-items:center;gap:6px">
            <span>${esc(conv.title || 'Gruppe')}</span>
            <span class="group-tag-pill">Gruppe</span>
            ${e2eeStatusPill}
          </div>
          <div class="subtle-meta">${groupMembers.length} Mitglieder${chatMuted ? ' · Stummgeschaltet' : ' · Gruppen-Infos'}</div>
        </div>
      </button>
    `
    : `
      <button type="button" class="dm-user-trigger" data-open-profile="${esc(otherUser.id)}" title="Profil von @${esc(otherUser.username)} öffnen">
        ${avatarHtml(otherUser)}
        <div style="min-width:0">
          <div class="dm-user-name" style="font-weight:600;font-size:14px;display:flex;align-items:center;gap:6px">
            <span>@${esc(otherUser.username)}</span>
            ${isMutualFriend(otherUser.id) ? `<span class="friend-pill">Freund</span>` : isFollowedByUser(otherUser.id) ? `<span class="follows-you-pill">Folgt dir</span>` : ''}
            ${e2eeStatusPill}
          </div>
          <div class="subtle-meta">${
            blocked
              ? 'Blockiert · Profil öffnen'
              : chatMuted
                ? 'Stummgeschaltet · Profil öffnen'
                : `${otherFollowers} Follower · Profil öffnen`
          }</div>
        </div>
      </button>
    `;

  const e2eeNoticeBannerHtml = e2eeActiveNow
    ? `<div class="e2ee-thread-notice">${SVG.lock}<span>Ende-zu-Ende-verschlüsselt (ECDH P-256 + AES-256-GCM). Nur Teilnehmer dieses Chats können Nachrichten lesen.</span></div>`
    : e2eeLockedForMe
      ? `<div class="e2ee-thread-notice warn"><span>${SVG.lock} Verschlüsselte Nachrichten vorhanden — entsperre deinen Schlüssel lokal mit deinem Passwort.</span> <button type="button" class="btn btn-sm btn-primary" id="threadNoticeUnlockBtn">Entsperren</button></div>`
      : !state.currentUser?.public_key
        ? `<div class="e2ee-thread-notice warn"><span>Aktiviere E2EE, um künftige Nachrichten Ende-zu-Ende zu verschlüsseln.</span> <button type="button" class="btn btn-sm btn-primary" id="threadNoticeSetupBtn">E2EE aktivieren</button></div>`
        : `<div class="e2ee-thread-notice muted"><span>Hinweis: Mindestens ein Teilnehmer hat E2EE noch nicht aktiviert – neue Nachrichten werden erst verschlüsselt, sobald alle E2EE aktiviert haben.</span></div>`;

  const otherFp = otherUser ? state.e2ee.fingerprints.get(otherUser.id) : null;
  const myFp = state.currentUser ? state.e2ee.fingerprints.get(state.currentUser.id) : null;

  panel.innerHTML = `
    <div class="dm-thread-header">
      <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1">
        <button class="icon-close mobile-only-btn" id="dmMobileBackBtn" aria-label="Zurück">${SVG.back}</button>
        ${headerIdentityHtml}
      </div>
      <div class="safety-actions-bar">
        ${!isGroup && otherUser ? followButtonHtml(otherUser.id) : ''}
        ${
          !isDraft
            ? `<button class="btn btn-sm ${state.dmInfoOpen ? 'btn-primary' : 'btn-ghost'}" id="toggleDmInfoBtn">
                 ${SVG.info}<span>Infos</span>
               </button>`
            : ''
        }
      </div>
    </div>

    <div class="dm-thread-body-split">
      <div class="dm-thread-main">
        <div class="dm-messages" id="dmMessagesScroll" data-conv-key="${esc(nextConvKey)}">
          ${e2eeNoticeBannerHtml}
          ${
            msgs.length === 0
              ? `<div class="dm-empty" style="padding:36px 16px">${
                  isGroup
                    ? `Willkommen in <strong>${esc(conv.title || 'eurer Gruppe')}</strong>! Schreibt eure erste Nachricht.`
                    : `Schreibe deine erste Nachricht an <strong>@${esc(otherUser.username)}</strong>.`
                }</div>`
              : msgs
                  .map((m) => {
                    const mine = m.sender_id === state.activeUserId;
                    const senderUser = getUser(m.sender_id);
                    const canDeleteMsg = mine || myGroupAdmin;
                    const dec = getDecryptedMessageState(m);
                    const sharedAw = m.shared_artwork_id ? getArtwork(m.shared_artwork_id) : null;
                    const sharedSpot = sharedAw && sharedAw.spot_id ? getSpot(sharedAw.spot_id) : null;
                    const sharedLine = sharedAw && sharedAw.transit_line_id ? getTransitLine(sharedAw.transit_line_id) : null;
                    const locText = sharedLine ? `${sharedLine.city ? sharedLine.city + ' · ' : ''}${sharedLine.code}` : sharedSpot ? sharedSpot.address_label.split(',')[0] : '';

                    let bodyHtml = '';
                    if (m.is_encrypted) {
                      if (dec.locked) {
                        bodyHtml = `<div class="msg-encrypted-placeholder">${SVG.lock} Verschlüsselte Nachricht — bitte Schlüssel entsperren</div>`;
                      } else if (dec.pending) {
                        bodyHtml = `<div class="msg-encrypted-placeholder">${SVG.lock} Wird lokal entschlüsselt…</div>`;
                      } else if (dec.failed) {
                        bodyHtml = `<div class="msg-encrypted-placeholder">${SVG.lock} Konnte mit dem aktuellen Schlüssel nicht entschlüsselt werden (z. B. vor Beitritt gesendet).</div>`;
                      } else if (dec.text) {
                        bodyHtml = `<div>${linkifyUserMentionsHtml(dec.text)}</div>`;
                      }
                    } else if (m.body) {
                      bodyHtml = `<div>${linkifyUserMentionsHtml(m.body)}</div>`;
                    }

                    return `
                      <div class="msg-bubble${mine ? ' mine' : ''}">
                        ${
                          isGroup && !mine
                            ? `<button type="button" class="msg-sender-link" data-open-profile="${esc(m.sender_id)}">@${esc(senderUser ? senderUser.username : 'nutzer')}</button>`
                            : ''
                        }
                        ${bodyHtml}
                        ${
                          sharedAw
                            ? `
                          <button class="shared-artwork-card" data-jump-shared="${esc(sharedAw.id)}">
                            <img src="${esc(safeMediaUrl(sharedAw.thumbnail_url))}" alt="${esc(sharedAw.title)}" />
                            <div class="shared-aw-info">
                              <div class="shared-aw-title">${esc(sharedAw.title)}</div>
                              <div class="shared-aw-sub">${esc(locText)} · ${esc(statusLabel(sharedAw.status))}</div>
                            </div>
                          </button>
                        `
                            : ''
                        }
                        <div class="msg-meta">
                          <span style="display:inline-flex;align-items:center;gap:4px">
                            ${m.is_encrypted ? `<span class="e2ee-lock-inline" title="Ende-zu-Ende-verschlüsselt">${SVG.lock}</span>` : ''}
                            ${formatTimeShort(m.created_at)}
                          </span>
                          <div class="msg-meta-right">
                            ${mine && !isGroup ? `<span>${m.read_at ? 'Gelesen' : 'Gesendet'}</span>` : ''}
                            ${
                              !mine
                                ? `<button type="button" class="msg-delete-btn" data-report-msg="${esc(m.id)}" title="Nachricht melden (Art. 16 DSA)" aria-label="Nachricht melden">${SVG.flag}</button>`
                                : ''
                            }
                            ${
                              canDeleteMsg
                                ? `<button type="button" class="msg-delete-btn" data-delete-msg="${esc(m.id)}" title="Nachricht löschen" aria-label="Nachricht löschen">${SVG.trash}</button>`
                                : ''
                            }
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>

        ${
          !isGroup && blocked
            ? `<div class="dm-composer" style="justify-content:center;color:var(--red)">Nachrichten sind durch Blockierung gesperrt.</div>`
            : !isGroup && otherUser.allow_dms === 'NONE'
              ? `<div class="dm-composer" style="justify-content:center;color:var(--text-muted)">@${esc(otherUser.username)} empfängt aktuell keine Nachrichten.</div>`
              : `
          <form class="dm-composer" id="dmComposerForm">
            <input type="text" id="dmMessageInput" class="input-dark" placeholder="${
              e2eeActiveNow
                ? isGroup
                  ? `🔒 Verschlüsselt an ${esc(conv.title || 'die Gruppe')} schreiben…`
                  : `🔒 Verschlüsselt an @${esc(otherUser.username)} schreiben…`
                : isGroup
                  ? `Nachricht an ${esc(conv.title || 'die Gruppe')} schreiben…`
                  : `Nachricht an @${esc(otherUser.username)} schreiben…`
            }" autocomplete="off" />
            <button type="submit" class="btn btn-primary">Senden</button>
          </form>
        `
        }
      </div>

      ${
        !isDraft && state.dmInfoOpen
          ? isGroup
            ? `
        <aside class="dm-info-panel">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <h3 style="font-size:15px">Gruppen-Infos</h3>
            <button class="icon-close" id="closeDmInfoBtn" aria-label="Schließen">✕</button>
          </div>

          <div class="dm-info-section">
            <div class="facet-label">Verschlüsselung</div>
            <div class="e2ee-fingerprint-box">
              <strong>${e2eeActiveNow ? '🔒 Ende-zu-Ende-verschlüsselt' : '○ Noch nicht verschlüsselt'}</strong>
              <span class="subtle-meta">${
                e2eeActiveNow
                  ? `Schlüssel-Version v${Math.max(1, convKeyVer)} · Bei Mitglieder-Entfernung rotiert der Schlüssel automatisch.`
                  : 'Aktiviert sich automatisch, sobald alle Gruppenmitglieder E2EE eingerichtet haben.'
              }</span>
            </div>
          </div>

          ${
            myGroupAdmin
              ? `
            <div class="dm-info-section">
              <div class="facet-label">Gruppenname ändern</div>
              <form id="renameGroupForm" style="display:flex;gap:6px">
                <input type="text" id="renameGroupInput" class="input-dark" maxlength="60" value="${esc(conv.title || '')}" required />
                <button type="submit" class="btn btn-sm btn-primary">OK</button>
              </form>
            </div>
          `
              : ''
          }

          <div class="dm-info-section">
            <div class="dm-setting-row">
              <span>${chatMuted ? 'Gruppe stummgeschaltet' : 'Benachrichtigungen'}</span>
              <button class="btn btn-sm btn-ghost" id="dmToggleChatMuteBtn">${chatMuted ? 'Aktivieren' : 'Stummschalten'}</button>
            </div>
          </div>

          <div class="dm-info-section">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <div class="facet-label">Mitglieder (${groupMembers.length})</div>
              ${myGroupAdmin ? `<button type="button" class="btn btn-sm btn-ghost" id="dmAddGroupMemberBtn">+ Hinzufügen</button>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${groupMembers
                .map((u) => {
                  const memberIsAdmin = isGroupAdmin(conv, u.id);
                  const isMe = u.id === state.activeUserId;
                  return `
                    <div class="safety-list-item">
                      <button type="button" class="user-list-identity" data-open-profile="${esc(u.id)}">
                        ${avatarHtml(u, 'sm')}
                        <div style="min-width:0">
                          <div class="user-list-name">
                            <span>@${esc(u.username)}</span>
                            ${u.public_key ? `<span class="e2ee-lock-inline" title="E2EE aktiv">${SVG.lock}</span>` : ''}
                            ${memberIsAdmin ? `<span class="role-badge ADMIN">Admin</span>` : ''}
                            ${isMe ? `<span class="subtle-meta">(Du)</span>` : ''}
                          </div>
                        </div>
                      </button>
                      ${
                        myGroupAdmin && !isMe
                          ? `<button type="button" class="btn btn-sm btn-ghost" data-remove-grp-member="${esc(u.id)}">Entfernen</button>`
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="dm-info-section">
            <div class="facet-label">Geteilte Beiträge (${sharedArtworksInChat.length})</div>
            ${
              sharedArtworksInChat.length === 0
                ? `<div class="muted">Noch keine Beiträge geteilt.</div>`
                : `<div class="dm-media-grid">
                    ${sharedArtworksInChat
                      .map((aw, idx) => `<button class="dm-media-tile" data-chat-media-idx="${idx}"><img src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="${esc(aw.title)}" /><span>${esc(aw.title)}</span></button>`)
                      .join('')}
                  </div>`
            }
          </div>

          <div class="dm-info-section">
            <div class="option-menu-list">
              <button class="option-menu-btn danger" id="dmLeaveGroupBtn"><span>Gruppe verlassen</span></button>
              ${myGroupAdmin ? `<button class="option-menu-btn danger" id="dmDeleteGroupAllBtn"><span>Gruppe endgültig löschen</span></button>` : ''}
            </div>
          </div>
        </aside>
      `
            : `
        <aside class="dm-info-panel">
          <div style="display:flex;align-items:center;justify-content:space-between">
            <h3 style="font-size:15px">Chat-Einstellungen</h3>
            <button class="icon-close" id="closeDmInfoBtn" aria-label="Schließen">✕</button>
          </div>

          <div class="dm-info-section">
            <div class="facet-label">Verschlüsselung & Schlüssel</div>
            <div class="e2ee-fingerprint-box">
              <strong>${e2eeActiveNow ? '🔒 Ende-zu-Ende-verschlüsselt' : '○ Noch nicht verschlüsselt'}</strong>
              ${otherFp ? `<div class="subtle-meta">@${esc(otherUser.username)}: <code>${esc(otherFp)}</code></div>` : `<div class="subtle-meta">@${esc(otherUser.username)} hat E2EE noch nicht aktiviert.</div>`}
              ${myFp ? `<div class="subtle-meta">Dein Schlüssel: <code>${esc(myFp)}</code></div>` : ''}
            </div>
          </div>

          <div class="dm-info-section">
            <div class="dm-setting-row">
              <span>${chatMuted ? 'Chat stummgeschaltet' : 'Benachrichtigungen'}</span>
              <button class="btn btn-sm btn-ghost" id="dmToggleChatMuteBtn">${chatMuted ? 'Aktivieren' : 'Stummschalten'}</button>
            </div>
          </div>

          <div class="dm-info-section">
            <div class="facet-label">Geteilte Beiträge (${sharedArtworksInChat.length})</div>
            ${
              sharedArtworksInChat.length === 0
                ? `<div class="muted">Noch keine Beiträge geteilt.</div>`
                : `<div class="dm-media-grid">
                    ${sharedArtworksInChat
                      .map((aw, idx) => `<button class="dm-media-tile" data-chat-media-idx="${idx}"><img src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="${esc(aw.title)}" /><span>${esc(aw.title)}</span></button>`)
                      .join('')}
                  </div>`
            }
          </div>

          <div class="dm-info-section">
            <div class="option-menu-list">
              <button class="option-menu-btn" data-open-profile="${esc(otherUser.id)}"><span>Profil @${esc(otherUser.username)} (${otherFollowers} Follower)</span><span>→</span></button>
              <button class="option-menu-btn" id="dmInfoReportBtn"><span>Nutzer melden</span><span>→</span></button>
              <button class="option-menu-btn danger" id="dmInfoBlockBtn"><span>${blockedByMe ? 'Blockierung aufheben' : 'Nutzer blockieren'}</span></button>
              <button class="option-menu-btn danger" id="dmInfoDeleteChatBtn"><span>Chat endgültig löschen</span></button>
            </div>
          </div>
        </aside>
      `
          : ''
      }
    </div>
  `;

  const scrollBox = byId('dmMessagesScroll');
  if (scrollBox) {
    if (prevConvKey !== nextConvKey || wasNearBottom) {
      scrollBox.scrollTop = scrollBox.scrollHeight;
    } else {
      scrollBox.scrollTop = prevScrollTop;
    }
  }

  byId('threadHeaderUnlockBtn')?.addEventListener('click', (e) => { e.stopPropagation(); openE2eeUnlockModal('unlock'); });
  byId('threadNoticeUnlockBtn')?.addEventListener('click', () => openE2eeUnlockModal('unlock'));
  byId('threadNoticeSetupBtn')?.addEventListener('click', () => openE2eeUnlockModal('setup'));

  byId('dmMobileBackBtn')?.addEventListener('click', () => {
    state.mobileThreadOpen = false;
    state.dmInfoOpen = false;
    state.draftChatRecipientId = null;
    renderMessages();
  });
  byId('dmGroupHeaderInfoBtn')?.addEventListener('click', () => { state.dmInfoOpen = !state.dmInfoOpen; renderMessages(); });
  byId('toggleDmInfoBtn')?.addEventListener('click', () => { state.dmInfoOpen = !state.dmInfoOpen; renderMessages(); });
  byId('closeDmInfoBtn')?.addEventListener('click', () => { state.dmInfoOpen = false; renderMessages(); });
  panel.querySelectorAll('[data-jump-shared]').forEach((btn) => btn.addEventListener('click', () => openArtworkOnMap(btn.dataset.jumpShared)));
  panel.querySelectorAll('[data-delete-msg]').forEach((btn) =>
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetMsg = msgs.find((x) => x.id === btn.dataset.deleteMsg);
      if (targetMsg) confirmDeleteMessage(targetMsg);
    })
  );
  panel.querySelectorAll('[data-report-msg]').forEach((btn) =>
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const targetMsg = msgs.find((x) => x.id === btn.dataset.reportMsg);
      if (!targetMsg) return;
      const dec = getDecryptedMessageState(targetMsg);
      openReportModal({
        type: 'USER',
        userId: targetMsg.sender_id,
        messageQuote: dec.text || '',
        wasEncrypted: Boolean(targetMsg.is_encrypted)
      });
    })
  );

  if (conv) {
    byId('dmToggleChatMuteBtn')?.addEventListener('click', () => toggleChatMute(conv.id, !chatMuted));
    if (isGroup) {
      byId('renameGroupForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const submitBtn = form.querySelector('button[type="submit"]');
        const nextTitle = byId('renameGroupInput')?.value.trim() || '';
        if (nextTitle.length < 2) return toast('Gruppenname braucht mind. 2 Zeichen.', true);
        if (submitBtn) submitBtn.disabled = true;
        try {
          const res = await api(`/api/conversations/${encodeURIComponent(conv.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ title: nextTitle })
          });
          applyBootstrap(res.state);
          toast('Gruppenname aktualisiert.');
        } catch (err) {
          toast(err.message, true);
          if (submitBtn) submitBtn.disabled = false;
        }
      });
      byId('dmAddGroupMemberBtn')?.addEventListener('click', () => openAddGroupMemberModal(conv.id));
      panel.querySelectorAll('[data-remove-grp-member]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          const uid = btn.dataset.removeGrpMember;
          btn.disabled = true;
          try {
            const res = await api(`/api/conversations/${encodeURIComponent(conv.id)}/members/${encodeURIComponent(uid)}`, {
              method: 'DELETE'
            });
            applyBootstrap(res.state);
            const rotated = await rotateGroupKeyAfterRemoval(conv.id);
            toast(rotated ? 'Mitglied entfernt & Gruppenschlüssel rotiert.' : 'Mitglied entfernt.');
          } catch (err) {
            toast(err.message, true);
            btn.disabled = false;
          }
        })
      );
      byId('dmLeaveGroupBtn')?.addEventListener('click', () =>
        confirmDeleteConversation(conv.id, conv.title || 'Gruppe', { isGroup: true, mode: 'leave' })
      );
      byId('dmDeleteGroupAllBtn')?.addEventListener('click', () =>
        confirmDeleteConversation(conv.id, conv.title || 'Gruppe', { isGroup: true, mode: 'delete_all' })
      );
    } else if (otherUser) {
      byId('dmInfoReportBtn')?.addEventListener('click', () => openReportModal({ type: 'USER', userId: otherUser.id }));
      byId('dmInfoBlockBtn')?.addEventListener('click', () => (blockedByMe ? unblockUser(otherUser.id) : confirmBlockUser(otherUser.id)));
      byId('dmInfoDeleteChatBtn')?.addEventListener('click', () => confirmDeleteConversation(conv.id, otherUser.username));
    }
  }
  panel.querySelectorAll('[data-chat-media-idx]').forEach((tile) => tile.addEventListener('click', () => openLightbox(sharedArtworksInChat, Number(tile.dataset.chatMediaIdx))));

  byId('dmComposerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (form.dataset.submitting === '1') return;
    const input = byId('dmMessageInput');
    const submitBtn = form.querySelector('button[type="submit"]');
    const body = input.value.trim();
    if (!body) return;
    form.dataset.submitting = '1';
    if (submitBtn) submitBtn.disabled = true;
    input.value = '';
    try {
      const res = await sendChatMessage({
        conversationId: isDraft ? null : conv.id,
        recipientId: isDraft ? otherUser.id : null,
        plaintext: body
      });
      state.draftChatRecipientId = null;
      state.activeConversationId = res.conversation_id;
      applyBootstrap(res.state);
    } catch (err) {
      input.value = body;
      toast(err.message, true);
    } finally {
      delete form.dataset.submitting;
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

// ==================== VIEW 4: PROFILE ====================
function openUserProfile(userId, { fromPopState = false } = {}) {
  const target = getUser(userId);
  if (!target) {
    toast('Profil nicht gefunden.', true);
    return;
  }
  if (state.activeView !== 'profile') {
    state.profileReturnView = state.activeView;
  }
  state.profileUserId = userId;
  const ownCount = state.artworks.filter((aw) => isOwnArtwork(aw, userId)).length;
  state.profileTab = ownCount > 0 ? 'own' : 'found';
  state.dirtyViews.add('profile');
  switchView('profile', { skipHistory: true });

  if (!fromPopState && window.history?.pushState) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('profile', target.username);
      window.history.pushState({ view: 'profile', profileUserId: userId }, '', url.toString());
    } catch (_) {}
  }
}

function openForeignProfileOptionsModal(user) {
  const blockedByMe = isUserBlockedByMe(user.id);
  const muted = isUserMuted(user.id);
  byId('profileOptionsTitle').textContent = `@${user.username}`;
  const body = byId('profileOptionsBody');
  body.innerHTML = `
    <div class="option-menu-list">
      <button class="option-menu-btn" id="optCopyProfileLinkBtn">
        <div>Profil-Link kopieren<span class="option-menu-sub">Link zum Profil in die Zwischenablage kopieren</span></div>
      </button>
      <button class="option-menu-btn" id="optShareProfileDmBtn">
        <div>Profil im Chat teilen<span class="option-menu-sub">@${esc(user.username)} an einen Kontakt senden</span></div>
      </button>
      <button class="option-menu-btn" id="optMuteProfileBtn">
        <div>${muted ? 'Stummschaltung aufheben' : 'Nutzer stummschalten'}<span class="option-menu-sub">${muted ? 'Beiträge wieder einblenden' : 'Beiträge & Kommentare ausblenden'}</span></div>
      </button>
      <button class="option-menu-btn danger" id="optBlockProfileBtn">
        <div>${blockedByMe ? 'Blockierung aufheben' : 'Nutzer blockieren'}<span class="option-menu-sub">Sperrt Nachrichten und Kommentare gegenseitig</span></div>
      </button>
      <button class="option-menu-btn danger" id="optReportProfileBtn">
        <div>Nutzer melden<span class="option-menu-sub">Bei Belästigung, Bedrohung oder Regelverstößen</span></div>
      </button>
    </div>
  `;

  byId('optCopyProfileLinkBtn').addEventListener('click', async () => {
    const url = `${window.location.origin}/?profile=${encodeURIComponent(user.username)}`;
    try { await navigator.clipboard.writeText(url); } catch (_) {}
    byId('profileOptionsModal').classList.add('hidden');
    toast('Profil-Link kopiert.');
  });

  byId('optShareProfileDmBtn').addEventListener('click', () => {
    byId('profileOptionsModal').classList.add('hidden');
    if (!isSignedIn() || !isMyChatTrusted()) {
      openChatLockedModal('Um Profile im Chat zu teilen');
      return;
    }
    state.openUserListModalState = { mode: 'shareProfile', sharedUserId: user.id, query: '' };
    renderUserListModal();
    byId('userListModal').classList.remove('hidden');
    setTimeout(() => byId('userListSearchInput')?.focus(), 40);
  });

  byId('optMuteProfileBtn').addEventListener('click', () => {
    byId('profileOptionsModal').classList.add('hidden');
    muted ? unmuteUser(user.id) : muteUser(user.id);
  });

  byId('optBlockProfileBtn').addEventListener('click', () => {
    byId('profileOptionsModal').classList.add('hidden');
    blockedByMe ? unblockUser(user.id) : confirmBlockUser(user.id);
  });

  byId('optReportProfileBtn').addEventListener('click', () => {
    byId('profileOptionsModal').classList.add('hidden');
    openReportModal({ type: 'USER', userId: user.id });
  });

  byId('profileOptionsModal').classList.remove('hidden');
}

function renderProfile() {
  const container = byId('profileContainer');
  const user = state.profileUserId ? getUser(state.profileUserId) : state.currentUser;
  if (!user) {
    container.innerHTML = `
      <div class="guest-empty-card">
        <h2>Dein anonymes Profil</h2>
        <p>Erstelle ein Konto mit Pseudonym und Passwort — ganz ohne E-Mail-Adresse. Speichere Spots in Listen, lade Fotos hoch und verwalte deine Privatsphäre.</p>
        <div class="guest-empty-actions">
          <button type="button" class="btn btn-primary" id="profGuestRegisterBtn">Konto erstellen</button>
          <button type="button" class="btn btn-ghost" id="profGuestLoginBtn">Anmelden</button>
        </div>
        <button type="button" class="text-link" id="profGuestLegalBtn" style="margin-top:8px">Datenschutz, AGB, Disclaimer & Meldestelle</button>
      </div>
    `;
    byId('profGuestRegisterBtn')?.addEventListener('click', () => openAuthModal('register'));
    byId('profGuestLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
    byId('profGuestLegalBtn')?.addEventListener('click', () => openLegalModal('privacy'));
    return;
  }

  const isMe = Boolean(state.activeUserId && user.id === state.activeUserId);
  const blockedByMe = isUserBlockedByMe(user.id);
  const blockedAny = isUserBlocked(user.id);
  const muted = isUserMuted(user.id);
  const myPendingApprovals = isMe ? getMyPendingApprovals() : [];

  const linkedArtist = state.artists.find((a) => a.linked_user_id === user.id);
  const allUploads = state.artworks.filter((a) => a.uploader_id === user.id && (isMe || !a.anonymous_upload));
  const ownArt = allUploads.filter((a) => isOwnArtwork(a, user.id));
  const foundArt = allUploads.filter((a) => !isOwnArtwork(a, user.id));
  const followerCount = getFollowerCount(user.id);
  const followingCount = getFollowingCount(user.id);
  const followsMe = !isMe && isFollowedByUser(user.id);
  const returnViewLabels = { map: 'Zur Karte', explore: 'Zu Entdecken', messages: 'Zurück zum Chat', admin: 'Zum Admin-Center' };

  const savedItems = isMe
    ? state.savedArtworks
        .map((s) => ({ ...s, artwork: getArtwork(s.artwork_id) }))
        .filter((x) => x.artwork && !isArtworkHiddenBySafety(x.artwork))
    : [];
  const savedListNames = [...new Set(savedItems.map((s) => s.list_name))];
  const filteredSavedArtworks = savedItems
    .filter((s) => state.savedListFilter === 'ALL' || s.list_name === state.savedListFilter)
    .map((s) => s.artwork);

  const visibleArtList =
    state.profileTab === 'own' ? ownArt : state.profileTab === 'saved' ? filteredSavedArtworks : foundArt;

  container.innerHTML = `
    ${
      !isMe && state.profileReturnView
        ? `<div class="profile-back-bar">
             <button type="button" class="btn btn-sm btn-ghost" id="profileBackBtn">${SVG.back}<span>${esc(returnViewLabels[state.profileReturnView] || 'Zurück')}</span></button>
           </div>`
        : ''
    }
    ${
      !isMe && blockedAny
        ? `<div class="safety-banner">
            <span>@${esc(user.username)} ist blockiert.</span>
            ${blockedByMe ? `<button class="btn btn-sm btn-ghost" id="bannerUnblockBtn">Aufheben</button>` : ''}
          </div>`
        : ''
    }
    ${
      !isMe && muted && !blockedAny
        ? `<div class="safety-banner muted-banner">
            <span>@${esc(user.username)} ist stummgeschaltet.</span>
            <button class="btn btn-sm btn-ghost" id="bannerUnmuteBtn">Aufheben</button>
          </div>`
        : ''
    }

    <div class="profile-hero">
      <div class="profile-identity">
        ${avatarHtml(user, 'lg')}
        <div style="min-width:0">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <h1 style="font-size:21px">@${esc(user.username)}</h1>
            ${user.role === 'ADMIN' || user.role === 'MODERATOR' ? `<span class="role-badge ${esc(user.role)}">${esc(user.role)}</span>` : ''}
            ${followsMe ? `<span class="follows-you-pill">Folgt dir</span>` : ''}
            ${linkedArtist ? `<span class="pill-tag" style="cursor:default">${esc(linkedArtist.name)}</span>` : ''}
          </div>
          <p class="muted" style="margin-top:4px;max-width:520px">${linkifyUserMentionsHtml(user.bio)}</p>
          <div class="profile-meta-row">
            <span class="profile-joined-tag" title="Beitrittsdatum">Beigetreten am ${esc(formatDateDE(user.created_at))}${formatMemberDuration(user.created_at) ? ` · ${esc(formatMemberDuration(user.created_at))}` : ''}</span>
            ${chatTrustBadgeHtml(user)}
          </div>
        </div>
      </div>

      <div class="profile-hero-right">
        <div class="profile-stats">
          <div class="stat-block"><div class="stat-val">${allUploads.length}</div><div class="stat-label">Beiträge</div></div>
          <button type="button" class="stat-block stat-block-btn" data-open-follows="${esc(user.id)}" data-follows-tab="followers">
            <div class="stat-val">${followerCount}</div>
            <div class="stat-label">Follower</div>
          </button>
          <button type="button" class="stat-block stat-block-btn" data-open-follows="${esc(user.id)}" data-follows-tab="following">
            <div class="stat-val">${followingCount}</div>
            <div class="stat-label">Folgt</div>
          </button>
        </div>

        <div class="safety-actions-bar">
          ${
            isMe
              ? `<button class="btn btn-primary btn-sm" id="profileUploadBtn">Beitrag erstellen</button>`
              : `
                ${followButtonHtml(user.id)}
                ${
                  !blockedAny && user.allow_dms !== 'NONE' && isMyChatTrusted() && user.chat_trusted
                    ? `<button class="btn btn-ghost btn-sm" id="messageProfileUserBtn">Nachricht</button>`
                    : !blockedAny && user.allow_dms !== 'NONE' && isSignedIn() && !isMyChatTrusted()
                      ? `<button class="btn btn-ghost btn-sm" id="lockedMessageProfileBtn" title="E2EE-Chat noch gesperrt — klicken für Freischalt-Stand">${SVG.lock}<span>Nachricht</span></button>`
                      : ''
                }
                <button class="btn btn-ghost btn-sm" id="openForeignOptionsBtn" aria-label="Optionen">${SVG.more}<span>Optionen</span></button>
              `
          }
        </div>
      </div>
    </div>

    ${
      !isMe && blockedAny
        ? `<div class="muted" style="padding:36px 0;text-align:center">Inhalte dieses Profils sind ausgeblendet.</div>`
        : `
      <div class="profile-tabs">
        <button class="btn-chip${state.profileTab === 'own' ? ' active' : ''}" data-prof-tab="own">Eigene Kunst (${ownArt.length})</button>
        <button class="btn-chip${state.profileTab === 'found' ? ' active' : ''}" data-prof-tab="found">Gefunden (${foundArt.length})</button>
        ${
          isMe
            ? `
          <button class="btn-chip${state.profileTab === 'saved' ? ' active' : ''}" data-prof-tab="saved">Gespeichert (${savedItems.length})</button>
          <button class="btn-chip${state.profileTab === 'safety' ? ' active' : ''}" data-prof-tab="safety">
            Einstellungen${myPendingApprovals.length > 0 ? ` (${myPendingApprovals.length})` : ''}
          </button>
        `
            : ''
        }
      </div>

      ${
        state.profileTab === 'safety' && isMe
          ? renderSafetySettingsHtml(user, myPendingApprovals)
          : `
        ${
          state.profileTab === 'saved' && isMe
            ? `<div class="saved-lists-bar">
                <button class="btn-chip${state.savedListFilter === 'ALL' ? ' active' : ''}" data-saved-list="ALL">Alle (${savedItems.length})</button>
                ${savedListNames
                  .map((ln) => `<button class="btn-chip${state.savedListFilter === ln ? ' active' : ''}" data-saved-list="${esc(ln)}">${esc(ln)} (${savedItems.filter((s) => s.list_name === ln).length})</button>`)
                  .join('')}
              </div>`
            : ''
        }
        <div class="artwork-grid" id="profileArtGrid">
          ${
            visibleArtList.length === 0
              ? `<div class="muted" style="padding:28px 0">Noch keine Einträge vorhanden.</div>`
              : visibleArtList.map((aw) => renderArtworkCard(aw)).join('')
          }
        </div>
      `
      }
    `
    }

    <div class="inline-legal-footer">
      <button type="button" data-open-guide="manifest">Leitfaden</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-store-submit="1">Submit</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="privacy">Datenschutz</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="terms">AGB</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="disclaimer">Disclaimer</button>
      <span aria-hidden="true">·</span>
      <button type="button" class="legal-report-link" data-open-legal="report">Inhalt melden</button>
    </div>
  `;

  container.querySelectorAll('[data-prof-tab]').forEach((btn) => btn.addEventListener('click', () => { state.profileTab = btn.dataset.profTab; renderProfile(); }));
  container.querySelectorAll('[data-saved-list]').forEach((btn) => btn.addEventListener('click', () => { state.savedListFilter = btn.dataset.savedList; renderProfile(); }));

  const artGrid = byId('profileArtGrid');
  if (artGrid) wireCardGridActions(artGrid, visibleArtList);

  byId('messageProfileUserBtn')?.addEventListener('click', () => startOrOpenChatWith(user.id));
  byId('lockedMessageProfileBtn')?.addEventListener('click', () => openChatLockedModal(`Um @${user.username} im E2EE-Chat zu schreiben`));
  byId('profileBackBtn')?.addEventListener('click', () => {
    const dest = state.profileReturnView || 'map';
    state.profileReturnView = null;
    switchView(dest);
  });
  byId('profileUploadBtn')?.addEventListener('click', () => openUploadModal());
  byId('openForeignOptionsBtn')?.addEventListener('click', () => openForeignProfileOptionsModal(user));
  byId('bannerUnblockBtn')?.addEventListener('click', () => unblockUser(user.id));
  byId('bannerUnmuteBtn')?.addEventListener('click', () => unmuteUser(user.id));

  byId('dmPrivacySelect')?.addEventListener('change', (e) => toggleDmPrivacy(e.target.value));
  container.querySelectorAll('[data-safety-unblock]').forEach((btn) => btn.addEventListener('click', () => unblockUser(btn.dataset.safetyUnblock)));
  container.querySelectorAll('[data-safety-unmute]').forEach((btn) => btn.addEventListener('click', () => unmuteUser(btn.dataset.safetyUnmute)));
  container.querySelectorAll('[data-resolve-req]').forEach((btn) => btn.addEventListener('click', () => resolveStatusRequest(btn.dataset.resolveReq, btn.dataset.resolveAct)));

  // Profile Editor (Bio & Avatar Color)
  container.querySelectorAll('[data-edit-avatar-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('[data-edit-avatar-color]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      byId('editAvatarColorInput').value = btn.dataset.editAvatarColor;
    });
  });

  byId('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          bio: byId('editBioInput').value.trim(),
          avatar_color: byId('editAvatarColorInput').value
        })
      });
      applyBootstrap(res.state);
      toast('Profil gespeichert.');
    } catch (err) { toast(err.message, true); }
  });

  byId('changePasswordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cur = byId('curPasswordInput').value;
    const next = byId('newPasswordInput').value;
    try {
      const patchBody = { current_password: cur, new_password: next };
      let rewrappedKey = null;
      let separateVaultKept = false;
      if (hasE2eeSupport() && state.currentUser?.encrypted_private_key) {
        try {
          const rw = await window.SprayMapE2EE.rewrapPrivateKeyVault(state.currentUser.encrypted_private_key, cur, next);
          patchBody.encrypted_private_key = rw.encryptedPrivateKey;
          rewrappedKey = rw.nonExtractablePrivateKey;
        } catch (_) {
          // Wenn der Nutzer ein eigenes Zero-Knowledge Tresor-Passwort gesetzt hat, bleibt dieses unberuehrt!
          separateVaultKept = true;
        }
      }
      const res = await api('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify(patchBody)
      });
      if (rewrappedKey && state.activeUserId) {
        await window.SprayMapE2EE.storePrivateKey(state.activeUserId, rewrappedKey);
        state.e2ee.privateKey = rewrappedKey;
        state.e2ee.unlocked = true;
      }
      byId('curPasswordInput').value = '';
      byId('newPasswordInput').value = '';
      applyBootstrap(res.state);
      toast(
        separateVaultKept
          ? 'Login-Passwort aktualisiert & andere Sitzungen beendet (dein separates E2EE-Tresor-Passwort bleibt unverändert).'
          : 'Passwort & E2EE-Tresor aktualisiert (andere Sitzungen wurden beendet).'
      );
    } catch (err) { toast(err.message, true); }
  });

  byId('settingsE2eeSetupBtn')?.addEventListener('click', () => openE2eeUnlockModal('setup'));
  byId('settingsE2eeUnlockBtn')?.addEventListener('click', () => openE2eeUnlockModal('unlock'));
  byId('settingsE2eeRewrapBtn')?.addEventListener('click', () => openE2eeSeparatePassphraseModal());
  byId('settingsOpenAdminInvitesBtn')?.addEventListener('click', () => {
    state.admin.tab = 'invites';
    switchView('admin');
  });
  byId('settingsRedeemInviteForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = byId('settingsRedeemInviteInput')?.value.trim();
    if (!code) return;
    try {
      const res = await api('/api/chat-invites/redeem', {
        method: 'POST',
        body: JSON.stringify({ code })
      });
      applyBootstrap(res.state);
      toast('Einladungscode eingelöst — E2EE-Chat freigeschaltet!');
    } catch (err) { toast(err.message, true); }
  });

  byId('settingsLegalBtn')?.addEventListener('click', () => openLegalModal('privacy'));
  byId('settingsExportDataBtn')?.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/users/me/export', { credentials: 'same-origin' });
      if (!res.ok) throw new Error('Datenexport fehlgeschlagen.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `spraymap-datenexport-${state.currentUser ? state.currentUser.username : 'konto'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Datenexport heruntergeladen (Art. 20 DSGVO).');
    } catch (err) { toast(err.message, true); }
  });
  byId('settingsMapConsentBtn')?.addEventListener('click', () => {
    if (hasMapConsent()) revokeMapConsent();
    else grantMapConsent(true);
    renderProfile();
  });
  byId('settingsLogoutBtn')?.addEventListener('click', () => logoutCurrentUser());
  byId('settingsDeleteAccountBtn')?.addEventListener('click', () => confirmDeleteAccount());
}

function renderSafetySettingsHtml(user, myPendingApprovals) {
  const blockedUsers = state.safety.blocked_ids.map(getUser).filter(Boolean);
  const mutedUsers = state.safety.muted_ids.map(getUser).filter(Boolean);

  return `
    <div class="safety-grid">
      <div class="safety-card">
        <h3>Profil bearbeiten</h3>
        <form id="editProfileForm" style="display:flex;flex-direction:column;gap:10px">
          <div class="form-field">
            <label class="mini-label">Kurz-Bio</label>
            <input type="text" id="editBioInput" class="input-dark" value="${esc(user.bio)}" maxlength="240" placeholder="Über dich (anonym)…" />
          </div>
          <div class="form-field">
            <label class="mini-label">Avatar-Farbe</label>
            <div class="color-swatches">
              ${AVATAR_SWATCHES.map(
                (col) => `<button type="button" class="color-swatch${user.avatar_color === col ? ' active' : ''}" data-edit-avatar-color="${col}" style="background:${col}" aria-label="${col}"></button>`
              ).join('')}
            </div>
            <input type="hidden" id="editAvatarColorInput" value="${esc(user.avatar_color)}" />
          </div>
          <div>
            <button type="submit" class="btn btn-sm btn-primary">Änderungen speichern</button>
          </div>
        </form>
      </div>

      <div class="safety-card">
        <h3>Privatsphäre</h3>
        <div class="form-field">
          <label class="mini-label">Direktnachrichten</label>
          <select id="dmPrivacySelect" class="input-dark">
            <option value="ALL" ${user.allow_dms !== 'NONE' ? 'selected' : ''}>Alle außer blockierte Nutzer</option>
            <option value="NONE" ${user.allow_dms === 'NONE' ? 'selected' : ''}>Keine Direktnachrichten empfangen</option>
          </select>
        </div>
        <p class="subtle-meta">Dein Profil zeigt nur dein Pseudonym — niemals Klarnamen, E-Mail oder EXIF-Metadaten.</p>
      </div>

      <div class="safety-card">
        <h3>Offene Freigaben (${myPendingApprovals.length})</h3>
        ${
          myPendingApprovals.length === 0
            ? `<div class="muted">Keine offenen Änderungsvorschläge.</div>`
            : myPendingApprovals
                .map((sr) => {
                  const aw = getArtwork(sr.artwork_id);
                  const reqUser = getUser(sr.requester_id);
                  return `
                  <div class="approval-banner">
                    <div>
                      <strong>${esc(aw ? aw.title : sr.artwork_id)} → ${esc(statusLabel(sr.proposed_status))}</strong>
                      <div class="muted" style="font-size:12px">@${esc(reqUser ? reqUser.username : 'nutzer')}: „${esc(sr.reason)}“</div>
                    </div>
                    <div class="approval-actions">
                      <button class="btn btn-sm btn-primary" data-resolve-req="${esc(sr.id)}" data-resolve-act="APPROVE">Bestätigen</button>
                      <button class="btn btn-sm btn-danger" data-resolve-req="${esc(sr.id)}" data-resolve-act="REJECT">Ablehnen</button>
                    </div>
                  </div>
                `;
                })
                .join('')
        }
      </div>

      <div class="safety-card">
        <h3>Ende-zu-Ende-Verschlüsselung (Chats)</h3>
        ${
          state.currentUser?.public_key
            ? `
              <p class="muted" style="font-size:12px">
                Status: <strong style="color:var(--green)">${state.e2ee.unlocked ? '🔒 Aktiv & auf diesem Gerät entsperrt' : '🔒 Aktiviert (auf diesem Gerät gesperrt)'}</strong>
              </p>
              ${
                state.e2ee.fingerprints.get(state.activeUserId)
                  ? `<div class="e2ee-fingerprint-box"><span class="subtle-meta">Dein Schlüssel-Fingerabdruck (ECDH P-256)</span><code>${esc(state.e2ee.fingerprints.get(state.activeUserId))}</code></div>`
                  : ''
              }
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${!state.e2ee.unlocked ? `<button type="button" class="btn btn-sm btn-primary" id="settingsE2eeUnlockBtn">Schlüssel entsperren</button>` : ''}
                <button type="button" class="btn btn-sm btn-ghost" id="settingsE2eeRewrapBtn">Eigenes Tresor-Passwort (Zero-Knowledge)</button>
              </div>
            `
            : `
              <p class="muted" style="font-size:12px">Aktiviere E2EE, damit deine 1:1- und Gruppen-Nachrichten direkt im Browser verschlüsselt werden und für Server & Datenbank unlesbar bleiben.</p>
              <div><button type="button" class="btn btn-sm btn-primary" id="settingsE2eeSetupBtn">🔒 E2EE jetzt aktivieren</button></div>
            `
        }
      </div>

      <div class="safety-card">
        <h3>E2EE-Chat-Zugang</h3>
        ${
          user.chat_trust?.trusted
            ? `
              <p class="muted" style="font-size:12px">
                Status: <strong style="color:var(--green)">Freigeschaltet</strong> — dein Account kann den Ende-zu-Ende-verschlüsselten Chat voll nutzen.
              </p>
              ${
                user.role === 'ADMIN'
                  ? `<div style="margin-top:4px">
                       <button type="button" class="btn btn-sm btn-primary" id="settingsOpenAdminInvitesBtn">Einmal-Codes im Admin-Center verwalten →</button>
                     </div>`
                  : `<p class="subtle-meta">Einmal-Einladungscodes für neue Konten werden ausschließlich von Admins vergeben.</p>`
              }
            `
            : `
              <p class="muted" style="font-size:12px">
                ${
                  user.chat_trust?.revoked
                    ? 'Dein Chat-Zugang wurde administrativ gesperrt.'
                    : `Fortschritt: ${user.chat_trust?.account_age_days || 0}/${user.chat_trust?.min_age_days || 14} Tage Mitglied · ${user.chat_trust?.interaction_points || 0}/${user.chat_trust?.min_points || 5} Community-Punkte.`
                }
              </p>
              ${
                !user.chat_trust?.revoked
                  ? `<form id="settingsRedeemInviteForm" class="trust-invite-form">
                       <input type="text" id="settingsRedeemInviteInput" class="input-dark" placeholder="Admin-Code: SM-XXXX-XXXX" maxlength="24" required autocomplete="off" />
                       <button type="submit" class="btn btn-sm btn-primary">Einlösen</button>
                     </form>`
                  : ''
              }
            `
        }
      </div>

      <div class="safety-card">
        <h3>Passwort ändern</h3>
        <p class="muted" style="font-size:12px">Hinweis: Da dein Konto mit keiner E-Mail-Adresse verknüpft ist, kann ein vergessenes Passwort nicht wiederhergestellt werden. Merke dir dein neues Passwort gut.</p>
        <form id="changePasswordForm" style="display:flex;flex-direction:column;gap:10px">
          <input type="password" id="curPasswordInput" class="input-dark" placeholder="Aktuelles Passwort" autocomplete="current-password" required />
          <input type="password" id="newPasswordInput" class="input-dark" placeholder="Neues Passwort (mind. 8 Zeichen)" autocomplete="new-password" minlength="8" required />
          <div>
            <button type="submit" class="btn btn-sm btn-ghost">Passwort aktualisieren</button>
          </div>
        </form>
      </div>

      <div class="safety-card">
        <h3>Blockierte Nutzer (${blockedUsers.length})</h3>
        ${
          blockedUsers.length === 0
            ? `<div class="muted">Niemand blockiert.</div>`
            : blockedUsers.map((u) => `<div class="safety-list-item"><button type="button" class="user-list-identity" data-open-profile="${esc(u.id)}">${avatarHtml(u, 'sm')} <span class="user-list-name">@${esc(u.username)}</span></button><button class="btn btn-sm btn-ghost" data-safety-unblock="${esc(u.id)}">Aufheben</button></div>`).join('')
        }
      </div>

      <div class="safety-card">
        <h3>Stummgeschaltete Nutzer (${mutedUsers.length})</h3>
        ${
          mutedUsers.length === 0
            ? `<div class="muted">Niemand stummgeschaltet.</div>`
            : mutedUsers.map((u) => `<div class="safety-list-item"><button type="button" class="user-list-identity" data-open-profile="${esc(u.id)}">${avatarHtml(u, 'sm')} <span class="user-list-name">@${esc(u.username)}</span></button><button class="btn btn-sm btn-ghost" data-safety-unmute="${esc(u.id)}">Aufheben</button></div>`).join('')
        }
      </div>

      <div class="safety-card danger-zone" style="grid-column:1 / -1">
        <h3>Konto, Datenschutz & Rechte (DSGVO)</h3>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-ghost" id="settingsLegalBtn">Datenschutz, AGB & Meldestelle</button>
            <button type="button" class="btn btn-sm btn-ghost" id="settingsExportDataBtn">Daten exportieren (JSON)</button>
            <button type="button" class="btn btn-sm btn-ghost" id="settingsMapConsentBtn">${
              hasMapConsent() ? 'Karten-Einwilligung widerrufen' : 'Externe Karte aktivieren'
            }</button>
            <button type="button" class="btn btn-sm btn-ghost" id="settingsLogoutBtn">Abmelden</button>
          </div>
          <button type="button" class="btn btn-sm btn-danger" id="settingsDeleteAccountBtn">Konto dauerhaft löschen</button>
        </div>
      </div>
    </div>
  `;
}

function confirmDeleteAccount() {
  if (!requireSignedIn()) return;
  byId('confirmTitle').textContent = 'Konto dauerhaft löschen?';
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:12px">
      Dein Account (@${esc(state.currentUser.username)}), deine gespeicherten Listen, Chats, Kommentare und Sitzungen werden dauerhaft entfernt (Art. 17 DSGVO).
    </p>
    <form id="confirmDeleteAccountForm" style="display:flex;flex-direction:column;gap:12px">
      <label class="inline-check">
        <input type="checkbox" id="deleteAccountUploadsCheck" checked />
        <span>Auch alle meine hochgeladenen Fotos & Bilddateien endgültig löschen</span>
      </label>
      <p class="subtle-meta" style="margin-top:-6px">
        Hinweis: Wenn du den Haken entfernst, bleiben deine Fotos anonym ohne Kontoverknüpfung im öffentlichen Archiv erhalten. Freiwillige Kontaktangaben aus Submit-Einreichungen und Meldungen werden in jedem Fall gelöscht bzw. anonymisiert.
      </p>
      <div>
        <label class="mini-label">Passwort zur Bestätigung *</label>
        <input type="password" id="deleteAccountPassword" class="input-dark" required autocomplete="current-password" />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
        <button type="submit" class="btn btn-danger" id="confirmDeleteAccountBtn">Konto löschen</button>
      </div>
    </form>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('confirmDeleteAccountForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = byId('confirmDeleteAccountBtn');
    if (btn) btn.disabled = true;
    try {
      const prevUid = state.activeUserId;
      const res = await api('/api/users/me', {
        method: 'DELETE',
        body: JSON.stringify({
          password: byId('deleteAccountPassword').value,
          delete_uploads: byId('deleteAccountUploadsCheck').checked
        })
      });
      if (window.SprayMapE2EE) await window.SprayMapE2EE.clearPrivateKey(prevUid);
      resetLocalE2eeMemory();
      byId('confirmModal').classList.add('hidden');
      state.profileUserId = null;
      state.activeConversationId = null;
      applyBootstrap(res.state);
      switchView('map');
      toast('Konto und Daten wurden dauerhaft gelöscht.');
    } catch (err) {
      toast(err.message, true);
      if (btn) btn.disabled = false;
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

async function startOrOpenChatWith(recipientId) {
  if (!requireSignedIn('Melde dich an, um Direktnachrichten zu senden.')) return;
  if (!isMyChatTrusted()) {
    openChatLockedModal('Um Direktnachrichten zu senden');
    return;
  }
  if (!recipientId || recipientId === state.activeUserId) return;
  let existing = state.conversations.find(
    (c) => !c.is_group && c.participant_ids.includes(state.activeUserId) && c.participant_ids.includes(recipientId)
  );
  if (existing) {
    state.draftChatRecipientId = null;
    state.activeConversationId = existing.id;
    state.mobileThreadOpen = true;
    switchView('messages');
    selectConversation(existing.id);
    setTimeout(() => byId('dmMessageInput')?.focus(), 50);
    return;
  }
  // Sauberer Entwurfs-Chat statt ungefragter automatischer „Hey!“-Nachricht
  state.activeConversationId = null;
  state.draftChatRecipientId = recipientId;
  state.mobileThreadOpen = true;
  state.dmInfoOpen = false;
  switchView('messages');
  renderMessages();
  setTimeout(() => byId('dmMessageInput')?.focus(), 50);
}

// ==================== GLOBAL SEARCH ====================
let searchTimer = null;
let globalSearchSeq = 0;
function handleGlobalSearchInput(value) {
  clearTimeout(searchTimer);
  const dropdown = byId('searchDropdown');
  if (!value.trim()) {
    globalSearchSeq++;
    dropdown.classList.add('hidden');
    return;
  }
  const reqSeq = ++globalSearchSeq;
  searchTimer = setTimeout(async () => {
    try {
      const data = await api(`/api/search?q=${encodeURIComponent(value.trim())}`);
      if (reqSeq !== globalSearchSeq) return;
      const q = value.trim().toLowerCase();
      const osmMatches = Array.from(state.osmTransitLines.values())
        .filter((l) => l.code.toLowerCase().includes(q) || l.name.toLowerCase().includes(q) || (l.operator || '').toLowerCase().includes(q))
        .map((l) => ({ ...l, artwork_count: getTransitLineArtworks(l.id).length }))
        .slice(0, 4);
      const mergedLines = [...(data.lines || []), ...osmMatches.filter((o) => !(data.lines || []).some((d) => d.id === o.id))];
      renderSearchDropdown({ ...data, lines: mergedLines.slice(0, 6) });
    } catch (_) {}
  }, 120);
}

function renderSearchDropdown(data) {
  const dropdown = byId('searchDropdown');
  const hasAny = data.users.length || (data.lines && data.lines.length) || (data.stores && data.stores.length) || (data.halls && data.halls.length) || data.categories.length || data.artworks.length;
  if (!hasAny) {
    dropdown.innerHTML = `<div class="search-empty">Keine Treffer für „${esc(data.query)}“.</div>`;
    dropdown.classList.remove('hidden');
    return;
  }

  let html = '';

  if (data.halls && data.halls.length) {
    html += `<div class="search-section-title"><span>Halls of Fame (legal)</span><span>${data.halls.length}</span></div>`;
    html += data.halls
      .map(
        (h) => `
      <button class="search-item" data-s-hall="${esc(h.id)}">
        <span class="transit-code-badge" style="background:#14532d">HOF</span>
        <div class="search-item-main">
          <div class="search-item-title">${esc(h.name)}</div>
          <div class="search-item-sub">${esc(h.city)} · ${esc(h.address)}</div>
        </div>
      </button>
    `
      )
      .join('');
  }

  if (data.stores && data.stores.length) {
    html += `<div class="search-section-title"><span>Graffiti-Shops</span><span>${data.stores.length}</span></div>`;
    html += data.stores
      .map(
        (st) => `
      <button class="search-item" data-s-store="${esc(st.id)}">
        <span class="transit-code-badge" style="background:var(--store)">Shop</span>
        <div class="search-item-main">
          <div class="search-item-title">${esc(st.name)}</div>
          <div class="search-item-sub">${esc(st.address)}</div>
        </div>
      </button>
    `
      )
      .join('');
  }

  if (data.lines && data.lines.length) {
    html += `<div class="search-section-title"><span>S- & U-Bahn-Linien</span><span>${data.lines.length}</span></div>`;
    html += data.lines
      .map(
        (l) => `
      <button class="search-item" data-s-line="${esc(l.id)}">
        <span class="transit-code-badge" style="background:${safeCssColor(l.color)}">${esc(l.code)}</span>
        <div class="search-item-main">
          <div class="search-item-title">${esc(l.name)}</div>
          <div class="search-item-sub">${esc(l.city || l.operator)} · ${l.artwork_count} Bilder</div>
        </div>
      </button>
    `
      )
      .join('');
  }

  if (data.users.length) {
    html += `<div class="search-section-title"><span>Profile</span><span>${data.users.length}</span></div>`;
    html += data.users
      .map(
        (u) => `
      <button class="search-item" data-s-user="${esc(u.id)}">
        ${avatarHtml(u, 'sm')}
        <div class="search-item-main">
          <div class="search-item-title">@${esc(u.username)}</div>
          <div class="search-item-sub">${getFollowerCount(u.id)} Follower${u.bio ? ` · ${esc(u.bio)}` : ''}</div>
        </div>
      </button>
    `
      )
      .join('');
  }

  if (data.categories.length) {
    html += `<div class="search-section-title"><span>Kategorien & Künstler</span><span>${data.categories.length}</span></div>`;
    html += data.categories
      .map(
        (c) => `
      <button class="search-item" data-s-cat-type="${esc(c.type)}" data-s-cat-id="${esc(c.id)}">
        <div class="search-item-main">
          <div class="search-item-title">${esc(c.label)}</div>
          <div class="search-item-sub">${esc(c.sublabel)} · ${c.count}</div>
        </div>
      </button>
    `
      )
      .join('');
  }

  if (data.artworks.length) {
    html += `<div class="search-section-title"><span>Bilder</span><span>${data.artworks.length}</span></div>`;
    html += data.artworks
      .map((aw) => {
        const spot = aw.spot_id ? getSpot(aw.spot_id) : null;
        const line = aw.transit_line_id ? getTransitLine(aw.transit_line_id) : null;
        const loc = line ? `${line.city ? line.city + ' ' : ''}${line.code}` : spot ? spot.address_label.split(',')[0] : '';
        return `
          <button class="search-item" data-s-artwork="${esc(aw.id)}">
            <img class="search-thumb" src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="" />
            <div class="search-item-main">
              <div class="search-item-title">${esc(aw.title)}</div>
              <div class="search-item-sub">${esc(aw.style)} · ${esc(loc)}</div>
            </div>
          </button>
        `;
      })
      .join('');
  }

  dropdown.innerHTML = html;
  dropdown.classList.remove('hidden');

  const closeMobileSearch = () => {
    dropdown.classList.add('hidden');
    byId('appTopbar')?.classList.remove('mobile-search-open');
  };
  dropdown.querySelectorAll('[data-s-hall]').forEach((btn) => btn.addEventListener('click', () => { closeMobileSearch(); openHallDrawer(btn.dataset.sHall); }));
  dropdown.querySelectorAll('[data-s-store]').forEach((btn) => btn.addEventListener('click', () => { closeMobileSearch(); openStoreDrawer(btn.dataset.sStore); }));
  dropdown.querySelectorAll('[data-s-line]').forEach((btn) => btn.addEventListener('click', () => { closeMobileSearch(); openTransitLineDrawer(btn.dataset.sLine); }));
  dropdown.querySelectorAll('[data-s-user]').forEach((btn) => btn.addEventListener('click', () => { closeMobileSearch(); openUserProfile(btn.dataset.sUser); }));
  dropdown.querySelectorAll('[data-s-cat-type]').forEach((btn) =>
    btn.addEventListener('click', () => {
      closeMobileSearch();
      const { sCatType: type, sCatId: id } = btn.dataset;
      if (type === 'STYLE') jumpToExploreFilter({ style: id });
      else if (type === 'SURFACE') jumpToExploreFilter({ surface: id });
      else if (type === 'ARTIST') jumpToExploreFilter({ artistId: id });
      else if (type === 'TAG') jumpToExploreFilter({ tag: id });
    })
  );
  dropdown.querySelectorAll('[data-s-artwork]').forEach((btn) => btn.addEventListener('click', () => { closeMobileSearch(); openArtworkOnMap(btn.dataset.sArtwork); }));
}

// ==================== UPLOAD MODAL + MINI-MAP ====================
function openUploadModal(opts = {}) {
  if (!requireSignedIn('Erstelle ein anonymes Konto oder melde dich an, um Fotos hochzuladen.')) return;

  const startTransit = Boolean(opts.presetTransitLine);
  state.upload = {
    targetMode: startTransit ? 'TRANSIT' : 'SPOT',
    imageDataUrl: null,
    thumbnailDataUrl: null,
    imageMetaText: '',
    nearbyMatches: [],
    selectedMatchedSpotId: null,
    attachToMatched: true,
    markPreviousOverpainted: true
  };

  byId('uploadForm').reset();
  byId('uploadCapturedAt').value = new Date().toISOString().slice(0, 10);
  // Pflichtbestätigungen niemals vorangekreuzt (BGH / EuGH Planet49: aktive Einwilligung erforderlich)
  byId('uploadPanoramaCheck').checked = false;
  byId('uploadNoPersonsCheck').checked = false;

  byId('artistDatalist').innerHTML = state.artists.map((a) => `<option value="${esc(a.name)}"></option>`).join('');

  const allLines = getFocusedTransitLines();
  const fallbackLines = allLines.length > 0 ? allLines : getAllTransitLines();
  byId('uploadTransitLine').innerHTML =
    fallbackLines.length > 0
      ? fallbackLines
          .map((l) => `<option value="${esc(l.id)}">${esc(l.city ? l.city + ' · ' : '')}${esc(l.code)} — ${esc(l.name.slice(0, 32))}</option>`)
          .join('')
      : `<option value="">Zuerst auf der Karte in eine Stadt zoomen</option>`;

  if (opts.presetTransitLine) byId('uploadTransitLine').value = opts.presetTransitLine.id;

  let initLat = 52.5120;
  let initLng = 13.4050;
  if (opts.presetHall) {
    initLat = opts.presetHall.lat;
    initLng = opts.presetHall.lng;
    byId('uploadAddress').value = opts.presetHall.name;
    byId('uploadDistrict').value = opts.presetHall.city || '';
    const surfEl = byId('uploadSurface');
    if (surfEl) surfEl.value = 'Hall of Fame';
  } else if (opts.presetCoords) {
    initLat = opts.presetCoords.lat;
    initLng = opts.presetCoords.lng;
  } else if (opts.presetSpot) {
    initLat = opts.presetSpot.lat + 0.00004;
    initLng = opts.presetSpot.lng + 0.00004;
  } else if (state.map && !state.useFallbackMap) {
    const c = state.map.getCenter();
    initLat = c.lat;
    initLng = c.lng;
  }

  setUploadCoords(initLat, initLng, false);
  clearUploadPreview();
  setUploadTargetMode(state.upload.targetMode);

  byId('uploadModal').classList.remove('hidden');

  if (state.upload.targetMode === 'SPOT') {
    setTimeout(() => initUploadMiniMap(initLat, initLng), 50);
    runSpotMatchingCheck();
  }
}

function setUploadCoords(lat, lng, updateMiniMap = true) {
  const fLat = Number(lat).toFixed(5);
  const fLng = Number(lng).toFixed(5);
  byId('uploadLat').value = fLat;
  byId('uploadLng').value = fLng;
  byId('uploadCoordBadge').textContent = `${fLat}, ${fLng}`;
  if (updateMiniMap && state.miniMap && state.miniMapMarker) {
    state.miniMapMarker.setLngLat([Number(lng), Number(lat)]);
    state.miniMap.easeTo({ center: [Number(lng), Number(lat)], duration: 280 });
  }
}

function initUploadMiniMap(lat, lng) {
  const container = byId('uploadMiniMap');
  if (typeof window.maplibregl === 'undefined') {
    container.innerHTML = `<div class="muted" style="padding:18px;text-align:center">Karte nicht verfügbar.</div>`;
    return;
  }
  if (!hasMapConsent()) {
    container.innerHTML = `
      <div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:14px;text-align:center">
        <span class="muted" style="font-size:12px">Für die Karten-Vorschau werden Kartenkacheln von CARTO (Fastly CDN, USA) geladen — dabei wird deine IP-Adresse übertragen.</span>
        <button type="button" class="btn btn-sm btn-ghost" id="miniMapConsentBtn">Karten-Vorschau für diese Sitzung laden</button>
      </div>
    `;
    byId('miniMapConsentBtn')?.addEventListener('click', () => {
      grantMapConsent(false);
      container.innerHTML = '';
      initUploadMiniMap(lat, lng);
    });
    return;
  }

  if (state.miniMap) {
    requestAnimationFrame(() => {
      state.miniMap.resize();
      state.miniMap.jumpTo({ center: [lng, lat], zoom: 14.2 });
      state.miniMapMarker.setLngLat([lng, lat]);
    });
    return;
  }

  const mini = new window.maplibregl.Map({
    container,
    style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    center: [lng, lat],
    zoom: 14.2,
    attributionControl: false
  });

  const pinEl = document.createElement('div');
  pinEl.innerHTML = `<div style="width:16px;height:16px;border-radius:1px;transform:rotate(45deg);background:var(--accent);border:2.5px solid #ffffff;box-shadow:0 0 0 1.5px var(--text),0 4px 12px rgba(17,19,23,0.32)"></div>`;
  const marker = new window.maplibregl.Marker({ element: pinEl, draggable: true })
    .setLngLat([lng, lat])
    .addTo(mini);

  marker.on('dragend', () => {
    const pos = marker.getLngLat();
    setUploadCoords(pos.lat, pos.lng, false);
    runSpotMatchingCheck();
  });

  mini.on('click', (e) => {
    marker.setLngLat(e.lngLat);
    setUploadCoords(e.lngLat.lat, e.lngLat.lng, false);
    runSpotMatchingCheck();
  });

  state.miniMap = mini;
  state.miniMapMarker = marker;
}

function setUploadTargetMode(mode) {
  state.upload.targetMode = mode;
  byId('targetSpotBtn').classList.toggle('active', mode === 'SPOT');
  byId('targetTransitBtn').classList.toggle('active', mode === 'TRANSIT');
  byId('uploadSpotModeWrap').classList.toggle('hidden', mode !== 'SPOT');
  byId('uploadTransitModeWrap').classList.toggle('hidden', mode !== 'TRANSIT');
  byId('uploadSurfaceWrap').classList.toggle('hidden', mode === 'TRANSIT');
  byId('uploadStyleWrap').classList.toggle('hidden', mode === 'TRANSIT');
  if (mode === 'SPOT') {
    const lat = parseFloat(byId('uploadLat').value) || 52.50744;
    const lng = parseFloat(byId('uploadLng').value) || 13.45425;
    setTimeout(() => initUploadMiniMap(lat, lng), 40);
    runSpotMatchingCheck();
  }
}

function clearUploadPreview() {
  byId('uploadPreviewImg').removeAttribute('src');
  byId('uploadPreviewWrap').classList.add('hidden');
  byId('uploadPlaceholder').classList.remove('hidden');
  const meta = byId('uploadImageMeta');
  if (meta) {
    meta.textContent = '';
    meta.classList.add('hidden');
  }
}

function setUploadPreview(src, metaText = '') {
  byId('uploadPreviewImg').src = src;
  byId('uploadPreviewWrap').classList.remove('hidden');
  byId('uploadPlaceholder').classList.add('hidden');
  const meta = byId('uploadImageMeta');
  if (meta) {
    meta.textContent = metaText;
    meta.classList.toggle('hidden', !metaText);
  }
}

let spotMatchSeq = 0;
async function runSpotMatchingCheck() {
  const lat = parseFloat(byId('uploadLat').value);
  const lng = parseFloat(byId('uploadLng').value);
  const box = byId('spotMatchResult');
  const newSpotFields = byId('newSpotFields');
  if (Number.isNaN(lat) || Number.isNaN(lng)) return;

  const reqSeq = ++spotMatchSeq;
  try {
    const res = await api(`/api/spots/nearby?lat=${lat}&lng=${lng}&radius=15`);
    if (reqSeq !== spotMatchSeq) return;
    state.upload.nearbyMatches = res.matches;
    if (res.matches.length > 0) {
      const top = res.matches[0];
      state.upload.selectedMatchedSpotId = top.spot.id;
      box.className = 'spot-match-box matched';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <strong>Bekannte Wand in der Nähe (${top.distance_m} m)</strong>
        </div>
        <div class="match-card">
          ${top.latest_artwork ? `<img src="${esc(safeMediaUrl(top.latest_artwork.thumbnail_url))}" alt="" />` : ''}
          <div style="flex:1;min-width:0">
            <div style="font-weight:600">${esc(top.spot.address_label)}</div>
            <div class="subtle-meta">${top.artwork_count} vorhandene Bilder</div>
          </div>
        </div>
        <div style="display:flex;gap:12px;margin-top:8px;flex-wrap:wrap">
          <label class="inline-check"><input type="radio" name="spotMode" value="attach" ${state.upload.attachToMatched ? 'checked' : ''} /><span>An diese Wand anhängen</span></label>
          <label class="inline-check"><input type="radio" name="spotMode" value="new" ${!state.upload.attachToMatched ? 'checked' : ''} /><span>Neuer Ort</span></label>
        </div>
        <label id="markPrevWrap" class="inline-check ${state.upload.attachToMatched ? '' : 'hidden'}" style="margin-top:6px;font-size:12px">
          <input type="checkbox" id="markPrevOverpaintedCheck" ${state.upload.markPreviousOverpainted ? 'checked' : ''} />
          <span>Vorheriges Bild als übermalt markieren</span>
        </label>
      `;
      box.querySelectorAll('input[name="spotMode"]').forEach((r) => {
        r.addEventListener('change', (e) => {
          state.upload.attachToMatched = e.target.value === 'attach';
          newSpotFields.classList.toggle('hidden', state.upload.attachToMatched);
          byId('markPrevWrap').classList.toggle('hidden', !state.upload.attachToMatched);
        });
      });
      byId('markPrevOverpaintedCheck').addEventListener('change', (e) => { state.upload.markPreviousOverpainted = e.target.checked; });
      newSpotFields.classList.toggle('hidden', state.upload.attachToMatched);
    } else {
      state.upload.selectedMatchedSpotId = null;
      state.upload.attachToMatched = false;
      box.className = 'spot-match-box none';
      box.textContent = 'Neuer Standort — gib unten optional Straße und Stadt an.';
      newSpotFields.classList.remove('hidden');
    }
  } catch (_) {}
}

// ==================== SHARE & REPORT MODALS ====================
function openShareModal(artworkId) {
  const aw = getArtwork(artworkId);
  const spot = aw && aw.spot_id ? getSpot(aw.spot_id) : null;
  const line = aw && aw.transit_line_id ? getTransitLine(aw.transit_line_id) : null;
  if (!aw) return;

  const body = byId('shareModalBody');
  const previewHtml = `
    <div class="shared-artwork-card" style="cursor:default;margin-bottom:14px">
      <img src="${esc(safeMediaUrl(aw.thumbnail_url))}" alt="" />
      <div class="shared-aw-info">
        <div class="shared-aw-title">${esc(aw.title)}</div>
        <div class="shared-aw-sub">${esc(line ? `${line.city ? line.city + ' · ' : ''}${line.code}` : spot ? spot.address_label : '')}</div>
      </div>
    </div>
  `;

  // Wenn Gast oder Chat noch gesperrt: direkt im Teilen-Fenster zeigen, was zur Freischaltung nötig ist + Live-Stand!
  if (!isSignedIn() || !isMyChatTrusted()) {
    body.innerHTML = `${previewHtml}${renderChatTrustCompactHtml('Um diesen Beitrag im Chat zu teilen')}`;
    wireChatTrustCompactHandlers(body, {
      closeModalId: 'shareModal',
      onUnlocked: () => openShareModal(artworkId)
    });
    byId('shareModal').classList.remove('hidden');
    return;
  }

  const myGroups = state.conversations.filter((c) => c.is_group && c.participant_ids.includes(state.activeUserId));
  const recipients = sortUsersByFriendship(state.users.filter((u) => u.id !== state.activeUserId && !isUserBlocked(u.id) && u.allow_dms !== 'NONE'));
  if (myGroups.length === 0 && recipients.length === 0) {
    body.innerHTML = `
      <p class="muted" style="margin-bottom:14px">Aktuell sind noch keine Gruppen oder anderen Nutzer für Nachrichten verfügbar.</p>
      <div style="display:flex;justify-content:flex-end">
        <button type="button" class="btn btn-ghost" data-close-modal="shareModal">Schließen</button>
      </div>
    `;
    body.querySelector('[data-close-modal]').addEventListener('click', () => byId('shareModal').classList.add('hidden'));
    byId('shareModal').classList.remove('hidden');
    return;
  }

  body.innerHTML = `
    ${previewHtml}
    <form id="shareArtworkForm" style="display:flex;flex-direction:column;gap:12px">
      <div>
        <label class="mini-label">An Gruppe oder Kontakt</label>
        <select id="shareRecipientSelect" class="input-dark">
          ${
            myGroups.length > 0
              ? `<optgroup label="Gruppen">
                  ${myGroups.map((g) => `<option value="conv:${esc(g.id)}">Gruppe: ${esc(g.title || 'Gruppe')} (${g.participant_ids.length})</option>`).join('')}
                </optgroup>`
              : ''
          }
          ${
            recipients.length > 0
              ? `<optgroup label="Direktnachrichten">
                  ${recipients.map((u) => `<option value="user:${esc(u.id)}">@${esc(u.username)}</option>`).join('')}
                </optgroup>`
              : ''
          }
        </select>
      </div>
      <div>
        <label class="mini-label">Nachricht (optional)</label>
        <input type="text" id="shareMessageInput" class="input-dark" placeholder="Schau dir das mal an…" />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="shareModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary">Senden</button>
      </div>
    </form>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('shareModal').classList.add('hidden'));
  byId('shareArtworkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const targetVal = byId('shareRecipientSelect').value;
      const res = await sendChatMessage({
        conversationId: targetVal.startsWith('conv:') ? targetVal.slice(5) : null,
        recipientId: targetVal.startsWith('conv:') ? null : targetVal.startsWith('user:') ? targetVal.slice(5) : targetVal,
        plaintext: byId('shareMessageInput').value.trim(),
        sharedArtworkId: aw.id
      });
      byId('shareModal').classList.add('hidden');
      state.draftChatRecipientId = null;
      state.activeConversationId = res.conversation_id;
      state.mobileThreadOpen = true;
      applyBootstrap(res.state);
      toast('Im Chat geteilt.');
      switchView('messages');
    } catch (err) {
      toast(err.message, true);
      if (submitBtn) submitBtn.disabled = false;
    }
  });
  byId('shareModal').classList.remove('hidden');
}

const REPORT_REASONS_HTML = `
  <option value="PERSON_ERKENNBAR">Erkennbare Person, Gesicht oder Kfz-Kennzeichen (§ 22 KUG / DSGVO)</option>
  <option value="HASSREDE_SYMBOLE">Hassrede, Volksverhetzung oder verfassungsfeindliche Symbole (§§ 86a, 130 StGB)</option>
  <option value="STRAFTAT_GEWALT">Bedrohung, Gewaltverherrlichung oder Aufruf zu Straftaten</option>
  <option value="DOXXING_PRIVATSPHAERE">Veröffentlichung privater Daten, Klarnamen oder Privatgrundstücke</option>
  <option value="URHEBERRECHT">Urheberrechtsverletzung / keine Panoramafreiheit (§ 59 UrhG)</option>
  <option value="BELEIDIGUNG_SPAM">Beleidigung, Belästigung oder Spam</option>
  <option value="SONSTIGES">Sonstiger Rechtsverstoß / Löschantrag</option>
`;

const REPORT_REASON_LABELS = {
  PERSON_ERKENNBAR: 'Erkennbare Person / Kennzeichen (§ 22 KUG)',
  HASSREDE_SYMBOLE: 'Hassrede / Verbotene Symbole (§§ 86a, 130 StGB)',
  STRAFTAT_GEWALT: 'Drohung / Gewalt / Straftat',
  DOXXING_PRIVATSPHAERE: 'Privatsphäre / Doxxing',
  DOXXING_KLARNAMEN: 'Privatsphäre / Klarnamen',
  URHEBERRECHT: 'Urheberrecht (§ 59 UrhG)',
  BELEIDIGUNG_SPAM: 'Beleidigung / Spam',
  BELAESTIGUNG: 'Belästigung',
  CREW_BEDROHUNG: 'Drohung / Einschüchterung',
  SONSTIGES: 'Sonstiger Hinweis'
};

function openReportModal(target = null) {
  const body = byId('reportModalBody');
  const titleEl = byId('reportModalTitle');

  // Meldeformular steht ausdrücklich ALLEN offen — auch Nicht-Nutzern ohne Konto (Art. 16 DSA)!
  if (target && (target.type === 'ARTWORK' || target.type === 'COMMENT' || target.type === 'USER')) {
    const aw = target.artworkId ? getArtwork(target.artworkId) : null;
    const usr = target.userId ? getUser(target.userId) : null;
    const cmt = target.commentId ? state.comments.find((c) => c.id === target.commentId) : null;

    if (target.type === 'ARTWORK') titleEl.textContent = 'Beitrag / Foto melden (Art. 16 DSA)';
    else if (target.type === 'COMMENT') titleEl.textContent = 'Kommentar melden (Art. 16 DSA)';
    else titleEl.textContent = `@${usr ? usr.username : 'Nutzer'} melden (Art. 16 DSA)`;

    const contextSummary =
      target.type === 'ARTWORK'
        ? `Beitrag: „${esc(aw ? aw.title : target.artworkId)}“ (ID: ${esc(target.artworkId)})`
        : target.type === 'COMMENT'
          ? `Kommentar: „${esc(cmt ? cmt.content.slice(0, 140) : target.commentId)}“`
          : `Profil: @${esc(usr ? usr.username : target.userId)}`;

    body.innerHTML = `
      <div class="legal-callout" style="margin-bottom:12px">
        <strong>Meldestelle für Nutzer & Nicht-Nutzer:</strong> Du kannst Verstöße — insbesondere erkennbare Personen/Kennzeichen, Hassrede oder verbotene Symbole — <strong>auch ohne Benutzerkonto</strong> melden. Die Moderation prüft Hinweise nach bestem Wissen und Gewissen und entfernt rechtswidrige Inhalte umgehend.
      </div>
      <p class="muted" style="margin-bottom:10px">${contextSummary}</p>
      <form id="submitReportForm" style="display:flex;flex-direction:column;gap:12px">
        <div>
          <label class="mini-label">Art des Verstoßes *</label>
          <select id="reportReason" class="input-dark">${REPORT_REASONS_HTML}</select>
        </div>
        <div>
          <label class="mini-label">Begründung / Hinweise für die Moderation</label>
          <textarea id="reportDetails" class="input-dark" rows="3" placeholder="Beschreibe kurz den Verstoß (z. B. Person links im Bild erkennbar, Hassrede, Urheberrecht)…"></textarea>
        </div>
        ${
          target.messageQuote
            ? `<label class="inline-check legal-check">
                 <input type="checkbox" id="reportIncludeMsgQuoteCheck" checked />
                 <span>Entschlüsselte Chat-Nachricht als Beweis an die Moderation übermitteln: <em>„${esc(target.messageQuote.slice(0, 140))}${target.messageQuote.length > 140 ? '…' : ''}“</em></span>
               </label>`
            : ''
        }
        <div>
          <label class="mini-label">Freiwilliger Kontakt für Rückmeldung (optional, z. B. E-Mail)</label>
          <input type="text" id="reportContact" class="input-dark" maxlength="160" placeholder="Optional — wird nur zur Bearbeitung dieser Meldung genutzt" />
        </div>
        ${
          target.type === 'USER' && isSignedIn()
            ? `<label class="inline-check">
                 <input type="checkbox" id="alsoBlockUserCheck" checked />
                 <span>@${esc(usr ? usr.username : 'nutzer')} gleichzeitig für mich blockieren</span>
               </label>`
            : ''
        }
        <label class="inline-check legal-check">
          <input type="checkbox" id="reportGoodFaithCheck" required />
          <span>Ich versichere nach bestem Wissen und Gewissen, dass die Angaben in dieser Meldung richtig und vollständig sind (Art. 16 Abs. 2 lit. d DSA).</span>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" class="btn btn-ghost" data-close-modal="reportModal">Abbrechen</button>
          <button type="submit" class="btn btn-danger">Meldung absenden</button>
        </div>
      </form>
    `;
    body.querySelector('[data-close-modal]').addEventListener('click', () => byId('reportModal').classList.add('hidden'));
    byId('submitReportForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        let detailsText = byId('reportDetails').value.trim();
        if (target.messageQuote && byId('reportIncludeMsgQuoteCheck')?.checked) {
          const prefix = target.wasEncrypted ? '[Gemeldete E2EE-Nachricht]: ' : '[Gemeldete Chat-Nachricht]: ';
          detailsText = `${prefix}„${target.messageQuote.slice(0, 500)}“${detailsText ? `\n\nHinweis: ${detailsText}` : ''}`;
        }
        const res = await api('/api/reports', {
          method: 'POST',
          body: JSON.stringify({
            target_type: target.type,
            artwork_id: target.artworkId || null,
            comment_id: target.commentId || null,
            reported_user_id: target.userId || null,
            target_url: window.location.href,
            reason: byId('reportReason').value,
            details: detailsText,
            reporter_contact: byId('reportContact').value.trim(),
            good_faith_confirmed: byId('reportGoodFaithCheck').checked
          })
        });
        applyBootstrap(res.state);
        if (target.type === 'USER' && isSignedIn() && byId('alsoBlockUserCheck')?.checked) {
          await blockUser(target.userId);
        }
        byId('reportModal').classList.add('hidden');
        toast(`Meldung eingegangen (Ticket: ${res.receipt_id}). Die Moderation prüft den Hinweis zeitnah.`);
      } catch (err) {
        toast(err.message, true);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  } else {
    if (!requireSignedIn('Melde dich an, um deine Freigaben zu verwalten — Inhalte melden geht jederzeit auch ohne Konto über „Inhalt melden“.')) return;
    const myPending = getMyPendingApprovals();
    const isMod = isModeratorUser();
    titleEl.textContent = isMod ? 'Moderation & Freigaben' : 'Mitteilungen & Freigaben';
    body.innerHTML = `
      ${
        myPending.length > 0
          ? `<div style="margin-bottom:16px">
              <div class="facet-label" style="margin-bottom:8px">Status-Freigaben (${myPending.length})</div>
              <div style="display:flex;flex-direction:column;gap:8px">
                ${myPending
                  .map((sr) => {
                    const aw = getArtwork(sr.artwork_id);
                    const reqU = getUser(sr.requester_id);
                    return `
                    <div class="approval-banner">
                      <div>
                        <strong>${esc(aw ? aw.title : '')} → ${esc(statusLabel(sr.proposed_status))}</strong>
                        <div class="muted" style="font-size:12px">@${esc(reqU ? reqU.username : 'nutzer')}: „${esc(sr.reason)}“</div>
                      </div>
                      <div class="approval-actions">
                        <button class="btn btn-sm btn-primary" data-modal-resolve="${esc(sr.id)}" data-modal-act="APPROVE">Bestätigen</button>
                        <button class="btn btn-sm btn-danger" data-modal-resolve="${esc(sr.id)}" data-modal-act="REJECT">Ablehnen</button>
                      </div>
                    </div>
                  `;
                  })
                  .join('')}
              </div>
            </div>`
          : `<p class="muted" style="margin-bottom:14px">Keine offenen Status-Freigaben.</p>`
      }

      ${isMod ? `<div id="modQueueSection" style="margin-bottom:16px"><p class="muted">Lade Moderations-Meldungen…</p></div>` : ''}

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--border)">
        <button type="button" class="btn btn-sm btn-ghost" id="jumpToSafetySettingsBtn">Einstellungen öffnen</button>
        <button type="button" class="btn btn-sm btn-ghost" id="openLegalFromNotifBtn">Datenschutz, AGB & Meldestelle</button>
      </div>
    `;
    body.querySelectorAll('[data-modal-resolve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await resolveStatusRequest(btn.dataset.modalResolve, btn.dataset.modalAct);
        openReportModal(null);
      });
    });
    byId('jumpToSafetySettingsBtn').addEventListener('click', () => {
      byId('reportModal').classList.add('hidden');
      state.profileUserId = state.activeUserId;
      state.profileTab = 'safety';
      state.dirtyViews.add('profile');
      switchView('profile');
    });
    byId('openLegalFromNotifBtn').addEventListener('click', () => {
      byId('reportModal').classList.add('hidden');
      openLegalModal('privacy');
    });

    if (isMod) {
      loadAndRenderModerationQueue();
    }
  }

  byId('reportModal').classList.remove('hidden');
}

async function loadAndRenderModerationQueue() {
  const wrap = byId('modQueueSection');
  if (!wrap) return;
  try {
    const res = await api('/api/moderation/reports');
    const list = res.reports || [];
    if (list.length === 0) {
      wrap.innerHTML = `<div class="facet-label" style="margin-bottom:6px">Moderations-Meldungen (0)</div><p class="muted">Aktuell liegen keine Meldungen vor.</p>`;
      return;
    }
    const openCount = list.filter((r) => r.status === 'OPEN').length;
    wrap.innerHTML = `
      <div class="facet-label" style="margin-bottom:8px">Moderations-Queue (${openCount} offen / ${list.length} gesamt)</div>
      <div style="display:flex;flex-direction:column;gap:10px;max-height:320px;overflow:auto">
        ${list
          .map((r) => {
            const isOpen = r.status === 'OPEN';
            const reasonTxt = REPORT_REASON_LABELS[r.reason] || r.reason;
            const targetDesc =
              r.target_type === 'ARTWORK'
                ? `Beitrag: ${esc(r.artwork_title || r.artwork_id || 'gelöscht')}`
                : r.target_type === 'COMMENT'
                  ? `Kommentar: „${esc((r.comment_content || 'gelöscht').slice(0, 100))}“`
                  : r.target_type === 'USER'
                    ? `Nutzer: @${esc(r.reported_username || r.reported_user_id || 'unbekannt')}`
                    : `Allgemeiner Hinweis`;
            return `
              <div class="mod-report-card">
                <div class="mod-report-head">
                  <strong>${esc(reasonTxt)}</strong>
                  <span class="mod-status-pill${isOpen ? '' : ' resolved'}">${isOpen ? 'OFFEN' : esc(r.status)}</span>
                </div>
                <div class="subtle-meta">Ticket: <code>${esc(r.id)}</code> · Melder: ${r.reporter_username ? '@' + esc(r.reporter_username) : 'Nicht-Nutzer (Gast)'} · ${esc(formatDateDE(r.created_at))}</div>
                <div style="font-size:12.5px">${targetDesc}</div>
                ${r.details ? `<div class="muted" style="font-size:12px">„${esc(r.details)}“</div>` : ''}
                ${r.reporter_contact ? `<div class="subtle-meta">Kontakt: ${esc(r.reporter_contact)}</div>` : ''}
                ${
                  isOpen
                    ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
                        ${
                          r.artwork_id
                            ? `<button type="button" class="btn btn-sm btn-danger" data-mod-resolve="${esc(r.id)}" data-mod-action="DELETE_ARTWORK">Foto + Beitrag löschen</button>`
                            : ''
                        }
                        ${
                          r.comment_id
                            ? `<button type="button" class="btn btn-sm btn-danger" data-mod-resolve="${esc(r.id)}" data-mod-action="DELETE_COMMENT">Kommentar löschen</button>`
                            : ''
                        }
                        <button type="button" class="btn btn-sm btn-ghost" data-mod-resolve="${esc(r.id)}" data-mod-action="NONE">Als geprüft schließen</button>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    wrap.querySelectorAll('[data-mod-resolve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const action = btn.dataset.modAction;
          const res2 = await api(`/api/moderation/reports/${encodeURIComponent(btn.dataset.modResolve)}/resolve`, {
            method: 'POST',
            body: JSON.stringify({
              status: 'RESOLVED',
              action,
              resolution_note: action === 'NONE' ? 'Geprüft und abgeschlossen' : 'Inhalt inkl. Mediendaten entfernt'
            })
          });
          applyBootstrap(res2.state);
          toast(action === 'NONE' ? 'Meldung als geprüft geschlossen.' : 'Inhalt entfernt und Meldung abgeschlossen.');
          loadAndRenderModerationQueue();
        } catch (err) { toast(err.message, true); }
      });
    });
  } catch (err) {
    wrap.innerHTML = `<p class="muted">Moderations-Queue konnte nicht geladen werden: ${esc(err.message)}</p>`;
  }
}

// ==================== AUTH & LEGAL MODALS ====================
function setAuthModalTab(tab) {
  const isReg = tab === 'register';
  byId('authModalTitle').textContent = isReg ? 'Anonymes Konto erstellen' : 'Anmelden';
  byId('authTabLogin').classList.toggle('active', !isReg);
  byId('authTabRegister').classList.toggle('active', isReg);
  byId('authLoginForm').classList.toggle('hidden', isReg);
  byId('authRegisterForm').classList.toggle('hidden', !isReg);
}

function openAuthModal(tab = 'login', hintText = '') {
  setAuthModalTab(tab);
  const hint = byId('authContextHint');
  if (hintText) {
    hint.textContent = hintText;
    hint.classList.remove('hidden');
  } else {
    hint.textContent = '';
    hint.classList.add('hidden');
  }

  const swatches = byId('regAvatarSwatches');
  const currentCol = byId('regAvatarColor').value || AVATAR_SWATCHES[0];
  swatches.innerHTML = AVATAR_SWATCHES.map(
    (col) => `<button type="button" class="color-swatch${col === currentCol ? ' active' : ''}" data-reg-color="${col}" style="background:${col}" aria-label="${col}"></button>`
  ).join('');
  swatches.querySelectorAll('[data-reg-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      swatches.querySelectorAll('[data-reg-color]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      byId('regAvatarColor').value = btn.dataset.regColor;
    });
  });

  byId('authModal').classList.remove('hidden');
  setTimeout(() => {
    (tab === 'register' ? byId('regUsername') : byId('loginUsername'))?.focus();
  }, 40);
}

async function logoutCurrentUser() {
  try {
    const prevUid = state.activeUserId;
    const res = await api('/api/auth/logout', { method: 'POST' });
    if (window.SprayMapE2EE) await window.SprayMapE2EE.clearPrivateKey(prevUid);
    resetLocalE2eeMemory();
    state.profileUserId = null;
    state.activeConversationId = null;
    state.mobileThreadOpen = false;
    state.dmInfoOpen = false;
    applyBootstrap(res.state);
    toast('Abgemeldet.');
  } catch (err) {
    toast(err.message, true);
  }
}

function renderLegalTab(tab, opts = {}) {
  const normalizedTab = ['privacy', 'terms', 'disclaimer', 'report'].includes(tab) ? tab : 'privacy';
  document.querySelectorAll('[data-legal-tab]').forEach((b) => {
    const active = b.dataset.legalTab === normalizedTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  const box = byId('legalTabContent');

  if (normalizedTab === 'privacy') {
    const consented = hasMapConsent();
    box.innerHTML = `
      <div class="legal-callout">
        <strong>Kurzfassung für alle Besucher & Nicht-Nutzer:</strong> SPRAYMAP erhebt weder Klarnamen noch E-Mail-Adressen, nutzt <strong>keine Tracking- oder Werbe-Cookies</strong>, bindet keine externen Google Fonts oder Dritt-CDNs ein und lädt externe Kartenkacheln erst nach deiner ausdrücklichen Zustimmung.
      </div>

      <h3>Datenschutzerklärung (DSGVO & TDDDG) — Stand: Dezember 2026</h3>

      <h4>1. Grundsatz der Datensparsamkeit & Anonymität</h4>
      <p>SPRAYMAP ist ein privates, nicht-kommerzielles Dokumentations- und Archivierungsprojekt für Kunst im öffentlichen Raum. Der reine Besuch zum Lesen und Entdecken ist ohne Konto möglich. Für ein freiwilliges Benutzerkonto werden ausschließlich ein frei gewähltes Pseudonym (<code>@Nutzername</code>) und ein kryptografisch mittels <code>scrypt</code> gehashtes Passwort benötigt — <strong>keine E-Mail-Adresse, kein Klarname, keine Telefonnummer</strong>. Wenn du ein Foto „anonym“ hochlädst, wird dein Pseudonym öffentlich vollständig verborgen; intern bleibt die Zuordnung zu deinem Konto lediglich gespeichert, damit du das Foto später selbst bearbeiten oder löschen kannst.</p>

      <h4>2. Verantwortlichkeit & Kontaktstelle</h4>
      <p>Für sämtliche Datenschutz-, Auskunfts- und Löschanträge (auch von Nicht-Nutzern und abgebildeten Personen) steht die integrierte elektronische <button type="button" class="text-link" data-switch-legal="report">Melde- und Kontaktstelle (ohne Konto)</button> zur Verfügung. <em>Hinweis: Die Website befindet sich aktuell im passwortgeschützten Testbetrieb; Name, ladungsfähige Anschrift und direkte Kontakt-E-Mail nach § 5 DDG & Art. 13 DSGVO werden vor dem öffentlichen Livebetrieb ergänzt.</em></p>

      <h4>3. Verarbeitete Daten, Empfänger & Rechtsgrundlagen</h4>
      <ul>
        <li><strong>Hosting & Auslieferung (Netlify, Inc., USA):</strong> Beim Abruf der Website verarbeitet der Hostinganbieter technisch bedingt Server-Zugriffsdaten (u. a. IP-Adresse, Zeitpunkt, aufgerufene URL, Browser-Kennung) zur sicheren Auslieferung und Abwehr von Missbrauch (Art. 6 Abs. 1 lit. f DSGVO; Drittlandtransfer abgesichert über EU-US Data Privacy Framework / Standardvertragsklauseln).</li>
        <li><strong>Datenbank (Neon Inc., Serverstandort EU — Frankfurt / <code>eu-central-1</code>):</strong> Speichert pseudonyme Kontodaten, Einwilligungszeitstempel (AGB-Version & Mindestalter), Beiträge, Kommentare, Bewertungen, gespeicherte Listen, verschlüsselte Chat-Nachrichten sowie Meldungen und Einreichungen (Art. 6 Abs. 1 lit. b & f DSGVO).</li>
        <li><strong>Missbrauchs- & Rate-Limit-Schutz (gehashte IP-Schlüssel):</strong> Zur Abwehr von Brute-Force-Angriffen und Spam werden IP-Adressen für zeitlich begrenzte Rate-Limits ausschließlich als kryptografischer Einweg-Hash (<code>HMAC-SHA-256</code> mit täglich rotierendem Geheimnis) kurzzeitig verarbeitet — es werden <strong>keine Klartext-IP-Adressen</strong> in der Datenbank gespeichert (Art. 6 Abs. 1 lit. f DSGVO).</li>
        <li><strong>Ende-zu-Ende-Verschlüsselung für Chats & Gruppen (Web Crypto API):</strong> Direktnachrichten und Gruppen-Chats werden lokal im Browser über <code>ECDH P-256</code>, <code>HKDF-SHA-256</code> und <code>AES-256-GCM</code> Ende-zu-Ende verschlüsselt. Der Server speichert nur den unlesbaren Chiffretext, öffentliche Schlüssel, einen lokal mit deinem Login- oder optionalen separaten Zero-Knowledge-Tresor-Passwort (<code>PBKDF2-SHA-256</code>) verschlüsselten Schlüssel-Tresor sowie technisch notwendige Metadaten (Absender-ID, Zeitstempel, Konversations-Teilnehmer). Dein entsperrter privater Schlüssel wird lokal als nicht-exportierbarer <code>CryptoKey</code> in <code>IndexedDB</code> (<code>spraymap_e2ee_v1</code>) zwischengespeichert und beim Abmelden gelöscht. Bei einer freiwilligen DSA-Meldung einer Nachricht kannst du das entschlüsselte Zitat bewusst zur Moderationsprüfung mitsenden.</li>
        <li><strong>Einmal-Einladungscodes für den E2EE-Chat (<code>chat_invites</code>):</strong> Admins können zeitlich befristete Einmal-Codes erstellen; diese werden bei Einlösung sofort aus der Datenbank gelöscht.</li>
        <li><strong>Bildspeicherung, sRGB-Normalisierung & doppelte EXIF-/GPS-Entfernung (Netlify Blobs, Region EU <code>eu-central-1</code>):</strong> Hochgeladene Fotos werden vorab im Browser in ein einheitliches sRGB-Profil normalisiert sowie zusätzlich serverseitig strikt (fail-closed) auf Byte-Ebene von sämtlichen EXIF-, Kamera-, Farbprofil- und GPS-Metadaten befreit. Beim Löschen eines Beitrags oder Kontos (mit gewählter Upload-Löschung) werden auch die zugehörigen Bilddateien dauerhaft entfernt.</li>
        <li><strong>Technisch notwendige Cookies (§ 25 Abs. 2 Nr. 2 TDDDG):</strong>
          (1) <code>spraymap_gate</code> (Sitzungscookie, <code>HttpOnly</code>, <code>SameSite=Lax</code>) für den passwortgeschützten Testmodus — wird beim Schließen des Browsers oder Klick auf „Test-Zugang sperren“ entfernt.
          (2) <code>spraymap_sid</code> (<code>HttpOnly</code>, <code>SameSite=Lax</code>, Laufzeit max. 30 Tage) wird ausschließlich nach aktiver Anmeldung gesetzt, um den Login-Status zu erhalten (Art. 6 Abs. 1 lit. b DSGVO). Es werden <strong>keinerlei Analyse-, Marketing- oder Drittanbieter-Cookies</strong> gesetzt.</li>
        <li><strong>Lokaler Browserspeicher (<code>localStorage</code> & <code>IndexedDB</code>):</strong> Nur wenn du eine dauerhafte Karten-Einwilligung wählst, speichern wir dein Einwilligungs-Flag (<code>spraymap_map_consent_v1</code>) sowie einen temporären <strong>7-Tage-Cache</strong> für nachgeladene ÖPNV-Linien (<code>spraymap_osm_transit_v3</code>) lokal im Browser (§ 25 Abs. 2 Nr. 2 TDDDG). Bei einmaliger Sitzungsfreigabe wird nichts dauerhaft geschrieben; beim Widerruf werden beide Einträge sofort gelöscht.</li>
        <li><strong>Externe Kartendienste — nur nach deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO):</strong> Die Bibliothek MapLibre GL sowie 48 vorgebündelte europäische ÖPNV-Netze werden direkt von unserem eigenen Server ausgeliefert (kein <code>unpkg.com</code>, keine Google Fonts). Erst wenn du aktiv auf „Karte laden“ klickst, werden Kartenkacheln von <strong>CARTO</strong> (<code>basemaps.cartocdn.com</code> / Fastly CDN, USA, OpenStreetMap-Daten) sowie für nicht vorgebündelte Kleinstädte ggf. EU-Overpass-Server (<code>overpass-api.de</code>, <code>overpass.kumi.systems</code>) geladen. Dabei wird deine IP-Adresse an diese Dienste übermittelt (bei CARTO/Fastly in die USA).</li>
        <li><strong>Submit-Einreichungen (Shops, Halls of Fame & Feature-Ideen):</strong> Eingereichte Vorschläge sowie eine rein freiwillige Kontakt- oder Quellenangabe (<code>contact_info</code>) werden ausschließlich zur Prüfung und Weiterentwicklung der Plattform verarbeitet (Art. 6 Abs. 1 lit. f DSGVO). Bei Löschung deines Kontos werden deine freiwilligen Kontaktangaben entfernt und deine Einreichungen anonymisiert.</li>
        <li><strong>Externe Routenlinks (Google Maps):</strong> Links zu „Route öffnen“ bei Shops oder Halls of Fame sind reine externe Verweise — eine Verbindung zu Google entsteht erst, wenn du den Link aktiv anklickst.</li>
        <li><strong>Optionale Browser-Standortabfrage (GPS):</strong> Erfolgt nur auf ausdrücklichen Klick auf „Mein Standort (GPS)“ und Browser-Freigabe (Art. 6 Abs. 1 lit. a DSGVO).</li>
        <li><strong>Melde- & Abhilfeverfahren (Art. 16 DSA):</strong> Bei Meldungen speichern wir die angegebenen Gründe, Details sowie eine rein freiwillige Kontaktangabe ausschließlich zur Prüfung und Bearbeitung des gemeldeten Verstoßes (Art. 6 Abs. 1 lit. c i.V.m. Art. 16 DSA und Art. 6 Abs. 1 lit. f DSGVO).</li>
      </ul>

      <div class="legal-callout legal-callout-warn" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <span><strong>Status externe Kartenkacheln (CARTO/OSM):</strong> ${consented ? 'Aktiviert (Einwilligung erteilt)' : 'Deaktiviert — keine Verbindung zu Kartendiensten'}</span>
        <button type="button" class="btn btn-sm ${consented ? 'btn-danger' : 'btn-primary'}" id="legalToggleMapConsentBtn">
          ${consented ? 'Einwilligung jetzt widerrufen' : 'Karte jetzt freigeben'}
        </button>
      </div>

      <h4>4. Schutz abgebildeter Personen (§ 22 KUG / Art. 6 & 17 DSGVO)</h4>
      <p>Das Hochladen von Fotos mit erkennbaren Personen, Gesichtern oder Kfz-Kennzeichen ist <strong>strikt untersagt</strong>. Solltest du selbst oder eine andere Person dennoch erkennbar auf einem Foto zu sehen sein, melde das Bild bitte sofort (auch ohne Konto) im Tab <button type="button" class="text-link" data-switch-legal="report">Inhalt melden</button> — wir löschen das Foto inkl. Bilddatei schnellstmöglich.</p>

      <h4>5. Speicherdauer & Betroffenenrechte (Art. 15–21, 77 DSGVO)</h4>
      <ul>
        <li><strong>Speicherdauern:</strong> Kontodaten, Beiträge, Kommentare und Chats bis zur eigenständigen Löschung durch dich oder Moderationsentfernung; Login-Sitzungen maximal 30 Tage; gehashte Rate-Limit-Einträge maximal 1 Stunde nach Ablauf des Zeitfensters; Admin-Einmal-Codes bis zur Einlösung oder automatischen Fristablauf; DSA-Meldungen bis zum Abschluss der Prüfung sowie im Rahmen gesetzlicher Nachweispflichten.</li>
        <li><strong>Deine Rechte:</strong> Du hast das Recht auf <strong>Auskunft</strong> (inkl. 1-Klick-JSON-Datenexport im Profil nach Art. 15 & 20 DSGVO), <strong>Berichtigung</strong> (Art. 16), <strong>unverzügliche Löschung</strong> einzelner Beiträge oder deines gesamten Kontos (Art. 17 DSGVO), <strong>Einschränkung der Verarbeitung</strong> (Art. 18), <strong>Widerspruch</strong> (Art. 21), <strong>jederzeitigen Widerruf</strong> erteilter Einwilligungen (Art. 7 Abs. 3 DSGVO) sowie auf <strong>Beschwerde bei einer Datenschutz-Aufsichtsbehörde</strong> (Art. 77 DSGVO).</li>
      </ul>
    `;
    byId('legalToggleMapConsentBtn')?.addEventListener('click', () => {
      if (hasMapConsent()) revokeMapConsent();
      else grantMapConsent(true);
      renderLegalTab('privacy');
    });
  } else if (normalizedTab === 'terms') {
    box.innerHTML = `
      <h3>Allgemeine Nutzungsbedingungen (AGB) & Community-Regeln — Version 2026-12</h3>

      <h4>§ 1 Charakter der Plattform & Geltungsbereich</h4>
      <p>SPRAYMAP ist ein kostenloses, privates und nicht-kommerzielles Dokumentations- und Archivierungsprojekt für Street-Art und Graffiti im öffentlichen Raum. Die Plattform stellt ausschließlich technischen Speicherplatz für von Nutzern eigenverantwortlich hochgeladene Inhalte bereit (neutraler Hosting-Dienst).</p>

      <h4>§ 2 Mindestalter, Benutzerkonto & E2EE-Chat-Zugang</h4>
      <ul>
        <li>Die Erstellung eines Benutzerkontos ist erst ab einem Mindestalter von <strong>16 Jahren</strong> gestattet (Art. 8 DSGVO).</li>
        <li>Es besteht kein Rechtsanspruch auf Registrierung oder dauerhafte Verfügbarkeit. Da keine E-Mail-Adresse gespeichert wird, ist ein vergessenes Passwort nicht wiederherstellbar.</li>
        <li><strong>Vertrauensbasierter E2EE-Chat:</strong> Zum Schutz vor Missbrauch ist der Ende-zu-Ende-verschlüsselte Chat für neue Konten zunächst gesperrt und öffnet sich erst nach 14 Tagen Mitgliedschaft samt aktiver Community-Beteiligung oder durch einen persönlichen Einmal-Einladungscode eines Admins. Missbrauch führt zum sofortigen Entzug der Chat-Freigabe oder zur Kontosperrung.</li>
      </ul>

      <h4>§ 3 Strenge Bild- & Upload-Regeln (Keine erkennbaren Personen!)</h4>
      <div class="legal-callout legal-callout-danger">
        <strong>Zwingende Vorgabe für jedes hochgeladene Foto:</strong> Es dürfen <strong>keine erkennbaren Personen, Gesichter, Kfz-Kennzeichen oder Einblicke in private Wohnräume</strong> auf den Bildern sichtbar sein (§ 22 KUG, Art. 6 DSGVO). Personen oder Kennzeichen müssen vor dem Upload vollständig entfernt oder unkenntlich gemacht werden.
      </div>
      <ul>
        <li><strong>Ausschließlich Eigenaufnahmen & Panoramafreiheit (§ 59 UrhG):</strong> Du darfst nur Fotos hochladen, die du selbst von öffentlich zugänglichen Straßen, Wegen oder Plätzen aus aufgenommen hast — ohne Hilfsmittel wie Leitern oder Drohnen über Privatgrundstücken.</li>
        <li><strong>Kein Hausfriedensbruch, ÖPNV-Hausrecht & keine Gefährdung (§§ 123, 315 StGB):</strong> Es dürfen keine Fotos hochgeladen werden, die durch unbefugtes Betreten von Privatgrundstücken, Dächern, Baustellen oder Bahnanlagen/Gleisbereichen entstanden sind. Beim Fotografieren im Bereich des öffentlichen Nahverkehrs ist das jeweilige Hausrecht der Verkehrsbetriebe zu beachten; Gleise dürfen niemals betreten werden.</li>
        <li><strong>Kein Aufruf zu Straftaten:</strong> Jegliche Aufforderung, Anleitung, Planung oder Verherrlichung von Sachbeschädigung (§ 303 StGB) oder anderen Straftaten ist streng verboten.</li>
      </ul>

      <h4>§ 4 Null-Toleranz-Richtlinie gegen Hassrede & verbotene Inhalte</h4>
      <ul>
        <li>Strikt verboten sind insbesondere: <strong>Hassrede, Volksverhetzung (§ 130 StGB), Kennzeichen und Parolen verfassungswidriger oder terroristischer Organisationen (§ 86a StGB, z. B. NS-Symbole, Hakenkreuze, SS-Runen), Rassismus, Antisemitismus, Diskriminierung, Gewaltverherrlichung, Drohungen, Beleidigung/Verleumdung (§§ 185–187 StGB), Doxxing (Klarnamen/Privatadressen), pornografische oder jugendgefährdende Inhalte sowie Spam.</strong></li>
        <li><strong>Ausdrückliche Distanzierung:</strong> SPRAYMAP und die Moderation identifizieren sich zu keinem Zeitpunkt mit solchen Inhalten und distanzieren sich ausdrücklich davon.</li>
      </ul>

      <h4>§ 5 Nutzungsrechte, Bildverarbeitung & Einreichungen</h4>
      <p>Du behältst sämtliche Rechte an deinen eigenen Fotos. Mit dem Upload räumst du SPRAYMAP lediglich ein einfaches, unentgeltliches, räumlich unbegrenztes Recht zur Speicherung, technischen Verarbeitung (einschließlich automatischer <strong>sRGB-Farbnormalisierung/Color-Grading</strong>, Skalierung, WebP-/JPEG-Komprimierung, Thumbnail-Erzeugung sowie doppelter Entfernung von EXIF-, GPS- und Farbprofil-Metadaten) und Darstellung auf der Plattform ein. Durch Löschen deines Beitrags widerrufst du diese Einräumung mit Wirkung für die Zukunft sofort. Eingereichte Vorschläge für Shops, Halls of Fame oder Feature-Ideen dürfen unentgeltlich geprüft und zur Verbesserung des Karten- und Funktionsangebots genutzt werden.</p>

      <h4>§ 6 Moderation, sofortige Entfernung & Sperrung</h4>
      <p>Die Moderation prüft Hinweise und Auffälligkeiten nach bestem Wissen und Gewissen. Bei Verstößen gegen diese AGB, gegen Gesetze oder gegen Rechte Dritter (insbesondere bei Hassrede, verbotenen Symbolen oder erkennbaren Personen) ist die Moderation berechtigt, betroffene Beiträge, Bilddateien und Kommentare <strong>unverzüglich und ohne Vorankündigung</strong> zu entfernen sowie Nutzerkonten dauerhaft zu sperren.</p>

      <h4>§ 7 Eigenverantwortung & Freistellung</h4>
      <p>Jeder Nutzer ist für die von ihm veröffentlichten Fotos, Texte, Kommentare und Nachrichten allein verantwortlich. Soweit gesetzlich zulässig, stellt der Nutzer den Betreiber im Innenverhältnis von begründeten Ansprüchen Dritter frei, die auf schuldhaft rechtswidrigen Inhalten des Nutzers beruhen.</p>

      <h4>§ 8 Änderungen & Einstellung</h4>
      <p>Da es sich um ein unentgeltliches Privatprojekt handelt, können Funktionen jederzeit angepasst, pausiert oder eingestellt werden.</p>
    `;
  } else if (normalizedTab === 'disclaimer') {
    box.innerHTML = `
      <h3>Disclaimer, Haftungsausschluss & Moderations-Transparenz</h3>

      <div class="legal-callout legal-callout-warn">
        <strong>Neutrale Hosting-Plattform & ausdrückliche Distanzierung:</strong> Sämtliche Fotos, Standortangaben, Kommentare und Profile stammen ausschließlich von den jeweiligen Nutzern. SPRAYMAP macht sich Nutzerinhalte <strong>nicht zu eigen</strong> und identifiziert sich nicht mit abgebildeten Motiven, politischen Aussagen, Symbolen oder Meinungen einzelner Nutzer.
      </div>

      <h4>1. Ausdrückliche Distanzierung von Hassrede & Rechtsverstößen</h4>
      <p>SPRAYMAP dient ausschließlich der neutralen, zeitgeschichtlichen und künstlerischen Dokumentation bereits bestehender Street-Art im öffentlichen Raum. Wir distanzieren uns ausdrücklich von:</p>
      <ul>
        <li>Hassrede, Volksverhetzung, Extremismus, Rassismus, Antisemitismus, verfassungsfeindlichen Symbolen (§§ 86a, 130 StGB) und jeder Form von Diskriminierung oder Gewalt;</li>
        <li>Sachbeschädigung (§ 303 StGB), Hausfriedensbruch (§ 123 StGB) sowie dem Betreten von Gleis- oder Betriebsanlagen;</li>
        <li>Verletzungen von Persönlichkeitsrechten (insbesondere dem Recht am eigenen Bild nach § 22 KUG).</li>
      </ul>

      <h4>2. Haftungsprivilegierung als Hosting-Anbieter (Art. 6 Digital Services Act / DDG)</h4>
      <p>Als Hosting-Anbieter besteht gemäß Art. 8 DSA keine allgemeine Verpflichtung zur proaktiven Vorab-Überwachung sämtlicher Nutzerinhalte. Dennoch setzen wir automatische Textfilter gegen offenkundige Hassrede ein und entfernen sämtliche rechtswidrigen, beleidigenden, verbotenen oder personenidentifizierenden Inhalte <strong>unverzüglich nach Kenntniserlangung oder Meldung nach bestem Wissen und Gewissen</strong>.</p>

      <h4>3. Melde- und Abhilfeverfahren für ALLE — auch Nicht-Nutzer (Art. 16 DSA)</h4>
      <p>Betroffene Personen, Grundstücks- oder Gebäudeeigentümer, Urheber, Behörden sowie alle Besucher — <strong>ausdrücklich auch ohne Benutzerkonto</strong> — können jeden problematischen Inhalt sofort über das elektronische Meldeformular melden. Nach Eingang erhältst du eine Ticket-Referenznummer; bei begründeten Hinweisen werden Beitrag und Bilddatei unverzüglich gelöscht.</p>
      <div>
        <button type="button" class="btn btn-sm btn-primary" data-switch-legal="report">Jetzt Inhalt oder Verstoß melden (ohne Konto)</button>
      </div>

      <h4>4. Halls of Fame & Graffiti-Shops ohne Gewähr</h4>
      <p>Alle auf der Karte verzeichneten <strong>Halls of Fame (legale Wände)</strong> und <strong>lokalen Graffiti-Shops</strong> werden nach bestem Wissen gepflegt, jedoch <strong>ohne Gewähr auf Vollständigkeit, Öffnungszeiten oder fortbestehende kommunale/private Freigabe</strong>. Der rechtliche Status einer Wand kann sich jederzeit durch Gemeinde- oder Eigentümerentscheidungen ändern — prüfe vor Ort zwingend stets die aktuelle Beschilderung und die genauen Wandgrenzen. Veraltete, gesperrte oder fehlerhafte Einträge können jederzeit (auch ohne Konto) gemeldet werden und werden zeitnah aktualisiert oder entfernt.</p>

      <h4>5. Haftung für externe Links & Kartendaten</h4>
      <p>Externe Links (z. B. Routen-Links zu Google Maps für verzeichnete Graffiti-Shops oder Halls) sowie externe Karten- und ÖPNV-Daten (OpenStreetMap / CARTO) liegen außerhalb unseres Einflussbereichs. Für fremde Inhalte übernehmen wir keine Gewähr; bei Bekanntwerden von Rechtsverstößen entfernen wir betroffene Verweise umgehend.</p>

      <h4>6. Haftungsbegrenzung</h4>
      <p>Für unentgeltlich bereitgestellte Inhalte und Funktionen dieses Privatprojekts haften wir nur bei Vorsatz und grober Fahrlässigkeit sowie bei der Verletzung von Leben, Körper oder Gesundheit oder nach zwingenden gesetzlichen Vorschriften.</p>

      <h4>7. Hinweis zum Impressum</h4>
      <p class="subtle-meta">Diese Plattform befindet sich aktuell im passwortgeschützten Testbetrieb; ein Impressum ist hier bewusst noch nicht hinterlegt und wird vor dem dauerhaften öffentlichen Livebetrieb gemäß § 5 DDG ergänzt.</p>
    `;
  } else {
    const prefillDetails = typeof opts.prefillDetails === 'string' ? opts.prefillDetails : '';
    box.innerHTML = `
      <h3>Meldestelle für Rechtsverstöße & Löschanträge (Art. 16 DSA)</h3>
      <div class="legal-callout">
        <strong>Für Nutzer & Nicht-Nutzer (kein Konto erforderlich):</strong> Melde hier erkennbare Personen oder Kfz-Kennzeichen (§ 22 KUG), Hassrede, verbotene Symbole, Urheberrechtsverstöße, veraltete Hall-of-Fame-/Shop-Einträge oder sonstige Rechtsverletzungen. Wir prüfen jede Meldung nach bestem Wissen und Gewissen und entfernen betroffene Inhalte inkl. Bilddateien unverzüglich.
      </div>
      <form id="legalGeneralReportForm" style="display:flex;flex-direction:column;gap:12px;margin-top:4px">
        <div class="coord-row">
          <div class="form-field">
            <label class="mini-label">Art des Verstoßes *</label>
            <select id="legalRepReason" class="input-dark">${REPORT_REASONS_HTML}</select>
          </div>
          <div class="form-field">
            <label class="mini-label">Betroffene URL, Beitrags-Titel oder ID (optional)</label>
            <input type="text" id="legalRepUrl" class="input-dark" maxlength="300" placeholder="z. B. Titel des Bildes, Ort oder Link" value="${esc(window.location.href)}" />
          </div>
        </div>
        <div class="form-field">
          <label class="mini-label">Genaue Beschreibung des Hinweises / Löschwunschs *</label>
          <textarea id="legalRepDetails" class="input-dark" rows="4" required minlength="10" placeholder="Bitte beschreibe kurz, welches Bild, welcher Kommentar oder welcher Eintrag betroffen ist und warum er entfernt/korrigiert werden soll…">${esc(prefillDetails)}</textarea>
        </div>
        <div class="form-field">
          <label class="mini-label">Kontakt für Rückmeldung (freiwillig, z. B. E-Mail)</label>
          <input type="text" id="legalRepContact" class="input-dark" maxlength="160" placeholder="Optional — wird ausschließlich zur Beantwortung dieser Meldung verwendet" />
        </div>
        <label class="inline-check legal-check">
          <input type="checkbox" id="legalRepGoodFaith" required />
          <span>Ich versichere nach bestem Wissen und Gewissen, dass die gemachten Angaben richtig und vollständig sind (Art. 16 Abs. 2 lit. d DSA).</span>
        </label>
        <div id="legalRepSuccessBox" class="legal-callout hidden" style="border-color:rgba(48,164,108,0.45);background:rgba(48,164,108,0.12)"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="submit" class="btn btn-danger" id="legalRepSubmitBtn">Meldung verbindlich absenden</button>
        </div>
      </form>
    `;

    byId('legalGeneralReportForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = byId('legalRepSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Wird übermittelt…';
      try {
        const res = await api('/api/reports', {
          method: 'POST',
          body: JSON.stringify({
            target_type: 'GENERAL',
            reason: byId('legalRepReason').value,
            target_url: byId('legalRepUrl').value.trim(),
            details: byId('legalRepDetails').value.trim(),
            reporter_contact: byId('legalRepContact').value.trim(),
            good_faith_confirmed: byId('legalRepGoodFaith').checked
          })
        });
        applyBootstrap(res.state);
        const okBox = byId('legalRepSuccessBox');
        okBox.innerHTML = `<strong>Meldung erfolgreich eingegangen!</strong> Referenz-ID: <code>${esc(res.receipt_id)}</code>. Die Moderation prüft deinen Hinweis schnellstmöglich nach bestem Wissen und Gewissen.`;
        okBox.classList.remove('hidden');
        byId('legalRepDetails').value = '';
        byId('legalRepGoodFaith').checked = false;
        toast(`Meldung gesendet (${res.receipt_id}).`);
      } catch (err) {
        toast(err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Meldung verbindlich absenden';
      }
    });
  }

  box.querySelectorAll('[data-switch-legal]').forEach((btn) => {
    btn.addEventListener('click', () => renderLegalTab(btn.dataset.switchLegal));
  });
}

function openLegalModal(tab = 'privacy', opts = {}) {
  renderLegalTab(tab, opts);
  byId('legalModal').classList.remove('hidden');
}

// ==================== TOPBAR & NAVIGATION ====================
function renderTopbar() {
  const u = state.currentUser;
  const switcherWrap = byId('userSwitcherWrap');
  const guestBar = byId('guestAuthBar');
  const notifBtn = byId('openModerationBtn');
  const desktopAdminBtn = byId('desktopAdminNavBtn');
  const mobileAdminBtn = byId('mobileAdminTabBtn');
  const adminBadge = byId('adminOpenBadge');
  const mobileAdminBadge = byId('mobileAdminBadge');
  const chatLockBadge = byId('desktopChatLockBadge');
  const mobileChatLockBadge = byId('mobileChatLockBadge');
  const desktopChatNavBtn = byId('desktopChatNavBtn');
  const mobileChatTabBtn = byId('mobileChatTabBtn');

  const isMod = isModeratorUser();
  const chatLocked = Boolean(u && !isMyChatTrusted());
  desktopAdminBtn?.classList.toggle('hidden', !isMod);
  mobileAdminBtn?.classList.toggle('hidden', !isMod);
  chatLockBadge?.classList.toggle('hidden', !chatLocked);
  mobileChatLockBadge?.classList.toggle('hidden', !chatLocked);
  desktopChatNavBtn?.classList.toggle('chat-locked', chatLocked);
  mobileChatTabBtn?.classList.toggle('chat-locked', chatLocked);
  if (desktopChatNavBtn) {
    desktopChatNavBtn.title = chatLocked
      ? 'E2EE-Chat noch gesperrt — klicken für Freischalt-Stand & Anforderungen'
      : 'Nachrichten & Gruppen';
  }

  if (adminBadge) {
    adminBadge.textContent = String(state.moderationOpenCount || 0);
    adminBadge.classList.toggle('hidden', !isMod || !state.moderationOpenCount);
  }
  if (mobileAdminBadge) {
    mobileAdminBadge.textContent = String(state.moderationOpenCount || 0);
    mobileAdminBadge.classList.toggle('hidden', !isMod || !state.moderationOpenCount);
  }

  if (!u) {
    switcherWrap.classList.add('hidden');
    notifBtn.classList.add('hidden');
    guestBar.classList.remove('hidden');
    state.admin.data = null;
    if (state.activeView === 'admin') switchView('map');
    return;
  }

  guestBar.classList.add('hidden');
  switcherWrap.classList.remove('hidden');
  notifBtn.classList.remove('hidden');

  const topAvatar = byId('topUserAvatar');
  topAvatar.textContent = u.avatar_initials;
  topAvatar.style.background = safeCssColor(u.avatar_color, '#30a46c');
  topAvatar.style.color = safeCssColor(u.avatar_text, '#101215');
  byId('topUserName').textContent = `@${u.username}`;

  const pendingCount = getMyPendingApprovals().length + (isMod ? state.moderationOpenCount : 0);
  const badge = byId('reportCountBadge');
  badge.textContent = String(pendingCount);
  badge.classList.toggle('hidden', pendingCount === 0);

  const menu = byId('userSwitcherMenu');
  const closeMenu = () => {
    menu.classList.add('hidden');
    byId('userSwitcherBtn')?.setAttribute('aria-expanded', 'false');
  };
  menu.innerHTML = `
    <div class="switcher-label">@${esc(u.username)}${isMod ? ` · ${esc(u.role)}` : ''}</div>
    <button class="switcher-item" id="menuMyProfileBtn">Mein Profil</button>
    <button class="switcher-item" id="menuSettingsBtn">Einstellungen & Privatsphäre</button>
    ${isMod ? `<button class="switcher-item" id="menuAdminCenterBtn">Admin-Center (${state.moderationOpenCount} offen)</button>` : ''}
    <button class="switcher-item" id="menuLegalBtn">Datenschutz, AGB & Meldestelle</button>
    <div class="switcher-divider"></div>
    <button class="switcher-item" id="menuLogoutBtn" style="color:var(--red)">Abmelden</button>
  `;
  byId('menuMyProfileBtn').addEventListener('click', () => {
    closeMenu();
    state.profileUserId = state.activeUserId;
    state.profileTab = 'found';
    state.dirtyViews.add('profile');
    switchView('profile');
  });
  byId('menuSettingsBtn').addEventListener('click', () => {
    closeMenu();
    state.profileUserId = state.activeUserId;
    state.profileTab = 'safety';
    state.dirtyViews.add('profile');
    switchView('profile');
  });
  byId('menuAdminCenterBtn')?.addEventListener('click', () => {
    closeMenu();
    switchView('admin');
  });
  byId('menuLegalBtn').addEventListener('click', () => {
    closeMenu();
    openLegalModal('privacy');
  });
  byId('menuLogoutBtn').addEventListener('click', () => {
    closeMenu();
    logoutCurrentUser();
  });
}

const SEO_ORIGIN = 'https://spray-map.netlify.app';

function setMetaTag(attr, key, content) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function updateSeoMeta({ title, description, path = '/' }) {
  if (title) document.title = title;
  if (description) {
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:description', description);
    setMetaTag('name', 'twitter:description', description);
  }
  if (title) {
    setMetaTag('property', 'og:title', title);
    setMetaTag('name', 'twitter:title', title);
  }
  const canonicalUrl = `${SEO_ORIGIN}${path.startsWith('/') ? path : '/' + path}`;
  const link = document.querySelector('link[rel="canonical"]');
  if (link) link.setAttribute('href', canonicalUrl);
  setMetaTag('property', 'og:url', canonicalUrl);
}

function updateSeoMetaForCurrentState() {
  const v = state.activeView || 'map';
  if (v === 'explore') {
    updateSeoMeta({
      title: 'Entdecken — SPRAYMAP Street-Art & Graffiti-Archiv',
      description: 'Durchsuche dokumentierte Street-Art, Murals, Pieces, Throw-ups und Train-Sightings nach Stil, Untergrund, Status und Bewertung.',
      path: '/?view=explore'
    });
  } else if (v === 'guide') {
    const t = state.guideTab || 'manifest';
    if (t === 'graffiti') {
      updateSeoMeta({
        title: 'Graffiti-Leitfaden & Kodex — SPRAYMAP',
        description: 'Graffiti-Stufen von Tag bis Wholecar, respektvoller Umgang an der Wand, Hall-of-Fame-Etikette und Kultur auf Augenhöhe.',
        path: '/?view=guide&tab=graffiti'
      });
    } else if (t === 'legal') {
      updateSeoMeta({
        title: 'Rechts-Einordnung für Graffiti & Street-Art — SPRAYMAP',
        description: 'Grobe rechtliche Einordnung zu § 303 StGB, Schadensersatz, Verjährung und legalen Halls of Fame in Deutschland (keine Rechtsberatung).',
        path: '/?view=guide&tab=legal'
      });
    } else {
      updateSeoMeta({
        title: 'Leitfaden & Manifest — SPRAYMAP',
        description: 'Wofür SPRAYMAP steht: künstlerische Entfaltung, Unterstützung lokaler Shops, Inklusion und offenes urbanes Kunstarchiv.',
        path: '/?view=guide'
      });
    }
  } else if (v === 'profile') {
    const u = state.profileUserId ? getUser(state.profileUserId) || state.currentUser : state.currentUser;
    updateSeoMeta({
      title: u ? `@${u.username} — Profil auf SPRAYMAP` : 'Profil — SPRAYMAP',
      description: u ? `Dokumentierte Street-Art-Beiträge und Entdeckungen von @${u.username} auf SPRAYMAP.` : 'Dein anonymes Profil auf SPRAYMAP.',
      path: u ? `/?profile=${encodeURIComponent(u.username)}` : '/?view=profile'
    });
  } else if (v === 'messages') {
    updateSeoMeta({
      title: 'Verschlüsselte Chats (E2EE) — SPRAYMAP',
      description: 'Ende-zu-Ende-verschlüsselte Direktnachrichten und Gruppen-Chats für vertrauenswürdige Mitglieder der SPRAYMAP Community.',
      path: '/?view=messages'
    });
  } else {
    updateSeoMeta({
      title: 'SPRAYMAP — Street-Art Karte, Halls of Fame & Graffiti-Archiv',
      description: 'Interaktive Street-Art & Graffiti-Karte für Deutschland und Europa: legale Halls of Fame, lokale Graffiti-Shops, ÖPNV-Linien, Wand-Historie und Community-Archiv.',
      path: '/'
    });
  }
}

function switchView(viewName, { skipHistory = false } = {}) {
  if (viewName === 'admin' && !isModeratorUser()) {
    toast('Kein Zugriff: Nur für Administratoren & Moderatoren.', true);
    viewName = 'map';
  }
  state.activeView = viewName;
  document.body.dataset.activeView = viewName;
  byId('exploreSidebar')?.classList.remove('open');
  byId('appTopbar')?.classList.remove('mobile-search-open');
  document.querySelectorAll('.nav-btn, .tab-item[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === viewName));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
  if (viewName === 'map') {
    const wasDirty = state.dirtyViews.has('map');
    flushDirtyView('map');
    if (state.map && !state.useFallbackMap) {
      requestAnimationFrame(() => {
        state.map.resize();
        if (!wasDirty) {
          updateTransitMapLayers();
          renderMapPins();
        }
      });
    }
  } else if (viewName === 'explore') {
    if (state.dirtyViews.has('explore') || !byId('exploreGrid')?.children.length) {
      state.dirtyViews.delete('explore');
      renderExplore();
    }
  } else if (viewName === 'profile') {
    if (!state.profileUserId) state.profileUserId = state.activeUserId;
    state.dirtyViews.delete('profile');
    renderProfile();
  } else if (viewName === 'messages') {
    state.dirtyViews.delete('messages');
    renderMessages();
  } else if (viewName === 'guide') {
    state.dirtyViews.delete('guide');
    renderGuideView();
  } else if (viewName === 'admin') {
    loadAdminOverview();
  }
  updateSeoMetaForCurrentState();
  if (!skipHistory && window.history?.pushState) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('profile');
      url.searchParams.delete('tab');
      if (viewName === 'map') url.searchParams.delete('view');
      else url.searchParams.set('view', viewName);
      if (viewName === 'guide' && state.guideTab && state.guideTab !== 'manifest') {
        url.searchParams.set('tab', state.guideTab);
      }
      window.history.pushState(
        {
          view: viewName,
          profileUserId: viewName === 'profile' ? state.profileUserId : null,
          guideTab: viewName === 'guide' ? state.guideTab : null
        },
        '',
        url.toString()
      );
    } catch (_) {}
  }
}

// ==================== VIEW 5: LEITFADEN (MANIFEST, GRAFFITI-KODEX & RECHTS-EINORDNUNG) ====================
function openGuideView(tab = 'manifest') {
  state.guideTab = ['manifest', 'graffiti', 'legal'].includes(tab) ? tab : 'manifest';
  state.dirtyViews.add('guide');
  switchView('guide');
}

function renderGuideView() {
  const container = byId('guideContainer');
  if (!container) return;
  const tab = state.guideTab || 'manifest';

  let bodyHtml = '';
  if (tab === 'manifest') {
    bodyHtml = `
      <div class="guide-principle-banner">
        <span class="guide-eyebrow">00 // Oberster Grundsatz</span>
        <strong>Künstlerische Entfaltung zuerst — frei, offen und für alle Menschen.</strong>
        <p>
          Im Mittelpunkt von SPRAYMAP stehen die freie Entwicklung, Sichtbarkeit und Entfaltung urbaner Kunst im öffentlichen Raum — getragen von kreativem Austausch und einem positiven Mehrwert für die Gesellschaft.
          Kunst und diese Plattform gehören allen Menschen gleichermaßen: niemand wird benachteiligt oder ausgeschlossen, und das Wohl der Menschen steht immer vor Profit, Geld oder Macht.
        </p>
      </div>

      <div class="guide-grid">
        <article class="guide-card">
          <span class="guide-chapter-num">01 // HALTUNG ZU STRAFTATEN</span>
          <h3>Entfaltung von Kunst — keine Förderung von Straftaten</h3>
          <p>
            SPRAYMAP versteht sich als offenes, zeitgeschichtliches Dokumentations- und Kulturarchiv für urbane Kunst im öffentlichen Raum.
            Wir <strong>befürworten oder fördern keine Straftaten, keine Sachbeschädigung und kein unbefugtes Betreten</strong> von Privat- oder Betriebsgeländen.
          </p>
          <p>
            Unser Fokus liegt auf künstlerischer Weiterentwicklung, Austausch, legalen <strong>Halls of Fame</strong>, genehmigten Wandflächen und der fotografischen Bewahrung vergänglicher Kunstwerke im Stadtbild.
          </p>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">02 // SUPPORT YOUR LOCAL</span>
          <h3>Lokale Geschäfte statt großer Online-Konzerne</h3>
          <p>
            Auf der Karte findest du bewusst handverlesene, <strong>echte lokale Graffiti- und Künstlerbedarf-Läden vor Ort</strong> — und keine Affiliate-Links zu anonymen Online-Riesen.
          </p>
          <ul>
            <li>Lokale Läden sind lebendige Treffpunkte, teilen Fachwissen und beraten persönlich.</li>
            <li>Sie fördern lokale Jams, Nachwuchs-Workshops und unabhängige Kunstprojekte in deiner Stadt.</li>
            <li>Jeder Einkauf vor Ort stärkt echte Menschen in der Nachbarschaft statt zentraler Plattform-Monopole.</li>
          </ul>
          <div style="margin-top:6px">
            <button type="button" class="btn btn-sm btn-primary" data-open-store-submit="STORE">+ Submit: Shop, Hall oder Feature einreichen</button>
          </div>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">03 // INKLUSION & RESPEKT</span>
          <h3>Offene Kunst für alle — Null Toleranz für Ausgrenzung</h3>
          <p>
            Graffiti und Street-Art leben von Vielfalt, Kreativität und gegenseitigem Respekt. Auf SPRAYMAP gelten klare Grenzen:
          </p>
          <ul>
            <li><strong>Keine Benachteiligung & keine Ausgrenzung:</strong> Rassismus, Antisemitismus, Sexismus, Queerfeindlichkeit, Mobbing, Gewaltverherrlichung und verfassungsfeindliche Symbole werden konsequent entfernt.</li>
            <li><strong>Schutz unbeteiligter Menschen:</strong> Keine erkennbaren Personen und keine Kfz-Kennzeichen auf Fotos (§ 22 KUG / DSGVO).</li>
            <li><strong>Offene Meldestelle:</strong> Auch Menschen ohne Konto können jederzeit Inhalte melden (DSA Art. 16).</li>
          </ul>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">04 // VERTRAUEN IM E2EE-CHAT</span>
          <h3>Warum verschlüsselte Chats erst nach Bewährung öffnen</h3>
          <p>
            Echte Ende-zu-Ende-Verschlüsselung schützt die Privatsphäre der Kunst-Community — bedeutet aber auch, dass der Betreiber Inhalte nicht mitlesen kann.
          </p>
          <p>
            Damit der E2EE-Chat nicht für sachfremde oder illegale Zwecke missbraucht wird, ist er für neue und rein anonyme Accounts zunächst gesperrt und öffnet sich erst nach <strong>14 Tagen Mitgliedschaft + aktiver positiver Beteiligung</strong> oder durch einen <strong>persönlichen Einmal-Einladungscode</strong> eines Admins (wird nach Nutzung sofort gelöscht).
          </p>
        </article>
      </div>
    `;
  } else if (tab === 'graffiti') {
    const levels = [
      {
        rank: '01',
        name: 'Tag',
        sub: 'Basis · Handschrift & Flow',
        desc: 'Deine persönliche Signatur mit Marker oder Dose. Klingt simpel, ist aber das Herzstück: Hier entwickelst du Linienführung, Rhythmus, Flow und echte Can-Control — viele feilen ein ganzes Leben daran.',
        effort: 1,
        effortLabel: 'Stufe 1 / 6'
      },
      {
        rank: '02',
        name: 'Throw-Up (Hollow / 2-Color)',
        sub: 'Direkt · Bubble & Fill-In',
        desc: 'Kompakte, meist runde oder kantige Buchstaben aus schneller Outline — entweder pur als Hollow oder mit schnellem Fill-In und Schatten. Gebaut für klaren Wiedererkennungswert auf den ersten Blick.',
        effort: 2,
        effortLabel: 'Stufe 2 / 6'
      },
      {
        rank: '03',
        name: 'Straight Letter / Blockbuster',
        sub: 'Sauber · Typografie & 3D',
        desc: 'Klar lesbare, sauber konstruierte Buchstaben mit solidem 3D-Block, Highlights und Second Outline. Ideal, um Balkenstruktur, Proportionen und saubere Linien richtig sicher draufzuhaben.',
        effort: 3,
        effortLabel: 'Stufe 3 / 6'
      },
      {
        rank: '04',
        name: 'Piece (Masterpiece) & Semi-Wildstyle',
        sub: 'Ausgearbeitet · Farbe & Stil',
        desc: 'Mehrfarbiges Bild mit eigenem Style, Fades, Effekten, 3D-Tiefe und Background. Hier stecken spürbar Zeit, Vorbereitung und handwerkliche Liebe zum Detail drin.',
        effort: 4,
        effortLabel: 'Stufe 4 / 6'
      },
      {
        rank: '05',
        name: 'Wildstyle & 3D-Style',
        sub: 'Komplex · Verschachtelung & Raum',
        desc: 'Ineinander verwobene Buchstaben, Pfeile, Connections oder plastische 3D-Konstruktionen mit Licht und Schatten — die volle kreative Spielwiese für komplexe Style-Experimente.',
        effort: 5,
        effortLabel: 'Stufe 5 / 6'
      },
      {
        rank: '06',
        name: 'Character, Mural & Concept Wall',
        sub: 'Kollaboration · Gesamtbild',
        desc: 'Wenn mehrere Artist*innen oder eine Crew Styles, Characters und durchgehenden Hintergrund zu einer großen gemeinsamen Wand verschmelzen — Teamwork und Gesamtwirkung pur.',
        effort: 6,
        effortLabel: 'Stufe 6 / 6'
      }
    ];

    bodyHtml = `
      <div class="guide-card" style="border:1px solid var(--border-strong);box-shadow:var(--shadow-sm)">
        <span class="guide-chapter-num">01 // PIECE-HIERARCHIE — GEWACHSENER RESPEKT AN DER WAND</span>
        <h3>Vom Tag bis zur Concept Wall — kein Regelbuch von oben, sondern Szene-Konsens</h3>
        <p>
          In der Graffiti-Kultur gibt es eine ziemlich klare, über Jahrzehnte gewachsene Stufenfolge der Formen. Es geht dabei nicht darum, Leute einzuteilen — sondern darum, die Zeit, Mühe und Arbeit der anderen an geteilten Wänden und Halls of Fame fair zu respektieren.
        </p>
      </div>

      <div class="hierarchy-ladder">
        ${levels
          .map(
            (lvl) => `
          <div class="hierarchy-step">
            <div class="hierarchy-rank">${lvl.rank}</div>
            <div>
              <div class="hierarchy-name">${lvl.name}</div>
              <div class="hierarchy-sub">${lvl.sub}</div>
            </div>
            <div class="hierarchy-desc">${lvl.desc}</div>
            <div class="hierarchy-effort">
              <div class="effort-bars" aria-label="${lvl.effort} von 6">
                ${Array.from({ length: 6 }, (_, i) => `<span class="effort-bar${i < lvl.effort ? ' filled' : ''}"></span>`).join('')}
              </div>
              <span>${lvl.effortLabel}</span>
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="guide-grid">
        <article class="guide-card">
          <span class="guide-chapter-num">02 // GOING-OVER & FAIRNESS AN DER WAND</span>
          <h3>Wann und wie übermalt man an einer legalen Wand?</h3>
          <ul>
            <li><strong>Gleicher oder höherer Einsatz:</strong> Die einfachste Faustregel unter Writer*innen: Kein schnelles Tag oder halbes Throw-Up über ein ausgearbeitetes Piece oder Mural setzen. Wenn du eine Fläche neu malst, geh sauber und vollständig drüber — mit vergleichbarem oder höherem Einsatz.</li>
            <li><strong>Frische Bilder & Gedenk-Pieces stehen lassen:</strong> Was gerade erst frisch gemalt wurde, R.I.P.-Tributes und echte lokale Klassiker verdienen Zeit an der Wand.</li>
            <li><strong>Kein Crossen:</strong> Fremde Bilder einfach durchstreichen bringt niemandem etwas — wenn ein Spot geteilt wird, dann mit Respekt voreinander.</li>
          </ul>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">03 // MITEINANDER IN DER STADT & SZENE</span>
          <h3>Auf Augenhöhe — für die Szene und alle um uns herum</h3>
          <ul>
            <li><strong>Unbeteiligte in Ruhe lassen:</strong> Wohnhäuser von Privatleuten, kleine Läden aus der Nachbarschaft, Autos, Gedenkstätten und Gotteshäuser bleiben raus — starke Kunst gewinnt Respekt, statt Unbeteiligten Ärger zu machen.</li>
            <li><strong>Dosen wieder mitnehmen = Hall behalten:</strong> Leere Cans, Caps und Tüten nach der Session einpacken. Klingt simpel, ist aber der Hauptgrund, warum Städte legale Wände offen halten statt sie dichtzumachen.</li>
            <li><strong>Newcomer auf Augenhöhe mitnehmen:</strong> Jede*r stand mal mit der ersten Dose und wackeliger Linie vor der Wand. Ehrliche Tipps teilen statt von oben herab urteilen bringt alle weiter.</li>
          </ul>
        </article>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="guide-disclaimer-box" role="note">
        <strong>Wichtiger Hinweis — Keine Rechtsberatung & ohne Garantie</strong>
        <p>
          Die folgenden Informationen dienen ausschließlich der <strong>allgemeinen Aufklärung und groben rechtlichen Einordnung</strong> (Schwerpunkt: Deutschland).
          Sie stellen <strong>keine Rechtsberatung</strong> im Sinne des Rechtsdienstleistungsgesetzes (RDG) dar, ersetzen keine individuelle anwaltliche Beratung und erfolgen <strong>ohne Gewähr</strong> auf Vollständigkeit, Richtigkeit oder Aktualität.
          Bei konkreten rechtlichen Fragen oder laufenden Verfahren wende dich bitte immer an eine Fachanwältin / einen Fachanwalt.
        </p>
      </div>

      <div class="guide-grid">
        <article class="guide-card">
          <span class="guide-chapter-num">01 // DER LEGALE WEG</span>
          <h3>Wann ist Sprühen rechtlich erlaubt?</h3>
          <ul>
            <li><strong>Offizielle Halls of Fame / freigegebene Flächen:</strong> Von Gemeinden, Vereinen oder Eigentümer*innen ausdrücklich zum freien Bemalen freigegeben (immer aktuelle Schilder & Grenzen der Fläche prüfen!).</li>
            <li><strong>Schriftliche Einwilligung:</strong> Bei privaten oder gewerblichen Wänden die Erlaubnis der Eigentümer*innen vorher schriftlich festhalten.</li>
            <li><strong>Eigene Träger & Workshops:</strong> Leinwände, Holzplatten, legale Kulturprojekte und kommunale Jugendkunst-Angebote.</li>
          </ul>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">02 // STRAFRECHT (STGB — GROBE EINORDNUNG)</span>
          <h3>Welche Straftatbestände bei unerlaubtem Sprühen greifen können</h3>
          <ul>
            <li><strong>§ 303 Abs. 2 StGB (Sachbeschädigung):</strong> Bereits das <em>nicht nur unerhebliche und nicht nur vorübergehende</em> Verändern des äußeren Erscheinungsbilds einer fremden Sache ohne Erlaubnis ist strafbar — auch ohne Beschädigung der Substanz (selbst bei Kreide-/abwaschbarer Farbe möglich). <strong>Strafrahmen:</strong> Geldstrafe oder Freiheitsstrafe bis zu <strong>2 Jahren</strong>.</li>
            <li><strong>§ 304 StGB (Gemeinschädliche Sachbeschädigung):</strong> Gilt u. a. für <strong>Züge, S-/U-Bahnen, Busse</strong>, Brücken, Denkmäler, öffentliche Gebäude und Anlagen des öffentlichen Nutzens. <strong>Strafrahmen:</strong> Geldstrafe oder Freiheitsstrafe bis zu <strong>3 Jahren</strong>.</li>
            <li><strong>§ 123 StGB (Hausfriedensbruch):</strong> Unerlaubtes Betreten umfriedeter Grundstücke (z. B. Bahnhofs-Abstellanlagen, Depots, Baustellen). <strong>Strafrahmen:</strong> Geldstrafe oder Freiheitsstrafe bis zu <strong>1 Jahr</strong>.</li>
            <li><strong>Versuch & Beihilfe:</strong> Auch der bloße Versuch (§ 303 Abs. 3 StGB) sowie Unterstützung (z. B. „Schmiere stehen“) sind strafbar.</li>
          </ul>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">03 // ZIVILRECHT — OFT DIE HÄRTERE FOLGE</span>
          <h3>Schadensersatz, 30 Jahre Schulden & Insolvenz-Falle</h3>
          <ul>
            <li><strong>Voller Schadensersatz (§ 823 BGB):</strong> Eigentümer*innen und Verkehrsbetriebe verlangen regelmäßig sämtliche Reinigungs-, Neulackierungs-, Gutachter-, Anwalts- und Zugausfallkosten zurück. Bei Zügen oder Naturstein-Fassaden entstehen schnell <strong>mehrere tausend bis zehntausende Euro</strong> Forderung.</li>
            <li><strong>30 Jahre vollstreckbar (§ 197 BGB):</strong> Ein rechtskräftiger Schadensersatz-Titel bleibt bis zu <strong>30 Jahre</strong> lang samt Zinsen vollstreckbar (Lohn-/Kontopfändung) — auch wenn die Tat im Jugendalter geschah (§ 828 BGB).</li>
            <li><strong>Keine Befreiung durch Privatinsolvenz (§ 302 InsO):</strong> Forderungen aus einer <em>vorsätzlich begangenen unerlaubten Handlung</em> sind in der Regel von der Restschuldbefreiung ausgenommen.</li>
          </ul>
        </article>

        <article class="guide-card">
          <span class="guide-chapter-num">04 // LEBENSGEFAHR, JUGENDSTRAFRECHT & FOTO-RECHT</span>
          <h3>Sicherheit, Führungszeugnis & Urheberrecht</h3>
          <ul>
            <li><strong>Akute Lebensgefahr an Gleisen (§ 315 StGB / EBO):</strong> Moderne Züge sind kaum hörbar und haben lange Bremswege. Stromschienen (z. B. S-/U-Bahn) und Oberleitungen (<strong>15.000 V</strong>) sind tödlich — Lichtbögen können schon bei Annäherung ohne Berührung überspringen!</li>
            <li><strong>Jugendstrafrecht (JGG) & Führungszeugnis (§ 32 BZRG):</strong> Bei Jugendlichen/Heranwachsenden stehen Erziehungsmaßregeln (Sozialstunden, Auflagen) im Vordergrund, bei Wiederholung drohen Arrest oder Jugendstrafe; zivilrechtliche Schadensersatzforderungen bleiben trotzdem voll bestehen. Mehrfache oder höhere Verurteilungen (&gt; 90 Tagessätze) landen im Führungszeugnis.</li>
            <li><strong>Fotografieren & Hochladen:</strong> Panoramafreiheit (§ 59 UrhG) gilt nur für bleibende Werke von öffentlichen Wegen aus ohne Hilfsmittel; keine erkennbaren Personen oder Kennzeichen (§ 22 KUG / DSGVO).</li>
          </ul>
        </article>
      </div>

      <div class="legal-matrix-wrap">
        <table class="legal-matrix">
          <thead>
            <tr>
              <th>Situation</th>
              <th>Strafrecht (grobe Einordnung)</th>
              <th>Zivilrecht & Kostenrisiko</th>
              <th>Sicherheit & Bewertung</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Legale Hall of Fame / genehmigte Wand</strong></td>
              <td><strong>Kein Straftatbestand</strong> (bei Einhaltung der Flächen- & Ortsregeln).</td>
              <td>Keine Schadensersatzforderungen.</td>
              <td>Sicherer Raum für künstlerische Entwicklung & Austausch.</td>
            </tr>
            <tr>
              <td><strong>Fremde Wand / Hausfassade ohne Erlaubnis</strong></td>
              <td>§ 303 Abs. 2 StGB (bis 2 J. Freiheitsstrafe oder Geldstrafe); ggf. § 123 StGB.</td>
              <td>Reinigungs-/Maler-/Anwaltskosten (§ 823 BGB), oft 500 € bis 10.000+ €, bis zu 30 J. vollstreckbar.</td>
              <td>Trifft häufig Privatpersonen oder kleine Läden; hohes finanzielles Langzeitrisiko.</td>
            </tr>
            <tr>
              <td><strong>Züge, S-/U-Bahnen, Brücken, Depots</strong></td>
              <td>§ 304 StGB (bis 3 J.), § 123 StGB (Hausfriedensbruch), ggf. § 315 StGB (Bahnverkehr).</td>
              <td>Sehr hohe Reinigungs- & Betriebsausfallkosten (oft mehrere Tausend bis Zehntausende Euro), kaum insolvenzfähig (§ 302 InsO).</td>
              <td><strong>Akute Lebensgefahr</strong> durch Züge, Stromschienen & 15 kV Oberleitungen!</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="guide-hero">
      <span class="guide-eyebrow">SPRAYMAP // LEITFADEN & KOMPASS</span>
      <h1>Manifest, Graffiti-Kodex & Rechts-Einordnung</h1>
      <p>
        Wofür diese Plattform steht, wie die klassische Hierarchie der Pieces funktioniert und welche straf- und zivilrechtlichen Konsequenzen Künstler*innen kennen sollten — offen, transparent und ohne Beschönigung.
      </p>
    </div>

    <div class="profile-tabs" role="tablist" aria-label="Leitfaden-Kapitel">
      <button type="button" role="tab" aria-selected="${tab === 'manifest' ? 'true' : 'false'}" class="btn-chip${tab === 'manifest' ? ' active' : ''}" data-guide-tab="manifest">01 // Manifest & Werte</button>
      <button type="button" role="tab" aria-selected="${tab === 'graffiti' ? 'true' : 'false'}" class="btn-chip${tab === 'graffiti' ? ' active' : ''}" data-guide-tab="graffiti">02 // Graffiti-Leitfaden & Hierarchie</button>
      <button type="button" role="tab" aria-selected="${tab === 'legal' ? 'true' : 'false'}" class="btn-chip${tab === 'legal' ? ' active' : ''}" data-guide-tab="legal">03 // Rechts-Leitfaden (Einordnung)</button>
    </div>

    ${bodyHtml}

    <div class="inline-legal-footer">
      <button type="button" data-open-legal="privacy">Datenschutz</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="terms">AGB</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="disclaimer">Disclaimer</button>
      <span aria-hidden="true">·</span>
      <button type="button" class="legal-report-link" data-open-legal="report">Inhalt melden</button>
    </div>
  `;

  container.querySelectorAll('[data-guide-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.guideTab = btn.dataset.guideTab;
      renderGuideView();
      updateSeoMetaForCurrentState();
      if (window.history?.replaceState) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('view', 'guide');
          if (state.guideTab === 'manifest') url.searchParams.delete('tab');
          else url.searchParams.set('tab', state.guideTab);
          window.history.replaceState({ view: 'guide', guideTab: state.guideTab }, '', url.toString());
        } catch (_) {}
      }
    })
  );
}

// ==================== SUBMIT: SHOP, HALL OF FAME ODER FEATURE-IDEE EINREICHEN (MIT & OHNE KONTO) ====================
function openStoreSubmissionModal(initialKind = 'STORE') {
  const rawInit = String(initialKind || 'STORE').toUpperCase();
  let activeKind = rawInit === 'HOF' ? 'HOF' : rawInit === 'FEATURE' ? 'FEATURE' : 'STORE';
  const mapCenter = state.map && !state.useFallbackMap ? state.map.getCenter() : null;

  function renderSubmitForm() {
    const isHof = activeKind === 'HOF';
    const isFeature = activeKind === 'FEATURE';
    byId('confirmTitle').textContent = 'Submit — Shop, Hall oder Feature';
    const body = byId('confirmBody');
    body.innerHTML = `
      <div class="target-toggle cols-3" style="margin-bottom:12px">
        <button type="button" class="target-toggle-btn${activeKind === 'STORE' ? ' active' : ''}" data-sub-kind="STORE">Lokaler Shop</button>
        <button type="button" class="target-toggle-btn${isHof ? ' active' : ''}" data-sub-kind="HOF">Hall of Fame</button>
        <button type="button" class="target-toggle-btn${isFeature ? ' active' : ''}" data-sub-kind="FEATURE">Feature-Idee</button>
      </div>
      <p class="muted" style="margin-bottom:12px;font-size:12.5px">
        ${
          isFeature
            ? 'Dir fehlt eine wichtige Funktion auf SPRAYMAP oder du hast eine Idee, was noch besser werden kann? Teile es uns direkt mit (auch ohne Konto) — wir lesen jeden Vorschlag.'
            : isHof
              ? 'Fehlt eine legale Graffiti-Wand / Hall of Fame auf der Karte? Reiche sie hier ein (auch ohne Konto) — wir prüfen die Freigabe und schalten sie live.'
              : 'Fehlt ein lokaler Graffiti- oder Kunstladen auf der Karte (oder betreibst du selbst einen)? Reiche ihn hier ein (auch ohne Konto) — wir prüfen und ergänzen ihn.'
        }
      </p>
      ${
        isFeature
          ? `
            <form id="storeSubmitForm" style="display:flex;flex-direction:column;gap:10px">
              <div class="form-field">
                <label class="mini-label">Titel / Kurze Idee *</label>
                <input type="text" id="stSubName" class="input-dark" placeholder="z. B. Routenplaner zwischen Halls oder Favoriten-Filter" maxlength="100" required />
              </div>
              <div class="coord-row">
                <div class="form-field">
                  <label class="mini-label">Bereich</label>
                  <select id="stSubCity" class="input-dark">
                    <option value="Karte & Spots">Karte & Spots</option>
                    <option value="Halls & Shops">Halls & Shops</option>
                    <option value="Uploads & Fotos">Uploads & Fotos</option>
                    <option value="Profil & Community">Profil & Community</option>
                    <option value="Chats (E2EE)">Chats (E2EE)</option>
                    <option value="Design & Bedienung">Design & Bedienung</option>
                    <option value="Sonstiges">Sonstiges</option>
                  </select>
                </div>
                <div class="form-field">
                  <label class="mini-label">Wichtigkeit</label>
                  <select id="stSubAddress" class="input-dark">
                    <option value="Wichtig für mich" selected>Wichtig für mich</option>
                    <option value="Nice-to-have">Nice-to-have</option>
                    <option value="Fehlt dringend / Problem">Fehlt dringend / Problem</option>
                  </select>
                </div>
              </div>
              <div class="form-field">
                <label class="mini-label">Was fehlt dir & wie soll es funktionieren? *</label>
                <textarea id="stSubDesc" class="input-dark" rows="4" maxlength="1000" required placeholder="Beschreibe kurz dein Anliegen, den Anwendungsfall und was dir im Alltag auf SPRAYMAP helfen würde…"></textarea>
              </div>
              <div class="form-field">
                <label class="mini-label">Kontakt für Rückfragen (nur Admins, optional)</label>
                <input type="text" id="stSubContact" class="input-dark" value="${state.currentUser ? '@' + esc(state.currentUser.username) : ''}" placeholder="z. B. @Nutzername oder optional frei lassen" maxlength="160" />
                <span class="subtle-meta">Freiwillige Angabe — nur für Admins zur Prüfung einsehbar, wird bei Kontolöschung entfernt.</span>
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
                <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
                <button type="submit" class="btn btn-primary" id="stSubSubmitBtn">Feature-Idee einreichen</button>
              </div>
            </form>
          `
          : `
            <form id="storeSubmitForm" style="display:flex;flex-direction:column;gap:10px">
              <div class="coord-row">
                <div class="form-field">
                  <label class="mini-label">${isHof ? 'Name der Hall of Fame *' : 'Shop-Name *'}</label>
                  <input type="text" id="stSubName" class="input-dark" placeholder="${isHof ? 'z. B. Hall of Fame Nordbahnhof' : 'z. B. Farbwerk Street-Art'}" maxlength="90" required />
                </div>
                <div class="form-field">
                  <label class="mini-label">Stadt *</label>
                  <input type="text" id="stSubCity" class="input-dark" placeholder="z. B. Stuttgart" maxlength="60" required />
                </div>
              </div>
              <div class="form-field">
                <label class="mini-label">${isHof ? 'Adresse / genaue Lage *' : 'Vollständige Adresse (Straße, Nr., PLZ) *'}</label>
                <input type="text" id="stSubAddress" class="input-dark" placeholder="${isHof ? 'z. B. Mittnachtstraße / Unterführung' : 'z. B. Rotebühlstraße 42, 70178 Stuttgart'}" maxlength="160" required />
              </div>
              <div class="coord-row">
                <div class="form-field">
                  <label class="mini-label">${isHof ? 'Wand-Art / Länge (optional)' : 'Öffnungszeiten (optional)'}</label>
                  <input type="text" id="stSubHours" class="input-dark" placeholder="${isHof ? 'z. B. Betonwand, ca. 120 m, überdacht' : 'z. B. Mo–Fr 11–19 · Sa 11–17'}" maxlength="120" />
                </div>
                <div class="form-field">
                  <label class="mini-label">${isHof ? 'Hinweise / Besonderheiten (optional)' : 'Sortiment / Marken (Komma-getrennt)'}</label>
                  <input type="text" id="stSubBrands" class="input-dark" placeholder="${isHof ? 'z. B. frei zugänglich, Schilder beachten' : 'Montana, Molotow, Loop, Caps'}" maxlength="180" />
                </div>
              </div>
              <div class="form-field">
                <label class="mini-label">Kurzbeschreibung (optional)</label>
                <textarea id="stSubDesc" class="input-dark" rows="2" maxlength="500" placeholder="${isHof ? 'Zugang, Beleuchtung, Besonderheiten der Wand…' : 'Was zeichnet den Laden vor Ort aus?'}"></textarea>
              </div>
              <div class="coord-row">
                <div class="form-field">
                  <label class="mini-label">Breitengrad / Lat (optional)</label>
                  <input type="number" step="any" id="stSubLat" class="input-dark" placeholder="z. B. 48.7758" />
                </div>
                <div class="form-field">
                  <label class="mini-label">Längengrad / Lng (optional)</label>
                  <input type="number" step="any" id="stSubLng" class="input-dark" placeholder="z. B. 9.1829" />
                </div>
              </div>
              ${
                mapCenter
                  ? `<div><button type="button" class="btn btn-sm btn-ghost" id="stSubUseMapCenterBtn">Aktuelle Kartenmitte übernehmen (${mapCenter.lat.toFixed(4)}, ${mapCenter.lng.toFixed(4)})</button></div>`
                  : ''
              }
              <div class="form-field">
                <label class="mini-label">${isHof ? 'Quelle / Link / Kontakt zur Prüfung (nur Admins, optional)' : 'Website / Instagram / Kontakt zur Prüfung (nur Admins, optional)'}</label>
                <input type="text" id="stSubContact" class="input-dark" placeholder="${isHof ? 'z. B. Link zur Stadt-Info oder Verein' : 'z. B. @meinshop oder Website-URL'}" maxlength="160" />
                <span class="subtle-meta">Freiwillige Angabe — nur für Admins zur Prüfung einsehbar, wird bei Kontolöschung entfernt.</span>
              </div>
              <div class="legal-check-group">
                <label class="inline-check legal-check">
                  <input type="checkbox" id="stSubPhysicalCheck" required />
                  <span>${
                    isHof
                      ? 'Ich bestätige nach meinem Kenntnisstand, dass es sich um eine <strong>offiziell freigegebene / legale Hall of Fame</strong> handelt. *'
                      : 'Ich bestätige, dass es sich um ein <strong>reales, lokales Ladengeschäft vor Ort</strong> handelt (kein reiner Online-Shop). *'
                  }</span>
                </label>
              </div>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
                <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
                <button type="submit" class="btn btn-primary" id="stSubSubmitBtn">Zur Prüfung einreichen</button>
              </div>
            </form>
          `
      }
    `;

    body.querySelectorAll('[data-sub-kind]').forEach((btn) =>
      btn.addEventListener('click', () => {
        activeKind = btn.dataset.subKind;
        renderSubmitForm();
      })
    );
    body.querySelector('[data-close-modal]')?.addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
    byId('stSubUseMapCenterBtn')?.addEventListener('click', () => {
      if (!mapCenter) return;
      byId('stSubLat').value = mapCenter.lat.toFixed(5);
      byId('stSubLng').value = mapCenter.lng.toFixed(5);
    });
    byId('storeSubmitForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = byId('stSubSubmitBtn');
      const prevLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Wird eingereicht…';
      try {
        const payload = isFeature
          ? {
              kind: 'FEATURE',
              name: byId('stSubName').value.trim(),
              city: byId('stSubCity').value.trim(),
              address: byId('stSubAddress').value.trim(),
              description: byId('stSubDesc').value.trim(),
              contact_info: byId('stSubContact').value.trim()
            }
          : {
              kind: activeKind,
              name: byId('stSubName').value.trim(),
              city: byId('stSubCity').value.trim(),
              address: byId('stSubAddress').value.trim(),
              hours: byId('stSubHours').value.trim(),
              brands: byId('stSubBrands').value.trim(),
              description: byId('stSubDesc').value.trim(),
              lat: byId('stSubLat').value.trim(),
              lng: byId('stSubLng').value.trim(),
              contact_info: byId('stSubContact').value.trim(),
              is_physical_store_confirmed: !isHof ? byId('stSubPhysicalCheck').checked : false,
              is_legal_hall_confirmed: isHof ? byId('stSubPhysicalCheck').checked : false
            };
        await api('/api/place-submissions', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        byId('confirmModal').classList.add('hidden');
        if (isModeratorUser()) loadAdminOverview(true);
        toast(
          isFeature
            ? 'Danke! Deine Feature-Idee wurde direkt ans Team übermittelt.'
            : isHof
              ? 'Danke! Deine Hall of Fame wurde zur Prüfung eingereicht.'
              : 'Danke! Dein Shop-Vorschlag wurde zur Prüfung eingereicht.'
        );
      } catch (err) {
        toast(err.message, true);
        btn.disabled = false;
        btn.textContent = prevLabel;
      }
    });
  }

  renderSubmitForm();
  byId('confirmModal').classList.remove('hidden');
  setTimeout(() => byId('stSubName')?.focus(), 40);
}

// ==================== ADMIN MANAGEMENT CENTER (ADMIN / MODERATOR) ====================
async function loadAdminOverview(silent = false) {
  if (!isModeratorUser()) return;
  if (!silent) {
    state.admin.loading = true;
    renderAdminView();
  }
  try {
    const data = await api('/api/admin/overview');
    state.admin.data = data;
    state.moderationOpenCount =
      Number(data.stats?.open_reports || 0) + Number(data.stats?.pending_store_submissions || 0);
    renderTopbar();
  } catch (err) {
    toast(`Admin-Daten konnten nicht geladen werden: ${err.message}`, true);
  } finally {
    state.admin.loading = false;
    if (state.activeView === 'admin') renderAdminView();
  }
}

function renderAdminView() {
  const container = byId('adminContainer');
  if (!container) return;
  if (!isModeratorUser()) {
    container.innerHTML = `<div class="guest-empty-card"><h2>Kein Zugriff</h2><p>Dieser Bereich ist nur für Administratoren und Moderatoren freigeschaltet.</p></div>`;
    return;
  }

  const data = state.admin.data;
  const stats = data?.stats || {
    total_users: 0,
    suspended_users: 0,
    total_artworks: 0,
    total_spots: 0,
    total_comments: 0,
    total_messages: 0,
    open_reports: 0,
    total_reports: 0
  };
  const isAdmin = isAdminUser();

  const buildRowsForCurrentTab = () => {
    const q = (state.admin.query || '').trim().toLowerCase();
    if (state.admin.tab === 'reports') {
      const allReports = data?.reports || [];
      const filtered = allReports.filter((r) => {
        if (state.admin.reportFilter === 'OPEN' && r.status !== 'OPEN') return false;
        if (!q) return true;
        return (
          String(r.id).toLowerCase().includes(q) ||
          String(r.reason).toLowerCase().includes(q) ||
          String(r.details).toLowerCase().includes(q) ||
          String(r.artwork_title || '').toLowerCase().includes(q) ||
          String(r.reported_username || '').toLowerCase().includes(q) ||
          String(r.comment_content || '').toLowerCase().includes(q)
        );
      });
      const html =
        filtered.length === 0
          ? `<div class="muted" style="padding:18px;text-align:center">Keine passenden Meldungen vorhanden.</div>`
          : filtered
              .map((r) => {
                const isOpen = r.status === 'OPEN';
                const reasonTxt = REPORT_REASON_LABELS[r.reason] || r.reason;
                const targetDesc =
                  r.target_type === 'ARTWORK'
                    ? `Foto/Beitrag: ${esc(r.artwork_title || r.artwork_id || 'bereits entfernt')}`
                    : r.target_type === 'COMMENT'
                      ? `Kommentar: „${esc((r.comment_content || 'bereits entfernt').slice(0, 140))}“`
                      : r.target_type === 'USER'
                        ? `Nutzer: @${esc(r.reported_username || r.reported_user_id || 'gelöscht')}`
                        : `Allgemeiner Hinweis (${esc(r.target_url || 'Website')})`;
                return `
                  <div class="admin-row">
                    <div class="admin-row-main">
                      ${r.artwork_thumbnail_url ? `<img class="admin-thumb" src="${esc(safeMediaUrl(r.artwork_thumbnail_url))}" alt="" />` : ''}
                      <div class="admin-row-info">
                        <div class="admin-row-title">
                          <span>${esc(reasonTxt)}</span>
                          <span class="mod-status-pill${isOpen ? '' : ' resolved'}">${isOpen ? 'OFFEN' : esc(r.status)}</span>
                        </div>
                        <div class="subtle-meta">Ticket <code>${esc(r.id)}</code> · Melder: ${r.reporter_username ? '@' + esc(r.reporter_username) : 'Nicht-Nutzer (Gast)'} · ${esc(formatDateDE(r.created_at))}</div>
                        <div style="font-size:13px">${targetDesc}</div>
                        ${r.details ? `<div class="muted" style="font-size:12.5px">„${esc(r.details)}“</div>` : ''}
                        ${r.reporter_contact ? `<div class="subtle-meta">Rückmelde-Kontakt: ${esc(r.reporter_contact)}</div>` : ''}
                        ${r.resolution_note ? `<div class="subtle-meta">Notiz: ${esc(r.resolution_note)}</div>` : ''}
                      </div>
                    </div>
                    <div class="admin-row-actions">
                      ${
                        isOpen && r.artwork_id
                          ? `<button type="button" class="btn btn-sm btn-danger" data-adm-rep="${esc(r.id)}" data-adm-act="DELETE_ARTWORK">Foto löschen & schließen</button>`
                          : ''
                      }
                      ${
                        isOpen && r.comment_id
                          ? `<button type="button" class="btn btn-sm btn-danger" data-adm-rep="${esc(r.id)}" data-adm-act="DELETE_COMMENT">Kommentar löschen</button>`
                          : ''
                      }
                      ${
                        isOpen && isAdmin && r.reported_user_id && r.reported_user_id !== state.activeUserId
                          ? `<button type="button" class="btn btn-sm btn-danger" data-adm-rep="${esc(r.id)}" data-adm-act="SUSPEND_USER">Nutzer sperren</button>`
                          : ''
                      }
                      ${
                        isOpen
                          ? `<button type="button" class="btn btn-sm btn-ghost" data-adm-rep="${esc(r.id)}" data-adm-act="NONE">Als geprüft schließen</button>`
                          : ''
                      }
                    </div>
                  </div>
                `;
              })
              .join('');
      return { countText: null, html };
    }
    if (state.admin.tab === 'artworks') {
      const allArtworks = data?.artworks || [];
      const filtered = allArtworks.filter((a) => {
        if (!q) return true;
        return (
          String(a.title).toLowerCase().includes(q) ||
          String(a.uploader_username || '').toLowerCase().includes(q) ||
          String(a.spot_label || '').toLowerCase().includes(q) ||
          String(a.transit_code || '').toLowerCase().includes(q) ||
          String(a.style || '').toLowerCase().includes(q)
        );
      });
      const html =
        filtered.length === 0
          ? `<div class="muted" style="padding:18px;text-align:center">Keine Uploads gefunden.</div>`
          : filtered
              .map((a) => {
                const loc = a.transit_code
                  ? `${a.transit_city ? a.transit_city + ' · ' : ''}${a.transit_code}`
                  : a.spot_label
                    ? `${a.spot_label}${a.spot_district ? ' (' + a.spot_district + ')' : ''}`
                    : 'Spot';
                return `
                  <div class="admin-row">
                    <div class="admin-row-main">
                      <img class="admin-thumb" src="${esc(safeMediaUrl(a.thumbnail_url))}" alt="${esc(a.title)}" />
                      <div class="admin-row-info">
                        <div class="admin-row-title">
                          <span>${esc(a.title)}</span>
                          <span class="role-badge">${esc(a.style)}</span>
                          ${a.surface ? `<span class="role-badge">${esc(a.surface)}</span>` : ''}
                          ${a.anonymous_upload ? `<span class="role-badge">Anonym gepostet</span>` : ''}
                        </div>
                        <div class="subtle-meta">
                          Uploader: <strong>${a.uploader_username ? '@' + esc(a.uploader_username) : 'gelöschtes Konto'}</strong>
                          · ${esc(loc)} · ${esc(a.captured_at)} · ${a.comment_count} Kommentare
                        </div>
                      </div>
                    </div>
                    <div class="admin-row-actions">
                      <select class="input-dark admin-inline-select" data-adm-aw-status="${esc(a.id)}" aria-label="Status ändern">
                        ${['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED']
                          .map((st) => `<option value="${st}"${a.status === st ? ' selected' : ''}>${esc(statusLabel(st))}</option>`)
                          .join('')}
                      </select>
                      <button type="button" class="btn btn-sm btn-ghost" data-adm-aw-edit="${esc(a.id)}">${SVG.edit}<span>Bearbeiten</span></button>
                      <button type="button" class="btn btn-sm btn-ghost" data-adm-aw-open="${esc(a.id)}">Ansehen</button>
                      <button type="button" class="btn btn-sm btn-danger" data-adm-aw-del="${esc(a.id)}">Runternehmen</button>
                    </div>
                  </div>
                `;
              })
              .join('');
      return { countText: `${filtered.length} von ${allArtworks.length} Uploads`, html };
    }
    if (state.admin.tab === 'users') {
      const allUsers = data?.users || [];
      const filtered = allUsers.filter((u) => {
        if (!q) return true;
        return (
          String(u.username).toLowerCase().includes(q) ||
          String(u.role).toLowerCase().includes(q) ||
          String(u.bio || '').toLowerCase().includes(q)
        );
      });
      const html =
        filtered.length === 0
          ? `<div class="muted" style="padding:18px;text-align:center">Keine Nutzer gefunden.</div>`
          : filtered
              .map((u) => {
                const isSelf = u.id === state.activeUserId;
                return `
                  <div class="admin-row${u.is_suspended ? ' suspended' : ''}">
                    <div class="admin-row-main">
                      <button type="button" class="user-list-identity" style="flex:0 0 auto" data-open-profile="${esc(u.id)}">${avatarHtml(u, 'md')}</button>
                      <div class="admin-row-info">
                        <div class="admin-row-title">
                          <button type="button" class="mention-link" style="color:var(--text);font-weight:600" data-open-profile="${esc(u.id)}">@${esc(u.username)}</button>
                          <span class="role-badge ${esc(u.role)}">${esc(u.role)}</span>
                          <span class="${u.is_suspended ? 'status-pill-suspended' : 'status-pill-active'}">${u.is_suspended ? 'GESPERRT' : 'AKTIV'}</span>
                          <span class="trust-badge ${u.chat_revoked ? 'revoked' : u.chat_trusted ? 'verified' : 'pending'}">${u.chat_revoked ? 'CHAT GESPERRT' : u.chat_trusted ? (u.chat_trust_reason === 'INVITED' ? 'E2EE EINGELADEN' : 'E2EE FREI') : 'E2EE NEU'}</span>
                          ${isSelf ? `<span class="subtle-meta">(Du)</span>` : ''}
                        </div>
                        <div class="subtle-meta">
                          ${u.artwork_count} Uploads · ${u.comment_count} Kommentare · ${u.times_reported}× gemeldet · Beigetreten: ${esc(formatDateDE(u.created_at))}${u.chat_invited_by_username ? ` · Eingeladen von @${esc(u.chat_invited_by_username)}` : ''}${u.terms_version ? ` · AGB ${esc(u.terms_version)}` : ''}
                        </div>
                        ${u.is_suspended && u.suspension_reason ? `<div class="subtle-meta" style="color:var(--red)">Sperrgrund: ${esc(u.suspension_reason)}</div>` : ''}
                      </div>
                    </div>
                    <div class="admin-row-actions">
                      ${
                        isAdmin && !isSelf
                          ? `
                            <select class="input-dark admin-inline-select" data-adm-user-role="${esc(u.id)}" aria-label="Rolle ändern">
                              <option value="USER"${u.role === 'USER' ? ' selected' : ''}>USER</option>
                              <option value="MODERATOR"${u.role === 'MODERATOR' ? ' selected' : ''}>MODERATOR</option>
                              <option value="ADMIN"${u.role === 'ADMIN' ? ' selected' : ''}>ADMIN</option>
                            </select>
                            <button type="button" class="btn btn-sm ${u.chat_trusted ? 'btn-ghost' : 'btn-primary'}" data-adm-user-chat-trust="${esc(u.id)}" data-next-trust="${u.chat_trusted ? '0' : '1'}">
                              ${u.chat_trusted ? 'Chat sperren' : 'Chat freischalten'}
                            </button>
                            <button type="button" class="btn btn-sm ${u.is_suspended ? 'btn-primary' : 'btn-ghost'}" data-adm-user-suspend="${esc(u.id)}">
                              ${u.is_suspended ? 'Entsperren' : 'Sperren'}
                            </button>
                            ${
                              u.artwork_count > 0
                                ? `<button type="button" class="btn btn-sm btn-ghost" data-adm-user-wipe-uploads="${esc(u.id)}">Uploads löschen (${u.artwork_count})</button>`
                                : ''
                            }
                            <button type="button" class="btn btn-sm btn-danger" data-adm-user-del="${esc(u.id)}">Konto löschen</button>
                          `
                          : `<span class="subtle-meta">${isSelf ? 'Eigenes Admin-Konto geschützt' : 'Nur für Admins bearbeitbar'}</span>`
                      }
                    </div>
                  </div>
                `;
              })
              .join('');
      return { countText: `${filtered.length} von ${allUsers.length} registrierten Konten`, html };
    }
    if (state.admin.tab === 'comments') {
      const allComments = data?.comments || [];
      const filtered = allComments.filter((c) => {
        if (!q) return true;
        return (
          String(c.content).toLowerCase().includes(q) ||
          String(c.username).toLowerCase().includes(q) ||
          String(c.artwork_title).toLowerCase().includes(q)
        );
      });
      const html =
        filtered.length === 0
          ? `<div class="muted" style="padding:18px;text-align:center">Keine Kommentare gefunden.</div>`
          : filtered
              .map(
                (c) => `
                  <div class="admin-row">
                    <div class="admin-row-info" style="flex:1">
                      <div class="admin-row-title">
                        <button type="button" class="mention-link" style="color:var(--text);font-weight:600" data-open-profile="${esc(c.user_id)}">@${esc(c.username)}</button>
                        <span class="subtle-meta">zu „${esc(c.artwork_title || c.artwork_id)}“ · ${esc(formatDateDE(c.created_at))}</span>
                      </div>
                      <div style="font-size:13px">${esc(c.content)}</div>
                    </div>
                    <div class="admin-row-actions">
                      <button type="button" class="btn btn-sm btn-danger" data-adm-cmt-del="${esc(c.id)}">Löschen</button>
                    </div>
                  </div>
                `
              )
              .join('');
      return { countText: `${filtered.length} von ${allComments.length} Kommentaren`, html };
    }
    if (state.admin.tab === 'stores') {
      const allSubs = data?.store_submissions || [];
      const filtered = allSubs.filter((s) => {
        if (!q) return true;
        return (
          String(s.name).toLowerCase().includes(q) ||
          String(s.city).toLowerCase().includes(q) ||
          String(s.address).toLowerCase().includes(q) ||
          String(s.kind || 'STORE').toLowerCase().includes(q) ||
          String(s.status).toLowerCase().includes(q)
        );
      });
      const html =
        filtered.length === 0
          ? `<div class="muted" style="padding:18px;text-align:center">Noch keine Shop-, Hall- oder Feature-Einreichungen vorhanden.</div>`
          : filtered
              .map((s) => {
                const isPending = s.status === 'PENDING';
                const kindUp = String(s.kind || 'STORE').toUpperCase();
                const isHof = kindUp === 'HOF';
                const isFeature = kindUp === 'FEATURE';
                const pillCls = s.status === 'APPROVED' ? 'status-pill-active' : s.status === 'REJECTED' ? 'status-pill-suspended' : 'mod-status-pill';
                const kindBadge = isFeature
                  ? `<span class="feature-tag-pill">FEATURE</span>`
                  : isHof
                    ? `<span class="hof-tag-pill">HALL OF FAME</span>`
                    : `<span class="role-badge">SHOP</span>`;
                return `
                  <div class="admin-row">
                    <div class="admin-row-main">
                      <div class="admin-row-info">
                        <div class="admin-row-title">
                          ${kindBadge}
                          <span>${esc(s.name)}</span>
                          <span class="role-badge">${esc(s.city)}</span>
                          ${isFeature && s.address ? `<span class="role-badge">${esc(s.address)}</span>` : ''}
                          <span class="${pillCls}">${esc(s.status)}</span>
                        </div>
                        ${!isFeature ? `<div style="font-size:13px">${esc(s.address)}</div>` : ''}
                        <div class="subtle-meta">
                          ${!isFeature && s.hours ? `${esc(s.hours)} · ` : ''}${!isFeature && Array.isArray(s.brands) && s.brands.length ? `${esc(s.brands.join(', '))} · ` : ''}Eingereicht: ${esc(formatDateDE(s.created_at))} (${s.submitter_username ? '@' + esc(s.submitter_username) : 'Gast'})
                        </div>
                        ${s.description ? `<div class="${isFeature ? '' : 'muted'}" style="font-size:13px">${isFeature ? esc(s.description) : `„${esc(s.description)}“`}</div>` : ''}
                        ${s.contact_info ? `<div class="subtle-meta">${isFeature ? 'Kontakt' : 'Prüf-Kontakt / Quelle'}: <strong>${esc(s.contact_info)}</strong></div>` : ''}
                        ${s.review_note ? `<div class="subtle-meta">Notiz: ${esc(s.review_note)}</div>` : ''}
                      </div>
                    </div>
                    <div class="admin-row-actions">
                      ${
                        isPending
                          ? isFeature
                            ? `
                              <button type="button" class="btn btn-sm btn-primary" data-adm-store-act="APPROVE" data-adm-store-kind="FEATURE" data-adm-store-id="${esc(s.id)}">Übernehmen / Geplant</button>
                              <button type="button" class="btn btn-sm btn-danger" data-adm-store-act="REJECT" data-adm-store-kind="FEATURE" data-adm-store-id="${esc(s.id)}">Ablehnen</button>
                            `
                            : `
                              <div class="admin-store-coords">
                                <input type="number" step="any" class="input-dark" id="admStLat_${esc(s.id)}" value="${s.lat !== null && s.lat !== undefined ? esc(String(s.lat)) : ''}" placeholder="Lat (z. B. 48.77)" aria-label="Breitengrad" />
                                <input type="number" step="any" class="input-dark" id="admStLng_${esc(s.id)}" value="${s.lng !== null && s.lng !== undefined ? esc(String(s.lng)) : ''}" placeholder="Lng (z. B. 9.18)" aria-label="Längengrad" />
                              </div>
                              <button type="button" class="btn btn-sm btn-primary" data-adm-store-act="APPROVE" data-adm-store-kind="${esc(kindUp)}" data-adm-store-id="${esc(s.id)}">Auf Karte übernehmen</button>
                              <button type="button" class="btn btn-sm btn-danger" data-adm-store-act="REJECT" data-adm-store-kind="${esc(kindUp)}" data-adm-store-id="${esc(s.id)}">Ablehnen</button>
                            `
                          : `<span class="subtle-meta">${s.status === 'APPROVED' ? (isFeature ? 'Geplant / Übernommen' : 'Live auf der Karte') : 'Abgelehnt'}</span>`
                      }
                    </div>
                  </div>
                `;
              })
              .join('');
      return {
        countText: `${filtered.length} Einreichungen (${stats.pending_store_submissions || 0} offen) · ${stats.total_stores || state.stores.length} Shops · ${stats.total_halls || state.halls.length} Halls live`,
        html
      };
    }
    if (state.admin.tab === 'invites') {
      const allInvites = data?.chat_invites || [];
      const filtered = allInvites.filter((inv) => {
        if (!q) return true;
        return (
          String(inv.code || '').toLowerCase().includes(q) ||
          String(inv.created_by_username || '').toLowerCase().includes(q)
        );
      });
      const html =
        filtered.length === 0
          ? `<div class="muted" style="padding:18px;text-align:center">Keine aktiven Einladungscodes vorhanden. Erstelle oben einen neuen Einmal-Code.</div>`
          : filtered
              .map((inv) => {
                const expMs = inv.expires_at ? Date.parse(inv.expires_at) : 0;
                const daysLeft = expMs ? Math.max(0, Math.ceil((expMs - Date.now()) / 86400000)) : 0;
                return `
                  <div class="admin-row">
                    <div class="admin-row-main">
                      <div class="admin-row-info">
                        <div class="admin-row-title">
                          <code class="invite-code-val" style="font-size:14px">${esc(inv.code)}</code>
                          <span class="status-pill-active">EINMAL-CODE</span>
                        </div>
                        <div class="subtle-meta">
                          Erstellt von <strong>@${esc(inv.created_by_username || 'Admin')}</strong> · am ${esc(formatDateDE(inv.created_at))} · Gültig bis ${esc(formatDateDE(inv.expires_at))} (noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'})
                        </div>
                      </div>
                    </div>
                    <div class="admin-row-actions">
                      <button type="button" class="btn btn-sm btn-ghost" data-adm-inv-copy="${esc(inv.code)}">Kopieren</button>
                      ${isAdmin ? `<button type="button" class="btn btn-sm btn-danger" data-adm-inv-del="${esc(inv.code)}">Löschen</button>` : ''}
                    </div>
                  </div>
                `;
              })
              .join('');
      return {
        countText: `${filtered.length} aktive Einmal-Codes · Jeder Code ist 1× gültig und wird beim Einlösen sofort gelöscht.`,
        html
      };
    }
    return { countText: null, html: '' };
  };

  let tabBodyHtml = '';
  if (state.admin.loading && !data) {
    tabBodyHtml = `<div class="guest-empty-card"><p>Lade Admin-Übersicht…</p></div>`;
  } else if (state.admin.tab === 'reports') {
    tabBodyHtml = `
      <div class="admin-toolbar">
        <div class="admin-subfilter-pills">
          <button type="button" class="btn-chip${state.admin.reportFilter === 'OPEN' ? ' active' : ''}" data-admin-rep-filter="OPEN">Offen (${stats.open_reports})</button>
          <button type="button" class="btn-chip${state.admin.reportFilter === 'ALL' ? ' active' : ''}" data-admin-rep-filter="ALL">Alle (${stats.total_reports})</button>
        </div>
        <input type="search" id="adminSearchInput" class="input-dark" placeholder="Meldungen durchsuchen…" value="${esc(state.admin.query)}" />
      </div>
      <div class="admin-list" id="adminRowsWrap"></div>
    `;
  } else if (state.admin.tab === 'artworks') {
    tabBodyHtml = `
      <div class="admin-toolbar">
        <div class="muted" id="adminCountLabel"></div>
        <input type="search" id="adminSearchInput" class="input-dark" placeholder="Titel, @Uploader, Ort, Linie suchen…" value="${esc(state.admin.query)}" />
      </div>
      <div class="admin-list" id="adminRowsWrap"></div>
    `;
  } else if (state.admin.tab === 'users') {
    tabBodyHtml = `
      <div class="admin-toolbar">
        <div class="muted" id="adminCountLabel"></div>
        <input type="search" id="adminSearchInput" class="input-dark" placeholder="@Nutzername oder Rolle suchen…" value="${esc(state.admin.query)}" />
      </div>
      <div class="admin-list" id="adminRowsWrap"></div>
    `;
  } else if (state.admin.tab === 'comments') {
    tabBodyHtml = `
      <div class="admin-toolbar">
        <div class="muted" id="adminCountLabel"></div>
        <input type="search" id="adminSearchInput" class="input-dark" placeholder="Kommentartext oder @Autor suchen…" value="${esc(state.admin.query)}" />
      </div>
      <div class="admin-list" id="adminRowsWrap"></div>
    `;
  } else if (state.admin.tab === 'stores') {
    tabBodyHtml = `
      <div class="admin-toolbar">
        <div class="muted" id="adminCountLabel"></div>
        <input type="search" id="adminSearchInput" class="input-dark" placeholder="Name, Stadt, Shop, Hall, Feature suchen…" value="${esc(state.admin.query)}" />
      </div>
      <div class="admin-list" id="adminRowsWrap"></div>
    `;
  } else if (state.admin.tab === 'invites') {
    tabBodyHtml = `
      <div class="admin-toolbar">
        <div class="muted" id="adminCountLabel"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          ${
            isAdmin
              ? `
                <select id="adminInviteTtlSelect" class="input-dark admin-inline-select" aria-label="Gültigkeitsdauer">
                  <option value="7">7 Tage gültig</option>
                  <option value="14">14 Tage gültig</option>
                  <option value="30" selected>30 Tage gültig</option>
                  <option value="90">90 Tage gültig</option>
                </select>
                <button type="button" class="btn btn-sm btn-primary" id="adminCreateInviteBtn">+ Einmal-Code erstellen</button>
              `
              : `<span class="subtle-meta">Nur Admins können Codes erstellen</span>`
          }
          <input type="search" id="adminSearchInput" class="input-dark" placeholder="Code oder @Admin suchen…" value="${esc(state.admin.query)}" />
        </div>
      </div>
      <div class="admin-list" id="adminRowsWrap"></div>
    `;
  } else {
    tabBodyHtml = `
      <div class="safety-grid">
        <div class="safety-card">
          <h3>Geschützter Testmodus (Passwort-Sperre)</h3>
          <p class="muted">Die Website ist über die Netlify Edge Function <code>site-gate</code> geschützt. Solange die Umgebungsvariable <code>SITE_GATE_PASSWORD</code> in Netlify gesetzt ist, muss bei jeder neuen Browser-Sitzung das Test-Passwort eingegeben werden.</p>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
            <a href="/__gate/logout" class="btn btn-sm btn-danger" style="text-decoration:none">Test-Sitzung jetzt sperren</a>
          </div>
        </div>
        <div class="safety-card">
          <h3>Rechtliches & DSA-Meldestelle</h3>
          <p class="muted">Alle Uploads verlangen aktive Bestätigung (§ 59 UrhG & § 22 KUG / keine Personen), EXIF/GPS werden zweifach entfernt, externe Kartenkacheln erst nach Einwilligung geladen und Nicht-Nutzer können Verstöße ohne Konto melden.</p>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm btn-ghost" data-open-legal="privacy">Datenschutz prüfen</button>
            <button type="button" class="btn btn-sm btn-ghost" data-open-legal="terms">AGB prüfen</button>
            <button type="button" class="btn btn-sm btn-ghost" data-open-legal="disclaimer">Disclaimer prüfen</button>
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="admin-header">
      <div>
        <h1>Admin-Center <span class="role-badge ${esc(state.currentUser.role)}">${esc(state.currentUser.role)}</span></h1>
        <p class="muted">Uploads verwalten, Meldungen (DSA Art. 16) bearbeiten, Nutzer regulieren und Website absichern.</p>
      </div>
      <div class="admin-header-actions">
        <button type="button" class="btn btn-sm btn-ghost" id="adminRefreshBtn">Aktualisieren</button>
        <a href="/__gate/logout" class="btn btn-sm btn-ghost" style="text-decoration:none">Test-Zugang sperren</a>
      </div>
    </div>

    <div class="admin-kpi-grid">
      <div class="admin-kpi-card${stats.open_reports > 0 ? ' warn' : ''}">
        <span class="admin-kpi-val">${stats.open_reports}</span>
        <span class="admin-kpi-label">Offene Meldungen</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-val">${stats.total_artworks}</span>
        <span class="admin-kpi-label">Uploads / Werke</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-val">${stats.total_users}</span>
        <span class="admin-kpi-label">Nutzer gesamt</span>
      </div>
      <div class="admin-kpi-card${stats.suspended_users > 0 ? ' danger' : ''}">
        <span class="admin-kpi-val">${stats.suspended_users}</span>
        <span class="admin-kpi-label">Gesperrte Konten</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-val">${stats.total_comments}</span>
        <span class="admin-kpi-label">Kommentare</span>
      </div>
      <div class="admin-kpi-card${(stats.pending_store_submissions || 0) > 0 ? ' warn' : ''}">
        <span class="admin-kpi-val">${stats.pending_store_submissions || 0}</span>
        <span class="admin-kpi-label">Offene Submits</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-val">${stats.total_spots}</span>
        <span class="admin-kpi-label">Kartierte Spots</span>
      </div>
    </div>

    <div class="profile-tabs">
      <button type="button" class="btn-chip${state.admin.tab === 'reports' ? ' active' : ''}" data-admin-tab="reports">Meldungen (${stats.open_reports})</button>
      <button type="button" class="btn-chip${state.admin.tab === 'stores' ? ' active' : ''}" data-admin-tab="stores">Submit (${stats.pending_store_submissions || 0})</button>
      <button type="button" class="btn-chip${state.admin.tab === 'artworks' ? ' active' : ''}" data-admin-tab="artworks">Uploads (${stats.total_artworks})</button>
      <button type="button" class="btn-chip${state.admin.tab === 'users' ? ' active' : ''}" data-admin-tab="users">Nutzer (${stats.total_users})</button>
      ${isAdmin ? `<button type="button" class="btn-chip${state.admin.tab === 'invites' ? ' active' : ''}" data-admin-tab="invites">Chat-Codes (${stats.active_chat_invites || 0})</button>` : ''}
      <button type="button" class="btn-chip${state.admin.tab === 'comments' ? ' active' : ''}" data-admin-tab="comments">Kommentare (${stats.total_comments})</button>
      <button type="button" class="btn-chip${state.admin.tab === 'system' ? ' active' : ''}" data-admin-tab="system">Testmodus & Sicherheit</button>
    </div>

    ${tabBodyHtml}

    <div class="inline-legal-footer">
      <button type="button" data-open-legal="privacy">Datenschutz</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="terms">AGB</button>
      <span aria-hidden="true">·</span>
      <button type="button" data-open-legal="disclaimer">Disclaimer</button>
      <span aria-hidden="true">·</span>
      <button type="button" class="legal-report-link" data-open-legal="report">Inhalt melden</button>
    </div>
  `;

  const renderAdminRows = () => {
    const rowsWrap = byId('adminRowsWrap');
    if (!rowsWrap) return;
    const { countText, html } = buildRowsForCurrentTab();
    const countEl = byId('adminCountLabel');
    if (countEl && countText !== null) countEl.textContent = countText;
    rowsWrap.innerHTML = html;

    // Report actions
    rowsWrap.querySelectorAll('[data-adm-rep]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const repId = btn.dataset.admRep;
        const action = btn.dataset.admAct;
        btn.disabled = true;
        try {
          const res = await api(`/api/moderation/reports/${encodeURIComponent(repId)}/resolve`, {
            method: 'POST',
            body: JSON.stringify({
              status: 'RESOLVED',
              action,
              resolution_note:
                action === 'DELETE_ARTWORK'
                  ? 'Beitrag inkl. Bilddatei durch Moderation entfernt'
                  : action === 'DELETE_COMMENT'
                    ? 'Kommentar durch Moderation entfernt'
                    : action === 'SUSPEND_USER'
                      ? 'Konto durch Moderation wegen Regelverstoß gesperrt'
                      : 'Geprüft und abgeschlossen'
            })
          });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast('Meldung bearbeitet.');
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
        }
      })
    );

    // Artwork status / edit / open / delete
    rowsWrap.querySelectorAll('[data-adm-aw-status]').forEach((sel) =>
      sel.addEventListener('change', async () => {
        try {
          const res = await api(`/api/admin/artworks/${encodeURIComponent(sel.dataset.admAwStatus)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: sel.value })
          });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast('Status aktualisiert.');
        } catch (err) { toast(err.message, true); }
      })
    );
    rowsWrap.querySelectorAll('[data-adm-aw-edit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const aw = (data?.artworks || []).find((a) => a.id === btn.dataset.admAwEdit) || getArtwork(btn.dataset.admAwEdit);
        if (aw) openAdminEditArtworkModal(aw);
      })
    );
    rowsWrap.querySelectorAll('[data-adm-aw-open]').forEach((btn) =>
      btn.addEventListener('click', () => {
        openArtworkOnMap(btn.dataset.admAwOpen);
      })
    );
    rowsWrap.querySelectorAll('[data-adm-aw-del]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const aw = (data?.artworks || []).find((a) => a.id === btn.dataset.admAwDel);
        if (aw) openAdminDeleteArtworkModal(aw);
      })
    );

    // User role / chat-trust / suspend / wipe uploads / delete
    rowsWrap.querySelectorAll('[data-adm-user-role]').forEach((sel) =>
      sel.addEventListener('change', async () => {
        try {
          const res = await api(`/api/admin/users/${encodeURIComponent(sel.dataset.admUserRole)}`, {
            method: 'PATCH',
            body: JSON.stringify({ role: sel.value })
          });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast(`Rolle auf ${sel.value} geändert.`);
        } catch (err) { toast(err.message, true); loadAdminOverview(true); }
      })
    );
    rowsWrap.querySelectorAll('[data-adm-user-chat-trust]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const uid = btn.dataset.admUserChatTrust;
        const enable = btn.dataset.nextTrust === '1';
        btn.disabled = true;
        try {
          const res = await api(`/api/admin/users/${encodeURIComponent(uid)}`, {
            method: 'PATCH',
            body: JSON.stringify({ chat_trusted: enable })
          });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast(enable ? 'E2EE-Chat für dieses Konto freigeschaltet.' : 'E2EE-Chat für dieses Konto gesperrt.');
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
        }
      })
    );
    rowsWrap.querySelectorAll('[data-adm-user-suspend]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const u = (data?.users || []).find((x) => x.id === btn.dataset.admUserSuspend);
        if (u) openAdminSuspendModal(u);
      })
    );
    rowsWrap.querySelectorAll('[data-adm-user-wipe-uploads]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const u = (data?.users || []).find((x) => x.id === btn.dataset.admUserWipeUploads);
        if (u) openAdminWipeUploadsModal(u);
      })
    );
    rowsWrap.querySelectorAll('[data-adm-user-del]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const u = (data?.users || []).find((x) => x.id === btn.dataset.admUserDel);
        if (u) openAdminDeleteUserModal(u);
      })
    );

    // Store / Hall / Feature submission review
    rowsWrap.querySelectorAll('[data-adm-store-act]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const subId = btn.dataset.admStoreId;
        const decision = btn.dataset.admStoreAct;
        const kindUp = btn.dataset.admStoreKind || 'STORE';
        const isFeature = kindUp === 'FEATURE';
        const lat = byId(`admStLat_${subId}`)?.value.trim() || '';
        const lng = byId(`admStLng_${subId}`)?.value.trim() || '';
        btn.disabled = true;
        try {
          const res = await api(`/api/admin/store-submissions/${encodeURIComponent(subId)}/review`, {
            method: 'POST',
            body: JSON.stringify({
              decision,
              lat: isFeature ? undefined : lat,
              lng: isFeature ? undefined : lng,
              review_note:
                decision === 'APPROVE'
                  ? isFeature
                    ? 'Als Feature-Idee übernommen / geplant'
                    : 'Geprüft und auf der Karte freigeschaltet'
                  : 'Nach Prüfung nicht aufgenommen'
            })
          });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast(
            decision === 'APPROVE'
              ? isFeature
                ? 'Feature-Idee als geplant übernommen!'
                : res.hall
                  ? 'Hall of Fame freigegeben & live auf der Karte sichtbar!'
                  : 'Shop freigegeben & live auf der Karte sichtbar!'
              : 'Vorschlag abgelehnt.'
          );
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
        }
      })
    );

    // Admin Chat-Codes row actions
    rowsWrap.querySelectorAll('[data-adm-inv-copy]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const code = btn.dataset.admInvCopy;
        if (code && navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(code).then(() => toast(`Code ${code} kopiert.`)).catch(() => toast(code));
        } else if (code) {
          toast(`Code: ${code}`);
        }
      })
    );
    rowsWrap.querySelectorAll('[data-adm-inv-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const code = btn.dataset.admInvDel;
        btn.disabled = true;
        try {
          const res = await api(`/api/admin/chat-invites/${encodeURIComponent(code)}`, { method: 'DELETE' });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast(`Einmal-Code ${code} gelöscht.`);
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
        }
      })
    );

    // Comment delete
    rowsWrap.querySelectorAll('[data-adm-cmt-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const res = await api(`/api/admin/comments/${encodeURIComponent(btn.dataset.admCmtDel)}`, { method: 'DELETE' });
          applyBootstrap(res.state);
          await loadAdminOverview(true);
          toast('Kommentar gelöscht.');
        } catch (err) {
          toast(err.message, true);
          btn.disabled = false;
        }
      })
    );
  };

  renderAdminRows();

  // Wire admin view shell events (input stays mounted & never loses focus/IME!)
  byId('adminRefreshBtn')?.addEventListener('click', () => loadAdminOverview());
  container.querySelectorAll('[data-admin-tab]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.admin.tab = btn.dataset.adminTab;
      state.admin.query = '';
      renderAdminView();
    })
  );
  container.querySelectorAll('[data-admin-rep-filter]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.admin.reportFilter = btn.dataset.adminRepFilter;
      renderAdminView();
    })
  );
  byId('adminSearchInput')?.addEventListener('input', (e) => {
    state.admin.query = e.target.value;
    renderAdminRows();
  });

  // Admin Chat-Codes create button
  byId('adminCreateInviteBtn')?.addEventListener('click', async () => {
    const btn = byId('adminCreateInviteBtn');
    const ttlDays = Number(byId('adminInviteTtlSelect')?.value || 30);
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/admin/chat-invites', {
        method: 'POST',
        body: JSON.stringify({ ttl_days: ttlDays })
      });
      applyBootstrap(res.state);
      await loadAdminOverview(true);
      if (res.invite?.code && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(res.invite.code).catch(() => {});
      }
      toast(`Einmal-Code ${res.invite?.code || ''} erstellt & kopiert!`);
    } catch (err) {
      toast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

function openAdminEditArtworkModal(aw) {
  if (!isModeratorUser() || !aw) return;
  const fullAw = getArtwork(aw.id) || aw;
  const spot = fullAw.spot_id ? getSpot(fullAw.spot_id) : null;
  const isTransit = Boolean(fullAw.transit_line_id);
  const artistObj = fullAw.artist_id ? getArtist(fullAw.artist_id) : null;
  const currentArtistName = aw.artist_name !== undefined ? aw.artist_name : artistObj ? artistObj.name : '';
  const tagsStr = Array.isArray(fullAw.tags) ? fullAw.tags.join(', ') : Array.isArray(aw.tags) ? aw.tags.join(', ') : '';
  const tm = fullAw.train_meta || aw.train_meta || {};

  const styleOptions = [...new Set(['Wildstyle', 'Throw-up', 'Mural', 'Stencil', 'Piece', 'Tag', 'Train', fullAw.style].filter(Boolean))];
  const surfaceOptions = [
    ...new Set(['Betonwand', 'Hall of Fame', 'Hausfassade', 'Brücke', 'Stromkasten', 'Zug / S-Bahn', 'Sonstige', fullAw.surface].filter(Boolean))
  ];
  const statusOptions = ['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED'];

  byId('adminEditModalTitle').textContent = `Upload bearbeiten`;
  const body = byId('adminEditModalBody');
  body.innerHTML = `
    <div class="shared-artwork-card" style="cursor:default;margin-bottom:14px">
      <img src="${esc(safeMediaUrl(fullAw.thumbnail_url || fullAw.image_url))}" alt="${esc(fullAw.title)}" />
      <div class="shared-aw-info">
        <div class="shared-aw-title">${esc(fullAw.title)}</div>
        <div class="shared-aw-sub">
          ID: <code>${esc(fullAw.id)}</code>${aw.uploader_username ? ` · Uploader: @${esc(aw.uploader_username)}` : ''}
        </div>
      </div>
    </div>
    <form id="adminEditArtworkForm" style="display:flex;flex-direction:column;gap:12px">
      <div class="form-field">
        <label class="mini-label">Name / Titel *</label>
        <input type="text" id="admEditTitle" class="input-dark" maxlength="100" value="${esc(fullAw.title)}" required />
      </div>
      <div class="coord-row">
        <div class="form-field">
          <label class="mini-label">Stil</label>
          <select id="admEditStyle" class="input-dark">
            ${styleOptions.map((st) => `<option value="${esc(st)}"${fullAw.style === st ? ' selected' : ''}>${esc(st)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="mini-label">Untergrund</label>
          <select id="admEditSurface" class="input-dark">
            ${surfaceOptions.map((sf) => `<option value="${esc(sf)}"${fullAw.surface === sf ? ' selected' : ''}>${esc(sf)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="coord-row">
        <div class="form-field">
          <label class="mini-label">Status</label>
          <select id="admEditStatus" class="input-dark">
            ${statusOptions.map((st) => `<option value="${st}"${fullAw.status === st ? ' selected' : ''}>${esc(statusLabel(st))}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="mini-label">Aufnahmedatum</label>
          <input type="date" id="admEditCapturedAt" class="input-dark" value="${esc(fullAw.captured_at || '')}" />
        </div>
      </div>
      <div class="coord-row">
        <div class="form-field">
          <label class="mini-label">Künstler / Crew</label>
          <input type="text" id="admEditArtist" class="input-dark" maxlength="60" list="artistDatalist" placeholder="Leer lassen = unbekannt" value="${esc(currentArtistName)}" />
        </div>
        <div class="form-field">
          <label class="mini-label">Tags (kommagetrennt)</label>
          <input type="text" id="admEditTags" class="input-dark" placeholder="z. B. chrome, hall, legal" value="${esc(tagsStr)}" />
        </div>
      </div>
      ${
        !isTransit && spot
          ? `
        <div class="coord-row">
          <div class="form-field">
            <label class="mini-label">Ort / Adresse (Spot)</label>
            <input type="text" id="admEditSpotAddress" class="input-dark" maxlength="120" value="${esc(spot.address_label || '')}" />
          </div>
          <div class="form-field">
            <label class="mini-label">Bezirk / Stadtteil</label>
            <input type="text" id="admEditSpotDistrict" class="input-dark" maxlength="60" value="${esc(spot.district || '')}" />
          </div>
        </div>
      `
          : ''
      }
      ${
        isTransit
          ? `
        <div class="coord-row">
          <div class="form-field">
            <label class="mini-label">Zugtyp / Baureihe</label>
            <input type="text" id="admEditRollingStock" class="input-dark" maxlength="60" value="${esc(tm.rolling_stock || '')}" />
          </div>
          <div class="form-field">
            <label class="mini-label">Format</label>
            <input type="text" id="admEditTrainFormat" class="input-dark" maxlength="40" value="${esc(tm.format || '')}" />
          </div>
        </div>
        <div class="form-field">
          <label class="mini-label">Sichtungs-Station</label>
          <input type="text" id="admEditSightingStation" class="input-dark" maxlength="80" value="${esc(tm.sighting_station || '')}" />
        </div>
      `
          : ''
      }
      <div class="form-field">
        <label class="mini-label">Beschreibung</label>
        <textarea id="admEditDescription" class="input-dark" rows="3" maxlength="600">${esc(fullAw.description || '')}</textarea>
      </div>
      <div class="legal-check-group">
        <label class="inline-check">
          <input type="checkbox" id="admEditCommentsDisabled"${fullAw.comments_disabled ? ' checked' : ''} />
          <span>Kommentare für diesen Beitrag deaktivieren</span>
        </label>
        <label class="inline-check">
          <input type="checkbox" id="admEditAnonymous"${fullAw.anonymous_upload ? ' checked' : ''} />
          <span>Uploader öffentlich als „Anonym“ anzeigen</span>
        </label>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
        <button type="button" class="btn btn-ghost" data-close-modal="adminEditModal">Abbrechen</button>
        <button type="submit" class="btn btn-primary" id="admEditSaveBtn">Änderungen speichern</button>
      </div>
    </form>
  `;

  body.querySelector('[data-close-modal]')?.addEventListener('click', () => byId('adminEditModal').classList.add('hidden'));
  byId('adminEditArtworkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = byId('admEditSaveBtn');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Wird gespeichert…';
    }
    try {
      const payload = {
        title: byId('admEditTitle').value.trim(),
        style: byId('admEditStyle').value,
        surface: byId('admEditSurface').value,
        status: byId('admEditStatus').value,
        captured_at: byId('admEditCapturedAt').value,
        artist_name: byId('admEditArtist').value.trim(),
        tags: byId('admEditTags').value,
        description: byId('admEditDescription').value.trim(),
        comments_disabled: byId('admEditCommentsDisabled').checked,
        anonymous_upload: byId('admEditAnonymous').checked
      };
      if (!isTransit && spot) {
        payload.spot_address_label = byId('admEditSpotAddress')?.value.trim();
        payload.spot_district = byId('admEditSpotDistrict')?.value.trim();
      }
      if (isTransit) {
        payload.rolling_stock = byId('admEditRollingStock')?.value.trim();
        payload.train_format = byId('admEditTrainFormat')?.value.trim();
        payload.sighting_station = byId('admEditSightingStation')?.value.trim();
      }
      const res = await api(`/api/admin/artworks/${encodeURIComponent(fullAw.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      byId('adminEditModal').classList.add('hidden');
      applyBootstrap(res.state);
      if (state.activeView === 'admin') await loadAdminOverview(true);
      toast('Upload erfolgreich aktualisiert.');
    } catch (err) {
      toast(err.message, true);
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Änderungen speichern';
      }
    }
  });
  byId('adminEditModal').classList.remove('hidden');
}

function openAdminDeleteArtworkModal(aw) {
  byId('confirmTitle').textContent = 'Upload endgültig runternehmen?';
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:14px">
      „${esc(aw.title)}“ (von ${aw.uploader_username ? '@' + esc(aw.uploader_username) : 'unbekannt'}) inklusive Bilddatei aus dem Speicher, Kommentaren und Bewertungen dauerhaft entfernen?
    </p>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
      <button type="button" class="btn btn-danger" id="admConfirmDelAwBtn">Endgültig entfernen</button>
    </div>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('admConfirmDelAwBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await api(`/api/admin/artworks/${encodeURIComponent(aw.id)}`, { method: 'DELETE' });
      byId('confirmModal').classList.add('hidden');
      applyBootstrap(res.state);
      await loadAdminOverview(true);
      toast('Upload inkl. Bilddatei entfernt.');
    } catch (err) {
      toast(err.message, true);
      btn.disabled = false;
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

function openAdminSuspendModal(u) {
  const willSuspend = !u.is_suspended;
  byId('confirmTitle').textContent = willSuspend ? `@${u.username} sperren?` : `@${u.username} entsperren?`;
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:12px">
      ${
        willSuspend
          ? 'Alle aktiven Sitzungen des Kontos werden sofort beendet. Der Nutzer kann sich nicht mehr anmelden oder Inhalte hochladen.'
          : 'Das Konto wird wieder freigeschaltet und kann sich erneut anmelden.'
      }
    </p>
    <form id="admSuspendForm" style="display:flex;flex-direction:column;gap:12px">
      ${
        willSuspend
          ? `<div>
               <label class="mini-label">Grund für die Sperrung (wird beim Login angezeigt)</label>
               <input type="text" id="admSuspendReason" class="input-dark" maxlength="240" placeholder="z. B. Verstoß gegen AGB (Hassrede / Personen im Bild)" value="${esc(u.suspension_reason || '')}" />
             </div>`
          : ''
      }
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
        <button type="submit" class="btn ${willSuspend ? 'btn-danger' : 'btn-primary'}">${willSuspend ? 'Jetzt sperren' : 'Jetzt entsperren'}</button>
      </div>
    </form>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('admSuspendForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const reason = willSuspend ? (byId('admSuspendReason')?.value.trim() || '') : '';
      const res = await api(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_suspended: willSuspend, suspension_reason: reason })
      });
      byId('confirmModal').classList.add('hidden');
      applyBootstrap(res.state);
      await loadAdminOverview(true);
      toast(willSuspend ? `@${u.username} wurde gesperrt.` : `@${u.username} wurde entsperrt.`);
    } catch (err) {
      toast(err.message, true);
      if (submitBtn) submitBtn.disabled = false;
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

function openAdminWipeUploadsModal(u) {
  byId('confirmTitle').textContent = `Alle Uploads von @${u.username} löschen?`;
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:14px">
      Alle <strong>${u.artwork_count}</strong> hochgeladenen Werke von @${esc(u.username)} inklusive Bilddateien werden dauerhaft entfernt. Das Benutzerkonto selbst bleibt bestehen.
    </p>
    <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
      <button type="button" class="btn btn-danger" id="admConfirmWipeBtn">Alle Uploads entfernen</button>
    </div>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('admConfirmWipeBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await api(`/api/admin/users/${encodeURIComponent(u.id)}/uploads`, { method: 'DELETE' });
      byId('confirmModal').classList.add('hidden');
      applyBootstrap(res.state);
      await loadAdminOverview(true);
      toast(`${res.deleted_count} Uploads von @${u.username} entfernt.`);
    } catch (err) {
      toast(err.message, true);
      btn.disabled = false;
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

function openAdminDeleteUserModal(u) {
  byId('confirmTitle').textContent = `Konto @${u.username} dauerhaft löschen?`;
  const body = byId('confirmBody');
  body.innerHTML = `
    <p class="muted" style="margin-bottom:12px">
      Das Benutzerkonto @${esc(u.username)}, sämtliche Sitzungen, Kommentare, Bewertungen und Chats werden unwiderruflich entfernt.
    </p>
    <form id="admDelUserForm" style="display:flex;flex-direction:column;gap:12px">
      <label class="inline-check">
        <input type="checkbox" id="admDelUserUploadsCheck" checked />
        <span>Auch alle ${u.artwork_count} hochgeladenen Fotos & Bilddateien löschen</span>
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button type="button" class="btn btn-ghost" data-close-modal="confirmModal">Abbrechen</button>
        <button type="submit" class="btn btn-danger">Konto dauerhaft löschen</button>
      </div>
    </form>
  `;
  body.querySelector('[data-close-modal]').addEventListener('click', () => byId('confirmModal').classList.add('hidden'));
  byId('admDelUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const res = await api(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
        body: JSON.stringify({ delete_uploads: byId('admDelUserUploadsCheck').checked })
      });
      byId('confirmModal').classList.add('hidden');
      applyBootstrap(res.state);
      await loadAdminOverview(true);
      toast(`Konto @${u.username} wurde gelöscht.`);
    } catch (err) {
      toast(err.message, true);
      if (submitBtn) submitBtn.disabled = false;
    }
  });
  byId('confirmModal').classList.remove('hidden');
}

// ==================== STATIC EVENT BINDINGS ====================
function bindStaticEvents() {
  document.querySelectorAll('.nav-btn, .tab-item[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.view === 'profile') {
        state.profileReturnView = null;
        state.profileUserId = state.activeUserId;
        state.dirtyViews.add('profile');
      }
      if (btn.dataset.view === 'messages' && isMobile()) {
        state.mobileThreadOpen = false;
      }
      switchView(btn.dataset.view);
    });
  });

  byId('brandHomeBtn').addEventListener('click', () => switchView('map'));
  byId('closeDrawerBtn').addEventListener('click', closeSpotDrawer);
  byId('openUploadBtn').addEventListener('click', () => openUploadModal());
  byId('mobileUploadBtn').addEventListener('click', () => openUploadModal());
  byId('openModerationBtn').addEventListener('click', () => openReportModal(null));

  // Mobile Explore filter sidebar toggle
  byId('openExploreFilterBtn').addEventListener('click', () => byId('exploreSidebar').classList.add('open'));
  byId('closeExploreSidebarBtn').addEventListener('click', () => byId('exploreSidebar').classList.remove('open'));

  // Map Filter Popover toggle
  byId('mapFilterToggleBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = byId('mapFilterPopover');
    const isHidden = pop.classList.toggle('hidden');
    byId('mapFilterToggleBtn').setAttribute('aria-expanded', isHidden ? 'false' : 'true');
  });

  // Main-Map Click-to-Place Pin Mode
  byId('pickOnMainMapBtn').addEventListener('click', () => setMainMapPickingMode(!state.pickingOnMainMap));
  byId('cancelMapPickBtn').addEventListener('click', () => setMainMapPickingMode(false));
  byId('pickFromUploadMainMapBtn').addEventListener('click', () => {
    byId('uploadModal').classList.add('hidden');
    closeSpotDrawer();
    setMainMapPickingMode(true);
  });

  byId('userSwitcherBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = byId('userSwitcherMenu');
    const isHidden = menu.classList.toggle('hidden');
    byId('userSwitcherBtn').setAttribute('aria-expanded', isHidden ? 'false' : 'true');
  });

  document.addEventListener('click', (e) => {
    if (!byId('userSwitcherWrap').contains(e.target)) {
      byId('userSwitcherMenu').classList.add('hidden');
      byId('userSwitcherBtn')?.setAttribute('aria-expanded', 'false');
    }
    if (!byId('globalSearchWrap').contains(e.target)) byId('searchDropdown').classList.add('hidden');
    if (!byId('mapFilterPopoverWrap').contains(e.target)) {
      byId('mapFilterPopover').classList.add('hidden');
      byId('mapFilterToggleBtn')?.setAttribute('aria-expanded', 'false');
    }
  });

  const searchInput = byId('globalSearchInput');
  searchInput.addEventListener('input', (e) => handleGlobalSearchInput(e.target.value));
  searchInput.addEventListener('focus', (e) => { if (e.target.value.trim()) handleGlobalSearchInput(e.target.value); });

  // Mobile expandable full-width search bar (keeps mobile topbar 100% uncluttered)
  byId('mobileSearchToggleBtn')?.addEventListener('click', () => {
    byId('appTopbar')?.classList.add('mobile-search-open');
    setTimeout(() => searchInput.focus(), 30);
  });
  byId('mobileSearchCloseBtn')?.addEventListener('click', () => {
    searchInput.value = '';
    byId('searchDropdown').classList.add('hidden');
    byId('appTopbar')?.classList.remove('mobile-search-open');
  });

  // Mobile bottom-sheet swipe-down gesture to close Spot Drawer naturally
  let sheetTouchStartY = 0;
  const drawerEl = byId('spotDrawer');
  const handleSwipeEl = drawerEl?.querySelector('.sheet-handle-wrap');
  const headerSwipeEl = drawerEl?.querySelector('.drawer-header');
  [handleSwipeEl, headerSwipeEl].filter(Boolean).forEach((el) => {
    el.addEventListener('touchstart', (e) => {
      sheetTouchStartY = e.changedTouches[0].clientY;
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
      const dy = e.changedTouches[0].clientY - sheetTouchStartY;
      if (dy > 55 && isMobile()) closeSpotDrawer();
    }, { passive: true });
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
      return;
    }
    if (state.lightbox.open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (openModals.length === 0) {
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        else stepLightbox(1);
        return;
      }
    }
    if (e.key === 'Escape') {
      // 1. Open popovers / menus / search dropdown
      const userMenu = byId('userSwitcherMenu');
      const filterPop = byId('mapFilterPopover');
      const searchDrop = byId('searchDropdown');
      if (
        (userMenu && !userMenu.classList.contains('hidden')) ||
        (filterPop && !filterPop.classList.contains('hidden')) ||
        (searchDrop && !searchDrop.classList.contains('hidden'))
      ) {
        userMenu?.classList.add('hidden');
        byId('userSwitcherBtn')?.setAttribute('aria-expanded', 'false');
        filterPop?.classList.add('hidden');
        byId('mapFilterToggleBtn')?.setAttribute('aria-expanded', 'false');
        searchDrop?.classList.add('hidden');
        return;
      }
      // 2. Topmost visible modal (highest z-index / last in DOM)
      const openModals = Array.from(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (openModals.length > 0) {
        openModals[openModals.length - 1].classList.add('hidden');
        return;
      }
      // 3. Lightbox
      if (state.lightbox.open) {
        closeLightbox();
        return;
      }
      // 4. Spot / Hall / Store Drawer
      if (state.drawerMode) {
        closeSpotDrawer();
        return;
      }
      // 5. Map Pin-Picking Mode
      if (state.pickingOnMainMap) {
        setMainMapPickingMode(false);
      }
    }
  });

  // Lightbox controls + Mobile Touch Swipe
  byId('closeLightboxBtn').addEventListener('click', closeLightbox);
  byId('lightboxPrevBtn').addEventListener('click', () => stepLightbox(-1));
  byId('lightboxNextBtn').addEventListener('click', () => stepLightbox(1));
  byId('lightboxModal').addEventListener('click', (e) => {
    if (e.target === byId('lightboxModal') || e.target === byId('lightboxStage')) closeLightbox();
  });

  let touchStartX = 0;
  byId('lightboxStage').addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
  byId('lightboxStage').addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 45) stepLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', () => byId(btn.dataset.closeModal).classList.add('hidden')));
  document.querySelectorAll('.modal-backdrop').forEach((b) => b.addEventListener('click', (e) => { if (e.target === b) b.classList.add('hidden'); }));

  byId('mapCityJump').addEventListener('change', (e) => {
    const city = CITY_VIEWS[e.target.value];
    if (city && state.map && !state.useFallbackMap) {
      if (city.isOverview || city.zoom < OSM_FETCH_MIN_ZOOM) {
        state.focusedCityCenter = null;
        abortActiveOsmFetches();
        updateMapHintPill();
      } else {
        // Focus ONLY this city: abort previous city's requests & fetch this city immediately in parallel with flyTo!
        state.focusedCityCenter = { lng: city.center[0], lat: city.center[1] };
        scheduleOsmTransitFetch(true, state.focusedCityCenter, city.label, e.target.value);
      }
      state.map.flyTo({ center: city.center, zoom: city.zoom, padding: getMapPadding(), duration: 680 });
    }
  });

  byId('mapStyleFilter')?.addEventListener('change', (e) => {
    state.mapFilters.style = e.target.value;
    renderMapFilters();
    updateTransitMapLayers();
    renderMapPins();
    renderMapSpotStrip();
    updateMapHintPill();
  });
  byId('mapStatusFilter').addEventListener('change', (e) => {
    state.mapFilters.status = e.target.value;
    renderMapFilters();
    renderMapPins();
  });
  byId('toggleHistoryOnlyCheck').addEventListener('change', (e) => {
    state.mapFilters.historyOnly = e.target.checked;
    renderMapFilters();
    renderMapPins();
  });
  byId('toggleHallsBtn')?.addEventListener('click', () => {
    state.mapFilters.showHalls = !state.mapFilters.showHalls;
    renderMapFilters();
    renderMapPins();
  });
  byId('toggleStoresBtn').addEventListener('click', () => {
    state.mapFilters.showStores = !state.mapFilters.showStores;
    renderMapFilters();
    renderMapPins();
  });

  let exploreQueryTimer = null;
  byId('exploreQueryInput').addEventListener('input', (e) => {
    state.exploreFilters.query = e.target.value;
    clearTimeout(exploreQueryTimer);
    exploreQueryTimer = setTimeout(() => renderExplore(), 150);
  });
  byId('exploreMinRating').addEventListener('change', (e) => { state.exploreFilters.minRating = Number(e.target.value); renderExplore(); });
  byId('exploreSort').addEventListener('change', (e) => { state.exploreFilters.sort = e.target.value; renderExplore(); });
  byId('resetExploreFiltersBtn').addEventListener('click', () => jumpToExploreFilter({}));

  byId('newChatBtn').addEventListener('click', () => openNewChatModal('newChat'));
  byId('newGroupBtn')?.addEventListener('click', () => openNewChatModal('createGroup'));

  // Globale delegierte Klick-Handler für native Profil-, Follow- & Rechts-Navigation überall in der App
  document.addEventListener('click', (e) => {
    const followBtn = e.target.closest('[data-toggle-follow]');
    if (followBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleFollowUser(followBtn.dataset.toggleFollow);
      return;
    }
    const followListBtn = e.target.closest('[data-open-follows]');
    if (followListBtn) {
      e.preventDefault();
      e.stopPropagation();
      openFollowListModal(followListBtn.dataset.openFollows, followListBtn.dataset.followsTab || 'followers');
      return;
    }
    const profTrigger = e.target.closest('[data-open-profile]');
    if (profTrigger) {
      e.preventDefault();
      e.stopPropagation();
      const uid = profTrigger.dataset.openProfile;
      if (uid) {
        document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
        byId('searchDropdown')?.classList.add('hidden');
        byId('userSwitcherMenu')?.classList.add('hidden');
        openUserProfile(uid);
      }
      return;
    }
    const storeSubmitTrigger = e.target.closest('[data-open-store-submit]');
    if (storeSubmitTrigger) {
      e.preventDefault();
      byId('mapFilterPopover')?.classList.add('hidden');
      const rawK = String(storeSubmitTrigger.dataset.openStoreSubmit || '').toUpperCase();
      const kind = rawK === 'HOF' ? 'HOF' : rawK === 'FEATURE' ? 'FEATURE' : 'STORE';
      openStoreSubmissionModal(kind);
      return;
    }
    const guideTrigger = e.target.closest('[data-open-guide]');
    if (guideTrigger) {
      e.preventDefault();
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
      openGuideView(guideTrigger.dataset.openGuide || 'manifest');
      return;
    }
    const legalTrigger = e.target.closest('[data-open-legal]');
    if (legalTrigger) {
      e.preventDefault();
      openLegalModal(legalTrigger.dataset.openLegal || 'privacy');
    }
  });

  // Browser Zurück/Vorwärts nativ unterstützen
  window.addEventListener('popstate', (e) => {
    const st = e.state;
    const params = new URLSearchParams(window.location.search);
    const urlGuideTab = params.get('tab');
    if (st && st.view === 'profile' && st.profileUserId) {
      openUserProfile(st.profileUserId, { fromPopState: true });
      return;
    }
    if (st && st.view) {
      if (st.view === 'profile') state.profileUserId = state.activeUserId;
      if (st.view === 'guide') {
        const gt = st.guideTab || urlGuideTab || 'manifest';
        state.guideTab = ['manifest', 'graffiti', 'legal'].includes(gt) ? gt : 'manifest';
      }
      switchView(st.view, { skipHistory: true });
      return;
    }
    const profName = params.get('profile');
    if (profName) {
      const target = state.users.find((u) => u.username.toLowerCase() === profName.toLowerCase());
      if (target) {
        openUserProfile(target.id, { fromPopState: true });
        return;
      }
    }
    const v = params.get('view');
    if (v === 'guide') {
      state.guideTab = ['manifest', 'graffiti', 'legal'].includes(urlGuideTab) ? urlGuideTab : 'manifest';
    }
    switchView(['map', 'explore', 'messages', 'profile', 'guide', 'admin'].includes(v) ? v : 'map', { skipHistory: true });
  });

  // Auth, Consent Gate & Legal triggers
  byId('acceptMapPersistBtn')?.addEventListener('click', () => grantMapConsent(true));
  byId('acceptMapSessionBtn')?.addEventListener('click', () => grantMapConsent(false));
  byId('openLoginBtn').addEventListener('click', () => openAuthModal('login'));
  byId('openRegisterBtn').addEventListener('click', () => openAuthModal('register'));
  byId('openLegalBtn').addEventListener('click', () => openLegalModal('privacy'));

  document.querySelectorAll('[data-auth-tab]').forEach((btn) => btn.addEventListener('click', () => setAuthModalTab(btn.dataset.authTab)));
  document.querySelectorAll('[data-legal-tab]').forEach((btn) => btn.addEventListener('click', () => renderLegalTab(btn.dataset.legalTab)));

  byId('authLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = byId('loginSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Wird geprüft…';
    const rawPw = byId('loginPassword').value;
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: byId('loginUsername').value.trim(),
          password: rawPw
        })
      });
      let finalState = res.state;
      resetLocalE2eeMemory();
      // E2EE-Tresor nahtlos lokal entsperren (oder für Bestandsaccounts automatisch anlegen)
      if (hasE2eeSupport() && res.user) {
        try {
          if (res.user.encrypted_private_key) {
            const { nonExtractablePrivateKey } = await window.SprayMapE2EE.decryptPrivateKeyVault(
              res.user.encrypted_private_key,
              rawPw
            );
            await window.SprayMapE2EE.storePrivateKey(res.user.id, nonExtractablePrivateKey);
            state.e2ee.userId = res.user.id;
            state.e2ee.privateKey = nonExtractablePrivateKey;
            state.e2ee.unlocked = true;
          } else if (!res.user.public_key) {
            const bundle = await window.SprayMapE2EE.createVaultBundle(rawPw);
            const kRes = await api('/api/users/me/keys', {
              method: 'POST',
              body: JSON.stringify({
                password: rawPw,
                public_key: bundle.publicKeyJson,
                encrypted_private_key: bundle.encryptedPrivateKey
              })
            });
            await window.SprayMapE2EE.storePrivateKey(res.user.id, bundle.nonExtractablePrivateKey);
            state.e2ee.userId = res.user.id;
            state.e2ee.privateKey = bundle.nonExtractablePrivateKey;
            state.e2ee.unlocked = true;
            if (kRes?.state) finalState = kRes.state;
          }
        } catch (_) {}
      }
      byId('authLoginForm').reset();
      byId('authModal').classList.add('hidden');
      state.profileUserId = res.user.id;
      applyBootstrap(finalState);
      toast(`Willkommen zurück, @${res.user.username}`);
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Anmelden';
    }
  });

  byId('authRegisterForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = byId('regSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Konto & Schlüssel werden erstellt…';
    const rawPw = byId('regPassword').value;
    try {
      let e2eeBundle = null;
      if (hasE2eeSupport()) {
        e2eeBundle = await window.SprayMapE2EE.createVaultBundle(rawPw);
      }
      const res = await api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          username: byId('regUsername').value.trim(),
          password: rawPw,
          bio: byId('regBio').value.trim(),
          invite_code: byId('regInviteCode')?.value.trim() || '',
          avatar_color: byId('regAvatarColor').value,
          terms_accepted: byId('regTermsCheck').checked,
          min_age_confirmed: byId('regMinAgeCheck').checked,
          public_key: e2eeBundle ? e2eeBundle.publicKeyJson : null,
          encrypted_private_key: e2eeBundle ? e2eeBundle.encryptedPrivateKey : null
        })
      });
      resetLocalE2eeMemory();
      if (e2eeBundle && res.user?.id) {
        await window.SprayMapE2EE.storePrivateKey(res.user.id, e2eeBundle.nonExtractablePrivateKey);
        state.e2ee.userId = res.user.id;
        state.e2ee.privateKey = e2eeBundle.nonExtractablePrivateKey;
        state.e2ee.unlocked = true;
      }
      byId('authRegisterForm').reset();
      byId('authModal').classList.add('hidden');
      state.profileUserId = res.user.id;
      applyBootstrap(res.state);
      if (res.invite_applied) {
        toast(`Konto @${res.user.username} erstellt & E2EE-Chat per Einladung freigeschaltet!`);
      } else if (res.invite_error) {
        toast(`Konto @${res.user.username} erstellt (Hinweis zum Einladungscode: ${res.invite_error})`, true);
      } else {
        toast(`Anonymes Konto @${res.user.username} erstellt.`);
      }
    } catch (err) {
      toast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Anonymes Konto erstellen';
    }
  });

  // Upload Dropzone
  const dropzone = byId('uploadDropzone');
  const fileInput = byId('uploadFileInput');
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  byId('changePhotoBtn').addEventListener('click', (e) => { e.stopPropagation(); fileInput.click(); });
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files[0]) handleFileSelected(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFileSelected(fileInput.files[0]); });

  document.querySelectorAll('[data-target-mode]').forEach((btn) => btn.addEventListener('click', () => setUploadTargetMode(btn.dataset.targetMode)));

  byId('useGeolocationBtn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      toast('Standortabfrage wird von diesem Browser nicht unterstützt.', true);
      return;
    }
    const geoBtn = byId('useGeolocationBtn');
    geoBtn.disabled = true;
    geoBtn.textContent = 'Suche Standort…';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUploadCoords(pos.coords.latitude, pos.coords.longitude, true);
        runSpotMatchingCheck();
        geoBtn.disabled = false;
        geoBtn.textContent = 'Mein Standort (GPS)';
        toast('Standort übernommen.');
      },
      () => {
        geoBtn.disabled = false;
        geoBtn.textContent = 'Mein Standort (GPS)';
        toast('Standort konnte nicht ermittelt werden — setze den Pin einfach auf der Karte.', true);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

  byId('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!requireSignedIn('Bitte melde dich an, um deinen Beitrag zu veröffentlichen.')) return;
    if (!state.upload.imageDataUrl) {
      toast('Bitte wähle zuerst ein Foto aus.', true);
      return;
    }
    const isTransit = state.upload.targetMode === 'TRANSIT';
    const selectedLineId = isTransit ? byId('uploadTransitLine').value : null;
    if (isTransit && !selectedLineId) {
      toast('Bitte wähle eine S-Bahn- oder U-Bahn-Linie aus.', true);
      return;
    }
    const submitBtn = byId('submitUploadBtn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Wird gespeichert…';
    try {
      const osmLineObj = selectedLineId && state.osmTransitLines.has(selectedLineId) ? state.osmTransitLines.get(selectedLineId) : null;

      const payload = {
        target_type: state.upload.targetMode,
        image_data_url: state.upload.imageDataUrl,
        thumbnail_data_url: state.upload.thumbnailDataUrl,
        spot_id: !isTransit && state.upload.attachToMatched ? state.upload.selectedMatchedSpotId : null,
        mark_previous_overpainted: !isTransit && state.upload.attachToMatched && state.upload.markPreviousOverpainted,
        lat: parseFloat(byId('uploadLat').value),
        lng: parseFloat(byId('uploadLng').value),
        address_label: byId('uploadAddress').value,
        district: byId('uploadDistrict').value,
        transit_line_id: selectedLineId,
        osm_line: osmLineObj
          ? {
              id: osmLineObj.id,
              city: osmLineObj.city,
              code: osmLineObj.code,
              name: osmLineObj.name,
              operator: osmLineObj.operator,
              color: osmLineObj.color,
              description: osmLineObj.description,
              stations: osmLineObj.stations,
              coordinates: osmLineObj.coordinates
            }
          : null,
        rolling_stock: isTransit ? byId('uploadRollingStock').value : null,
        train_format: isTransit ? byId('uploadTrainFormat').value : null,
        sighting_station: isTransit ? byId('uploadSightingStation').value : null,
        title: byId('uploadTitle').value,
        style: isTransit ? 'Train' : byId('uploadStyle').value,
        surface: isTransit ? 'Zug / S-Bahn' : byId('uploadSurface').value,
        artist_name: byId('uploadArtist').value,
        is_own_artwork: byId('uploadIsOwnArt').checked,
        anonymous_upload: byId('uploadAnonymousCheck').checked,
        comments_disabled: byId('uploadDisableCommentsCheck').checked,
        tags: byId('uploadTags').value,
        description: byId('uploadDescription').value,
        captured_at: byId('uploadCapturedAt').value,
        panorama_confirmed: byId('uploadPanoramaCheck').checked,
        no_persons_confirmed: byId('uploadNoPersonsCheck').checked
      };

      const res = await api('/api/artworks', { method: 'POST', body: JSON.stringify(payload) });
      byId('uploadModal').classList.add('hidden');
      applyBootstrap(res.state);
      openArtworkOnMap(res.artwork.id);
      toast('Beitrag veröffentlicht.');
    } catch (err) {
      toast(err.message, true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Veröffentlichen';
    }
  });

  // Resize listener so MapLibre adapts smoothly on orientation change
  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      if (state.map && !state.useFallbackMap && state.activeView === 'map') {
        state.map.resize();
      }
    });
  });
}

/**
 * Einheitliche SPRAYMAP sRGB-Normalisierung & dezentes Editorial Color-Grading:
 * - Konvertiert fremde Farbprofile (Display-P3, ProPhoto, HDR, Kamera-ICCs) deterministisch in sRGB
 * - Gleicht Dynamikumfang (flaue/überbelichtete Fotos) behutsam per 1.5%/98.5%-Perzentil an
 * - Neutralisiert starke Farbstiche (z. B. Natriumdampf/Leuchtstoff) dezent um 22 % ohne Stimmung zu zerstören
 * - Wendet eine einheitliche filmische S-Kurve + sanfte Sättigungs-Harmonisierung an
 */
function applyUnifiedSrgbColorGrade(ctx, w, h) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const totalPx = w * h;
  if (totalPx < 16) return;

  // Pass 1: Subsampled Histogramm + Mittelton-Farbbalance + Sättigungsprofil
  const step = Math.max(1, Math.floor(totalPx / 24000));
  const hist = new Uint32Array(256);
  let samples = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let midSamples = 0;
  let satSum = 0;

  for (let p = 0; p < totalPx; p += step) {
    const i = p * 4;
    if (d[i + 3] < 200) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)));
    hist[lum]++;
    samples++;
    if (lum >= 32 && lum <= 224) {
      sumR += r;
      sumG += g;
      sumB += b;
      midSamples++;
    }
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    if (maxC > 12) satSum += (maxC - minC) / maxC;
  }
  if (samples < 16) return;

  // Perzentil-Schwarz-/Weißpunkt (1.5 % / 98.5 %) für sanfte Dynamik-Angleichung
  const loTargetCount = samples * 0.015;
  const hiTargetCount = samples * 0.985;
  let acc = 0;
  let lo = 0;
  let hi = 255;
  let loFound = false;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (!loFound && acc >= loTargetCount) {
      lo = v;
      loFound = true;
    }
    if (acc >= hiTargetCount) {
      hi = v;
      break;
    }
  }

  // Konservative Teil-Korrektur (50 %), damit Nachtaufnahmen & helle Wände authentisch bleiben
  const effectiveRange = hi - lo;
  const normLo = effectiveRange > 38 ? lo * 0.5 : 0;
  const normHi = effectiveRange > 38 ? 255 - (255 - hi) * 0.5 : 255;
  const normSpan = Math.max(40, normHi - normLo);

  // Sanfter Neutral-Weißabgleich (22 % Blend, strikt auf [0.91, 1.10] begrenzt)
  let gainR = 1;
  let gainG = 1;
  let gainB = 1;
  if (midSamples > 24) {
    const mR = sumR / midSamples;
    const mG = sumG / midSamples;
    const mB = sumB / midSamples;
    const mGray = (mR + mG + mB) / 3;
    if (mGray > 18) {
      const clampGain = (raw) => Math.max(0.91, Math.min(1.1, 1 + (raw - 1) * 0.22));
      gainR = clampGain(mGray / Math.max(1, mR));
      gainG = clampGain(mGray / Math.max(1, mG));
      gainB = clampGain(mGray / Math.max(1, mB));
    }
  }

  // Sättigungs-Harmonisierung in Richtung SPRAYMAP-Editorial-Standard (Ziel ~0.31)
  const avgSat = satSum / samples;
  let satFactor = 1.02;
  if (avgSat < 0.24) {
    satFactor = Math.min(1.14, 1 + (0.26 - avgSat) * 0.7);
  } else if (avgSat > 0.42) {
    satFactor = Math.max(0.89, 1 - (avgSat - 0.40) * 0.45);
  }

  // Vorkalkulierte 256-Einträge Kanal-LUTs inkl. filmischer S-Kurve (schnell & präzise)
  const buildChannelLut = (gain, shadowTint) => {
    const lut = new Float32Array(256);
    for (let v = 0; v < 256; v++) {
      // 1. Dynamik-Normalisierung + Weißabgleich
      let x = ((v - normLo) / normSpan) * gain;
      x = Math.max(0, Math.min(1, x));
      // 2. Einheitliche, dezente filmische S-Kurve (Klarheit in Mitteltönen, sanftes Highlight-Roll-off)
      const sCurve = x * x * (3 - 2 * x);
      x = x * 0.84 + sCurve * 0.16;
      // 3. Minimaler neutral-architektonischer Schattenanker (hält Beton & Mauerwerk konsistent)
      const shadowWeight = (1 - x) * (1 - x);
      x = Math.max(0, Math.min(1, x + shadowTint * shadowWeight));
      lut[v] = x * 255;
    }
    return lut;
  };

  const lutR = buildChannelLut(gainR, -0.004);
  const lutG = buildChannelLut(gainG, 0.0);
  const lutB = buildChannelLut(gainB, 0.006);

  // Pass 2: Einheitliches sRGB-Grading + sanfte Vibrance/Sättigungs-Harmonisierung
  for (let i = 0; i < d.length; i += 4) {
    let r = lutR[d[i]];
    let g = lutG[d[i + 1]];
    let b = lutB[d[i + 2]];

    if (Math.abs(satFactor - 1) > 0.005) {
      const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // Vibrance-Schutz: bereits sehr bunte Graffiti-Töne nicht übersteuern
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const pxSat = maxC > 1 ? (maxC - minC) / maxC : 0;
      const f = satFactor > 1 ? 1 + (satFactor - 1) * (1 - pxSat * 0.65) : satFactor;
      r = y + (r - y) * f;
      g = y + (g - y) * f;
      b = y + (b - y) * f;
    }

    d[i] = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  }

  ctx.putImageData(imgData, 0, 0);
}

function encodeSrgbCanvas(canvas, quality) {
  // Canvas-Neuencodierung entfernt clientseitig alle EXIF-, Kamera-, GPS- & fremden ICC-Daten
  let out = canvas.toDataURL('image/webp', quality);
  if (!out.startsWith('data:image/webp')) {
    out = canvas.toDataURL('image/jpeg', quality);
  }
  return out;
}

function createGradedSrgbCanvas(source, maxDim) {
  const srcW = source.width || source.naturalWidth || 1;
  const srcH = source.height || source.naturalHeight || 1;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true }) || canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  applyUnifiedSrgbColorGrade(ctx, w, h);
  return canvas;
}

function renderCanvasScaled(sourceCanvas, maxDim, quality) {
  const srcW = sourceCanvas.width || 1;
  const srcH = sourceCanvas.height || 1;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' }) || canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  return encodeSrgbCanvas(canvas, quality);
}

async function decodeImageForSrgb(file) {
  if (typeof window.createImageBitmap === 'function') {
    try {
      return await window.createImageBitmap(file, {
        colorSpaceConversion: 'default',
        imageOrientation: 'from-image'
      });
    } catch (_) {
      // Fallback auf HTMLImageElement
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Bild konnte nicht geladen werden.'));
      i.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function handleFileSelected(file) {
  if (!file || !file.type.startsWith('image/')) {
    toast('Bitte wähle eine gültige Bilddatei (JPEG, PNG oder WebP).', true);
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    toast('Datei ist größer als 20 MB.', true);
    return;
  }

  try {
    const decoded = await decodeImageForSrgb(file);
    const gradedMainCanvas = createGradedSrgbCanvas(decoded, 1920);
    if (typeof decoded.close === 'function') decoded.close();

    const mainDataUrl = encodeSrgbCanvas(gradedMainCanvas, 0.85);
    const thumbDataUrl = renderCanvasScaled(gradedMainCanvas, 380, 0.8);
    const approxKb = Math.round((mainDataUrl.length * 0.75) / 1024);
    const fmt = mainDataUrl.startsWith('data:image/webp') ? 'WebP' : 'JPEG';

    state.upload.imageDataUrl = mainDataUrl;
    state.upload.thumbnailDataUrl = thumbDataUrl;
    state.upload.imageMetaText = `sRGB-Farbprofil & Grading angeglichen · EXIF & GPS entfernt · ${approxKb} KB (${fmt})`;
    setUploadPreview(mainDataUrl, state.upload.imageMetaText);
  } catch (err) {
    toast(err.message || 'Bildverarbeitung fehlgeschlagen.', true);
  }
}

init();
