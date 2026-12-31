# WorldForge 3.0 – Asset 001 integration test
Uses v2.1.13 engine/gameplay and the 2.2.1.1 reference UI, with a new animated GLB character adapter. No earlier version is overwritten.

## Add the approved binary
Upload the original mobile rigged GLB from ChatGPT to `v3.0/assets/characters/001-adventurer-m.glb`.
Expected size: 1,627,536 bytes; SHA-256: 21877246fe664f814e9b6a0055e004d90ffdc28ffd455ef921e9230dd185e149.
Until the binary is present, use the on-screen file selector to load it locally. The previous character is retained as fallback. No file is sent to a server by the selector.

Asset: 11,532 triangles, 22 joints, Idle/Walk/Run/Jump/Attack. +Y up, +Z forward, origin at feet. Legacy gameplay/collision/camera scale remains unchanged (1.55/1.8 visual conversion). Existing sword/hammer uses right hand socket. Baked skin colors and gear are fixed. Builder retains original character. Runtime Safari/FPS/weapon alignment and collision validation pending. Lantern texture and LODs are pending. This is a test version, not a production release.
