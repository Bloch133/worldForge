# Enemy AI
Three types: slime, forest hunter, stone guardian. HP, movement speed, detection and patrol radius and behavior editable per enemy. Telegraph, strike, cooldown, local obstacle checks, return radius and passive/guard options. No global navigation mesh, ranged enemies or multiplayer synchronization. Enemy movement and damage are runtime-only; saved placements are immutable. Old enemy instances migrate to slime defaults. Device testing pending.

Crystal Valley adds a hunter and guardian to the existing slime encounter. Run node tests/enemies-1.7.1.mjs for regression assertions.
