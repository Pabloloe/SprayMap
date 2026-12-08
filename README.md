# SPRAYMAP v2.0

Geobasiertes Street-Art-Archiv mit Wand-Historie, europaweiten S- & U-Bahn-Linien, echten Graffiti-Shops und anonymer Community — aufgebaut für **All-in-One Hosting auf Netlify** (Netlify Functions + Netlify Database Postgres + Netlify Blobs + Edge CDN).

## Architektur & was wo liegt

| Komponente | Speicherort in Produktion | Zweck |
| :--- | :--- | :--- |
| **Quellcode & Statische Assets** | **GitHub / GitLab** → Netlify CDN | Frontend (`public/`), API (`netlify/functions/api.mts` + `src/server/`), SQL-Migrationen (`netlify/database/migrations/`), 46 vorgeladene ÖPNV-Netze (`public/data/transit/`) |
| **Nutzer, Spots, Werke, Chats** | **Netlify Database** (PostgreSQL) | Vollständig verwaltetes Postgres via `@netlify/database` (`NETLIFY_DB_URL`), Migrationen werden bei jedem Deploy automatisch angewendet |
| **Hochgeladene Fotos** | **Netlify Blobs** (EU `eu-central-1`) | Kontext-isolierte Blob-Stores (`spraymap-media-prod` / `spraymap-media-preview`), alle Bilder doppelt von EXIF-/GPS-Daten befreit |
| **Geheimnisse** | **Netlify Environment Variables** | `SESSION_SECRET` (niemals in Git committen!) |

## Lokal starten

```bash
npm install
npm start
# -> http://localhost:3456
```

- Ohne lokale Postgres-Datenbank startet `npm start` automatisch mit einem sauberen lokalen Entwicklungs-Adapter (`data/local-dev-db.json` + `data/local-uploads/`, beide in `.gitignore`).
- Mit der Netlify CLI (`npm install -g netlify-cli`) lässt sich die komplette Netlify-Umgebung inklusive lokalem PostgreSQL testen:
  ```bash
  netlify dev
  netlify database migrations apply
  ```

## Hosting auf Netlify über GitHub (Schritt für Schritt)

1. **GitHub-Repository anlegen** (privat oder öffentlich) und diesen Ordner pushen:
   ```bash
   git remote add origin https://github.com/<DEIN-NAME>/spraymap.git
   git push -u origin main
   ```
2. **Auf Netlify verbinden:**
   - Öffne [app.netlify.com](https://app.netlify.com) → **Add new project → Import an existing project → GitHub** → wähle dein Repo `spraymap`.
   - Build-Einstellungen werden automatisch aus `netlify.toml` übernommen (`publish = "public"`, Functions aus `netlify/functions/`).
3. **Umgebungsvariable setzen (wichtig für sichere Sessions):**
   - Unter **Project configuration → Environment variables** füge hinzu (Scope: **Functions**, als Secret markieren):
     - `SESSION_SECRET`: langer Zufallswert (erzeugen mit `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
4. **Automatisches Datenbank- & Blob-Provisioning:**
   - Durch `@netlify/database` in `package.json` provisioniert Netlify beim Deploy automatisch die PostgreSQL-Datenbank und führt die Migrationen in `netlify/database/migrations/` aus (inkl. der 14 verifizierten deutschen Graffiti-Shops).
   - Hinweis: Netlify Database ist auf Credit-basierten Netlify-Plänen verfügbar.
5. **Vor dem öffentlichen Start:**
   - Trage im Impressum ([public/app.js](public/app.js) in `renderLegalTab`) deine echten Betreiberangaben gemäß § 5 DDG ein.

## ÖPNV-Netze aktualisieren

Alle 18 deutschen Städte + europäischen Hauptstädte liegen bereits lokal in `public/data/transit/` (Auslieferung direkt über das Netlify Edge CDN). Zum Aktualisieren:

```bash
npm run transit:sync
```

## Dokumentation

- Produkt- & Architekturdokumentation (PRD, C4, ERD, Sequenzdiagramme, ADRs): `docs/ARCHITECTURE_AND_PRD.md`
- OpenAPI 3.1 Spezifikation: `docs/openapi.yaml`
