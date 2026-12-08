# SPRAYMAP — Produkt- & Architekturdokumentation

Dieses Dokument bündelt die vollständige technische und fachliche Spezifikation für **SPRAYMAP** (geobasiertes Street-Art-Archiv, Wand-Historie, ÖPNV-Train-Tracking und Community-Plattform) und verknüpft die geplante Produktionsarchitektur mit dem bereits lauffähigen lokalen Prototyp.

> [!NOTE]
> Die vollständige, importierbare OpenAPI-3.1-Datei (für Swagger UI, Stoplight oder Postman) liegt im Projekt unter [openapi.yaml](file:///Users/pabloloffler/.gemini/antigravity/scratch/spraymap/docs/openapi.yaml).

---

## 1. Product Requirements Document (PRD)

### 1.1 Produktvision & Problemstellung
Street-Art und Graffiti im öffentlichen Raum sind flüchtig: Wände werden regelmäßig übermalt, Züge rollen durch ganze Stadtnetze und werden gereinigt („gebufft“). Bestehende Foto-Plattformen (z. B. Instagram) bieten weder eine räumliche Verortung noch eine Wand-Chronologie und schützen die Anonymität von Künstlern gegenüber rivalisierenden Crews oft nur unzureichend.

**SPRAYMAP** kombiniert ein **geobasiertes Street-Art-Archiv mit Zeitstrahl** und ein **pseudonymes soziales Netzwerk** — nutzbar im Desktop-Browser ebenso wie mobil direkt vor einer Wand.

### 1.2 Zielgruppen & Personas
| Persona | Beschreibung | Kernbedürfnisse |
| :--- | :--- | :--- |
| **Spotter / Fotograf** (`@spotter_404`) | Dokumentiert entdeckte Graffiti und Züge im Alltag. | Schneller Upload per Klick auf die Karte, 15 m Spot-Erkennung, Merklisten, Vollbild-Galerie. |
| **Writer / Künstler** (`@kobra_one`) | Teilt eigene Werke unter festem Pseudonym oder komplett anonym. | Strikt anonyme Nutzung (kein Klarname), Schutz vor rivalisierenden Crews (Blockieren, Stummschalten, Kommentare/DMs sperren, anonymer Upload), Kontrolle über Statusänderungen. |
| **Archivar / Entdecker** (`@archiv_bln`) | Recherchiert Wand-Historien, Styles, Crews und lokale Graffiti-Shops. | Multi-Index-Suche, Filter nach Style/Status/Bewertung, Vorher/Nachher-Vergleich, echte Shop-Standorte mit Google-Maps-Route. |

### 1.3 Funktionale Anforderungen (Functional Requirements)

| ID | Bereich | Anforderung | Status im Prototyp |
| :--- | :--- | :--- | :--- |
| **FR-01** | **Öffentliche Karte & Clustering** | Interaktive Vektorkarte (MapLibre GL JS). Beim Herauszoomen fassen sich nahe Pins automatisch zu nummerierten Cluster-Bubbles (Anzahl der Werke) zusammen. | Umgesetzt |
| **FR-02** | **Wand-Historie (Chronologie)** | Jeder physische Spot verwaltet mehrere zeitlich geordnete Werke (`captured_at`) inkl. Status (`ACTIVE`, `OVERPAINTED`, `FADED`, `REMOVED`) und interaktivem Vorher/Nachher-Vergleich. | Umgesetzt |
| **FR-03** | **ÖPNV / Train-Tracking (Deutschlandweit)** | Bewegliche Züge werden statt an einen starren GPS-Punkt an reale S-Bahn-, U-Bahn-, Stadtbahn- und Schwebebahn-Linien (live aus OpenStreetMap / Overpass) geknüpft. Eigener Style-Filter `Train`, Zoom-Sichtbarkeit ab Zoom `8.8`, keine doppelt gezeichneten Linien (Hin-/Rückrichtung & Seed-Deduplizierung). | Umgesetzt |
| **FR-04** | **Vereinfachter Upload & 15 m Spot-Matching** | Foto-Upload per Drag & Drop oder Klick, direkte Punktsetzung auf Haupt- oder Mini-Karte. Automatische 15 m-Umkreissuche (`ST_DWithin` / Haversine) schlägt existierende Wände vor. Alternativ Zuordnung zu einer ÖPNV-Linie. | Umgesetzt |
| **FR-05** | **Zweistufige Status-Bestätigung** | Jede Statusänderung verlangt einen Bestätigungsdialog. Stammt die Änderung von einem anderen Nutzer als dem ursprünglichen Uploader, entsteht eine `PENDING`-Freigabeanfrage, die der Uploader annehmen oder ablehnen muss. | Umgesetzt |
| **FR-06** | **Vollbild-Lightbox** | Durchblättern aller Werke eines Spots, einer Linie oder Galerie im großen Format (Tastatur-Navigation + Mobile Touch-Swipe). | Umgesetzt |
| **FR-07** | **Nutzerprofile & Merklisten** | Öffentliche Galerie strikt getrennt nach **Eigene Kunst** (`linked_user_id`), **Entdeckt / Fotografiert** und privaten **Gespeichert**-Listen (z. B. *Favoriten*, *Trains*, eigene Listen). | Umgesetzt |
| **FR-08** | **Soziale Interaktion & Direct Messages** | 1–5-Sterne-Bewertung (einmal pro Nutzer/Werk), verschachtelte Kommentare, privater Chat inkl. Teilen von Werken als klickbare Karte. Chat-Einstellungen wie bei Instagram: Chat stummschalten, geteilte Beiträge als Liste ansehen, Chat löschen. | Umgesetzt |
| **FR-09** | **Anonymität, Crew-Schutz & Moderation** | Strikt pseudonyme Konten (nur `@username`, keine Klarnamen/E-Mails in der API). Fremde Profile bieten ein Einstellungsmenü: Teilen, Stummschalten, Blockieren (beidseitig), Melden (DSA). Eigene Privatsphäre: DMs deaktivieren, Kommentare je Werk sperren, anonymer Upload. | Umgesetzt |
| **FR-10** | **Echte Graffiti-Shops** | Reale deutsche Graffiti-Shops mit verifizierten Hausnummern-Koordinaten, Sortiment, Öffnungszeiten und direktem Google-Maps-Routenlink. Automatisch ausgeblendet beim Herauszoomen (`Zoom < 11.5`). | Umgesetzt |
| **FR-11** | **Globale Multi-Index-Suche** | Zentrale Suchleiste findet gleichzeitig Nutzer, ÖPNV-Linien, Shops, Künstler/Crews, Styles, Untergründe, Tags und Werke (blockierte Nutzer werden serverseitig herausgefiltert). | Umgesetzt |

### 1.4 Nicht-funktionale Anforderungen (NFR)
- **Performance:** Karten-Initialisierung `< 1,5 s`; ÖPNV-Linien-Abruf durch paralleles Mirror-Racing (`Promise.any`) und 7-Tage-`localStorage`-Cache (`0 ms` bei erneutem Besuch).
- **Mobile First & Responsiveness:** Vollwertige Nutzung auf Smartphones (`100dvh`, native Bottom-Tab-Bar, Mobile Bottom-Sheet-Drawer, 2-Screen-Chat-Navigation, Touch-Swipe-Lightbox).
- **Sicherheit & Datenschutz:** EXIF/GPS-Stripping aller hochgeladenen Bilder, serverseitige Magic-Byte-Validierung (`JPEG`, `PNG`, `WebP`, `GIF`), Argon2id-Passwort-Hashing (Zielsystem), DSGVO-konforme Datenminimierung, § 59 UrhG Panoramafreiheit-Bestätigung, DSA-Meldeprozess.
- **Usability:** Ruhige, intuitive Oberfläche ohne KI-Klischees, klare Hierarchie für Erstnutzer.

### 1.5 Erfolgskennzahlen (KPIs)
- **Upload-Abschlussrate:** Anteil begonnener Uploads mit erfolgreicher Verortung (`> 80 %`).
- **Spot-Match-Quote:** Anteil neuer Fotos an bekannten Wänden, die korrekt an bestehende Wand-Historien angehängt werden (`> 70 %`).
- **Median-Ladezeit ÖPNV-Layer:** Erstabruf `< 2,5 s`, Cache-Hit `< 20 ms`.
- **Missbrauchs- & Fehlstatus-Rate:** `< 1 %` fälschliche „Übermalt“-Markierungen dank Uploader-Freigabe.

---

## 2. C4-Architekturdiagramme (Level 1 & Level 2)

> [!TIP]
> Die Diagramme zeigen die **empfohlene Produktionsarchitektur**. Im aktuellen lokalen Prototyp werden Web-App, REST-API und Datenspeicher kompakt durch [server.js](file:///Users/pabloloffler/.gemini/antigravity/scratch/spraymap/server.js) + `public/` + `data/db.json` abgebildet.

### 2.1 C4 Level 1 — System Context Diagram
Zeigt **SPRAYMAP** als Gesamtsystem, seine Nutzerrollen und alle angebundenen Fremdsysteme.

```mermaid
flowchart TB
    spotter["Spotter / Fotograf (Dokumentiert Wände & Züge)"]
    writer["Writer / Künstler (Pseudonymer Upload & Schutz)"]
    mod["Moderator (Prüft DSA-Meldungen)"]

    spraymap["SPRAYMAP Plattform (Geo-Street-Art-Archiv, Wand-Historie & Community)"]

    tiles["Karten-Tile-Provider (CARTO / MapTiler / PMTiles)"]
    overpass["OpenStreetMap Overpass Mirrors (Live S- & U-Bahn-Netze DE)"]
    gmaps["Google Maps (Externe Navigation zu Graffiti-Shops)"]

    spotter -->|"Fotos hochladen, Karte erkunden, chatten (HTTPS)"| spraymap
    writer -->|"Werke teilen, Status freigeben, Privatsphäre steuern (HTTPS)"| spraymap
    mod -->|"Meldungen prüfen & moderieren (HTTPS)"| spraymap

    spraymap -->|"Lädt Vektorkacheln & Kartenstile (HTTPS)"| tiles
    spraymap -->|"Fragt S-/U-Bahn-Relationen per Mirror-Racing ab (HTTPS)"| overpass
    spotter -.->|"Öffnet Route zum Shop per Deep-Link"| gmaps
```

### 2.2 C4 Level 2 — Container Diagram
Zeigt die technischen Container innerhalb von **SPRAYMAP** und ihre Kommunikationspfade.

```mermaid
flowchart TB
    browser["Nutzer (Desktop & Mobile Browser / PWA)"]

    subgraph spraymap_sys["SPRAYMAP Systemgrenze"]
        web["Web-Frontend / PWA (Next.js / React + MapLibre GL JS + localStorage-Cache)"]
        api["Core API & Realtime Server (NestJS / Go / FastAPI + WebSockets)"]
        worker["Media & Index Worker (BullMQ / EXIF-Stripping / WebP-Varianten)"]
        pg["Relationale & Geo-Datenbank (PostgreSQL + PostGIS)"]
        redis["Cache & Message Broker (Redis Pub/Sub & Job-Queues)"]
        search["Suchmaschine (Meilisearch Multi-Index)"]
        storage["Object Storage & CDN (Cloudflare R2 / S3)"]
    end

    tiles["CARTO / MapTiler (Vektorkacheln)"]
    overpass["OSM Overpass API Mirrors (overpass-api.de / kumi / mail.ru)"]

    browser -->|"UI, Karte, Uploads (HTTPS / WSS)"| web
    web -->|"REST / GraphQL & Echtzeit-Chats (HTTPS / WSS)"| api
    web -->|"Kartenkacheln (HTTPS)"| tiles
    web -->|"Parallele Overpass-Abfragen (HTTPS)"| overpass
    web -->|"Auslieferung optimierter WebP-Bilder (HTTPS)"| storage

    api -->|"SQL + PostGIS ST_DWithin / BBox (TCP)"| pg
    api -->|"Fehlertolerante Multi-Index-Suche (HTTP)"| search
    api -->|"Upload-Jobs, Chat-Events, Caching (TCP)"| redis
    api -->|"Signierte Upload-URLs / Bild-Upload (HTTPS)"| storage

    redis -->|"Verarbeitet Bild- & Index-Jobs"| worker
    worker -->|"EXIF entfernen, 150px/800px/1920px WebP speichern"| storage
    worker -->|"Synchronisiert Suchindex"| search
    worker -->|"Aktualisiert Medien-URLs"| pg
```

---

## 3. Entity-Relationship-Diagramm (ERD)

Das zentrale Datenmodell trennt strikt zwischen **physischem Ort (`spots`)** bzw. **Linie (`transit_lines`)** und **Werk (`artworks`)** sowie zwischen **Uploader (`users`)** und **Künstler/Crew (`artists`)**.

```mermaid
erDiagram
    USERS {
        text id PK
        text username UK
        text email_private
        text password_hash
        text bio
        text avatar_color
        text role
        text allow_dms
        timestamptz created_at
    }

    ARTISTS {
        text id PK
        text name UK
        text crew
        text linked_user_id FK
        text bio
    }

    SPOTS {
        text id PK
        geography location "PostGIS Point 4326 (lat/lng)"
        text address_label
        text district
        text description
        date created_at
    }

    TRANSIT_LINES {
        text id PK
        text city
        text code
        text name
        text operator
        text color
        jsonb stations
        geometry route_geom "LineString / MultiLineString 4326"
    }

    STORES {
        text id PK
        text name
        text city
        text address
        geography location "PostGIS Point 4326 (lat/lng)"
        text hours
        jsonb brands
        text description
    }

    ARTWORKS {
        text id PK
        text uploader_id FK
        text spot_id FK "nullable bei Train"
        text transit_line_id FK "nullable bei Spot"
        text artist_id FK "nullable"
        text image_url
        text thumbnail_url
        text title
        text description
        date captured_at
        text status "ACTIVE|OVERPAINTED|FADED|REMOVED|ROLLING|BUFFED"
        text style
        text surface
        jsonb train_meta
        float rating_avg
        int rating_count
        boolean exif_stripped
        boolean panorama_confirmed
        boolean anonymous_upload
        boolean comments_disabled
        timestamptz created_at
    }

    TAGS {
        text id PK
        text slug UK
        text tag_type "STYLE|SURFACE|FREE"
    }

    ARTWORK_TAGS {
        text artwork_id PK,FK
        text tag_id PK,FK
    }

    RATINGS {
        text user_id PK,FK
        text artwork_id PK,FK
        int score "1..5"
        date created_at
    }

    COMMENTS {
        text id PK
        text artwork_id FK
        text user_id FK
        text parent_comment_id FK "nullable"
        text content
        timestamptz created_at
    }

    STATUS_REQUESTS {
        text id PK
        text artwork_id FK
        text requester_id FK
        text proposed_status
        text reason
        text state "PENDING|APPROVED|REJECTED"
        timestamptz created_at
    }

    SAVED_ARTWORKS {
        text user_id PK,FK
        text artwork_id PK,FK
        text list_name
        timestamptz created_at
    }

    CONVERSATIONS {
        text id PK
        timestamptz created_at
    }

    CONVERSATION_PARTICIPANTS {
        text conversation_id PK,FK
        text user_id PK,FK
        boolean is_muted
    }

    MESSAGES {
        text id PK
        text conversation_id FK
        text sender_id FK
        text body
        text shared_artwork_id FK "nullable"
        timestamptz read_at
        timestamptz created_at
    }

    USER_BLOCKS {
        text blocker_id PK,FK
        text blocked_id PK,FK
        timestamptz created_at
    }

    USER_MUTES {
        text muter_id PK,FK
        text muted_id PK,FK
        timestamptz created_at
    }

    REPORTS {
        text id PK
        text target_type "ARTWORK|USER"
        text artwork_id FK "nullable"
        text reported_user_id FK "nullable"
        text reporter_id FK
        text reason
        text details
        text status "OPEN|REVIEWED|RESOLVED"
        timestamptz created_at
    }

    USERS ||--o| ARTISTS : "verknüpft optional"
    USERS ||--o{ ARTWORKS : "lädt hoch"
    ARTISTS ||--o{ ARTWORKS : "erschafft"
    SPOTS ||--o{ ARTWORKS : "trägt Wand-Historie"
    TRANSIT_LINES ||--o{ ARTWORKS : "trägt Zug-Sichtungen"

    ARTWORKS ||--o{ ARTWORK_TAGS : "hat"
    TAGS ||--o{ ARTWORK_TAGS : "kategorisiert"
    USERS ||--o{ RATINGS : "bewertet"
    ARTWORKS ||--o{ RATINGS : "erhält"
    USERS ||--o{ COMMENTS : "schreibt"
    ARTWORKS ||--o{ COMMENTS : "enthält"
    COMMENTS ||--o{ COMMENTS : "antwortet auf"
    ARTWORKS ||--o{ STATUS_REQUESTS : "hat Änderungsvorschläge"
    USERS ||--o{ STATUS_REQUESTS : "beantragt"

    USERS ||--o{ SAVED_ARTWORKS : "speichert in Liste"
    ARTWORKS ||--o{ SAVED_ARTWORKS : "gespeichert"

    CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : "umfasst"
    USERS ||--o{ CONVERSATION_PARTICIPANTS : "nimmt teil"
    CONVERSATIONS ||--o{ MESSAGES : "enthält"
    USERS ||--o{ MESSAGES : "sendet"
    ARTWORKS ||--o{ MESSAGES : "geteilt als Vorschau"

    USERS ||--o{ USER_BLOCKS : "blockiert"
    USERS ||--o{ USER_MUTES : "schaltet stumm"
    USERS ||--o{ REPORTS : "meldet"
    ARTWORKS ||--o{ REPORTS : "wird gemeldet"
```

### Wichtige Datenbank-Indizes (PostgreSQL / PostGIS)
- `CREATE INDEX idx_spots_location_gist ON spots USING GIST (location);` — schnelle 15 m-Umkreissuche (`ST_DWithin`) & Bounding-Box-Filter.
- `CREATE INDEX idx_artworks_spot_captured ON artworks (spot_id, captured_at DESC);` — sofortige Wand-Chronologie.
- `CREATE INDEX idx_artworks_transit_captured ON artworks (transit_line_id, captured_at DESC);` — sofortige Zug-Galerie pro Linie.
- `PRIMARY KEY (user_id, artwork_id)` auf `ratings` und `saved_artworks` — verhindert Mehrfachbewertungen und doppelte Einträge.
- `CHECK ((spot_id IS NOT NULL) <> (transit_line_id IS NOT NULL))` — jedes Werk gehört eindeutig entweder zu einer Wand oder zu einer ÖPNV-Linie.

---

## 4. OpenAPI-Spezifikation (Übersicht)

Die vollständige **OpenAPI 3.1.0 YAML-Spezifikation** inklusive aller Request-/Response-Schemas liegt unter [openapi.yaml](file:///Users/pabloloffler/.gemini/antigravity/scratch/spraymap/docs/openapi.yaml).

### Endpunkt-Matrix (synchron mit [server.js](file:///Users/pabloloffler/.gemini/antigravity/scratch/spraymap/server.js))

| Methode | Pfad | Beschreibung | Wichtige Statuscodes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/bootstrap` | Lädt den kompletten anonymisierten Client-Zustand + Facetten | `200` |
| `GET` | `/api/spots/nearby` | 15 m-Spot-Matching per Haversine / PostGIS `ST_DWithin` | `200`, `400` |
| `GET` | `/api/search` | Multi-Index-Suche (Profile, Linien, Shops, Kategorien, Werke) | `200` |
| `POST` | `/api/artworks` | Upload (Wand oder ÖPNV-Linie), Magic-Byte-Check, EXIF-Strip, § 59 UrhG | `201`, `400` |
| `PATCH` | `/api/artworks/{artworkId}/status` | Status ändern (Uploader sofort `200`, Dritte als `PENDING` `202`) | `200`, `202`, `404` |
| `POST` | `/api/status-requests/{requestId}/resolve` | Uploader gibt Status-Vorschlag frei (`APPROVE`) oder lehnt ab (`REJECT`) | `200`, `403`, `404` |
| `POST` | `/api/artworks/{artworkId}/rate` | 1–5-Sterne-Bewertung (Upsert) & Neuberechnung `rating_avg` | `200`, `400`, `404` |
| `POST` | `/api/artworks/{artworkId}/comments` | Kommentar / Antwort (prüft `comments_disabled` & Blockierung) | `201`, `400`, `403` |
| `POST` | `/api/saves/toggle` | Werk in Merkliste speichern, verschieben oder entfernen | `200`, `400` |
| `POST` | `/api/messages` | Private Nachricht oder geteilte Werk-Vorschau (prüft Block & `allow_dms`) | `201`, `400`, `403` |
| `POST` | `/api/conversations/read` | Ungelesene Nachrichten einer Konversation als gelesen markieren | `200` |
| `POST` | `/api/conversations/mute` | Einzelnen Chat stummschalten / aktivieren | `200` |
| `POST` | `/api/conversations/delete` | Einzelnen Chat inklusive Nachrichten entfernen | `200` |
| `POST` | `/api/safety/block` & `/unblock` | Beidseitige Blockierung setzen oder aufheben | `200`, `400` |
| `POST` | `/api/safety/mute` & `/unmute` | Nutzer still stummschalten oder entstummen | `200`, `400` |
| `PATCH` | `/api/users/privacy` | DM-Empfang steuern (`ALL` oder `NONE`) | `200`, `404` |
| `POST` | `/api/reports` | DSA-Meldung für Beitrag (`ARTWORK`) oder Nutzer (`USER`) | `201` |
| `POST` | `/api/reset` | Setzt den lokalen Prototyp-Datenbestand auf die Seed-Daten zurück | `200` |

---

## 5. UML-Sequenzdiagramme

### 5.1 Upload eines Graffiti-Fotos mit 15 m Spot-Matching & Wand-Historie

```mermaid
sequenceDiagram
    actor U as Nutzer (Spotter)
    participant FE as Web-App / Karte
    participant API as SPRAYMAP API
    participant DB as Datenbank (PostGIS)
    participant IMG as Media-Pipeline (S3 / Disk)

    U->>FE: Wählt Foto & setzt Punkt auf Karte
    FE->>API: GET /api/spots/nearby?lat=...&lng=...&radius=15
    API->>DB: Umkreissuche ST_DWithin / Haversine (<= 15 m)
    DB-->>API: Trefferliste inkl. aktuellem Werk
    API-->>FE: 200 OK (matches)

    alt Bestehende Wand im 15 m Radius gefunden
        FE-->>U: Schlägt bestehende Wand-Historie vor
        U->>FE: Bestätigt Anhängen + Vorgänger als Übermalt markieren
    else Neue Wand
        U->>FE: Gibt Adresse, Style, Titel & § 59 UrhG Bestätigung ein
    end

    U->>FE: Klickt Veröffentlichen
    FE->>API: POST /api/artworks (Bild, Koordinaten / spot_id, Metadaten)
    API->>API: Magic-Byte-Validierung & § 59 UrhG Prüfung
    API->>IMG: EXIF entfernen & Bild / WebP-Varianten speichern
    IMG-->>API: Bild-URLs

    alt Neuer Spot
        API->>DB: INSERT spots
    else Bestehender Spot + mark_previous_overpainted
        API->>DB: UPDATE artworks SET status = OVERPAINTED WHERE spot_id = ...
    end

    API->>DB: INSERT artworks (status = ACTIVE)
    DB-->>API: Gespeichertes Werk
    API-->>FE: 201 Created (artwork, spot, state)
    FE-->>U: Karte zentriert Spot & öffnet aktualisierte Wand-Historie
```

### 5.2 Zweistufige Statusänderung mit Uploader-Freigabe

```mermaid
sequenceDiagram
    actor C as Community-Nutzer
    actor O as Ursprünglicher Uploader
    participant FE as Web-App
    participant API as SPRAYMAP API
    participant DB as Datenbank

    C->>FE: Klickt Status ändern (z. B. Übermalt)
    FE-->>C: Zeigt Bestätigungsdialog mit Begründungsfeld
    C->>FE: Bestätigt Vorschlag
    FE->>API: PATCH /api/artworks/{id}/status (user_id=C, status=OVERPAINTED)
    API->>DB: Prüft uploader_id des Werks

    alt Nutzer ist ursprünglicher Uploader
        API->>DB: UPDATE artworks SET status = OVERPAINTED
        API-->>FE: 200 OK (pending_approval = false)
    else Nutzer ist Dritter
        API->>DB: INSERT status_requests (state = PENDING)
        API-->>FE: 202 Accepted (pending_approval = true)
        FE-->>C: Hinweis: Wartet auf Freigabe durch Uploader
    end

    O->>FE: Öffnet Mitteilungen / Freigabe-Banner
    O->>FE: Klickt Bestätigen (APPROVE) oder Ablehnen (REJECT)
    FE->>API: POST /api/status-requests/{reqId}/resolve (action)
    API->>DB: Verifiziert uploader_id == O
    alt APPROVE
        API->>DB: UPDATE status_requests = APPROVED & UPDATE artworks.status
    else REJECT
        API->>DB: UPDATE status_requests = REJECTED (Werkstatus bleibt unverändert)
    end
    API-->>FE: 200 OK (aktualisierter Zustand)
```

### 5.3 Live-Laden von S- & U-Bahn-Linien (Mirror-Racing, Deduplizierung & Cache)

```mermaid
sequenceDiagram
    actor U as Nutzer
    participant FE as MapLibre Web-App
    participant LS as Browser localStorage
    participant M1 as Overpass Mirror 1 (overpass-api.de)
    participant M2 as Overpass Mirror 2 (kumi.systems)
    participant M3 as Overpass Mirror 3 (mail.ru)

    U->>FE: Öffnet Karte oder springt zu Stadt (Zoom >= 9.2)
    FE->>LS: Prüft Grid-Zelle im 7-Tage-Cache
    alt Zelle bereits im Cache
        LS-->>FE: Vereinfachte Linien-Geometrien (0 ms)
        FE->>FE: Rendert GeoJSON-Layer sofort
    else Cache-Miss
        FE->>FE: Zeigt sofort Built-in-Seed-Linien (falls vorhanden)
        par Paralleles Mirror-Racing (Promise.any)
            FE->>M1: POST Overpass Query (geklemmte Center-BBox)
        and
            FE->>M2: POST Overpass Query (geklemmte Center-BBox)
        and
            FE->>M3: POST Overpass Query (geklemmte Center-BBox)
        end
        M2-->>FE: 200 OK (schnellste Antwort mit JSON)
        FE->>M1: AbortController.abort()
        FE->>M3: AbortController.abort()
        FE->>FE: Filtert Plattformen/Stops, behält längste Einzelrichtung pro (Region, Linie), vereinfacht Koordinaten
        FE->>FE: Unterdrückt grobe Seed-Linien (keine Doppellinien)
        FE->>LS: Speichert kompakten Cache
        FE-->>U: Zeichnet exakte S-/U-Bahn-Strecken (sichtbar bis Zoom 8.8)
    end
```

### 5.4 Privates Teilen eines Kunstwerks per Direct Message inkl. Crew-Schutz

```mermaid
sequenceDiagram
    actor S as Absender
    participant FE as Web-App
    participant API as SPRAYMAP API
    participant DB as Datenbank

    S->>FE: Klickt Teilen auf einem Werk & wählt Empfänger
    FE->>API: POST /api/messages (sender_id, recipient_id, shared_artwork_id, body)
    API->>DB: Prüft user_blocks (beidseitig) & recipient.allow_dms

    alt Blockierung aktiv oder allow_dms == NONE
        API-->>FE: 403 Forbidden (Schutzmeldung)
        FE-->>S: Zeigt geschützten Hinweis (Toast)
    else Zulässig
        API->>DB: Findet oder erstellt 1:1 Conversation
        API->>DB: INSERT messages (mit shared_artwork_id)
        DB-->>API: Gespeicherte Nachricht
        API-->>FE: 201 Created (message, conversation_id, state)
        FE-->>S: Öffnet Chat mit klickbarer Werk-Vorschaukarte
    end
```

---

## 6. Architecture Decision Records (ADRs)

### ADR-001: Strikte Trennung von Spot, Artwork, Uploader und Artist
- **Status:** Akzeptiert & umgesetzt
- **Kontext:** Eine physische Wand ändert ihr Erscheinungsbild über Jahre hinweg. Zudem fotografieren viele Nutzer Werke fremder Künstler, die keinen eigenen Account besitzen.
- **Entscheidung:** Physischer Ort (`spots`) und Werk (`artworks`) werden als 1:n-Beziehung getrennt; ebenso werden `users` (Uploader) und `artists` (Writer/Crew mit optionalem `linked_user_id`) entkoppelt.
- **Konsequenzen:** Ermöglicht saubere Wand-Chronologien, Vorher/Nachher-Vergleiche und eine klare Profil-Trennung zwischen *Eigene Kunst* und *Fotografierte Fundstücke*. Erfordert beim Upload ein räumliches Matching (15 m).

### ADR-002: Modellierung beweglicher Züge über ÖPNV-Linien statt statischer GPS-Punkte
- **Status:** Akzeptiert & umgesetzt
- **Kontext:** Bemalte S- und U-Bahnen bewegen sich ständig durch das gesamte Netz — ein einzelner GPS-Pin an einem Bahnhof bildet diese Realität nicht sinnvoll ab.
- **Entscheidung:** Train-Artworks verknüpfen sich mit einer `transit_line_id` (plus `train_meta`: Baureihe, Format, Sichtungsort) statt einer `spot_id`. Die Liniengeometrien kommen live aus OpenStreetMap (Overpass API) für alle deutschen Städte.
- **Konsequenzen:** Nutzer klicken einfach eine S- oder U-Bahn-Linie an und sehen alle dort dokumentierten Züge. Erfordert Deduplizierung (Hin-/Rückrichtung sowie Seed-vs.-OSM-Überlagerung).

### ADR-003: MapLibre GL JS + OpenStreetMap-Vektorkarten statt Google Maps
- **Status:** Akzeptiert & umgesetzt
- **Kontext:** Tausende Pins, Cluster und Linien-Overlays sollen performant, kostengünstig und im eigenen dunklen UI-Design gerendert werden.
- **Entscheidung:** Einsatz von MapLibre GL JS (Open Source) mit CARTO Dark Matter / OSM-Vektordaten. Google Maps wird ausschließlich als kostenfreier Deep-Link für die Navigation zu den Graffiti-Shops genutzt.
- **Konsequenzen:** Keine laufenden Google-Maps-SDK-Kosten pro Kartenaufruf, volle Kontrolle über Layer-Styling, Zoom-Interpolation und Cluster-Logik.

### ADR-004: PostgreSQL + PostGIS (und Haversine-Äquivalent im Prototyp)
- **Status:** Akzeptiert (Prototyp: Haversine in Node.js; Zielsystem: PostGIS)
- **Kontext:** Die Plattform benötigt sowohl komplexe relationale Integrität (Chats, Blöcke, Freigaben, Kommentare) als auch präzise räumliche Abfragen (15 m-Radius, Bounding-Box).
- **Entscheidung:** PostgreSQL mit PostGIS (`GEOGRAPHY(Point, 4326)` + GIST-Index) als gemeinsame Wahrheitsquelle; im lokalen Prototyp exakt über Haversine (`distanceMeters`) nachgebildet.
- **Konsequenzen:** Vermeidet eine zweite spezialisierte Geo-Datenbank und hält transaktionale Integrität bei gleichzeitigen Uploads und Statusänderungen.

### ADR-005: Privacy-by-Design, Pseudonymität & Crew-Schutz
- **Status:** Akzeptiert & umgesetzt
- **Kontext:** In der Graffiti-Szene können Konflikte zwischen rivalisierenden Crews sowie rechtliche Risiken auftreten; Klarnamen oder EXIF-Metadaten gefährden Nutzer.
- **Entscheidung:** Öffentliche API-Antworten geben ausschließlich `sanitizeUser()`-Objekte ohne Klarnamen und E-Mail-Adressen zurück. EXIF-Daten werden beim Upload entfernt. Nutzer können anonym hochladen, Kommentare je Werk sperren, DMs global deaktivieren sowie andere Nutzer stummschalten, beidseitig blockieren oder melden.
- **Konsequenzen:** Hohes Sicherheits- und Vertrauensniveau für Künstler. Alle Such-, Kommentar- und DM-Endpunkte müssen Blockierungen konsequent serverseitig durchsetzen.

### ADR-006: Zweistufige Statusänderung mit Uploader-Freigabe
- **Status:** Akzeptiert & umgesetzt
- **Kontext:** Status wie *Übermalt* oder *Gebufft* verändern den sichtbaren Zustand der Karte und könnten versehentlich oder mutwillig falsch gesetzt werden.
- **Entscheidung:** Jede Statusänderung erfordert eine bewusste Dialog-Bestätigung. Ändert ein Dritter den Status, wird statt einer sofortigen Überschreibung eine `StatusRequest` (`PENDING`, HTTP `202`) erzeugt, die erst nach Freigabe durch den ursprünglichen Uploader aktiv wird.
- **Konsequenzen:** Schützt zuverlässig vor Missbrauch und Fehlklicks. Für inaktive Uploader sollte in der Produktion zusätzlich ein Community-Quorum oder Moderator-Override vorgesehen werden.

### ADR-007: Paralleles Overpass-Mirror-Racing & vereinfachter Client-Cache
- **Status:** Akzeptiert & umgesetzt
- **Kontext:** Einzelne öffentliche Overpass-Instanzen sind häufig ausgelastet, und auf breiten Desktop-Monitoren deckt der sichtbare Ausschnitt sehr große Gebiete ab.
- **Entscheidung:** Die Overpass-Abfrage klemmt die Bounding-Box auf einen stabilen Kernbereich um das Kartenzentrum, nutzt eine kompakte Regex-Abfrage, startet alle drei Mirrors parallel via `Promise.any` (mit sofortigem `AbortController`-Abbruch der langsameren Antworten) und speichert leicht vereinfachte Geometrien (~10 m Genauigkeit) 7 Tage im `localStorage`.
- **Konsequenzen:** Drastisch verkürzte Ladezeiten (Sekundenbruchteile bei Cache-Hit, 1–2,5 s beim Erstabruf), stabile Funktion auf großen Monitoren und längere Sichtbarkeit bis Zoom `8.8`. In der Produktion empfiehlt sich ein eigener nächtlicher OSM-Import/Cache im Backend (z. B. PMTiles / PostGIS), um vollständig unabhängig von öffentlichen Overpass-Limits zu werden.

### ADR-008: Medien-Sicherheitspipeline (Magic-Bytes, EXIF-Stripping, WebP-Derivate)
- **Status:** Akzeptiert (Magic-Bytes im Prototyp umgesetzt; Worker/WebP in Zielarchitektur)
- **Kontext:** Dateiendungen und `Content-Type`-Header lassen sich fälschen; Smartphone-Fotos enthalten oft genaue Zeitstempel, Kameramodelle und GPS-Daten.
- **Entscheidung:** Server prüft die tatsächlichen Datei-Header (Magic Bytes für JPEG/PNG/WebP/GIF). Ein asynchroner Worker (BullMQ + `sharp` im Zielsystem) entfernt sämtliche EXIF/XMP/IPTC-Header und erzeugt drei skalierte WebP-Varianten (`150px` Pin-Thumb, `800px` Feed, `1920px` Lightbox) für die Auslieferung über ein CDN.
- **Konsequenzen:** Schutz vor Schadcode-Uploads, deutlich geringerer mobiler Datenverbrauch und voller Schutz der Metadaten-Privatsphäre.
