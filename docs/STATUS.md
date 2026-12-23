# Status

As of 23 December 2026. The vertical slice is complete and live at https://soul-stealer.alandev.io.vn.

## Done

| Part | State |
| --- | --- |
| Models | Nine GLB files built by Blender scripts, 12.5 MB in total, checked against `scripts/assets/contract.json` |
| Combat | Move, dash, auto-slash or manual burst, blades that orbit, lock on, fly and return |
| Souls | Orbs, fervor, blade tiers I to V, merging |
| Progression | Endless zones of five waves with a boss, ranks, three seasons |
| Sound | 35 synthesised effects and instruments, music for each season, for fights and for the boss, three volume levels |
| Interface | HUD, touch controls, pause, quality levels, performance panel |
| Delivery | A push to `main` builds and tests the image, and Argo CD rolls it out |

An independent review before release reported 15 faults. All of them have been dealt with.

## Not verified

- Real phones, iOS Safari and Firefox. Only Chromium on an Apple M1 was tested, with touch emulated.
- The sound by ear. Levels, tuning and clipping were measured from a recording of the running game; nobody has judged how it feels.
- Balance with people. A bot wins zone 1 in 98 % of its runs, zone 2 in 82 % and zone 3 in 50 %.

## Known limits

- The boss's upper body leaves the picture for a moment during a far leap.
- The autumn boss uses the same animation for both of its cleaves.
- The ronin's feet slide slightly when he runs.
- A lost graphics context ends the run; the page has to be reloaded.
- The cluster is a single node, so the site is down while that node is.

## Next

1. Play on a real phone, then tune difficulty and controls.
2. Listen to it on phone speakers and headphones, then adjust the mix in `src/audio/sounds.ts`.
