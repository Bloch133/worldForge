# WorldForge 3.4.8.1 — Startup Hotfix

Fixes a JavaScript temporal dead zone: PO.createObjectCache() ran before the PO module alias was initialized. Startup now initializes the alias first. Boot diagnostics preserve the original runtime error and script line instead of replacing it with a generic graphics recommendation. No saved world or quest format changes. 7 targeted regression/static checks passed; actual Safari startup not verified.

# WorldForge 3.4.8 — Advanced Quest System

NPC quests support up to three concurrent objectives, including crystals, enemies, checkpoints, switches, chests and NPC conversations. Existing one-objective worlds remain compatible. Builder has editable additional objectives, target selectors and validation; quest log filters and per-objective progress in dialogue, journal and tracker. Progress uses existing world-run events, including actions before accepting a quest. All objectives must be fulfilled before turning in; rewards and main quest completion follow previous rules. One quest per NPC, no cross-world persistence or sequential quest chains. 19 automated model/integration checks and game.js syntax check passed; real browser and Pages deployment not verified.
