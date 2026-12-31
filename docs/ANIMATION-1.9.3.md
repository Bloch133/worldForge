# Character animation v1.9.3 – validation

This experimental branch preserves the seven original animation clips and both GLBs. It does not change player movement, physics, collision, saves or weapons. Walking and running share a normalized phase; upper and lower tracks are blended separately. Attack has an upper-body override while grounded, and Jump and the new runtime-keyed Fall clip are sampled separately by vertical velocity. Landing and Build use the original progress parameters with enhanced motion. Idle, walk, run, attack and build are derived from the source clips with bounded rotation/bob changes; Sprint is a faster, stronger derivative of Run for visual preview only. The chest lean is bounded and restored before every mixer evaluation.

## Run locally

From the branch root run `python -m http.server 8000`, then open `http://localhost:8000/animation-studio.html` in a WebGL-enabled browser. The existing Three.js CDN imports require internet access. Use `?heroQuality=mobile` and `?heroQuality=desktop` to compare models, or `?classicHero` to check fallback. Studio controls never read/write world saves.

## Acceptance on PC and iPhone Safari

1. Verify that the studio reports ready/mobile or ready/desktop, rather than legacy fallback. Orbit, zoom, pause, restart and switch every action. Check for mesh distortion, weapon placement and foot sliding.
2. Slowly adjust movement speed through idle/walk/run in speed test. Change direction rapidly. Verify no abrupt pose changes or persistent leaning after stopping.
3. Test running plus attacking, repeated attacks, jump/fall/land and building. Check both model qualities; compare with the baseline v1.9.3.
4. In the actual game test all of the above plus walls, slopes, spring pads, checkpoint reset, pause/resume, character appearance changes and old fallback. Check that collision and damage remain unchanged.
5. Capture FPS/CPU diagnostics at 30 and 60 FPS and compare against baseline on the same device. Do not claim a visual or performance improvement until this comparison is complete.

## Deferred

Independently authored replacement GLB assets, true two-bone foot IK, sprint gameplay/control, weapon-specific clips, and skin weights/gear repair require additional asset and real-device validation. The present work upgrades the controller and runtime clip variants, not the underlying character model. Use ?originalClips to compare source clip movement with the new variants in the same controller. Run node tests/animation-overhaul.test.mjs to check state logic.
