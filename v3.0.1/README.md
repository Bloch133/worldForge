# WorldForge 3.0.1 — Adventurer movement and material test

Uses existing v3.0 Asset 001 GLB without changing its vertices, texture files, world physics, player speed, collision or scale. Uses v2.1.13 gameplay and UI base.

- Actual grounded travel drives gait phase; two-link knee/ankle IK with linear stance travel and smooth swing.
- Walk/run blending, body lean, alternating arms, distinct airborne tuck/extension, landing bend, windup/strike/recovery for attacks and build.
- Weapon grip adds +90 degrees around local Y.
- Character-only soft material: low metalness, high roughness, reduced normal strength, modest base-color emissive fill. Compare `?heroLook=original` and `?heroLook=texture` (unlit base color diagnostic).
- Uses uploaded GLB at ../v3.0/assets/characters/001-adventurer-m.glb. No new binary needed.

Limits: analytical foot placement is relative to flat ground; no terrain raycast per foot. Foot sliding can remain on turns, steep slopes and speed transitions. Visual Safari/device test and sword orientation confirmation pending. No new LOD or texture repaint. Previous versions retained.
