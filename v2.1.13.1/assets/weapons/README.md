# Ruby Adventurer equipment
Original stylized low-poly game props based on the WorldForge sword and hammer concept renders. GLB 2.0 with embedded PBR materials, no external textures. Grip midpoint at local origin, weapon extends along +Y. Attach to RightHand via the grip socket and rotate +90 degrees about X (forward +Z). `generate.mjs` regenerates both binary models using Node.js. Both are cosmetic; existing combat values are unchanged. Visual grip alignment needs an in-game check.

The earlier .gltf concept meshes are retained for compatibility; the runtime loads the newer ruby-sword.glb and ruby-hammer.glb. Both GLB models have the same grip convention and use embedded materials. The legacy character uses the same binary assets with its own grip transform.

Version 1.9.3.9.2: shared grip socket Euler XYZ rotation [PI/2, PI/2, 0]. The original X alignment is retained and a 90-degree local Y rotation twists both weapon models about their handle axis. The previous Z adjustment is removed. Asset geometry, grip position and scale are unchanged.
