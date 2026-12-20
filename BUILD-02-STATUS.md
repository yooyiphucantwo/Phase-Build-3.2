# BUILD 02 — Build and Verification Status

## Implemented

- [x] Corrected the sofa / coffee-table intersection by moving the coffee table to a separate position and checking its bounding gap against the sofa footprint.
- [x] Rebuilt the wooden desk chair as one grouped object; the semicircular backrest is now in a vertical plane and anchored at the seat edge.
- [x] Added real local date and time to the HUD, refreshed every second from the device/browser clock.
- [x] Replaced the fixed birthday subtitle date with a live date display.
- [x] Preserved the existing session-based day/night cycle and its lighting/sky formulas independently from the actual calendar clock.
- [x] Added Rapier 3D 0.21.0 compatibility build initialization.
- [x] Added fixed room/floor and selected furniture colliders.
- [x] Added dynamic notebook props with gravity, collision, friction and pickup/drop controls.
- [x] Made the wooden chair a movable physics body (upright-rotation locked for practical handling).
- [x] Added two hinged wardrobe doors with open/close interaction.
- [x] Rebuilt the bedside cabinet front as an open frame and added an animated sliding drawer.
- [x] Added Build 02 acceptance checklist and changelog.

## Static checks performed

- [x] JavaScript syntax check (`node --check`).
- [x] HTML parser check.
- [x] Required HTML element IDs and module import map checked.
- [x] Day/night function audited: the elapsed-time phase and sunlight formulas remain separate from `Date`.
- [x] Source paths and ZIP integrity checked.

## Not yet verified on a real browser/device

- [ ] Rapier WASM initialization from jsDelivr on the Director's phone.
- [ ] Visual spacing and chair-back appearance in WebGL.
- [ ] Actual rigid-body settling and grab/drop behavior.
- [ ] Actual wardrobe hinge and drawer motion.
- [ ] Local-date/time display against the device's configured timezone.
- [ ] The independent day/night cycle observed across a complete run.
- [ ] FPS and thermal/memory behavior on the target phone.
- [ ] GitHub Pages deployment (no repository is currently connected/accessible to this build process).

## Important technical boundaries

This is a Build 02 acceptance prototype, not the final six-scene game. Rapier currently drives the notebook props and the movable chair, with static colliders for selected surfaces and room bounds. The wardrobe doors and drawer are interactive animated assemblies rather than Rapier hinge/slider joints. Remaining furniture and all final UV-mapped GLB/PBR assets remain future work.

The date and time use the device's local clock (`Date`). They are not fetched from a network time server. The day/night loop is intentionally independent and is not synchronized to the calendar.
