# WorldForge 1.6.0 — Terrain Foundation

- Schema 2 adds an authoritative 93×93 heightfield (0.25 world-unit spacing; signed centimetres). Existing 23×23 world extent retained to preserve campaign pacing and object placement.
- One indexed triangle surface, smooth vertex normals, blended ground colors, neutral detail texture, and separate animated water plane. Heightfield is not a stack of terrain blocks.
- Legacy world migration preserves object locations and centres; smoothstep between old heights and tapered outside edges. Same triangle interpolation drives terrain collision and brush picking.
- Click-based circular raise/lower/smooth/flatten/water tools and transitional material seeds. Continuous strokes, per-pixel texture splatting, free object transforms, expanded worlds and IndexedDB are later milestones. Objects currently remain on their legacy placement grid.
- Legacy 3D and simplified 2D fallback use the new terrain data. Versioned localStorage saves; original versions are read-only migration sources. Export/import available.
- Community publishing of schema 2 is intentionally blocked until compatible backend exists. No new server deployment.
- Device/browser visual test and frame-rate benchmarking pending; no claim of finished 2.0 graphics.

- Fresh Emerald Isles demo receives gentle large-scale relief; imported saves remain unchanged. Water is offset 1 mm from the quantized height samples to prevent coplanar water/land faces.
- Reproducible pure-terrain assertions: node tests/terrain-1.6.0.mjs.
