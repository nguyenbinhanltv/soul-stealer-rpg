# Architecture

Hồn Kiếm is split into layers that only depend downwards. Each can be worked on, tested and replaced on its own.

| Layer | Folder | Depends on | Job |
|---|---|---|---|
| Simulation | `src/game` | nothing | Rules of the game: movement, blades, enemies, waves, progression. Plain TypeScript, fixed 60 Hz ticks, seeded randomness. |
| Rendering | `src/render` | `src/game` types and config | Draws the simulation with Three.js. Never changes it. |
| Interface | `src/ui` | the HUD store | React. Reads `HudState`, sends `GameCommands`. Never touches Three.js. |
| App | `src/engine` | all of the above | `GameApp` owns the renderer, the loop, input, and cleanup. |
| Assets | `scripts/blender`, `scripts/assets` | Blender 5.2 | Python models exported to `public/assets/*.glb`. |

## Contracts

- `src/game/types.ts`: simulation state, events, player input. Start here.
- `src/game/config.ts`: every tuning number that more than one module needs.
- `src/render/contracts.ts`: `SceneSystem`, the interface each visual feature implements, and `RenderContext`, what it is given.
- `src/ui/store.ts`: `HudState` and `GameCommands`.
- `scripts/assets/contract.json`: names, clip lengths and budgets each GLB must meet. `pnpm assets:check` enforces it.

## Conventions

- Metres, seconds, radians. Y up, gameplay on XZ. `facing` 0 looks along +Z and turns towards +X.
- In Blender: Z up, characters face -Y, and their left hand is on +X. The exporter converts, so in the game they face +Z.
- The walkable surface is y = 0. The pond surface is `WATER_LEVEL` (-0.06), so stepping off a slab reads as walking on water.
- The arena is a circle of radius 15 around the origin. The camera looks from +Z towards -Z.

## Frame

1. `GameApp` steps the simulation as many 1/60 s ticks as real time requires, at most five.
2. Events from those ticks go to every system's `onEvent`, in order.
3. `Environment` blends the season palette. Each system's `update` runs: world, then actors, then effects.
4. The camera moves. `beforeRender` runs, for off-screen passes such as the pond reflection.
5. `PostPipeline` renders the HDR scene, the bloom chain and the final grade.
6. About 12 times a second, a snapshot goes to the HUD store.

Views interpolate positions between `px/py/pz` and `x/y/z` by `frame.alpha`, so motion stays smooth on displays faster than 60 Hz.

## Look

- Lit materials go through `stylize()` in `src/render/stylized.ts`: rim light, stone grain, wet edges, snow cover, hit flash, dissolve.
- Bloom is selective by construction. `stylize()` caps lit surfaces at 0.96, and the bloom pass keeps only what is above 1. Only emissive materials and effect shaders can glow.
- Colour means something: cold cyan is the player and souls, hot vermilion is danger, and the season owns everything else.

## Camera

`CameraRig` eases between four shots: play, boss, title and fallen.

- In a boss fight it looks at a point between ronin and boss, from the shortest distance that keeps both inside the part of the frame the HUD leaves free.
- On screens narrower than 1.45:1 the lens widens and the camera steps back. The title only widens, because a ring of lanterns stands right behind it.
- The haze thins as the camera steps back, so distant views stay clear.

## Cleanup

Whoever creates a geometry, material, texture or render target disposes it. Systems release theirs in `dispose()`, `LoadedAssets` releases the GLB contents, and `GameApp.dispose()` runs all of it before giving up the WebGL context.
