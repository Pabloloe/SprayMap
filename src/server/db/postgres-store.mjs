/**
 * SPRAYMAP — Production PostgreSQL Store (@netlify/database)
 * Verwendet ausschließlich parametrisierte Tagged-Template-Queries (`db.sql`) und `db.pool` für Transaktionen.
 */
import { getDatabase } from '@netlify/database';
import {
  distanceMeters,
  randomId,
  sanitizePublicUser
} from '../security.mjs';

function toIsoDate(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  return new Date(val).toISOString().slice(0, 10);
}

function toIsoTs(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  return new Date(val).toISOString();
}

function formatArtworkRow(row, viewerId) {
  const isOwner = Boolean(viewerId && row.uploader_id && row.uploader_id === viewerId);
  const maskAnonymous = Boolean(row.anonymous_upload) && !isOwner;
  return {
    id: row.id,
    uploader_id: maskAnonymous ? null : row.uploader_id,
    is_mine: isOwner,
    spot_id: row.spot_id || null,
    transit_line_id: row.transit_line_id || null,
    train_meta: row.train_meta || null,
    artist_id: row.artist_id || null,
    image_url: row.image_url,
    thumbnail_url: row.thumbnail_url,
    title: row.title,
    description: row.description || '',
    captured_at: toIsoDate(row.captured_at),
    created_at: toIsoTs(row.created_at),
    status: row.status,
    style: row.style,
    surface: row.surface,
    tags: Array.isArray(row.tags) ? row.tags : [],
    rating_avg: Number(row.rating_avg || 0),
    rating_count: Number(row.rating_count || 0),
    exif_stripped: Boolean(row.exif_stripped),
    panorama_confirmed: Boolean(row.panorama_confirmed),
    anonymous_upload: Boolean(row.anonymous_upload),
    comments_disabled: Boolean(row.comments_disabled)
  };
}

export class PostgresStore {
  constructor() {
    this.db = getDatabase();
  }

  async isBlockedBetween(userA, userB) {
    if (!userA || !userB || userA === userB) return false;
    const rows = await this.db.sql`
      SELECT 1 FROM user_blocks
      WHERE (blocker_id = ${userA} AND blocked_id = ${userB})
         OR (blocker_id = ${userB} AND blocked_id = ${userA})
      LIMIT 1
    `;
    return rows.length > 0;
  }

  async getUserBySessionTokenHash(tokenHash) {
    const rows = await this.db.sql`
      SELECT u.*
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ${tokenHash}
        AND s.expires_at > NOW()
      LIMIT 1
    `;
    return rows[0] || null;
  }

  async createSession(userId, tokenHash, expiresAtIso) {
    await this.db.sql`
      INSERT INTO sessions (token_hash, user_id, expires_at)
      VALUES (${tokenHash}, ${userId}, ${expiresAtIso})
    `;
  }

  async deleteSession(tokenHash) {
    await this.db.sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
  }

  async getUserByUsernameLower(lower) {
    const rows = await this.db.sql`SELECT * FROM users WHERE username_lower = ${lower} LIMIT 1`;
    return rows[0] || null;
  }

  async getUserById(id) {
    const rows = await this.db.sql`SELECT * FROM users WHERE id = ${id} LIMIT 1`;
    return rows[0] || null;
  }

  async createUser({ username, usernameLower, passwordHash, bio, avatarColor, avatarText, avatarInitials }) {
    const id = randomId('usr');
    const [row] = await this.db.sql`
      INSERT INTO users (id, username, username_lower, password_hash, bio, avatar_color, avatar_text, avatar_initials, role, allow_dms)
      VALUES (${id}, ${username}, ${usernameLower}, ${passwordHash}, ${bio}, ${avatarColor}, ${avatarText}, ${avatarInitials}, 'USER', 'ALL')
      RETURNING *
    `;
    return row;
  }

  async updateUserProfile(userId, { bio, avatarColor, avatarText, allowDms, passwordHash }) {
    const current = await this.getUserById(userId);
    if (!current) return null;
    const nextBio = bio !== undefined ? bio : current.bio;
    const nextColor = avatarColor !== undefined ? avatarColor : current.avatar_color;
    const nextText = avatarText !== undefined ? avatarText : current.avatar_text;
    const nextDms = allowDms !== undefined ? allowDms : current.allow_dms;
    const nextPw = passwordHash !== undefined ? passwordHash : current.password_hash;

    const [row] = await this.db.sql`
      UPDATE users
      SET bio = ${nextBio},
          avatar_color = ${nextColor},
          avatar_text = ${nextText},
          allow_dms = ${nextDms},
          password_hash = ${nextPw}
      WHERE id = ${userId}
      RETURNING *
    `;
    return row;
  }

  async deleteUserAccount(userId) {
    await this.db.sql`DELETE FROM users WHERE id = ${userId}`;
    return { ok: true };
  }

  async getBootstrapState(viewerId = null) {
    const [usersRows, artistsRows, spotsRows, transitRows, storesRows, artworksRows, ratingsRows, commentsRows] =
      await Promise.all([
        this.db.sql`SELECT id, username, bio, avatar_color, avatar_text, avatar_initials, role, allow_dms, created_at FROM users ORDER BY created_at DESC LIMIT 500`,
        this.db.sql`SELECT id, name, crew, linked_user_id, bio FROM artists ORDER BY name ASC`,
        this.db.sql`SELECT id, lat, lng, address_label, district, description, created_at FROM spots ORDER BY created_at DESC`,
        this.db.sql`SELECT id, city, code, name, operator, color, description, stations, coordinates FROM transit_lines`,
        this.db.sql`SELECT id, name, city, address, lat, lng, hours, brands, description FROM stores ORDER BY city ASC, name ASC`,
        this.db.sql`SELECT * FROM artworks ORDER BY created_at DESC LIMIT 1000`,
        this.db.sql`SELECT user_id, artwork_id, score, created_at FROM ratings`,
        this.db.sql`SELECT id, artwork_id, user_id, parent_comment_id, content, created_at FROM comments ORDER BY created_at ASC`
      ]);

    const currentUserRow = viewerId ? usersRows.find((u) => u.id === viewerId) || (await this.getUserById(viewerId)) : null;
    const currentUser = sanitizePublicUser(currentUserRow);

    let conversations = [];
    let messages = [];
    let statusRequests = [];
    let reports = [];
    let savedArtworks = [];
    let mutedConversationIds = [];
    let safety = { blocked_ids: [], blocked_by_ids: [], muted_ids: [] };

    if (currentUser) {
      const [
        partRows,
        statusReqRows,
        savedRows,
        blocksOutRows,
        blocksInRows,
        mutesRows,
        myReportsRows
      ] = await Promise.all([
        this.db.sql`
          SELECT cp.conversation_id, cp.user_id, cp.is_muted, cp.deleted_at, c.created_at
          FROM conversation_participants cp
          JOIN conversations c ON c.id = cp.conversation_id
          WHERE cp.conversation_id IN (
            SELECT conversation_id FROM conversation_participants
            WHERE user_id = ${currentUser.id} AND deleted_at IS NULL
          )
        `,
        this.db.sql`
          SELECT sr.id, sr.artwork_id, sr.requester_id, sr.proposed_status, sr.reason, sr.state, sr.created_at
          FROM status_requests sr
          JOIN artworks a ON a.id = sr.artwork_id
          WHERE sr.state = 'PENDING' AND (a.uploader_id = ${currentUser.id} OR sr.requester_id = ${currentUser.id})
          ORDER BY sr.created_at DESC
        `,
        this.db.sql`
          SELECT user_id, artwork_id, list_name, created_at
          FROM saved_artworks
          WHERE user_id = ${currentUser.id}
          ORDER BY created_at DESC
        `,
        this.db.sql`SELECT blocked_id FROM user_blocks WHERE blocker_id = ${currentUser.id}`,
        this.db.sql`SELECT blocker_id FROM user_blocks WHERE blocked_id = ${currentUser.id}`,
        this.db.sql`SELECT muted_id FROM user_mutes WHERE muter_id = ${currentUser.id}`,
        this.db.sql`SELECT id, target_type, artwork_id, reported_user_id, reporter_id, reason, details, status, created_at FROM reports WHERE reporter_id = ${currentUser.id} ORDER BY created_at DESC LIMIT 50`
      ]);

      safety = {
        blocked_ids: blocksOutRows.map((r) => r.blocked_id),
        blocked_by_ids: blocksInRows.map((r) => r.blocker_id),
        muted_ids: mutesRows.map((r) => r.muted_id)
      };

      const convMap = new Map();
      for (const p of partRows) {
        if (!convMap.has(p.conversation_id)) {
          convMap.set(p.conversation_id, {
            id: p.conversation_id,
            participant_ids: [],
            created_at: toIsoTs(p.created_at)
          });
        }
        convMap.get(p.conversation_id).participant_ids.push(p.user_id);
        if (p.user_id === currentUser.id && p.is_muted) {
          mutedConversationIds.push(p.conversation_id);
        }
      }
      conversations = Array.from(convMap.values());

      if (conversations.length > 0) {
        const msgRows = await this.db.sql`
          SELECT id, conversation_id, sender_id, body, shared_artwork_id, read_at, created_at
          FROM messages
          WHERE conversation_id IN (
            SELECT conversation_id FROM conversation_participants
            WHERE user_id = ${currentUser.id} AND deleted_at IS NULL
          )
          ORDER BY created_at ASC
        `;
        messages = msgRows.map((m) => ({
          id: m.id,
          conversation_id: m.conversation_id,
          sender_id: m.sender_id,
          body: m.body,
          shared_artwork_id: m.shared_artwork_id || null,
          read_at: toIsoTs(m.read_at),
          created_at: toIsoTs(m.created_at)
        }));
      }

      statusRequests = statusReqRows.map((sr) => ({
        id: sr.id,
        artwork_id: sr.artwork_id,
        requester_id: sr.requester_id,
        proposed_status: sr.proposed_status,
        reason: sr.reason,
        state: sr.state,
        created_at: toIsoTs(sr.created_at)
      }));

      savedArtworks = savedRows.map((s) => ({
        user_id: s.user_id,
        artwork_id: s.artwork_id,
        list_name: s.list_name,
        created_at: toIsoTs(s.created_at)
      }));

      reports = myReportsRows.map((r) => ({
        id: r.id,
        target_type: r.target_type,
        artwork_id: r.artwork_id || null,
        reported_user_id: r.reported_user_id || null,
        reporter_id: r.reporter_id,
        reason: r.reason,
        details: r.details,
        status: r.status,
        created_at: toIsoTs(r.created_at)
      }));
    }

    const blockedSet = new Set([...safety.blocked_ids, ...safety.blocked_by_ids]);
    const artworks = artworksRows
      .filter((a) => !a.uploader_id || a.uploader_id === viewerId || !blockedSet.has(a.uploader_id))
      .map((a) => formatArtworkRow(a, viewerId));

    const defaultStyles = ['Train', 'Wildstyle', 'Piece', 'Throw-up', 'Mural', 'Stencil', 'Tag'];
    const dynamicStyles = [...new Set(artworks.map((a) => a.style).filter(Boolean))];
    const styles = [...new Set([...defaultStyles, ...dynamicStyles])];
    const defaultSurfaces = ['Betonwand', 'Hall of Fame', 'Hausfassade', 'Brücke', 'Zug / S-Bahn'];
    const surfaces = [...new Set([...defaultSurfaces, ...artworks.map((a) => a.surface).filter(Boolean)])];
    const statuses = ['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED'];

    return {
      currentUser,
      users: usersRows.map(sanitizePublicUser),
      artists: artistsRows,
      spots: spotsRows.map((s) => ({
        id: s.id,
        lat: Number(s.lat),
        lng: Number(s.lng),
        address_label: s.address_label,
        district: s.district || '',
        description: s.description || '',
        created_at: toIsoDate(s.created_at)
      })),
      transit_lines: transitRows.map((l) => ({
        id: l.id,
        city: l.city || '',
        code: l.code,
        name: l.name,
        operator: l.operator || '',
        color: l.color || '#0091ff',
        description: l.description || '',
        stations: Array.isArray(l.stations) ? l.stations : [],
        coordinates: Array.isArray(l.coordinates) ? l.coordinates : []
      })),
      stores: storesRows.map((st) => ({
        id: st.id,
        name: st.name,
        city: st.city,
        address: st.address,
        lat: Number(st.lat),
        lng: Number(st.lng),
        hours: st.hours || '',
        brands: Array.isArray(st.brands) ? st.brands : [],
        description: st.description || ''
      })),
      artworks,
      ratings: ratingsRows.map((r) => ({
        user_id: r.user_id,
        artwork_id: r.artwork_id,
        score: Number(r.score),
        created_at: toIsoDate(r.created_at)
      })),
      comments: commentsRows
        .filter((c) => !blockedSet.has(c.user_id))
        .map((c) => ({
          id: c.id,
          artwork_id: c.artwork_id,
          user_id: c.user_id,
          parent_comment_id: c.parent_comment_id || null,
          content: c.content,
          created_at: toIsoTs(c.created_at)
        })),
      conversations,
      messages,
      status_requests: statusRequests,
      reports,
      saved_artworks: savedArtworks,
      muted_conversation_ids: mutedConversationIds,
      safety,
      facets: { styles, surfaces, statuses }
    };
  }

  async findNearbySpots(lat, lng, radiusM = 15) {
    const deltaLat = (radiusM / 111000) * 2 + 0.0005;
    const deltaLng = (radiusM / (111000 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)))) * 2 + 0.0008;

    const spotRows = await this.db.sql`
      SELECT id, lat, lng, address_label, district, description, created_at
      FROM spots
      WHERE lat BETWEEN ${lat - deltaLat} AND ${lat + deltaLat}
        AND lng BETWEEN ${lng - deltaLng} AND ${lng + deltaLng}
    `;

    const matches = [];
    for (const s of spotRows) {
      const dist = distanceMeters(lat, lng, Number(s.lat), Number(s.lng));
      if (dist > radiusM) continue;
      const awRows = await this.db.sql`
        SELECT * FROM artworks
        WHERE spot_id = ${s.id}
        ORDER BY captured_at DESC, created_at DESC
      `;
      const latest = awRows.find((a) => a.status === 'ACTIVE') || awRows[0] || null;
      matches.push({
        spot: {
          id: s.id,
          lat: Number(s.lat),
          lng: Number(s.lng),
          address_label: s.address_label,
          district: s.district || '',
          description: s.description || '',
          created_at: toIsoDate(s.created_at)
        },
        distance_m: Math.round(dist * 10) / 10,
        artwork_count: awRows.length,
        latest_artwork: latest ? formatArtworkRow(latest, null) : null
      });
    }
    return matches.sort((a, b) => a.distance_m - b.distance_m);
  }

  async searchAll(q, viewerId = null) {
    const state = await this.getBootstrapState(viewerId);
    const term = q.toLowerCase();
    const blockedSet = new Set([...state.safety.blocked_ids, ...state.safety.blocked_by_ids]);

    const users = state.users
      .filter((u) => !blockedSet.has(u.id))
      .filter((u) => u.username.toLowerCase().includes(term) || u.bio.toLowerCase().includes(term))
      .slice(0, 6);

    const lines = state.transit_lines
      .filter(
        (l) =>
          l.code.toLowerCase().includes(term) ||
          l.name.toLowerCase().includes(term) ||
          l.city.toLowerCase().includes(term) ||
          l.operator.toLowerCase().includes(term) ||
          l.stations.some((st) => st.toLowerCase().includes(term))
      )
      .map((l) => ({
        ...l,
        artwork_count: state.artworks.filter((a) => a.transit_line_id === l.id).length
      }))
      .slice(0, 6);

    const stores = state.stores
      .filter(
        (st) =>
          st.name.toLowerCase().includes(term) ||
          st.city.toLowerCase().includes(term) ||
          st.address.toLowerCase().includes(term) ||
          st.brands.some((b) => b.toLowerCase().includes(term)) ||
          'shop'.includes(term) ||
          'store'.includes(term) ||
          'dosen'.includes(term)
      )
      .slice(0, 5);

    const categories = [];
    for (const artist of state.artists) {
      if (artist.name.toLowerCase().includes(term) || (artist.crew && artist.crew.toLowerCase().includes(term))) {
        categories.push({
          type: 'ARTIST',
          id: artist.id,
          label: artist.name,
          sublabel: artist.crew ? `Crew: ${artist.crew}` : 'Writer',
          count: state.artworks.filter((a) => a.artist_id === artist.id).length
        });
      }
    }
    for (const st of state.facets.styles) {
      if (st.toLowerCase().includes(term)) {
        categories.push({
          type: 'STYLE',
          id: st,
          label: st,
          sublabel: 'Style',
          count: state.artworks.filter((a) => a.style === st).length
        });
      }
    }
    const tagCounts = new Map();
    for (const aw of state.artworks) {
      for (const t of aw.tags || []) {
        if (t.toLowerCase().includes(term)) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      }
    }
    for (const [tag, count] of tagCounts.entries()) {
      categories.push({ type: 'TAG', id: tag, label: `#${tag}`, sublabel: 'Tag', count });
    }

    const artworks = state.artworks
      .filter((aw) => {
        const spot = state.spots.find((s) => s.id === aw.spot_id);
        const line = state.transit_lines.find((l) => l.id === aw.transit_line_id);
        const artist = state.artists.find((ar) => ar.id === aw.artist_id);
        return (
          aw.title.toLowerCase().includes(term) ||
          aw.description.toLowerCase().includes(term) ||
          aw.style.toLowerCase().includes(term) ||
          aw.surface.toLowerCase().includes(term) ||
          (aw.tags || []).some((t) => t.toLowerCase().includes(term)) ||
          (spot && (spot.address_label.toLowerCase().includes(term) || spot.district.toLowerCase().includes(term))) ||
          (line && (line.code.toLowerCase().includes(term) || line.name.toLowerCase().includes(term))) ||
          (artist && artist.name.toLowerCase().includes(term))
        );
      })
      .slice(0, 8);

    return { query: term, users, lines, stores, categories: categories.slice(0, 8), artworks };
  }

  async createArtwork(userId, input) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');

      let spotId = null;
      let transitLineId = null;
      let trainMeta = null;

      if (input.targetType === 'TRANSIT') {
        const lineId = input.transitLineId;
        const { rows: existingLines } = await client.query('SELECT id FROM transit_lines WHERE id = $1', [lineId]);
        if (existingLines.length === 0) {
          if (!input.osmLine || !input.osmLine.id) {
            throw Object.assign(new Error('Bitte eine gültige S-Bahn- oder U-Bahn-Linie wählen.'), { statusCode: 400 });
          }
          await client.query(
            `INSERT INTO transit_lines (id, city, code, name, operator, color, description, stations, coordinates)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb)
             ON CONFLICT (id) DO NOTHING`,
            [
              String(input.osmLine.id),
              String(input.osmLine.city || ''),
              String(input.osmLine.code || 'S/U'),
              String(input.osmLine.name || 'ÖPNV-Linie'),
              String(input.osmLine.operator || 'ÖPNV'),
              String(input.osmLine.color || '#0091ff'),
              String(input.osmLine.description || ''),
              JSON.stringify(Array.isArray(input.osmLine.stations) ? input.osmLine.stations.slice(0, 30) : []),
              JSON.stringify(Array.isArray(input.osmLine.coordinates) ? input.osmLine.coordinates.slice(0, 200) : [])
            ]
          );
          transitLineId = String(input.osmLine.id);
        } else {
          transitLineId = lineId;
        }
        trainMeta = {
          rolling_stock: input.rollingStock || 'S-/U-Bahn',
          format: input.trainFormat || 'Panel Piece',
          sighting_station: input.sightingStation || ''
        };
      } else {
        if (input.spotId) {
          const { rows: spotCheck } = await client.query('SELECT id FROM spots WHERE id = $1', [input.spotId]);
          if (spotCheck.length > 0) spotId = input.spotId;
        }
        if (!spotId) {
          spotId = randomId('spot');
          await client.query(
            `INSERT INTO spots (id, lat, lng, address_label, district, description, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [spotId, input.lat, input.lng, input.addressLabel, input.district, input.spotDescription || '', userId]
          );
        } else if (input.markPreviousOverpainted) {
          await client.query(
            `UPDATE artworks SET status = 'OVERPAINTED' WHERE spot_id = $1 AND status = 'ACTIVE'`,
            [spotId]
          );
        }
      }

      // Resolve artist
      let artistId = null;
      const isOwnArt = Boolean(input.isOwnArtwork) && !input.anonymousUpload;
      if (isOwnArt) {
        const { rows: linked } = await client.query('SELECT id FROM artists WHERE linked_user_id = $1 LIMIT 1', [userId]);
        if (linked.length > 0) {
          artistId = linked[0].id;
        } else {
          const { rows: uRows } = await client.query('SELECT username FROM users WHERE id = $1', [userId]);
          const fallbackName = input.artistName || (uRows[0] ? uRows[0].username : 'WRITER');
          const { rows: byName } = await client.query('SELECT id, linked_user_id FROM artists WHERE name_lower = $1 LIMIT 1', [
            fallbackName.toLowerCase()
          ]);
          if (byName.length > 0 && !byName[0].linked_user_id) {
            await client.query('UPDATE artists SET linked_user_id = $1 WHERE id = $2', [userId, byName[0].id]);
            artistId = byName[0].id;
          } else {
            artistId = randomId('art');
            const uniqueName = byName.length > 0 ? `${fallbackName}_${artistId.slice(-4)}` : fallbackName;
            await client.query(
              `INSERT INTO artists (id, name, name_lower, crew, linked_user_id, bio) VALUES ($1, $2, $3, $4, $5, $6)`,
              [artistId, uniqueName, uniqueName.toLowerCase(), input.crew || null, userId, '']
            );
          }
        }
      } else if (input.artistName) {
        const lower = input.artistName.toLowerCase();
        const { rows: existing } = await client.query('SELECT id FROM artists WHERE name_lower = $1 LIMIT 1', [lower]);
        if (existing.length > 0) {
          artistId = existing[0].id;
        } else {
          artistId = randomId('art');
          await client.query(
            `INSERT INTO artists (id, name, name_lower, crew, linked_user_id, bio) VALUES ($1, $2, $3, $4, NULL, '')`,
            [artistId, input.artistName, lower, input.crew || null]
          );
        }
      }

      const artworkId = randomId('aw');
      const status = input.targetType === 'TRANSIT' ? 'ROLLING' : input.status || 'ACTIVE';
      const style = input.targetType === 'TRANSIT' ? 'Train' : input.style || 'Wildstyle';
      const surface = input.targetType === 'TRANSIT' ? 'Zug / S-Bahn' : input.surface || 'Betonwand';

      const { rows: inserted } = await client.query(
        `INSERT INTO artworks (
          id, uploader_id, spot_id, transit_line_id, train_meta, artist_id,
          image_url, thumbnail_url, title, description, captured_at, status,
          style, surface, tags, exif_stripped, panorama_confirmed, anonymous_upload, comments_disabled
        ) VALUES (
          $1, $2, $3, $4, $5::jsonb, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15::jsonb, TRUE, TRUE, $16, $17
        ) RETURNING *`,
        [
          artworkId,
          userId,
          spotId,
          transitLineId,
          trainMeta ? JSON.stringify(trainMeta) : null,
          artistId,
          input.imageUrl,
          input.thumbnailUrl || input.imageUrl,
          input.title,
          input.description || '',
          input.capturedAt,
          status,
          style,
          surface,
          JSON.stringify(input.tags || []),
          Boolean(input.anonymousUpload),
          Boolean(input.commentsDisabled)
        ]
      );

      await client.query('COMMIT');
      return formatArtworkRow(inserted[0], userId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteArtwork(userId, artworkId) {
    const rows = await this.db.sql`SELECT id, uploader_id, spot_id FROM artworks WHERE id = ${artworkId} LIMIT 1`;
    if (rows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (rows[0].uploader_id !== userId) {
      throw Object.assign(new Error('Nur der Uploader kann dieses Werk löschen.'), { statusCode: 403 });
    }
    await this.db.sql`DELETE FROM artworks WHERE id = ${artworkId}`;
    // Cleanup empty spot if no artworks left
    if (rows[0].spot_id) {
      const remaining = await this.db.sql`SELECT 1 FROM artworks WHERE spot_id = ${rows[0].spot_id} LIMIT 1`;
      if (remaining.length === 0) {
        await this.db.sql`DELETE FROM spots WHERE id = ${rows[0].spot_id}`;
      }
    }
    return { ok: true };
  }

  async updateArtworkStatus(userId, artworkId, { status, reason }) {
    const rows = await this.db.sql`SELECT * FROM artworks WHERE id = ${artworkId} LIMIT 1`;
    if (rows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    const aw = rows[0];

    if (aw.uploader_id === userId) {
      const [updated] = await this.db.sql`UPDATE artworks SET status = ${status} WHERE id = ${artworkId} RETURNING *`;
      await this.db.sql`UPDATE status_requests SET state = 'APPROVED' WHERE artwork_id = ${artworkId} AND state = 'PENDING'`;
      return { statusCode: 200, pending_approval: false, artwork: formatArtworkRow(updated, userId) };
    }

    const existing = await this.db.sql`
      SELECT * FROM status_requests
      WHERE artwork_id = ${artworkId} AND state = 'PENDING' AND proposed_status = ${status}
      LIMIT 1
    `;
    if (existing.length > 0) {
      return { statusCode: 200, pending_approval: true, status_request: existing[0] };
    }

    const reqId = randomId('sreq');
    const [reqRow] = await this.db.sql`
      INSERT INTO status_requests (id, artwork_id, requester_id, proposed_status, reason, state)
      VALUES (${reqId}, ${artworkId}, ${userId}, ${status}, ${reason || 'Status-Änderung vorgeschlagen'}, 'PENDING')
      RETURNING *
    `;
    return { statusCode: 202, pending_approval: true, status_request: reqRow };
  }

  async resolveStatusRequest(userId, requestId, action) {
    const reqRows = await this.db.sql`SELECT * FROM status_requests WHERE id = ${requestId} LIMIT 1`;
    if (reqRows.length === 0) throw Object.assign(new Error('Änderungsvorschlag nicht gefunden.'), { statusCode: 404 });
    const sr = reqRows[0];

    const awRows = await this.db.sql`SELECT * FROM artworks WHERE id = ${sr.artwork_id} LIMIT 1`;
    if (awRows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (awRows[0].uploader_id !== userId) {
      throw Object.assign(new Error('Nur der ursprüngliche Uploader kann diese Status-Änderung freigeben.'), { statusCode: 403 });
    }

    const nextState = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const [updatedSr] = await this.db.sql`
      UPDATE status_requests SET state = ${nextState} WHERE id = ${requestId} RETURNING *
    `;
    let updatedAw = awRows[0];
    if (action === 'APPROVE') {
      const [aw] = await this.db.sql`UPDATE artworks SET status = ${sr.proposed_status} WHERE id = ${sr.artwork_id} RETURNING *`;
      updatedAw = aw;
    }
    return { status_request: updatedSr, artwork: formatArtworkRow(updatedAw, userId) };
  }

  async rateArtwork(userId, artworkId, score) {
    const awRows = await this.db.sql`SELECT id FROM artworks WHERE id = ${artworkId} LIMIT 1`;
    if (awRows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });

    await this.db.sql`
      INSERT INTO ratings (user_id, artwork_id, score)
      VALUES (${userId}, ${artworkId}, ${score})
      ON CONFLICT (user_id, artwork_id)
      DO UPDATE SET score = EXCLUDED.score, created_at = NOW()
    `;

    const [agg] = await this.db.sql`
      SELECT COUNT(*)::int AS cnt, ROUND(AVG(score)::numeric, 1)::float AS avg
      FROM ratings WHERE artwork_id = ${artworkId}
    `;
    const [updated] = await this.db.sql`
      UPDATE artworks SET rating_count = ${agg.cnt || 0}, rating_avg = ${agg.avg || 0}
      WHERE id = ${artworkId}
      RETURNING *
    `;
    return formatArtworkRow(updated, userId);
  }

  async addComment(userId, artworkId, { parentCommentId, content }) {
    const awRows = await this.db.sql`SELECT id, uploader_id, comments_disabled FROM artworks WHERE id = ${artworkId} LIMIT 1`;
    if (awRows.length === 0) throw Object.assign(new Error('Werk nicht gefunden.'), { statusCode: 404 });
    if (awRows[0].comments_disabled) {
      throw Object.assign(new Error('Kommentare sind für dieses Werk deaktiviert.'), { statusCode: 403 });
    }
    if (awRows[0].uploader_id && (await this.isBlockedBetween(userId, awRows[0].uploader_id))) {
      throw Object.assign(new Error('Interaktion durch Blockierung gesperrt.'), { statusCode: 403 });
    }

    const id = randomId('cmt');
    const [row] = await this.db.sql`
      INSERT INTO comments (id, artwork_id, user_id, parent_comment_id, content)
      VALUES (${id}, ${artworkId}, ${userId}, ${parentCommentId || null}, ${content})
      RETURNING *
    `;
    return row;
  }

  async toggleSaveArtwork(userId, { artworkId, listName, forceSave, remove }) {
    const existing = await this.db.sql`
      SELECT * FROM saved_artworks WHERE user_id = ${userId} AND artwork_id = ${artworkId} LIMIT 1
    `;
    if (existing.length > 0 && (remove || (!forceSave && existing[0].list_name === listName))) {
      await this.db.sql`DELETE FROM saved_artworks WHERE user_id = ${userId} AND artwork_id = ${artworkId}`;
      return { saved: false, list_name: listName };
    }
    if (remove) return { saved: false, list_name: listName };

    await this.db.sql`
      INSERT INTO saved_artworks (user_id, artwork_id, list_name)
      VALUES (${userId}, ${artworkId}, ${listName})
      ON CONFLICT (user_id, artwork_id)
      DO UPDATE SET list_name = EXCLUDED.list_name, created_at = NOW()
    `;
    return { saved: true, list_name: listName };
  }

  async sendMessage(senderId, { recipientId, conversationId, body, sharedArtworkId }) {
    let targetUserId = recipientId || null;
    let convId = conversationId || null;

    if (convId) {
      const parts = await this.db.sql`
        SELECT user_id FROM conversation_participants WHERE conversation_id = ${convId}
      `;
      if (!parts.some((p) => p.user_id === senderId)) {
        throw Object.assign(new Error('Kein Zugriff auf diesen Chat.'), { statusCode: 403 });
      }
      targetUserId = parts.find((p) => p.user_id !== senderId)?.user_id || null;
    }

    if (!targetUserId || targetUserId === senderId) {
      throw Object.assign(new Error('Gültiger Empfänger erforderlich.'), { statusCode: 400 });
    }
    if (await this.isBlockedBetween(senderId, targetUserId)) {
      throw Object.assign(new Error('Nachricht blockiert: Zwischen euch besteht eine Blockierung.'), { statusCode: 403 });
    }
    const targetUser = await this.getUserById(targetUserId);
    if (!targetUser) throw Object.assign(new Error('Empfänger nicht gefunden.'), { statusCode: 404 });
    if (targetUser.allow_dms === 'NONE') {
      throw Object.assign(new Error(`@${targetUser.username} hat Direktnachrichten deaktiviert.`), { statusCode: 403 });
    }

    if (!convId) {
      const existing = await this.db.sql`
        SELECT cp1.conversation_id
        FROM conversation_participants cp1
        JOIN conversation_participants cp2 ON cp1.conversation_id = cp2.conversation_id
        WHERE cp1.user_id = ${senderId} AND cp2.user_id = ${targetUserId}
        LIMIT 1
      `;
      if (existing.length > 0) {
        convId = existing[0].conversation_id;
        await this.db.sql`
          UPDATE conversation_participants SET deleted_at = NULL
          WHERE conversation_id = ${convId}
        `;
      } else {
        convId = randomId('conv');
        await this.db.sql`INSERT INTO conversations (id) VALUES (${convId})`;
        await this.db.sql`
          INSERT INTO conversation_participants (conversation_id, user_id)
          VALUES (${convId}, ${senderId}), (${convId}, ${targetUserId})
        `;
      }
    }

    const msgId = randomId('msg');
    const [msg] = await this.db.sql`
      INSERT INTO messages (id, conversation_id, sender_id, body, shared_artwork_id)
      VALUES (${msgId}, ${convId}, ${senderId}, ${body}, ${sharedArtworkId || null})
      RETURNING *
    `;
    return { message: msg, conversation_id: convId };
  }

  async markConversationRead(userId, conversationId) {
    await this.db.sql`
      UPDATE messages
      SET read_at = NOW()
      WHERE conversation_id = ${conversationId}
        AND sender_id <> ${userId}
        AND read_at IS NULL
    `;
  }

  async setConversationMuted(userId, conversationId, muted) {
    await this.db.sql`
      UPDATE conversation_participants
      SET is_muted = ${Boolean(muted)}
      WHERE conversation_id = ${conversationId} AND user_id = ${userId}
    `;
  }

  async deleteConversationForUser(userId, conversationId) {
    await this.db.sql`
      UPDATE conversation_participants
      SET deleted_at = NOW()
      WHERE conversation_id = ${conversationId} AND user_id = ${userId}
    `;
  }

  async blockUser(userId, targetId) {
    await this.db.sql`
      INSERT INTO user_blocks (blocker_id, blocked_id)
      VALUES (${userId}, ${targetId})
      ON CONFLICT (blocker_id, blocked_id) DO NOTHING
    `;
  }

  async unblockUser(userId, targetId) {
    await this.db.sql`DELETE FROM user_blocks WHERE blocker_id = ${userId} AND blocked_id = ${targetId}`;
  }

  async muteUser(userId, targetId) {
    await this.db.sql`
      INSERT INTO user_mutes (muter_id, muted_id)
      VALUES (${userId}, ${targetId})
      ON CONFLICT (muter_id, muted_id) DO NOTHING
    `;
  }

  async unmuteUser(userId, targetId) {
    await this.db.sql`DELETE FROM user_mutes WHERE muter_id = ${userId} AND muted_id = ${targetId}`;
  }

  async createReport(reporterId, { targetType, artworkId, reportedUserId, reason, details }) {
    const id = randomId('rep');
    const [row] = await this.db.sql`
      INSERT INTO reports (id, target_type, artwork_id, reported_user_id, reporter_id, reason, details, status)
      VALUES (${id}, ${targetType}, ${artworkId || null}, ${reportedUserId || null}, ${reporterId}, ${reason}, ${details || ''}, 'OPEN')
      RETURNING *
    `;
    return row;
  }
}
