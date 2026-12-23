# Status

As of 23 December 2026. The vertical slice is complete and live at https://soul-stealer.alandev.io.vn. Later additions are listed in [feature-backlog.md](feature-backlog.md).

## Done

| Part | State |
| --- | --- |
| Models | Nine GLB files built by Blender scripts, 12.9 MB in total, checked against `scripts/assets/contract.json` |
| Combat | Move, dash, auto-slash or manual burst, blades that orbit, lock on, fly and return, or form a wheel fed by fervor; a dodge at the last moment slows every enemy; souls fill the katana until its third cut lets them fly; elites shield others, explode or slip behind the ronin |
| Souls | Orbs, fervor, blade tiers I to V, merging |
| Progression | Endless zones of five waves with a boss who calls on the season in his second phase, ranks, three seasons, a blessing out of three lotuses between waves |
| Sound | 44 synthesised effects and instruments, music for each season, for fights and for the boss, three volume levels |
| Interface | HUD, touch controls, pause, quality levels, performance panel |
| Delivery | A push to `main` builds and tests the image, and Argo CD rolls it out |

An independent review before release reported 15 faults. All of them have been dealt with.

## Not verified

- Real phones, iOS Safari and Firefox. Only Chromium on an Apple M1 was tested, with touch emulated.
- The sound by ear. Levels, tuning and clipping were measured from a recording of the running game; nobody has judged how it feels.
- Balance with people. A bot wins zone 1 in nearly every run, zone 2 in 91 % and zone 3 in 63 %.

## Known limits

- If the graphics card resets while the game is still loading, the page has to be reloaded. Later than that, the run pauses and goes on.
- The cluster is a single node, so the site is down while that node is.

## Next

1. Play on a real phone, then tune difficulty and controls.
2. Listen to it on phone speakers and headphones, then adjust the mix in `src/audio/sounds.ts`.
