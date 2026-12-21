/**
 * SPRAYMAP — Verifizierte legale Halls of Fame (Deutschland, Wien & Amsterdam)
 * Alle Standorte & GPS-Koordinaten wurden anhand realer Adressen/Karten geprüft.
 * Hinweis: Kommunen können Wandgrenzen oder Freigaben jederzeit ändern —
 * bitte vor dem Malen immer aktuelle Schilder & Markierungen vor Ort prüfen!
 */

const STANDARD_HOF_RULES =
  'Bitte immer aktuelle Beschilderung & markierte Wandgrenzen vor Ort prüfen, frische Pieces fair respektieren und leere Dosen wieder mitnehmen.';

export const VERIFIED_HALLS = [
  {
    id: 'hof_ber_mauerpark',
    name: 'Mauerpark — Hinterlandmauer',
    city: 'Berlin',
    address: 'Gleimstraße 55, 10437 Berlin (Prenzlauer Berg)',
    lat: 52.54361,
    lng: 13.40333,
    surface: 'Hinterlandmauer · ca. 300 m Länge, 3 m Höhe',
    rules: 'Nur die Parkseite der ca. 300 m langen Hinterlandmauer ist zum freien Bemalen freigegeben. Bitte keine Bäume/Parkmöbel besprühen und leere Dosen mitnehmen.',
    description: 'Berlins berühmteste offene Hall of Fame entlang der ehemaligen Berliner Hinterlandmauer im Mauerpark.'
  },
  {
    id: 'hof_ber_nordbahnhof',
    name: 'Park am Nordbahnhof — North Side Gallery',
    city: 'Berlin',
    address: 'Caroline-Michaelis-Straße 8, 10115 Berlin (Mitte)',
    lat: 52.53341,
    lng: 13.38422,
    surface: 'Ehem. Hinterlandmauer · ca. 500 m Länge',
    rules: STANDARD_HOF_RULES,
    description: 'Rund 500 Meter lange, dauerhaft freigegebene legale Graffiti-Wand („North Side Gallery“) im Park am Nordbahnhof.'
  },
  {
    id: 'hof_ber_gleisdreieck',
    name: 'Park am Gleisdreieck — Legacy Hall of Fame',
    city: 'Berlin',
    address: 'Möckernstraße 26 / Ostpark, 10963 Berlin (Kreuzberg)',
    lat: 52.49650,
    lng: 13.37550,
    surface: 'Betonwand · ca. 160 m Länge',
    rules: 'Wichtig: Für das legale Malen an der Legacy Hall ist vorab ein kostenloser „Malpass“ im nahen Graffiti-Shop LEGACY BLN (Yorckstraße 53) erforderlich!',
    description: 'Ca. 160 Meter lange kuratierte legale Hall of Fame am Rande des Ostparks im Park am Gleisdreieck.'
  },
  {
    id: 'hof_hh_harburg',
    name: 'Hall of Fame Harburg — Flutschutzwand',
    city: 'Hamburg',
    address: 'Bostelbeker Hauptdeich 2, 21079 Hamburg (Heimfeld)',
    lat: 53.46953,
    lng: 9.97084,
    surface: 'Flutschutzmauer · mehrere hundert Meter',
    rules: STANDARD_HOF_RULES,
    description: 'Norddeutschlands größte und bekannteste offizielle legale Graffiti-Wand entlang der Harburger Flutschutzmauer.'
  },
  {
    id: 'hof_hh_inselpark',
    name: 'Inselpark Wilhelmsburg — Skatepark Walls',
    city: 'Hamburg',
    address: 'Georg-Wilhelm-Straße, 21109 Hamburg (Wilhelmsburg)',
    lat: 53.49348,
    lng: 10.00401,
    surface: 'Freigegebene Betonflächen am Skatepark',
    rules: 'Freigegebene Flächen rund um den Skatepark beachten (teilweise über lokale Kulturinitiativen koordiniert) und Dosen wieder mitnehmen.',
    description: 'Offener Urban-Art- & Skate-Spot im Wilhelmsburger Inselpark mit regelmäßig neuen Pieces.'
  },
  {
    id: 'hof_muc_tumblinger',
    name: 'Tumblingerstraße / Bahnwärter Thiel (Viehhof)',
    city: 'München',
    address: 'Tumblingerstraße 45, 80337 München (Schlachthofviertel)',
    lat: 48.12222,
    lng: 11.55473,
    surface: 'Lange Ziegel- & Betonmauer am Alten Viehhof',
    rules: STANDARD_HOF_RULES,
    description: 'Münchens längste und traditionsreichste legale Hall of Fame direkt am Alten Viehhof / Bahnwärter Thiel.'
  },
  {
    id: 'hof_muc_brudermuehl',
    name: 'Brudermühlbrücke — Isar-Pfeiler',
    city: 'München',
    address: 'Brudermühlstraße / Isar, 81371 München',
    lat: 48.11258,
    lng: 11.56003,
    surface: 'Brückenpfeiler & Unterführung (regengeschützt)',
    rules: STANDARD_HOF_RULES,
    description: 'Bekannter Münchner Graffiti-Spot an den überdachten Brückenpfeilern direkt an der Isar nahe Candidplatz.'
  },
  {
    id: 'hof_cgn_geldern',
    name: 'Street Gallery — Hall of Fame Geldernstraße',
    city: 'Köln',
    address: 'Geldernstraße / Parkgürtel, 50735 Köln (Bilderstöckchen)',
    lat: 50.96840,
    lng: 6.94060,
    surface: 'S-Bahn- & Stadtbahndamm · ca. 1.000 m² Fläche',
    rules: 'Nur die ausgewiesenen Hall-of-Fame-Abschnitte entlang des Bahndamms bemalen, aktuelle Schilder beachten und Dosen mitnehmen.',
    description: 'Kölns große legale Hall of Fame an der Haltestelle Geldernstraße/Parkgürtel (entstanden u. a. mit den MittwochsMalern).'
  },
  {
    id: 'hof_cgn_feuerwache',
    name: 'Alte Feuerwache — Offene Wand',
    city: 'Köln',
    address: 'Melchiorstraße 3, 50670 Köln (Agnesviertel)',
    lat: 50.95210,
    lng: 6.95430,
    surface: 'Frei zugängliche Kulturhof-Wand',
    rules: STANDARD_HOF_RULES,
    description: 'Zentrale, frei zugängliche legale Graffiti-Fläche im Bürgerzentrum Alte Feuerwache nahe Ebertplatz.'
  },
  {
    id: 'hof_ffm_ratsweg',
    name: 'Ratswegkreisel — Hall of Fame',
    city: 'Frankfurt',
    address: 'Ratsweg / Hanauer Landstraße, 60314 Frankfurt am Main (Ostend)',
    lat: 50.11834,
    lng: 8.73056,
    surface: 'Brückenpfeiler, Tunnel & Wände (überdacht)',
    rules: 'Ohne Voranmeldung frei bemalbar auf den ausgewiesenen Kreisel- und Pfeilerflächen. Verkehr beachten und leere Dosen mitnehmen.',
    description: 'Frankfurts größte und eine der bekanntesten legalen Halls of Fame Deutschlands — großteils wettergeschützt unter dem Autobahnkreisel.'
  },
  {
    id: 'hof_str_cannstatt',
    name: 'Hall of Fame Bad Cannstatt',
    city: 'Stuttgart',
    address: 'Unter der König-Karls-Brücke / Mercedesstraße, 70372 Stuttgart',
    lat: 48.79970,
    lng: 9.21120,
    surface: 'Brückenpfeiler & Uferwände am Neckar',
    rules: 'Unbedingt die offiziellen Markierungen & Hinweisschilder der Stadt Stuttgart beachten (einige Säulen/Bereiche sind geschützt) und Dosen mitnehmen.',
    description: 'Die älteste, größte und bekannteste legale Hall of Fame in Stuttgart und Baden-Württemberg direkt am Neckar / Cannstatter Wasen.'
  },
  {
    id: 'hof_lej_giesser',
    name: 'Wall of Fame Gießerstraße (Plagwitz)',
    city: 'Leipzig',
    address: 'Gießerstraße 8, 04229 Leipzig (Plagwitz)',
    lat: 51.32830,
    lng: 12.32750,
    surface: 'Offizielle städtische Wall of Fame',
    rules: STANDARD_HOF_RULES,
    description: 'Gut erreichbare, offiziell freigegebene Leipziger Wall of Fame mitten im Westen in Plagwitz.'
  },
  {
    id: 'hof_lej_rabet',
    name: 'Park Rabet — Wall of Fame am Grillplatz',
    city: 'Leipzig',
    address: 'Stadtteilpark Rabet, 04315 Leipzig (Neustadt-Neuschönefeld)',
    lat: 51.34440,
    lng: 12.40330,
    surface: 'Freimalwand am Grillplatz / Theatrium',
    rules: 'Die Wall of Fame am Grillplatz ist frei zugänglich; für die separate große Projektwand an der Turnhalle gilt eine Anmeldepflicht über den lokalen Verein.',
    description: 'Offizielle Leipziger Freimalfläche im Stadtteilpark Rabet im Osten der Stadt.'
  },
  {
    id: 'hof_drs_flutrinne',
    name: 'Flutrinne Übigau — Legal Plains',
    city: 'Dresden',
    address: 'Washingtonstraße / Flutrinnenbrücke, 01139 Dresden',
    lat: 51.07720,
    lng: 13.69610,
    surface: 'Freigegebene Brückenpfeiler (regengeschützt)',
    rules: 'Offizielle „Legal Plains“-Fläche (u. a. SPIKE Dresden e.V.): nur die markierten Brückenstützpfeiler bemalen und leere Dosen mitnehmen.',
    description: 'Große, überdachte Dresdner Hall of Fame an den Stützpfeilern der Flutrinnenbrücke an der Washingtonstraße.'
  },
  {
    id: 'hof_drs_puschkin',
    name: 'Graffitipark Puschkinplatz',
    city: 'Dresden',
    address: 'Alexander-Puschkin-Platz / Leipziger Straße, 01097 Dresden',
    lat: 51.07060,
    lng: 13.72970,
    surface: 'Freigegebene Park- & Betonwände',
    rules: STANDARD_HOF_RULES,
    description: 'Offizielle Dresdner Legal-Plains-Fläche in der Leipziger Vorstadt nahe Alter Schlachthof.'
  },
  {
    id: 'hof_nue_desi',
    name: 'DESI — Hall of Fame',
    city: 'Nürnberg',
    address: 'Brückenstraße 23, 90419 Nürnberg (St. Johannis)',
    lat: 49.45789,
    lng: 11.05977,
    surface: 'Kulturzentrum-Wände',
    rules: STANDARD_HOF_RULES,
    description: 'Traditionsreiche Nürnberger Hall of Fame direkt am Stadtteilzentrum DESI in St. Johannis.'
  },
  {
    id: 'hof_haj_ihme',
    name: 'Ihme Hall — Hall of Fame Linden',
    city: 'Hannover',
    address: 'Spinnereistraße 1, 30451 Hannover (Linden)',
    lat: 52.37223,
    lng: 9.71652,
    surface: 'Brücken- & Uferwände an der Ihme',
    rules: STANDARD_HOF_RULES,
    description: 'Hannovers größte offizielle Hall of Fame direkt im Grünen an der Ihme und unter der Brücke.'
  },
  {
    id: 'hof_haj_glocksee',
    name: 'UJZ Glocksee — Hall of Fame',
    city: 'Hannover',
    address: 'Glockseestraße 35, 30169 Hannover (Calenberger Neustadt)',
    lat: 52.37199,
    lng: 9.72053,
    surface: 'Kulturzentrum-Mauern',
    rules: STANDARD_HOF_RULES,
    description: 'Hannovers traditionsreichste legale Graffiti-Wand direkt am Unabhängigen Jugendzentrum Glocksee.'
  },
  {
    id: 'hof_bre_groepelingen',
    name: 'Freimalfläche Gröpelingen (BSAG-Mauer)',
    city: 'Bremen',
    address: 'Ecke Stapelfeldtstraße / Basdahler Straße, 28237 Bremen (Gröpelingen)',
    lat: 53.12080,
    lng: 8.75170,
    surface: 'Außenmauer BSAG-Betriebshof · ca. 300 m²',
    rules: STANDARD_HOF_RULES,
    description: 'Offizielle, frei zugängliche Bremer Hall of Fame entlang der Außenmauer des BSAG-Depots Gröpelingen.'
  },
  {
    id: 'hof_vie_donaukanal',
    name: 'WienerWand — Donaukanal',
    city: 'Wien',
    address: 'Franz-Josefs-Kai 59 / Donaukanal, 1010 Wien',
    lat: 48.21710,
    lng: 16.37040,
    surface: 'Ufermauern entlang des Donaukanals (WienerWand)',
    rules: 'Offizielle WienerWand-Schilder (Tauben-Symbol) beachten — nur innerhalb der markierten Abschnitte malen und leere Dosen mitnehmen.',
    description: 'Europas wohl berühmteste zusammenhängende legale Open-Air-Galerie entlang der Ufermauern des Wiener Donaukanals.'
  },
  {
    id: 'hof_ams_ndsm',
    name: 'NDSM Wharf — Hall of Fame',
    city: 'Amsterdam',
    address: 'NDSM-Plein, 1033 WB Amsterdam-Noord',
    lat: 52.40163,
    lng: 4.89561,
    surface: 'Ehem. Werft-Hallen & freie Außenwände',
    rules: STANDARD_HOF_RULES,
    description: 'Amsterdams größte legale Hall of Fame auf dem ehemaligen Werftgelände in Amsterdam-Noord rund um NDSM Loods & STRAAT Museum.'
  }
];
