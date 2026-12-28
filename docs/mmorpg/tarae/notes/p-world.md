# p-world: open world, progression, loot, items, classes, economy

Repository root: `soul-stealer-rpg` (HEAD `ac2364c`, PR 233 merged). All paths below are relative to it.
Method: read-only (Read, Grep, git status). No server, build, test or browser run was started, so every number is from source or from the project's own test reports, and nothing here was seen on screen.
`.codegraph/` does not exist at the root.

State labels
- **live**: works in the base world, no feature flag.
- **flag**: coded, but only on when the server env `WORLD_FEATURES` names it. Production does not set it, so players do not have it.
- **partial**: coded with a gap that is named.
- **planned**: only in docs.

## 0. What a planner must know first

1. **Production runs only the base world.** `deploy/k3s/app.yaml:238-259` sets WORLD_DB, WORLD_INVITE, WORLD_ORIGIN, `WORLD_LIMIT "4"` (l.247) and optional Google OIDC. `WORLD_FEATURES` is absent. Docs agree: "mọi cờ vẫn tắt" (`docs/mmorpg/handoff.md:3,7`). Local dev turns all on: `scripts/world.mjs:18,66` (`'all'` when no `WORLD_DB`).
2. **A very large expansion already exists behind 16 flags**: `realm story routes gear jobs pets arts runs guild pvp market auto teaching home echoes classes` (`src/world/journey.ts:21-38`). `enabled()` (l.40) needs `journey.active`, and `active` is the `realm` flag (`unlock`, l.59-62). So `realm` is the master flag.
3. Most ideas a TARAE comparison suggests in "gear, forge, classes, dungeons, events, realms" have a counterpart here. The real gaps are: elements, status effects, elites/champions in the world, multi-phase bosses with different attacks, class resource, dropped gear and random affixes, impact feel (hitstop/shake) in the world, off-screen threat arrows in the world, music in the world, darkness/light mood, always-on minimap, class choice screen.
4. Several of those gaps are deliberate owner rules (no second mana bar, no random failure, no power from cosmetics, no equipment drops, one goal line). See section 14.
5. The next things on the owner's own list: class batch 3 (launch Võ phu), batch 4 (Trận sư), E21 boss attacks, real OIDC, real phones and people, E33 load test permission. See section 13.
6. No human has playtested the expansion (`docs/mmorpg/expansion-playtest.md:5-14`). All balance is from bots and simulation.

## 1. Flags and rollout

| Item | Where |
| --- | --- |
| Flag list, `enabled`, `unlock` | `src/world/journey.ts:21-38, 40, 59-81` |
| Server parses comma list or `all`; preview list of hero UUIDs (`WORLD_PREVIEW_IDS`; empty = everybody) | `server/world/store.ts:113-141` (`prepare`, constructor) |
| Env wiring | `server/world/main.ts:36` |
| Flag off keeps data (`classes`: "lớp đã chọn vẫn được giữ") | `docs/mmorpg/classes.md`, `callings.ts:51` `callingOf` returns `sword` when off |
| DB schema version 4, previous release must still open the data | `server/world/store.ts:78`; `scripts/verify/world-restore.mjs`, run in `.github/workflows/world.yml:43` |

Doc/code difference: flag names proposed in `docs/mmorpg/expansion-delivery.md:276-285` are not the ones in code. Use `journey.ts`.

## 2. Map layout and travel times (live)

`src/world/shore.ts`. Two areas, `shore` = Bến Đèn and `lake` = Băng Hồ. Half extents 154 x 112 m (`edgeX`, `edgeZ`). Safe circle 24 m round the dock (`safe`). 60 ticks per second.

Shore landmarks (`places`, shore.ts:12-22), metres (x, z): dock 0,78; forge -6,74; training dummy 7,74; shrine stone (Bia đá) -43,13; grove (Trúc Lâm) -91,-27; gate (Quỷ Môn) 83,-43; bridge 1,-87; ferry 25,79; warden (Thạch Vệ) -71,77.
Lake landmarks (`lakePlaces`, 23-30): contest ring -71,43; dock 0,78; ferry back 9,74; ice pass -35,-9; stone crossing 30,-15; shrine 0,-78.
Camps: 9 on the shore (`camps` 40-50, Bãi trúc 1-6 west, Bờ chuông 1-3 east), 5 on the lake (`winterCamps`). 18 bamboo stalks (`trees`), 7 rocks (`stones`).
Routes (`trails`, 85-97): west loop dock > camp1 > stone > camps 2-6 > bridge; east loop dock > camp7 > camp8 > gate > camp9 > bridge; a cross link; the warden-dock-ferry line; the grove spur. Lake has one route through a pass that alternates by UTC hour, even = winter ice pass, odd = stone bridge (`server/world/region.ts:520`; `docs/mmorpg/operations.md:48`).

Speed: 6.4 m/s on foot (`src/game/config.ts:50` PLAYER), x1.25 = 8 m/s mounted on a road (`src/world/zone.ts:708`, `animals.ts:onRoad`).
Straight-line foot times from the dock, computed by me from the coordinates (not measured):

| To | Metres | Seconds |
| --- | ---: | ---: |
| ferry | 25 | 3.9 |
| camp 1 | 52 | 8.1 |
| camp 7 | 67 | 10.4 |
| warden | 71 | 11.1 |
| shrine stone | 78 | 12.2 |
| grove | 139 | 21.7 |
| gate | 147 | 22.9 |
| bridge | 165 | 25.8 |
| dock to bridge by west trail | 279 | 44 |
| dock to bridge by east trail | 242 | 38 |
| lake dock to shrine | 182-189 | 28-30 |

Measured by the project's bots (`docs/mmorpg/playtest.md:33,44-51,74`): stone lit at 14-16 s, first root learned 105-170 s, slot II 459-805 s, gate broken 122-157 s.
Shortcuts: bridge back to the dock (quest `bridge`), lake bell road dock <> shrine (`bellRoad`, shore.ts:33-38), auto-walk to fixed points (flag `routes`, `src/world/navigation.ts:31-123`).
Doc/code difference: `docs/mmorpg/plan.md:41` says 320 x 240 m; code is 308 x 224 m.

## 3. Map, minimap and guidance

- **Full map panel (live)**: `src/ui/WorldAtlas.tsx:118` `Atlas`, an ink SVG (viewBox `-162 -119 324 232`, l.140) with terrain, trails, icons, camp diamonds (filled = alive, hollow = respawning), goal bracket, party, ping, self and facing. Touch picks the nearest mark (`nearest`, l.107). `MapPanel` in `src/ui/WorldPanels.tsx:118` adds goal, gate/warden/ice status, pins, camp list; "Đi tới" (l.181) needs flag `routes`.
- **HUD guidance (live)**: exactly one goal: name, rotating arrow and metres (`world-track`, `src/ui/World.tsx:535-558`) plus one goal sentence (`rank__goal`, l.606). The sentence comes from one pure function `quest()` (`src/world/route.ts:83-175`), which already reacts to gate phase, combat, realm doors, recipes, story pin and personal plan.
- **"Việc kế" session plan (flag realm)**: `src/ui/WorldPlan.tsx`, `src/world/agenda.ts` `agenda()` l.153 and `sitting()` l.675: 10/20/40/60-minute plans.
- **Absent**: an always-on minimap; a route line on the ground; off-screen threat arrows in the world. The pond has arrows ("Sát Khí", `src/render/beyond.ts:1-20`, up to 5) and a text radar (`src/ui/hud/Hud.tsx:24`), but no world file uses them.

## 4. Combat rules in the world (live unless said)

Authoritative 60 Hz in `src/world/zone.ts`, predicted locally (`src/world/prediction.ts`).
Inputs: move + 4 key bits only: slash 1, dash 2, cast 4, auto 8 (`src/world/protocol.ts:10`). Slash is also guard. Touch has a stick and 4 buttons.

| Rule | Value | Source |
| --- | --- | --- |
| Dash | 25 m/s for 0.2 s, immune 0.3 s, cooldown 0.85 s | `src/game/config.ts:50-60` |
| Hurt immunity | 0.7 s | same |
| Slash chain | 15 x 1 / 1.1 / 1.65, 0.4 / 0.4 / 0.52 s, lands at 34% | `config.ts:138` SLASH, `zone.ts:750-757` |
| Two flying blades | cooldown 3.5 s, 20 slash / 30 pierce / 34 crush, +35% per soul tier | `zone.ts:563` |
| Soul tiers | blade 1 at 12/36, blade 2 at 24/48 souls | `build.ts` `bladeTier` |
| Parry | 36 x power, x1.35 when perfect (7 ticks, 9 with Focus) | `zone.ts:864`, `timing.ts` |
| Perfect dodge "Tĩnh Thủy" | x1.25 damage for 1.7 s, dash reset, 6 s rest | `zone.ts:823-837` |
| Family counters | slash x1.5 vs husk; pierce interrupts a wisp's windup for 1 s; crush cracks the gate | `zone.ts:598-607, 1088-1096` |
| Poise | 30 base, a third slash with poise left is not interrupted | `zone.ts:791-792` |
| Healing | only souls (2 HP per soul on a kill) and Focus branch riposte 2 HP | `zone.ts:1177-1181` |
| Death | 8 s, back at dock or stone with 70% HP | `zone.ts:1221-1232` |

Enemies (`src/game/config.ts` ENEMIES; world labels `protocol.ts:159-167`): husk 66 HP/10 dmg/3.9 m/s, wisp 50/9/2.4 (ranged), brute 330/22/2.1 (220 HP at the grove camp, `zone.ts:133`), warden 4,600/9, gate dmg 15, dummy. **Each has one attack.** Windups: gate 60 ticks, wisp 50, others 40 (`src/world/telegraph.ts:5`). One geometry function feeds both the server hit test and the ground warning (`telegraph.ts:11-39`).
Packs: 4 per camp, 3 husks + 1 wisp, or 2 husks + brute + wisp on Bãi trúc 6 and all lake camps (`zone.ts:212-217`). Reserves of 4 or 8 more appear when 6 or more players crowd a camp (`updateCamps`, l.360-380). At most 3 melee and 2 ranged wind up on one target (l.953-954). Respawn 75 s (l.131).
Terrain: bamboo falls 0.8 s, 55 damage to enemies, 15 to players (`zone.ts:498-526`); brute slams fell bamboo; a brute slam opens the winter ice pass for 90 s (l.876-880).

## 5. Timed events and world boss (live)

- **Quỷ Môn** (`zone.ts:1021-1057`): ready > 15 s call > 240 s fight > 240 s rest. 3 layers of 2,100 HP x living players within 22 m, max 20 (`layerHP`). Wind attack every 7.5 s, core open 3.8 s; 4 crush cracks force it open; closed takes 20%. Up to 6 husks. Pay needs 3 beats of 10 s: 60 XP, 12 ash; late 20/4 (`hits.ts` `gateRank`).
- **Thạch Vệ** (`summon`, l.1215): summoned by a player, 4,600 HP, up to 20 members, 300 s rest, a flawless bonus flag. One cleave attack, no phases.
- **Ice pass** on the lake: a small environment event every other hour.
- Absent: other route events, a schedule across the map, events whose goal is not a kill, an event timer in the HUD outside the boss strip.

## 6. Levels and realms

- **Base levels (live)**: 8 levels at 0, 40, 180, 480, 1,200, 2,880, 6,000, 12,000 XP (`src/world/build.ts:10`). No stats from the level itself; levels unlock recipes and presets.
- **Võ cảnh (flag `realm`)**: 10 realms, 28 steps, up to 108,000 XP (`src/world/progression.ts:4-15`). Three breakthrough doors at 12,000 / 33,000 / 108,000 XP, each a skill trial done in the field or as dummy lessons (l.17-35). After that, one mark per 3,000 XP. **Realms give no combat stats.** Milestones are cosmetic (`merits.ts:11-23`): focus 12,600, spare setup 15,000, dares 25,500, crest 48,000, goals 58,000-108,000, 24 pages.
- Simulated year (`expansion-playtest.md:21-37`): 10 min/day reaches Nội Kình on day 85 and never Quy Chân; 40 min/day on days 23 / 58 / 173.
- Doc/code difference: `realm-progression.md:3` still says no code was changed. It is coded behind the flag.

## 7. Items, stats, rarity, affixes, forge

**Live**
- Two item slots only: weapon and charm, plus 3 skill slots and a pair of 2 flying blades (`build.ts` Preset, `resolveHero` 105-117). 2 weapons + 2 charms that matter: Nhật kiếm +8 power, Vũ kiếm +8 tempo, Bùa lửa +6% power, Ngọc trai +14 HP (`build.ts:29-40`). Two sets of two: Dawn +10% power, Mist +8% tempo +10 poise (`src/game/schoolBuild.ts`). Caps: power 115/125, tempo 110/120, health 16/24, poise 42/50.
- All gear comes from recipes that cost XP threshold + ash (link 180/36, weapons 480/60, charms 1,200/120, slot III 2,880/240, form 6,000/480, cosmetic ink 12,000/960).

**Flag `gear`** (`src/world/workshop.ts`)
- Items with level 0-9, always succeeds, never breaks (`upgrade`, l.171-189). Crystals per level 2,4,6,12,20,28,48,96,144; ash = 12 x crystals; blanks 1/2/4; XP gates 1,200 / 12,000 / 18,000 / 33,000. Crystals are earned by total XP: floor((XP-1200)/100) (`credit`, l.106).
- Effect: weapon +0.5% PvE power per level, charm +1% max HP per level (`resolveHero`). Two +9 pieces need at least 73,200 XP, about day 119-122 at 40 min/day.
- "Rarity" is only the level band: Thô / Tinh / Linh / Huyền (`quality`, l.168). It is a word, not a drop tier.
- "Affixes": two engravings with a trade-off, chosen, not rolled: `wide` (+8% sweep width, -5% sweep damage) and `light` (dash 0.15 s sooner after a perfect dodge, -5 HP) (l.63-67). First from +3, second from +6, one active.
- "Khuôn", "Đá khắc vân" are materials (l.7-20). There are **no sockets and no gems with stats**.

**Seals and charms**: "ấn" (seals) are a currency for one cosmetic imprint, not gear (`build.ts:248-253`). "Charm" is the second item slot.

**Loot (live)** (`grant`, `build.ts:141-211`): mob 1 XP, every 5th kill 1 ash (+1 at 25%), every 12 credited kills a 10% seal roll; gate or warden 60 XP, 12 ash, 25% seal roll, pity at the 12th miss; one of 30 cosmetic imprints per full event, duplicates become petals. **Nothing drops on the ground and no equipment drops at all.** Rewards are a line of text.

**Comparison view: exists, behind `gear`.** `src/ui/WorldWorkshop.tsx:38` `describe`, l.93 runs the real rule on a clone and shows "Trước · Lực/Tốc/HP" and "Sau · …" (l.120-123) with cost before and after, for forging, engraving and equipping. The live sword book (`Forge`, `WorldPanels.tsx:305`, stats line l.434) shows current totals and the price, but no before/after.

**Jobs (flag `jobs`)**: Tiều phu, Thợ mỏ, Thợ rèn; 12 techniques in a chain; grades at 0/20/80/200; 10 gathering points, 5 min each (`workshop.ts:6-50`).

## 8. Skills, arts, presets

- **Live**: 3 skill slots: root Focus or Pursuit > riposte or flow > anchor or the other root (`resolveHero`). Blade mastery per family: 48 opens the lesson, 240 lets the pair split targets, 960 gives an ink. 3 presets (from 1,200 and 6,000 XP, `presetCount`). A third-blow form, sweep or thrust, at 6,000 XP.
- **Flag `arts`** (`src/world/arts.ts:7-24`): Tá Lực (parry, then steer the third blow), Truy Ảnh (dodge, then both blades chase), Trấn Lộ (a mark that makes blades split), each with a variant from realm 8. One per set. Needs realm 4.
- There is no skill tree. Arts were compared and mostly differ less than 2.5% (`expansion-playtest.md:72-87`).

## 9. Classes (flag `classes`, needs `realm`)

`docs/mmorpg/classes.md` (approved 28/12/2026) and `src/world/callings.ts`:

| | Võ phu `fist` | Kiếm tu `sword` | Trận sư `seal` |
| --- | --- | --- | --- |
| HP / poise | 140 / 40 | 120 / 30 | 105 / 24 |
| Normal attack | fist 2.4 m, 0.36/0.36/0.5 s | sword 3 m, 0.4/0.4/0.52 s | planned 7 m talisman |
| Second button | Song Kình: rush up to 5 m, 2 hits | throw two blades, 17 m | planned Bày Trận |
| Can be chosen | yes | yes | **no** (`opened`, l.48; `moves.seal = blade` is a placeholder, l.35) |

- **No class has its own resource.** All share cooldown, souls and poise.
- Switch rules (l.105-124): at the stone, free under 480 XP, later once per 30 days, one free first change. Each class keeps its own presets, mastery, equipped items and arts (`Shelf`, `shelve`, `wear`); XP, ash, materials, items, recipes and story are shared.
- **There is no UI for it at all.** The command `path:class:<id>` exists (`journey.ts:187-189`), but no file in `src/ui` sends it, and `WorldEntry.tsx` asks only name and invite. The planned screen is batch 3.
- Fist model `public/assets/vophu.glb`, loaded only when one is near (`src/render/late.ts` ON_CALL). It borrows 17 sword clips; `rush` uses the throw pose.
- Not allowed in duels (`server/world/versus.ts:123`).
- Arts follow the class when `classes` is on: Tá Lực = fist, Truy Ảnh = sword, Trấn Lộ = seal (l.53-58).
- Doc/code difference: `realm-progression.md:7` says no permanent class. `classes.md` replaces that.
- Batches 3 (launch Võ phu: animations, three fist sets, effects, choice screen, realm names), 4 (Trận sư) and 5 (cross-class PvP) are **not started**.

## 10. Dungeons (flag `runs`)

`src/world/runs.ts`, `server/world/encounter.ts`, `server/world/rooms.ts`.
- Lò chìm (12 min, needs the warden): Thợ giữ than, Bóng lò. Điện Vọng Chuông (30 min, needs Lò chìm): Người đưa đò, Đôi hộ đăng, Chủ chuông (runs.ts:6-15). 1-4 players, story or hard, matchmaking with a 30 s vote, role wishes that change no number, helpers, 72 h checkpoint (`ticketHours`, l.99).
- HP 5,300 / 6,900 / 5,200 / 3,200 each twin / 7,700; x(1 + 0.9 per extra player); hard x1.4-1.55 (`encounter.ts:29-31, 83`). Shields return at 2/3 and 1/3, the last boss at 1/2 (`guards`, l.27). Hard adds one rule per boss (`perils`, runs.ts:90-96).
- Mechanics: lure the slam into a pillar, close valves, ring the boat's bell then hit the anchor, twin lanterns that trade the shield, walk Water > Fire > Ice seals.
- **Gap**: bosses reuse the brute and warden models and the same single attack (l.86). Moving water of the ferryman and the water/fire/ice blows of the bell lord are missing (E21 PARTIAL, `implementation-status.md`).
- Pay (l.118-131): 20-40 XP and 5 or 7 ash per boss, kept within 10% of a hunt.
- Doc/code difference: `expansion-delivery.md:77` says 24 h; code is 72 h. The plan's 90 XP per milestone is also not what is paid.
- An 8-player raid is planned only (E34, blocked by E33).

## 11. Quests, story, social, pets, automation, economy (mostly flags)

- **Live quest chain** (`server/world/region.ts` action, `route.ts` quest): light the stone > open the bridge > grove, gate (or 8 watch kills) and ferry lanterns > lake bell > warden.
- **Story (flag `story`)**: 6 chapters, 2 choices each, 6 side jobs, 4 repeat jobs, 56 carvings (`src/world/story.ts:48-119`). Heritage, home, echoes: `heritage.ts` (flags `home`, `echoes`).
- **Pets (flag `pets`)**: horse and deer (+25% on roads), lantern bird, bamboo fox that points things out (`animals.ts`). No combat value.
- **Auto hunt (flag `auto`)**: 10/20/40 min over 3 known camps, 360 XP per 24 h, gives way to a manual hunter for 75 s (`expedition.ts:30-37`, `autoHunt.ts:119-160`). Needs a linked account, and sign-in is not yet open.
- **Duel and 2v2 lantern war (flag `pvp`)**: normalised 300 HP, 12 m ring, 120 s duel, 600 s war (`server/world/spar.ts:45-53`, `src/world/versus.ts:36`). Swordsmen only.
- **Guilds** (`guild`), **market** (`market`: 12 material goods, 5% sale fee `market.ts:83`), **teaching** (`teaching`).
- **Economy** (`expansion-balance.md:14,82-130`): model 900 XP/h and 210 ash/h; bots 936-1,020 XP/h and 237-246 ash/h. In a simulated year at 40 min/day about 17,000 ash is left with nothing to buy (`implementation-status.md:67`). New ash sinks are welcome, new ash sources are not.

## 12. Feel, light, sound in the world (live)

- Hits show: swing arcs, sparks, rings, body flash, "−damage" text for the player's own events within 14 m, "ĐỠ", a red edge when hurt, gamepad rumble (`src/render/worldView.ts:302-336, 422`). Others' effects are drawn at 32% (`worldEffects.ts:105`).
- **No hitstop, camera shake, kick or slow motion in the world.** The pond has all of them as a pure table: `src/engine/feel.ts:9-121`, used only by `GameApp.ts:58`. `plan.md:267` already plans hitstop online as local picture and sound only, and forbids slowing enemies for others.
- Light: one shadowed directional light, hemisphere light, fog 0.024, seasons by place: spring at the dock, summer in the west, autumn in the north, winter on the lake and in the palace, autumn in the kiln (`worldView.ts:462-486`). Lamps are glowing sprites, not lights (`src/render/shore.ts:277` `lamp`). **No day/night and no darkness.**
- Weather uses the pond's layer. **Music is off in the world**: `setVolumes(0, effects)` (`src/engine/WorldApp.ts:72,87`); only effects and ambience play.
- Settings: warning colour vermilion or yellow, pattern on warnings, flashes off/soft/full, rumble (`src/ui/WorldSettings.tsx`).

## 13. What the owner decided, and what is next

Decided (`docs/mmorpg/handoff.md:9-20`): 30-day retention after deletion; Google sign-in (owner makes the client); owner tests on real phones and with real players; off-server backup later. Turning on any flag in production is a separate decision (`classes.md`). Load tests are stopped; do not run `world-drain.mjs`, `world-load.mjs`, `world-limits.mjs` (handoff.md:53).

Provisional verdict per feature (`expansion-playtest.md:162-183`): keep realms, story, forge and jobs, auto hunt, pets, both dungeons, guilds, duel, teaching, echoes and home, small-screen HUD. Fix the wording of arts. Do not switch on guild war, market, sign-in or 8-player dungeons yet. Keep four seats per region.

Status (`implementation-status.md`): 293 of 399 criteria pass. DONE E10, E11, E17, E19, E20, E28-30. BLOCKED E09, E32, E33. MISSING E34. The others PARTIAL.

Next, in the owner's order (`handoff.md:92-97`, `classes.md`): check E04-08 and E12-18 on real devices; real OIDC (E09); finish dungeon variants and party roles, teaching, guild decoration, four real people; E32-34. In parallel, class batches 3, 4, 5.

## 14. Constraints any proposal must respect

1. One 60 Hz simulation shared by server and page. A rule must live in `src/world` and be read by both, or the predicted step jumps back.
2. Pond replays, tapes, leaderboard and the UE5 port must not change because of world work (`scripts/verify/determinism.ts`, `signatures.json`, `tests/fixtures/world/ordinary.json`).
3. New things go behind a flag, off by default, and keep their data when off. The previous release must still open the save (`world-restore.mjs` in CI).
4. Protocol v2: `Effect` kinds are an ordered list; only append (`wire.ts:8`). Blade family uses 2 bits, so 3 families is the maximum without a wire change. Inbound messages 1,024 bytes; 30 kB/s down, 4 kB/s up.
5. Rewards go through exactly-once receipts in PostgreSQL. Raise `tariff` (`workshop.ts:160`) with any price change.
6. No power from realms, cosmetics, pets or guilds. No failure, breakage or random stat rolls. Everything can be done alone. Dungeon pay at most 10% above hunting. Two routes within 10% XP and 15% ash. +9 cuts mob time at most 12%, boss time 10%. PvP normalised.
7. No second mana or XP bar (`realm-progression.md:95`), no currency bar, no red badges, no multi-row quest list in combat (`expansion-plan.md:119-121`). Three combat buttons.
8. One player's effect must not slow others (`plan.md:267`). Others' effects stay dim, the own guard ring on top, others' damage numbers hidden (`plan.md:72`).
9. Life-critical signals never by colour alone. Respect the yellow warning option, patterns, flashes off/soft/full and reduced motion.
10. UI review at 320x568, 568x320, 390x844, 844x390, 1100x680, 1440x900, with 44 px touch targets, and existing `Sheet`, `Button`, `Choice`, `Meter` parts.
11. Budgets (`expansion-delivery.md:238-244`): enter in 8 s first time and 3 s cached at 25 Mbit/s; frame p95 20 ms laptop, 33.3 ms phone; pond at most 5% slower; server tick p95 12 ms; hit confirmed in 120 ms at RTT 100 ms. Measured draw calls at the gate with 20 players: p95 159-172 Medium, 94-108 Low (`playtest.md:169-176`). Pond gate: 147 calls and 1.49 M triangles High, 105 and 955 k Low (`scripts/verify/budgets.mjs`). New models load late, by area or by need, never in the pond's first load.
12. Four seats per region, one gateway, no load tests, nothing above that until E33 passes.

## 15. Absent, with the search used

Unless noted, searched `src/world`, `server/world`, `src/render/world*.ts`, `src/engine/WorldApp.ts`, `src/ui/World*.tsx`, `src/net/world.ts`, `src/render/shore.ts`.

| Topic | Searched | Nearest hook |
| --- | --- | --- |
| Elements, resistances | element, ngũ hành, kim/mộc/thủy/hỏa/thổ, resist, kháng | family counters `zone.ts:598-607`; Water > Fire > Ice seals in `encounter.ts` |
| Status effects | burn, bleed, poison, slow, stun, freeze, chill | poise and interrupts in `zone.ts` |
| Critical hits | crit, chí mạng, bạo kích | perfect parry x1.35, Tĩnh Thủy x1.25 |
| Elites, champion packs, enemy modifiers in the world | elite, champion, tinh anh, affix, modifier | pond only: Hộ Hồn, Bạo Hồn, Ảnh Hồn (`src/game/enemies/traits.ts`, `config.ts:1277-1281`); brute in a camp |
| Boss phases in the world | phase (gate states and room shield only) | pond bosses `src/game/enemies/boss.ts:31-34`; `guards` in `encounter.ts:27` |
| Class resource | mana, rage, energy, stamina, nộ, chân khí | souls and poise |
| Dropped gear, random affixes, rarity tiers | affix, rarity, hiếm, legendary, drop | `grant` in `build.ts`; engravings `workshop.ts:63` |
| Sockets, gems with stats | socket, khảm, gem | the `gem` material only |
| Potions | potion, flask, consumable | souls heal 2 HP |
| Hitstop, shake, slow motion in the world | shake, hitstop, slowmo, timeScale | `src/engine/feel.ts` (pond) |
| Off-screen threat arrows in the world | radar, beyond, offscreen | `src/render/beyond.ts` (pond) |
| Always-on minimap | minimap | `WorldAtlas.tsx`, the HUD arrow |
| Skill tree | skill tree, talent | three skill slots + arts |
| Day/night, darkness, light radius | day, night, dark | seasons in `worldView.ts:462-486` |
| Music in the world | music, theme, setVolumes | `WorldApp.ts:72,87` |
| Class choice screen | path:class, Võ phu, đổi lớp in `src/ui` | the command in `journey.ts:187` |
| 8-player raid, 4v4 war | E34 in docs | `rooms.ts`, `spar.ts` |
| TARAE | "tarae" in md, ts, tsx, mjs | none |

## 16. Cheap places to attach a lesson

1. **Impact feel online**: a small `feel` table for world events, applied only to the local camera and picture in `worldView.ts` `receive` (l.302) and the camera block (l.505-512). `plan.md:267` already allows it. Never stop the simulation or prediction. Follow the flash setting and reduced motion.
2. **Off-screen warnings** from `src/render/beyond.ts`, fed by `frame.aimed` and actors with `warn`.
3. **Boss variety (E21, already on the list)**: `Challenge` (`zone.ts:165`), `guards` and `perils` are the seams; attack shapes go through `telegraph.ts` so the warning and the hit stay the same.
4. **Champion packs**: spawn slot in `zone.ts:212-217` and the reserve system; the pond's three traits are designed, tested (`tests/traits.test.ts`) and named. Pay must keep the route parity.
5. **Another route event**: copy the shape of `gateStep` (`zone.ts:1021`) and let `quest()` name it in the one goal line.
6. **Classes, batch 3 and 4**: the class choice screen, moves and effects are the owner's next work. TARAE's "each class reads differently at a glance" fits here. A class resource must reuse souls or poise.
7. **Before/after on the live sword book**: reuse `describe` and the clone in `WorldWorkshop.tsx:93-123` in `Forge` (`WorldPanels.tsx:305`).
8. **More engravings with a trade-off** (`workshop.ts:63`) instead of random affixes. The old release must know every line that is saved.
9. **Mood**: palette per place in `worldView.ts:462-486` and `lamp()`; a darker gate or kiln is art, not rules. Warnings must stay readable.
10. **Ash sinks**: the yearly surplus asks for cosmetic goals, not new income.

## 17. Tests and scripts that guard this area

- Unit and server tests: `tests/world/*.test.*`, 44 test files, for example the zone rules in `world.test.ts`, `fist`, `callings`, `workshop`, `runs`, `warden`, `route`, `wire`, `prediction`, `economy`, `versus`. The owner reports 1,684 tests without a database and 478 world tests (`handoff.md:18`).
- Checks in a real browser and simulations: `scripts/verify/world-*.mjs`. Balance: `verify:world:balance`, `:builds`, `:dungeons`, `:weak`, `:years`. Layout and pages: `world-layout`, `world-pages`, `world-mobile`. Fist: `world-fist.mjs`.
- CI: `.github/workflows/world.yml:37,43` runs `verify:world` and `verify:world:restore`.
- `verify:world:recovery` includes `world-drain.mjs` and must not be run whole (handoff.md:53).

## 18. Limits of these notes

- I did not run anything, so I cannot say how the world looks or feels. Travel times are computed, not measured.
- `docs/mmorpg/kiem-lai-research.md`, `docs/mmorpg/master-prompt.md` and `docs/mmorpg/expansion-recovery.md` were only skimmed. `master-prompt.md` shows a prompt format this project has used before.
- Which build production runs now is known only from the handoff (PR 230, `aad19ba`). I did not check the cluster. PRs 232 and 233 are merged; whether they are deployed is not known here.
- The Unreal port and the pond's own systems belong to other notes. They appear here only as the nearest existing hook.
