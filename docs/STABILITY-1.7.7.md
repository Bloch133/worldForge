# Stability & Release 1.7.7
- Water always respawns even during invulnerability (no extra damage), spikes no longer block other interactions while immune, jumps require grounded state, clear movement on pause and pointer captures on cancellation.
- Frame delta capped at 100 ms and split into <=25 ms physics substeps. Modal view draws at most five times/sec at unchanged dimensions; HUD clock updates without recreating menus. Adaptive geometry detail for dynamic ellipsoids on mobile/low quality; static geometry unchanged. Gate/switch state changes avoid terrain and environment regeneration in Three.js. Color conversion lookup and active buffer update ranges reduce upload work.
- Ctrl/Cmd-Z and Shift-Z or Ctrl/Cmd-Y undo/redo, guarded shortcuts while menus open. Mobile menu stacking and safe-area padding. IndexedDB write timeout with local fallback, storage isolated and migration from 1.7.6.
- Seven campaign definitions preserved. No new asset style or balance changes. Real Safari/PC GPU performance and manual game balance require device testing. This is a release candidate, not a guarantee of production readiness.

Modal HUD state is now synchronized at each open/close, instead of relying on periodic full interface rebuilds. In-progress canvas gestures are cancelled when opening a play overlay.
