# WorldForge 1.9.3.1 — Third Person & Motion 2

- Integrate Motion 2 with three rotating single-hit attack variants; approved idle retained.
- Close behind-player spawn camera, low pitch, scale-aware zoom, drag orbit and camera-relative controls. Smoothed follow, approximate solid/terrain obstruction and gradual zoom recovery. Restore editor view on return. 2D remains top-down.
- Independent GitHub Pages version; old v1.9.3 unchanged. Device and visual checks pending.

# WorldForge 1.9.3 — Motion 2 (animation preview)

- Preserve the approved idle clip exactly. Replace walk/run/sprint with baked sagittal two-link foot trajectories, explicit stance and swing phases, counter-swinging arms and chest rotation. No terrain-aware IK.
- New launch/apex/fall/landing keyframes with coordinated limb poses and 280 ms visual landing. Preview plays a full ballistic-style jump and landing.
- Rotate through three single-strike upper-body animations (side swing, backhand, overhead) on consecutive successful attack inputs. Damage, cooldown, reach and movement unchanged. Preview supports each strike separately.
- Animation quality still requires visual validation. Original GLBs and live v1.9.3 remain unchanged.

# WorldForge 1.9.3 — Character Animation Overhaul (development branch)

- Continuous speed-based Idle/Walk/Run blend with shared normalized gait phase and normalized, interruptible layer weights. Rest channels filled from the actual rig so sparse clips do not retain unrelated poses.
- Separate upper and lower body layers; grounded attack uses the upper layer while legs continue locomotion. Jump/fall, land and build reuse original authored clips and have faster visual transitions. Bounded chest lean follows speed and turning.
- Standalone `animation-studio.html` for orbit, zoom, playback rate, speed, direction and animation selection. Existing mobile/desktop GLBs, gameplay tuning, save schema and fallback character retained.
- Runtime-enhanced idle, walk, run, jump, landing, attack and build clips; a separately keyed Fall sequence and derived Sprint clip in the studio. Original GLBs preserved; ?originalClips provides a comparison with the source clips.
- Sprint is a visual preview only (no new movement control). True terrain foot IK, weapon-specific clips and skin-weight repair remain deferred. Visual and performance validation on actual devices remains pending.

# WorldForge 1.9.3 — Visual Polish

- Adventure (default), Classic and Golden Hour lighting profiles in 3D settings. Refined sky, fog, sun/ambient balance and water tint; generated soft contact shadow in editor or with real shadows disabled. No new asset downloads.
- Increase house door frame to 0.80 units and reshape the facade trim/window placement; unchanged object transforms, house collision and overall dimensions. Default hero nominal height is 0.775 units. Larger hero scale options still require proportion review.
- Normalize animation blend weights, handle interrupted blends, stop old actions, and start initial clip at full weight. Original rig/GLBs and clips unchanged; skin weight/gear issues and visual device validation remain pending.

# WorldForge 1.9.2 — Gameplay & Builder Polish

- Add world structural diagnostics for start, goals, objectives, NPC quests, gates, underwater objects and invalid logic references. Builder playtest blocks invalid spawn/main quests and allows confirmation for warnings; official campaigns retain their normal launch path. This is not a reachability solver.
- Reset official play identity when returning to the editor; edited campaigns become dirty independent projects. Preserve recovery on pause/visibility/mode changes; reject stale async imports and prompt before replacement. Existing single recovery slot and last-writer-wins same-key storage limitations remain.
- Real device testing pending; no new assets or changes to combat balance.

# WorldForge 1.9.1 — Performance Optimization

- Reuse sphere topology, generate each ellipsoid vertex and normal once instead of repeatedly evaluating adjacent triangles, reuse dynamic arrays, avoid temporary typed-array copies in Three.js, and cache immutable background geometry. Skip collected crystals and loot before geometry generation, keeping open chests visible. Avoid unused terrain sampling in Three.js and duplicate canvas resize.
- Mobile auto pixel budget 1.25M; performance mode 0.65M mobile / 1.1M desktop; high quality retains previous resolution cap. Diagnostics include canvas pixel count, topology cache and dynamic prop counts. Actual FPS gains not measured. No character mesh LODs or gameplay changes.

# WorldForge 1.9.0 — Beta Foundation

- Phase-locked 30/60 FPS frame scheduling, cap-aware adaptive resolution, and reduced redundant camera projection and static environment updates. Simulation remains independent of draw scheduling.
- Local diagnostics panel reports recent active-frame FPS, P95 interval, CPU time, renderer/model state, draw calls, triangles and storage backend. No telemetry or account data transmitted. Copy report for manual testing. Real device measurements pending.
- Prior v1.8 releases, save namespace, GLB assets and deferred character tasks retained.

# WorldForge 1.8.7 — Stability & Release Candidate

- Fix keyboard aliases and AZERTY action handling; avoid accidental keyboard actions while using form controls. Add bounded GLB loading and validate required clips before desktop-to-mobile fallback. Clear old animation state when switching characters.
- Merge unrelated saved keys transactionally, parallelize old-save lookup, preserve unsaved data on failed saves, protect worlds during library/online operations, cache validated library previews, and improve network/cache handling.
- Real-device GPU, offline and acceptance testing remain pending; not production-ready.

# WorldForge 1.8.6 — Settings & Accessibility

- Persistent graphics, frame cap, shadows, FPS overlay, camera sensitivity/inversion, joystick dead zone, touch handedness/size, keyboard presets, optional synthesized sound effects and volume. High contrast, larger menu/HUD text, reduced decorative motion and visible keyboard focus. Mobile settings entry and active adventure resume. Existing save namespace, character model and gameplay rules retained. Device testing pending; no background music, complete screen-reader gameplay, or free key remapping yet.

# WorldForge 1.8.5 — World Browser & Library

- Search, filter and sort official adventures and local worlds. Local library favorites, map previews, rename, duplicate, direct JSON export/import and capacity display; existing save IDs, profile records and world schema retained. Optional server world list has search and sort, without new server functionality. Previous versions and rigged character assets preserved. Device testing pending.

# WorldForge 1.8.4 — Achievements & Unlockables

- 12 permanent achievements, progress bars, filters, claim-once bonus XP and 12 selectable profile titles. New achievements use existing profile statistics and saved-world counts; titles require no 3D asset changes. Existing progress and character assets retained. Real browser/device testing pending.

# WorldForge 1.8.3 — Player Profile & Progression

- Editable local player name, rank, existing 250 XP level curve, campaign and custom records, last 12 completed runs, new run/quest XP and completion counters. Existing save namespace, XP and best times preserved. Character customization and wardrobe deferred until compatible assets are available.
- First/repeat completion and one-time quest XP rules retained. Level-up and record notifications added. Real device testing pending.

# WorldForge 1.8.0.5 — Character Overhaul

- Adventurer V4.1 GLB assets with rig and animations, quality selection and legacy fallback.

# WorldForge 1.8.0 — Main Menu & Interface

- Fullscreen launcher, eight menu pages, featured campaign, creator entry points, current hero summary, profile overview, settings persistence and active-run resume.

# WorldForge 1.7.7 — Stability & Release Candidate

- Hazard and jump fixes, bounded physics substeps, adaptive dynamic mesh detail, efficient HUD/mesh updates, mobile modal improvements and bounded storage writes.

# WorldForge 1.7.6 — Adventure Worlds

- Three new editable campaign worlds, bespoke terrain, missions, combat, treasure, logic and campaign completion tracking.

# WorldForge 1.7.5 — Visual Logic

- Four-node visual event chains, object links, conditions, delays, gate overrides, controlled platforms, enemy activation and messages.

# WorldForge 1.7.4 — Inventory & Rewards

- Adventure-local inventory, gold, healing potions, shield charges, unlockable existing weapons, configurable chests, pickups and quest loot.

# WorldForge 1.7.3 — Quest System

- NPC main/side quests, collect/defeat/checkpoint objectives, quest log, turn-in, persistent once-per-world/NPC XP rewards and builder configuration.

# WorldForge 1.7.2 — NPC & Dialogue

- Placeable NPCs, three visual roles, static/patrol behavior, two editable branching replies, portraits and proximity interaction. Local dialogue history for future quest integration.

# WorldForge 1.7.1 — Enemy AI

- Three configurable enemy types, patrol/chase/windup/recovery/return states, runtime positions, local obstacle avoidance and readable attack warnings.

# WorldForge 1.7.0 Combat & Weapons

- Directional melee combat, sword and hammer, enemy health and defeat, touch and keyboard controls.

# WorldForge 1.6.6 World Scale

- Smaller characters, scale-aware controls/camera and isolated previous-save migration.

# WorldForge 1.6.5 Stability & Release Preview

- IndexedDB storage, draft recovery, adaptive resolution, buffer reuse and graphics fallback.

# WorldForge 1.6.4 Environment Integration Preview

- Terrain-aware instanced vegetation, wind, shoreline foam, animated water, six new props and detailed environment meshes.

# WorldForge 1.6.3 Builder Interface Preview

- Full-window studio UI, mesh-derived thumbnails, search, categories, mobile drawers and camera pan.

# WorldForge 1.6.2 Object Builder Preview

- Independent free object placement and transforms, preview, migration and updated gameplay collision.

# WorldForge 1.6.1 Sculpt & Paint Preview

- Continuous adjustable brushes, normalized six-material texture painting, water/drain tools and camera separation.

# WorldForge 1.6.0 Terrain Foundation Preview

- Continuous indexed heightfield; schema 2 migration; shared terrain collision; organic brush and separate water.

# WorldForge 1.5 Character Preview

- Analog joystick; articulated Adventurer and Builder; locomotion, jump and landing animation; character choice and versioned saves.

# WorldForge 1.4 Environment Preview

- Separate textured terrain, exact picking and builder cursor; six ground materials; revised procedural environment assets and animated water.
- Visual device testing pending.

# WorldForge 1.3 Engine Foundation Preview

- Three.js renderer, light and shadows, one surface per terrain tile, original gameplay retained.
- Browser/device validation pending.

# WorldForge 1.2 Mobile Preview

- Automatisk skærmfyldende spiltilstand på mobil.
- Kompakt HUD og mission på anmodning.
- Mobilmenu med pause, genstart, editor og spilcenter.
- Touchstyring i både stående og liggende format, med safe areas.
- Opdateret webapp-manifest, iPhone-ikon og cacheversion.
- Bevarer spilindhold og lokale gemte verdener.

# WorldForge 1.1 Stylized Preview

- Ny visuel retning inspireret af en blanding af klassisk Gameglobe og Fortnite
- Mere farverig og eventyrlig UI
- Forbedret terræn, skyer, vand, træer, huse og rekvisitter
- Mere spilagtig helt og mere levende 2D-reservetilstand
- Bevarer samme editor, touchstyring og lokal lagring som 1.0.1
