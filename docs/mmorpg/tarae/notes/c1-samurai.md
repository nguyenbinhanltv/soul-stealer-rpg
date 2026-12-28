# c1-samurai: the Samurai run (사무라이), 0:00-11:17

Source: TARAE: The Unbound demo video, 1280x720, 60 fps, seconds 0-677.
Labels: **[S]** seen on screen, **[M]** measured, **[I]** inferred. "f" = frames at 60 fps.
Method: 1 fps sheets over the whole run, HUD strip every 0.5 s over the whole run, HUD slots at 30 fps read by script, 15-60 fps sheets for each skill, boss tell and dodge, camera shift by phase correlation, boss bars at 30 fps.
Accuracy: only about 2-4 % of 60 fps frames are repeats, mostly single frames, so frame counts are good to about +/-1-2 f. Times taken from the 1 fps sheets can be up to 0.5 s early. Pixels are in the 1280x720 picture. The samurai is about 65-70 px tall (9-10 % of screen height), used below as "body height" (bh).
Korean is quoted as read, "(?)" marks a doubtful character.

---

## 0. In one page

- The Samurai is an **in-and-out duelist with no mana**. Every limiter is a clock: three cooldowns (Q 5.5 s, E 7.3 s, F 3.2 s), one skill with 4 charges (RMB, one back every ~2.3 s), one time-filled gauge (R, 26-27 s), one follow-up window (LMB, 1.85 s) and one stamina bar shared by sprint and roll.
- Kit in one line: **Q dashes in, LMB cuts at close range, E cuts while sliding out and leaves delayed cuts behind, RMB x3 throws ranged sword waves, R is a slow and very big frontal cut, F is a riposte stance.**
- Two colours carry the two ranges: **white and orange = blade contact**, **violet and blue = sword energy at range**. E is marked with a red star, F with a purple one.
- The heavy skill is the only one that moves the camera: R kicks the picture 12 px and back in 6 f. Normal hits are carried by sparks, blood and a pose hold, with no visible shake.
- 17 fights, about 496 s of 677 s (73 %). 0 deaths, **18 potions**, about 12,000 health lost, which is about 10-11 full bars.
- Enemy bosses use **one shared warning sign**: a wheel of light with a horizontal flare, in **blue** or **red**, 0.6-1.3 s before the hit.
- What does not work: the riposte (F) was pressed once in 11 minutes, R sat full for 95 s at the start, Q and R lock the player for half a second or more before anything happens, violet skill effects vanish into the violet second boss, and the dark phases of that boss cannot be read.

---

## 1. Timeline of every encounter

Fight times are +/-0.5 s. Enemy counts are what is visible at once and are approximate **[S]**. "Health low" is the lowest reading of the HUD number.

| # | Start-end | Dur. | What | Enemies | Health low | Potions | End |
|---|---|---|---|---|---|---|---|
| 1 | 0:03-0:10 | 7 s | camp with jars on the path | small pack, first bar name 식타귀 | 928/996 | 0 | killed, run on |
| 2 | 0:17-0:38 | 21 s | red rune ring, banner "임무 시작 / 주술 해제" (mission start / break the spell) | waves + champion 식인정기귀(?) with two named affixes under the bar: 화염 응집(?) (flame) and 번개 구체 (lightning orbs) | 231/996 (23 %) at 0:36.5 | 1 (0:37.2) | banner "임무 완료" 0:38, loot beams, chest |
| - | 0:44.6-0:51 | 6 s | inventory, puts on new gear, max health 996 to 1121 | | | | |
| 3 | 0:53-1:03 | 10 s | pack beside a shrine, takes "아수라의 성소" (Shrine of Asura) at 0:57.4 in the middle of the fight | ~6-8, fire throwers | 947/1121 | 0 | killed |
| 4 | 1:05-1:18 | 13 s | pack with brutes and a champion (red ring) | ~8-10 | 844 | 0 | killed |
| 5 | 1:23-1:36 | 13 s | stone-step path | ~10 | 775 | 0 | killed, dark blood pools stay |
| 6 | 1:44-1:53 | 9 s | small pack | ~4-5 | ~1010 | 0 | killed |
| 7 | 1:58-3:09 | 71 s | "진노한 천인의 시련" (Trial of the Enraged Heavenly Being), started by touching a golden object | waves of blue ghost soldiers to 2:24, then elite 천인의 화신 (wide boss bar) with helpers such as 천인의 궁예령 | 476 (42 %) at 3:05.5 | 2 (2:10.9, 2:51.9) | elite dead ~3:07, banner 3:10 |
| - | 3:12.3-3:15.9 | 4 s | inventory | | | | |
| 8 | 3:21-3:33 | 12 s | gully pack + champion | ~6-8 | 814 | 1 (3:21.8) | killed |
| 9 | 3:36-3:52 | 16 s | ledge: giant swinging a wooden pillar + helpers | 1 + ~5 | 670 | 0 | killed |
| 10 | 3:58-4:15 | 17 s | farm terrace, right after "마후라가의 성소" (Shrine of Mahoraga) at 3:57.6, which brings a **friendly snake woman for 60 s** | ~8 | ~663 | 0 | killed |
| 11 | 4:17-4:34 | 17 s | second terrace | ~8 | ~592 | 0 | killed |
| 12 | 4:39-4:53 | 14 s | cliff clearing with a burning many-armed enemy | ~8 | 299 (27 %) at 4:46.5 | 1 (4:46.9) | killed |
| 13 | 5:06-6:04 | 58 s | "수라도의 틈" (Rift of the Asura Realm), closed fog arena with a yellow energy ring | red and blue wraith spearmen in waves | 372 (33 %) at 5:41.5 | 2 (5:42.9, 6:03.9) | banner 6:04.5, loot fountain with ~15 or more labels |
| - | 6:09.1-6:12.2 | 3 s | inventory | | | | |
| 14 | 6:20.6-6:28 | 8 s | gold-armoured fire champion | 1 + 2-3 | no loss seen | 0 | killed, chest |
| 15 | 6:41.5-8:03.5 | **82 s** | boss 고로 (Goro), giant toad, objective "고로 처치하기" | 1 + exploding larvae | 394 (35 %) at 7:27.5, 440 at 8:00 | 5 (6:52.4, 7:27.8, 7:37.3, 7:54.9, 8:00.4) | dead; fragment scene 8:10-8:20: "고로의 파편 ... 최대 생명력 +50" (Goro's Fragment, max life +50) |
| - | 8:21-8:24.8 | 4 s | inventory, compares two swords | | | | |
| 16 | 8:37-8:53 | 16 s | field pack, the densest of the run | ~15-20 | 947/1219 | 0 | killed, R clears the core |
| - | 8:59-9:05.3 | 6 s | black loading screen after a white portal | | | | |
| 17 | 9:10-11:02 | **112 s** | boss 사무 (Samu), objective "사무 처치하기", place "악의로 가득 찬 심계" (heart-realm filled with malice) | 1 + statues, whirlwinds, sigils | **97/1219 (8 %)** at 10:15 | 6 (9:30.0, 10:01.4, 10:15.5, 10:31.6, 10:45.7, 10:48.9) | dead; second fragment scene 11:10-11:14 |

### Share of time **[M, from the table]**

| Activity | Seconds | Share |
|---|---|---|
| Fighting | ~496 | 73 % |
| Running | ~107 | 16 % |
| Looting, standing after a fight | ~34 | 5 % |
| Cutscene, loading, fade | ~23 | 3.5 % |
| Inventory (4 visits: 6.4 + 3.6 + 3.1 + 3.8 s) | ~17 | 2.5 % |

- Gaps between fights are short: 2, 3, 5, 5, 6, 7, 8, 12, 13, 13, 15, 17, 17 s, with one long one of 33 s after the toad (death, loot, fragment, inventory, cave exit).
- Sprint speed is about **300-345 px/s**, i.e. 45 % of screen height or 4.5-5 bh per second **[M]** (0:11-0:15, 1:37-1:43, 6:14-6:19, 8:27-8:31).
- Fight length ladder: packs 7-17 s, events 21 / 58 / 71 s, bosses 82 / 112 s.

---

## 2. Full kit

Class sheet at 0:48.5 and 8:22.5 **[S]**: "Lv.30 사무라이", 공격 (attack) 101 then 134, 오행력 (five-element power) 244 then 277, 생명력 (life) 996 then 1219, 원기 100, 기력 (stamina) 150 then 163, and a class line **검기 110** (sword energy). Two weapon slots hold **a long blade (대태도) and a short blade (소태도)**.

Slots left to right: Q, E, R, LMB, RMB, F; Space = roll and sprint icon; 1 = gourd.

| Key | Shape and look | Reach | Movement | Limiter **[M]** | Uses |
|---|---|---|---|---|---|
| **LMB** | wide white crescents round the body, orange spark burst with long streaks, red blood | arc diameter 200-230 px (~30 % of screen height, ~3 bh) | small steps | none; follow-up window 1.85 s | ~100 windows |
| **RMB** | violet-blue sword wave, 3-step sequence, third step = 3-4 glowing crescents that keep circling the target | at least ~300 px (over 40 % of screen height) | none, he stands | **4 charges**, one back per ~2.3-2.5 s | ~105-110 |
| **Q** | violet charge flare, white flash, teal ghost trail, several white-violet lines at arrival | dash ~200 px+ (~3 bh) | **toward** the target | 6.17 s, then ~5.5 s after new gear | 32 |
| **E** | red star flare, big white crescent, teal-white ghost images, then two delayed crescents where he stood | arc like LMB, echo cut at the old place | **away**, 230-240 px (~3.4 bh, a third of the screen height) | 8.3 s, then ~7.3 s | 19 |
| **R** | pale halo on the body, then 2-3 rows of tall white crescents forward | fan about 250-300 px deep | none | full emblem, **26-27 s** to refill | 15 |
| **F** "응수" (riposte) | purple star, kneeling guard ~0.7 s, violet-white star burst when hit | on the body | none | 3.2 s, starts when the block triggers | **1** |
| **Space** | tumbling roll; hold = sprint | roll ~110 px vertical to ~170 px horizontal on screen (~1.7-2.5 bh) | any direction | 1 of 7 stamina segments | ~30 in the two bosses |
| **1** | red then white burst on the body | self | walks on | 4 charges, ~1 s lock, one back in ~7-15 s | 18 |

Cooldowns became ~11 % shorter after the gear change at 0:45-0:51 (Q 6.17 to ~5.5 s, E 8.3 to ~7.3 s) **[M]**. Weapons carry an own speed line: "기술 속도 배율 x0.95" against "x1.1" at 8:22.5 **[S]**.

### 2.1 The emblem bottom-left
- It is the **gauge of R only**. Full = burning gold samurai in the ring. R empties it at once. It fills bottom to top as a dull tan figure, then a white flash and it ignites (0:52.83, 2:55.53, 3:28.37, 5:17.93, 9:39.75, 10:48.40) **[S]**.
- It rises **only with time**: 24.1 s for the first refill, 26.0-27.2 s for every later one, the same in combat, while walking and even while the inventory is open (0:45-0:51) **[M]**. Hits do not speed it up.
- **The figure changes pose with the skill just used**, with a scratch-like wipe of ~4-5 f. Sheet 9:34-9:42 shows four different poses: before E, after E (9:37.25), after RMB (9:38.0), after the third RMB (9:39.5) **[S]**. A buff icon with the same kind of figure and a 5.0 s timer sits over the health bar and is refreshed by each attack **[S]**. Read as a stance display (자세) **[I]**. What a stance gives was never shown.

### 2.2 Cooldown signals (the bright hexagon)
- White hexagon for a few frames, then cyan with an outer outline, gone after ~0.5-0.6 s = **"this skill is back" or "a charge is back"** (Q 0:08.97, RMB 0:09.47, 0:11.87, 0:14.27) **[M]**. It is not an empowered state.
- **Gold outline on LMB** drains clockwise in ~1.85 s after a swing (6:43.05-6:44.9) = time left to continue the chain **[M/I]**.
- Numbers: whole seconds, last second in tenths. With 0 charges the icon goes dim (3:46.5-3:50, 6:27).
- Pressing an empty skill gives a small line at the top: "재사용 대기 시간으로 기술을 사용 할 수 없습니다." (cannot be used, on cooldown) at 3:47, 7:00.6, 7:37.3 **[S]**. Shown three times or more, never next to the slot.

### 2.3 Toast at 2:48-2:52
"특수 기술 - 응수 / 기술 사용 후 집중 시 막기 동작을 취하게 됩니다." = "Special technique - Riposte / If you focus after using the skill you take a guard stance." Bottom right, ~4 s, the ring round its icon drains as a timer. It appears **the moment F is pressed for the first time** **[S]**. The lesson came 2:48 into the run and the skill was not used again.

---

## 3. The loop

Use list of the three timed skills **[M]**
- Q: 0:02.8, 1:13.0, 1:32.0, 2:13.2, 2:40.3, 3:07.8, 4:18.1, 4:29.7, 4:39.1, 4:47.4, 4:53.2, 5:06.1, 5:29.2, 5:47.3, 5:53.2, 6:20.6, 6:41.9, 6:51.0, 7:07.9, 7:17.7, 7:24.0, 7:35.4, 7:44.2, 8:01.2, 8:37.2, 8:49.0, 9:19.2, 9:31.9, 9:41.4, 10:02.4, 10:14.3, 11:01.7
- E: 0:19.6, 0:36.8, 1:47.2, 2:32.6, 2:44.0, 4:05.0, 5:14.7, 5:26.4, 5:43.7, 6:24.5, 7:03.4, 7:48.1, 7:56.9, 8:42.5, 9:25.6, 9:37.1, 9:57.8, 10:38.6, 10:58.6
- R: 0:28.7, 2:28.7, 3:01.2, 3:29.3, 4:22.3, 4:51.5, 5:20.4, 5:58.9, 6:52.0, 7:31.3, 8:44.0, 9:12.7, 9:46.2, 10:22.2, 10:54.7

| Role | Skill | Evidence |
|---|---|---|
| Opener | Q (dash) or RMB from range | Q opens 0:02.8, 5:06.1, 6:20.6, 6:41.9, 8:37.2 |
| Filler at close range | LMB chain | 9:12-9:15, 9:23-9:25 |
| Exit | E | 9:25.6, 9:37.1, 9:57.8 |
| Damage at range | RMB x3 right after E | violet flare already at 9:58.43, 0.67 s after E began; also 1:47.93 and 9:37.9 |
| Re-entry | Q again | 9:37.1 E, 9:37.9-9:40 RMB x3, 9:41.4 Q |
| Burst | R as soon as the emblem lights, or saved for a boss | after 1-8 s in most cases; saved ~26 s for the toad (full 6:25.9, used 6:52.0) and 46 s for the field pack (7:58 to 8:44) |

- **The core circle is Q in, LMB, E out, RMB x3, Q in** and takes about 6-8 s **[I from the use list]**.
- R share: boss 2 bar fell 74 % to 66 % within the second of R at 9:46.2, and 23 % to 9 % in 10:54-10:56 when R landed together with RMB crescents. Average for that boss is ~0.9 % per second **[M]**. R is worth ~8 seconds of normal play.
- Q was used 32 times in 677 s; with a 5.5 s cooldown ~90 were possible in fight time. E 19 of ~68. RMB was spent almost as fast as it came back **[M/I]**.
- The first full gauge waited from 0:52.8 to 2:28.7, i.e. **95 s unused** **[M]**.

---

## 4. Feel at 60 fps

| Attack | Anticipation | Active | Recovery / next action | Camera | Notes |
|---|---|---|---|---|---|
| **LMB**, first swing (9:11.40-9:11.83) | ~13-14 f, white star glint on the blade + thin circle | hit spark 9:11.65; crescent full bright **2 f** (9:11.67-.68), gone 2-3 f later | same pose held ~10 f while sparks fly on | under ~3 px | sparks streak 8 f |
| **LMB**, flurry (9:11.87-9:12.48) | - | arcs at 9:11.87, 12.15, 12.23, 12.32, 12.38, 12.47: gaps 17, 5, 5, 4, 5 f, i.e. **it accelerates** | whole chain ~1.33 s (80 f) | under ~3 px | 7-8 hits per chain (9:54.2-9:55.1) |
| **RMB 1** (9:37.90) | ~10 f | wave flies, hits ~15 f later | - | none | small wave |
| **RMB 3** (9:39.65) | 14-16 f, wide blue horizontal flare | release 9:39.88, reaches target 9:40.10 (~13 f), crescents circle **over 1 s** | roll possible at 9:40.42, ~32 f after release | under ~3 px | finisher keeps hitting while he is free again |
| **Q** (6:41.90) | **31 f**: violet flare 15 f, 9 f still, white flash 6 f | dash 6-7 f (6:42.43-.53), cuts to 6:42.70 | next LMB 6:43.05; ~69 f in all | fast camera pull with radial blur, no kick | teal ghost trail, trail sparks stay ~40 f |
| **E** (9:57.77) | **8 f** (fastest big skill), red star | crescent 9:57.90; slide 9:57.97-9:58.2 (~14 f) | RMB flare at 9:58.43 | none | **echo cuts at 9:58.37 and 9:58.50**, 28 f and 36 f after the first cut |
| **R** (8:43.97), heaviest | **44 f** (0.73 s); 37-43 f at 2:28.7 and 10:54.7 | three rows 8:44.75, .83, .93, blood and sparks to 8:45.05 | next skill flare 8:45.33; ~82 f in all | **-12 px vertical in 3 f, back in 3 f** | small enemies thrown left, red mist stays >20 f |

- **Camera kick only for R and for boss slams [M].** R: 0:29.4, 2:29.3, 8:44.77, 10:55.5, each time -11 to -12 px down and back in 6-7 f, one clean stroke, no wobble. Toad landing 6:55.1 and 7:43.2: jolts of 15-40 px for ~8 f. LMB, RMB 3 and E stay at noise level.
- **Hit-stop:** no frame freeze of the whole picture was found. Weight on LMB comes from the ~10 f pose hold with live sparks **[M/I]**.
- **Hit reaction:** struck enemies glow red or orange for a few frames; small ones are thrown with a red mist (8:44.95-8:45.2), bosses never flinch **[S]**. Red star-shaped pools stay on the ground (1:33-1:37, 4:40-4:43, 8:39).
- **No damage numbers anywhere in the run [S].** The only float texts are words: "회피" (dodged) 6:43.75, 7:00.07; "상쇄" (negated or offset) 6:46.30 over the toad and 9:48.5 at boss 2; "면역" (immune) 10:40.6-10:41.4 in the dark phase.
- Attack speed-up inside the chain, a held pose, and two frames of full white are what make the basic attack feel sharp, not size.

---

## 5. Defence

### 5.1 Roll and stamina **[M]**
- Bar under health: **7 segments**. A roll costs exactly **one** (18 of 126 px) at 6:46.5, 6:49.3, 6:53.3, 6:59.8, 7:06.3, 7:27.3, 7:49.3, 9:20.5, 9:40.5.
- Refill starts ~1.7-2.5 s after the last roll, then ~1.2 s per segment. Sprint drains ~0.8 segment per second, so a full bar is ~9 s of sprint (0:10-0:16, 7:14.2-7:17.6).
- Attacks and Q, E, R do not spend stamina.
- Roll 6:59.78-7:00.07: ~17-18 f tumbling, attack possible again after ~30 f. The word "회피" came 17 f into the roll, when the poison ring passed through him, so protection lasts almost the whole roll **[M/I]**. At 6:43.53 the word came 12 f in.
- Rolls counted from the bar: about 17 in the toad fight (one per ~5 s) and about 12 in boss 2 (one per ~9 s). Two rolls in a row at 7:43.1-7:43.3.
- He rarely ran dry in fights: lowest in the toad fight was ~3.5 segments (6:50). The real cost is arriving at a fight empty after a sprint (0:16: ~1 segment; 1:26 near zero).

### 5.2 Boss warning sign **[S]**
| Time | Colour | Attack | Sign to hit |
|---|---|---|---|
| 6:54.25 | blue | toad leap and stomp | ~47 f |
| 7:42.33 | blue | toad leap | ~49 f |
| 9:21.95 | blue | boss 2 fire-feather fan | ~36 f |
| 9:28.72 | blue | boss 2 fire-feather fan | ~53 f |
| 7:14.33 | red | toad roll charge | ~60 f or more |
| 7:57.4 | red | toad roll charge | ~76 f |
A wheel with eight spokes appears near the enemy, grows for ~8 f, then a long horizontal flare, fades as the attack starts. Two very different bosses share it, so the player learns it once. Blue and red probably mean "can be answered by a guard" and "cannot" **[I]**; the player never tested it with F.

### 5.3 How often and why he is hit
- About 108 separate health drops, ~12,070 health in total = 10-11 bars in 11 min; ~2,650 in the toad fight and ~4,600 in boss 2 **[M, 0.5 s steps, small error]**.
- Around 18 drops of 200 or more. Largest single one ~411 (34 % of the bar) at 10:31, in the dark.
- Reasons seen: (a) standing still in the RMB sequence or LMB chain when the sign was already up (9:28.7 sign, 9:29.25 he **starts** an RMB cast, 9:29.6 hit, health to 225); (b) rolling too early in the red charge (rolls ~7:57.9, hit 7:58.67); (c) several overlapping ground effects (10:14.6-10:15.0); (d) darkness.
- **Hurt feedback:** a small orange star on the player per hit, no camera move, no slow-down, little body reaction. Below ~30 % a **red vignette with cloudy edges** covers the borders and tints the HUD corners (0:36-0:37, 4:46, 9:30, 10:01, 10:15.0-10:16) **[S]**. At 35 % (7:27.5) it was not there.
- Health number runs up over 2-3 s after a potion, with a pale segment showing what is still to come.

### 5.4 Potions and statues
- Gourd, **4 charges that refill by themselves**: the icon fills from the bottom. 14-15 s when it starts empty (10:16-10:30), 7-10 s when the count had been full for long (2:52-3:00, 3:22-3:29). Lowest count seen: 1 (10:48-10:50). A 1 s lock after each use.
- The slot flashes white-blue when used, the body flashes red then white (6:52.5, 10:31.6).
- **Statue "동자상" (child monk)**: health jumped to full when he ran past at 1:40.2, 8:32.4 and 9:07, with a red flash on the body and without stopping (same flash at 4:57.0, health was already high). It also shows on the minimap and stands right before each boss (6:38, 9:07) **[S]**.

---

## 6. What makes this class different

| | Samurai |
|---|---|
| Silhouette | horned helmet crest, pale straw-coloured shoulder and back piece, dark blue coat with light trailing cloth, curved blade in the hand and a long scabbard sticking out behind (6:41.5); small on screen, but the pale back piece is the brightest spot and marks him in the dark |
| Colours | white + orange at contact, violet-blue for sword energy, teal ghost images for movement, red star = E, gold = R ready |
| Rhythm | short bursts: ~0.5 s of stillness, 0.1 s of movement, 0.3 s of cuts. The stillness before the cut is the class's signature |
| Distance | swings between 0 and ~300 px; two skills exist only to change distance (Q in, E out) |
| Economy | no mana, only clocks; nothing to save except R |
| Delay | E echo cuts and RMB 3 crescents keep working for 0.6-1+ s after he has moved on |

---

## 7. World pieces met on the way (short)

- **Shrines, 60 s each**: 아수라의 성소 0:57.4 (a pink swirl round the player hits nearby enemies every few seconds: 1:07, 1:19, 1:27) and 마후라가의 성소 3:57.6 (friendly snake woman drops in at 3:58.0-3:59.0, throws poison at enemies at 4:42, dissolves in green at 4:59). A small icon floats over his head for the whole time.
- **Events**: ring banner with "임무 시작 / 임무 완료" and the event's name; the ring draws itself as a timer before the first wave.
- **Boss reward**: absorb scene of ~10 s, name, one sentence, one permanent number (+50 max life) at 8:16.5.
- **Boss 2 dark phase**: screen almost black at 9:48-9:52, 10:24.5-10:35.5, 10:39.5-10:52; boss bar turns grey, hits show "면역"; one lit circle on the ground is the safe or goal place (9:49.5, 10:34, 10:48). Boss bar stood still through these phases (e.g. ~26 % from 10:40 to 10:52).

---

## 8. What does NOT work well

1. **F was used once.** Taught at 2:48 by a 4 s toast in the corner during a lightning volley; health fell 904 to 513 within 1.5 s round that first try. A counter that fails on its first showing is not tried again.
2. **Long locks before Q (31 f) and R (37-45 f).** He is hit during them; there is no visible armour or shield.
3. **RMB is a trap at low health.** 0.25 s charge plus ~0.5 s after the third step, standing still; see 9:29.25-9:29.6.
4. **Violet on violet.** RMB waves, boss-2 whirlwinds, claws and sigils share the same hue at 9:26-9:32 and 10:14.6-10:15. The threat cannot be told from the own attack.
5. **Darkness phases** (~28 s in all): player and hazards almost invisible, highest single hit of the run came there (10:31), three of six boss potions too.
6. **Trees and rocks cover the fighter**: 1:18, 1:22, 1:32, 8:39-8:41, 8:45-8:49. Roofs do not matter here, foliage does; nothing fades out.
7. **Loot labels hide the ground**: 6:05-6:13 (~15+ overlapping), 2:20-3:10 during the fight itself, 8:10-8:20 over the reward scene.
8. **Damage is cheap.** Ten bars lost and no death: self-filling potions + statues turn mistakes into a key press. Tension came only from 5 moments under 30 %.
9. **Sprint empties the bar needed for rolls**, so the reward for hurrying is to start the fight without a defence (0:16, 1:26, 8:58).
10. **The gauge of R gives nothing to play for.** It fills by itself at the same speed whether he fights or reads the inventory.
11. **State icons are tiny** (four or five very small icons above health). The stack count and the 5 s stance timer cannot be read in play.

---

## 9. Open points

- What the stances (emblem pose, 5.0 s icon) and the stacks from RMB (1 to 6, up to 10 at 1:43, 1.4-1.5 s timer) do.
- What "검기 110" is (maximum of the emblem gauge?).
- What "상쇄" means exactly here, and whether blue and red signs differ in how they can be answered.
- Whether Q, E or R protect against damage while they run.
- Pale segment next to the health after some hits (0:20-0:24, 4:21-4:31, 5:26-5:32): recoverable health or leech.
- White tick marks round the emblem: they grow slowly over the run (experience?).
- Names marked (?) and most enemy counts.
- Sound was not analysed.
