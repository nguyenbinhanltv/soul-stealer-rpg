# 02 · Three independent contracts

Freeze content IDs, simulation rules and presentation bindings independently. The C++ core receives plain values. Blueprints assemble the map, actor views, animation graphs, Niagara systems and UMG widgets. Only the core writes combat state. The pond exporter implements the source side of the static contract.

## Spatial contract

Take source RH Y-up meters, forward +Z, to UE LH Z-up centimeters, forward +X. Choose source −X as UE right. Define B(x,y,z)=(z,−x,y), determinant −1. This preserves the player's left/right when facing +Z. Verify against both a marked tripod and screen-space WASD in the reference camera before bulk import.

* Points, displacements, velocities and root translations use 100B. Directions use B. Source facing (sin θ,0,cos θ) gives UE yaw −θ in degrees. Source (1,2,3) becomes (300,−100,200). Keep authoritative tape axes in source space.
* For every local matrix use C M C⁻¹ with C=diag-block(100B,1), including bind, inverse bind, animation keys and attachment offsets. For rotation extract a normalized quaternion from B R Bᵀ, preserving shortest-path sign continuity. Permute scales without negating them. Reject shear or unexplained negative scale. Reflect winding once, adjust tangent handedness and verify backfaces. Account for importer conversion in the net transform.
* Compose world pose as parent × local with column vectors. Preserve hand_R → socket_hand_R → ronin_katana and sibling tip/base markers. To relocate a marker onto the detached mesh, use inverse(katanaWorld) × markerWorld at bind and test every clip for relative motion. Keep animated markers on their driver. Keep the sheath on hips. Never apply hand motion twice.
* Convert XZ circles to XY discs, scale radii, half-heights and sweep lengths by 100, transform local centers and endpoints, map capsule Y to Z and reverse signed arc orientation. Pond radius 15 becomes 1,500 cm, lantern radius 0.5 becomes 50 cm. Maintain the source arc-versus-radius test in meters. UE overlaps and weapon traces provide visualization only.

## Static manifest v1

Proposed JSON Schema, draft 2020-12. Store source-local TRS in meters, quaternion XYZW, unitless scale. An entity names one imported node or generated arena element. Parent null means scene root. Socket poses are bone-local. Collider endpoints are local, equal for a disc. Event ticks are zero-based relative to clip start at 60 Hz. IDs resolve through versioned catalogs.

```json
{
  "$schema":"https://json-schema.org/draft/2020-12/schema",
  "type":"object","additionalProperties":false,
  "required":["version","revision","assets","entities","audio","vfx"],
  "properties":{
    "version":{"const":1},"revision":{"type":"string","pattern":"^[a-f0-9]{40}$"},
    "assets":{"type":"array","items":{"$ref":"#/$defs/asset"}},
    "entities":{"type":"array","minItems":1,"items":{"$ref":"#/$defs/entity"}},
    "audio":{"$ref":"#/$defs/catalog"},"vfx":{"$ref":"#/$defs/catalog"}
  },
  "$defs":{
    "id":{"type":"string","minLength":1},
    "catalog":{"type":"object","additionalProperties":{"$ref":"#/$defs/id"}},
    "v3":{"type":"array","items":{"type":"number"},"minItems":3,"maxItems":3},
    "trs":{"type":"object","additionalProperties":false,"required":["p","q","s"],"properties":{
      "p":{"$ref":"#/$defs/v3"},"s":{"$ref":"#/$defs/v3"},
      "q":{"type":"array","items":{"type":"number"},"minItems":4,"maxItems":4}}},
    "asset":{"type":"object","additionalProperties":false,"required":["id","file","sha256","materials","clips"],"properties":{
      "id":{"$ref":"#/$defs/id"},"file":{"type":"string","pattern":"[.](glb|fbx|json)$"},
      "sha256":{"type":"string","pattern":"^[a-f0-9]{64}$"},
      "materials":{"$ref":"#/$defs/catalog"},"clips":{"$ref":"#/$defs/catalog"}}},
    "entity":{"type":"object","additionalProperties":false,
      "required":["id","asset","node","parent","socket","local","sockets","events","colliders"],
      "properties":{
        "id":{"$ref":"#/$defs/id"},"asset":{"$ref":"#/$defs/id"},"node":{"$ref":"#/$defs/id"},
        "parent":{"type":["string","null"]},"socket":{"type":["string","null"]},"local":{"$ref":"#/$defs/trs"},
        "sockets":{"type":"array","items":{"type":"object","additionalProperties":false,
          "required":["id","bone","local"],"properties":{"id":{"$ref":"#/$defs/id"},"bone":{"$ref":"#/$defs/id"},"local":{"$ref":"#/$defs/trs"}}}},
        "events":{"type":"array","items":{"type":"object","additionalProperties":false,
          "required":["clip","tick","event","audio","vfx"],"properties":{
            "clip":{"$ref":"#/$defs/id"},"tick":{"type":"integer","minimum":0},"event":{"$ref":"#/$defs/id"},
            "audio":{"type":["string","null"]},"vfx":{"type":["string","null"]}}}},
        "colliders":{"type":"array","items":{"type":"object","additionalProperties":false,
          "required":["role","shape","a","b","radius"],"properties":{
            "role":{"enum":["body","hurt","hit","obstacle","boundary"]},"shape":{"enum":["disc","capsule","segment"]},
            "a":{"$ref":"#/$defs/v3"},"b":{"$ref":"#/$defs/v3"},"radius":{"type":"number","minimum":0}}}}
      }}
  }
}
```

Catalog keys map source slots, clips or cue IDs to approved target IDs. JSON assets are generated scene descriptors. Require unique keys and IDs, relative paths confined to the source root, hash matches, acyclic parents, parent-owned sockets, existent bones, normalized rotations, valid positive dimensions and in-range event ticks. Null explicitly means unused. Reject unresolved references, including cooked variants. Dynamic arc parameters live in rules. Emit cosmetic markers once per action instance and ordinal, deduplicated against simulation cues.

### Reproduce the pond manifest

Run `HK_UE5_CAPTURE=1 pnpm exec vitest run tests/ue5-pond.test.mjs` to write `artifacts/ue5/u03/pond.json`. The exporter checks five original GLBs against both the web manifest and the 09d97f4 inventory. It reads local transforms in meters. Keep the named helper bones and their animated transforms when attaching rigid parts. The seven slash cues describe presentation at clip start. The simulation determines contact.

The source scene contains 43 records, including twelve lanterns with lights. Only the first eight lanterns and the bell are obstacles. Disc endpoints are evaluated on the gameplay XZ plane. Tests compare two independent extractions and validate the JSON round trip. Deliberate errors must fail with an ID and reason. Material, audio and VFX keys identify source slots. Cooked asset resolution, render parity and UE collision probes remain open.

## Simulation intermediate representation

Record a versioned rules snapshot plus initial seed/options, ordered tick inputs, before/after state and emitted events. Each transition records state, guard, priority, timer unit, writes, RNG draws and next state. Extract constants into typed DataAssets and flat balance rows into DataTables. Compile ordered predicates and geometry as reviewed native C++ functions. Keep mutable timers, entity arrays and RNG in session memory. No JS transpilation or runtime rules interpreter.

1. Mirror GameApp.ts frame scheduling. During hitstop decrement real time without adding to the accumulator. Otherwise apply source slow motion. Drain 1/60 s steps up to five, then clear backlog at the cap. Preserve held state, separate foe cadence and interpolation. Journal frame deltas separately from tape ticks.
2. Match sim.ts branch order, input quantization, player.ts buffer (0.2 s), slash landing, three-cut wrap, combo pause (0.55 s), dash invulnerability (0.3 s), cancellation, damage and recovery. Retain floating countdown and epsilon semantics. Evaluate enemy telegraphs, movement, obstacles, waves and drops in source order. Never parallelize competing writes.
3. Use strict binary64, no fast math or fused contraction, exact.ts-compatible functions and unsigned 32-bit wrapping Mulberry32. Compare RNG state and draw count after every tick. Isolate cosmetic noise. Persist seed separately from tape, plus rules revision and result. Gate ranked submissions on agreement with replay.ts.
4. Publish immutable snapshots and ordered events. Drive layered AnimBP poses from action time with root motion disabled for movement. Preserve the sword-aware blend in lead.ts. Blueprint listeners may interpolate, play SFX or spawn trails. AnimNotifies cannot grant damage or i-frames.

## Shader and VFX swaps

Per-pass ceilings below are proposed pixel instructions / texture fetches, including repeated taps. Check compiled target variants using the same compiler per profile. Use platform disassembly or offline estimates and measured GPU time where counts differ. Strip over-budget permutations at cook.

| Web source and controls | Desktop master or Niagara treatment | Mobile ES3.1 feature tier, Vulkan / Metal | Fallback in order |
|---|---|---|---|
| stylized.ts, ramp, tint, rim, flash | Surface master 180/8 | Vertex tint and packed ramp 75/3 | Drop rim, then flat bands |
| Dissolve amount, edge width, noise scale | Masked surface variant 200/9 total | Shared noise mask 85/4 total | Hard cutoff then timed hide with flash |
| painting.ts ink/print, edge threshold, paper tint | Half-res post master 130/8 | Baked wash in surface budget, zero extra passes | Palette-only grade |
| post.ts threshold, exposure, bloom | Four levels maximum, 90/13 per pass | Emissive accents, zero bloom passes | Clamp highlights and preserve cue contrast |
| slashes.ts and swings, arc span, lifetime, hue | Niagara ribbon 32 segments, 100/4 | Curved mesh 8 segments, 45/2 | One authored arc then opaque wedge |
| Spray, lift, drag, debris | Pooled sprites 70/3, 512 live | CPU sprites 32/1, 64 live | Cull ambient first, retain warning shape |

## Enhanced Input and UMG

| Action | Desktop default | Mobile landscape |
|---|---|---|
| Move | WASD or arrows, pad left stick | Left virtual stick, clamp to unit disc, match stick.ts |
| Slash, dash, volley skill | J/LMB, Space/Shift, E/K/RMB | Three independent buttons with press, hold and release |
| Cycle lock, auto | Q, F | Target button and toggle |
| Wheel, myriad, formation | R/L, X/O, C/I | Secondary cluster with direct bindings |
| Look | Mouse drag in inspection | Unclaimed right-side drag in inspection |

Preserve fixed combat framing initially. Optional combat orbit must pass screen direction and targeting tests or stay disabled. Use separate gameplay, menu and inspection mapping contexts. Queue timestamped edges, sample held flags for every step, preserve dashHeld and volleyHeld and clear capture on cancellation, pause or focus loss. Map pad via input.ts. Require one mouse plus keyboard or three simultaneous touches. On two-touch hardware use auto-target and fixed camera. Never steal the active stick pointer.

UMG Safe Zone wraps vitals, target, offers and controls. Desktop minimum 16 px text at 1080p, 32 px targets. Mobile minimum 14 sp equivalent, 48 dp targets with 8 dp gaps and platform insets. Reflow secondary controls before shrinking. Use event-driven updates and invalidation. See [build caps](03-build-pipeline.md) and [latency tests](05-parity-checklist.md).
