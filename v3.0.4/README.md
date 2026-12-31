# WorldForge 3.0.4 — Hero Material & Lighting Polish

Default `painted` look uses the existing Adventurer color atlas with increased chroma, contrast and gentle warmth, plus bounded matte directional shading. The hero bypasses scene exposure and specular highlights; no new scene lights, texture files or geometry. World materials, weapons, movement, collision and animation/combat modules from 3.0.3 are unchanged.

Comparison: `?heroLook=rich` (stronger palette), `?heroLook=matte` (conventional matte PBR), `?heroLook=soft` (3.0.3), `?heroLook=original` (source GLB material), `?heroLook=texture` (unlit atlas).

Limitations: painted shading uses fixed world-space light directions, so it does not respond dynamically to changing scene illumination. It preserves fog but not dynamic received shadows. Existing baked texture details remain unchanged. GPU shader compilation and real Safari appearance/performance require device testing. No new asset upload required.
