# Status

As of 23 December 2026. The vertical slice is complete and live at https://soul-stealer.alandev.io.vn. Later additions are listed in [feature-backlog.md](feature-backlog.md); the live version does not have all of them yet.

## Done

| Part | State |
| --- | --- |
| Models | Ten GLB files built by Blender scripts, 13.7 MB in total, checked against `scripts/assets/contract.json` |
| Combat | Move, dash, auto-slash or manual burst, blades that orbit, lock on, fly and return, or form a wheel fed by fervor; a dodge at the last moment slows every enemy; souls fill the katana until its third cut lets them fly; elites shield others, explode or slip behind the ronin |
| Souls | Orbs, fervor, blade tiers I to V, merging |
| Progression | Waves without end, each harder than the last, every fifth with a boss who calls on the season in his second phase; lasting strength for every wave survived, endless ranks, three seasons, a blessing out of three lotuses between waves |
| Leaderboard | Best run of every player, for all time and for the week; server, screens and delivery in [endless-plan.md](endless-plan.md) |
| Sound | 44 synthesised effects and instruments, music for each season, for fights and for the boss, three volume levels |
| Interface | HUD, touch controls, pause, quality levels, performance panel |
| Delivery | A push to `main` builds and tests the image, and Argo CD rolls it out |

An independent review before release reported 15 faults. All of them have been dealt with.

## Not verified

- Real phones, iOS Safari and Firefox. Only Chromium on an Apple M1 was tested, with touch emulated.
- The sound by ear. Levels, tuning and clipping were measured from a recording of the running game; nobody has judged how it feels.
- Balance with people. Bots fall between waves 14 and 33, half of them by wave 20, after 12.5 minutes.
- The two container images together. CI builds and tries them at the next push; nginx's new `/api/` rule has not run anywhere yet.

## Known limits

- If the graphics card resets while the game is still loading, the page has to be reloaded. Later than that, the run pauses and goes on.
- The cluster is a single node, so the site is down while that node is, and the leaderboard is lost with its disk unless someone keeps a copy.
- A patient forger can still make up a score within the limits of `server/limits.ts`.

## Next

1. Play on a real phone, then tune difficulty and controls.
2. Listen to it on phone speakers and headphones, then adjust the mix in `src/audio/sounds.ts`.
3. Stages 4 and 5 of [endless-plan.md](endless-plan.md): the replay check against made-up scores, then Tâm Ma and omens for long runs.
