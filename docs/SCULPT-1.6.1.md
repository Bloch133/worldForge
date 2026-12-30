# WorldForge 1.6.1 — Sculpt & Paint Preview

- Continuous circular strokes on touch/mouse, a 65 ms stationary repeat, interpolated moving stamps, and adjustable radius (0.5–4 world units), strength (5–100%) and softness (5–100%).
- One undo record per changed stroke; 24 full-world snapshots to bound memory while the new paint map is included. Flatten uses the initial stroke height. Water lowers land; Drain raises submerged ground. One common sea level, no local elevated lakes.
- Six normalized material weights per sample (129×129), packed into 30-bit integers. Two RGBA data textures and six procedural material textures are blended in one opaque shader; no competing terrain planes. The fallback uses blended colors.
- Camera and editing modes separated, right mouse orbit, two-finger pinch/orbit, cancellation and visibility handling. Static props are repositioned when a sculpt gesture ends; terrain changes are previewed at a throttled rate during the gesture.
- Existing worlds migrate from earlier seeds; schema 2 extended with optional paint data; versioned localStorage remains. Free object placement and IndexedDB are not yet implemented. Online publishing remains blocked for schema 2.
- Device/browser visual testing, actual GLSL compilation and frame-rate benchmarking pending.

- A 120 ms touch start grace period prevents accidental brush marks when a two-finger camera gesture begins. Quick single taps still paint on release.
