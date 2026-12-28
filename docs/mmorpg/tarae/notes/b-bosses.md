# TARAE: The Unbound - the two demo bosses, four runs each (study notes)

Source: user's 51:37 video, 1280x720, 60 fps. Times are mm:ss(.ff) of the video.
Run order: Samurai (S), Feng-shui master (F), Gunner (G), Brawler (B).

**Tags.** [S] seen on the frame. [M] measured (colour scan of the boss bar at 10 fps, or frame counting). [I] inferred by me.
**Accuracy.** The capture really updates at 60 fps (frame difference check; a few 3-frame repeats), so burst timings are good to about +-0.05 s (12-30 fps bursts) and contact-sheet timings to +-0.15-0.3 s. Boss HP % is +-1 %, and under about 3 % the scan reads 0. Player HP was read by eye from the HUD number twice per second; totals are +-10 %.
**Sound was not judged.** Anything the game tells the player by audio is missing here.

---

## 1. Fact sheet

| | Boss 1 | Boss 2 |
|---|---|---|
| Name on bar [S] | **고로** (Goro) | **사무** (Samu) |
| Area name over minimap [S] | 거친 구릉지 (Rough hills) | 악의로 가득 찬 심계 (Mindscape filled with malice) |
| Quest line [S] | before: 우두머리 축생 찾기 (find the leader beast); in fight: 고로 처치하기 (defeat Goro) | 사무 처치하기 (defeat Samu); after death: 사무 파편 흡수하기 (absorb Samu's shard) |
| Body | toad, back full of holes with larvae; about 40-50 % of screen height | human-sized caster with a fan, many rope-like arms, roped waist; about 10-13 % of screen height |
| Arena | brown mud bowl, irregular blob on the minimap, entry corridor lower right, exit corridor upper left | round disc of black roots, pale white void outside, black branches in front of camera |
| Idea of the fight | learn body tells, then manage a floor that fills with larvae and poison | read floor drawings, then solve a darkness puzzle three times |
| Phase announcement | none at all | purple fog, then black screen; HP bar turns grey |
| Relic | 고로의 파편 (Shard of Goro), **max HP +50** (최대 생명력 +50), one flavour line about a beast with thick poison (32:39.5) | quest says absorb the shard; the video cuts before any reward text |

Both bars: thin bar about 34 % of screen width under the top edge, horned demon crest, small name, a bright tick at the current value, two round icons at the left (toad green + red, Samu gold + red). Ordinary enemies show one gold icon in the same place (33:04.5, 33:05.5), so these are enemy trait icons, exact meaning unknown.
**No stagger / break gauge and no execution prompt exists on screen in any of the 8 fights** [S].

### Lengths and HP [M]

| | Samurai | Feng-shui | Gunner | Brawler |
|---|---|---|---|---|
| Toad bar on - off | 6:41.3 - 8:04.4 | 17:39.4 - 19:13.2 | 30:52.6 - 32:23.7 | 44:50.7 - 46:49.6 |
| **Toad length** | **83 s** | **94 s** | **91 s** | **119 s** |
| mean boss HP loss | 1.20 %/s | 1.07 %/s | 1.10 %/s | 0.84 %/s |
| Samu bar on - off | 9:08.9 - 11:01.6 | 20:03.1 - 22:19.3 | 33:27.4 - 37:14.4 | 47:58.9 - 50:56.4 |
| **Samu length** | **113 s** | **136 s** | **227 s** | **178 s** |
| mean boss HP loss | 0.89 %/s | 0.73 %/s | 0.44 %/s | 0.56 %/s |
| time grey (immune) | 23.6 s | 21.3 s | 23.8 s | 21.9 s |
| vanish teleports (bar gone 1.3-1.6 s) | 5 | 7 | 11 | 9 |
| share of fight not hittable | 27 % | 23 % | 18 % | 20 % |

Boss HP % every 15 s after the bar appears [M]

| t (s) | 0 | 15 | 30 | 45 | 60 | 75 | 90 | 105 | 120 | 135 | 150 | 165 | 180 | 195 | 210 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Toad S | 100 | 78 | 55 | 43 | 18 | 7 | | | | | | | | | |
| Toad F | 100 | 85 | 71 | 47 | 33 | 18 | 3 | | | | | | | | |
| Toad G | 100 | 84 | 66 | 56 | 30 | 24 | | | | | | | | | |
| Toad B | 100 | 85 | 72 | 57 | 48 | 32 | 18 | 8 | | | | | | | |
| Samu S | 100 | 92 | 80 | 63 | 51 | 35 | 28 | 24 | | | | | | | |
| Samu F | 100 | 90 | 81 | 79 | 59 | 52 | 41 | 34 | 20 | 6 | | | | | |
| Samu G | 98 | 94 | 90 | 81 | 74 | 67 | 64 | 53 | 44 | 40 | 28 | 13 | 11 | 7 | 3 |
| Samu B | 100 | 98 | 88 | 77 | 70 | 61 | 50 | 46 | 39 | 32 | 15 | 6 | | | |

### Player damage taken (by eye, % of own max HP) [M, rough]

| | Samurai | Feng-shui | Gunner | Brawler |
|---|---|---|---|---|
| Max HP toad / Samu | 1121 / 1219 | 957 / 1041 | 1087 / 1182 | 1132 / 1232 |
| Toad: taken | ~230 % | ~420 % | ~105 % | ~230 % |
| Toad: gourd uses | ~5 | ~6-7 | 1 | ~4-5 |
| Toad: lowest | 412 (37 %) | ~100-128 (10-13 %), 17:49.5 and 18:41.5 | 512 (47 %) | **40 (3.5 %)** at 45:21 |
| Samu: taken | ~380 % | ~310 % | **~600 %** | ~275 % |
| Samu: gourd uses | ~6 | ~6 | ~11 | ~4 (many shields) |
| Samu: lowest | 87 (7 %) at 10:15.0 | **37 (3.6 %)** at 21:55.0 | 246 (21 %) at 35:41.5 | **40 (3.2 %)** at 50:39.5 |

No player death in 8 fights, but 5 of 8 went under 15 %. The gourd (4 charges, refilling during the fight, heals to full over about 3-4 s) carries the fight: single hits of 25-59 % of max HP are normal, so the fight is "hit, drink, continue", not "never be hit".

---

## 2. Entrances

**Toad** [S]. Buddha shrine at the doorway (checkpoint; teal icon on the minimap just outside the arena) 6:38, 17:36, 44:47 -> collapsed gate -> the bar fades in when the player crosses a line (6:41.3). The toad already sits in the upper centre. No cutscene, no camera move, no name card, no gate closing seen. Player keeps control. First attack comes 1.5-3 s after contact and is **always the palm slam** (6:43.75, 17:41.25, 30:56.0, 44:52.4; 4 of 4) = the simplest, slowest-reading move opens the fight.

**Samu** [S]. White glowing ring portal in the forest with label (area name) and key G (8:58, 19:57.7, 47:47.7) -> fade -> black **about 6 s** (8:59.5-9:05.3; 47:49.0-47:55.0) or about 1.3 s (19:59.0-20:00.3) -> root bridge with bright white void behind -> player runs about 3 s -> bar on (9:08.9). Boss stands alone at the far side. The 6 s black screen has no picture or text: dead air (likely loading [I]).

The mood change does the work of an intro: brown mud, then black roots over a white void.

---

## 3. Boss 1, the toad: move list

**Telegraph language (consistent through the whole fight)** [S]
- **blue-white ring + horizontal lens flare** at the mouth = leaps and tongue thrust
- **red ring + flare** = spin roll
- **orange fire glow** in the mouth = tongue sweep
- **yellow dust** = where the ground was hit
- palm slam, larvae, breath: body pose only
- **no ground decals at all**: the toad's own body is the danger zone

| Move | Tell | Tell -> damage | Danger zone | Active / after | Count S/F/G/B | Damage |
|---|---|---|---|---|---|---|
| Palm slam | rears up (7:02.50), drops in 6 frames | **0.65-0.70 s (~40 f)** (7:03.18) | burst around forefeet, ~28-30 % screen width | short; about 1 s before next | 5-6 / 7 / 6-8 / 9-10 | 211-314 (19-29 %) |
| Short leap slam | blue ring 6:54.30 | **0.75 s (45 f)** (6:55.05) | lands on the player; dust ~48 % screen width, screen shake / radial blur | dust 0.7 s | 22 in 4 fights | 317-414 (28-43 %) |
| Long leap + shockwave | rears showing belly, blue ring, leaves the screen | airborne **1.7-2.1 s**, then a second beat: spark ring starts 0.25 s after landing | ring expands in ~1.0 s to 80-100 % of screen width | **1-3 s rest = main punish window** | 14 in 4 fights | up to **-566 (59 %)** 19:01.5; -556 (58 %) 18:31.5; -547 (48 %) 45:21.0 |
| Tongue double sweep | orange glow 6:48.75 | **0.45 s** to 1st arc (6:49.2), 2nd wider arc 6:50.0-6:50.35 | half circle in front, 2nd wider | 2.2 s total | 1/2/2/1 | 132 then ~270 + burn about 60 HP/s for 2 s |
| Tongue thrust | orange glow 30:58.10 + blue ring 30:58.15 | **0.35 s (~20 f)** (30:58.45) | straight line, half a screen | held 0.25 s | 0/0/1/1 | hit brawler 46:44 |
| Larvae barrage | crouches and swells 0.75-1.0 s, yellow puff from back | flight about 1 s | 10-20 larvae, each a small red blast; then they **stay on the floor 10+ s** | toad stands still ~2 s | 3/3/2/4 | 180-290 each |
| Spin roll | red ring 7:14.3-7:14.85 | **0.8-1.0 s** | body lane across the arena, 1.5-2.2 s, leaves yellow-green poison | **always ends in a palm slam (7 of 7)** | 2/2/1/2 | 434-522 (45-47 %) |
| Poison breath | mouth opens / inhales 31:50.6 | **1.1 s** (31:51.7) | cone, 0.9 s; cloud stays ~10 s | standing in cloud ~150 HP/s (13 %/s): 862 -> 412 in 3 s, 7:24.5-7:27.5 | 1/?/1/3 | 267 + cloud |
| Hop away | none | - | - | free 1-2 s, gives ranged classes time | 7:20, 7:33.75, 45:07.5, 46:04.7 ... | 0 |

**Combo between its own moves (best idea of this boss)** [S]: larvae left on the floor are **detonated by the toad's next leap or roll** (7:16, 7:49.5 with second blast wave 7:50.6-7:50.9, 18:50.5, 32:11.25, 45:34.5, 46:12.25). An old attack becomes the danger zone of a later one. The player must remember the floor.

**Hidden phases** [M first occurrences; rule is I]. Bar never pauses, no banner:
- 100 %: slam, two leaps, tongue
- from about 57-64 %: larvae (7:10, 18:18, 31:25, 45:29)
- from about 31-49 %: spin roll; from about 24-41 %: breath
So 4 readable moves in the first half, 3 new ones and a dirty floor in the second. Rhythm: one attack every 3-4 s, all the time.

**Fail cases** [S]
- Feng-shui: own tornadoes, green pillars and orbs cover the toad, 17:44-17:49, 18:36, 18:39. Two big hits right after (-414 at 17:49.5, -556 at 18:31.5).
- Long leap takes the boss off screen for ~2 s with no shadow or landing marker visible. 3 of the 3 biggest toad hits come from it.
- Tongue thrust uses the same blue flash as the leap but hits in half the time (0.35 vs 0.75 s).
- Yellow-green poison on brown mud under brown dust is a weak contrast; the samurai stood in it 3 s.
- Two blue flashes at the end with no leap (19:05.25; death interrupts another at 19:13.25).

---

## 4. Boss 2, Samu: move list

Desaturated black-grey floor. Only the attacks have colour: **purple = the floor is marked, blue-white ring = a strike is coming from the boss's body, red ring / red cracks = the heaviest zones, orange = the damage moment itself.**

| Move | Tell | Tell -> damage | Danger zone | Notes | Seen at |
|---|---|---|---|---|---|
| **Rune lines -> falling blades** | thin purple lines draw themselves on the floor, one after another (34:49.0-34:49.75) | **~0.95-1.0 s per line**: a giant pale blade falls from the sky (streak visible 0.10-0.15 s before), lands 34:49.95, 34:50.15, 34:50.35 | orange-rimmed burst ~21 % screen width around each line; 3-5 lines | staggered 0.2-0.25 s, so there is a safe order; afterwards pale dust 2-3 s | everywhere: 9:16.5, 20:15.7, 33:49.3, 34:11.2, 35:20.3, 48:09.2, 49:47.2, 50:51 |
| **Corridor of figures** | two parallel rows of ~9-14 black root figures rise in ~0.2 s (36:10.85-36:11.03) | purple lines from 36:11.43, blades from **~36:13.0 (about 2.1 s after the walls)**, sweeping along the corridor like dominoes until 36:14.3; 9:59.1 -> 10:00.3 (1.15 s) in the first run | corridor 1/3-1/2 screen wide, longer than a screen | figures seem to block walking [I]; last phase: **2 sweeps in one corridor** (36:27.3 + 36:29.6; 50:33.3 + 50:34.7) | 9:59, 21:24, 35:07.3, 36:11, 36:26, 36:50.7, 49:49.7, 50:31.7, 50:37.5 |
| **Ring of figures** | ~17-20 figures rise in an oval around the player (34:34.45-34:34.6) | lines 34:34.7, blades from 34:35.65 (**~1.0-1.2 s**), several waves ~1 s | oval ~45 % screen width | same rule as the corridor, other shape | 34:34.5, 37:08.3, 49:01.0, 49:22 |
| Feather volley | arm swing ~0.2 s, purple flash | ~0.2-0.4 s flight | 3 projectiles in a narrow fan, 3 volleys about 0.6 s apart | 131-309 each | 9:20, 20:12.7, 33:35.0-36.2, 48:13, 49:15.3 |
| **Fire fan** (finishes the feather string) | blue ring + flare 33:36.9 | **0.60-0.65 s** (release 33:37.50) | 6-13 burning feathers, 90-180 degrees | feathers x3 then fire fan is one fixed sentence | 9:22.5, 33:37.5, 33:45.3, 34:42, 36:32.7, 48:15.7, 49:39.3, 50:44 |
| **Blue leap slam** | floor glows blue 36:39.02, ring + flare 36:39.14, ring stays behind when the boss leaves it 36:39.35 | **0.55-0.70 s** (36:39.70); 0.40 s once in the dark (35:56.27 -> 35:56.67) | gold ring ~30-33 % screen width **on the player**; covers >20 % screen width | -286 S, -346/-348 F; in the dark -406...-411 | 9:35.5, 20:08.3, 34:56.3, 36:15.3, 49:18, 48:51.6 |
| **Red crescent** | red ring + flare over raised arm 48:31.30-48:31.43 | **0.60-0.65 s** (48:31.95) | melee arc, then a flaming crescent travels outwards ~25 % screen width | -325 (49:30); 1232 -> 545 with the hits around it (48:30-48:32) | 34:01, 48:32, 49:29.7 |
| **Red cross** ("red flood") | red cracks grow along 4 lanes 48:26.60, brighten; red ring flash 48:27.9 (0.35 s before) | **1.65 s** (48:28.25); second one 0.7 s (33:59.6 -> 34:00.3); 1.1 s (33:56.6 -> 33:57.7) | 4 lanes ~11 % screen wide, full screen long; safe quarters between | erupts ~0.5 s, cracks glow 1 s more; **second cast is rotated** so the safe place changes; largest 49:35.2 -> 49:36.95 (1.75 s) covers most of the screen | 33:57.7, 34:00.3, 48:28.3, 49:34.35, 49:37.0 |
| Wandering smoke pillars | rise from floor | none | 1-3 purple-blue columns, stay 10+ s | slow area denial | 9:25, 21:29.7, 33:55.5, 37:05, 48:28.6 |
| **Blinding statue** | small streak from the sky, a skeleton statue with purple fire stands next to the player | light gone in ~0.3-0.4 s | screen black except a lamp circle (~20 % screen width) for ~0.7-2.5 s | **HP bar stays red, no HP lost**; ends when the player walks away. Attacks sight, not health. "상쇄" (offset / negated) floats over a statue that is shot (10:50.1), so it seems not breakable [I] | 21:20.8, 33:31, 33:41.7, 33:53.5, 34:07, 36:53.6, 49:25, 49:33, 49:48 |
| Vanish | purple burst | - | boss and bar gone 1.3-1.6 s, returns elsewhere | breaks melee uptime, resets ranged distance | 5 / 7 / 11 / 9 per fight |
| Purple ground fog | boss channels ~4 s | no damage seen | ~half the screen | **is the announcement of darkness**; HP 594 steady inside (10:20.75-10:24.5) | see below |

### 4.1 The darkness set piece (the heart of the fight)

| | S | F | G | B |
|---|---|---|---|---|
| Fog 1 cast at boss HP | 76 % | 81 % | 79 % | 79 % |
| Dark 1 (bar grey) | 9:48.6-9:52.2 = **3.6 s** | 20:41.1-20:48.8 = 7.7 s | 34:21.8-34:27.3 = 5.5 s | 48:46.0-48:53.9 = 7.9 s |
| Window 1 until next attack | 6.9 s | 7.2 s | 7.2 s | 7.0 s |
| Fog 2 cast at boss HP | 43 % | 41 % | 43 % | 44 % |
| Dark 2 | 10:25.1-10:35.1 = 10.0 s | 21:38.0-21:46.0 = 8.0 s | 35:33.3-35:43.5 = **10.2 s** | 49:58.2-50:06.3 = 8.1 s |
| Window 2 | **5.4 s** | **5.4 s** | **5.4 s** | **5.4 s** |
| Dark 3 (no fog) | 10:40.5-10:50.5 = 10.0 s | 21:51.4-21:57.0 = 5.6 s | 35:48.9-35:57.0 = 8.1 s | 50:11.7-50:17.6 = 5.9 s |
| Window 3 | died in it, 11.1 s | 14.0 s | 13.9 s | 13.9 s |
| Boss HP lost in windows | 40 points in 23 s | 48 points in 27 s | 29 points in 26 s | 33 points in 26 s |

Reading of the table [M + I]:
- Triggers sit at about **80 % and 45 %** of boss HP. The second trigger gives **two** darknesses back to back with a fixed 5.4 s gap.
- The windows are scripted (7 / 5.4 / ~14 s). The **dark time is not**: 3.6-10.2 s, it depends on the player.
- Windows are 12-21 % of the fight but give 29-48 % of the damage. HP loss per second there is about 1.7-2.7 times higher than in the rest of the hittable time.

How it plays, step by step [S]
1. Fog 4 s on the floor. Boss channels. Player can still hit it.
2. In 0.5-0.8 s the picture goes black. Left: a small lamp around the player, HUD, attack effects, pale skeletons that hang near the player. Boss bar turns grey; hits show **면역** (immune) (10:40.8, 21:57.0, 35:48.5).
3. The boss goes on: blue leap slams and rune blades. In black their colour is the only light, so tells are actually **easier to see** than in daylight (35:56.27, 48:51.0). They hit harder (about +40 %).
4. After 1-6 s a **pillar of pale light with rainbow edges** falls somewhere (9:49.5, 20:45.3, 34:24.3, 35:37.5, 48:50.3, 50:04.3, 50:15.0). In one run a white kneeling statue is inside (10:31.2, 10:35.5).
5. Player stands in the light pool (~20-25 % screen width). About **1.0-3.3 s** later the boss leaps in, always with the blue ring slam, and at that moment the bar turns red (9:52.2, 34:27.3, 35:43.5, 35:57.0, 48:53.9, 50:06.3, 50:17.6). [I: standing in the light lures the boss, and light removes its protection.]
6. Boss **kneels, head down, in the light**: about 2-3 s in window 1, about 5 s in window 2, **about 9 s in window 3** (35:57.3-36:06.3; 50:18-50:27.5; 21:58-22:05.5). Light returns to the arena over 1-2 s. This is the only "break" in the demo and it has no gauge: the position of the body tells it.
7. Players keep their big skills for it: samurai 26 % -> 9 % in 2 s (10:54-10:56); brawler lays his red seal circle on the kneeling boss (50:21.5-50:24.7).

What goes wrong in it [S]
- The pillar can be outside the screen; there is no arrow. Gunner wandered 35:33-35:41.7, dropped to 246 HP; brawler passed a pillar 50:00-50:01 and needed a second at 50:04.3.
- Feng-shui: -624 and -281 in the third darkness, down to 37/1041 (21:55.0).
- Nothing explains the rule in text. All four runs do solve it, though it is one experienced player.

### 4.2 How the fight grows
- 100-80 %: single sentences (feathers x3 -> fire fan; blades; blue slam; statue; cross).
- 80-45 %: **figures** arrive (corridor, ring) = first move after window 1 in 3 of 4 runs (S 9:59, G 34:34.5, B 49:01.0; F got plain blades at 20:57 and its first corridor at 21:24).
- under 28 %: same moves, but on top of each other: corridor with 2 sweeps + feathers (36:26-36:31, 1182 -> 600), corridor + statue blindness + feathers + fire fan (36:50.7-36:56.7), pillars + ring (37:05-37:12, 1172 -> 348).
- The boss body gets darker red with lost HP: pale clothes 33:32 / 48:31, soaked red 35:03 / 50:30. A health display on the body.

---

## 5. Death, loot, soul

**Toad** [S]: HP 0 -> all living larvae explode -> body freezes and swells **3.5-3.9 s** -> back bursts in fire and gore, skinned red corpse stays (8:04.2-8:07.75; 19:13.3-19:17.25; 32:23.7-32:27.6; 46:49.6-46:53.3). Loot drops about 1 s after HP 0, **before** the burst, with coloured vertical beams and name plates (8:05.25). Then a purple orb: interact -> HUD disappears, purple crescents circle ~2.75 s (8:11.5-8:14.25) -> white-magenta flash -> dark blurred background, blue-cracked stone shard with smoke, title **고로의 파편**, one lore line, **max HP +50**, ~4 s (8:15-8:19.5; 32:39.5) -> HUD back.

**Samu** [S]: bar off, short purple collapse (11:01.6; 37:14.7; 50:56.7), much smaller than the toad's death. Falling blades still land for ~1 s. Red / blue / gold loot beams 1-2 s later (11:03.25, 22:20.3, 37:15.7, 50:57.7), item tooltips and inventory compare, purple orb with the same crescents (11:11.5; 22:28.9; 37:30.7; 51:13.7), white-magenta flash -> black.

No slow motion, no camera close-up, no finisher input in 8 of 8 kills. Reward timing: 10-20 s from kill to relic, and the player sets the pace.

---

## 6. Four classes, same bosses

| | Distance | Toad | Samu | What decides |
|---|---|---|---|---|
| Samurai | melee, face to face | fastest 83 s; guard / counter 6:52.07-6:52.98 gives 87.6 -> 81.2 % in one beat | fastest 113 s; saves ultimate for window 3 | takes a lot (~380 %) but never leaves; bursts in windows |
| Feng-shui | mid, places zones | 94 s, most damage taken (~420 %) | 136 s; **best use of windows** (48 points in 27 s) because zones go on working while the boss kneels | own effects hide the boss |
| Gunner | 1/3-1/2 screen | 91 s and only ~105 % taken, 1 drink | slowest **227 s**, ~600 % taken, ~11 drinks | safe against a body boss, worst against floor patterns that aim at the player and against teleports |
| Brawler | hugging, behind / side | slowest 119 s; 40 HP left at 45:21 | 178 s, least damage taken (~275 %) thanks to shields | self shields + seal circle on kneeling boss |

The order turns round between bosses: the gunner is the safest class on the toad and has the hardest time with Samu. One boss with a big slow body and one with attacks under the player's feet make different classes comfortable.

---

## 7. Fair / not fair

Works
- Tells mostly 0.6-1.0 s; the bigger the area, the longer the tell (0.65 slam, 0.75 leap, 1.0 blades, 1.1 breath, 1.65 cross).
- A small colour vocabulary shared by both bosses (blue ring, red ring).
- Grey floor on Samu: purple, red, blue all pop. Darkness makes them pop more.
- The floor tells also the order, so staggered blades can be walked through.
- Every big pattern has a rest after it, and the immune phase pays back with a long free window.
- Words **회피** (dodge, 34:04.6, 35:03.6), **면역** (immune), **상쇄** (offset, 10:59.2 and 36:42.0 over the boss) say why no damage number appears.

Does not work
- Long leap off screen without marker.
- Tongue thrust: 0.35 s with a tell shared with a 0.75 s attack.
- Feather volleys: ~0.2 s arm swing + 0.2-0.4 s flight; players were hit often and simply drank.
- Pale blade dust (2-3 s, ~40-50 % screen width) covers the next purple lines and the boss: 36:27-36:31, 37:09-37:13, 49:02-49:05.
- Red cross in the blinding dark, 49:33-49:37: cracks nearly unseen until 0.2 s before; then the screen is ~70 % red.
- Brawler seal circle (magenta-red, on the floor, ~40 % screen width) looks like an enemy zone: 48:19.3, 49:07, 50:24.7.
- Boss is ~11 % of screen height and disappears in effects for seconds: 48:33-48:41, 22:06-22:10.
- No boss reaction to normal hits, except the scripted kneeling.
- Long ranged fight drags: last 13 % took the gunner 67 s (36:07-37:14); boss walks or is far away with nothing happening at 34:45-34:49, 35:15-35:19, 36:44-36:47.
- 6 s pure black before boss 2.

---

## 8. Transferable lessons (short)

1. Two bosses, two ideas: "read the body" then "read the floor". Do not mix both in the first boss.
2. Let one attack's leftovers be fuel for the next attack.
3. Unlock moves by HP without a banner on boss 1; use a loud set piece on boss 2.
4. An immune phase needs a way out that the player controls, and a scripted reward after it.
5. Darkness is cheap: lower the light, keep emissive effects and a small lamp.
6. A few reusable parts give many patterns: line + falling blade + standing figure = free lines, corridor, ring, double sweep.
7. The last phase layers known moves; it does not teach new ones.
8. Always start with the clearest attack.
9. Mark landing spots of anything that leaves the screen.
10. Keep player zones and enemy zones in different colours.
11. Tell size and tell time should grow together.
12. Give the kill two beats: loot at once, soul / relic as a slower ceremony with one line of text and one permanent number.

---

## 9. What could not be determined
- Meaning of blue ring vs red ring for defence (guardable / not guardable). No tutorial text, no clear test in the video.
- Meaning of the icons at the boss bar and of the blue diamond that appears next to them after first hits (9:12 on).
- Exact rule that ends the darkness (time in light, or boss entering light).
- Whether figures and statues block movement or can be destroyed; whether a kneeling boss takes extra damage.
- Samu's relic text and bonus (cut to black each time).
- Attack damage without knowing gear and buffs: numbers here are raw HUD changes, classes differ in gear.
- One player, four runs: move frequencies and "first occurrence at HP" are small samples.
- All sound.
