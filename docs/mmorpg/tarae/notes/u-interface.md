# TARAE demo - HUD, menus, loot and itemisation (observation notes)

Source: 1280x720, 60 fps capture, Korean UI, watermark "ENFANT TERRIBLE". Runs: 0:00-11:17 Samurai, 11:18-22:37 Fengshui Master, 22:38-37:37 Chakho Gapsa (gunner), 37:38-51:15 Tugwi (brawler).
Tags: **SEEN** read from a frame, **MEASURED** counted or computed from pixels/frames, **INFERRED** my interpretation. "(?)" = doubtful reading. Pixel values are for 720p; multiply by 1.5 for 1080p.

---

## 0. One-page summary

1. The HUD at rest covers about **7.9 %** of the screen (sum of bounding boxes), all of it in the outer band. Combat adds one top bar (+1.7 %). The centre is empty. MEASURED.
2. **No damage numbers** in any burst I looked at, and **no health bars over heads**. What floats instead is a *word*, and only for an exception: 상쇄 (offset/clash), 면역 (immune), 회피 (evade).
3. One shared HUD skeleton for four classes; only **one ~75 px emblem** is bespoke per class, and it holds the class's whole resource system.
4. Only **one menu page** is ever opened: 14 times, about 47 s in 51 min (1.5 % of play). Typical visit 2.5-3.5 s.
5. Item rule: **rare = base line(s) + 4 random lines; legendary = base line(s) + 1 red rule-changing line + 4 random lines** that roll higher. 18 comparisons transcribed, no exception.
6. Two independent axes on an item: **colour = rarity**, **name prefix = quality of the base line**. The light **beam marks the prefix, not the rarity**.
7. The stat maths is clean enough that I could rebuild it: 17 of 17 max-HP and five-element changes on screen reproduce to within about 1 point.
8. Weak side: very small, low-contrast text over live terrain (affix names measured about 2-3:1), label clouds, no "better/worse" sign, error text without a reason, a raw string key that flashes when the menu opens.

---

## 1. HUD inventory

### 1.1 Where everything sits (720p)

| Zone | Element | Box (px) | Share of screen | Visibility |
|---|---|---|---|---|
| Bottom-left | Dash + gourd slots, class emblem, HP bar, stamina line, Lv.30, XP line, buff icons | x 28-305, y 608-705 | 2.9 % | always, except menu and fragment absorption |
| Bottom-right | 6 hexagon skills Q E R LMB RMB F with key caps | x 975-1240, y 620-695 | 2.2 % | always |
| Top-right | Area name, round minimap (~150 px across, 21 % of screen height) | x 1112-1262, y 10-178 | 1.9 % | always |
| Top-right, below | Quest tracker (header ribbon + 1 line), event tracker (icon, name, bar) | x 1085-1258, y 190-320 | 0.8 % (quest only) | quest always; event only while active |
| Top centre | Target / elite / boss bar | 255 px wide (20 %) or ~440 px (34.5 %) | 1.7 % | only with a target |
| Upper centre | "Mission complete" medallion toast; error line | about 200 px wide | - | 4-5 s; ~1.5 s |
| Left, mid-low | Tutorial card with key | x 20-330, y 495-560 | - | 2-15 s, first minutes of a run |
| In the world | Item labels, interact labels, buff emblem over head, target tick, floating words | anchored | - | contextual |
| Right, above skills | Tooltip of an item on the ground | x 960-1270, y 320-700 | ~12 % | on hover only |

Clean reference frame of the resting HUD: 8:29.0. Same skeleton in all four runs (0:20, 17:20, 28:05, 40:00).

**Lesson.** Everything that never moves lives in the outer band; everything in the middle is temporary and tied to an object.

### 1.2 Bottom-left block

- **Dash** (Space) small circle and **gourd** (1) larger circle with a count badge: 4 at 0:12, 3 at 10:20, 2 at 10:55; 5 after the gourd upgrade (45:20).
- **HP bar** ~130 x 13 px, flat red, tapered on the right end, with digits inside ("827/996" at 0:20, "957/957" at 17:20). At low HP the empty part turns dark red (318/1121 at 4:46).
- **Shield** is a beige block glued to the end of the red (28:03.5-28:06.2, about 27 px); it disappears in one step at 28:06.3 without touching the 508/1162 digits.
- **Stamina** is a 2-3 px segmented line under HP; it turns orange-red when nearly empty (44:21, after a sprint; also 48:10, 50:40).
- **Level** "Lv.30" and a hair-thin XP line with one tick.
- **Buffs**: blue diamond icons ~18 px above HP with seconds to one decimal (29.0, 3.4); up to 7 at once at 28:03.5-28:05.
- **Gourd use, timed** (23:18.1-23:21.5): HP climbs 371 to 1009 as a ramp, about +30 HP every 0.1 s, not as a jump; icon is replaced by a countdown (1, 1.0, 0.9 ... 0.1), then a white disc flash at 23:20.1 fading through cyan to normal by 23:20.8.

### 1.3 Class emblems - the one bespoke element

| Class | Look | What moves | Evidence |
|---|---|---|---|
| Samurai 사무라이 | Iron ring like a sword guard; dark interior | Silhouette of a swordsman fills with molten gold from the bottom (검기, sword energy, 110 in the menu). Empty 3:33, ~40 % 3:41, full and glowing 0:12, 10:20. A ring of ~90 tiny beads around it lights separately (partial 0:03, full 9:55). The silhouette has two poses (0:12 vs 6:50, 9:55) - INFERRED stance | 0:03-10:55 |
| Fengshui Master 풍수사 | Glass orb with amber liquid | Liquid level = one resource; thin ring = second one (quarter 11:32, full 13:20). Five small discs around it, top green / right red / lower right yellow / lower left white / left blue, light when that element is active; all five lit at 22:05. Same positions as the five-gem ring in the menu | 11:32-22:05 |
| Gunner 착호갑사 | Gun-lock ornament, wheel in the middle | White dots on the rim = powder shots: 5 (22:45), 0 (24:10), 1 (31:30), 9 (34:00), 7 (36:50). Blue arc right and olive arc lower left appear in bursts (23:20, 26:00, 30:40) - INFERRED reload/ready state | 22:45-36:50 |
| Brawler 투귀 | Demon mask | Violet ring in 5 slices with a grey slice that is filling (39:20, 45:20); blue-white beads outside, max 8 then 10 after an upgrade, empty sockets drawn (43:00, 48:10); number under the mask = combo points (12, 25, 33, 36); mask dark at zero, bright when a combo runs | 38:00-50:40 |

Full/empty is readable from fill height and brightness, not from digits. The number of sockets grows when gear raises the maximum, so an upgrade is visible in the HUD.

**Lesson.** One frame for all classes and one round "instrument" per class is a cheap way to get four identities.

### 1.4 Skill bar

- Six hexagons ~42 px, ink-brush icons in off-white, F larger and raised (ultimate). White key caps and mouse glyphs under each.
- Cooldown: icon darkens and a number takes its place (6, 5, then tenths under 1 s: 0.4 to 0.1 at 0:37.2-0:37.6). Charges top-right (3 to 4 when the flash ends, 0:38.3).
- **Ready flash measured** at 0:37.65-0:38.35: pure white hexagon ~0.10 s, white-cyan, then fades with the icon showing through; **~0.7 s in total**. Every skill does it, so in a fight it is often the brightest thing near the lower edge (also 1:10, 2:10, 4:10, 8:04, 44:10).

### 1.5 Minimap, quest, event

- Minimap: dark translucent disc, light-grey walkable ground, white arrow in the centre, red demon mask for the boss (31:00), shrine and event icons. No grid, no text.
- Quest: amber ribbon 진행 목표 (Current goal) + one line only: 우두머리 축생 찾기 (Find the chief beast), 고로 처치하기 (Slay Goro), 악의로 가득 찬 심계로 이동하기 (Go to the mind-realm full of malice), 사무 처치하기, 사무 파편 흡수하기 (Absorb the Samu fragment).
- Events add a rune icon + name + thin bar below: 주술 해제 (Lift the curse) with sub-goal 파상 공격 저지 (Stop the waves) at 0:20; 진노한 천인의 시련 (Trial of the wrathful celestial); 수라도의 틈 (Rift of the Asura realm) with a clock (00:23) and small round modifier icons that pile up (3 at 5:40).

### 1.6 Target bar (top centre)

- Only one bar, for the current target. Normal enemy and elite 255 px wide; elites add a white horned-mask crest, a status name and affix icons with names under the bar; mini-boss and bosses ~440 px with a dragon crest.
- The bar is ~6 px thick, a tapering brush stroke in orange-red with a bright cut at current HP and a dark remainder. No digits.
- Left end: element discs (one or two) and blue diamond buffs; right end: debuffs the player put on it, with a countdown (3.0 at 6:24).
- It turns **grey while the boss cannot be hurt** (9:50, 10:26-10:34, 10:40-10:50).
- Names read: 식혈귀, 대력귀, 식타귀, 광야귀, 흑암귀, 치연귀, 질행귀, 천인의 화신, 고로, 사무 and others. Affixes read: 추적 가시 (tracking thorns, 1:14), 광폭(?) + 여진 (aftershock, 6:24), 집중 + 번개 구체 (focus + lightning orb, 17:20), 응축 보호막 (condensed shield), 인내, 명상.

### 1.7 Things that live in the world

- **Target lock tick**: a red brush tick over the locked enemy's head (31:50, 33:30, 34:30). Tutorial text: 대상 고정, Tab.
- **Buff emblem over the head**: a shrine buff flies from the shrine to the player, flashes white (23:36.85), a one-sentence description sits above the head for about **3 s** (23:36.85-23:39.9: 회피 기술 사용 후 주변 적을 끌어당기고 잠시 기절시킵니다, "after an evade skill, pulls nearby enemies in and stuns them briefly"), and the pink emblem stays there while the buff lasts (39:06, 39:16-39:21). Mint beast head 28:08-28:15; golden fighting figures 44:23-44:26, 45:17.5-45:20.5, 50:30.7-50:32.7.
- **Interact labels**: black box + white key cap G: 아수라의 성소 (Asura's shrine, 23:36.6), 무기 영궤 (12:09), 숨겨진 궤짝 (Hidden chest, 44:26.7), 고로 파편 (46:53.3).

### 1.8 Tutorial cards (new-player help)

Dark strip on the left, round icon, bold title, one sentence, action name + key cap. The icon's rim runs down like a clock (full at 12:21, partly gone at 12:30).

| Title | Text (translated) | Key | Seen |
|---|---|---|---|
| 회피 Evade | In danger you can move forward and avoid the enemy's attack | Space | 11:36-11:42, 22:50-22:56, 37:58-38:00 |
| 호리병 Gourd | When health is low, use the gourd to recover | 1 | 11:56, 23:17.5, 38:12 |
| 대상 고정 Target lock | Lock a target and attacks go towards it | Tab | 12:20-12:34, 23:40-23:48 |
| 화약탄 Powder shot | Resource for the class's strong skills; when spent the reload gauge fills and shots come back | - | 22:36-22:40 |
| 연계 점수 Combo points | Landing skills in a row builds points; points add effects to skills | - | 37:50-37:52 |

The gourd card comes when health is really low (371/1071 at 23:18.0) and is gone right after the key is pressed (23:18.1). Evade and gourd cards leave early, the lock card stays its full time when it is not used. INFERRED: shown by situation, dismissed by doing.

---

## 2. Feedback without numbers

I looked at bursts at 0:30, 5:41, 6:01, 10:40, 20:38, 28:08, 38:22, 39:16, 44:20, 45:16, 50:25 (3-20 fps). Not one damage figure. What does the work instead:

| Question of the player | Answer on screen | Example |
|---|---|---|
| Did I hit? | Orange spark burst + blood on the body | 6:01.85, 39:16.75 |
| Did it hurt? | One bar at the top drops | 6:24, 17:20 |
| Did our attacks clash? | Word 상쇄 at the enemy, ~0.6-0.8 s, 13 px, white, fades | 5:42.00-5:42.60; 6:02.30-6:03.05; 39:17.25; 44:25.0; 28:12.7 |
| Why does nothing happen? | Word 면역 (immune) + grey boss bar | 10:40.6-10:41.5 |
| Did I dodge it? | Word 회피 (evade) at the player | 10:43.0-10:43.5; 34:40 |
| Am I in danger? | Red vignette from the edges | 0:37.2, 13:50, 17:50, 50:40 |
| Can I use it now? | Hexagon flash | 0:37.65 |
| Why can't I? | 기술을 사용 할 수 없습니다. ("Skill cannot be used"), ~1.5 s, **no reason** | 38:22.0-38:23.5, 46:46.4 |

Word size is about 22-26 px wide and 13 px high, 2 % of height, so it whispers. Note: the word 상쇄 sits exactly where sparks burst (28:12.7 and 39:17.75), so it is sometimes washed out.

**Lesson.** Numbers were not removed and left blank; each was replaced by something cheaper to read, and text was kept for the *exceptions*.

---

## 3. The only menu: Character / Bag

### 3.1 When and how long

14 openings: 0:44.7, 3:12.5, 6:09, 8:21, 14:11.2, 17:04, 26:38.2, 30:11.5, 32:42.7, 38:32.5, 41:02, 44:11.2, 47:06.5, 51:05. Total ~47 s. Shortest 1.5 s (44:11.2-44:12.7), longest ~7.8 s (32:42.7-32:50.5).

One full loop, timed at 38:26-38:34.6: event done 38:26, choice of chest 38:28.6, loot 38:30.5, picked up 38:31.5, bag 38:32.5, equipped 38:34.5. **Eight and a half seconds from victory to stronger, of which 2 s in a menu.**

### 3.2 Layout (frame 0:47.1)

- Two near-black side panels (about 330 px each side); **the middle ~600 px (47 % of the width) stays the live world** with loot beams and labels. The world keeps moving behind it (17:04-17:07, 51:08.7). Whether it is safe was not tested: I saw no enemy near in any of the 14 openings.
- Fade-in 0.25-0.4 s (0:44.65 to 0:45.0).
- Tabs top right with Q / E: 캐릭터 Character, 기술 Skills, 특성 Traits, 지도 Map, 꾸미기 Customise, 설정 Settings. Only the first is ever opened.
- Left: five-gem ring; weapons x2, potion x1, trinkets x3 (earring, ring, necklace), relics x4; name + Lv.30 + class; five stats; class resource; 더보기 (More).
- Right: 가방 (Bag), "장비 5/48", grid 6 x 8 of 42 x 53 px cells, background tinted by rarity, item level "5" in the corner; filter "장비 종류". Back = Esc.
- Relic slots show the same closed icon in every menu (0:47, 8:24, 17:07, 32:49, 47:10, 51:08), even after a boss fragment was absorbed. So fragments do **not** go there.

### 3.3 Tooltip anatomy

Two cards side by side, same width (240 px), same line order: **worn left (tag 사용 중), new right**. The new card fades in at 0:46.7, the worn one 0.12-0.25 s later (0:46.85-0:46.98).

1. Header strip tinted by rarity (amber-brown rare, dark red legendary) with a faint wave pattern and a picture of the item.
2. Prefix line / name / "5 급 전설 장비" (grade 5 legendary gear).
3. **One big headline number** where the slot has one: 초당 공격력 (damage per second), 오행력 (five-element power), 생명력 회복량 (healing).
4. Base lines.
5. Red line (legendary only), in words, up to 3 lines long.
6. Four random lines, each with a small dot.
7. Footer: sell price with coin, anvil + 연마 전이 (refine transfer) n/n, class name if locked, key hints: right mouse 장착 (equip), Alt 능력치 범위 표시 (show roll ranges), Space 폐기 아이템 설정 (mark as junk).

Numbers have their own colour inside the sentence: gold = normal, teal = raised (base line on a prefixed item, or a headline lifted by a local bonus: 127 at 3:14.5, 55 at 30:13, 121 at 44:12).

### 3.4 All 18 comparisons

"E" = equipped, "K" = kept the old one. Red = the rule-changing line.

| # | Time | Worn (rare unless noted) | New legendary | Red line (translated) | Result |
|---|---|---|---|---|---|
| 1 | 0:47.1 | 화합의 반지 Ring of Harmony | 찬란한 불굴의 반지 Ring of Indomitability | Action speed +14.8 %; affects skills, movement, everything | E after ~0.4 s |
| 2 | 0:50 | 오행의 목걸이 Necklace of Five Elements | 온전한 오행의 목걸이 (same base) | Max health and stamina amplified 8.4 % | E |
| 3 | 3:14.5 | 일격의 대태도 Great tachi of One Strike, 96 dps | 온전한 일격의 대태도, 127 | Hits on full-health enemies are always critical | E |
| 4 | 6:10.9 | #3 (legendary, 127) | 고귀한 신속의 대태도 of Swiftness, 106 | All attacks always hit | K |
| 5 | 8:24 | #3 (legendary, 127) | 온전한 신속의 대태도, 100 | All attacks always hit | K |
| 6 | 14:12.8 | 오행의 목걸이 | 고귀한 회심의 목걸이, crit chance 38 % | Action speed +14.2 % | E |
| 7 | 17:05.4 | 질주의 귀걸이 Earrings of Sprint | 고귀한 인내의 귀걸이 of Endurance | Swiftness effect always on | E |
| 8 | 17:07.1 | 금청의 백옥 white jade, 32 | 고귀한 금성의 백옥, 41 | Immune to metal ailments | E |
| 9 | 26:40 | 화합의 반지 | 고귀한 행운의 반지 of Luck | Will effect always on | E |
| 10 | 30:13.1 | 적토의 홍옥 red jade, 32 | 온전한 업화의 홍옥, 55 | Immune to fire ailments | E |
| 11 | 32:45 | 조화의 화약 주머니 powder pouch | 찬란한 기운의 화약 주머니 | Ailment chance of heavy hits amplified 93 % | E |
| 12 | 32:50 | #11 (legendary) | 고귀한 행운의 화약 주머니 | Will effect always on | K |
| 13 | 38:34 | 목단의 녹옥 green jade, 32 | 온전한 목단의 녹옥, 55 | All five-element resist +13.4 % | E |
| 14 | 41:04.3 | 기류 보패 air-current charm | 온전한 기류 보패 | Frenzy effect always on | E |
| 15 | 44:12.3 | 파고의 호리병 gourd, 741 heal / 100 | 온전한 파고의 호리병, 866 / 121 | Frenzy effect always on | E after 0.3-0.5 s |
| 16 | 47:10 | #14 (legendary) | 공력 보패 (no prefix) | Max health and stamina amplified 9.1 % | K after ~5.5 s |
| 17 | 51:07 | 지강의 황옥 yellow jade, 32 | 고귀한 지강의 황옥, 56 | Water skill attack power +16-26 | E |
| 18 | 51:09.1 | 일격의 권갑 gauntlet, 96 dps | 고귀한 일격의 권갑, 118 | Hitting while sprinting ambushes; you are ambushed too when hit | E after ~0.35 s |

14 of 18 equipped. Legendary against rare: 14 of 14 taken. Legendary against legendary: 0 of 4 taken, and those are the only comparisons where the player stopped to think.

Full line texts of three typical cards (for structure):

- **화합의 반지** (rare): base 오행력 16% 증가; random 오행력 15.3% 증가, 질주 효과 21.3% 상승, 초당 검기 재생 12.2% 증가, 치명타 확률 23.8% 증가; sell 1012; 2/2.
- **찬란한 불굴의 반지** (legendary): base 속성 상태이상 내성 +9%; red 행동 속도가 14.8% 상승됩니다. 행동 속도는 기술과 이동 등 모든 속도에 관련해 영향을 줍니다.; random 화속성 저항 60.6% 증가, 치명타 피해 배율 +13.5%, 받는 피해 6.1% 감폭, 피해 상태이상 발생 확률 20.7% 증가; sell 4500; 3/3.
- **온전한 일격의 대태도** (legendary weapon): 초당 공격력 127; 주 장비 공격력 +94-143, 기술 속도 배율 x0.95; red 최대 생명력 상태의 적을 타격 시 항상 치명타가 발생합니다; random 치명타 피해 배율 +11.9%, 상태이상 중인 적에게 피해 32.4%, 주 장비 공격력 13%, 오의기 기술 피해 32.9%; sell 6500; 1/1.

---

## 4. Item system

### 4.1 Rules read from the cards

| Property | Rare (amber) | Legendary (red) |
|---|---|---|
| Base (built-in) lines | 1-4 by slot | same count for the same base |
| Red rule-changing line | none | exactly 1 |
| Random lines | 4 | 4 |
| Size of the same roll | hit damage 20.5-21.6 %, resist 41-48 %, crit chance 23.8-26.1 % | 27.5-29.5 %, 57-68 %, 30.5-30.7 % (about +25-45 %) |
| Sell price by slot (jade / ring / pouch-charm / necklace / weapon) | 900 / 1012 / 1237 / 1350 / 1462 | 4000 / 4500 / 5500 / 6000 / 6500 (x4.4) |

- **Name = prefix + base type + slot.** Base type carries the fantasy (일격의 "of one strike" slow and heavy x0.95; 신속의 "of swiftness" x1.1 and lower damage). Prefixes 온전한 (intact), 고귀한 (noble), 찬란한 (brilliant), 독특한 (peculiar) raise the base line; blue, gold and red items can all have one.
- **Red lines come in three families**: remove a rule (always hit, immune to an element's ailments), switch a buff on for good (swiftness, will, frenzy), multiply a whole stat (action speed, max health and stamina). One of 18 carries a drawback (#18). Few depend on a class.
- **Two verbs for two kinds of maths.** 증가 "increase" is summed; 증폭 "amplify" multiplies the sum. Checked: samurai HP 996 to 1121 = 570 x (sum + 6.7 %) x 1.084; stamina 150 x 1.084 = 163.

### 4.2 The maths can be rebuilt (MEASURED)

Max HP = (570 + 50 x fragments) x (1 + sum of %) x amplify. Five-element power = flat base x (1 + sum of %).

| Change | Predicted | Shown |
|---|---|---|
| Samurai necklace | 1121.1 | 1121 (3:13) |
| Goro fragment, samurai / gunner / brawler | 1219.3 / 1182.4 / 1231.3 | 1219 / 1182 / 1232 |
| Fengshui necklace / earring / white jade | 1100.1 / 1025.2 / 956.6 | 1101 / 1025 / 957 (17:20) |
| Gunner ring / red jade | 1162.2 / 1086.2 | 1162 / 1087 |
| Brawler green jade / gourd / yellow jade | 1200.2 / 1131.6 / 1333.1 | 1200 / 1132 / 1332 |
| Five-element, 5 cases | 244 / 277 / 267 / 286 / 319 | same |
| Attack = mean weapon damage x local % | 101 / 133.9 / 124 | 101 / 134 / 124 |
| Gourd heal = max HP x % | 741.6 / 866.4 | 741 / 866 |

So the numbers on the page are honest, small and few. The heal on the gourd card is live: after the swap the old gourd reads 699, because max HP fell.

### 4.3 Hidden price of upgrades

Several "obvious" legendaries **cost health**, and the interface never says so: earring 1101 to 1025 (17:05), white jade 1025 to 957, red jade 1162 to 1087 (30:13), green jade 1276 to 1200 (38:34), gourd 1200 to 1132 (44:12). The first ring cost 57 five-element power (301 to 244, 0:47.4). Over 17:05-17:07 the Fengshui run lost 13 % of max health in two clicks. The only sign is a small number bottom left.

### 4.4 Five elements

- Ring of five gem slots coloured in the generating order: top wood (green), right fire (red), lower right earth (yellow), lower left metal (white), left water (blue). The Fengshui HUD emblem uses the same positions.
- A plain round jade gives its element +6 and the **next element in the cycle +2** (white: metal +6, water +2; red: fire +6, earth +2; green: wood +6, fire +2; yellow: earth +6, metal +2), plus 3 % resist and 32 power.
- A cut crystal version (업화, 금성) puts all in one element (+11, +12) and adds elemental damage: generalist vs specialist in the same slot.

### 4.5 Class gear

Second weapon slot is the class's resource item: short tachi, compass (나경), powder pouch (+5 +2 shots), charm (max 공력 +1, 요기 generation). Its base line changes the HUD emblem (more sockets), so an item is visible in play, not only in a table.

---

## 5. The loot moment

### 5.1 Two signals, two axes

| Signal | Encodes | Evidence |
|---|---|---|
| Label text colour: white, blue, amber, red | Rarity | 0:46, 6:08, 46:51 |
| Dark strip with a black diamond "5" | Item level | every label |
| Extra small diamond before the name + **vertical beam** | A quality prefix | 0:46: 고귀한 금청의 백옥 has a beam, 활력의 목걸이 and 화합의 반지, same colour, have none |
| Beam colour | Rarity | gold 23:32.3, blue 12:12.7, red 51:00 |

Counts: 6:08.3 five gold beams for five prefixed golds; 44:11 two blue beams for two prefixed blues. A legendary **without** prefix (공력 보패, 46:51-46:52.8) shows a red label and only a glow. So the tallest signal in the scene can miss the rarest item. That is a real flaw.

### 5.2 Timing

- Chest: opened ~23:31.0, sparks in the item's colour fly out in arcs 23:31.3-23:32.0, land, beam and 3 labels 23:32.33, 5 labels 23:32.67. About 1.3 s from touch to readable names.
- Boss: pieces fly 46:50.2-46:50.5, first labels 46:50.67, beams 46:51.0, fragment star 46:53.2.
- Hovered label turns white with a stronger strip (화합의 반지, 0:46).

### 5.3 How much falls

| Source | Labels | Time |
|---|---|---|
| Curse-event chest | 5 | 23:32.7 |
| House elite | ~5 | 3:10.5 |
| Boss Goro | ~5-7 + fragment | 8:08, 46:51 |
| Final boss Samu | ~7-8 + fragment | 11:04, 51:00 |
| Asura rift (timed waves) | 17-22+ | 6:08.3, 44:11 |

The player leaves nearly all of it. Bag never above 8/48 in run 1, 7/48 brawler, 4/48 gunner, 3/48 Fengshui. Almost only red text is picked up: colour is the filter.

### 5.4 Choose-one chests

After the curse event two glowing caskets stand side by side; the label says what kind of thing is inside and 하나만 선택 가능 (only one can be chosen): 희귀한 장신구 영궤 (rare trinket, 0:39.5), 희귀한 오행석 영궤 (rare element stone, 23:30, 38:28.6), 무기 영궤 (weapon, 12:09). Opening one ends the other. A build decision in about 1-2 s, in the world, without a screen.

### 5.5 Boss fragment

- A violet-red star rises from the corpse with 고로 파편 + key (46:53.3).
- Interact: HUD fades out, violet threads run to the player, burst, scene dims, stone icon, title "- 고로의 파편 -", one sentence of flavour, one reward line 최대 생명력 +50 (max health +50); HUD back. About 10 s: 8:10.3-8:20.3, 19:20.5-19:31, 32:32-32:42, 46:55.5-47:05.5.
- Permanent, same for all classes, and the only thing in the demo given this ceremony. Because health bonuses are percentages it is really worth +95 to +100.
- In the demo's end the second fragment (Samu) closes the run (11:09.5-11:15).

### 5.6 Ground tooltip

Hovering a label opens the item card at a fixed place on the right (3:11, 8:08.1, 41:00, 46:52.5, 51:00). The full item can be read without a menu, but **not compared** there.

---

## 6. Look: type, line, colour, contrast

- Two letter styles: a wide-spaced Korean serif for titles and ceremony (임무 완료, - 고로의 파편 -), a quieter serif-like text face for the rest. Text is bone or light grey rather than pure white.
- Lines are 1 px; frames are mostly missing: panels end in a fade. Ornaments sit in few places (crest on the target bar, emblem ring).
- Colour budget: bone for text, amber for "goal / rare / number", dark red for "legendary / danger / health", cyan for "ready", violet for "fragment / brawler". Nothing else.
- Key caps are the only solid white shapes, so "what do I press" is found first.
- Texture stays in small areas: wave pattern on item headers, brush edge on bars.

Contrast, MEASURED on single frames (text = brightest 2 % of the box, background = median / brighter part of the same box; compression lowers the values, treat as +/-20 %):

| Text | Time | vs median | vs brighter part |
|---|---|---|---|
| Floating word 면역 on a dark arena | 10:40.6 | 14.5:1 | 7.3:1 |
| Stat value in menu | 0:47.1 | 7.3:1 | 5.0:1 |
| Tooltip body | 0:47.1 | 7.2:1 | 3.2:1 |
| Quest line over rock | 17:20 | 6.4:1 | 3.8:1 |
| HP digits on red | 17:20 | 4.3:1 | 3.2:1 |
| Blue item label | 5:42.45 | 3.9:1 | 1.8:1 |
| Tutorial body | 23:42 | 3.6:1 | 2.3:1 |
| Buff countdown | 4:46 | 3.5:1 | 2.3:1 |
| Stat captions | 0:47.1 | 3.2:1 | 1.9:1 |
| Affix name over pale rock / sky | 6:24, 17:20 | 3.1:1 / 1.9:1 | 2.3:1 / 1.7:1 |

Text heights at 720p: tooltip and quest 12-13 px (1.7 % of height), stat captions 8-9 px, countdowns 7-8 px.

---

## 7. What does not work

1. **Affix names have no backing** and vanish over pale ground: 2-3:1 at 6:24 and 17:20. Yet they are the text that tells you how an elite will kill you.
2. **Label clouds**: labels avoid each other but cover the player and the corpse (6:08, 8:09, 44:11, 46:51).
3. **Beam marks prefix, not rarity**: an unprefixed legendary has none (46:51).
4. **No better/worse sign** and no total change in the comparison; upgrades that cost 6-7 % health go unmentioned (17:05-17:07, 30:13, 38:34, 44:12).
5. **Ready flash too strong**: solid white for 0.1 s on every recharge (0:37.65), many times a minute.
6. **Toast on top of things**: 임무 완료 stays drawn over the opened menu (3:12.5-3:13.75) and over an item label (0:39.5).
7. **Error without a reason** (38:22, 46:46.4).
8. **Raw key on screen**: "UI_General_Chat" with an Enter cap flashes bottom right for a frame when the menu opens (0:44.65, 26:38.2).
9. **Counter mismatch**: 연마 전이 3/3 on the ground (8:08.1), 2/2 in the bag for the same sword (8:24).
10. **Health in the far corner**: the HP bar is ~480 px (over a third of the screen width) from the hero, so the red vignette has to do the warning (0:37.2, 50:40).
11. The word 상쇄 appears inside its own spark burst (28:12.7).

---

## 8. Transferable principles

1. Spend the HUD budget on the edge; let the centre earn every pixel by being temporary.
2. One frame for all classes, one bespoke instrument each.
3. Show exceptions in words, not results in numbers.
4. One bar for one target.
5. One red line per legendary: a sentence that changes a rule, not a bigger number.
6. Keep rarity and quality on separate signals, but give the biggest signal to the rarest thing.
7. Let the menu be short because the filter happened in the world (colour, label, chest type).
8. Same place, same order, old left and new right; then add the one thing this game lacks: the net change.
9. Use different verbs for adding and multiplying.
10. Reserve ceremony (HUD off, 10 s) for one permanent reward per boss.
11. Every text over live terrain needs its own dark backing.
12. Teach by situation: a card with one sentence and one key, gone when the player does it.

---

## 9. Not determined

- Skills, Traits, Map, Customise and Settings pages are never opened; Alt roll ranges never used; 더보기 never pressed.
- What 연마 전이 does; what relic slots take; crafting, vendor and prices in use.
- Whether the target bar follows the cursor, the lock or the last hit.
- Whether the world is paused or dangerous behind the menu (no enemy was ever near).
- Meaning of the gunner's blue/olive arcs and the samurai's bead ring and two poses.
- Drop rates: labels were counted from crops and overlap, so 17-22+ are lower bounds. The samurai already wore a legendary earring at the first menu (0:45), so that run did not start from zero loot.
- Sound was not judged. HDR, higher resolution and UI scaling options unknown.
