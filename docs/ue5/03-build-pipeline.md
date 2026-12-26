# 03 · Reproducible import and builds

## Proposed editor-only job

1. Pin the source commit, Node/pnpm lock, Blender exporter, UE5 patch, plugins and SDK images in build metadata. Run assets:check and the exact/tape tests before extraction. Archive warnings by asset and code. Require a reviewed disposition for each. Read GLB nodes, primitives, skins, inverse binds, samplers and embedded images. Export arena constants, procedural driver requirements and event-to-cue mappings from the same rules revision.
2. Validate the [manifest](02-architecture-and-manifest.md) before opening the editor. Produce a dry-run diff keyed by stable ID, source hash, recipe version and profile. Fail collisions and unexpected deletes. Preserve manually authored Blueprints and masters outside generated packages.
3. Use an editor Python job invoked via the PythonScript commandlet to submit Interchange import tasks into staging. Test GLB skin and multi-clip support on the pinned patch. If fidelity fails, batch-export one skeletal FBX and one FBX per take through pinned Blender, retaining GLB material metadata. Preserve animated helpers and sample keys at source times plus 60 Hz checkpoints. Use a single axis and unit conversion owner. Verify a one-meter fixture and bind matrices before continuing.
4. Import body and detached rigid meshes separately. Preserve joint IDs, disable automatic bone stripping on critical chains, and handle shared skeletons only after bind hashes match. Bind hand and sheath sockets from the manifest. Keep animated sockets as bones when necessary. Bind named slots to material instances with packed linear masks and sRGB color. Generate collision debug components, cosmetic notify tracks, Niagara references and SFX cue bindings. Reject default materials and missing clips.
5. Generate Primary DataAssets for entity bundles, rules and effect catalogs, DataTables for flat rows, soft references and explicit Asset Manager cook dependencies. Resolve every target after cook with editor data stripped. Save a machine-readable report of hashes, sections, bounds, references and budgets. Promote only clean staging results. Repeat unchanged import and require zero semantic differences. Retain previous packages for rollback.

## Proposed per-profile ceilings

These are project budgets for the busiest gameplay view, including HUD, shadows and effects. Use the [shader limits](02-architecture-and-manifest.md) for each variant. Validate on actual hardware before locking them.

| Metric | Desktop Win DX12 / Mac Metal | Android Vulkan or supported GLES, iOS Metal | Reduction sequence |
|---|---|---|---|
| Internal resolution, sustained rate | 1920×1080, 60 fps | 1280×720 equivalent, 30 fps | Scale 3D to 80% / 75%, keep native UI |
| Draws / submitted triangles per frame | 1,200 / 2 M | 350 / 350 k | Instance repeated props, merge slots, reduce distant LOD |
| GPU residency / process working set | 4 GiB / 8 GiB | 512 MiB / 1.5 GiB | Trim streaming pool, unload off-stage bundles, cut mips |
| Texture pool / largest dimension | 2 GiB / 4096 | 256 MiB / 2048 | Halve prop textures first, preserve silhouettes |
| Hero triangles LOD0/1/2 | 40/20/8 k | 24/12/5 k | Simplify cloth and fingers first |
| Foe LOD0/1/2 | 25/12/5 k | 12/6/2 k | Bake decorative parts, retain attack cues |
| Active hero joints / section palette / influences | 160 / 128 / 8 | 96 / 64 / 4 | Bake secondary cloth, prune and redistribute weights, retest tip |
| Material sections per hero / foe / prop | 16 / 8 / 4 | 6 / 3 / 2 | Atlas common slots, instance within section budget |
| Shadows and lights | One directional, 3 cascades at 2048, two unshadowed local lights | One directional, 1 cascade at 1024, zero dynamic locals | Reduce distance then use baked light and blob shadows |
| HUD draws / Slate CPU p95 | 80 / 1.5 ms | 35 / 1 ms | Atlas, invalidate, drop blur and decorative animation |
| Input processing p95 / SFX voices | 0.5 ms / 32 | 0.5 ms / 12 | Coalesce motion only, prioritize warning and hit voices |

On unified memory report resident GPU resources and process footprint separately without summing them. Use lower limits on devices with tighter OS constraints. Any section splitting counts against both section and frame caps. Force the lowest LOD during socket tests. The 122-joint ronin needs a mobile reduction pass. Keep the full reference skeleton for source comparison.

## Cook matrix

* Desktop default deferred with conventional shadow maps, no required Nanite or Lumen. Strip expensive depth of field, motion blur and extra paint passes first. Test Windows D3D12 and native Apple Silicon Metal separately. Use BC7 color and BC5 normals where supported, cooked platform equivalents otherwise. Build Win64 with the engine-supported MSVC/Windows SDK and Mac on a matching Xcode host.
* Mobile Forward baseline with Mobile HDR off, no full-screen wash, SSAO, SSR, volumetrics or dynamic point shadows. ES3.1 denotes the UE feature level. Check the chosen patch's actual minimum GLES version. Never assume a GLES 3.1 device qualifies. Use Android Vulkan first and a separately tested GLES cook where supported. iOS uses Metal. Exclude incompatible devices explicitly.
* Consider Mobile Deferred only on supported high-tier Vulkan/Metal hardware if many lights warrant the G-buffer. Profile HDR, bandwidth, tile memory and anti-aliasing costs against the same caps. Stay Forward if any fail. Strip unused shader libraries and use device profiles for LOD bias, resolution and Niagara scalability.
* Android arm64 uses ASTC 6×6 color and 4×4 detail, ETC2/EAC fallback cook for non-ASTC hardware. Verify alpha and normal quality. Pin SDK, target/min API, NDK, JDK, Gradle wrapper and Android plugin to the UE compatibility matrix and current store rules. Run Turnkey checks, package development APK and signed release AAB, test split delivery offline.
* iOS arm64 uses ASTC with lower-resolution mips under pressure. Pin macOS, Xcode, SDK, minimum OS and Metal shader language together. Verify provisioning, entitlements, archive signing and physical-device install. Capture GPU traces on both Apple targets.
* For each profile use AutomationTool BuildCookRun with build, cook, stage and package phases after a project exists. Run Development for diagnosis and repeat in instrumented Test and final Shipping for cost and load checks. No editor Python or JS dependencies in shipping.

## Preview decision

Use offline Web snapshots and tape playback first. No embedded V8 planned. Only consider a desktop editor-only adapter if offline fixtures demonstrably block interactive diagnosis. Restrict it to local versioned snapshot exchange with a single simulation authority. Remove by P1 and fail CI on runtime linkage. Mobile consumes the same fixtures without a VM.
