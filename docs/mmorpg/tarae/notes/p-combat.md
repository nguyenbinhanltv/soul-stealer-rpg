# p-combat: combat core and feel in Hồn Kiếm

Repository: `soul-stealer-rpg`, branch `claude/gameplay-video-analysis-cbf569`, HEAD `ac2364c`. Read-only. No tests, builds or servers were run, so nothing below is a measurement of the running game. Numbers come from source. "Calculated" marks arithmetic done here. There is no `.codegraph/` in the root, so this was done with grep and reading.

Ticks: 60 Hz in the pond (`TICK`, `src/game/config.ts`) and in the world (`HZ = 60`, `src/world/protocol.ts:5`).

## 0. The one thing to know first

There are **three separate combat rulesets**. A lesson from TARAE has to name the one it targets.

| Ruleset | Code | State | Depth |
| --- | --- | --- | --- |
| Pond (single player, waves, bosses, leaderboard) | `src/game/*`, feel in `src/engine/feel.ts` + `GameApp.ts` | live | deep: crits, knockback, stagger, launch, body collisions, boss balance, executions, ultimate, formations, hit-stop, shake |
| Shared world (server-run MMO) | `src/world/zone.ts`, page prediction in `src/world/prediction.ts` | live. Expansion parts, classes included, are behind `WORLD_FEATURES` | thin: 3-hit combo, dash, guard, one cast. Enemies only lose HP |
| Duels and wars | `server/world/spar.ts`, `versus.ts` | flag `pvp` | fixed 300 HP kit, swordsmen only |

Sword School (Kiếm Đường) is a fourth layer: a local, unranked mode on top of the pond simulation (`state.school`, `src/game/schoolCombat.ts`, `schoolBuild.ts`), entered from Sandbox and hidden by `?school=off` (`docs/sword-school.md`).

**The classes exist only in the shared world.** The pond has one character.

## 1. Pond: player actions (live)

### Dash
`PLAYER` `src/game/config.ts:50-60`, `src/game/player.ts`
- 25 m/s for 0.2 s (12 ticks), speed fades to 35% over the last 40% (`DASH_FADE` player.ts:54). About 4.35 m (calculated).
- I-frames 0.3 s (18 ticks), cooldown 0.85 s (51 ticks). Hurt i-frames 0.7 s (42 ticks). Run speed 6.4 m/s, HP 120.
- **No stamina.** `dashWindow` (`src/game/actionTimeline.ts:24-31`) checks buffer, cooldown and lock only.
- Holding dash rides a flying blade: `RIDE` config.ts:116, `src/game/ride.ts`, up to 2.2 s at 13 m/s, rams enemies aside.

### Slash combo
`SLASH` config.ts:138-154
- Durations 0.40 / 0.40 / 0.52 s (24 / 24 / 31.2 ticks). Damage lands at 34% of the duration, about tick 8 / 8 / 11. It is **one instant, not an active window of several frames**. The rest is recovery, about 16 / 16 / 21 ticks.
- Damage 15, combo multipliers 1 / 1.1 / 1.65. Reach 2.6 m, half angle 1.3 rad. Crit 12% for x2.
- Next cut continues the combo within 0.55 s (`COMBO_PAUSE` player.ts:41). Move speed x0.5 while slashing (`PACE` player.ts:43).
- Auto-slash is on by default (`src/engine/settings.ts:99`) and starts at 2.2 m. With it off: attack speed x1.25, damage x1.3.
- Aim: `closestFoe` player.ts:178-195, the cut follows its target until it lands (339-343). Lock-on range 13 m with manual cycling, `src/game/lock.ts`.

### Third cut by movement (Tam Thức) and iaido
`src/game/forms.ts:22-26`, `FORMS` config.ts:172-180
- Fall 1.65x. Thrust 4.6 m strip, 1.6x, push 7.5. Whirl 3 m full circle, 1.4x. Rise 1.5x and launches.
- Launch `TOSS` config.ts:213: 1.35 m high, 0.62 s in the air, then reels 0.95 s, 3 s before it works again. Light kinds only (husk, kasa, toad, spider), no elites. No air combo.
- Iaido `IAIDO` config.ts:216: stand still 0.5 s to settle, 1.1 s to sheathe, no enemy within 4.4 m; next cut 2.6x, always crits, reach 4.1 m.

### Input buffering
- 0.2 s (12 ticks) for slash, dash, volley, wheel (`actionTimeline.ts:8`). 0.35 s for the ultimate (config.ts:483).
- School adds 5 grace ticks and a cancel window 6 ticks after the hit (`actionTimeline.ts:9-16`).

## 2. Pond: defence (live)

| Mechanic | Window | Reward | Source |
| --- | --- | --- | --- |
| Parry (same key as slash) | press at most 0.28 s (16.8 ticks) before the blow; 0.4 s between presses, so mashing fails | next slash is the third cut for 0.5 s; 1.2x crit; stagger 1.15 s; push 5; shakes boss balance by 20-55; fervor +0.05 | `PARRY` config.ts:259-282, `src/game/parry.ts:22, 71, 89-122` |
| Just guard, School only | 7 ticks, 9 with `focus` | 1.35x | `schoolCombat.ts:7-14`, parry.ts:107 |
| Turning a bolt | slash meets it; School: 2 ticks around the hit and bolt due within 0.16 s | bolt flies home at 17 m/s and crits; School perfect x1.4 | `DIPPER` config.ts:238, `src/game/turning.ts:62-104` |
| Perfect dodge (Tĩnh Thủy) | dash begun at most 0.18 s (~11 ticks) before the blow | 1.7 s in which enemies take 1 step in 4 ticks, every cut crits, dash is back at once; 6 s cooldown | `STILL` config.ts:505, `src/game/still.ts:26-55` |
| Bell formation | passive | absorbs one whole blow, then rests 12 s | `src/game/formation.ts:45` |
| Catching lightning | sword raised as it lands | charges the blades | `src/game/bolts.ts:67-78` |

Only the attacks in `TURNS` (parry.ts:22) can be parried: claw, rush, cleave, cut, iai, bite, gnaw, sweep. Slams, leaps, bolts and ground areas must be dodged. Settings can mark this with patterns: rings for parry, dots for areas, stripes to evade (`src/ui/screens/Settings.tsx:32`).

## 3. Pond: what a blow does to an enemy (live)

`strikeEnemy` `src/game/combat.ts:59-105`, `unbalance` 116-127
- Knockback: `push / WEIGHT`. Husk 1, wisp 0.9, kasa 1.2, spider 1.6, toad 1.8, brute 4, rival 9, other lords, gate and water ghost do not move (combat.ts:41).
- Flinch 0.25-0.3 s. A blow with stagger >= 0.4 s knocks down for at least 0.6 s. A brute only reels from such a blow or from one worth 30% of its health (36-38, 124).
- **Anti-lock:** after a flinch it cannot be interrupted again for 1 s, after a stagger 1.3 s (`src/game/enemies/common.ts:37-38, 250-256`).
- Wide-open targets take x1.35: staggered lords, and kasa, rival, dragon, giant, fox while recovering (combat.ts:40-49).
- **Boss balance** (the closest thing to a boss poise bar): limit 100, recovers 2.5/s, breaks into 1.2 s of stagger, then 8 s immune (`src/game/enemies/boss.ts:11, 50-58`). It is fed by parries, heavy blades, crescent, wheel and so on.
- Thrown bodies hit others (Trùng Lãng, `HURL` config.ts:185, `src/game/hurl.ts`): from 4.9 m/s, 28 damage, +40% per link, at most 3. A stone lantern gives x1.5 and 1.1 s of reeling.
- Execution (Nhất Thiểm, `ISSEN` config.ts:520, `src/game/issen.ts`): dash at a staggered foe from up to 5.4 m. 60 damage or a share of health (boss 5%, gate 20%, elite 30%, brute 40%); lesser foes die. A lord at zero HP kneels for 5 s and waits for the last stroke, `LAST` config.ts:546, boss.ts:66-78.

Enemy attack timing: husk wind-up 0.50 s, strike at +0.06, recovery 0.4 s (`enemies/husk.ts:24-39`). Wisp 0.80 s, 1 to 3 bolts at 6 m/s by wave (`wisp.ts:25-28`). Kasa 0.90 s, 0.65 s on its return (`kasa.ts:30-31`). Brute 0.95 s, recovery 0.9 s, adds a ring from wave 6 (`brute.ts:22-35`).

Crowd control by turns, `src/game/enemies/director.ts:12-15, 44`: at most 3 melee wind-ups (2 others beside a warden), 2 shots, shots 0.35 s apart, 2 foes going round behind him.

## 4. Pond: resources and powers (live)

| Resource | Filled by | Spent on | Source |
| --- | --- | --- | --- |
| Souls | kills, 0.5 HP each | a new blade at 6 souls, +5 for each one gained; same shape and tier merge | `SOUL` config.ts:829, `src/game/arsenal.ts:40-124` |
| Fervor | 0.04 per soul, parry, dodge; decays 0.11/s | passive, at full +55% attack speed and +60% damage; the wheel burns 0.22/s | `src/game/progression.ts:10-53`, `WHEEL` config.ts:447 |
| Soul edge | 12 souls | third cut throws a 110-damage crescent, 13 m | `CRESCENT` config.ts:663, `src/game/crescent.ts` |
| Sword intent | **deeds of skill only**: execution .12, perfect dodge .10, parry .06, counter .02-.05 | Vạn Kiếm: 4 s, invulnerable, 8 beats within 15 m, one great sword | `INTENT` config.ts:478, `src/game/myriad.ts:29-47` |

Cooldown skills: volley 2.2 s with recall (config.ts:316-329), wheel, ultimate, bell toll 32 s (config.ts:25), and the lord he has beaten, 20 down to 10 s (`GUARD` config.ts:564). Tier-5 blades awaken (`src/game/relics.ts`).

### The three pond formations
`FORMATIONS` config.ts:349-384, `src/game/formation.ts`. Free to change at any time.

| | Peacock | Bell (Kim Chung) | Geese |
| --- | --- | --- | --- |
| Targeting | all blades on one foe | each blade its own prey | abreast, 9.5 m ahead at 21 m/s |
| Bonus | +10% per blade that has already struck | absorbs a blow, then a 3.2 m wave of 24 damage, push 10 | run x1.1; edges x1.2, heavy x0.9 |
| Cost | none for crowds | needs 2 blades home for 1.5 s; rests 12 s | short, straight lanes |

`docs/STATUS.md` says bots reach up to six waves further with the bell.

### Damage types and counters
No elements. Three blade families do that work: Trảm (slash), Xuyên (pierce), Phá (crush).
- The right family does x1.25 and adds wounds (`COUNTER` config.ts:390, `src/game/counters.ts`).
- `UNDOING` config.ts:411-425: slash beats husk, toad, water ghost, giant. Pierce beats wisp, kasa, dragon, fox. Crush beats spider, brute, gate, warden. Nothing beats the rival.

States that behave like status effects, each with its own code: wounds, brittle stone, tolled 4 s, frozen 2.6 s (heavy 1.6 s) at x1.3 damage and bursting on death (`ICE` config.ts:967), slowed by foxfire or web (x0.4 / x0.42 for 1.1 s), grabbed 2.4 s, lightning in the blades (`LEVIN` 1334).

### Elites
`ELITE` config.ts:1274: size x1.2, HP x2.4, damage x1.35, speed x1.12, 3x souls. One trait each: Hộ Hồn shields others (35% gets through), Bạo Hồn bursts after 1.3 s in 3.2 m, Ảnh Hồn blinks behind him (1277-1281). **No packs with a leader, no combined traits.**

### Enemy scale
HP at wave 1: husk 66, wisp 50, kasa 105, toad 190, spider 210, brute 330, gate 1300, lords 4600-6900 (config.ts:853-867). Per wave HP x1.2 until 21, then x1.08; damage x1.14 for ever (1301).

## 5. Pond: feel (live)

`src/engine/feel.ts` is a **pure function from a simulation event to {shake, kick, stop, crawl}**, tested by `tests/feel.test.ts`.

| Event | Stop | Shake / kick |
| --- | --- | --- |
| Crit cut | 0.045 s | kick 0.14 m |
| Backstab, finisher | 0.065 s | shake 0.18 |
| Parry | 0.10 s | shake 0.34 |
| Perfect dodge | 0.10 s | |
| Kill by hand | 0.03 s + 0.022 s x heft | kick along the blow |
| 3 kills within 0.25 s | 0.095 s | shake 0.36 |
| Player hurt | 0.07 s | shake 0.5, kick 0.3 |
| Lord kneels | 0.16 s, then 0.8 s crawl | |
| Lord falls | 0.22 s, then 1.3 s crawl | shake 1 |

- `GameApp.freeze` (`src/engine/GameApp.ts:1657-1664`): one stop per 0.28 s unless the new one weighs more. It pauses the page's accumulator (1251-1259), never the simulation, **so hit-stop cannot break a replay**. Crawl runs at 0.3x speed (1258).
- Camera (`src/render/camera.ts:163-179, 384-396`): trauma squared, 0.45 m sideways, 0.35 m up, 0.02 rad roll, decays 1.7/s; kick decays at rate 9.
- Settings (`src/engine/settings.ts:94-100`): stops, impact and shake off / soft 0.4 / full, slowdown, flashes, rumble. Reduced motion turns shake and flashes off but leaves stops on.

## 6. Sword School (live, local, unranked)

- Player poise ("Thế"): base 30, soft cap 42, hard cap 50. A blow takes as much poise as damage; it returns at 0.5 per tick after 75 ticks. The wind-up of the third cut is armoured while poise is left (`schoolCombat.ts:16-30`, `src/game/sim.ts:76-78`).
- Flank x1.15, back x1.35 with more push and stagger (`schoolCombat.ts:33-37`, `player.ts:289-297`).
- 6 skills, 3 changes to the third cut, 6 pieces of gear in 2 sets (Dawn, Mist), capped stats (`schoolBuild.ts:4-11, 55-58`).
- Stances Edge (x1.25 cut, x0.8 parry) and Guard (x0.85, x1.5), and the 3-parry chain that doubles the answer, exist **only in practice** (`src/engine/practice.ts:25`, `GameApp.ts:772-775`, `player.ts:289`, `parry.ts:104-107`).
- It enters through `sim.debug.school`, which ends the tape (`GameApp.ts:747`, `src/game/tape.ts:125-134`), so it cannot be ranked as built.

## 7. Shared world combat (live)

`src/world/zone.ts`, run by the server
- Input is 4 bits: slash, dash, cast, auto (`src/world/protocol.ts:10`). A fifth ability needs a new bit, on client and server together.
- Dash: constant 25 m/s for 12 ticks = 5.0 m (longer than in the pond), 18 i-frame ticks, 51 ticks cooldown, 0.15 s less with light gear after a perfect dodge (675-700). No stamina.
- Slash: press kept 12 ticks, cast 30 (671-672). Combo window is the duration + 0.5 s (753). **No crits.** Speed x0.65 while striking (`src/world/callings.ts:45`).
- Guard: at most 0.28 s before the blow, 0.4 s between presses, up to 6 ticks of latency forgiven; perfect within 7 ticks, 9 with focus (`src/world/timing.ts:4-9`). Answer 36 damage, x1.35 if perfect (zone.ts:864).
- Perfect dodge: 1.7 s of +25% own damage, 6 s cooldown, dash back at once (824-836). It does **not** slow enemies, unlike the pond.
- Poise: takes the damage of a blow, +0.5 per tick after 75 ticks (639, 792-793). With poise left, the third cut's wind-up or a rush is not broken (797). The HUD shows it as "Tư thế" (`src/ui/World.tsx:790`). Hurt 0.3 s, i-frames 0.7 s.
- **Enemies do not react.** `hit` (427-437) queues damage that is only subtracted later. No knockback, flinch, stagger or balance on any world enemy or dungeon boss. The one interrupt is Xuyên on a wisp that is winding up (602-606).
- Families in `land` (599-608): Trảm x1.5 on husks; Xuyên interrupts wisps; Phá cracks the gate, 4 cracks open it (971).
- Enemy wind-ups: gate 60, wisp 50, others 40 ticks (`src/world/telegraph.ts:5`); 65 ticks rest (883). At most 3 melee and 2 ranged on one player (953-954).
- `telegraph.ts:10-39` feeds one shape to both the hit test and the ground shader, so warnings cannot lie.
- Dungeons (`server/world/encounter.ts`): 5 guardians whose shield opens through a mechanic (lure a slam on to pillars, close valves, light lamps...), 3200-7700 HP before party size and difficulty (29, 83), phases at shares of health (27).

### Feel in the world: thin
Present: sparks, halos, rings (`src/render/worldEffects.ts:97-186`), body flash (`worldActor.ts:162-165`), hurt vignette and light flash (`worldView.ts:317, 326-335`), one sound per kind of event per frame and rumble on parry or being hurt (`src/engine/WorldApp.ts:166-212`).
Absent: hit-stop, camera shake, kick, crawl. A grep for `shake|freeze|hitstop|trauma|.kick(` finds the camera and time code only in `engine/feel.ts`, `engine/GameApp.ts`, `engine/settings.ts` and `render/camera.ts`. The shake and impact settings therefore change nothing there.

## 8. Classes (flag `classes`, which needs `realm`)

Table `src/world/callings.ts:13-38`. Flag list `src/world/journey.ts:21-40`. Read from `WORLD_FEATURES` in `server/world/store.ts:131-133`; the public deployment does not set it (`docs/mmorpg/handoff.md:80`), so players see no classes.

| | Sword, Kiếm tu | Fist, Võ phu | Seal, Trận sư |
| --- | --- | --- | --- |
| HP / poise | 120 / 30 | 140 / 40 | 105 / 24 |
| Reach: normal / thrust / wide | 3 / 4 / 3.24 m | 2.4 / 3.2 / 2.6 m | **same object as sword** |
| Pace | 0.40 / 0.40 / 0.52 s | 0.36 / 0.36 / 0.50 s | same as sword |
| Hit at tick (calculated) | 8 / 8 / 11 | 7 / 7 / 10 | same as sword |
| Cast, 3.5 s cooldown | two homing blades, 17 m | Song Kình: rush up to 5 m, two palms at 0.2 and 0.36 s, 6.3 m | same as sword |
| Specialty | breath, Truy Ảnh | body, Tá Lực | ward, Trấn Lộ |
| Can be chosen | yes | yes | **no** (`opened`, line 48) |

What does not differ: base damage 15 and its multipliers, dash, guard, perfect dodge, families, souls, gear, keys. Base combo damage per second is about 42.7 for sword and 45.6 for fist (calculated at tempo 100, all hits landing), and each cast adds the same family damage. **A class today is a set of numbers plus one different button. None has a resource of its own**, which is the largest gap to TARAE's classes.

Class rules: free change below 480 tu vi, then every 30 days (`callings.ts:105-123`). Each class keeps its own presets, mastery and arts; gear and materials are shared (69-103).

### Still missing for the fist (`docs/mmorpg/classes.md`, stage 3)
- Its own animations. It borrows 17 swordsman clips, and the rush plays the sword throw.
- Three sets of fist forms (*ba bộ quyền*), effects, the class selection screen, realm names for Luyện khí.
- Duels: only `sword` may fight (`server/world/versus.ts:45, 122-123`).
- Done: own model loaded on demand (`src/render/late.ts`, `ON_CALL`), three punches, Song Kình, automatic hunting; tests in `tests/world/fist.test.ts`, browser check `scripts/verify/world-fist.mjs`.

### Still missing for the seal (stage 4, "not started")
Everything but its numbers. The doc plans a stroke of 7 m on a single target and *Bày Trận* on the cast button. Neither is in code: `moves.seal` is `blade` (`callings.ts:35`). No model, animation or effect.

Stage 5, duels between classes: not started. `spar.ts` has one fixed kit: 300 HP, wind-up 40 ticks, dash 3.5 m, 15 i-frame ticks, 3 s cooldown.

### Where docs and code differ
- `classes.md` lists 7 m and Bày Trận for the seal in its rules table as if they were facts. They are plans.
- `docs/mmorpg/realm-progression.md` (27 Dec) says one path for everybody. `classes.md` (28 Dec) replaces it, and the code follows `classes.md`.

## 9. Absent

| Topic | Search | Nearest |
| --- | --- | --- |
| Stamina, mana, rage, energy | those words in `src/game`, `src/world`, `server`: only a comment about the giant's rage | cooldowns; fervor and intent in the pond |
| A resource per class | read `callings.ts` and `zone.ts` whole | `Fighter.souls` raises blade tier for all, `src/world/build.ts:14` |
| Elements, five-element cycle | `element`, `kim`, `mộc`, `thủy`, `hỏa`, `thổ`: only names of skills | families, `UNDOING` config.ts:411 |
| Burn, poison, bleed, generic buffs | `poison`, `burning`, `bleed`, `ignite`, `debuff`, `buff` as words | separate states, section 4 |
| Champion packs, affixes | `champion`, `affix`, `pack leader`: nothing | `ELITE` and traits |
| Enemy reactions in the world | `stagger`, `push`, `knock`, `poise` in `zone.ts`: player side only | `strikeEnemy` in the pond |
| Hit-stop, shake in the world | section 7 | `feel.ts` |
| Air combos | `juggle`; read `forms.ts` | `TOSS` |
| Comparison of two pieces of gear | `so sánh`, `→` in `src/ui`, `src/world`: only before/after of upgrade costs, `src/ui/WorldWorkshop.tsx:104-115` | `resolveHero`, build.ts:105 |

## 10. Constraints on any change

1. **Determinism.** Files in `src/game` that use `Math` import it from `./exact`; `Math.pow` instead of `**`; no clock, no `Math.random`, randomness from the seeded generator (`docs/ARCHITECTURE.md:255`).
2. **Tape and judge.** The board replays every ranked run and refuses any difference in wave, points, kills or time (`server/judge.ts:20-23`). Rules are named by a hash of the bundle and old versions stay on the server (`scripts/rules.ts`, ARCHITECTURE.md:257). `replay(tape, seed, mostTicks)` must keep its form (`src/game/replay.ts:1-5`).
3. **A new pond key** must be added to `PlayerInput` and to `nothing()` in `src/game/tape.ts:16-18`; the compiler enforces it. `preciseDash` sits above the other bits (tape.ts:150-151), so a new key shifts it. Fine for new rules, since each tape is judged by its own version.
4. `sim.debug.*` ends the tape. Anything built through it stays unranked.
5. **Feel belongs on the page.** Stops and shake may read events, never change them.
6. **World: server decides, page predicts.** Reach, pace and movement must stay in shared tables (`callings.ts`, `timing.ts`, `telegraph.ts`), or the fighter jumps back (`callings.ts:9-10`). The compact actor row and `VERSION` are a contract (`protocol.ts:4, 35-60`).
7. **Knockback in the world moves the server's position** of an enemy and needs `constrain`, as in zone.ts:950.
8. **Flags.** New world content goes behind a feature; with it off, everybody has exactly the numbers of before (`tests/world/callings.test.ts`).
9. **Budgets in CI** (`scripts/verify/budgets.mjs`): title payload < 13.75 MB (12.49 MB in the last report); draw calls <= 147 High, 105 Low; triangles <= 1.49 M / 955 k; shader programs <= 156. The report shows 136 programs and 94.5 calls on Low, so new materials are the scarce part.
10. **Touch.** The pond has a stick and 4 buttons (`src/ui/touch/TouchControls.tsx:140-154`), the world a stick and 4 with one of them the map (`src/ui/World.tsx:848-873`). A skill bar does not fit without redesign.
11. **Accessibility.** Warnings red or yellow, optional patterns, reduced motion, separate switches for shake, flashes and stops (settings.ts:86-99).
12. **Balance.** Bots in `tests/balance.test.ts` and `scripts/verify/world-balance.mjs`. Balance with real people and performance on real phones are unverified (`docs/STATUS.md`).

## 11. Guards

- Pond rules: `tests/` katana, forms, iaido, issen, parry, still, hurl, formation, point, wheel, myriad, counters, turning, crescent, relics, blades, traits, enemies, director, last, balance, skill.
- Contract: `tests/` determinism, tape, tape-inspector, exact, precision-input, third-input; `scripts/verify/determinism.ts`, `signatures.json`.
- Feel: `tests/feel.test.ts`, `camera.test.ts`, `combatClock.test.ts`.
- School: `tests/school-*.test.ts`, `scripts/verify/school.mjs`.
- World: `tests/world/` fist, callings, timing, prediction, wire, world, warden, runs, arts, versus, matches, hunt; `scripts/verify/world-fist.mjs`, `world-fights.mjs`, `world-balance.mjs`, `world-builds.mjs`, `world-dungeons.mjs`.
- CI (`.github/workflows/image.yml`): typecheck, tests, asset check, build, then browser parts fight, screens, regression with budgets.

I listed the test files and read `callings.test.ts` and part of `fist.test.ts`. What the others assert is inferred from their names.

## 12. Where a lesson attaches cheaply

Ordered by value for effort, in my judgement.

1. **Impact in the world.** Give `WorldApp.feedback` (`src/engine/WorldApp.ts:166`) a table like `feel.ts` for `Effect` events: camera kick and shake on parry, hurt, `palm`, kill. Page only, no protocol change. A true stop needs care because the world runs on server time: hold the pose of the struck body for a few frames instead of stopping the clock.
2. **Flinch in the world.** `Zone.hit` / the step that applies hits: a short `hurt` animation with an immunity after it, as in `common.ts:250`. It changes balance, because it cancels wind-ups; start without cancelling.
3. **A resource per class.** `Fighter` in `src/world/hits.ts`, filled in `land`, `palms` and the guard branch of `strike`. Fist: momentum from landed punches and guards, spent on a third palm. The pond's rule that only deeds of skill fill intent (`myriad.ts:29-47`) is a good model.
4. **The seal's kit.** `moves.seal`, the `lunges` branch in `cast` (zone.ts:531, 548), `opened`. The ward in `src/world/arts.ts` already has a place, a radius of 6 m and a duration, close to a placed formation.
5. **Champion packs.** `ELITE` and the traits exist in the pond. A leader whose escorts share its trait is a matter of wave composition. In the world it needs new fields on `Mob`.
6. **Telling a finisher apart.** `technique` is already on pond hit events (combat.ts:78); the world's `swing` already carries the combo number (zone.ts:469).
7. **Boss balance on screen.** `mind.poise` exists (`src/game/enemies/boss.ts:20`), but a grep for `poise` in `src/ui` and `src/render` finds no gauge for a lord. The world HUD already shows the player's own (`src/ui/World.tsx:790`, "Tư thế"), so the part exists.
8. **Gear comparison.** `resolveHero` is pure: run it on a copy with the other piece and show the difference.
