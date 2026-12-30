# Optimized WorldForge environment assets

All fifteen models preserve original mesh data and embedded 2048x2048 base-color JPEGs. Unused normal/metallic-roughness textures were removed; flat roughness and metallic factors replace them. Combined binary size: 14,165,032 bytes (original 66,627,464 bytes). Original PBR GLBs remain unchanged in v2.1. Mobile loader resizes color maps to 512px before GPU upload (256 in low mode); desktop uses 1024px. Browser testing still required.
