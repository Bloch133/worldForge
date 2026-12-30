# WorldForge 1.6.4 — Environment Integration
- Deterministic automatic grass, wildflowers and reeds sampled from terrain height, slope, painted material and object footprints. Instanced meshes with subtle wind movement; low/auto/high/off quality options. Rebuild after painting or sculpting; hide during live strokes.
- Water shading with moving wave pattern and water-side shoreline foam derived from heightfield triangle intersections. Common sea level and opaque water retained; no reflections or waterfalls.
- Six new placeable environment props: bush, mushroom, barrel, lantern, market stall, temple ruin. Existing tree canopies, house foundations and details, bridges and rocks revised. All use procedural mesh geometry and the existing object library thumbnails/transforms.
- Small drifting ambient particles at high detail. No physical effects on gameplay. Original world dimensions, campaigns, controls and older preview files retained.
- Browser/WebGL shader compilation, visual fidelity and frame-rate testing remain pending; decorations are procedural, not production GLB assets. New objects cannot round-trip to older versions.

- Uniform random subsampling distributes budgeted vegetation throughout the map. Wildflower stems and fresh-demo environmental accents added; older saves are not modified.
