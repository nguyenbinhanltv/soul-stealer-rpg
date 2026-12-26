# 05 · Web versus UE acceptance record

All boxes remain open until paired evidence exists. Apply the [content contract](02-architecture-and-manifest.md) and [profile ceilings](03-build-pipeline.md) together. Record commit, rules and asset hashes, engine patch, OS, hardware, graphics API, quality profile, camera, resolution and build configuration with each run.

## P0 reference and geometry

- [ ] Capture Web seed 12345 separately from tape bytes, initial options, loadout, biome, auto-slash setting and rules revision. Store per-tick decoded inputs, stable IDs, ordered events, timers, positions, health, RNG state and outcome. Record wall deltas, hitstop requests and interpolation alpha in a second trace. Repeat three times per target. Require identical authoritative results.
- [ ] Test origin, three basis vectors, asymmetric triangle, 90° turns and one-meter ruler. Require ≤0.1 cm position error, ≤0.1° rotation error, correct winding and no left/right inversion. Verify forward motion and screen direction independently.
- [ ] Sample every 1/60 s through idle, run, draw, slash_1–3, interrupted blends, dash and sheathe. Compare converted world matrices at equal pose time. Compute angular error as twice acos of the clamped absolute normalized quaternion dot. Require root and hand ≤0.5 cm and ≤0.5°, katana base and tip ≤1 cm and ≤1° on both platforms at every LOD. Reject duplicate weapons, jumps at attachment changes and cumulative drift after 100 cycles.
- [ ] Compare arena, all eight lanterns, bell, body and hurt discs and any capsules. Center, radius and endpoint errors ≤0.1 cm. Probe inside, exactly on and outside each boundary by 1 mm. Match Web inclusion, push direction and actor ordering exactly. Test both edges of a slash arc with different enemy radii. Ignore decorative mesh contact for damage.
- [ ] Delete a required socket, replace a hash, duplicate an ID, introduce a parent cycle, exceed a clip duration and break an SFX reference in isolated fixtures. Each must fail validation with ID and reason. Require zero silent missing-asset fallbacks, unexpected default materials, missing shaders or unresolved cooked soft paths. Log every intentional quality substitution by ID and profile.

## P1 combat, feel and controls

- [ ] Feed one tape tick per native step for at least 3,600 ticks, using additional fixtures if an encounter ends early. Compare canonical gameplay fields after each step in source units before float conversion. Require identical input bits, RNG draws, target, AI phase, damage, HP, spawn order, kills and final replay outcome. Investigate the first binary64 discrepancy before accepting ranked parity.
- [ ] Exercise presses one tick before, at and after slash buffering, landing, combo expiry, dash start and vulnerability return. Check combo wrap, held slash, whiff, parry, simultaneous hits and target death. Require zero tick difference for accepted inputs, action transitions, hit IDs and i-frame decisions. Use the observed countdown boundaries for 0.2/0.55/0.3 seconds.
- [ ] Replay identical wall deltas at 30, 60 and 120 Hz plus a 150 ms hitch. Compare steps per frame, five-step backlog reset, hitstop suppression, slow motion and foe clocks with Web at each cadence. Require identical frozen step counts, requested stall duration within 1 ms and visible resume within one displayed frame. Verify buffered actions survive a freeze.
- [ ] Align paired frames by event and camera. Require slash onset and peak flash within one display frame, projected arc endpoints within 2% of viewport height and impact SFX within 40 ms desktop / 70 ms mobile of the reference offset. Check no double cue. Review silhouettes, warning visibility, ink edges and dissolve at 0/50/100% with effects at minimum quality.
- [ ] Compare 100 presses per action including quick taps between frames. Require zero dropped or duplicate transitions. Measure physical input to first visible response with high-speed capture outside intentional freezes. p95 ≤80 ms desktop / ≤120 ms mobile. Check pad disconnect, remap, menu focus, three touches, cancelled drag, stick crossing, background/resume and two-touch fallback.
- [ ] Test 16:9 and 21:9 desktop plus 4:3 tablet and 19.5:9 notched landscape in both orientations. Require zero inset violations, overlapping active controls or clipped vital text. Confirm minimum sizes and HUD CPU/draw caps with Slate Insights.

## P1–P2 performance and release

Use a provisional Windows RTX 3060 and Apple M1 Mac, Snapdragon 778G Android and A13 iPhone baseline. Record RAM and driver versions. Add the slowest supported GLES device if that cook ships. Run packaged builds on hardware, with a matched Web run where supported. Warm up two minutes, then capture three ten-minute loops per profile. P2 adds 30 minutes of worst-wave play and 20 map reloads. Include the final thermal window. Exclude loading screens explicitly and report them separately.

| Required result per run | Desktop | Mobile |
|---|---:|---:|
| Frame work p95 / p99, excluding pacing waits | ≤16.67 / 20 ms | ≤33.33 / 40 ms |
| GPU p95 / game thread p95 | ≤14 / 8 ms | ≤28 / 12 ms |
| Peak submitted draws / triangles | 1,200 / 2,000,000 | 350 / 350,000 |
| Peak GPU resources / process RAM | 4 GiB / 8 GiB | 512 MiB / 1.5 GiB |
| Sustained presentation | ≥59 fps | ≥29.5 fps |

- [ ] Collect Web pass counters, frame timings and browser memory where exposed. Record unavailable metrics as unknown. Compare equivalent views and count repeated passes explicitly. Web geometry counts cannot establish VRAM. Capture UE Insights, stat unit, stat RHI, GPU profile and memory reports. Cross-check with Android GPU Inspector/Perfetto or Xcode Metal tools. Keep profiling overhead out of final timing runs.
- [ ] Require all rows plus section, shader, input and UI limits in the linked tables. Check cold launch, first cast and worst-wave overdraw separately. Require zero combat stalls above 100 ms outside injected hitches, no OS memory termination and ≤5% settled footprint growth between reloads 5 and 20.
- [ ] On failure, isolate CPU, GPU or residency cost, apply the corresponding profile fallback and repeat the same trace. Block release for persistent overages, missing device evidence, failed server replay, broken cue readability or changes to simulation frequency.
