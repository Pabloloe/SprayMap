# SPRAYMAP v2.0

Geobasiertes Street-Art-Archiv mit Wand-Historie, europaweiten S- & U-Bahn-Linien, echten Graffiti-Shops und anonymer Community — aufgebaut für **Netlify + Neon Serverless PostgreSQL** (Netlify Functions + Netlify Blobs + Edge CDN + Neon Postgres).

## Architektur & was wo liegt

| Komponente | Speicherort in Produktion | Zweck |
| :--- | :--- | :--- |
| **Quellcode & Statische Assets** | **GitHub** → Netlify CDN | Frontend (`public/`), API (`netlify/functions/api.mts` + `src/server/`), SQL-Migrationen (`migrations/`), 46 vorgeladene ÖPNV-Netze (`public/data/transit/`) |
| **Nutzer, Spots, Werke, Chats** | **Neon PostgreSQL** (`DATABASE_URL` pooled) | Serverless-Treiber `@neondatabase/serverless` (HTTP für Queries, WebSocket-Pool für Transaktionen); Schema-Migrationen über `DATABASE_URL_UNPOOLED` (`npm run db:migrate`) |
| **Hochgeladene Fotos** | **Netlify Blobs** (EU `eu-central-1`) | Kontext-isolierte Blob-Stores (`spraymap-media-prod` / `spraymap-media-preview`), alle Bilder doppelt von EXIF-/GPS-Daten befreit |
| **Geheimnisse** | **Netlify Environment Variables / `.env.local`** | `SESSION_SECRET` & `DATABASE_URL` (beide Dateien `.env*` & `.neon` sind gitignored) |

## Lokal starten & Neon-Migrationen

```bash
npm install
neon deploy            # schreibt DATABASE_URL & DATABASE_URL_UNPOOLED nach .env.local
npm run db:migrate     # wendet migrations/*.sql über DATABASE_URL_UNPOOLED an
npm start              # -> http://localhost:3456
```

- Ohne gesetzte `DATABASE_URL` startet `npm start` automatisch mit einem sauberen lokalen Entwicklungs-Adapter (`data/local-dev-db.json` + `data/local-uploads/`, beide in `.gitignore`).

## Hosting auf Netlify (Schritt für Schritt)

1. **GitHub-Repository** pushen (`main` Branch).
2. **Netlify-Projekt verbinden:** Build-Einstellungen werden automatisch aus `netlify.toml` übernommen (`publish = "public"`, Functions aus `netlify/functions/`).
3. **Umgebungsvariablen in Netlify setzen** (*Project configuration → Environment variables*):
   - `SESSION_SECRET`: langer Zufallswert
   - `DATABASE_URL`: Pooled Neon Connection String (derselbe wie in `.env.local`)
4. **Vor dem öffentlichen Start:**
   - Trage im Impressum ([public/app.js](public/app.js) in `renderLegalTab`) deine echten Betreiberangaben gemäß § 5 DDG ein.

## ÖPNV-Netze aktualisieren

Alle 18 deutschen Städte + 28 europäischen Hauptstädte mit Schienen-ÖPNV liegen bereits lokal in `public/data/transit/` (Auslieferung direkt über das Netlify Edge CDN). Zum Aktualisieren:

```bash
npm run transit:sync
```

## Dokumentation

- Produkt- & Architekturdokumentation (PRD, C4, ERD, Sequenzdiagramme, ADRs): `docs/ARCHITECTURE_AND_PRD.md`
- OpenAPI 3.1 Spezifikation: `docs/openapi.yaml`
