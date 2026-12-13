# Study City V6

Version 6 starts from the V5 Figma screens and browser simulation, with the coded placement playground replacing the city map. Version 5 remains on its own Figma page. The website list now fills the unused setup space: its card grows from 272 to 416 px and its scrolling viewport from 152 to 296 px, while the duration options and Continue button remain visible.

Design: https://www.figma.com/design/md26MJto8HGQEvFpnxnh3H?node-id=4685-11516
Page: Version 6 (4685:11514). Setup screen: 4685:11669; setup panel: 4685:11671.

`public/design-templates.js` contains the native HTML converted from the high-fidelity Figma design contexts. It preserves the original component names and node IDs; the V6 setup layout extends that export. Unchanged screens still reuse their V5 export identifiers. Exact SVG exports live in `public/assets/figma`. `public/app.js` connects the screen flow and browser controls. `public/city.html` retains the city canvas, placement UI and test controls.

Timers follow the V5 prototype test timing: one study minute per second; one break minute per 12 seconds; 60 seconds for away/reminder stages. Figma's Skip ahead controls complete the current stage for testing. Study time and brick earnings continue with the panel open or minimised; leaving a productive website still pauses them. The toolbar toggles the panel. Returning from a break doubles the rate up to 8; the Return button starts the next block with the panel minimised. Editing the city pauses the break. The first setup includes the introductory city step, and restarting returns to setup.

The city remains mounted while switching screens. Study minutes credit bricks, and completing a study block completes the planned buildings. City, settings and edited notes are saved through `/api/save` to D1. Loading finishes before controls accept input. Notes survive reload and saves flush on page exit. Reloading opens the finished-session screen so studying can begin again without an unexpected running timer.

Build: `npm ci` followed by `npm run build`.
Schema: `db/schema.ts`; generated migrations in `drizzle`.

Regression suite: `node tests/audit.cjs` (Playwright from `CODEX_PRIMARY_RUNTIME_NODE_MODULES`; optional `STUDY_CITY_CHROME` and `STUDY_CITY_QA_OUTPUT`). It serves the actual Worker against an isolated SQLite database using the applied D1 migration, drives the UI in Chromium, verifies actual clock progression, captures all screen/variant and browser popup states, and checks visible local assets and their proportions.

Validated setup choices and website normalization; initial city and restart; study pause/earn/completion; early and on-time return, rate cap, expiry and city edit branches; away/warning/recovery at base and bonus rates; tab counting; three terrain/building types, plans, cancellation, construction and full refunds; insufficient funds, reset and infinite bricks; browser closing/reopening all tabs, video/back/forward, bookmark, menus and popups; notes across navigation, delayed restoration and immediate reload; real save round trips, load/save failures and retries, invalid JSON/payload/origin/size/method rejection; viewport scaling. Production read checks confirmed the Worker, asset serving and existing D1 save endpoint.

Known Figma export limitation: `get_motion_context` returns no keyframe data for the prototype's Smart Animate variant transitions. The study earning animation now reads the original unified-clock variant geometry and reaction timings through the Plugin API: the brick pops, squashes and settles, and the actual payout rises and fades over 470 ms after each earned minute. It lives inside the active study panel and respects reduced motion. Other prototype variant transitions still use their exported states and actions without reproduced in-between motion.

V6 layout verification: Figma composition and editable layout inspected, JavaScript syntax and production build checked. Browser QA was unavailable for this change.

## Road terrain on the main site — 4 October 2026
Daniel requested the road-terrain decision be implemented in the actual prototype after it was initially applied only in Game Lab. Road is the fourth terrain choice for the first plot, adjacent land purchases and changes to an empty owned plot. The starting choice is free; new road land follows this site's existing 25-brick land price. Road surfaces draw connecting centre lines and cannot contain buildings. New plans/upgrades require an edge-adjacent owned road; changing the last access road is blocked. Existing saved buildings are retained. The tutorial explains the four choices and includes the road target in the spotlight controls. Client and server save validation accept road terrain. No other Game Lab mechanics were ported.

Validated with road-terrain.cjs (real city actions, persistence validation and restoration), setup-steps.cjs and custom-times.cjs (including SQLite save flow), plus production build and syntax checks. Browser visual QA unavailable.

## Terrain icons in the tutorial — 4 October 2026
Daniel requested the same icons as the terrain selector alongside the Step 3 explanations. Each terrain heading now displays a decorative clone of its existing submenu SVG, retaining its colour. The tutorial keeps its fixed position and the terrain choices remain in the highlighted selector. Syntax, setup-flow checks and build passed; browser visual QA unavailable.

## Grass first in the terrain tutorial — 4 October 2026
Daniel replaced the four terrain descriptions and icon list with one explanation: ‘The type of terrain determines which buildings you can build on it.’ Only the grass selector is highlighted, connected to the fixed tutorial card and available during Step 3. Other choices remain dimmed; normal terrain selection outside this lesson is unchanged. This prepares the intended house-with-an-adjacent-road tutorial. This change does not add later tutorial steps or define new terrain/building restrictions. Setup-flow checks and production build passed; browser visual QA unavailable.

## Current building assets integrated — 5 October 2026
Daniel chose to test the current assets in the actual Study City placement playground before creating more variants or committing to a 3D workflow. The live asset set is 24 V7 SVGs and the three V8 forest commercial oak lodges. No city is prebuilt and existing saved cities are retained.

The building picker and canvas resolve artwork by terrain, category and level. Forest terrain remains forest after construction. Planned projects use translucent previews. Level 1 occupies one plot, level 2 a horizontal 2 × 1 footprint and level 3 a 2 × 2 footprint. Upgrades require owned empty matching terrain, reserve the complete footprint and require a road along the perimeter. Existing 40/80 city-point unlocks and prices are retained. Infinite bricks temporarily enables all three levels; Finish builds (test) completes queued work. Cancellation, demolition, terrain edits, selection, scoring and save validation account for the complete footprint.

All 27 assets were exercised with the real canvas renderer in nine terrain/level scenes, including tall buildings and water piers. Automated checks cover footprint growth, collisions, road protection, forest retention, refund/cancel, save/reload and an empty reset. Existing onboarding, custom-time and SQLite persistence checks pass. Browser UI QA was unavailable; canvas captures are renderer evidence, not browser screenshots or participant testing. Four road-facing orientations and more visual variants remain deferred.

## Forest plot variants — 5 October 2026
Four editable Figma variants, exported intact as 88 × 100 SVG tree overlays: Woodland pair, Pine cluster, Mixed grove, Young clearing. Native components: 4776:29985, 4776:30001, 4776:30024, 4776:30047; family: 4776:30070; review: 4776:30071, on City assets · Versions 2–8. Existing tree/wood variables supply the palette. Ground origin is (44, 78), matching the solid green plot surface.

The renderer hashes plot coordinates to scatter all four designs stably across forest terrain; no save schema changes or random changes on redraw. Each SVG has its own cached alpha mask for obstruction fading. Tree-fade renderer checks cover all four assets, stable reload layout, fading/reversal, selection, transparent margins and reduced motion. Figma composition and native canvas scene were visually inspected; browser QA unavailable.

Forest silhouette revision: three variants now use only pines and slender birches. Woodland pair keeps one oak, paired with a pine. Components and stable map placement are preserved.
