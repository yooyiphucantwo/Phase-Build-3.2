# A Little World For Vy — BUILD 03

BUILD 03 introduces five sequentially explorable rooms. There is no room-select menu or map. In each room, discover three clues/keepsakes to unlock the exit, then move into the next room.

## Included rooms
1. Phòng sinh hoạt — living room and the interaction foundation.
2. Phòng âm nhạc — piano and music-note discoveries.
3. Phòng riêng của Vy — bedroom, vanity, mirror and keepsakes.
4. Phòng kỷ niệm — photo frames, album, memory box and letter.
5. Phòng sinh nhật — cake, candles, gifts, balloons and party decorations.

## Run locally
Serve this folder over HTTP (ES modules and WebAssembly should not be opened through `file://`):

```bash
python -m http.server 8000
```

Open `http://localhost:8000/` in a modern browser. The app loads Three.js 0.180.0 and Rapier 3D compat 0.21.0 from jsDelivr, so an internet connection is required.

## GitHub Pages
Upload the *contents* of this folder to the repository root (not the containing folder), then enable GitHub Pages in repository Settings → Pages. Select the branch and root folder containing `index.html`.

## Controls
- Drag / swipe: look around 360° from the fixed player position.
- Aim at an interactive object: its interaction panel appears.
- Pick up notebooks in Room 1: two objects can be carried at once, one per hand.
- Tap a filled hand slot to release that item.
- While carrying, aim at a floor square and press **Đặt tại ô** to place the item at the selected grid cell.
- Aim at the wardrobe doors, bedside drawer, lamp or wall clock in Room 1 to interact.
- Wall clock: choose **Cầm chỉnh giờ**, use ±1 hour / ±5 minute controls, then choose **Treo lại đúng vị trí**.
- Find three room-specific discoveries, then interact with the exit door to proceed.

## Clock and day/night behavior
- The real calendar date/time is read from the device's local clock.
- The in-game day/night cycle is independent and lasts 360 seconds total: 180 seconds of daytime followed by 180 seconds of nighttime.
- The wall clock starts synchronized to the in-game cycle and includes a numbered 1–12 dial, minute graduations, and visible hour/minute hands.
- Manual clock adjustments add a clock-only offset. The clock keeps advancing at the original rate; sunlight, sky, and day/night phase are not changed.

## Technical notes and current limitations
- Three.js 0.180.0 and Rapier 3D compat 0.21.0 are loaded from CDN import maps.
- Room 1 contains the physics pickup/placement demonstration. The floor grid uses 0.5 m snap cells.
- Room doors, puzzle progression and most object interactions are scripted; not every decorative object is a rigid-body physics object.
- Scene assets are procedural meshes with generated textures. Final UV-mapped GLB/PBR furniture models are not included yet.
- The birthday room's microphone candle-blowing, custom avatars, face-photo mapping and group selfie arrive in a later build.
- Phone apps/M4A integration and the outside-yard bicycle ending are also reserved for later builds.
