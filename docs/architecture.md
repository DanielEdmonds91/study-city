# Study City code boundaries

The application is a vanilla JavaScript page with an embedded canvas city. Script tags load controller factories before their coordinator. Controllers receive state and callbacks explicitly; they do not import another controller's private state.

| File | Responsibility |
| --- | --- |
| `public/app.js` | Create controllers, route screens, dispatch input and connect iframe messages. |
| `public/app-state.js` | Initial application state, screen keys and duration validation. |
| `public/app-view.js` | Render the Figma templates and update visible counters and status. Own the current panel element. |
| `public/setup-controls.js` | Website entry, duration choices, validation and the two setup steps. |
| `public/city-tutorial.js` | Tutorial progression, guide overlay, highlighted actions and dismissal. |
| `public/browser-navigation.js` | Simulated tabs, browser controls, history, popups and productive-site detection. |
| `public/study-session.js` | Study/break timers, earnings and session actions. Own the timer carry. |
| `public/save-controller.js` | Save payloads, restoration, load errors, debounced serial writes and reset ordering. Own loading and write-queue flags. |
| `public/city.html` | City markup and styles; no inline game implementation. |
| `public/city.js` | Connect city controllers, own UI and camera state, compose the map drawing and expose `window.studyCity`. |
| `public/city-construction.js` | Buy land, plan buildings, upgrade, cancel, demolish, calculate prices/points and complete road-connected plans. Read the current model through `getState`; notify UI effects through callbacks. |
| `public/city-road-renderer.js` | Draw road surfaces, lane markings, four-lane bends and sidewalks. |
| `public/city-pier-renderer.js` | Build/cache continuous pier geometry and draw exposed edges, piles and surfaces. |
| `public/city-controls.js` | Pointer gestures, wheel, context menu, radial tools and canvas keyboard input. Read/write interaction fields through the engine's explicit adapter and invoke commands through callbacks. |
| `public/city-rules.js`, `public/city-map.js` | Building rules, road access, footprints, terrain and save migration. Shared with server validation where required. |

## Tutorial handoff

The guide's Continue action sets `cityIntroComplete` and redraws the current city. It does not route to setup. The separate city panel button routes to website setup. Saves retain the existing `cityIntroAwaitingContinue` field so reloading keeps the player in the city before that second click. Existing save schema, maps, assets, construction costs and refunds are unchanged.

## Verification

Run `npm test` for native controller, rules, SQLite/API and canvas integration suites. The shared source loader resolves the actual script tags, so tests use the same controller files and order as the pages. Tutorial tests exercise real city rules and save/reload; controller tests check rendering callbacks, productive-site navigation, failed loading, writes during an in-flight save and reset ordering. Map tests exercise actual pointer handlers and native canvas rendering.

`tests/audit.cjs` and `tests/reset.cjs` require browser infrastructure and `STUDY_CITY_CHROME`. Native suites do not claim to test browser event propagation or layout. Run browser QA through the supported Sites preview workflow when that infrastructure is available.

## Construction and drawing boundaries

Construction commands have no DOM or canvas dependency. The city coordinator supplies the current saved model and callbacks for selection changes, terrain-edit dismissal, upgrade-preview dismissal and UI refresh. Reading the current model through a getter keeps commands attached to the active city after reset or restore.

Both study-completion paths call the same `completePlans` operation. It commits only plans with road access, preserves variants and paid-brick accounting, releases replacement surplus and increments the completed-block count once. The prototype animation separately awards its existing 75 bricks.

Road and pier renderers read the current model and draw through the supplied canvas context. The pier renderer owns its geometry cache. The coordinator retains the camera, sprite drawing, selection UI and final scene composition. Generated Figma templates and asset registries should remain generated data rather than being edited as controller code.
