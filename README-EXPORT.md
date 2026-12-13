# Study City source export

Main Study City prototype, version 266. This is the actual source including browser-style demo, city engine, source art and scripts, Worker/API, database schema and migrations and tests. It is not the separate Study City Game Lab or an installable browser-store extension package. Hosting identity, account data, credentials, deployment state and live saves are not included.

## Start here
- Open a terminal in this directory, run `python3 -m http.server 8000 --directory public` and open http://localhost:8000 to inspect the web front end. The hosted save endpoint will not work with a static server.
- The bundled app build is `npm run build`. The Worker build produces `dist/server/index.js` and copies public assets to `dist/client`. The local hosting manifest names generic bindings only, not a live project. For another deployment, configure your own bindings (ASSETS and D1 database binding DB) and apply the bundled schema/migrations. Do not point a new deployment at Daniel's live app or data.
- The architecture notes are in `docs/architecture.md`. Native tests use `npm test`; selected browser suites need their documented browser setup. Package-lock.json is included for reproducible dependencies. See the asset folders for their included licences.
