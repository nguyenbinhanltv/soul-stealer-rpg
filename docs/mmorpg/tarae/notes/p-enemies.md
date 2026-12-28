# Hồn Kiếm: enemies, bosses, encounters (map for the TARAE comparison)

Repo: `soul-stealer-rpg` at `ac2364c`. Read-only pass. Nothing was run: every number below was read in the code or computed from it by hand. All paths are relative to the repo root.

State words: **live** = shipped in the default game or in production; **flag** = code exists but a server flag keeps it off by default; **partial** = there, but thin or only in one of the two modes; **planned** = only in docs; **absent** = searched and not found.

## 0. The one thing to understand first

There are two separate games, with two separate enemy systems.

| | Pond ("sân hồ") | Open world ("thế giới mở") |
|---|---|---|
| Code | `src/game/*`, class of functions over one `World`, single player | `src/world/zone.ts` (`Zone`), wrapped by `server/world/region.ts`, server-authoritative, shared |
| Enemies | 8 ordinary kinds, a gate, 5 lords, 3 elite traits, 3 omens, 5 timed field events | husk, wisp, brute, one warden, one gate. **One attack each** |
| Bosses | 5 lords, 2 phases each, 4 to 7 attacks, signature art, kneel and last stroke | Warden with one sweep, no phases. Five dungeon guardians that reuse the warden/brute body and its one attack, plus a floor puzzle |
| Difficulty | grows per wave without end | flat: no level scaling, same HP and damage as pond wave 1 |
| Status | live | live in production behind an invite code, `WORLD_LIMIT=4`; dungeons, auto-hunt, routes and everything in `features` are **off** there because `deploy/k3s/app.yaml:237-262` sets no `WORLD_FEATURES` (flags parsed in `server/world/store.ts:131-133`) |

Consequence for the comparison: most of what TARAE shows (packs with a champion, multi-phase bosses, affixes on enemies, timed events) already exists in the pond in some form, and is almost entirely missing from the open world, which is the mode that resembles TARAE.

Shared data: `src/world/zone.ts:312` and `:868` read HP and damage from the pond table `ENEMIES` (`src/game/config.ts:853-867`). Changing a pond enemy changes the world too.

## 1. Pond: enemy table

`ENEMIES`, `src/game/config.ts:853-867`; first wave `FIRST_MET` `:873`; weakness `UNDOING` `:411-425`. Player for scale: 120 HP, 6.4 m/s, dash 0.2 s at 25 m/s with 0.3 s of safety and 0.85 s cooldown (`PLAYER`, `config.ts:50-60`). Pond radius 15 m (`ARENA`, `config.ts:7-13`).

| Kind | HP | Speed m/s | Damage | Souls | First wave | Weak to (wounds) | Attack, telegraph, total warning time |
|---|---|---|---|---|---|---|---|
| husk "Drowned Husk" | 66 | 3.9 | 10 | 1 | 1 | slash (1) | claw, sector r1.9 m ±0.85 rad, 0.50+0.06 = **0.56 s**; recover 0.4, rest 0.5-1.1 (`enemies/husk.ts:24-39`) |
| wisp "Lantern Wisp" | 50 | 2.4 | 9 | 2 | 2 | pierce (3) | bolt, windup **0.8 s**, no ground paint; 1 bolt before wave 6, 2 before 16, then 3; 6 m/s; rest 1.6-2.6 (`enemies/wisp.ts:25-28`) |
| kasa "Paper Umbrella" | 105 | 3.3 | 20 | 2 | 3 | pierce (3) | rush, line 8.5x1.5 m at 13 m/s, **0.9 s**; from wave 11 comes back once with 0.65 s; reels 1.3 s, 2.6 s if it hits a lantern; at most 2 strips (`enemies/kasa.ts:27-36`, `RUSH` `config.ts:879`) |
| brute "Stone Brute" | 330 | 2.1 | 22 | 5 | 3 | crush (3) | slam, circle r2.7 m 1.7 m ahead, 0.95+0.08 = **1.03 s**; from wave 6 a ring to 6.5 m at 8 m/s, 60% damage (`enemies/brute.ts:22-35`) |
| toad "Moon Toad" | 190 | 5.4 | 18 | 3 | 6 | slash (2) | pounce circle r1.75, 0.8+0.55 = **1.35 s**; croak circle r2.4 **1.0 s** then ring to 6 m; tongue 0.3 s steals souls (belly 7, interest 0.5) (`enemies/toad.ts:35-41`, `TOAD` `config.ts:1070-1088`) |
| spider "Silk Spider" | 210 | 4.3 | 16 | 3 | 7 | crush (2) | pounce circle r1.6, 0.75+0.5 = **1.25 s**; spin 0.7 s hangs a web (15 s, max 4) that holds flying blades (`enemies/spider.ts:19-23`, `SPIDER` `config.ts:1094-1127`) |
| mada "Water Ghost" | 200 | 5 | 10 | 3 | 8 | slash (2) | grasp circle r1.45 **0.85 s**, then holds 2.4 s with a pull every 0.5 s; one at a time (`enemies/mada.ts:17,58`, `MADA` `config.ts:885-898`) |
| gate "Quỷ Môn" | 1300 | 0 | 15 | 6 | 4 | crush (4) | wind, line 8x2.8 m **1.06 s**, as its doors open (`enemies/gate.ts:15-22,54`, `GATE` `config.ts:904-928`) |

All attacks stop following the player part-way through the windup (`track` 0.55-0.85 of it), then the shape is fixed.

### Rules for a crowd (`src/game/enemies/director.ts`)
- At most 3 melee windups at once, 2 for the others while a warden stands (`:12,:18-28`). At most 2 shots in the making, at least 0.35 s apart (`:13-15,:31-39`).
- At most 2 walk round to his back, from 7.5 m, circling at 3 m, and only if somebody holds him from the front (`:44-87`).
- Guarded by `tests/director.test.ts:29-111`, `tests/enemies.test.ts:93` ("come from at most three at once").

### Telegraph contract (`src/game/hazards.ts`)
- Shapes: `circle | sector | line` (`paint` `:19`, `warn` `:37`). "Warnings are honest": only the painted shape counts, tolerance 0.15 m (`:11-12`).
- Other hazards: shockwave rings 0.8 m wide, bolts that live 6 s, dragon walls of water, volatile cores.
- Look: one ground shader, crisp rim plus a fill that touches the rim on the tick of the blow, 0.17 s flash on landing, 0.16 s fade if cancelled, at most 28 shapes in **one draw call** (`src/render/vfx/telegraphs.ts:12-19,186-194`). Overload keeps the closest and the soonest (`src/render/vfx/threatPriority.ts:3-12`).
- Colour: one hostile colour, vermilion `#ff3a1f`, or yellow `#ffe11f` for colour-blind players (`src/render/palette.ts:242-252`; setting `warning`, `src/engine/settings.ts:86`, `src/ui/screens/Settings.tsx:34`). Option "Patterned warnings": rings for the threat to parry, dots for circles, stripes for sectors and lines (`telegraphs.ts:138-145,236`; `Settings.tsx:32`).
- Sound: heavy attacks swell while they wind up, and an attack that nobody can see is louder (`src/audio/cues.ts:32,337-343`). Arrows at the edge for off-screen strikes (`src/render/beyond.ts`).

## 2. Pond: waves, density, growth

`src/game/waves.ts`, `src/game/config.ts:1287-1310,1381-1382`.

| Wave of a zone | Make-up in zone 1 | Extra |
|---|---|---|
| 1 | 32 husks | ferry from wave 6 on |
| 2 | 33 husks, 6 wisps | bamboo grove |
| 3 | 32 husks, 6 wisps, 3 kasa, 2 brutes, 1 elite | night army from wave 8 on |
| 4 | 33 husks, 7 wisps, 5 kasa, 3 brutes, 2 elites | Quỷ Môn joins the second group; bamboo regrows |
| 5 | one lord | grove sinks |

(`PLANS` `waves.ts:35-40`. Growth per zone, for at most 5 zones: husk 2, wisp 1, kasa 1, toad .8, spider .5, mada .6, brute .7, elites .8, `:42-43`.)

- Groups of about 5 that swell towards the end; the next one rises when 3 are left or after 8 s; at most 20 on the field (`:51-57`). Each group splits into **packs of about 3** that come from different sides (1.9 rad apart, `:59-60`). They rise 10.2-13 m out, at least 6.5 m from him, one every 0.14 s (`:62-65`).
- 3 s between waves, 6.6 s after a zone (`INTERMISSION`, `ZONE_PAUSE`). A zone heals 40%.
- Strength: HP x1.2 per wave to wave 21, then x1.08; damage x1.14 per wave for ever (`WAVE_GROWTH` `config.ts:1301-1307`). The player gets +3 HP and +3% damage per wave (`TEMPER` `:1310`).

| Wave | HP factor | Damage factor | Husk HP / damage | Boss HP |
|---|---|---|---|---|
| 1 | 1.00 | 1.00 | 66 / 10 | |
| 5 | 2.07 | 1.69 | 137 / 17 | warden 9 539 |
| 10 | 5.16 | 3.25 | 341 / 33 | rival 25 799, dragon 26 831, fox 35 602 |
| 15 | 12.84 | 6.26 | 847 / 63 | rival 64 196, fox 88 590 |
| 20 | 31.95 | 12.06 | 2 109 / 121 | dragon 166 130 |

Measured by bots, not people: they fall between waves 10 and 32, half of them by wave 20 (`docs/STATUS.md`, "Not verified").

## 3. Pond: elites and their traits

`ELITE` (`config.ts:1274`): size x1.2, HP x2.4, damage x1.35, speed x1.12, souls x3, points x3. Any kind but wisp and mada can be one (`waves.ts:49`). One trait each, dealt in turn: volatile, aegis, shade (`waves.ts:46,103`). Rules in `src/game/enemies/traits.ts`.

| Trait | Rule | Colour (`palette.ts:256`) |
|---|---|---|
| Aegis "Hộ Hồn" `config.ts:1277` | ordinary enemies within 4.8 m take 35% of a blow; when it falls they all reel 1.1 s | gold `#ffc25a` |
| Volatile "Bạo Hồn" `:1279`, `cores.ts:10` | leaves a core: circle 3.2 m, fuse **1.3 s**, 20 harm to him, 150 to enemies (both scaled), sets others off | ember `#ff7420` |
| Shade "Ảnh Hồn" `:1281` | smoke for 1 s, comes out 1.6 m behind him, rests 4.5-7 s; the place is marked first | rose `#ff2a78` |

Signs: permanent health bar in the trait's colour over the head (`render/vfx/bars.ts:118-132`), aura (`actors/enemyView.ts:387-407`), optional shoulder crests behind the "Ink accents" setting (`actors/crests.ts`, `actors/enemies.ts:130`), a note on the side the first time in a run (`engine/GameApp.ts:91-96,1464`). An elite is **not** the leader of a pack: it is one body of an ordinary group and the group has no name, no shared behaviour and no reward of its own.

Tests: `tests/traits.test.ts` (aegis `:29`, volatile `:66`, shade `:121`), `tests/waves.test.ts:45`.

## 4. Pond: the five lords

Shared rules, `src/game/enemies/boss.ts`:
- Two phases, the second at half health (`:29-35`), after a roar of 1.6 s in which it cannot be hurt.
- Never the same attack twice in a row, and what has waited longer is likelier (`pickAttack` `:37-43`).
- Poise 100, recovers 2.5 per second, breaks into 1.2 s of stagger, then 8 s steady (`:11,:49-58`). Parry, crush blades, the bell (30) and lightning (34) shake it.
- **Đoạn Hồn (finisher):** at zero health the lord keeps 1 HP and kneels for 5 s; a dash through him from up to 9 m kills and frees 8 extra souls; if nobody comes he falls by himself (`kneel` `:66`, `tickKneeling` `:86`, `LAST` `config.ts:546-555`). One Flash and Myriad kill at once (`:61`). A slow-motion camera shot belongs to it (`src/render/finale.ts`). A lord killed this way becomes a callable guardian for the run (`GUARD` `config.ts:564-660`, `src/game/guard.ts`).
- Order: warden is always first (wave 5), the other four in an order given by the seed (`lordOf`, `src/game/signs.ts:19-32`). Rises 6 m across from him (`waves.ts:157-163`).

Warning times in **seconds**, from the first paint to the blow. P1 / P2 = first / second phase. P2 divides the windup by the pace factor.

### Lantern Warden, 4600 HP, 9 damage, pace P2 1.28 (`enemies/warden.ts:38-78`)
| Attack | Shape | P1 | P2 |
|---|---|---|---|
| Cleave | sector r5.6 m ±1.05 rad | 1.00 | 0.80 |
| Leap | circle r3.4 m, then ring to 9.5 m at 8.5 m/s x0.55 (second ring after 0.45 s in P2) | 1.40 | 1.09 |
| Barrage | 20-bolt rings with 3 gaps, or a spiral in spring; no paint | 0.80 windup | 0.63 |
| Summon (P2 only, every 15 s at most) | 2 + min(2, zone) husks and a wisp | | 0.63 |
| Season's art (P2 only, every 15 s) | 3 figures, one every 0.82 s, each seen for 0.86 s | | 0.78 windup |
| Encore: autumn cleave / summer barrage / winter leap | at 0.72 of the usual windup | 0.75 / 0.58 / 1.20 | 0.61 / 0.45 / 0.94 |

Rest between attacks 0.6-1.1 s, divided by 1.7 in P2 (`:173`). Four seasons give four habits (`:69-78`) and four arts (`enemies/arts.ts:15-92`).

### Rival "Tâm Ma", 5000 HP, 12 damage, pace 1.18 (`enemies/rival.ts:42-57`)
| Attack | Shape | P1 | P2 |
|---|---|---|---|
| Three cuts | sectors r3.1, r3.1, r4.3 m | 0.67, 0.47, 0.67 | 0.58, 0.41, 0.58 |
| Iai dash | line 9.5x1.5 m | 0.82 | 0.70, then up to two more at 0.47 |
| Swarm | 3 (P2: 6) blades, each its own strip, one every 0.2 s | 0.70 windup, each strip 0.64 | 0.59, 0.64 |
| Reap (blades fly home through his back) | strips | 0.86 | 0.73 |
| Art Tam Ảnh Trảm (P2, every 15 s) | 7 strips, one every 0.36 s, each seen 0.76 s | | 0.70 windup |
Dodges flying blades it can see (rest 6.5 s / 4.8 s, `:55`). Open for 0.95 / 1.25 / 1.1 / 1.7 s after cuts / iai / reap / art.

### Flood Dragon "Giao Long", 5200 HP, 11 damage, pace 1.22 (`enemies/dragon.ts:22-40`, `DRAGON` `config.ts:1149-1163`)
| Attack | Shape | P1 | P2 |
|---|---|---|---|
| Bite | line 5.8x2.3 m | 0.80 | 0.66, second bite 0.49 |
| Breach | line to 17 m, 0.72 s of flight, ring to 7 m | 1.10 + flight | 0.90, second 0.70 |
| Coil | circle r3.4 m | 1.47 | 1.23 |
| Jets | 3 / 5 lines, +0.27 s each | first line about 0.71 | about 0.58 |
| Art Nộ Đào (P2, every 16 s) | 3 walls across the pond at 9.5 m/s, a gap 3.5 m wide each, one every 1.3 s | | 1.11 windup, about 1.8 s more to the middle |
Cannot be hit under water.

### Giant "Vạn Cốt", 5000 HP, 10 damage, pace 1.18 (`enemies/giant.ts:28-43`, `GIANT` `config.ts:1207-1230`)
| Attack | Shape | P1 | P2 (repeat) | Open for |
|---|---|---|---|---|
| Palm | circle r2.6 m, ring to 5.2 m | 1.20 | 1.02 (0.85) | 1.75 s |
| Dig | circle r1.9 m | 1.05 | 0.89 (0.75, twice) | 1.45 s |
| Clap | line 8.4x2.6 m | 1.20 | 1.02 | 1.9 s |
| Gnaw | circle r2.1 m | 0.90 | 0.76 | 1.45 s |
| Arm sweep | sector 11.6 m ±0.8 rad, 0.62 s to pass | 1.15 | 0.97 (0.68) | 1.35 s, +0.5 if parried |
| Spit | 3 / 5 skulls at 9.5 m/s, can be sent back | 0.80 | 0.68 | |
| Art Bạch Cốt Lao (P2, every 17 s) | 3 bone cages r4.3 m, close in 1.55 s, one gap | | 1.02 windup | 1.7 s |
Weak-point boss: the ribs halve every blow (`through: 0.5`), only the hand, arm or head that has just struck takes full damage.

### Nine-Tailed Fox "Cửu Vĩ Hồ", 6900 HP, 22 damage, pace 1.18 (`enemies/fox.ts:22-32`, `FOX` `config.ts:1169-1201`)
| Attack | Shape | P1 | P2 |
|---|---|---|---|
| Pounce | circle r2.25 m | 1.16, then one at 0.92 | 1.16, then two at 0.92 |
| Tail lash | 3 / 5 strips 7.2x1.35 m, +0.13 s each | 0.92 | 0.80 |
| Fox fires | 5 / 8 aimed bolts at 8 m/s, one every 0.15 s, every second one ahead of him | 0.95 windup | 0.81 |
| Art Mê Hồn (both phases, first after 6 s, rest 20 / 16 s) | 3 / 5 foxes round the dais, only the real one is mirrored in the pond; 0.5 s to settle, 3.3 s to look, then each leaps with 0.85 s of warning, one every 0.45 s | 0.85 veil | |
Nine tails are nine marks on her health: each ninth lost frees a soul and drops a tail (`countTails`, `src/game/maze.ts`). Finding her: 2.1 s of stagger and a tail.

Summary of boss tells: slow single blow 1.0-1.5 s in P1, 0.8-1.25 s in P2; follow-ups 0.41-0.94 s. Player's parry window is 0.28 s (`PARRY` `config.ts:259-282`).

### Entrance, HUD and sound of a lord
- Camera entrance: 0.5 s in, holds to 2.05 s, 0.6 s back; its own shot for each lord; can be cut short; once per kind per page visit; off with "Camera leaves him" (`src/render/entrance.ts:7-29`, `GameApp.ts:1676-1681`). `tests/entrance.test.ts:56` proves it is over before the first blow can be wound up.
- Name written with a brush in the headline lane (2.7 s entrance, 3.2 s boss, 2.8 s phase; `src/ui/hud/Banners.tsx:12-18`), with the epithet. Phase line per lord, `GameApp.ts:1584-1589`.
- Boss bar: name, epithet or the name of the art in progress, trail, two phase lozenges, cracks for wounds (`src/ui/hud/BossBar.tsx:42-75`).
- Sound: gong on spawn, roar on phase two, triumph on death (`cues.ts:396-402`), a theme per lord (`src/audio/themes.ts`). Shake 0.6 / 0.7 / 1.0 and time stop 0.22 s on death (`src/engine/feel.ts:200-205`).
- Optional weather at the edge of the sky per boss phase (`Settings.tsx`, `weather`).

Tests: `tests/{enemies,arts,rival,dragon,giant,fox,last,guard,entrance,camera}.test.ts`.

## 5. Pond: field events and omens

| Event | When | Warning | What it does | Reward | Code |
|---|---|---|---|---|---|
| Quỷ Môn (gate) | wave 4 of every zone | wind 1.06 s | doors open 1.6 s after it rises, 1 s to open, 3.8 s open, 0.7 s to shut, 2.6-3.6 s shut; lets out 3 (+0.5 per zone, max 5), at most 6 about; shut doors pass 20%; 4 crush blows break them | souls it swallowed (max 12), sword intent | `config.ts:904-928`, `enemies/gate.ts` |
| Vong Thuyền (ferry) | wave 1 of a zone, from wave 6 | pole circle r1.5 m 1.05 s | crosses in about 29 s behind the dais with 5 soul lanterns | 2.5-5 souls per lantern; all five: 15% health | `config.ts:934-961`, `src/game/ferry.ts` |
| Trúc Lâm (bamboo) | waves 2 and 4 | 1.1 s when an enemy breaks one | cut stalks fall on enemies for 45 (scaled) | terrain weapon | `config.ts:1236-1271`, `src/game/grove.ts` |
| Âm Binh (night army) | wave 3, from wave 8 | gong lifts 1.2 s, every 3.6 s | whoever moves during the 1.25 s gaze gets 3 spears (each seen 0.9 s) | standing still fills sword intent; a bow if never seen | `config.ts:1020-1064`, `src/game/army.ts` |
| Độ Kiếp (ordeal) | after a wave in which he rose a rank | 1.3-1.05 s, the last bolt 1.9 s r4.8 m | 3 to 9 lightning bolts, can be parried into the blades | 75% of the harm back, charged blades | `config.ts:1355-1377`, `src/game/ordeal.ts` |
| Omens (Lôi Vũ, Huyết Nguyệt, Nguyệt Thực) | a whole zone, from zone 3 | lightning 1.15 s r2.3 m, every 3.3 s | lightning that also hits enemies / enemies +40% speed and double healing / one lantern in whose light he deals x1.4, x0.9 outside | | `config.ts:1313-1379`, `src/game/omens.ts`, `signs.ts:34-45` |
| Seasons: ice holes, wind and whirls, webs | winter, autumn | | | | `config.ts:967-1008` |

None of these is a race against a clock with a pass or fail result: they are things that pass by.

### Timed trials that exist
- *Luận Kiếm* duels: one kind of enemy at a fixed strength with a par time in seconds (husk 11, wisp 9, kasa 9, brute 5, gate 22, warden 32, toad 14, spider 14, mada 6, rival 46, dragon / giant / fox 40), three marks: won, in time, unscathed (`DUEL` `config.ts:90-113`, `src/engine/duels.ts:20-40`).
- *Thập Quan* boss rush: ten gates or a four-gate route, best total time, stored locally, modes expedition / classic / attrition / glass (`src/engine/rush.ts:3-60`; `scripts/verify/rush.mjs`).
- *Nhật Luyện* daily run: season, arms and omen from the seed (`src/game/daily.ts`), scored on the server board.
- Warden drills in the Sandbox: cleave, leap or barrage only (`src/ui/screens/Sandbox.tsx:35`, `src/engine/practice.ts:15-26`).

## 6. Open world: ordinary enemies

`src/world/zone.ts`, geometry in `src/world/telegraph.ts`, places in `src/world/shore.ts`.

| Kind | HP | Damage | Reach (radius) | Shape | Warning | After a blow |
|---|---|---|---|---|---|---|
| husk "Xác đuối" | 66 | 10 | 2.65 m | sector ±1.3 rad | 40 ticks = **0.67 s** | 65 ticks = 1.08 s |
| wisp "Ma đèn" | 50 | 9 | shoots from 8 m, 12 m | circle r1.25 m, only its target sees it | 50 ticks = **0.83 s** | 1.08 s |
| brute "Thạch quỷ" | 220 on the shore (`:133,:312`), 330 on the lake | 22 | 3.5 m | sector ±1.3 rad | **0.67 s** | 1.08 s |
| warden "Thạch Vệ" | 4600 | 9 | 5 m | sector ±1.85 rad (212 degrees) | **0.67 s** | 1.08 s |
| gate wind | see below | 15 | 8 m | line 8x3 m | 60 ticks = **1.0 s** | |

(`windup`, `arc` `telegraph.ts:5-8`; radii `zone.ts:946`; next blow `:883`; clock `HZ = 60` `protocol.ts:5`.)

Differences from the pond that a player would feel: a brute warns 0.67 s here against 1.03 s there, and its blow is a sector and not a circle; one attack per kind; no traits; no levels; no ring, no stagger, no knock-down.

**Camps.** Nine on the shore (6 bamboo, 3 bell bank; `shore.ts:40-50`) and five on the lake (`:66`). Each has 4 mobs in a 2.4 m ring: 3 husks and a wisp, or 2 husks, a brute and a wisp in camp 6 and on the lake (`zone.ts:211-217`). That is 36 mobs on a map of 308x224 m, one per about 1 900 m2; the nearest camp is 33-60 m away, 5-9 s at 6.4 m/s. No roaming or patrolling enemies on the trails.
- Respawn 75 s after death (`campRespawn` `:131`), put off while somebody stands within 2 m (`:889`). HUD shows the wait (`campWait` `:383-396`).
- Crowds: six active players within 16 m for 30 s open 8 reserves; for 1 s with a recent kill, 4 (`updateCamps` `:360-380`).
- Notice from 10 m, leash about 23 m from home, full heal 5 s after it has lost everybody (`:916-942`). Never into the safe circle of 24 m round Bến Đèn (`shore.ts:79`).
- Per victim at most 3 melee and 2 ranged windups (`:953-954`).
- Death: 8 s, then the dock or the stone; no loss (`:807,1221-1232`).

**Reward for a kill:** 1 tu vi, 1 ash per 5 kills with 25% for one more, 1 mastery, a try for a seal every 60 kills at 10%; needs 10% of its HP, or a guard, within 15 s (`build.ts:141-211`, `zone.ts:1139-1190`, `hits.ts:154`). `docs/mmorpg/plan.md:134` still says 5 XP and a certain ash per kill; the code won.

**Bamboo:** cut stalks do 55 to mobs in 0.8 s, 15 to players when a brute breaks them with 1.2 s of warning, back after 45 s (`:496-525`, `protocol.ts:94`).

Tests: `tests/world/{world,bamboo,lake,progression,route,hunt,timing,prediction}.test.ts`; `scripts/verify/world-balance.mjs` (income per hour), `world-bamboo.mjs`.

## 7. Open world: Quỷ Môn, the one public event

`Zone.gateStep` `src/world/zone.ts:1021-1057`, `resolve` `:1084-1131`, `endGate` `:1004-1020`.

| Step | Time | Notes |
|---|---|---|
| ready | until a living player is within 22 m of (83, -43) | not on a clock of its own: it waits for the first visitor |
| calling | 15 s | |
| fight | 240 s | three layers of 2100 HP x players within 22 m (1-20), fixed when a layer begins (`:973-979`) |
| cycle | 8.5 s: 1 s warning, wind, 3.8 s open, about 3.7 s shut | 3 husks at each breath, at most 6 about (`:1047-1055`) |
| shut | 20% of the damage; 4 crush hits keep it open | (`:1089-1096`) |
| rest | 240 s | then ready again |

Reward: a "beat" is a window of 10 s in which he did at least 0.5% of the layer, cracked it, or guarded against its children. 3 beats and one in the last 45 s: 60 tu vi, 12 ash, 12 mastery, a 25% try for a seal, a cosmetic imprint. Fewer: 20 and 4. A lost gate: nothing (`hits.ts:123-152`, `build.ts:165-191`). HUD: name, health, layer n/3, open or locked n/4, own credit n/3 (`src/ui/World.tsx:677-705`). The map shows its phase and seconds left (`WorldPanels.tsx:115-117,162`).

Tests: `tests/world/continuity.test.ts:23,45,62,100`, `tests/world/world.test.ts:210,219`, `scripts/verify/world-gate.mjs` (two browsers, a cut connection at the moment of the reward).

## 8. Open world: Thạch Vệ, the one world boss

- Rung up at (-71, 77) by somebody who has done the lake quest (`region.ts:460-465`, `Zone.summon` `zone.ts:1215`). 300 s until it can be rung again (`:1187`). Not on a schedule and not announced.
- 4600 HP however many fight (at most 20 seats, `wardenLimit` `protocol.ts:6`, `gather` `:1192`), 9 damage, one sweep, no phases, no adds, no enrage. Contributors of 1% get 60 tu vi and 12 ash, 'untouched' gives a badge (`:1145,1176`).
- Measured by a bot: about 61.6 s alone with +0 gear, 59.4 s with +9 (`docs/mmorpg/expansion-playtest.md:77-79`). 14 hits would be needed to kill a 120 HP swordsman.
- Presentation: boss bar with one line of advice (`World.tsx:648-675`), a boss camera within 14 m (`worldView.ts:501-503`). **No** entrance, no gong, no name in brush, no music: the world runs the soundscape with music at 0 (`src/engine/WorldApp.ts:72,87`), and no effect type for a windup exists, so a warning is only seen (`protocol.ts:61-69`, `WorldApp.ts:170-205`).

Tests: `tests/world/warden.test.ts:81,112`.

## 9. Dungeons (flag `runs`)

`server/world/encounter.ts`, `rooms.ts`, `src/world/runs.ts`. A round court of 12 m. 1-4 players, vote of 30 s, checkpoint after each guardian kept for 72 h.

| Guardian | Body | HP story / hard (x(1+0.9 per extra player)) | Shield comes back at | Mechanic (hard version) |
|---|---|---|---|---|
| Thợ giữ than | brute | 5300 / 7420 | 2/3, 1/3 | lure its slam onto a pillar (two pillars) |
| Bóng lò | warden | 6900 / 10 488 | 2/3, 1/3 | shut two valves, one by luring a blow (three, and they reopen) |
| Người đưa đò | warden | 5200 / 8 060 | 2/3, 1/3 | touch the boat, then cut the anchor (the boat drifts) |
| Đôi hộ đăng | warden + brute | 3200 each / 4 864 | none; the survivor once | light two lanterns, then guard or dodge; the shield changes sides every 10 s alone, 7 s in a party (6 / 5) |
| Chủ chuông | warden | 7700 / 11 935 | 1/2 | water, fire, ice in order, then choose boat or bell (reversed in the second half) |

(`vigour`, `hardy`, `guards` `encounter.ts:26-31`; `max` `:83`; marks `:101-134`.) Time limit 6 min per guardian in Lò chìm, 10 in the palace (`:79`). Twins never land blows closer than 75 ticks alone, 40 in a party (`:18,:183-198`). The attack is always the ordinary 0.67 s sector of its body. A solved shield heals 32 (hard 10).

Reward per guardian: 20-28 tu vi and 5 ash in story, 30-40 and 7 on hard (`runs.ts:118-131`), for everybody who worked in at least 2 windows and solved something, or in 30% of the windows (`earned` `:298-308`). `docs/mmorpg/expansion-balance.md:127-128` still promises 90-100 XP and 21-23 ash per boss; the code pays far less on purpose, because `scripts/verify/world-dungeons.mjs` fails above 1.1 x 1020 tu vi per hour.

Real fights in a browser by a script: 70, 89, 69, 104 and 107 s (`docs/mmorpg/expansion-playtest.md:65`), against 20-30 min planned for the raid (`expansion-plan.md`, section 9).

`Encounter.proof()` already records ticks, hits taken, solved, defended per player (`:47-59`), used for medals only.

Planned: 8-player version in two groups of four, after E33-34 (`docs/mmorpg/expansion-plan.md`, section 9, "Quy mô"). `implementation-status.md:42` marks E21 PARTIAL.

Tests: `tests/world/runs.test.ts` (127, 190, 249, 474), `scripts/verify/{world-dungeons,world-fights,world-runs}.mjs`.

## 10. Absent (what was searched)

| Topic | Search in `src/game`, `src/world`, `server/world` | Nearest hook |
|---|---|---|
| Champion pack: a named leader with escorts, shared affix, own reward | `champion`, `elite`, `trait` (0 hits in `src/world` and `server/world`) | pond traits `src/game/enemies/traits.ts`; `Mob.extras/reserveFor` `src/world/zone.ts:218-224` |
| Elites or traits in the open world | `elite|trait` in `src/world`, `server/world`: 0 | `Pose.style` already travels and already opens the gate's doors, `src/render/worldActor.ts:169-175` |
| World boss with several attacks or phases | read `enemyStep`, `strike`, `telegraph.ts`: geometry depends on `kind` alone | `src/game/enemies/warden.ts`, `Pose.anim` |
| Third phase, enrage | `phase === 3`, `third phase`, `enrage`: 0 | `enterSecondPhase` `src/game/enemies/boss.ts:30` |
| Boss bar in segments | read `BossBar.tsx` | fox tails, dungeon `guards` |
| Events on a timetable or along a route, invasions | `invasion`, `roaming`, `patrol`: 0; `gateStep` waits for a visitor | `gateStep` state machine; pond ferry and army |
| Timed trial in the open world (kill x in y s) | read `src/world/realmTrials.ts` (question and answer drills), `agenda.ts`; `time attack/trial`: 0 | duel par times; `Encounter.proof` |
| Chests, shrines to clear, cursed objects | `chest`, `treasure`, `rương`: only a bone name | gate settlements |
| Elemental damage or resistance on enemies | `element`, `poison`, `ngũ hành` in `src/world`, `schoolBuild.ts`, `enemies/common.ts`: none | family weakness `UNDOING` `config.ts:411` (pond only) |
| Enemy level or difficulty tiers in the open world | read `spawn` `zone.ts:310-328`: fixed numbers | `Ticket.hard`, `hardy` |
| Entrance, music or voice for a world boss | grep `ntrance|music|theme|lord|gong|roar` in `worldView.ts`, `WorldApp.ts`: 0 | `src/render/entrance.ts` has the warden's shot already |
| Off-screen threat arrows in the open world | grep `threatsOf|radar|beyond` in `worldView.ts`, `WorldApp.ts`, `World.tsx`: 0 | `src/render/beyond.ts` |

## 11. Constraints on any change

1. **Any edit under `src/game` breaks a pinned test.** `tests/ue5-reference.test.ts:90` compares the SHA-256 of the whole rules bundle, a trace of 3 600 ticks, the number of random draws and the outcome (wave 3, 77 kills, 885 points) with `docs/ue5/ordinary-12345.json` and `.tape`. `src/game` has not changed since that lock. A new enemy means a deliberate re-capture (`HK_UE5_CAPTURE=1`) and a word to the UE5 port (`docs/ue5/08-pond.md` checks husks against the web rules).
2. **Determinism.** 60 Hz ticks (`TICK` `config.ts:5`), `Math` from `src/game/exact.ts`, durations through `wholeTicks`, randomness only from `w.rng`, in a fixed order. New scenery takes a generator of its own so that the rest of the run stays as it was (`tendGrove` `src/game/grove.ts:81`). Guards: `tests/{determinism,tape,exact,chaos}.test.ts`, `scripts/verify/determinism.ts`.
3. **The server replays every scored run** with the rules it was played by (`server/judge.ts`, `server/shelf.ts`): a run of 24 min takes about 2 s, limit 180 s and 32 MB. Per-tick work of new enemies counts there.
4. **Honest telegraphs.** What hurts must be painted (`hazards.ts:11`), long enough (`tests/giant.test.ts:98`, `rival.test.ts:62`, `enemies.test.ts:222`), and escapable on foot (`arts`, `dragon.test.ts:290`, `giant.test.ts:249`). At most 28 shapes are drawn.
5. **Crowd limits** of `director.ts` in the pond, 3 melee / 2 ranged per victim in the world.
6. **Colour.** Warnings use `HOSTILE_COLOR` only, traits stay warm and gifts cold (`palette.ts:242-268`); yellow mode and patterns must keep working; never colour alone.
7. **Budgets**, `scripts/verify/budgets.mjs`: first download under 13.75 MB; draw calls at most 147 (High) and 105 (Low); 1.49 M and 955 k triangles; 156 shader programs. New bodies go into `LATE_MODELS` (`src/render/late.ts:10`) with a pool and a warm-up; 13 models are late already.
8. **World protocol.** `VERSION = 2` (`protocol.ts:4`). The client derives a telegraph from `kind`, `warn`, `radius`, `face` (`src/world/telegraph.ts:17`), the same function the server uses to hit, so a second attack needs a branch both sides read, for example on `anim`, which already travels. `Kind` is a closed union, `HP` must fit the wire row (`src/world/wire.ts`).
9. **World saves.** Spawn order and ids are part of saved encounters (`zone.ts:213-224`). New mobs go at the end. Rewards are one receipt per spawn (`source` `:329`), and a boss or gate must never pay twice.
10. **Economy.** One tu vi per kill, 60 per gate or boss. `world-balance.mjs` and `world-dungeons.mjs` hold hourly income near 1020; a champion or event must be paid within that.
11. **Load.** A shared zone in one Node process at 60 Hz, `WORLD_LIMIT=4` and 512 MB in production (`deploy/k3s/app.yaml:247,260-262`).
12. **Auto-hunt** only knows husks and wisps and stops at special places (`server/world/autoHunt.ts:120-160`): new enemies in camps must be ignored or avoided by it.
13. **Reduced motion and comfort.** The system setting turns off shake, flashes and camera moves (`src/engine/settings.ts:96-99`, `GameApp.ts:208`). Entrances must be skippable and leave a boss no free blow (`tests/entrance.test.ts`).
14. **Touch.** The camera has to keep boss, leap and warnings inside the frame that HUD and thumbs leave free (`tests/camera.test.ts`, `docs/ARCHITECTURE.md:440-449`).
15. **Balance test** `tests/balance.test.ts`: the bot must pass wave 15 on average with each formation, and the three stay within a factor of 1.3.

## 12. Where a lesson could attach cheaply

1. **Champion packs in camps.** One camp in n respawns with a named leader and one pond trait. Aegis fits a shared fight best and needs no new telegraph. Hooks: `Zone.enemyStep` respawn block `src/world/zone.ts:887-906`, `resolve` `:1058`, the name on `Pose.name`, the trait on `Pose.style`; art exists: `TRAIT_COLORS`, `src/render/actors/crests.ts`, `src/render/vfx/traits.ts`.
2. **Thạch Vệ with the moves he has in the pond.** Leap (circle) and a second phase at half health, chosen on the server, told by `anim`. `src/world/telegraph.ts:5-38`, `zone.ts:944-963`. The clips are in the warden's model already. Scale HP by seats as the gate does (`:973`).
3. **An entrance, a gong and a theme for the world boss.** `src/render/entrance.ts:18-29` has the shot, `cues.ts:396` the sound; the world sets music to 0 at `WorldApp.ts:72,87`.
4. **Timed event along a trail.** The gate's `ready / calling / fight / rest` machine with beats, late reward and receipts is general enough to copy (`zone.ts:1021`, `hits.ts:124-152`). A lantern escort by the ferry or the night army would reuse pond models (`ferry`, `army` in `LATE_MODELS`).
5. **Time medals.** `DUEL.foes[kind].par` with three marks in the pond; for dungeons `Encounter.proof()` already has ticks and hits (`encounter.ts:47`), so a time mark is a rule in `src/world/runs.ts:164`.
6. **Windup sound and edge arrows in the open world.** `WARNINGS` `cues.ts:32` and `beyond.ts` exist; the world only lacks the call (`WorldThreats.active` in `src/render/worldThreats.ts:14,47` already lists who threatens him and in how many ticks).
7. **Boss drills** for the other four lords: `w.pattern` works for the warden only (`warden.ts:188`, `Sandbox.tsx:35`).

## 13. Docs against code

- `docs/mmorpg/plan.md:134`: 5 XP, 1 ash per kill. Code: 1 tu vi, 1 ash per 5 kills (`build.ts:9,169-170`). The plan's own note at line 9 says so.
- `docs/mmorpg/expansion-balance.md:127-128`: 90-100 XP, 21-23 ash per guardian. Code: 20-40 and 5-7.
- `docs/feature-backlog.md`, entries of 2026-12-23: health grows 2.2 to 2.7 per zone. Code: 1.2 per wave (2.49 per five waves), then 1.08.
- `docs/mmorpg/expansion-plan.md`, section 9: raid of 20-30 min. Scripted fights take 70-107 s each.
- `docs/mmorpg/plan.md:66`: gate opens 3.8 s, 0.7 s to shut, rests 3 s: agrees with the 8.5 s cycle.
- `docs/ARCHITECTURE.md:78-80` agrees with `director.ts`.

## 14. Not verified

No test, build, server or browser was run. Whether the shapes read well on screen, how the fights feel, and frame times were not judged. Dungeon and boss times come from the project's own notes. First visible time of the dragon's jets (0.71 / 0.58 s) is computed from the code and rounded.
