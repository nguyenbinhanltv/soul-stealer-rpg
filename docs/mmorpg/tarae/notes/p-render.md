# p-render: rendering, camera, light, world art, effects, performance

Repository: `soul-stealer-rpg` (branch `claude/gameplay-video-analysis-cbf569`, head `ac2364c`). Read-only mapping. No server, build, test or install was run, so every performance number below is quoted from the repository's own documents, not re-measured. All paths are relative to that root. There is no `.codegraph/` index at the root, so this was done with grep and reading.

## 0. The one thing to know first

There are **two renderers** with very different depth.

| | Lake arena | Open world (Bến Đèn) |
|---|---|---|
| Entry | `src/engine/GameApp.ts` | `src/engine/WorldApp.ts` + `src/render/worldView.ts` (705 lines) |
| Camera | `CameraRig` with framing, shake, kick, entrances, finale | about 35 lines in `WorldView.draw`, no shake, no kick, no framing of a boss |
| Hit-stop, slow motion | yes, `src/engine/feel.ts` | none |
| Effect systems | about 55 (`src/render/vfx/index.ts:56-128`) | arcs, glints, sparks, ribbons, hoof prints (`src/render/worldEffects.ts`) |
| Death | dissolve, two halves, ink, ring | death clip, 12 sparks, a halo |
| Sky, mist, rain, image-based light, great bell, gale | yes | none of them, only the leaf and mote layer |
| Shaders prepared before the first picture | yes (`PostPipeline.compile`) | no call to `compile` in any world file |
| Shared by both | `PostPipeline`, `stylize()`, `Environment`, seasons, quality governor, telegraph layer, water, models | same |

So a lesson about **impact, boss presentation or gore** is mostly "already there" for the arena and mostly "missing" for the open world. TARAE's open structure (packs, events on a route) maps to the open world, which is where the visual gap is.

## 1. Camera

### 1.1 Arena, live (`src/render/camera.ts`)

Shots, in metres, radians and degrees of vertical field of view:

| Shot | Line | Distance | Pitch | FOV | Used when |
|---|---|---|---|---|---|
| PLAY | :11 | 18.5 | 0.82 (47 degrees) | 30 | ordinary fight, yaw always 0 |
| BOSS | :12 | 22 | 0.78 (45) | 31 | a lord is about |
| COLOSSUS | :14 | 24.5 | 0.58 (33) | 33 | the giant |
| HUSH | :16 | 11.5 | 0.52 (30) | 30 | nobody left, sword sheathed |
| GATE | :20 | 20 | 0.76 | 31 | ghost gate |
| CALL | :28 | 26 | 0.55 | | ten thousand swords |
| MAZE | :33 | 31 | 0.74 | 33 | nine-tailed fox |
| ORDEAL / MARCH | :38, :40 | 23 | 0.66 / 0.62 | 32 | heavenly trial / night army |
| DEAD | :66 | 11 | 0.6 (yaw .25) | 30 | fallen |

- `arenaShots` (:21) exports play, boss, quiet and gate to the open world.
- **Boss framing.** `frameBoth` (:536) tries the points at `SHARES` .25 to .6 between ronin and boss (:95) and takes the shortest distance that keeps both inside `SAFE` (side .8, top .78, bottom .6, :69). Boss counts as 4 m tall out to 30 m (:71-72). A leap is anticipated: 4.6 m up, 38 m reach, 1.9 times faster (:80-83).
- **Room for arts.** Extra distance: blade wheel .12, boss art .10, offers .08, riding .07 (:85-91).
- **Follow.** Damped, with a look-ahead of 0.16 s of velocity. Optional `focusTarget` setting (default off) leans toward the threat and away from HUD panels (:349, :407).
- **Lens.** `fitLens` (:512) is composed for aspect 1.45. Narrower screens get more field of view and more distance.
- **Shake.** `shake()` adds trauma (:163), decays 1.7 per second and is squared (:385-386), amplitude .45 m. `kick()` is a push along the blow (:176). `shakeScale` follows the setting off / soft 0.4 / full.
- **Last of a wave.** `linger` (:187, `PARTING` :102): 1.15 s, 32% of the way toward the grave, at most 1.7 m, 11% nearer.
- **Boss entrance** (`src/render/entrance.ts:7`): comes 0.5 s, leaves at 2.05 s, goes 0.6 s. Low camera, pitch .03 to .1. Five scenes: warden, rival, dragon, giant, fox. Once per kind per run (`GameApp.ts:1676`). Simulation gets empty input meanwhile, and a test guarantees no boss strikes before the camera is back.
- **Finale** (`src/render/finale.ts:9,14`): stays 0.98 s, distance 8.4 to 7.3, pitch .045 to .075, fov 35, picks a side free of obstacles.
- `settings.looks = false` (default when the system asks for less motion, `settings.ts:98-100`) removes entrances, finale and linger.
- Haze thins as the camera steps back (`src/render/world/lights.ts:12,49`).

Tests: `tests/camera.test.ts`, `tests/entrance.test.ts`, `tests/stage.test.ts`, `tests/feel.test.ts`.

### 1.2 Open world, live (`src/render/worldView.ts`)

- Eye follows with rate 12 per second (:484), yaw fixed at 0, lens 0.1 to 90 m (:69).
- Shot is `quiet` within 5 m of the origin and out of combat (:499), `boss` or `gate` as soon as such an actor is within 14 m (:501-503), else `play`. Damp 4, or 2 when quiet.
- Zoom ×1.45 in portrait, ×1.23 in a duel, ×1.14 in a dungeon run (:507).
- Duel looks up to ±4 / ±2 m toward the rival, a dungeon ±2.2 / −3.2 to 1.7 m toward the court (:486-497).
- Short portrait phones lift the picture by up to 56 px so feet and tells stay above the touch HUD (:172-177).
- **No shake, kick, hit-stop, slow motion, entrance, finale or two-body framing.** `grep -nE "shake|feel|hitstop|vibrat"` on `WorldApp.ts`, `worldView.ts`, `worldActor.ts`, `worldEffects.ts` finds only gamepad rumble (`WorldApp.ts:207-209`, .62 on a parry, .33 when hurt, at most every 120 ms). A warden 14 m away can therefore sit at the edge of the frame.

## 2. Occlusion

- **Open world:** `src/render/worldCover.ts`. Trees, lanterns, bell, stalks and guild works register a radius and a height. Whatever is between camera and own fighter swaps **in one frame** to a clone with opacity 0.12 and no depth write (:14-25, :26-44). Only the own fighter is protected. A foe behind a tree is not.
- **Silhouette:** `src/render/actors/shade.ts` draws the ronin in soul colour through whatever hides him. In the world for the own player only (`worldActor.ts:218`).
- **Flying blades** that hide a foe about to strike are thinned by .67 (`src/render/stage.ts:35`).
- **Ink strokes** yield before foes that wind up, at most 8 of them, and are limited from 3 to 1 in brightness in the last 0.6 s of a red field (`src/render/vfx/clear.ts:21-27`).
- **Off-screen threats** in the arena get arrows at the rim that avoid HUD panels (`src/render/beyond.ts`, `src/render/vfx/beyond.ts`, `src/ui/panels.ts`). Not used by the world view.

## 3. Post chain and grading (`src/render/post.ts`, both renderers)

Order: HDR half-float scene with multisampling, bloom (soft threshold at 1.0, 6 mips, :33 and :44-79), then one grading shader (:81-169) with:

1. ring refraction (:126-135)
2. light sharpening 0.22 on the capped range
3. bloom
4. optional boss-coloured veil at the rim
5. hush / ink desaturation that spares danger and souls (:114-121)
6. vignette 0.62 (:153)
7. drain to grey, then the red rim of a hurt player
8. filmic curve ×0.74, half hue-preserving (:102-111)
9. per-season shadow and highlight tint
10. fade, colour space, dither 1.6/255 (:167)

- Feedback inputs: `hurt, drain, fade, still, ink, yellow, ring` (:172-183). The world uses hurt .62 (`worldView.ts:317`), drain .85 when dead and still .45 (:563-565).
- **Boss veil, behind a flag.** `weather()` (:244-252, called at `GameApp.ts:1374`), setting `weather`, default off, arena only. Phase 1 = .16, phase 2 = .36. Fox pink, dragon cyan, giant grey-green, rival violet, else amber. This is the only phase-driven grading in the project.
- Picture mode paints ink wash or woodblock print from the finished frame plus depth (`src/render/painting.ts`). Nothing of it exists during play.
- **Absent:** screen-space ambient occlusion, depth of field, motion blur, volumetric light, chromatic aberration. The only hits are in `docs/ue5/03-build-pipeline.md:33-34`, which tells the UE5 port to strip or avoid them.

## 4. Light and colour

### 4.1 Rule of colour (`docs/ARCHITECTURE.md`, Look; `src/render/palette.ts`)

- Cold cyan `#5ff0ff` is the player and souls. Hot vermilion `#ff3a1f` is danger. "The season owns everything else" (`palette.ts:240-242`).
- Warning colour is one shared `Color` changed in place, vermilion or yellow `#ffe11f`, through `setWarning` (:252).
- Elite traits are warm: aegis gold `#ffc25a`, volatile orange `#ff7420`, shade rose `#ff2a78` (:256). Blessings are all cold.
- Blade families: slash silver `#dcecff`, pierce blue `#5b9bff`, crush jade `#2fd08c`. Gold `#ffb52e` only for the last tier (:276-280). "Not red: red means danger."
- `TIER_GLOW` 0, 1.6, 2.4, 3.2, 4.2, 5.5. Above 1 blooms.

**For five-element gear:** fire (hot), and to a lesser degree gold and earth, collide with danger, elite traits and the last tier. An element palette must be told apart by shape or glyph as well as hue, and must not use vermilion or yellow at high saturation.

### 4.2 Seasons (`src/render/palette.ts:53-174`)

| Season | Key | Hemi | Fog density | Exposure |
|---|---|---|---|---|
| spring | 3.1 | 1.0 | .017 | 1.05 |
| summer | 3.2 | 1.05 | .017 | 1.03 |
| autumn | 3.0 | .85 | .019 | 1.0 |
| winter | 2.5 | 1.05 | .022 | .95 |

Each also has its own sky, rim, water, lantern, leaf and mote colours and two grading tints. The season changes as a wind front from the player outward (`src/render/environment.ts:16-17`: passage 3.3 s, change 2.2 s).

### 4.3 Dark light already exists: the omens (`palette.ts:186-220`, live in the arena)

| Omen | Key × | Hemi × | Extra |
|---|---|---|---|
| storm | .5 | .95 | fog ×1.25, clouds, rain, wind 1.5, lanterns ×1.15 |
| blood moon | .8 | .85 | moon ×3.2, red rim, ground kept dusky "or warnings would drown in it" |
| eclipse | .36 | .55 | "almost no light but that of one lantern" |

`paletteOf(biome, omen)` returns a finished palette. This is the closest existing thing to TARAE's dark natural light, and it needs no new light. The open world does not call it: `env.setBiome(season, x, z, true)` at `worldView.ts:481` never passes an omen.

### 4.4 Lights

- Arena: one directional light with shadow, ±15 m, moved in whole texels so edges do not crawl (`src/render/world/lights.ts:5,51-60`), one hemisphere, exponential fog, baked sky reflections (`src/render/world/reflections.ts`).
- Local lights are **not** three.js lights. `stylize()` reads 12 uniform slots: 8 lanterns and 4 flashes (`environment.ts:73-75`). Extra fragment cost is fixed, there are no extra draw calls. A fifth simultaneous flash takes the slot with the least time left (:188).
- Open world: key and hemisphere from the season (`worldView.ts:520-529`), shadow box ±20 m (:129), **not** texel-snapped (`light.position.x += p.x`, :527), so shadow edges can crawl as the player walks. PCF, normal bias .028.
- Open world lamps: up to 8 within 18 m, reach 4.5 m, power ×1.25 (`src/render/shore.ts:691-701`).
- Open world fog is a **constant colour**, `0x958696` or `0xb0dbe9` on the lake, density .024 (`worldView.ts:462`). It does not follow the season palette. Background is a flat `skyMid` (:123).
- **No day and night cycle** in either renderer (`day.?night|time of day|nightfall|dusk|dawn` in `src/`: only names).

### 4.5 Materials (`src/render/stylized.ts`)

Lit surfaces are capped at `LIT_LIMIT = 0.96` (:13, :231), bloom starts at 1. So only emissive things glow. Every lit material must go through `stylize()`: rim, triplanar grain, wet, snow, wind, flash, dissolve, aura, local lights.

## 5. World art

- **Arena diorama:** `src/render/world/diorama.ts`, one GLB of up to 90,000 triangles, merged per material, culled per cell for shadow and mirror (`cells.ts`). Flags default off: `staticShadows`, `distantLod`, `iceLut`.
- **Open world ground** (`src/render/shore.ts`): one 2048² canvas painted at start, stretched over 341 m (:41, :199), so about **6 texels per metre**. Tiles visible within 66 m (:676). Grass 10×8 patches with up to 350 tufts each (:319-346). Props placed by seeded random over 320 × 236 m (:287). No height, no decals, no baked occlusion except soft blobs.
- Dungeon hall reuses the diorama ground, scaled. `kiln` run = autumn, the other = winter (`worldView.ts:470-474`).
- Falling bamboo is a model that tips over (`shore.ts:677-683`). Its hostile lane is **not** part of the telegraph layer: it is drawn flat on the 2D canvas over the picture, with chevrons, in the warning colour (`worldView.ts:378-421`).
- Water: planar mirror with ripples (`src/render/world/water.ts`). In the world drawn only near the dock (<38 m), the ferry (<46 m) or the ice road (`shore.ts:727-732`).
- Weather: arena up to 190 motes, 70 embers (`weather.ts:49-50`), 1,500 leaves in a gale, rain. The world uses the layer in `field` mode with motes only, no rain, no gale.
- **Persistent marks:** arena scars (section 6.4). World: 64 hoof prints that last 1.5 s (`src/render/worldTracks.ts:5-6`). No footprints of people, no corpses, no blood pools.

### Blender workshop

`scripts/blender/models/*.py` (24 scripts), `lib/` (sculpt, clay, rig, paint), `ink/*.webp` for the brush atlas. Built with `pnpm assets:build`, checked with `pnpm assets:check` against `scripts/assets/contract.json`: names of nodes and bones, clip lengths within 0.03 s, triangles, draw calls, height, Khronos validator, hash in the manifest.

| Model | Max triangles | Max draws | Size on disk |
|---|---|---|---|
| ronin | 35,000 | 15 | 2.32 MB |
| vophu (fist fighter) | 35,000 | 12 | 1.73 MB |
| warden | 24,000 | 5 | 2.10 MB |
| giant | 26,000 | 12 | 0.77 MB |
| fox | 23,000 | 4 | 1.22 MB |
| gate | 18,500 | 8 | 0.73 MB |
| dragon | 16,000 | 3 | 0.54 MB |
| spider / toad / brute | 11,500 / 9,500 / 9,000 | 3 to 4 | about 0.45 MB each |
| kasa / husk / wisp | 6,000 / 5,000 / 4,000 | 3 to 6 | about 0.35 to 0.4 MB each |
| diorama / trees | 90,000 each | 14 / 16 | 2.73 / 3.16 MB |

Total of all 26 GLBs: 22,518,908 bytes on disk. Optional `?meshopt` variants (7.48 MB instead of 9.54 MB gzipped for 25 files, `docs/web-perf-report.md`).

## 6. Effects

### 6.1 Batching (`src/render/vfx/batch.ts`)

`RingBatch` (written once, animated in the shader from birth time) and `LiveBatch` (rewritten every frame). One draw call each. Capacities: sparks 1,500, ribbon rungs 4,800, stroke rungs 3,600, inks 240 (`inks.ts:11`), debris 180 (`debris.ts:94`), scars 48, telegraphs 28 (`telegraphs.ts:13`), numbers 26 of 5 digits (`numbers.ts:14-15`), bars 40, bolts 64, lightning 26 bolts of 12 joints. Counts scale with `quality.particles` 1 / .6 / .35.

### 6.2 Order and paint (`src/render/vfx/shading.ts:6-26`)

scar .4, seal .5, stroke .6, ink .62, **telegraph 1**, mark 2, reticle 3, wall 4, ribbon 7, soul and bolt 8, arc 9, spark 10, glint 11, bar 20, number 21, edge 22. Premultiplied "light and cover" paint with light capped at 5, so stacks do not burn out to white and stay readable on snow (:36-46).

### 6.3 Impacts (`src/render/vfx/impacts.ts`)

- Per hit: stroke of light 0.17 s, sparks along the edge, 3 ink blots, 3 slivers. Kill: dust, wisps, blots, embers, ring.
- `quake()` (:193): cracks, dust skirt, chips, drops, flash.
- **Blood policy** (:38): "Blood is ink here: what flies off is dark, and the light is the blade's." There is no red blood anywhere in `src/render`. "Blood" elsewhere is the name of an omen.

### 6.4 Dismember and scars, live in the arena

- `src/render/severed.ts` decides from events only (simulation unaware). A thrust never cuts in two (:26). Whirl -.16, rise 1.3, fall 1.12, One Flash -.62 rad.
- `src/render/actors/halves.ts` draws the skinned body twice and clips in the shader, inner face as ink with soul light. Pairs per kind: husk 5, wisp 2, kasa 3, toad 1, spider 1, brute 2, warden 1, mada 0 (`src/render/actors/enemies.ts:15`). At most ten draw calls more in a crowd.
- `src/render/vfx/scars.ts`: cut, arc, web, scorch, vein. 48 at once (:34), stay 17 s, wear 5 s (:36-37). Only on the dais. Cleared with season, flood and new run.

### 6.5 Warnings (`src/render/vfx/telegraphs.ts`), shared by arena and world

Circle, sector, line. Appear .14 s, the fill reaches the rim when the blow lands, snap .17 s, cancel .16 s (:14-17). Setting `patterns` (default off) adds stripes, dots or rings for colour-blind players (:236). World: `src/render/worldThreats.ts` turns network poses into the same `TelegraphState`.

### 6.6 Elites

Arena only. `enemyView.glow` (:381-408) mixes `TRAIT_COLORS` into eye glow and silhouette aura (`ELITE_AURA` .75), volatile beats like a heart, whoever stands behind an aegis gets a gold rim. `grep trait|elite src/world` finds nothing, so the open world has neither the rule nor the look.

### 6.7 Open world effects (`src/render/worldEffects.ts`)

- Within 19 m only. At most 6 swings and 9 bursts per batch of events, 18 flights (9 remote), other players' effects at .32 strength.
- hit = halo .19 s and 3 to 6 sparks. parry = star .34 s, 16 sparks, ring. death = halo and 12 sparks. palm = ring .26 s and 8 sparks.
- Hit flash on the body .52, warden .29, gate .13 (`worldActor.ts:162`).
- Numbers are text on a 2D canvas over the picture, at most 24 (`worldView.ts:336`, :422-444).
- Foreign figures beyond 16 m animate at 15 Hz unless they warn (`worldActor.ts:234-236`). Figures exist within 40 to 42 m (:531-536).

## 7. How a blow feels (arena, `src/engine/feel.ts`)

| Event | Shake | Kick (m) | Stop (s) | Crawl (s) |
|---|---|---|---|---|
| katana hit / crit | | .06 / .14 | – / .045 | |
| technique heavy / flank | .18 / .08 | .19 / .1 | .065 / .035 | |
| parry | .34 | −.24 | .10 always | |
| player hit | .5 | .3 | .07 | |
| player death | .7 | | .25 | 1.1 |
| crush blade impact | .34 | | .05 | |
| One Flash lands | .36 | −.22 | .10 always | |
| lord kneels | .55 | | .16 always | .8 |
| great sword falls | 1 | | .13 always | |
| ordinary kill by hand | .09 × heft | .05 + .06 × heft | .03 + .022 × heft | |
| three or more within .25 s | .36 | | .095 | |
| gate falls | .7 | | .12 always | |
| last of a wave | | | | .72 |

- Falls are weighted by `HEFT` (husk 1, wisp .8, brute 2.2), elites +.8, three within 0.25 s are one great blow.
- Stops are rationed: one in 0.28 s unless it weighs more (`GameApp.ts:1657-1664`). A stop halts only the **accumulator** (`GameApp.ts:1253-1259`), so the simulation, tapes and the server judge never see it.
- Settings: `stops`, `impact` off / soft / full, `slowdown`, `shake`, `flashes`, `looks`.

## 8. Quality, loading, memory

- **Levels** (`src/render/quality.ts:4-8`): high DPR 2, 4 samples, shadow 2048, mirror .5, particles 1. Medium 1.5, 2, 1536, .35, .6. Low 1, 0, 1024, no mirror, .35. Bloom on all. Touch starts at medium, others at high (:16).
- **Governor** (:37-119): gives up samples, then the mirror, then resolution in .1 steps down to .6. Slow above 1/48 s, smooth below 1/58 s. The first two only in calm.
- **World shadows** (`src/render/worldQuality.ts`): touch only at high, desktop from medium. So a phone at its default level has **no** cast shadows, just blobs.
- **Late models** (`src/render/late.ts:10-13`): 13 models after the title, `vophu` only on call. A fight waits if its model is missing.
- **Shaders:** arena compiles everything before the first picture because Safari drops the context after 15 s (`post.ts:294-333`). World files never call `compile`, so first sights compile on demand.
- **Cleanup:** every system disposes, tests expect zero geometries and textures after a soak, and a lost context must be recoverable.

## 9. Measured performance

The brief to trust code over docs matters here: `docs/web-perf-report.md` says "Hardware FPS and thermal behavior remain unmeasured", but `docs/mmorpg/playtest.md` holds **real GPU measurements on an Apple M4** and is the better source.

**Arena, Apple M4, Chromium with Metal** (`docs/mmorpg/playtest.md`, "So với sân hồ gốc"):

- 1600 × 900, pixel ratio 1: nine scenes at 60 FPS, at most **187 draw calls** with all passes.
- Medium 53 to 60 FPS (53 while the season changes), 1,473,272 triangles. Low 59 to 60 FPS, at most 132 calls, 983,567 triangles.
- Pixel ratio 2: ordinary fight 14.97 ms, warden 13.90, dragon 14.52, storm 16.06. **Almost no headroom at ratio 2.**

**Open world gate fight, 20 players, Apple M4** (same file, "Hiệu năng trình duyệt ở Quỷ Môn"):

- 1280 × 720 medium: 59.6 to 60.0 FPS, p95 17.6 to 18.0 ms, p95 draw calls 159 to 172.
- 390 × 844 low: p95 17.5 to 17.9 ms, calls 94 to 108. One unexplained stall of 1,058.7 ms.
- First entry p95 1,505 ms after pressing the button, 16 GLBs, 7.5 MB compressed.

**Not measured:** Apple M1 and any physical Android phone, which are the project's own reference devices (`docs/mmorpg/plan.md:417-422`: p95 at most 20 ms laptop, 33.3 ms phone, old mode at most 5% slower).

**Software renderer** (SwiftShader 480 × 270, Low, `docs/web-perf-report.md:7-17`): mean frame 498.8 ms, mean 94.49 calls, 865,338 triangles, 136 programs. Good for comparing builds, meaningless as FPS.

**UE5 port on M4** (`docs/ue5/09-mac-trial.md`): 44 to 63 FPS at 1080p uncapped, 432 frames above 100 ms in three runs. The document itself says the desktop budget is not met.

## 10. Gates that a change must pass

| Gate | Limit | Where |
|---|---|---|
| Title payload | below 13,750,000 bytes (last recorded 12,494,616) | `scripts/verify/budgets.mjs` |
| Draw calls | high sample ≤ 147, low ≤ 105 | same |
| Triangles | high ≤ 1,490,000, low ≤ 955,000 | same |
| Shader programs | ≤ 156 (136 recorded) | same |
| Picture | mean RGB error ≤ 4 on a 32 × 18 thumbnail of fixed poses, at most 3% of values off by more than 32 | `scripts/verify/profile.mjs`, `signatures.json` |
| Context loss and soak | zero left over | `profile.mjs`, `soak.mjs` |
| Any arena scene | ≤ 400 calls, ≥ 45 FPS on hardware | `scripts/verify/web.mjs:31, :3473-3476` |
| Models | contract, hash, validator | `scripts/assets/check.mjs` |
| CI | typecheck, tests, assets, build, browser matrix, world workflow | `.github/workflows/image.yml`, `world.yml` |

A changed base look in the arena (grading, light, water) trips the picture gate. Its references then have to be recorded again on purpose. The world view has no such picture gate and no draw-call gate, only the manual `scripts/verify/world-profile.mjs`.

Unit tests for this area: `camera, entrance, stage, feel, severed, ink, quality, budget, meter, late, loading, asset-scheduler, ring-batch, reflection-history, distance-lod, ice-lut, omens, season, settings, gallery, still` under `tests/`, plus `tests/world/pictures.test.ts`.

## 11. Where documents and code differ

1. `docs/web-perf-report.md` says hardware is unmeasured. `docs/mmorpg/playtest.md` has M4 numbers (section 9).
2. `docs/ARCHITECTURE.md` speaks of "eleven models in `LATE_MODELS`". The list has 13 (`src/render/late.ts:10`), plus `ON_CALL`.
3. `docs/web-perf-report.md` speaks of 25 GLBs. There are 26 now, with `vophu.glb`.
4. `docs/mmorpg/classes.md` marks stage 3 (fist animations, effects, class screen) as not done. The model is in and `rush` still borrows the sword thrust. That agrees with `worldActor.ts:195`.

## 12. TARAE lessons against what is there

| Lesson | State here | Cheapest hook | Cost and risk |
|---|---|---|---|
| Heavy impact | arena complete, world missing | reuse the pure table in `src/engine/feel.ts`, apply shake and kick only | world view only, no protocol change. No hit-stop online as the arena does it: the world runs on the server clock (own judgement, not tested) |
| Two-phase boss look | arena: veil behind flag, entrance, kneel, finale | turn `weather` on for the world warden, or drive `uGust` by phase | one uniform |
| Boss framing in the open world | missing | port `frameBoth` or a midpoint, as duels already do at `worldView.ts:486-497` | low |
| Dark natural light | omens in the arena | pass an omen or a zone veil to `env.setBiome` at `worldView.ts:481` | warnings must stay readable. Test in dark plus snow plus yellow |
| Fog as mood | world constant colour | copy `palette.fog` each frame at `worldView.ts:520-529` | trivial |
| Pools of light on a route | 8 lantern slots | lamps list in `shore.ts`, per-event strength | none, up to 8 |
| Champion packs readable at a glance | traits in the arena | `body.setAura` and `TRAIT_COLORS` in `worldActor.pose` | needs a server field in `Pose`, so a protocol version |
| Event visible from afar | none | one additive beam or `GuildWorks` style landmark | one draw call, must stay out of the warning layer |
| Aftermath on the ground | arena scars | give `Scars` a world context and drop its dais limit | one draw call, one more program |
| Gore | policy is ink | stay with ink, add halves to the world | up to 2 draws a pair, skinned twice |
| Element colours on gear | blade family colours | separate hue and glyph set, never vermilion or yellow | clashes with section 4.1 |

Note that the world death has neither dissolve nor halves (`dissolve` does not occur in `worldActor.ts`), so a kill in the open world is the weakest moment compared with TARAE and with the project's own arena.

## 13. Not verified

- Nothing was run. No statement about how the picture looks comes from a fresh screenshot.
- Shadow crawl in the world is inferred from the missing texel snapping, not observed.
- Hitches from on-demand shader compilation in the world are inferred from the missing `compile` call, not measured.
- Behaviour on M1 and on physical phones is unknown to the repository as well.
