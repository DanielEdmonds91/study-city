# Study City version history

## Camera navigation on the existing map

5 October 2026. Daniel requested zooming and panning before importing the larger fixed map. This change reuses existing assets and retains the current 8 by 8 map and purchase flow.

Rollback checkpoint: deployed Sites version 72.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_eda13a6118f48191ba6842ce0b8475fe
- Source commit: 69a020ee4e2024aa0d793b954ef27e75349b552f
- The checkpoint includes fading obstructing buildings and removal of Planned labels.
- To roll back, deploy that saved version with its existing archive. Do not recreate or overwrite it.

New behavior: drag to pan, wheel or pinch to zoom, trackpad diagonal scrolling and Shift scrolling to pan, plus minus and Centre controls. Clicks still select plots; a completed drag does not select a plot. Zoom anchors under the cursor. Camera position survives redraws and city actions. The guided onboarding keeps its fixed camera and hides navigation controls. Existing artwork and saved game format are unchanged.

Topography was deferred by Daniel because elevation would complicate roads. The proposed larger fixed terrain map and bulk land purchase remain separate future changes.

## Scroll zoom performance fix

5 October 2026. Daniel reported that scroll zoom was very laggy after navigation was introduced. The previous code repainted the entire city for every wheel event, drawing the detailed SVG assets repeatedly. This change schedules camera and hover redraws once per animation frame and shares that scheduler with building fades. Repeated camera input is combined while retaining every movement and zoom delta. Artwork is cached in offscreen canvases at the maximum zoom resolution; saved assets remain unchanged.

Rollback checkpoint: deployed Sites version 73.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_4b2647ba19c88191b668eae1153ad3c1
- Source commit: 5784cfdcb1f2f42964c6bffc305d59c43e20d5fd
- Redeploy this saved version to restore the initial navigation implementation.

Native renderer and event tests verify frame coalescing, retained zoom input, cursor anchoring, cached artwork reuse, hit testing and building fades. Browser frame-rate improvement requires confirmation on Daniel's device.

## Fixed map and reveal onboarding

5 October 2026. Daniel asked to put the Figma landscape into the actual site: buying land reveals its existing terrain, and onboarding must match.

The map exactly follows Figma node 4771:12287: 16 × 16 plots, with 98 grass, 87 forest and 71 water plots. Unowned plots hide their terrain. A purchased plot reveals its preset terrain and opens its building choices. Natural terrain cannot be chosen or changed. Roads are added to owned empty plots, and can be removed only while buildings retain road access. The start is a free grass plot with no prebuilt buildings. The tutorial keeps the 80-brick gift and six-click path: bricks explanation, select the grass plot, plan a house, select a neighbour, buy/reveal it, add a road. Dimming, one target highlight, connecting line and the fixed side tutorial card remain.

The old adjacency scoring is removed in accordance with Daniel's earlier decision; completed buildings provide base points only. Existing building prices and unlock thresholds remain. Navigation opens around owned plots and Centre returns there; zooming out and panning explore the full map. Bulk purchasing and elevation remain deferred.

Rollback checkpoint: deployed Sites version 74.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_d674101bcf24819186721e3190a40b9f
- Source commit: eff693def28b990fd6c3092675547d939487f327
- Existing 8 × 8 saves migrate to the central area of the larger map, preserving owned terrain, buildings, footprints, pending merges, bricks and settings. Newly explored plots use the fixed landscape.
- New-map saves use a separate database key. The old save remains untouched, so redeploying version 74 also returns to its old city save. Progress made on the new map belongs to the new save.
- Native canvas, click-flow, shared-rule and SQLite/Worker tests cover map reveal, tutorial, migration, save validation, roads, all assets, upgrades, merges, navigation, zoom batching and fades. Browser verification remains unavailable.

## Reveal land without displaying the hidden map

5 October 2026. Daniel disliked version 75 showing the entire map as a grey grid. He wants the original growing-block appearance: nothing beyond bought land except neighbouring purchase markers.

Only owned terrain and edge-adjacent buyable plots are drawn or included in pointer hit testing. The original transparent, dashed purchase marker artwork is restored. Camera bounds now follow the revealed city and its purchase frontier, so panning does not expose the extent of hidden land. The underlying 16 × 16 preset map, revealed terrain, saved city and onboarding flow are unchanged. Every purchase reveals its existing terrain and exposes the next neighbouring markers.

Rollback checkpoint: saved Sites version 75.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_fecd8cccacec81918ba408e34b288342
- Source commit: 22dc2f9f614a0c0fbb2b4b0ca884c715b550e3f1
- Redeploy version 75 to restore the grey hidden-map grid. This change does not migrate or reset saved progress.
- Native canvas checks confirm one starting block, four surrounding purchase markers, transparent and noninteractive hidden land, frontier expansion after purchase, and retained preset terrain. Tutorial, navigation, zoom batching and fade checks pass. Browser verification remains unavailable.

## Drag to buy multiple plots

5 October 2026. Daniel said buying plots individually takes too many clicks. He asked to hold a plus plot and drag, then buy the selected amount if the player has enough bricks.

A primary pointer press on a buyable plus plot starts an isometric rectangular selection. Dragging extends or shrinks the rectangle, including unrevealed land beyond the current frontier. Only unowned plots are counted. A live preview shows the plot count, total cost at 25 bricks each, and release-to-buy or insufficient-bricks feedback. Previewed land remains featureless; preset terrain appears only after purchase.

Releasing inside the canvas buys the entire connected selection in one operation and deducts its full cost once. If the total is unaffordable, nothing is bought or charged. A short click buys one plot directly. Escape, pointer cancellation, loss of capture or releasing outside the canvas cancels; a second touch switches to pinch without buying. Starting on owned land or empty background still pans; middle-button dragging also pans from plus plots. Zoom and Centre stay fixed while selecting. The tutorial retains its guided single-plot purchase and road lesson. The normal map hint explains drag-to-buy. Keyboard plot menus remain available.

Rollback checkpoint: saved Sites version 76.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_4ddeb347ead88191a01de87d9deeb638
- Source commit: 039499df7ff26a89370b4a8800bf8abb98f366c4
- Saved cities and the 16 × 16 preset map remain unchanged in format. Purchases use the existing save notification and persistence flow.
- Actual pointer/canvas tests cover rectangles, count/cost preview, atomic purchases, affordability, saved terrain, existing-owned exclusion, shrinking, cancellation, gesture separation, fixed zoom, tutorial compatibility, duplicate indices and disconnected-selection rejection. Preview text updates only when its value changes, preventing a keyword-emphasis redraw loop. Navigation, tutorial, save/migration, zoom batching and fade checks pass; the build passes. Browser verification remains unavailable.

## More land and clipped drag purchases

5 October 2026. Daniel clarified that the map needs more land to expand into, rather than larger on-screen tiles. He also asked for a drag extending beyond the map to buy the part inside it instead of cancelling.

The fixed landscape grows from 16 × 16 (256 plots) to 32 × 32 (1,024 plots). The original Figma landscape stays unchanged in the central 16 × 16 area, with forest, grass and water continuing around it. Unowned terrain stays invisible; only owned blocks and their adjacent purchase markers appear. Existing 8 × 8 and 16 × 16 saves migrate into the larger map, preserving owned terrain, buildings, footprint references, pending merges, bricks, progress and settings. Tutorial targets now use the map's start plot and dimensions.

Drag endpoints clamp to the nearest in-map row and column. Releasing beyond the map or canvas buys only the rectangular selection inside the map. No outside plots are created or charged; already owned plots are excluded. The full in-map price must still be affordable, otherwise nothing is bought. Escape, pointer cancellation and loss of capture still cancel.

Rollback checkpoint: saved Sites version 77.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_2ba5da13759c81918432f5dae1984604
- Source commit: d3e810643afc3a4e9474eb8ca45e47891d322683
- Expanded cities use a separate save key. The previous 16 × 16 save is untouched, allowing rollback to version 77 with the old city. New expanded-map progress remains separate.
- The bounded save request limit rises to 500,000 characters so a fully populated 1,024-plot city plus the existing maximum notes can save.
- Pointer/canvas tests verify clipping at all four map corners, release outside the canvas, exact purchase count/cost, affordability and no out-of-map cells. Save/Worker tests verify populated-city migration, merged plans, preservation of the old save, full-map persistence and request limits. Tutorial, roads, building assets, upgrades, merges, navigation, zoom batching and fading pass; the build passes. Browser verification remains unavailable.

## Reliable drag release after pointer capture loss

5 October 2026. Daniel supplied a 21.7-second recording because click-and-drag purchases sometimes worked and sometimes did not. Around 13–15 seconds an affordable 64-plot preview disappears while the city stays unchanged. The recording does not expose browser event names, so its exact trigger cannot be proved from pixels alone.

Inspection found a reproducible cancellation path: `lostpointercapture` ran the same cleanup as a cancelled pointer, discarding an affordable selection before a real release could commit it. Capture loss now preserves the active gesture and attempts to reclaim the pointer. Window-level pointer move and release listeners cover events reaching another element in the same frame. A release delivered to both window and canvas commits once because the pointer is removed before purchase. Real pointer cancellation, Escape and window blur cancel without charging. The preview, rectangle price, affordability, clipped map edges, saved city and tutorial are unchanged.

Rollback checkpoint: saved Sites version 78.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_a8537618c14081918a81459b618e51e8
- Source commit: a25c20ce4530ea2032198d4fa02507798859fe68
- The new capture-loss regression fails against version 78 and passes with this change. Native event/canvas checks cover failed recapture, off-canvas move/release, duplicate release delivery, eight consecutive purchases, insufficient bricks, explicit cancellation, all four clipped corners, pinch and tutorial isolation. Navigation, onboarding, zoom batching, foreground fading and the production build pass. Live browser event tracing remains unavailable, so the recording's precise event trigger remains unverified.

## Balanced terrain and a compact island

5 October 2026. Daniel said the map has too much water and asked for one-third grass, one-third forest and one-third water. He wanted forest patches within grass, grass reaching into forest, and a solid oval island surrounded by water instead of the previous long strip. His attached screenshot records the overly uniform borders. Counting the previous 1,024-plot preset found 154 grass, 463 forest and 407 water plots; grass was especially scarce.

The replacement fixed landscape contains 342 grass, 341 forest and 341 water plots, the closest equal split possible across 1,024 tiles. Broad woodland has irregular borders, clearings and grass fingers; separate forest groves sit within the meadow. A compact 43-plot grass island, nine rows by seven columns, is surrounded by water and has no holes. The coastline curves instead of repeating the edge rows from the old 16 × 16 map. The offline design tool and approved fixed rows are retained in source; gameplay remains deterministic.

Existing saved land stays owned. Old empty natural plots receive the new terrain, including previously purchased empty plots, so an explored test city shows the revised layout. Roads, completed buildings, planned buildings and every tile in their larger or merged footprints keep their terrain. Bricks, progress, settings and notes survive. Developed legacy cities may therefore differ slightly from the fresh map's exact proportions. Current saves restore without further terrain changes. The previous expanded map remains available to validate version 2 saves; version 3 writes to a separate save key and leaves the version 79 city untouched for rollback.

Rollback checkpoint: saved Sites version 79.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_026770a317d4819187c7083a3deecc79
- Source commit: da8617718fc7c72976c5b4711016ff18fa3242ca
- Checks verify exact terrain counts, a compact solid island fully surrounded by water, separate forest groves, grass clearings, starter grass, owned land migration, protection of roads and forest/water building footprints, merged plans, old-save validation and Worker persistence with rollback data retained. Bulk buying, clipped releases, drag reliability, six-click onboarding, navigation and zoom batching pass. The production build passes. Native canvas captures were inspected; live browser verification remains unavailable.

## Less water

5 October 2026. After reviewing the equal-thirds map, Daniel said he wanted less water. This supersedes the one-third water target. Applied 25% water as the next test split, with the remaining land shared evenly: 256 water, 384 grass and 384 forest plots. This reduces water by 85 plots from version 80.

The mainland extends into the previous water area while retaining the irregular coast, woodland pockets, grass fingers and clearings. The same compact 43-plot oval island stays solid and surrounded by water. The fixed rows and offline design tool are retained. Terrain remains hidden until purchased; no buildings are prebuilt and the tutorial starter remains grass.

Old empty natural plots receive the revised landscape while purchased land remains owned. Roads and all footprints supporting buildings or plans keep their terrain. Resources, settings, notes and progress survive. Version 3 saves validate against the retained equal-thirds rows before migration to version 4. A separate save key leaves the version 80 city untouched for rollback. Developed older cities may differ slightly from the fresh preset's proportions.

Rollback checkpoint: saved Sites version 80.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_cf00eed82b3881918f0e9a2acc16c442
- Source commit: 8fb3118ce98246fbb15bfffc55dc37cae4071e7a
- Exact-count and geometry checks confirm 25% water, a compact solid island surrounded by water, separate groves, grass clearings and an empty starting city. Existing version 2 and version 3 cities validate and migrate, including fully explored empty maps, occupied forest/water footprints, roads and merged plans. Worker save priority and old-save protection pass. Purchases, drag reliability, clipped edges, six-click onboarding and the production build pass. Native canvas captures were inspected; live browser verification remains unavailable.

## Fade forest trees obscuring a highlighted plot

5 October 2026. Daniel noted that forest trees hide plots behind them in the same way buildings did, and requested the same fading behavior. Bare forest overlays now use the existing foreground fade when their visible pixels overlap the hovered or selected plot. The entire tree overlay fades over 220 ms and returns smoothly; rapid reversals continue from the current opacity. The grass surface, tile outline and ground hit target remain available. The highlighted forest plot keeps its own trees; unrelated and background trees remain visible. Reduced motion switches visibility immediately.

The forest alpha mask uses the same crop as the rendered PNG and is cached once per image. Trees and buildings share the animation scheduler. No terrain, resources, ownership, building assets or save format change.

Rollback checkpoint: saved Sites version 81.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_faf35043b2648191b9ff042056b3bde3
- Source commit: 12c6ea6aa6d3331a00190065ce4e64686cbca45d
- Native canvas/event tests cover actual cropped forest alpha, multiple overlapping trees, midpoint and reversal, selected plots, own/background/unrelated trees, transparent margins, cached masks, reduced motion and unchanged game state. Existing building fading, zoom batching, navigation, tutorial/road and bulk purchase tests pass, as does the production build. Before/after native renderer images were inspected; live browser verification remains unavailable.

## Radial construction tools and bulk building plans

5 October 2026. Daniel requested replacing the building menu with a radial menu activated by right-click near the mouse. Residential, Commercial and Industrial occupy the outer sectors; Road sits in the middle. He wanted click-and-drag bulk placement and explicitly required road drags to stay straight rather than covering a rectangle.

The wheel opens at the cursor and stays anchored so its options can be clicked. The chosen tool then follows the mouse with a small cursor label. A building drag previews a rectangle of eligible owned, empty plots; road terrain, unowned plots and all occupied/reserved footprints are skipped. Each terrain retains its existing building variant and price. Releasing plans the selection in one operation only if the full cost is affordable. The preview shows the count, cost and skipped plots. Escape, pointer cancellation and window blur discard a held preview without spending. A chosen tool stays active for repeated drags; Done or Escape clears it.

Road drags lock to the first grid row or column movement, then remain on that axis even if the mouse moves diagonally. Only eligible owned plots become roads; existing buildings, plans and roads are preserved. Roads remain free, and their side-frontage/junction behavior is unchanged. Buildings are queued plans, with the existing road warning and study completion rule. A preview temporarily omits the natural tree overlays within the selected plots so the planned road or building can be seen.

Right-click suppresses the browser context menu only over the city canvas. A Build button, ordinary empty-plot click and Shift+F10 also open the wheel. The menu is kept inside the canvas. Middle-button drag pans with a tool active; zooming is frozen during a placement drag. Captured and window release paths commit once, including when capture fails. Pinch cancels a held placement before navigating. Selection work reuses an occupied-footprint set and redraws share the existing scheduler.

The tutorial shows the same wheel. Its Residential highlight targets the sector label and the road highlight targets the central Road button. Guided choices still act on one selected plot, keeping the existing six clicks and bricks explanation. Saved cities and rules remain compatible.

Rollback checkpoint: saved Sites version 82.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_560fec9a905c8191ade1b03a1897402b
- Source commit: 0d66a5d130e652aecef3ab99001c1cbce46380bc
- Native renderer/event checks pass for radial choices, cursor label, both road axes, diagonal movement, single-tile placement, mixed terrain costs, atomic affordability, duplicates, skipped footprints, reversals, cancellation, capture failure/loss, repeated and outside-canvas releases, save validation, road/study completion, pinch, edge positioning, keyboard entry, middle pan and tutorial choices. Existing land buying, road rules, upgrades/merges, tree/building fading, map navigation, zoom batching and keyword checks pass. All city and parent scripts parse and the production build passes. Native canvas captures and a wheel geometry drawing were inspected; live browser/CSS verification remains unavailable.

## Selected tool icon and right-click clearing

5 October 2026. Daniel requested an icon following the mouse so the selected construction tool is identifiable, and another right-click to get rid of the selection. Version 83 showed a text cursor label and reopened the wheel when right-clicked with a tool active.

The cursor now carries the same building thumbnail shown in the selected radial sector, or the existing road icon. The badge is 40 × 40 pixels with a 32-pixel image, appears when the tool is selected, follows movement, stays within map edges and hides outside the map. It does not intercept pointer events. Re-entering the map restores it while the tool is active. Right-click with a tool active clears the tool, icon and status, leaving the wheel closed. Right-click also dismisses an open wheel. A later right-click with no selection opens the wheel again. Right-click during a held placement discards the preview and suppresses the release, without spending or placing anything. Escape and Done still clear the tool. The status now advertises right-click to stop.

Rollback checkpoint: saved Sites version 83.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_13993eefe9dc819186143d19f1cca3ff
- Source commit: c08f74b473efac06955458fc9ff8de698ffffeaa
- Native event/renderer checks pass for all four icons, immediate selection visibility, cursor movement, leave/re-entry, matching forest terrain thumbnail, edge containment, right-click clear, subsequent left drag inactivity, menu reopen/dismiss and cancellation of a held placement without state changes. Existing radial building/road behavior, bulk land buying, navigation and tutorial checks pass. The production build passes. Native map captures with the active DOM icon/position composited were inspected; live browser verification remains unavailable.

## Radial demolish tool

5 October 2026. Daniel requested a demolish tool in the radial menu. Added Demolish as a fourth outer sector with a hammer icon; Road remains in the centre. Selecting it shows the hammer beside the cursor. Click a building, plan or road, or drag a rectangle to preview bulk removal. The preview marks the complete affected footprints in red and shows the brick refund before release. Right-click, Escape, pointer cancellation and window blur cancel a held preview without changing the city. Right-click also clears the selected tool, as in version 84.

Removal uses the existing full-refund policy. A completed building refunds its paid bricks; a plan refunds its cost. Pending upgrades and residential merges remove the whole object and refund the originals plus the pending cost once. Touching any part of a level-two or level-three footprint selects the entire building. Owned land remains, and removed roads return to the map's preset natural terrain. Empty natural plots are ignored. Bulk road removal is rejected if it would remove the last road access of a remaining building or plan; buildings and their roads can be removed together when the rest of the city retains access. Demolish is disabled during the guided tutorial and during study construction.

Rollback checkpoint: saved Sites version 84.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_1cf1b55f8fa8819185df30dda2f81e81
- Source commit: 87c29fd1995a19c10bd9b834f5b9ebbc620c8eca
- Native event/renderer checks cover the five-tool menu, cursor and right-click clearing, bulk previews, refunds, whole footprints, pending upgrades and merges, save/reload, protected roads, cancellation and duplicate releases. Existing construction, land buying, residential merges, onboarding, navigation, zoom batching and building/tree fading pass. Native wheel geometry and before/preview/after map captures were inspected. Live browser/CSS verification remains unavailable.

## Upgrade and clear neighbouring buildings in one action

5 October 2026. Daniel requested upgrading a building and demolishing the surrounding buildings in one step, replacing the need to Combine. Upgrade now offers valid expansion directions rather than requiring empty neighbouring land. Level two can expand north, east, south or west across two plots; level three expands a two-plot building into a four-plot square. The player chooses the footprint. Only objects touched by it are cleared; unrelated surrounding buildings remain.

The project controls show the removal count, refund and net brick change before clicking. Hovering or keyboard-focusing a direction previews the new footprint in green and every removed object's full footprint in red. A larger neighbouring building is removed whole, including any tiles outside the chosen expansion. Completed buildings, new plans, pending upgrades and legacy merge plans refund all their paid spending once. The upgrade uses its existing price; neighbour refunds can fund it. Validation and affordability are checked before any clearing or spending, and a repeated click cannot refund twice. Automatic API selection favours directions requiring fewer removals.

Clearing is immediate and the target's upgrade remains a study-completed plan. Its original building stays until completion. Cancelling refunds the upgrade cost but does not restore the removed neighbours; the controls explain this before the action. The final footprint still requires owned matching natural terrain and an adjacent road. Roads are never overwritten. Existing level unlocks, prices, study completion and save format remain. New Combine controls and actions are removed, while already saved merge plans continue to restore, cancel, complete and refund correctly.

Rollback checkpoint: saved Sites version 85.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_f9af9388c9ec819190a87272b039ef27
- Source commit: b1c8da8170c018f3b909abccd52605281810af62
- Checks pass across all three building types, three terrains and four directions; level-three growth, whole blockers, plans/upgrades/merges, refund-funded and unaffordable transactions, road/terrain/ownership/level constraints, explicit footprint validation, double clicks, hover/focus/click controls, cancellation, both study paths and save validation. Legacy merges and Worker persistence pass. Existing radial demolition/construction, land buying, onboarding, map navigation, zoom batching, keywords and tree/building fading pass. Inline scripts parse and the production build passes. Native before/preview/queued/completed map images were inspected; live browser/CSS verification remains unavailable.

## Bulldozer icons above buildings marked for demolition

5 October 2026. Daniel asked to identify buildings being demolished with an icon above each building, and to change the demolition icon into a bulldozer. Removed the upgrade footprint's green/red overlays and replaced demolition building highlights with one bulldozer badge above each affected building or plan. The normal selected-plot outline remains. The radial menu and following cursor use the same new bulldozer SVG, with a cab, tracked base and broad front blade.

Markers are drawn after the city artwork, centred above the complete asset's roof, with a fixed screen size while zooming. A larger or merged object gets one marker, even when several of its plots are touched. Only objects selected for removal get badges; the original upgrading building and unrelated neighbours do not. A targeted roadless plan's road warning is temporarily replaced by its demolition badge. The standalone bulk demolition brush uses the same markers for buildings; selected road tiles retain their ground preview. Markers disappear after clearing, cancellation or changing to an empty expansion. Prices, refunds, footprint choice, roads, saves and study completion are unchanged.

Rollback checkpoint: saved Sites version 86.

- Saved version: appgprj_6abe21844a48819181282ec8ea1efe46~appgver_53d1bbc8cdcc8191944cefc49794b172
- Source commit: 264b2c6dc47cd971812ed11cc8d09a91738ecc64
- Native checks pass for one badge on an upgrade blocker, three badges during bulk removal, one badge for a multi-plot building, fixed screen size under zoom, removal after commit, hover/focus/click controls, refunds, cancellation, duplicate release, road protection and unchanged unrelated buildings. Upgrade rules, radial tools, onboarding and navigation pass; the city script parses and the production build passes. The authored wheel geometry and actual native map previews were inspected; live browser/CSS verification remains unavailable.

## Visual upgrade placement and complete Undo

5 October 2026. Daniel found the upgrade direction list too complicated and asked for visuals wherever possible. Replaced north/south/east/west buttons and refund paragraphs with one Upgrade button, current/next building thumbnails and one/two/four plot symbols. The preview now lives on the map: pointer movement chooses the expansion, translucent next-level artwork shows the result, and one bulldozer badge marks each replaced building. A compact screen-sized legend shows net bricks and mouse-button symbols for confirm/cancel. Invalid/off-map or unaffordable choices cannot commit. Click or Enter plans; right-click, Escape, blur, pointer cancellation or the × button dismisses without spending. Arrow keys choose directions. Zoom and middle-drag remain available.

Upgrade and clearing are now one reversible plan. Undo restores all removed buildings and pending plans, and returns only the net amount paid. Whole footprints of removed blockers remain reserved until Undo or study completion, so later actions cannot overwrite restoration space. Roads needed by the restored objects are protected too. If demolition value exceeds upgrade cost, excess bricks are returned on construction completion; holding that surplus guarantees Undo still works after other spending. Nested replacement plans retain their own restoration information; the bounded nesting limit is enforced before planning. Existing saved merges and older upgrade plans remain compatible.

The queued upgrade uses a building thumbnail and clock icon for study completion, plus Undo. Fresh and migrated cities carry planVersion 1 and save under owner-city-visual-upgrades-v1. Prior owner-city-fixed-map-v4 saves are retained for rollback to version 87, source b65380154818d69dc4d265b47834f56e129d6e4f. Earlier map saves and version history remain intact. The map, level thresholds, building prices and road requirements are unchanged.

Native tests cover actual one-button controls and canvas previews, four expansion directions across all terrain/building types, off-map/insufficient-funds rejection, right-click/Escape/blur/capture cancellation, mouse and keyboard confirmation, duplicate release, complete Undo after reload, whole-blocker reservation, nested plans, protected rollback roads, surplus/refund accounting, both completion paths, malformed backup validation and Worker persistence. Legacy merges, radial tools, land buying, onboarding, roads, navigation, zoom batching, keywords and building/tree fading pass. Complete scripts parse and the production build passes. Native map images and a drawing of the authored HTML control geometry were inspected. Browser/CSS verification remains unavailable; native evidence is labelled accordingly in the feedback document.

### Final review: dismiss previews for study changes

The first visual-upgrade release is version 88, source a339e25ec680022269f9d22ccab87f07f5074c21. Final review found that a transient preview could remain open when a study block changed the city. Study start and both study completion paths now dismiss placement first, leaving the saved scene intact. Native checks verify that no upgrade is queued by this dismissal. This follow-up keeps the visual controls and complete Undo. Version 88 remains available; version 87 remains the baseline rollback for the previous menu and save protocol.

### Lower water surfaces

Daniel supplied a screenshot where the water appeared level with the road and asked to make water plots one level lower so the shoreline looks natural. Owned water surfaces now sit 13 world pixels below land, matching the existing pier assets' waterline. Land exposes a side face where it meets lower water. Exterior water side faces are three pixels deep, sharing the land block's base height. Pier decks and all nine water building assets keep their original height so road frontage stays connected; roads laid on water stay at deck height. Hidden plots do not reveal their elevation before purchase.

Ground hit testing, outlines, project bounds and drag selection use the visible lower water surface. Zoom anchoring and the existing tile-only interactions remain. The change is visual: no terrain costs, buildings, map data or saved city positions change. Native checks cover shoreline faces and thin water edges, all building types/levels and level-two mirroring, deck/road alignment, hidden plots, hit/drag/menu/bounds, upgrade preview, zoom, road conversion and the embedded viewport. Existing land buying, radial construction, navigation, zoom batching, fading, onboarding and road checks pass. The complete script parses and build passes. The native shoreline views were inspected; browser/CSS verification remains unavailable. Final review's study-preview dismissal is included in the same follow-up release.

### Water assets on stilts and clean shoreline corners

5 October 2026. Daniel supplied two crops showing a separate blue cube beneath a pier and a protruding land corner. He requested that each water asset's bottom consist of stilts so it blends into the plot, and that water/land plot corners be fixed. Water asset revision 8 removes the baked water cube faces, water planes and decorative ripples from all nine water buildings. Pier decks, both stilt faces, buildings and remaining details retain exactly the same paths, dimensions, anchors and one/two/four-plot footprints. The map now supplies the continuous water beneath them.

Owned plot backgrounds use the exact 88 by 44 grid diamond instead of the oversized bordered tile sprite. Plot faces and surfaces paint together in depth order, allowing a nearer land bank to cover lower water behind it and avoiding the triangular corner overlap. The previous 13-pixel water drop, level pier/road connection and three-pixel water edge remain.

Native canvas images were inspected for all nine revised assets and four shoreline orientations, including inward corners and diagonal junctions. Checks pass for near-bank draw order, exact diamonds, original asset geometry, plot hits and drag edges, upgrades and Undo, both fading systems, radial painting, land purchases, navigation, batched zoom, roads, onboarding, save validation and all 27 building asset footprints. Full inline scripts parse and the production build passes. The navigation fixture now observes the remaining frontier plot sprite; the asset-size fixture explicitly chooses its upgrade footprints, correcting an old assumption about automatic expansion that also failed against version 89. Browser/CSS verification remains unavailable; the feedback images are labelled native canvas captures.

Rollback checkpoint: Sites version 89, source 0cd1528994f3687828555e239f8ae0a972b79edd, saved version appgprj_6abe21844a48819181282ec8ea1efe46~appgver_bbb32a2546d08191b25544ea816ad97a. Existing city saves are unaffected by these visual changes.

### Application controller refactor — 6 October 2026

Daniel authorized a refactor after repeated tutorial/navigation regressions. `app.js` now coordinates separate factories for default state, rendering, setup, city tutorial, browser navigation, study sessions and saving. The save controller owns its loading and write-queue flags; the session controller owns the timer carry; the view owns the current panel. The city implementation moved out of the HTML into readable `city.js`, with pointer, wheel, radial and canvas keyboard handling isolated in `city-controls.js` through an explicit interaction adapter and command callbacks. See `docs/architecture.md` for ownership and extension points.

Gameplay, assets, map data, prices, historical refunds and the save schema are preserved. Tutorial Continue dismisses the guide and stays in the city; website setup still requires the separate normal bottom button. Native integration checks cover both transitions and reload on each side of the handoff. New controller checks cover rendering callbacks, productive-site navigation, load failure/retry, serial writes, edits during saving, reset after an in-flight write and pagehide snapshots. The test source loader resolves the page's actual controller scripts. Obsolete fixtures were updated for preset terrain, plain surfaces, variant asset keys and explicit radial-menu opening; The outdated camera, asset-key, surface and merge fixture failures were reproduced against the previous source before their fixture changes.

Validation: all 31 native suites pass through `npm test`; JavaScript syntax, production build and diff whitespace checks pass. Browser verification is unavailable in this managed workspace, so no browser event propagation or layout result is claimed. Rollback checkpoint: version 116, source `92de3c9a0f799422c55fd8d0a069f5ac25bd1389`, saved version `appgprj_6abe21844a48819181282ec8ea1efe46~appgver_17cef6c5046881918cb64467c42512a2`.

### City construction and rendering refactor — 6 October 2026

Daniel requested further refactoring. City construction now lives in `city-construction.js`: purchases, planning, upgrades, cancellation, demolition, points, affordability and road-connected completion. It reads the current model through a getter, so reset and restore cannot leave commands attached to an older city. Selection and preview changes are explicit callbacks to the coordinator; construction has no DOM or canvas dependency.

Road surfaces, markings, bends and sidewalks moved into `city-road-renderer.js`. Continuous pier layout, its geometry cache, slab edges, piles and surface drawing moved into `city-pier-renderer.js`. `city.js` connects these modules and retains the camera, selection UI and overall scene composition. Both study completion paths now call one shared operation that builds road-connected plans, preserves variants and paid amounts, releases held upgrade surplus and counts the completed block once. Prototype study completion retains its separate 75-brick award.

The test loader now includes the controller scripts in page order for every city integration suite. All 31 native suites pass, covering construction, refunds, historical merges, variants, terrain migration, roads, piers, gestures, save validation and timer/tutorial flows. JavaScript syntax, production build and whitespace checks pass. Browser verification remains unavailable. The architecture guide describes the new boundaries. Rollback checkpoint: Sites version 117, source `8345e17b1008a65b8eb12a63a08f57d840863ebb`.

### Left-click tutorial icon — 7 October 2026

Added a mouse illustration labelled Left-click to the plot-selection tutorial steps (2, 4 and 6), matching the existing right-click illustration in size, stroke and blue button highlight. The left half is highlighted for selection; right-click steps retain their right-half highlight. Updated the tutorial script cache version. No tutorial controls or progression changed.

### Compact radial menu and tool icons — 7 October 2026

Reduced the radial menu diameter from 240 px to 160 px and updated its edge positioning and tutorial targets. Residential, Commercial and Industrial now use stable house, shop and factory symbols reused from the city controls. The same category icon follows the pointer after selection on every terrain. The compact wheel shows icons and brick costs; category names remain available through tooltips and accessible labels. Road stays central and demolition retains its bulldozer. Existing right-click cancellation, bulk painting and cursor boundary handling remain in place.

### One click plot purchases — 7 October 2026

The tutorial now purchases and reveals its neighbouring plot directly when clicked, removing the separate Buy plot confirmation. The 25-brick price and brick icon appear before purchase. Previously selected unowned plots also resume at this one-click step. Normal plus-plot mouse/touch purchases retain their existing immediate behavior; click-only activation and keyboard Enter now use the same purchase command directly. Owned plots still select normally, and bulk land dragging and affordability checks are preserved.

### Unrevealed starter plot — 7 October 2026

The introductory map now shows a single empty dashed plus plot before the free starter plot is claimed. Grass, slab depth and neighbouring plots stay hidden until the first left-click. Tutorial copy explains that the starter plot is free; claiming it reveals its preset grass terrain and then the neighbouring purchase markers. The existing saved plot-explanation flag drives this presentation after reload. The free grant, 80 starting bricks, existing city ownership and saved-city schema remain intact; later land purchases still cost 25 bricks.

### Paid starter plot and tutorial allowance — 7 October 2026

Daniel changes the starter plot from free to a normal 25-brick purchase. New tutorial cities begin with no owned plots and 105 bricks. Only the origin plot is initially available; clicking its plus buys and reveals it through the same land-purchase command as later plots. The tutorial spends 25 on the starter, 40 on the house and 25 on the road plot, leaving 15 bricks. The road tool is free. Client and server validation accept an empty pre-purchase city while still rejecting an expanded city missing its origin. Saves resume before or after purchase without repeating the grant or purchase. An older unclaimed free starter is converted once and receives the extra 25-brick allowance; previously claimed cities are preserved.

### Cursor placement cost and tool position — 7 October 2026

Available land purchases show −25 and the existing brick icon immediately left of the mouse. Valid, affordable building placements show −40 with the same icon; free road placements show 0. The selected construction icon sits above the pointer and remains visible across invalid plots, while the price disappears when the action is unavailable. Both overlays stay inside the map and hide on pointer exit, blur, reset or an open radial menu. Bulk drag selections retain their existing total-price preview. Tutorial purchase hovers also show the cost. No economy or saved-state changes.

### Tutorial purchase hover costs — 7 October 2026

The tutorial leaves its city iframe inert and uses parent overlay buttons for the first and neighbouring plot purchases. Those buttons intercept pointer movement, so the map cursor price could not appear during actual onboarding. The tutorial overlay now shows its own −25 brick badge to the left of the pointer over either buyable plot, and −40 over the Residential choice. It accounts for the scaled prototype stage, hides on exit or pointer press, and does not show purchase prices over owned plots. Normal map hover behavior is retained.

### Reveal terrain without an information card — 7 October 2026

Removed the empty-owned-plot Grass, Forest and Water information card shown after a purchase or selection. Terrain remains hidden before purchase and reveals through the plot artwork once bought. The tutorial continues to teach right-click controls without spelling out the selected terrain type. Purchase hover costs, selection and the radial menu are preserved, as are planned and completed building controls.

### Building category emphasis and icons — 7 October 2026

All visible Residential, Commercial and Industrial mentions use bold text with their existing house, shop and factory tool icons. This includes repeated category mentions in tutorial instructions and subsequent dynamic text updates. Each icon stays beside its category label, is decorative for screen readers, and formatting remains idempotent so repeated updates do not duplicate icons.

### Select the builder before placing — 7 October 2026

Tutorial tool icons now select a builder without spending bricks or creating a plan. A separate highlighted plot click places Residential, and the Road lesson uses the same select-then-place sequence. Selected tool icons follow the mouse above the pointer during tutorial placement; cost badges remain to its left. Tool selection is transient and reloading safely returns to choosing a tool. Tutorial copy states that Residential, Commercial and Industrial only differ visually; each costs 40 and now earns four city points per level, correcting the previous 4/3/5 difference. The tutorial still ends with 15 bricks and remains in the city until the player uses the normal bottom button.

### Residential placement wording — 7 October 2026

Residential placement now says “Residential building type is selected.” Removed the separate left-click placement sentence and its empty paragraph from the layout. Replaced the study sentence with Daniel’s wording: “Once you have planned a building, you must complete a study block for that building to build”. The highlighted plot, mouse control icon, selected tool and cost badge remain.

### Remove extra radial-menu tutorial paragraph — 6 October 2026

Removed the paragraph about drag planning, right-clicking to stop and studying from the Residential tool-selection lesson. Its empty paragraph is hidden by the existing tutorial renderer.

### Land, house and neighbouring road introduction — 7 October 2026

Changed the opening tutorial action to “Let’s buy a plot of land, plan a house, and then add a road next to it.” The starting brick allowance and purchase flow are unchanged.

### Icons for every highlighted keyword — 7 October 2026

The shared keyword formatter now places matching decorative icons beside Bricks, Plot, Terrain, Road and Study Block, as well as Residential, Commercial and Industrial. It supports existing bold terms, dynamic text, singular/plural forms and avoids repeated inline brick icons.

### Remove terrain reveal wording and keyword — 7 October 2026

Removed “and reveal its terrain” from both land-purchase tutorial instructions and the first-purchase accessibility label. Terrain is now ordinary text throughout the site; its automatic emphasis, inline icon mapping and manual tutorial emphasis have been removed.

### Clear tutorial entry — 8 October 2026

Feedback — James, 01:37–02:04: “Open city” sounded like opening an existing city, rather than starting a guided introduction.

Before: “Open city”. After: “Learn to build”. The button opens the same city tutorial and resumes existing progress. Updated the view script cache version so returning players receive the new label.

### Hand cursor over plots — 9 October 2026

Change rationale: Show that a plot can be clicked while a construction tool is selected.

Before: Selecting a tool kept the arrow cursor over plots. After: Hovering a plot shows the hand pointer, including while dragging or immediately after placement. Away from plots, the selected tool retains the arrow; map panning retains its grab cursors.

### Click empty space to deselect — 9 October 2026

Change rationale: Clicking away should clear the current selection.

Clicking empty map space or a noninteractive background clears the selected tool, plot and upgrade preview. Starting a click outside the visible plots cannot place or buy anything. Buttons, form fields and building controls remain usable. Dragging the map or releasing a placement drag outside the map keeps its existing behavior.

### Collapsible mouse controls and right-drag panning — 9 October 2026

Change rationale: Keep the mouse controls available as a small guide that can be shown or hidden.

The bottom-left city guide uses mouse illustrations and action icons, with no visible instructions. Holding right-click and dragging moves the map without clearing a selection. Clicking empty space clears the selection. The other rows show scrolling to zoom and left-click dragging to move. The guide stays above the building toolbar and is hidden while the tutorial locks the camera.

### Text toggle for the control guide — 9 October 2026

Change rationale: Make the guide's visibility control clear with a small label.

Replaced the mouse button with plain “Hide controls” text and a down arrow when the guide is open. When closed, it says “Show controls” with an up arrow.

### Simpler zoom control icons — 9 October 2026

Change rationale: Keep the zoom symbol simple and the mouse icons consistent.

Removed the plus and minus from the magnifying glass. The scroll mouse now uses the same outline size and alignment as the other mouse icons.

### Restore brick cost preview — 9 October 2026

Change rationale: Show the cost before placing anything. The brick amount disappeared when the small popups were removed.

Restored the brick amount beside the pointer. It includes land purchase costs and totals the plots while dragging. Demolition shows the refund. Costs above the current balance appear in red.

### Combine the selected tool and brick costs — 9 October 2026

Change rationale: Keep the selected item and its costs together.

Moved the selected tool icon into the brick cost box. A small breakdown underneath shows land and building costs with icons. Counts and totals update when dragging across plots. Demolition lists refunds by building type.

### Hide placement costs over occupied plots — 9 October 2026

Change rationale: A planned plot should not show a price for another building.

The cost box now hides over plans, buildings, reserved upgrade plots and roads. It returns when hovering over an empty plot where the selected tool can be placed.

### Label the total as Cost or Refund — 9 October 2026

Change rationale: Avoid repeating the selected icon above the breakdown.

The top row now says “Cost” beside the total. Demolition says “Refund” beside the total returned. Item icons and individual amounts remain underneath.

### Remove the old plan and road menus — 9 October 2026

Change rationale: The Plan build and Undo menu, and the Road terrain and Remove road menu, belong to the old interaction.

Removed both menus and their button handlers. Selecting a plan or road no longer opens a popup. The demolition tool still removes plans and roads and returns the correct refund. Completed buildings keep their upgrade controls.

### Add a direct tool for buying land — 9 October 2026

Change rationale: Buying land on its own needs to remain available after removing the old menus.

Added Buy land to the toolbar. Select it, then click an available plot to buy land for 25 bricks, or drag across plots for a bulk purchase. It switches away from any building tool and never creates a building plan. The cost box shows the land count and total. Clicking an available plot with no tool selected still buys it directly.

### Show how study completes a building — 14 October 2026

Feedback: A tester skipped past the explanation that a study block finishes construction.

Added the unfinished house and its completed version, joined by an arrow, to the construction explanation panel. The images use the same terrain and residential variant as the house placed during the tutorial. Labels show Under construction and Completed. The tutorial navigation is unchanged.

### Style the tutorial comparison arrow — 14 October 2026

Change rationale: The straight arrow looked too plain.

Replaced it with a larger curved arrow with a rounded, hand-drawn shape between the unfinished and completed house.

### Animate studying in the tutorial — 14 October 2026

Change rationale: Use the familiar book icon to show studying between the unfinished and completed building.

The visual now reads Under construction → Study → Complete. A book with smoothly turning pages sits between the buildings, joined by two curved arrows. The icon keeps the existing green book shape and becomes still when reduced motion is enabled. No waiting time or extra tutorial question was added.

### Explain roads after the first roadless plan — 14 October 2026

Feedback: Testers skipped the road tutorial.

Added a one-time tooltip beside the first building planned without road access outside the tutorial. It explains that every building needs a road directly beside it and tells the player to choose Road and place it along one side. It stays until dismissed or a road is placed, follows the building during pan and zoom, and stays inside the city view. The save records that it has appeared so later plans do not repeat it.

### Shorten the road reminder and anchor it above the icon — 14 October 2026

Change rationale: The explanation needs to be short and clearly connected to the no-road icon.

The tooltip now says Every building needs an adjacent road. Removed the heading and extra instructions. It sits directly above the no-road icon, with its pointer aligned to that icon. The map makes room on first appearance when needed. It never flips below the icon.

### Keep the study timer running with the panel open — 14 October 2026

Feedback from James: It was unclear when study started and why opening the panel paused it.

The study timer and brick earnings now start when study begins and continue with the panel open. Minimising and reopening only change the panel's visibility. Changed “Study timer paused” to “Study time remaining” and “Minimise to earn” to “Earning bricks”. Removed the paused icons from the active study panel and toolbar, the minimise spotlight and its pulsing glow. Leaving a study website still pauses study. Completing a block still opens the city and awards its earnings once.
### Explain the first building plan before the road reminder — 14 October 2026

Change rationale: Confirm that the building has been planned and explain how to finish it before explaining roads.

The first plan outside the tutorial shows You have planned this building. Start studying to build it. The tooltip points to the unfinished building. Got it dismisses it, then shows the road reminder if a new plan still needs road access. The two messages never appear together, and neither repeats after it has been shown.

### Restore the study earning animation — 14 October 2026

Change rationale: The study panel still showed static artwork after the animation check.

Each earned study minute now plays the original brick pop, squash and settle, while its payout rises and fades. The sequence uses the measured Figma variant positions, sizes, ease-out transitions and 470 ms active cycle. The payout shows the actual earned amount, including boosted rates. The artwork is inside the panel so it hides correctly when minimised, survives each study variant, and never replays old earnings on reopen. Reduced motion keeps it still.

Removed the override that forced the completion reward button to appear immediately. It now uses the Figma reveal at 2.95–3.2 seconds and becomes interactive when that reveal begins. The existing reward landings, count-up and flight to the actual brick bank remain intact.

### Pause before showing the road reminder — 14 October 2026

Change rationale: Leave five seconds between the planned-building explanation and the road reminder.

After Got it, the road reminder waits five seconds. Later first-time road reminders also wait five seconds after placement. Adding a road or removing the plan during the pause prevents the reminder. Resetting the city cancels it. If study has started, the reminder waits until the city is available again.

### Fade tooltips in and out — 14 October 2026

Change rationale: Tooltips should appear and disappear smoothly.

Added a 180ms fade to the planned-building message, road reminder, tutorial action hints and cost/refund tooltip. Dismissed tooltips stop accepting clicks immediately, while their visual fade finishes. Tutorial hints also fade away when their step changes. Reduced motion removes the fades. The five-second pause before the road reminder is unchanged.

### Keep construction tips visible during map navigation — 14 October 2026

Change rationale: Scrolling and dragging the map should not dismiss a tooltip.

Building and road tips follow their target while it is visible, then stay within the city view when the target moves off-screen. Clicking outside the tip or Got it dismisses it. Zoom controls and the synthetic click after a drag keep the tip open. Clicking outside the embedded city also dismisses it.

### Increase study earnings tenfold — 14 October 2026

Change rationale: Earn 10 bricks for each study minute at the base rate.

Study now earns 10, 20, 40 or 80 bricks per minute at 1×, 2×, 4× or 8×. Live earnings, the current and next rate, payout animation and completion reward use the same base rate. Losing a combo returns to 10 bricks per minute. Existing balances and already earned rewards keep their saved amounts.
### Space Grotesk headers — 14 October 2026

Change rationale: Use Space Grotesk for all headers in the site and Figma.

Added a locally hosted variable Space Grotesk font and a shared heading token. Study panel, setup, city, project, tutorial, popup and cost-box headers, plus the completion reward display, now use it. Existing text sizes, weights and line heights are retained. Body copy and simulated browser content retain their existing fonts. Updated the shared Figma Heading and Title styles and the remaining standalone headers throughout the main design file and reward design.
### Keep the cost preview undimmed during the tutorial — 14 October 2026

Change rationale: The cursor cost box should remain readable during the tutorial.

The tutorial dimming mask now leaves the actual cost box clear, including its breakdown, border and shadow. The clear area follows cursor movement and box resizing, accounts for the app's viewport scale, and closes when the cost preview hides. Tutorial action restrictions remain in place.
### Explain missing roads when Continue is attempted — 14 October 2026

Change rationale: Trying to continue with roadless building plans should show the road tooltip.

The grey Continue action now accepts clicks and keyboard activation to explain why progress is blocked. It immediately shows “Every building needs an adjacent road.” above the first roadless plan's icon, including when that reminder was already dismissed. Adding its road clears the tooltip. Another attempt targets any remaining roadless plan; continuation only succeeds once all planned buildings have road access.

### Make the Studying status more prominent — 14 October 2026

Change rationale: The active study status should be big and obvious.

Increased Studying from 14px regular text to 24px semibold text. The badge is now 44px tall, with white text on the existing study blue. Moved the timer and brick balance down 16px to keep their spacing clear. Applied the change to the standard, boosted, resumed and counted-tab study panels.
### Show cost previews only over valid targets — 14 October 2026

Change rationale: The cost box was appearing while the cursor was over empty map space.

Removed the selected tool's fallback price on blank canvas. Quotes now appear over valid land, placement or refund targets, and retain totals during an active purchase selection. Moving onto blank space, an occupied plot, or outside the map hides the quote while retaining the chosen tool. The cost box fades in and out over 180 ms; its heading fades with the complete box. The tutorial's clear area stays aligned through the exit fade. Reduced motion disables the transition.

### Slow the construction explanation and label its phases — 14 October 2026

Feedback: Testers repeatedly skipped the explanation that study finishes a planned building.

Change rationale: Add friction so players pause on this explanation before moving on.

Doubled the construction reading timer from 6 to 12 seconds. Next stays disabled until the visible reading time finishes, and the draining bar uses the same duration. Changed the image captions to Break: Planned, Study Block: Study and Break: Complete, with the phase labels bold. Added bold Important: before the explanation. The longer pause is intended to encourage reading; understanding still needs to be checked in testing.

### Remove the duplicate brick icon in website setup — 14 October 2026

Change rationale: The website explanation showed two brick icons for the same word.

Removed the extra keyword icon before bricks in the website explanation. The original icon after the word remains, and bricks stays bold. Other keyword icons keep their existing appearance.

### Match the tutorial allowance to its purchases — 14 October 2026

Change rationale: Completing the tutorial left 15 spare bricks, giving a balance of 515 after the 500-brick reward.

Reduced the first tutorial top-up from 80 to 65 bricks. With the initial 25, the player has exactly 90 for the house plot, residential plan and road plot. Completing those purchases leaves zero; the completion reward brings a fresh tutorial balance to 500. Existing balances are preserved.

### Remove the plot option from the construction menu — 14 October 2026

Change rationale: Remove the separate plot option from the menu.

The construction menu now contains Residential, Commercial, Industrial, Road and Demolish. Clicking or dragging unowned plots with no construction tool selected still buys land by itself. Building placement still buys its land and plan together.

### Use study session in the earning explanation — 14 October 2026

Feedback: People confused the term study block with bricks.

Change rationale: Use study session consistently and keep the earning explanation short.

The website setup explanation now says Earn bricks during your study session. Study session replaces study block in the tutorial and other current interface labels. The existing study-session icon, brick emphasis and single currency icon remain.

### Explain road access and study completion together — 14 October 2026

Change rationale: The road reminder should tell the player how to finish the build.

The reminder now says “Place a road beside it so your build can finish when you complete your study session.” Road and study session use the existing inline icons. The same wording appears when Continue is blocked by a plan without road access.

### Put setup icons before their terms — 14 October 2026

Change rationale: The website setup sentence needs one brick icon before bricks and the study-session icon before study session.

Removed the trailing brick icon and the rule hiding keyword icons in this sentence. Both terms now use the existing inline icons before the words. Suggested setup introduction: Choose the websites you’ll use to study. This suggested sentence has not been added to the interface.

### Use prices in multiples of ten — 14 October 2026

Change rationale: Study earns bricks in multiples of ten, so purchase prices should use the same increments.

Land plots now cost 20 bricks. All building categories cost 40, so buying a plot and placing a plan together costs 60. Road plot refunds are 20. Single purchases, drags, affordability checks and cursor previews use the same plot price. Fresh tutorials receive 80 bricks in total and spend all 80 on two plots and one plan before the 500-brick reward. Existing balances remain as saved.

### Start breaks immediately and clarify first planning — 14 October 2026

Updated the unbuilt-plan tooltip to “This building is not built yet. Finish a study session to build it.” with the existing study-session emphasis and icon. The first post-tutorial city now explains “Make it yours. Spend a little time planning your city, then continue when you’re ready.” Timer setup uses focused-session copy and “Study session duration.” Break words receive bold emphasis without introducing a new icon.

The break begins as soon as study finishes, while the city remains closed and the existing notification stays beside the extension. The same countdown continues while building and when returning to the break panel; both the city and extension show it. Removed paused-break wording and reset-on-leave behavior. Break expiry and the return grace period continue in the city without auto-opening it. The accelerated prototype break duration is unchanged, now visibly updating every tick.

### Automatically show the return reminder when the break expires — 20 October 2026

Daniel clarified that the chosen break duration should run out naturally, then the existing return-to-study screen should take over and start its one-minute countdown. No new End break button is added.

Previously, break expiry during city building changed an internal phase and the toolbar countdown, but left the city visible. The existing reminder was reached through Back to break reminder. Expiry now opens that same Return screen immediately at 01:00 whether the city is open or closed. Its existing card is centred in a dimmed overlay covering the full prototype viewport; background controls are inert and keyboard focus stays within the reminder. This is an in-app overlay and does not request browser fullscreen permission.

The existing early Return to study action, reminder actions, earning rates, pending rewards, notes and city data are preserved. The existing reminder timeout still resets the rate to 1× and returns to the city. Repeated completion calls cannot restart an already-running reminder. The prototype's accelerated study and break clock remains unchanged.

Focused native checks cover natural expiry from visible/hidden city and different active tabs, one fresh 60-second deadline, countdown continuity, explicit return, unchanged early-return/minimise behavior, reward/notes preservation and timeout. A local browser regression is included for the takeover geometry, focus, responsive bounds and interaction cleanup. Browser verification and deployment evidence are recorded separately; an unexecuted browser check is not a pass.

Rollback checkpoint: Sites v237, commit ea11d896f173493537e4beaee1b42b3921e75603; saved version appgprj_6abe21844a48819181282ec8ea1efe46~appgver_c0fce975b3c88191b817a146106741e0.

Live v238 QA confirmed automatic takeover after a real configured break and successful Return to study. The existing Minimise control is now kept inside the centred reminder header, so it remains available instead of becoming inert with the background. The external prototype reset control is also inert while the reminder is open and is restored afterward.

### Clarify the return bonus — 20 October 2026

Daniel approved “Return to study. Double your rate.” and “Resume studying before the countdown ends to earn bricks twice as fast. If time runs out, your earning rate resets to 1×.” The existing 8× cap is preserved: at that cap the message instead says “Return to study. Keep your 8× rate.” and “Resume studying before the countdown ends to keep earning at 8×.” The reset sentence stays the same. This changes the existing bonus card copy, with no change to rates or timing.

### Match city mouse controls and soften panel resizing — 20 October 2026

Daniel requested left-click selection and right-click navigation. Left-click retains plot selection, construction, upgrades and existing drag-to-place actions; dragging empty space with the left button no longer pans. Right-button drag pans and suppresses the native context menu. Touch, middle-button drag, scroll and keyboard navigation are preserved. The visible control guide now labels Navigate, Zoom and Select, with a selection pointer replacing the old left-button pan icon.

Changing between ordinary open panel states now animates the card's width, height and position over 240 ms. The browser page stays still, content is clipped within the changing card, and the city viewport is revealed within those bounds. Reduced-motion preference bypasses the transition. The urgent full-app return reminder retains its immediate takeover.

Native canvas navigation checks pass, including left-drag no-pan, right-drag pan, selection after navigation, touch pinch, zoom, and context-menu prevention. The panel motion unit check covers duration, scaled geometry, city clipping, cleanup and reduced motion. Production visual checks are recorded after deployment.

The pre-existing large study timer used a fixed 116px text box, which wrapped the final digit into a clipped row. The timer now uses its natural text width, tabular digits and no wrapping; duration and timer behavior are unchanged.

### Show real city artwork on the front page — 20 October 2026

The welcome and restart three-step strips now use the production brick icon and matching unfinished/completed grass-residential-3-v0 buildings. The city preview is rendered with the existing production renderer and seven current building assets, roads, forest and waterfront. No generated substitute artwork is used. Source asset paths and hashes are embedded in the SVG metadata for provenance.

### Simplify tutorial captions and hide controls until requested — 20 October 2026

Daniel identified the three colons in the construction explanation screenshot. Only the Break / Study Session / Break caption colons are removed; the planned/study/complete labels and timer separators are unchanged. The mouse-control guide now starts hidden on every fresh load, with the existing Show controls toggle available. Its left-button illustration highlights the left mouse button and points to a selection cursor; the right-button illustration highlights the right mouse button and points to navigation arrows.

### Keep tutorial highlights anchored during panel changes — 20 October 2026

A user screenshot revealed that the Bricks spotlight could retain a position measured mid-animation. Panel-size motion is now bypassed whenever the guided tutorial is active, so highlight positioning always measures stable panel bounds. Ordinary state transitions remain animated. A focused regression asserts that guided panels never start an animation.

The five construction toolbar buttons now show Residential, Commercial, Industrial, Road and Demolish beneath their existing icons. Buttons are 88×64 px and wrap into centered rows in narrow tutorial/city layouts. The controls toggle moves clear of those rows. Labels preserve existing accessible names, selection, disabled states and actions.

### Enlarge the real-asset city preview and keep toolbar labels clean — 20 October 2026

The front-page city now uses twelve current building assets, six tall residential blocks, a forest district, commercial area, waterfront terraces, cargo port and ferry, all connected by actual roads. The production renderer composes the artwork into a tighter 600×460 frame. The asset URL is versioned so a previously loaded preview updates on refresh.

Live v242 QA confirmed the repaired tutorial spotlight encloses the real 80-brick counter. The keyword formatter is excluded from construction-tool labels because the buttons already contain their icon; this prevents duplicate inline icons and crowded labels in the narrow tutorial map. The caption-copy regression now expects the user-approved punctuation removal.

### Enlarge the welcome illustrations — 20 October 2026

Following Daniel’s image-size feedback, the two building illustrations increase from80 to108px and the brick from68 to100px, in148px-high slots with their transparent bottom margin removed. The real-asset strip stays inside the352px content width. The twelve-building city preview widens from352 to376px atleft12/top448 within the400px panel, keeping the Learn to build action clear. All artwork remains sourced from the prototype.
