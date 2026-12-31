# WorldForge 3.0.7 — Landing-synced aerial animation

The existing two-handed sword plunge and hammer smash play their original windup and downward strike, hold the impact pose throughout the remainder of airborne movement, and start recovery only when the physics state reports grounded=true. Recovery holds contact for 70 ms then blends to the base animation over 260 ms. Ground attacks and build mode clear the overlay. Damage timing, cooldown, gravity, jump trajectory, input, weapon grip and collision are unchanged. Existing v3.0.6 palette and material, v3.0.3 motion and combat, and original GLB are reused.

Tested state transitions for both weapons, including long falls, early landing, and no restart while the original attack signal persists. Real browser animation and terrain clipping still require in-game testing. Previous versions retained.
