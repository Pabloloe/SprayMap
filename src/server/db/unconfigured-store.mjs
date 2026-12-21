/**
 * SPRAYMAP — Graceful Read-Only Fallback when deployed on Netlify before `DATABASE_URL` is configured.
 * Karte, alle 46 ÖPNV-Netze & alle 14 Graffiti-Shops funktionieren sofort — Schreibaktionen geben 503 mit klarer Anleitung.
 */
import { VERIFIED_STORES } from '../stores-data.mjs';
import { VERIFIED_HALLS } from '../halls-data.mjs';

function dbMissingError() {
  return Object.assign(
    new Error('Datenbank noch nicht verbunden: Bitte DATABASE_URL (z. B. kostenloses Neon oder Supabase PostgreSQL) in den Netlify Environment Variables eintragen.'),
    { statusCode: 503 }
  );
}

export class UnconfiguredStore {
  async getUserBySessionTokenHash() { return null; }
  async getUserByUsernameLower() { throw dbMissingError(); }
  async getUserById() { return null; }
  async createSession() { throw dbMissingError(); }
  async deleteSession() { return; }
  async createUser() { throw dbMissingError(); }
  async updateUserProfile() { throw dbMissingError(); }
  async deleteUserAccount() { throw dbMissingError(); }

  async getBootstrapState() {
    return {
      currentUser: null,
      db_configured: false,
      users: [],
      artists: [],
      spots: [],
      transit_lines: [],
      stores: structuredClone(VERIFIED_STORES),
      halls: structuredClone(VERIFIED_HALLS),
      artworks: [],
      ratings: [],
      comments: [],
      conversations: [],
      messages: [],
      status_requests: [],
      reports: [],
      saved_artworks: [],
      follows: [],
      muted_conversation_ids: [],
      safety: { blocked_ids: [], blocked_by_ids: [], muted_ids: [] },
      facets: {
        styles: ['Train', 'Wildstyle', 'Piece', 'Throw-up', 'Mural', 'Stencil', 'Tag'],
        surfaces: ['Betonwand', 'Hall of Fame', 'Hausfassade', 'Brücke', 'Stromkasten', 'Zug / S-Bahn', 'Sonstige'],
        statuses: ['ACTIVE', 'ROLLING', 'OVERPAINTED', 'BUFFED', 'FADED', 'REMOVED']
      }
    };
  }

  async findNearbySpots() { return []; }

  async searchAll(q) {
    const term = String(q || '').toLowerCase();
    const stores = VERIFIED_STORES.filter(
      (st) =>
        st.name.toLowerCase().includes(term) ||
        st.city.toLowerCase().includes(term) ||
        st.address.toLowerCase().includes(term) ||
        st.brands.some((b) => b.toLowerCase().includes(term)) ||
        'shop'.includes(term) ||
        'store'.includes(term)
    ).slice(0, 5);
    const halls = VERIFIED_HALLS.filter(
      (h) =>
        h.name.toLowerCase().includes(term) ||
        h.city.toLowerCase().includes(term) ||
        h.address.toLowerCase().includes(term) ||
        (h.surface || '').toLowerCase().includes(term) ||
        'hall'.includes(term) ||
        'hof'.includes(term) ||
        'legal'.includes(term)
    ).slice(0, 5);
    return { query: term, users: [], lines: [], stores, halls, categories: [], artworks: [] };
  }

  async createArtwork() { throw dbMissingError(); }
  async deleteArtwork() { throw dbMissingError(); }
  async deleteComment() { throw dbMissingError(); }
  async exportUserData() { throw dbMissingError(); }
  async updateArtworkStatus() { throw dbMissingError(); }
  async resolveStatusRequest() { throw dbMissingError(); }
  async rateArtwork() { throw dbMissingError(); }
  async addComment() { throw dbMissingError(); }
  async toggleSaveArtwork() { throw dbMissingError(); }
  async sendMessage() { throw dbMissingError(); }
  async markConversationRead() { throw dbMissingError(); }
  async setConversationMuted() { throw dbMissingError(); }
  async deleteConversationForUser() { throw dbMissingError(); }
  async blockUser() { throw dbMissingError(); }
  async toggleFollowUser() { throw dbMissingError(); }
  async unblockUser() { throw dbMissingError(); }
  async muteUser() { throw dbMissingError(); }
  async unmuteUser() { throw dbMissingError(); }
  async createReport() { throw dbMissingError(); }
  async listModerationReports() { throw dbMissingError(); }
  async resolveModerationReport() { throw dbMissingError(); }
  async getAdminOverview() { throw dbMissingError(); }
  async adminUpdateUser() { throw dbMissingError(); }
  async adminDeleteUserUploads() { throw dbMissingError(); }
  async adminSetArtworkStatus() { throw dbMissingError(); }
  async getUserChatTrust() { return { trusted: false, reason: 'GUEST' }; }
  async createChatInvite() { throw dbMissingError(); }
  async redeemChatInvite() { throw dbMissingError(); }
  async vouchUserForChat() { throw dbMissingError(); }
  async createStoreSubmission() { throw dbMissingError(); }
  async reviewStoreSubmission() { throw dbMissingError(); }
}
