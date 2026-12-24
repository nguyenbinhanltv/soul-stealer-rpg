# Endless waves and the leaderboard

Plan of 23 December 2026. Goal: one run is one unbroken count of waves. Every wave is harder than the last, the ronin grows with each one he survives, and it ends only when he falls. How far he came goes on a board that every player sees.

## Where the game stood

100 bot runs played until the bot fell, before any change:

| | |
|---|---|
| Wave of death | 10 to 21, median 20, after 12.7 minutes |
| Fell on a boss wave (10, 15, 20) | 95 of 100 |

- Runs already went on for ever, but as "zone 3, wave 2 of 5", which hides how far one has come.
- Enemy strength jumped once every five waves (health x2.7, damage x1.45) and stood still in between. That is why nearly everyone fell at the same three places.
- The ronin stopped growing: the last rank came around wave 15, blessings end at level III.
- The site is static. The best score lived in one browser, and nothing could be shared.

## Part 1: endless waves

**Counting.** `WaveState.number` is the only counter: 1, 2, 3 and so on. Everything else follows from it: `stepOf(n)` is the place among the five waves of a season, `zoneOf(n)` says how many seasons have passed, `isBossWave(n)` is every fifth. The seasons, the boss and the lotuses keep their rhythm.

**Enemies** grow with every wave instead of every fifth:

| Per wave | Rule |
|---|---|
| Health | x1.2 up to wave 21, by which every blade is at its best, then x1.08 |
| Damage | x1.13 without end (x1.115 until One Flash came, x1.12 until the water ghosts, x1.125 until the ten thousand swords). This is what finishes every run sooner or later |
| Numbers | as before: more of each kind with every season, up to a limit the renderer can draw |
| Behaviour | the rings of the brutes set in at wave 6, the second rush of the umbrellas at 11; wisps spit one bolt, two from wave 6, three from 16 |

**The ronin** grows in four ways, two of them new:

| | |
|---|---|
| Tôi Luyện, tempering (new) | every wave survived adds 3 % damage and 3 health for good |
| Rank (now without end) | after Hồn Chủ come Hồn Chủ II, III and so on, every 3000 points, each with the usual bonus |
| Blessings | three offers per season, 24 levels in all, which last until wave 40 |
| Blades | souls, merging, tiers I to V, as before |

**Screen.** "Wave 17" with five marks towards the next boss, the season, and the lasting power as a factor. A wave beyond the personal best is announced as such. The end screen leads with the wave.

**Balance**, over 100 bot runs:

| | Before | Target | Now |
|---|---|---|---|
| Median wave of death | 20 | 15 to 20 | 20 |
| Range | 10 to 21 | all fallen by 60 | 14 to 33 |
| Deaths in the worst single wave | 57 % | under a third | 21 % |
| Length of a median run | 12.7 min | 10 to 16 min | 12.5 min |

A slow, inattentive bot falls around wave 15, a sharp one around 28.

## Part 2: the leaderboard

This is how it began. [leaderboard-plan.md](leaderboard-plan.md) describes what has been added since: the replay check, past weeks, pages, and the player's own line.

**Rules.** Order: wave reached, then points, then the shorter time. One line per player, his best. Two boards: all time and this week (from Monday, UTC). Only a run that has ended counts.

**Parts**

```
browser ── /api/* ──> nginx (container web) ──> Node (container board) ──> SQLite on a volume
   └────── the game ─────┘                       same pod, 127.0.0.1:8081
```

- Still one pod. A second container runs `server/` with nothing but Node: `node:http` and `node:sqlite`, no packages.
- `vite` and `vite preview` mount the same handler, so development and the browser check have a real board.
- If the board is down, the game does not notice beyond a line of text. Its container answers 503 rather than crash, because a crashing container would take the pod, and with it the game, out of service.

**Interface**

| Request | Answer |
|---|---|
| `POST /api/runs` | a ticket for the run that begins |
| `POST /api/scores` `{run, name, wave, points, kills, time}` | place on both boards |
| `GET /api/scores?span=all\|week` | the first 50, how many there are, and the player's own line |
| `GET /api/healthz` | whether the store can be read |

The player's key travels in the header `X-Player`, so it never ends up in the address lines of a log.

**Data.** `runs(id, started, player)` for the tickets and `bests(player, span, name, wave, points, kills, time, at)`, where `span` is `all` or the Monday of the week. A player is a random key kept in the browser; the server stores only its SHA-256. No accounts, no addresses, no cookies. The name is what the player types: 2 to 16 letters, digits, spaces, `.`, `-` or `_`.

**Against cheating.** The rules of the game are public and run in the browser, so a score can be made up. What stops the easy ways:

1. Every score needs a ticket, which works once and expires after a day.
2. A run cannot have lasted longer than the time since its ticket.
3. Wave, points, kills and time must fit each other. The limits come from the game's own wave plans, and a test sends whole bot runs through them.
4. Limits per address on tickets and scores, kept in memory only.
5. `server/admin.ts` lists, renames and removes entries.

A patient forger still got through. The real answer is stage 4 below.

**Screen.** After a fall: a field for the name the first time, later the place at once. The board opens from the title and from the end screen, with the player's own line marked. It works with keys, touch and screen readers.

## Part 3: delivery

- One Dockerfile with two targets, published as `soul-stealer-rpg:<commit>` and `soul-stealer-rpg:<commit>-board`: the same package, so nobody has to make a second one public.
- A volume claim of 1 GiB for the database, which Argo CD may neither prune nor delete.
- CI runs both images together and sends a score through nginx before it publishes them.
- Backup: `node server/admin.ts backup <file>` writes a consistent copy while the server runs.

## Stages

| Stage | Contents | State |
|---|---|---|
| 1 | Endless count, growth per wave, tempering, endless ranks, HUD, balance | built |
| 2 | Board server, client, screens, tests | built |
| 3 | Two containers, volume, CI, checks. Goes live with a push to `main` | live since 23 December 2026 |
| 4 | Replay check: the browser records its input, the server plays the run again with the same seed and compares. The simulation is deterministic and a run takes a second or two to replay. It needs `sin`, `cos`, `atan2`, `exp` and `**` of its own first, because browsers disagree in the last digit | built: [leaderboard-plan.md](leaderboard-plan.md) |
| 5 | Variety for long runs: Tâm Ma, a second boss, Giao Long, a third, and omens, one changed rule per season from wave 11 on | built |

## Risks

| Risk | Answer |
|---|---|
| The volume lives on the single node | a workflow keeps a copy of every night on GitHub |
| Offensive names | limited alphabet, `admin.ts remove` |
| Balance is measured with bots | tune with people; all numbers are in `src/game/config.ts` |
