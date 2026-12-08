-- SPRAYMAP v2.0 — Verified Real German Graffiti Shops (Clean Start Seed)

INSERT INTO stores (id, name, city, address, lat, lng, hours, brands, description)
VALUES
  (
    'store_ber_legacy',
    'Legacy BLN (ehem. Downstairs)',
    'Berlin',
    'Yorckstraße 53, 10965 Berlin',
    52.49265, 13.37026,
    'Mo–Fr 11:00–19:00 • Sa 11:00–18:00',
    '["Montana Cans","MTN 94","Molotow","Loop","Grog","Caps & Blackbooks"]'::jsonb,
    'Nachfolger des legendären Downstairs (seit 1993) direkt an der Yorckstraße nahe Park am Gleisdreieck.'
  ),
  (
    'store_ber_overkill',
    'Overkill Berlin',
    'Berlin',
    'Köpenicker Straße 195 A, 10997 Berlin',
    52.50129, 13.44122,
    'Mo–Sa 11:00–20:00',
    '["Montana Black/Gold","MTN","Krink","On The Run","Graffiti-Bücher"]'::jsonb,
    'Berlins bekannter Graffiti- & Sneaker-Store direkt am Schlesischen Tor in Kreuzberg.'
  ),
  (
    'store_ber_graffitibox',
    'Graffitibox Shop Berlin',
    'Berlin',
    'Schönhauser Allee 91, 10439 Berlin',
    52.55416, 13.41501,
    'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    '["Montana","Loop Colors","Molotow","Caps","Marker & Magazine"]'::jsonb,
    'Traditionsreicher Berliner Graffiti-Store in Prenzlauer Berg nahe S+U Schönhauser Allee & Bornholmer Straße.'
  ),
  (
    'store_hh_underpressure',
    'Underpressure Hamburg',
    'Hamburg',
    'Schanzenstraße 10, 20357 Hamburg',
    53.55961, 9.96460,
    'Mo–Sa 11:00–19:00',
    '["MTN 94 / Hardcore","Montana","Molotow","Marker & Zines"]'::jsonb,
    'Legendärer Hamburger Graffiti- & Streetwear-Shop direkt in der Sternschanze.'
  ),
  (
    'store_muc_cansandco',
    'Cans & Co. München',
    'München',
    'Theresienstraße 55, 80333 München',
    48.15079, 11.56500,
    'Mo–Fr 11:00–19:00 • Sa 11:00–17:00',
    '["Montana Black/Gold","Loop","Molotow","Caps & Sketchbooks"]'::jsonb,
    'Münchens zentraler Fachladen für Sprühdosen, Marker, Caps und Street-Art-Zubehör in der Maxvorstadt.'
  ),
  (
    'store_cgn_dedicated',
    'Dedicated Store Köln',
    'Köln',
    'Hamburger Straße 18, 50668 Köln',
    50.95470, 6.95070,
    'Mo–Fr 11:00–19:00 • Sa 11:00–18:00',
    '["MTN","Montana Cans","Molotow","Graffiti-Bücher & Magazine"]'::jsonb,
    'Kölns Kult-Adresse für Sprühdosen, Marker, Caps und Urban-Art-Literatur.'
  ),
  (
    'store_ffm_montana',
    'Montana Store Frankfurt',
    'Frankfurt',
    'Berliner Straße 37, 60311 Frankfurt am Main',
    50.11180, 8.68210,
    'Mo–Sa 11:00–19:00',
    '["Montana Gold/Black","Montana Tech","Marker","Caps"]'::jsonb,
    'Offizieller Montana-Store mitten in der Frankfurter Innenstadt nahe Paulsplatz & Hauptwache.'
  ),
  (
    'store_str_clrz',
    'CLRZ Graffiti Shop Stuttgart',
    'Stuttgart',
    'Ossietzkystraße 8, 70174 Stuttgart',
    48.78496, 9.17736,
    'Mo–Fr 12:00–19:00 • Sa 11:00–17:00',
    '["Montana","Loop","Molotow","Caps & Blackbooks"]'::jsonb,
    'Echter Stuttgarter Graffiti-Store nahe Hauptbahnhof & Stadtgarten.'
  ),
  (
    'store_lej_betterrun_ost',
    'Betterrun Colors & Corner Store',
    'Leipzig',
    'Täubchenweg 88, 04317 Leipzig',
    51.33568, 12.40691,
    'Mo–Fr 11:00–19:00 • Sa 11:00–16:00',
    '["Loop","Montana","Flame","Grog","Caps"]'::jsonb,
    'Leipziger Graffiti-Shop im Osten mit großer Farb- & Marker-Auswahl.'
  ),
  (
    'store_lej_madflava',
    'Betterrun Mad Flava Ink. Store',
    'Leipzig',
    'Kochstraße 132, 04277 Leipzig',
    51.31005, 12.37137,
    'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    '["Montana","Loop","MTN","Caps & Sketchbooks"]'::jsonb,
    'Graffiti- & Ink-Store im Leipziger Süden direkt am Werk 2 / Connewitzer Kreuz.'
  ),
  (
    'store_drs_supremestars',
    'Supremestars Dresden',
    'Dresden',
    'Alaunstraße 55, 01099 Dresden',
    51.06770, 13.75228,
    'Mo–Sa 11:00–19:00',
    '["Montana Cans","Molotow","Marker","Caps & Sneaker"]'::jsonb,
    'Dresdens Graffiti- & Streetwear-Shop mitten in der Äußeren Neustadt.'
  ),
  (
    'store_nue_betterrun',
    'Betterrun No Comment Store',
    'Nürnberg',
    'Adam-Klein-Straße 30, 90429 Nürnberg',
    49.45128, 11.05031,
    'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    '["Montana","Loop","Flame","Caps & Marker"]'::jsonb,
    'Nürnberger Graffiti-Fachgeschäft in Gostenhof nahe U1 Bärenschanze.'
  ),
  (
    'store_haj_writers',
    'Writer''s Corner Hannover',
    'Hannover',
    'Königsworther Str. 14, 30167 Hannover',
    52.37653, 9.72122,
    'Mo–Fr 12:00–19:00 • Sa 11:00–16:00',
    '["Montana","Molotow","MTN","Caps & Magazine"]'::jsonb,
    'Hannovers Graffiti-Store in der Calenberger Neustadt / Nordstadt.'
  ),
  (
    'store_dtm_cans',
    'Graffiti Cans Streetstore Dortmund',
    'Dortmund',
    'Am Düppersholl 12, 44388 Dortmund',
    51.49667, 7.35676,
    'Mo–Fr 11:00–18:30 • Sa 10:00–15:00',
    '["Montana","Loop","Kobra","Molotow","Caps"]'::jsonb,
    'Großer Ruhrgebiets-Graffitishop für Dosen, Caps, Marker und Street-Art-Bedarf.'
  )
ON CONFLICT (id) DO NOTHING;
