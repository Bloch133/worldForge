# WorldForge 1.6.5 — Stability & Release
- IndexedDB-backed atomic saves and localStorage fallback; isolated v1.6.5 state with read-only legacy migration. Debounced recovery drafts, explicit save acknowledgement, no silent eviction at 30-world library limit. JSON export remains necessary for off-device backups. Drafts are best effort on browser termination.
- Undo/redo retains world identity, validation before replacing a world, recovery before mode changes, and graphics error feedback with fallback links.
- Adaptive rendering resolution (55–100% of capped device pixel ratio), FPS readout, manual quality/performance modes. Reuse heightfield geometry and static mesh buffers; cache local prop meshes; skip shadow-map regeneration in builder. Hidden tabs skip rendering and reset frame timing.
- All existing gameplay, editor tools, 27 objects and environment options retained.
- Real device FPS, actual WebGL shader compilation and browser-specific storage recovery remain to be verified. No online server deployment.

- Scoped cache-first release assets, network-first navigation with fallback, optional pinned Three.js CORS cache. Offline operation requires successful initial caching. A failed IndexedDB read disables writes to that database to avoid overwriting unread data.
