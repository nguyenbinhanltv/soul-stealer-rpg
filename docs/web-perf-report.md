# Hồn Kiếm web performance

Baseline `83bc316` → optimized `f3fd3ff`. **Mean FPS improved 19.5% on the software renderer.** Hardware FPS and thermal behavior remain unmeasured. No gameplay, GLB, texture or shader-quality tier was replaced.

## What changed

| Metric | Original | Optimized |
|---|---:|---:|
| Encoded resource bodies through title, bytes | 13,364,146 | 12,466,042 |
| Title GLBs, count / decoded bytes | 14 / 12,571,328 | 12 / 11,724,220 |
| Title JS, decoded bytes | 1,994,682 | 1,920,826 |
| Cold navigation to title, Low | 7.03 s | 4.46 s |
| Navigation through late preparation, Low | 9.80 s | 10.32 s |
| Mean / median frame, Low | 526.2 / 515.9 ms | 440.3 / 413.9 ms |
| p95 / p99 frame, Low | 1498.4 / 1683.3 ms | 1225.1 / 1563.3 ms |
| Mean FPS / 1% low FPS | 1.90 / 0.594 | 2.27 / 0.618 |
| Median JS frame submission including driver waits | 6.5 ms | 5.6 ms |
| Mean calls / triangles, all passes | 101.1 / 965,991 | 94.5 / 880,262 |
| Peak resident geometries / textures / linked programs | 99 / 76 / 135 | 96 / 71 / 135 |
| V8 GC events / total duration | 34 / 72.1 ms | 29 / 61.2 ms |
| GC events over 5 ms / longest | 3 / 16.5 ms | 3 / 18.9 ms |

These are single paired runs of local Vite production previews in fresh Chromium 156 processes on Linux, four CPU cores available, SwiftShader WebGL2, 480×270, DPR 1. Software rasterization dominates timings. The small tail sample and **longer maximum GC pause** warrant repeat hardware tests. The title arrives earlier, but full background readiness took 0.52 s longer. A late fight still waits for its models. Resource Timing sums navigation and completed response bodies, excluding headers. One 22,320-byte font finished on different sides of the title marker. Preview served uncompressed GLBs. Production nginx enables gzip. Offline gzip level 6 estimates 6,188,319 → 5,883,645 bytes for initial GLBs alone.

## Rendering and visual parity

High kept its original 4× MSAA at DPR 1, 2048 shadow map, half-scale planar reflection, six bloom levels, final grade, full particle density and ink effects. Adaptive adjustments were disabled for comparison. The same seeded spring encounter ran against ten spawned opponents. The harness samples the game canvas before compositing the React overlay. Three High slash frames were compared as 8-bit RGB pixels.

| Simulation tick | Calls before → after | Triangles before → after | Largest channel difference |
|---|---:|---:|---:|
| 32 | 138 → 127 | 1,499,546 → 1,389,711 | 0 / 255 |
| 51 | 143 → 132 | 1,403,580 → 1,289,033 | 1 / 255 |
| 68 | 143 → 132 | 1,403,586 → 1,298,618 | 1 / 255 |

No pixel exceeded one channel level. This covers slash silhouettes, water, lighting and impact effects in that encounter. Boss sequences, other seasons, print/ink picture mode and physical mobile GPUs need separate visual review. Mean shadow triangles rose from 441,309 to 445,133 as some static meshes now cull together. Mean main-scene triangles fell from 524,670 to 435,117.

## Decisions by pass

1. Preload the manifest, stream decoded bytes into exact buffers and report whole-percent progress. Keep versioned model URLs. Fetch the procedural sound bank alongside models. Defer boss renderer code and the kasa/brute pools and assets until after title. Existing Inspector and engine splits remain.
2. Merge opaque diorama pieces per material. Keep dynamic skinned enemies pooled with separate pose and damage controls. Rehearse one per species. Compact visible tree instances independently for the pond and main camera, keeping off-camera shadow casters.
3. Skip expired ripples and unpopulated particle slots, out-of-range light math, zero-strength grade effects and redundant clears. Retain moving shadows and original bloom. **Settings → Picture → Adaptive quality** defaults on as before. Off restores the selected tier and fixes resolution within the original High / Medium / Low DPR caps of 2 / 1.5 / 1.
4. Reuse frame, pose and meter storage. Combine HUD, debug and performance updates in the existing 12 Hz store publication. Keep 60 Hz simulation on the main thread. No measured justification for worker synchronization overhead.
5. Cancel hidden frames, reset clocks on return, guard overlapping context restores, release inactive reflection targets and close bitmaps decoded after disposal. The single arena reuses shared pools across waves. A Chromium smoke test spawned both newly deferred species, simulated tab hiding, forced WebGL loss and restoration, then disposed twice. Hidden frame counters stayed fixed. Recovery returned to pause. Zero geometries, textures or canvases remained.

## Verification

Production build and TypeScript checks passed. Vitest passed 1,143 tests in 82 files and four additional loader tests run separately. The asset contract passed for 25 GLBs. The built gameplay rules file was byte-identical to the original. The standalone profiling script reproduced the three optimized PNGs byte for byte. The full 52-part headless game walkthrough was not run.

## Reproduction and P2

Use Node 24 and the pinned pnpm lock. Build each revision separately with `pnpm build` and preserve its dist folder. Run the optimized checkout's harness once per build and per mode. Set CHROMIUM to a local Chromium executable or install Playwright Chromium.

```sh
node scripts/verify/profile.mjs dist artifacts/after timing
node scripts/verify/profile.mjs dist artifacts/after visual
node scripts/verify/profile.mjs /tmp/original-web artifacts/before timing
node scripts/verify/profile.mjs /tmp/original-web artifacts/before visual
```

Timing drives one 1/60 s update per displayed frame after late loading, spring seed 321. Discard the first ten frames including captures. Summarize the next 105 RAF intervals. FPS is 1000 / mean ms. Percentiles use nearest rank. The 1% low uses 1000 / mean of the slowest two intervals. GC is the sum of complete MinorGC and MajorGC trace durations in microseconds across all 115 frames. Visual mode seeds cosmetic randomness per sample and advances extra undrawn ticks. Its readback timing is excluded.

Next, repeat several longer runs at native resolutions on desktop and mobile GPUs. Investigate major GC allocation stacks and shadow caster partitioning first. The GameApp chunk remains about 903 kB uncompressed. All 25 source GLBs already use mesh quantization and four have embedded WebP. Test lossless Meshopt with a configured decoder against gzip, including worker startup and CSP. Do not stack Draco on the same primitives. Evaluate KTX2 only with a supported transcoder and alpha, color-space and mip comparisons against the custom WebP loader.
