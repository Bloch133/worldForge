# WorldForge 1.6.6 — World Scale

- Default character root scale 50%, optional 70% and original 100% in Verden → Din helt. Both character rigs, landing animation, legacy renderer, 2D and peer markers follow the setting. Save/export the scale with each world.
- Scale-aware speed, jump, spring, collision padding, camera height and distance. Keep terrain, bridge/block heights and mission geometry unchanged to preserve levels. Wider play camera framing; no actual terrain extent expansion.
- Existing 1.6.5 IndexedDB and localStorage envelopes read on first use; writes isolated to v1.6.6. Older worlds without scale use the new default.
- Character/door proportions are approximate stylized proportions, not measured GameGlobe dimensions. Device visual and WebGL testing pending.
