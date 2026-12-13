# Study City

2026 Capstone project (DESN711) by Daniel Edmonds. Study City is a browser-based focus timer simulation and isometric canvas city builder (source export, prototype version 266) where study sessions earn bricks used to purchase land, plan roads and buildings, and grow a persistent city.

> **Scope note:** This repository contains the main Study City prototype source (web front end, city engine, artwork and generation scripts, exhibition film page, Worker/API save endpoint, Drizzle SQLite/D1 schema and migrations, and test suites). Hosting identity, account data, credentials, deployment state, and live saves are excluded. It does not include the separate Study City Game Lab or an installable browser-store extension package.

## Live Demo

- **Interactive Prototype:** https://danieledmonds91.github.io/study-city/
- **Exhibition Film:** https://danieledmonds91.github.io/study-city/film.html

When served on GitHub Pages or any static HTTP server, Study City automatically saves your progress in your browser's `localStorage`.

## Repository Structure

- `public/` — Vanilla JS web application (`index.html`, `city.html`, `film.html`), controller modules, stylesheets, SVG/PNG/font assets, and the exhibition film (`public/assets/film/`)
- `server/` — Worker fetch handler (`/api/save`) and save payload validation
- `db/` — Drizzle SQLite schema (`schema.ts`) and city save persistence helpers (`store.js`)
- `drizzle/` — Generated SQLite/D1 SQL migrations and snapshot metadata
- `scripts/` — Artwork and landscape generation utilities
- `docs/` — Architecture boundaries ([`docs/architecture.md`](docs/architecture.md)) and version history ([`docs/version-history.md`](docs/version-history.md))
- `design/` — Figma design export notes and prototype mechanics ([`design/README.md`](design/README.md))
- `tests/` — Native test suites (`tests/run.cjs`) and browser QA suites (`audit.cjs`, `reset.cjs`, `return-reminder-browser.cjs`)
- `build.mjs` — Worker and static client bundle script
- `README-EXPORT.md` — Original export notes

## Getting Started

### Static Front-End Preview

To inspect the web front end locally without a Worker backend:

```bash
python3 -m http.server 8000 --directory public
```

Open `http://localhost:8000` for the interactive prototype, or `http://localhost:8000/film.html` for the exhibition film. When `/api/save` is unavailable on a static server, progress automatically falls back to browser `localStorage`.

### Build

Install dependencies and build the Worker and client bundle:

```bash
npm ci
npm run build
```

This runs `node build.mjs`, outputting the bundled Worker to `dist/server/index.js`, static client assets to `dist/client/`, and hosting/migration metadata to `dist/.openai/`.

For your own deployment, configure your own `ASSETS` and D1 `DB` bindings and apply the migrations in `drizzle/` (you can regenerate migrations with `npm run db:generate`). Do not point a new deployment at Daniel's live app or data.

## Persistence & Security

- **Per-browser save isolation:** Hosted `/api/save` deployments isolate each visitor's city save using a per-browser session token (`X-Study-City-Session` header or `study_city_session` cookie) so concurrent visitors do not overwrite one another.
- **Study notes sanitization:** Both the client and Worker sanitize study notes HTML against a strict formatting allowlist (`b`, `strong`, `i`, `em`, `u`, `br`, `p`, `div`, `span`, `ul`, `ol`, `li`) to prevent stored XSS.

## Testing

- **Native suites:** Run all 72 controller, rules, SQLite/API, security, and canvas integration suites out of the box with:

  ```bash
  npm ci
  npm test
  ```

  This executes `node tests/run.cjs`. GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs `npm ci`, `npm test`, and `npm run build` automatically on pushes to `main` and pull requests.
- **Browser QA suites:** `tests/audit.cjs`, `tests/reset.cjs`, and `tests/return-reminder-browser.cjs` require a configured Chromium/Playwright environment (`STUDY_CITY_CHROME`). See [`docs/architecture.md`](docs/architecture.md) and [`design/README.md`](design/README.md) for details.

## Asset Licenses

Third-party font and asset licenses are included alongside the assets in `public/assets/` (such as [`public/assets/Roboto-LICENSE`](public/assets/Roboto-LICENSE) and [`public/assets/space-grotesk-OFL.txt`](public/assets/space-grotesk-OFL.txt)).
