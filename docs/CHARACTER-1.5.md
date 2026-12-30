# WorldForge 1.5 — Character Preview

- Continuous virtual joystick: radial dead zone, analog speed, diagonal normalization, simultaneous jumping and camera drag, pointer capture and reset on cancel, pause, mode change, blur and visibility changes. WASD/arrow keys remain on PC.
- Two original procedural articulated character prototypes: Adventurer (goggles, scarf, sword, backpack and lantern) and Builder (magenta hair, apron, hammer and equipment). Select the character in the editor; skin/hair/outfit/headgear customization remains.
- Character meshes are persistent Three.js groups with shoulder and hip pivots, idle/walk/run/jump/landing and builder swing animations. No production GLB/FBX rigs or texture maps yet; cosmetic equipment, no combat added. Legacy and 2D modes retain simpler character representation.
- v1.5 saves isolated from v1.4 and earlier, with backward read fallback. The server accepts hero selection and magenta hair; deployment of an online server remains separate.
- Requires browser/device visual and performance checks. The concept images remain the target, not a claim of final art fidelity.
