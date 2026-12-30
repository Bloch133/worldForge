# WorldForge 1.4 — Environment Preview

- Dedicated terrain mesh: exactly one opaque textured top per cell, grouped by material. No overlapping terrain cubes.
- Builder hover is a non-shadow-casting outline, not another tile. Terrain and other meshes do not receive shadows in build mode to avoid builder shadow acne; play mode retains shadows. Near plane increased for depth precision.
- Accurate ray-plane picking uses the nearest valid top surface. New dirt path and snow materials, in addition to grass, stone, sand and water.
- Deterministic procedural textures, animated water surface, rounded tree canopies, revised timber houses with blue roofs, flowers, rocks, bridges, fences and decorative portals. No imported production GLB art yet; water has no physical reflections or waterfalls. Portal is decorative, not teleportation.
- Preview saves use worldforge14 keys and can read v1.3/v1.2 saves; newer dirt/portal/fence maps are not backwards-compatible with the old editor.
- Older previews preserved. Browser/iPhone visual and performance verification still required.
- CDN Three.js r169 first load requires internet; legacy/2D fallback remain.
