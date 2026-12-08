/**
 * SPRAYMAP — 14 Verifizierte reale deutsche Graffiti-Shops
 * (Exakt gespiegelt in netlify/database/migrations/20261208100001_seed_stores.sql)
 */

export const VERIFIED_STORES = [
  {
    id: 'store_ber_legacy',
    name: 'Legacy BLN (ehem. Downstairs)',
    city: 'Berlin',
    address: 'Yorckstraße 53, 10965 Berlin',
    lat: 52.49265,
    lng: 13.37026,
    hours: 'Mo–Fr 11:00–19:00 • Sa 11:00–18:00',
    brands: ['Montana Cans', 'MTN 94', 'Molotow', 'Loop', 'Grog', 'Caps & Blackbooks'],
    description: 'Nachfolger des legendären Downstairs (seit 1993) direkt an der Yorckstraße nahe Park am Gleisdreieck.'
  },
  {
    id: 'store_ber_overkill',
    name: 'Overkill Berlin',
    city: 'Berlin',
    address: 'Köpenicker Straße 195 A, 10997 Berlin',
    lat: 52.50129,
    lng: 13.44122,
    hours: 'Mo–Sa 11:00–20:00',
    brands: ['Montana Black/Gold', 'MTN', 'Krink', 'On The Run', 'Graffiti-Bücher'],
    description: 'Berlins bekannter Graffiti- & Sneaker-Store direkt am Schlesischen Tor in Kreuzberg.'
  },
  {
    id: 'store_ber_graffitibox',
    name: 'Graffitibox Shop Berlin',
    city: 'Berlin',
    address: 'Schönhauser Allee 91, 10439 Berlin',
    lat: 52.55416,
    lng: 13.41501,
    hours: 'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    brands: ['Montana', 'Loop Colors', 'Molotow', 'Caps', 'Marker & Magazine'],
    description: 'Traditionsreicher Berliner Graffiti-Store in Prenzlauer Berg nahe S+U Schönhauser Allee & Bornholmer Straße.'
  },
  {
    id: 'store_hh_underpressure',
    name: 'Underpressure Hamburg',
    city: 'Hamburg',
    address: 'Schanzenstraße 10, 20357 Hamburg',
    lat: 53.55961,
    lng: 9.96460,
    hours: 'Mo–Sa 11:00–19:00',
    brands: ['MTN 94 / Hardcore', 'Montana', 'Molotow', 'Marker & Zines'],
    description: 'Legendärer Hamburger Graffiti- & Streetwear-Shop direkt in der Sternschanze.'
  },
  {
    id: 'store_muc_cansandco',
    name: 'Cans & Co. München',
    city: 'München',
    address: 'Theresienstraße 55, 80333 München',
    lat: 48.15079,
    lng: 11.56500,
    hours: 'Mo–Fr 11:00–19:00 • Sa 11:00–17:00',
    brands: ['Montana Black/Gold', 'Loop', 'Molotow', 'Caps & Sketchbooks'],
    description: 'Münchens zentraler Fachladen für Sprühdosen, Marker, Caps und Street-Art-Zubehör in der Maxvorstadt.'
  },
  {
    id: 'store_cgn_dedicated',
    name: 'Dedicated Store Köln',
    city: 'Köln',
    address: 'Hamburger Straße 18, 50668 Köln',
    lat: 50.95470,
    lng: 6.95070,
    hours: 'Mo–Fr 11:00–19:00 • Sa 11:00–18:00',
    brands: ['MTN', 'Montana Cans', 'Molotow', 'Graffiti-Bücher & Magazine'],
    description: 'Kölns Kult-Adresse für Sprühdosen, Marker, Caps und Urban-Art-Literatur.'
  },
  {
    id: 'store_ffm_montana',
    name: 'Montana Store Frankfurt',
    city: 'Frankfurt',
    address: 'Berliner Straße 37, 60311 Frankfurt am Main',
    lat: 50.11180,
    lng: 8.68210,
    hours: 'Mo–Sa 11:00–19:00',
    brands: ['Montana Gold/Black', 'Montana Tech', 'Marker', 'Caps'],
    description: 'Offizieller Montana-Store mitten in der Frankfurter Innenstadt nahe Paulsplatz & Hauptwache.'
  },
  {
    id: 'store_str_clrz',
    name: 'CLRZ Graffiti Shop Stuttgart',
    city: 'Stuttgart',
    address: 'Ossietzkystraße 8, 70174 Stuttgart',
    lat: 48.78496,
    lng: 9.17736,
    hours: 'Mo–Fr 12:00–19:00 • Sa 11:00–17:00',
    brands: ['Montana', 'Loop', 'Molotow', 'Caps & Blackbooks'],
    description: 'Echter Stuttgarter Graffiti-Store nahe Hauptbahnhof & Stadtgarten.'
  },
  {
    id: 'store_lej_betterrun_ost',
    name: 'Betterrun Colors & Corner Store',
    city: 'Leipzig',
    address: 'Täubchenweg 88, 04317 Leipzig',
    lat: 51.33568,
    lng: 12.40691,
    hours: 'Mo–Fr 11:00–19:00 • Sa 11:00–16:00',
    brands: ['Loop', 'Montana', 'Flame', 'Grog', 'Caps'],
    description: 'Leipziger Graffiti-Shop im Osten mit großer Farb- & Marker-Auswahl.'
  },
  {
    id: 'store_lej_madflava',
    name: 'Betterrun Mad Flava Ink. Store',
    city: 'Leipzig',
    address: 'Kochstraße 132, 04277 Leipzig',
    lat: 51.31005,
    lng: 12.37137,
    hours: 'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    brands: ['Montana', 'Loop', 'MTN', 'Caps & Sketchbooks'],
    description: 'Graffiti- & Ink-Store im Leipziger Süden direkt am Werk 2 / Connewitzer Kreuz.'
  },
  {
    id: 'store_drs_supremestars',
    name: 'Supremestars Dresden',
    city: 'Dresden',
    address: 'Alaunstraße 55, 01099 Dresden',
    lat: 51.06770,
    lng: 13.75228,
    hours: 'Mo–Sa 11:00–19:00',
    brands: ['Montana Cans', 'Molotow', 'Marker', 'Caps & Sneaker'],
    description: 'Dresdens Graffiti- & Streetwear-Shop mitten in der Äußeren Neustadt.'
  },
  {
    id: 'store_nue_betterrun',
    name: 'Betterrun No Comment Store',
    city: 'Nürnberg',
    address: 'Adam-Klein-Straße 30, 90429 Nürnberg',
    lat: 49.45128,
    lng: 11.05031,
    hours: 'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    brands: ['Montana', 'Loop', 'Flame', 'Caps & Marker'],
    description: 'Nürnberger Graffiti-Fachgeschäft in Gostenhof nahe U1 Bärenschanze.'
  },
  {
    id: 'store_haj_writers',
    name: "Writer's Corner Hannover",
    city: 'Hannover',
    address: 'Königsworther Str. 14, 30167 Hannover',
    lat: 52.37653,
    lng: 9.72122,
    hours: 'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    brands: ['Montana', 'Molotow', 'MTN', 'Caps & Magazine'],
    description: 'Hannovers Graffiti-Store in der Calenberger Neustadt / Nordstadt.'
  },
  {
    id: 'store_dtm_cans',
    name: 'Graffiti Cans Streetstore Dortmund',
    city: 'Dortmund',
    address: 'Am Düppersholl 12, 44388 Dortmund',
    lat: 51.49667,
    lng: 7.35676,
    hours: 'Mo–Fr 11:00–18:30 • Sa 10:00–15:00',
    brands: ['Montana', 'Loop', 'Kobra', 'Molotow', 'Caps'],
    description: 'Großer Ruhrgebiets-Graffitishop für Dosen, Caps, Marker und Street-Art-Bedarf.'
  }
];
