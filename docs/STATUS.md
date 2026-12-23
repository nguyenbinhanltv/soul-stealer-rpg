# Status

As of 23 December 2026. The vertical slice is complete and live at https://soul-stealer.alandev.io.vn.

## Done

| Part | State |
| --- | --- |
| Models | Nine GLB files built by Blender scripts, 12.5 MB in total, checked against `scripts/assets/contract.json` |
| Combat | Move, dash, auto-slash or manual burst, blades that orbit, lock on, fly and return |
| Souls | Orbs, fervor, blade tiers I to V, merging |
| Progression | Endless zones of five waves with a boss, ranks, three seasons |
| Interface | HUD, touch controls, pause, quality levels, performance panel |
| Delivery | GitHub Actions builds the image, `scripts/k3s.sh deploy` rolls it out by hand |

An independent review before release reported 15 faults. All of them have been dealt with.

## Not verified

- Real phones, iOS Safari and Firefox. Only Chromium on an Apple M1 was tested, with touch emulated.
- Balance with people. A bot wins zone 1 in 98 % of its runs, zone 2 in 82 % and zone 3 in 50 %.

## Known limits

- There is no sound.
- The boss's upper body leaves the picture for a moment during a far leap.
- The autumn boss uses the same animation for both of its cleaves.
- The ronin's feet slide slightly when he runs.
- A lost graphics context ends the run; the page has to be reloaded.
- The cluster is a single node, so the site is down while that node is.

## Next

1. Play on a real phone, then tune difficulty and controls.
2. Add sound: slashes, volley, souls, boss, one ambient track per season.
3. Deploy automatically after a build, for example through Argo CD.
