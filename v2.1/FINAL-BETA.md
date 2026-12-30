# WorldForge 1.9.4 — Final Beta

Baseline: v1.9.3.9.2, including Ruby GLB equipment, Y-axis grip, see-through camera and all motion/combat improvements.

## Changes
- Synchronous local recovery journal on forced draft checkpoints; queued IndexedDB/local storage remains the main persistence path. Existing storage namespace retained for compatibility.
- Automatic graphics scale uses recent drawn-frame statistics and CPU time, with a mobile target of 30 FPS and desktop target of 60 FPS (or 30 FPS cap).
- Explicit measured-performance gate in Settings, pending until 90 samples.
- Canonical service worker cache keys, separate version cache; optional online bootstrap failure no longer blocks local play.
- Resume resets frame scheduling/input; avoids redundant attack-button DOM writes.

## Release checklist (manual; not yet verified)
- Safari iPhone: 30 FPS target, movement, camera, attack, jump, air attack, swapping weapons, background/foreground.
- PC: 60 FPS target, keyboard/mouse and builder.
- Save a world, reload, recover a draft after closing/backgrounding, export/import, undo/redo.
- Play campaign, complete quest, open loot, checkpoint/death, gate logic, verify completion and profile.
- Confirm public GitHub Pages deploy and test both renderer fallbacks.
- Verify visual weapon grip and animations in live renderer. Do not treat source checks as device certification.
