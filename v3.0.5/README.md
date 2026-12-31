# WorldForge 3.0.5 — Aerial Combat

Separate two-handed sword plunge and hammer smash animations for attacks initiated in midair. Weapon aims down near the existing 42% air impact point, holds follow-through, then smoothly releases into normal motion. Two-link arm IK places the support hand on the actual weapon handle. Weapon grip offsets and shaft axis are based on the existing hero and weapon GLB metadata. No extra models, textures or lights. Normal attacks, damage, reach, cooldown, jump physics, collisions, player speed, weapon socket rotation and v3.0.4 materials remain unchanged.

This is visual-only: impact is timed by the existing combat system, not actual ground contact, and there is no forced dive or shockwave. Hand IK clamps to reachable positions; grip alignment, clipping, motion and Safari performance require in-game testing. All prior releases retained.

Active implementation: air-plunge.mjs. The earlier air-strike.mjs draft is unused.
