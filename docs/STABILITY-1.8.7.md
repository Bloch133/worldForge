# WorldForge 1.8.7 acceptance checklist

- iPhone Safari: portrait and landscape, start each campaign, test joystick, jump, attack, pause/settings/resume, 30 and 60 FPS, large controls, low graphics, default GLB and classicHero fallback. Create a test world, save/reload, favorite, duplicate, rename, export/import, delete only a test copy.
- PC WebGL: WASD, arrows together, ZQSD preset, action keys, shadows, resize, context-loss recovery. Test quests, all campaigns, one-time achievement rewards and retained records.
- Storage: export important worlds before testing. Shared save namespace remains; simultaneous edits to the same key are last-writer-wins. Check failed save and draft recovery.
- Offline: prime the version online first; GLB/CDN files cache after loading. First-ever offline launch is not guaranteed.
- Community requires a compatible HTTPS server; schema-2 publishing remains deferred.
- Actual Safari/GPU/device checks required before production release; visual character polish and modular wardrobe are deferred.
