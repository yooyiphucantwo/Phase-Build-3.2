# BUILD 01 — Director Acceptance Checklist

Test this build on the actual phone/browser that will be used to play the birthday game. Also test once on a desktop browser when available.

## A. Launch and display

- [ ] The page opens without a blank screen.
- [ ] The title card appears and the **Bắt đầu khám phá** button works.
- [ ] The room is visible and renders without missing textures or major black surfaces.
- [ ] The HUD fits the screen and does not cover the center reticle.

## B. Fixed camera and 360-degree look

- [ ] Dragging with a mouse rotates the view.
- [ ] Swiping on a touchscreen rotates the view.
- [ ] The camera can look all the way around the room.
- [ ] The camera can look up and down without flipping upside down.
- [ ] The camera position stays fixed; the player cannot walk or drift.

## C. Reticle and interaction detection

- [ ] The center reticle remains visible.
- [ ] Looking at ordinary non-interactive furniture does not show an interaction panel.
- [ ] Looking at the framed picture shows **Bức tranh nhỏ** and an interaction button.
- [ ] Activating the framed picture displays its short message.
- [ ] Looking at the bedside lamp shows **Đèn ngủ** and an interaction button.
- [ ] Activating the bedside lamp visibly toggles its light on/off.
- [ ] Looking away hides the interaction panel.

## D. Day/night and window light

- [ ] The clock label changes while the game runs.
- [ ] The day/night label and icon change during the cycle.
- [ ] The sky visible through the window changes between day, dusk and night.
- [ ] The light entering the room changes with the cycle.

## E. Stability

- [ ] No repeated freezing or page reload occurs during a 3-minute test.
- [ ] The page remains responsive after rotating around the room several times.
- [ ] Refreshing the page starts the room again.

## Report back

Use this format when reporting results:

```text
BUILD 01 — TEST RESULT
Device/browser:
Result: PASS / PARTIAL / FAIL
What worked:
What did not work:
Screenshot/video (if any):
```

## Acceptance rule

BUILD 01 is accepted only when the launch, fixed camera, mouse/touch look, reticle detection, the two test interactions, and day/night checks pass on the target phone. Performance issues can be recorded separately, but a blank screen, a camera that moves from its fixed position, or an interaction panel appearing on non-interactive objects is a blocker.
