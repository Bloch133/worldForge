# WorldForge 1.6.2 — Object Builder
- Independent object records (ID, continuous x/z, yaw, scale, logic channel); old cell objects migrate exactly once, retaining original locations and logic. Terrain cells retained as legacy material seeds.
- Place with translucent valid/invalid preview and explicit confirmation; select by approximate model bounds or footprint, move, rotate, scale, duplicate, delete, pipette; optional half-unit snap and nature variation.
- Shared transformed footprints for collision, bridge/block/platform surfaces and mission interactions; collected crystals tracked by stable ID. Legacy 3D and 2D use transformed positions, with simpler preview.
- Placement and transformations are undoable as single confirmed actions. Existing saves remain unchanged. Current map size and heightfield unchanged. Objects follow terrain height; overlaps other than exact centres and spawn are allowed for creative placement.
- No production GLB models, advanced mesh collider, multi-object selection, vertical offset or physics simulation. Backend schema 2 publishing remains disabled. Device and WebGL testing pending.

- Placement confirmation and cancel also appear directly in the viewport for mobile when the tool sidebar is hidden.
