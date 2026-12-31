# WorldForge 3.0.5 — Two-handed aerial combat

Sword plunge and hammer slam are new visual-only overlays on the existing skeleton, with overhead windup, downward strike at existing 42% hit marker, held follow-through and eased release. The second hand is solved against the actual weapon transform via two-link arm IK. Existing +90-degree grip rotation remains unchanged. Normal attacks, gait, player scale, jump physics, damage, cooldowns, world lighting and painted hero shading are reused from 3.0.3/3.0.4. No new GLB required.

Test notes: sword mesh points along local +Y (tip .847m); hammer head is at +Y .55m. Grip offsets use the existing rig sockets. Air impact still uses legacy timer, not terrain contact. Actual pose reach and left-hand skin deformation need visual testing on Safari; near full arm extension, IK may clamp. No forced downward movement, area damage, particle effects, or camera shake introduced.
