# BUILD 03 — Five Sequential Rooms & Interaction Foundation

## Delivered in this package

### Five-room progression
- [x] Room 1: Living room / discovery of three keepsakes.
- [x] Room 2: Music room / discovery of three distinct music-note clues.
- [x] Room 3: Vy's private bedroom / discovery of three personal keepsakes.
- [x] Room 4: Memory room / discovery of three memory items and pictures.
- [x] Room 5: Birthday room / gifts, cake, candles, balloons and party decoration.
- [x] No room-selection menu and no map; rooms are entered sequentially.
- [x] Each room's exit is locked until its three discovery objectives are complete.

### Requested Build 02 refinements carried into Build 03
- [x] Rebuilt wooden chair: four legs meet the underside of the seat; two back supports overlap and connect to the backrest; visual floor clearance aligns with the collider.
- [x] Two independent item-hand slots.
- [x] Half-metre floor placement grid, targeted cell preview, and snapped floor placement.
- [x] Interactive wall clock with a visible 1–12 dial, 60 minute graduations, and separate hour/minute hands.
- [x] Clock pickup, ±1 hour / ±5 minute adjustments, and return to the original wall transform.
- [x] Clock starts synchronized to the independent in-game day/night phase. Manual adjustment adds a clock-only offset; the clock keeps ticking without changing lighting.
- [x] Full in-game cycle: 360 seconds total, split into exactly 180 seconds daytime and 180 seconds nighttime, starting at dawn. The wall clock begins at 06:00 and tracks the same phase.
- [x] Device-local real date/time display remains independent from the game cycle.

### Room 1 interactions retained
- [x] Physics-enabled notebooks and movable chair.
- [x] Wardrobe doors and bedside drawer interactions.
- [x] Lamp toggle, wall clock, and placement grid.

## Static verification completed
- [x] `node --check src/main.js`.
- [x] HTML parser check.
- [x] All static `document.querySelector('#...')` IDs exist in `index.html`.
- [x] CSS parser check.
- [x] Confirmed five room metadata entries and five room-building paths.
- [x] Confirmed game cycle constant is 360 seconds, with phase 0–0.5 reserved for the first 180 seconds of daylight and phase 0.5–1 reserved for the next 180 seconds of night.
- [x] Confirmed the cycle starts at dawn and the wall clock begins at 06:00, aligned to the same cycle phase.
- [x] Confirmed 34 HTML IDs have no duplicates and all 31 static ID selectors used by the main script resolve.
- [x] Confirmed the stylesheet parses successfully with PostCSS.
- [x] Confirmed 12 clock numerals, 60 dial graduations, and both clock-hand groups exist in source.
- [x] ZIP archive integrity check.

## Not verified on Director's device
- [ ] Live WebGL rendering and visual furniture alignment on the target phone.
- [ ] Real Rapier WASM runtime behavior on the target phone.
- [ ] Touch usability and frame rate across all five room transitions.
- [ ] Clock legibility and adjustment behavior in a live browser.
- [ ] Full sequential playthrough and puzzle progression on device.
- [ ] GitHub Pages deployment (no repository has been selected/deployed in this build step).

## Scope limitations
- This build establishes five sequential explorable room layouts and discovery gates; it is not yet the final complete game.
- The birthday room has a cake, candles, gifts and decorations, but microphone candle-blowing, avatar creation, face-photo mapping and group selfie are reserved for the later birthday-feature build.
- Scene assets are procedural Three.js meshes with generated textures; the final UV-mapped GLB/PBR asset library is not yet integrated.
- The placement grid targets snapped floor cells; arbitrary placement on shelves, tables and walls is not included.
- Room 1 contains the current physics pickup/placement demonstration; not every decorative object in all five rooms has a physical interaction.
- The final outside-yard bicycle ending and handwritten keepsake certificates are reserved for the ending build.
