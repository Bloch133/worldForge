# WorldForge 1.3 — Engine Foundation (preview)

This is the first remake milestone, not the finished visual remake.

- Three.js r169 renderer with WebGL 2, directional and hemisphere lighting, shadows, fog and filmic color mapping.
- Existing world schema, editor, missions, physics, touch controls and 2D fallback preserved.
- Terrain now builds one top face per cell and only exposed sidewalls. No coplanar dirt/grass/water cubes.
- Procedural rounded shapes use greater tessellation; the production GLB characters, textured environments and terrain blending belong to future milestones.
- Use `?legacy` to compare with the original renderer (using the corrected terrain); `?2d` for fallback; `?quality=low` disables Three.js shadows.
- The pinned CDN dependency requires internet for the first 3D load; fallback remains available.
- Browser and device testing is pending. No claim of 30/60 FPS or final concept-art fidelity.

## Acceptance checks
1. Open a campaign, verify visible world and keyboard/touch controls.
2. In editor, paint grass/sand/stone/water repeatedly and raise/lower adjacent tiles.
3. Verify no flickering or intersecting surface at equal height; one active material per tile.
4. Save/load, export/import, play and complete a mission.
5. Compare landscape and portrait on iPhone Safari; check menu/mission overlays.
6. Verify `?legacy`, `?2d` and `?quality=low`.
7. Verify old worlds still load unchanged.

- Smooth analytical normals on rounded shapes; correct outward wall normals; preview saves use isolated keys and read existing 1.2 saves as a fallback.
