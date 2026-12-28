# C4 - Tugwi (투귀, the brawler): full run study, 37:38-51:15

Source: TARAE: The Unbound demo capture, 1280x720, 60 fps. Player character 호웅, "Lv.30 투귀".
Observation only. No mapping to any project.

**How it was read.** The whole run at 1 fps, HUD numbers extracted at 10-20 fps for all 817 s (orbs, demon gauge, HP, stamina, icons, error text), and 60 fps bursts for the attacks.
Tags: **SEEN** = visible in a frame, **MEASURED** = counted or computed from frames, **INFERRED** = my reading of cause or rule.
At 60 fps, 1 frame (f) = 16.7 ms. Frame counts are good to about +/-2 f. The capture updates nearly every frame; isolated near-duplicates were found at 37:43.867, 39:37.750 and 39:38.083.

---

## 0. Numbers at a glance

| Quantity | Value | Kind |
|---|---|---|
| Run length | 817 s | MEASURED |
| Fighting / walking / menu / field loot / load + cinematic | about 77% / 15% / 2.5% / 3% / 3% (628 s of fights) | MEASURED from 1 fps sheets, fight edges +/-1 s |
| Encounters | 16, two of them bosses (toad 119 s, 사무 177 s) | MEASURED |
| Deaths | 0 | SEEN |
| Potions | 17 (5 in toad, 5 in 사무) | MEASURED (counter drops) |
| Lowest HP | 40/1132 = 3.5% at 45:21 | SEEN |
| 2-orb spends (Q or RMB) | 231 = one per 2.7 s of fighting (about 139 Q, 92 RMB) | MEASURED; Q/RMB split INFERRED from icon dimming |
| R casts | 21 = one per 30 s of fighting | MEASURED |
| E shield casts | about 36, from the shield segment | MEASURED (+/-2) |
| F chain windows | 46 | MEASURED |
| Dodges | about 115-121 = one per 5.3 s of fighting | MEASURED (key-cap dimming, 0.70 s each) |
| Perfect dodges (white ghost + "회피") | about 25 seen, about 1 in 5 | MEASURED by eye on one frame per dodge |
| "Cannot use the skill" message | 62 times, 104 s on screen (13% of the run) | MEASURED |
| Longest unbroken chain | 73, over 57 s (43:11-44:06) | SEEN |

---

## 1. Timeline

### 1.1 Encounters

"Spends" = Q + RMB casts. Dodge counts include a 1 s margin on each side.

| # | Time | Dur | Enemies (names as shown) | Spends | Dodge | R | E | Potion | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 37:43-37:50 | 7 s | small imps, 식타귀, among jars | 2 | 1 | 0 | 0 | 0 | Tutorial slows time at 37:45.8 to teach F |
| 2 | 37:59-38:26 | 27 s | event "주술 해제" (lift the curse), sub-goal "파상 공격 저지" (stop the waves): 식분귀, 아편귀, elites 검주귀 (추적 가시 = tracking thorns) and 식인정기귀 (화염 응집, 여진 = fire gathering, aftershock) | 10 | 4 | 1 | 2 | 1 | Chest after |
| 3 | 38:36-39:02 | 26 s | 흑암귀, 광야귀, elite 식혈귀 | 7 | 6 | 1 | 2 | 0 | Red shrine at 38:42 |
| 4 | 39:06-39:24 | 18 s | 흑암귀 pack in the trees | 11 | 2 | 0 | 1 | 1 | HP 336/1200 at 39:07 |
| 5 | 39:34-39:41 | 7 s | small pack | 2 | 0 | 1 | 0 | 0 | One R kills nearly all |
| 6 | 39:45-40:57 | 72 s | event "진노한 천인의 시련": blue spirits 천인의 궁예령 (archer), 천인의 검예령 (sword), elite 천인의 화신 | 26 | 17 | 2 | 4 | 2 | Golden lightning; chain 49 |
| 7 | 41:12-41:31 | 19 s | 광야귀 + champion | 10 | 6 | 0 | 2 | 0 | |
| 8 | 41:33-41:53 | 20 s | elite 치연귀 (응축 보호막 = condensed shield, 회오리 = whirlwind) + pack | 8 | 1 | 1 | 1 | 1 | HP 265/1200 at 41:39 |
| 9 | 42:01-42:13 | 12 s | 사영아편귀 | 5 | 2 | 0 | 1 | 0 | Green shrine at 41:58 |
| 10 | 42:18-42:33 | 15 s | elite 화소식귀 (집중) | 5 | 3 | 1 | 0 | 0 | |
| 11 | 42:39-42:54 | 15 s | 질행귀, snake-haired women, poison | 8 | 4 | 0 | 2 | 0 | |
| 12 | 43:05-44:06 | 61 s | timed ring "수라도의 틈", 60 s clock: 열괴사, elites 강한사 (인내), 청연사, 참혼사(?) | 28 | 8 | 3 | 1 | 2 | Chain 73, never broken |
| 13 | 44:21-44:35 | 14 s | elite 대력귀 (광폭, 회오리) on a cliff | 8 | 1 | 0 | 1 | 0 | |
| 14 | 44:51-46:50 | 119 s | **boss 고로** (giant toad) | 41 | 23 | 4 | 9 | 5 | HP 40/1132 at 45:21 |
| 15 | 47:24-47:43 | 19 s | 식타귀 horde, 15 or more | 8 | 2 | 1 | 1 | 0 | |
| 16 | 48:00-50:57 | 177 s | **boss 사무** (shaman with fan, darkness phases) | 50 | 39 | 6 | 9 | 5 | HP 106/1232 at 50:40 |

Between fights: run-ups of 5-15 s, menu checks at 38:30-38:35, 41:02-41:05, 44:11-44:12, 47:07-47:13 and 51:05-51:09.
Soul-absorb cinematic after the toad at 46:51-47:06 (title "고로의 파편"), black load 47:49-47:54.

### 1.2 Boss health over time (bar length, MEASURED)

- **고로**: 100% at 44:52, about 57% at 45:32, 31% at 46:04, 1% at 46:36. A steady loss of about 1% per second with no immunity phase.
- **사무**: 100% at 48:02, about 78% at 48:42, 55% at 49:22, 42% at 49:58, 27% at 50:22, 1% at 50:46. About 0.6% per second, faster at the end (about 1.1% per second from 50:22) and nearly flat during darkness.

### 1.3 Free full heals

HP jumps to full with no potion used at 39:29, 42:57, 44:47, 47:20 and 47:57. Each is on a walk between encounters (cause INFERRED: checkpoint or area change).

---

## 2. The kit

### 2.1 Three resources, three jobs

| Resource | Where on the HUD | Fill | Spend |
|---|---|---|---|
| 공력 (inner force) | Blue-white orbs around the emblem: 8, then 10 after a legendary item at 41:03 | LMB hits: +1 (208 times), +2 (98), +3 (17), +4 (2). 0 to 8 in 1.4 s (37:43.6-37:45.0) | Q and RMB, exactly 2 each |
| 요기 (demon energy) | Violet ring, 5 segments of 20 | Slowly, from hits | R takes 3 segments (60): 60 to 0 at 38:17, 100 to 40 at 39:37 |
| 연계 점수 (chain score) | Number under the emblem, shown from 5 | +1 per landed skill, not per enemy | Not spent; expires about 4 s after the last hit. Not lost when hit (33 to 34 through the 45:21 hit) |

- Toast at 37:50 (short translation): landing skills in succession builds chain score, and skills gain extra effects by score.
- **A full violet ring has no special effect of its own** in this run. It banks one R plus 40 toward the next. It sat full at 41:32, 42:16, 42:57-43:08, 44:37-44:58, 50:15 and 50:42.
- Orbs are rarely the limit: on average about 6 are held, 8 or more for 38% of the time, fewer than 2 for 8%.

### 2.2 Skills

| Key | Look | Reach and shape | Hits | Cost / cooldown | Evidence |
|---|---|---|---|---|---|
| **LMB** | Bare-fist punches, white-orange fireburst on contact | Arm's length, small arc, hits several bodies | 3-hit chain, contacts 0.33 / 0.48 / 0.60 s apart, cycle about 1.4 s | Free, builds orbs | 37:43.4-37:45.8 |
| **RMB** | White cone/fan palm | Cone about 2 body lengths; throws small enemies into the air | 1 | 2 orbs; icon dims about 0.4 s | 38:58.48, 47:31.90 |
| **Q** | Blue-violet lightning palm; the second cast is much bigger, white-out with bolts | Point-blank, second hit about 3 body widths | 1 per cast; held key repeats every 0.8-1.0 s | 2 orbs per cast | 45:17.40, 45:18.35 |
| **E** | White glass bubble, tan shield segment after the HP bar | On self | - | 10 s cooldown; shield lasts about 4-5 s or until eaten | 45:24.32, 38:49.60 |
| **R** | Giant blue-violet demon hand slams, leaves a violet rune field, detonates magenta exactly 3.0 s later | Ellipse about 490x340 px (39% of screen width, 47% of height) | 2: slam, then detonation | 60 요기, about 4 s cooldown | 39:37.28-39:41.4 |
| **F** | Contextual, three forms (below) | - | - | Free, about 4 s window | 46 windows |
| **Space** | Low spinning dash, leaves a streak | About 140-170 px, 2 to 2.5 body heights | - | 1 stamina segment, 0.70 s lockout | 45:03.65 |
| **1** | Gourd | On self | - | 1 of 4 charges (5 from 44:12); 72% of max HP over 3 s | 44:08 tooltip, 45:21.9 |

### 2.3 F, the chain skill (연계 기술)

The F slot is dark until a trigger skill lands. Then a pink-white star flashes above the head, turns into a **gold glyph over the character's head**, and the F icon changes to match.

| Form | Glyph | Trigger | Windows | Effect |
|---|---|---|---|---|
| A | Seated figure | A Q hit | 14 | Violet lightning burst, then an electric aura on the body for several seconds (45:18.53 to about 45:25) |
| B | Whirl-kick | An LMB combo hit (finisher, INFERRED) | 19 | White wind gathers about 16-18 f, two ring blasts 0.25 s apart about 400 px wide; every enemy inside gets its own fireburst (47:28.35-47:29.05, 37:47.97-37:48.55) |
| C | Arm swing | R | 13 | Quick multi-hit flurry with fiery sparks and radial camera blur (39:38.25-39:39.02) |

Each form seems to have its own rest of about 20-27 s (INFERRED: the smallest gaps are A 26 s, C 27 s, B about 19-23 s).

---

## 3. The loop

1. **Open**: run or dodge in, LMB. Orbs are full in one 1.4 s combo.
2. **Spend**: Q, Q (the second is the big one) or RMB into a crowd. One spend per 2.7 s of fighting.
3. **Take the prompt**: when the glyph appears, press F.
4. **Burst**: R, then F-C at once, then keep the target inside the rune field for 3 s. Example 39:37.3-39:41: R, F-C, LMB, detonation; the pack is dead.
5. **Survive**: E every 10-15 s, dodge through the attack, gourd at low HP (exact threshold not measured).

Named strings seen:
- **LMB x2, Q, Q, F-A, LMB** at 45:16.9-45:20 (Q at 45:17.40 and 45:18.35, F at 45:18.53).
- **E, R, F-C** at 38:49.6-38:51: E bubble 38:49.60, R starts 38:49.93, glyph 38:50.40.
- **LMB combo, F-B, R** on the horde at 47:27.7-47:29.6: about 1.9 s, more than 10 bodies.

---

## 4. Feel, frame by frame (60 fps)

| Attack | Anticipation | Impact | Aftermath | Camera |
|---|---|---|---|---|
| **LMB 1** 37:43.42 | about 8 f (contact 37:43.55) | Flash at full size within 1-2 f, held 3-4 f | Sparks and smoke 9-12 f; follow-through pose held 11-12 f while cloth and enemy keep moving | None clear |
| **RMB** 38:58.48 | Hidden behind the previous hit | Cone at full length in **1 frame**, 38:58.48 | Fills white-pink 3-4 f, red blood cloud from 38:58.57 still visible 19 f later | None clear |
| **Q, second cast** 45:18.07 | about 16 f, blue spark gathers in the fist (45:18.07-45:18.32) | Contact 45:18.33, white-out 45:18.37-45:18.40 (3-4 f) | Bolts crawl along the ground to 45:18.52 (about 10 f), smoke and crater stay | Radial blur on the white-out |
| **F-B** 47:28.35 | about 16-18 f, white shell closes in | 47:28.65, second blast 47:28.90 | Spiral ring 10-12 f, dust cloud longer | Slight |
| **R** (heaviest) 39:37.28 | **about 25 f** (0.42 s): pose drop, streak flash 39:37.33, hand visible 39:37.42, slam 39:37.70 | 39:37.72 | Rune field 3.0 s, detonation at 39:40.72 reaches full size in about 8 f, rings linger about 0.7 s | Whole-screen radial blur and colour split, about 12 f (39:37.72-39:37.93) |
| **E** 45:24.32 | None | Bubble full in about 4 f | Fades over about 14 f, gone 45:24.65 | None |

Reading of it:
- **No clear global hit-stop** on any attack. At most 1-3 near-equal frames at the R impact (39:37.750). The weight comes from a held follow-through pose, a flash that reaches full size in 1-2 f, and per-enemy bursts.
- **Anticipation scales with weight**: 8 f, 16 f, 25 f.
- **Colour separates weight**: free attack warm orange, spender blue-violet, ultimate violet then magenta, defence neutral white. The class of the hit is readable without the shape.
- **One burst per enemy** (47:28.65-47:28.75). A crowd hit looks bigger because more enemies burst, not because one effect is scaled up.
- Bodies: small ones ragdoll upward from RMB at 47:32.1-47:33.3. Elites flinch little. Bosses do not flinch at all.

---

## 5. Defence

### 5.1 Dodge (Space, 회피)

- The body crouches and spins at 45:03.65, is nearly invisible at 45:03.72-45:03.82, and reappears at 45:03.90 beside the toad. The next punch lands at 45:04.33. Travel about 140-170 px, action about 20 f, next punch contact about 40 f after the start.
- The Space key cap goes grey for **0.70 s** per dodge. Two in a row are 1.4 s.
- **Cost is exactly one stamina segment.** The bar holds about 4 and a partial fifth; it steps 104 to 78 to 52 to 26 px.
- **Perfect dodge**: when the dodge passes through an attack, a white ghost of the body stays at the old spot for about 0.6 s with a star flash and the word "회피" (45:03.83-45:04.45, 44:59.0, 46:12.6). About 25 seen.
- **The perfect dodge usually gives the segment back** within 0.05-0.25 s: 39:48.55, 40:34.25, 42:25.10, 42:48.25, 43:19.05, 46:12.25, 46:16.70, 49:38.15, 50:04.10, 50:51.20. Not in every case (43:16.00, 43:30.60 and 44:58.90 showed no quick refund). Rule INFERRED.
- He often dodges **into** the boss, not away (45:03.7), which keeps the chain alive.

### 5.2 Passive and active mitigation

- No guard key. Floating words: "상쇄" (clash, his swing cancels theirs: 37:44.37, 47:28.65), "막기" (block, passive chance: 37:44.52).
- E shield about every 10-15 s in long fights.

### 5.3 Damage taken and why

| Time | HP | What is on screen |
|---|---|---|
| 45:21.1 | 587 to **40** /1132 | He dodged at 45:20.0, the toad landed at 45:20.6, and a **second yellow ring** spread at 45:20.9-45:21.3. He was walking toward it (cause INFERRED: the delayed second ring) |
| 48:31-48:32 | 955 to 545 | 사무 pillar strike |
| 49:38-49:39 | 971 to 548 | 사무, right after a perfect dodge at 49:38.15 |
| 50:40 | 475 to 106 /1232 | 사무 pillars, seen through statues |
| 46:44 | 271/1132 | Fire and poison ground |

- The red screen edge shows only below about 30% HP: 39:07, 41:40, 45:21-45:22.6, 46:44-46:46, 50:40.
- The gourd heals over 3 s, so at 45:21.9 he went from 40 to full by about 45:25 while punching. **He never stopped attacking to heal.**
- Gourds never fell below 3 charges, so the resource had no tension.

### 5.4 Shrines that suit a brawler

- Red, 38:42 "아수라의 성소": after a dodge, nearby enemies are pulled in and briefly stunned. The dodge becomes an opener (pink swirl at 38:43.25, 39:05.7).
- Green, 41:58 "마후라가의 성소": "피격 시 주변에 폭발 피해를 입힙니다." (when hit, deals explosion damage around you). Being hit becomes an attack.
- Both last about 60 s, with the effect in one line of text above the head and an icon that stays there.

---

## 6. Why this class plays differently

- **Silhouette**: bare torso, topknot, wide black trousers, no weapon. The pale skin is the lightest human shape on dark ground, about 65-70 px tall (9-10% of the screen).
- **Distance**: always touching. No ranged button at all.
- **Rhythm**: hits without a gap. Three short beats, then a heavy one; F adds an irregular beat that the player has to notice.
- **Risk**: trades HP for uptime, repaid by shield, clash and a heal that does not interrupt.
- **Decision**: not "which skill is ready" (almost all are) but "which prompt is open" and "will the target still be in the field in 3 s".

---

## 7. What does not work well

1. **Error text spam.** "기술을 사용 할 수 없습니다." (cannot use the skill) shows 62 times, 104 s in total, in the upper centre. 27 begin within 4.3 s after an F trigger, 27 more begin 0.2-0.6 s after an RMB cast, 8 are other. That means normal re-presses are punished with text.
2. **The gold glyph outlives the skill.** F-A was spent at 45:18.5 and the glyph stayed until about 45:20.9, with the error text on screen from 45:18.9. The same at 45:00.5-45:02.8 and after 47:28.35. The HUD icon says "used" while the head says "available".
3. **Effects hide the fight.** White-out at 45:18.37, the horde at 47:28.65-47:29.05, 38:16.75, 38:23.0. The player cannot be found for 5-10 f at a time.
4. **R is wasted on mobile bosses.** The toad jumped out at 45:02 and 46:05; 사무 left the field at 48:39 and 49:07.
5. **Chain score breaks when the boss leaves**, not when the player errs: toad jumps 45:36, 46:06, 46:29; darkness 48:50, 50:14.
6. **Foreground trees and statues cover the character**: 38:49.8-38:53, 39:18-39:24, 50:39.6.
7. **Darkness phase**: the player is almost invisible at 49:58.95 and 50:01.70.
8. **Stacked glyphs over the head**: gold F glyph, shrine icon and floating words together (38:53.9, 42:45.7).
9. **Loot label pile** at 44:07-44:13 and loot beams inside the hut fight from 39:57 on.
10. **Unused systems**: orbs are nearly always enough, gourds never run out, a full violet ring means nothing.

---

## 8. Gaps

- No audio was analysed.
- Damage numbers are not shown, so damage per skill is unknown.
- The bonus that chain score gives to each skill is stated by the toast but was not visible.
- The F-B trigger (which LMB hit) and the per-form cooldowns are inferred from timing.
- Perfect-dodge count comes from one frame per dodge (+0.35 s); some may be missed in bright scenes.
- Skill names (Q, E, R, RMB, F forms) never appear on screen in this run.
- Whether R pulls enemies inward was not established.
- Real distances are unknown; reach is given in pixels of a 1280x720 frame.
