# BUILD 02 — Director Acceptance Checklist

Test on the actual phone/browser intended for the game. The room still has a fixed camera position and a separate simulated day/night cycle.

## A. Layout corrections

- [ ] The coffee table no longer touches or intersects the sofa; a visible gap remains between them.
- [ ] The wooden desk-chair backrest visibly connects to the seat and does not float.
- [ ] The chair remains upright when left alone.

## B. Real device date and time

- [ ] The HUD date matches the phone/computer's current local date.
- [ ] The real-time clock advances while the game is open.
- [ ] The date changes naturally at local midnight and is not fixed to 25/01/2027.
- [ ] The date shown in the top title line matches the HUD date.
- [ ] The simulated day/night lighting still cycles independently of the real calendar date and time.
- [ ] Changing the displayed real date/time does not jump, reset, or speed up the sun/sky cycle.

## C. Physics and object handling

- [ ] The three desk notebooks settle on the desk instead of falling through it.
- [ ] Aiming at a notebook shows its contextual action.
- [ ] Pressing the action button picks up the notebook and keeps it in front of the camera.
- [ ] Moving the camera while holding the notebook moves the held item with the view.
- [ ] Pressing the action button again releases the notebook.
- [ ] A released notebook falls under gravity and collides with the desk or floor.
- [ ] Only one physics item can be held at a time.
- [ ] The wooden chair can be picked up and repositioned; it remains upright.

## D. Doors and drawer

- [ ] Aiming at either wardrobe door displays **Mở / đóng**.
- [ ] Both wardrobe doors animate open and reveal the clothing rail and clothes.
- [ ] Both wardrobe doors close again without separating from their hinges.
- [ ] The bedside drawer slides outward and returns fully when toggled.
- [ ] The interaction panel is hidden when the reticle is not over a supported object.

## E. Regression checks

- [ ] The game still loads and renders on the target phone.
- [ ] The camera still rotates 360 degrees by touch or mouse without moving the player.
- [ ] The lamp toggle still works.
- [ ] The framed picture interaction still works.
- [ ] The day/night sky, sunlight and room light continue cycling.
- [ ] No repeated console errors or persistent freezing occur during a 3-minute test.

## Report back

```text
BUILD 02 — TEST RESULT
Device/browser:
Result: PASS / PARTIAL / FAIL
Layout fixes:
Real date/time:
Day/night cycle:
Books and chair physics:
Wardrobe and drawer:
Other issue:
Screenshot/video:
```

## Scope notes

- The real date/time is read from the device/browser's local system clock. If the device clock or timezone is incorrect, the displayed value will also be incorrect.
- The simulated sun/sky day-night cycle remains session-based and independent. It is intentionally not tied to the calendar date.
- Rapier physics is currently applied to the test notebooks and desk chair, with fixed colliders for the floor, room bounds, desk, bed, sofa and coffee table. This does not mean every piece of furniture in the final game already has a rigid body.
- Wardrobe hinges and the bedside drawer are animated interactive mechanisms in this build; their moving parts are not yet separate Rapier joint assemblies.
- Final high-detail GLB/PBR art assets are still a later production pass. The room's existing blockout meshes have not become final art through this build.
