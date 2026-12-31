# WorldForge 3.2.5.1 — Slime Material Hotfix

View-dependent jelly opacity: 95% toward the center, 72% at grazing edges, smooth transition, wet highlights. This is a lightweight optical-thickness approximation, not volumetric rendering. Restores original GLB face alpha atlas and per-mesh UVs; discard masked pixels, force surviving pixels opaque, render after the jelly with depth testing and original facial morphs. Existing combat, audio, slime effects and performance changes retained. Syntax and material/shader contract tests passed; visual rendering on iPhone not verified.
