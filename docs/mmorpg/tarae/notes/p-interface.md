# p-interface: interface, controls, sound, onboarding, accessibility

Repository read at `ac2364c` (worktree `gameplay-video-analysis-cbf569`). Read-only: no tests, builds or servers were run, so nothing here is a pass/fail result. Numbers come from source. One documentation picture was viewed (`docs/images/autumn.jpg`); no world screenshot was viewed.

States used: **live** (players get it), **flag** (in code, off by default or for players), **partial**, **planned** (docs only), **absent** (search given).

## 0. Two games share one interface

| | Pond (original wave game) | Open world |
| --- | --- | --- |
| Entry | Title, `Enter` begins (`src/ui/screens/Title.tsx:38-48`) | "Open world" button, lazy chunk (`Title.tsx:50,80`), gate `src/ui/App.tsx:39-46` |
| Language | English UI, Vietnamese proper names | Vietnamese only |
| Build | always | `VITE_WORLD=1`; default is 0 (`Dockerfile:20-21`) but the published image sets 1 (`.github/workflows/image.yml:86,177`), so it ships |
| Expansion pages | n/a | 16 server flags `src/world/journey.ts:21-38` (realm, story, routes, gear, jobs, pets, arts, runs, guild, pvp, market, auto, teaching, home, echoes, classes). `WORLD_FEATURES` appears nowhere under `deploy/`, and `docs/mmorpg/handoff.md:24,80` says it is unset for players, so **all expansion pages are off in production**. `scripts/world.mjs:18` turns all on locally |
| Feedback | full: shake, stops, music, edge arrows, low-health | much thinner (section 9) |

The biggest single fact for a TARAE plan: **most "TARAE-like" feel already exists in the pond and is missing in the open world**. Porting is cheaper than inventing.

A third surface, the Unreal port, reuses the web React/CSS bundle and must keep the original UI, text and keys (`docs/ue5/13-interface.md:3`, documentation claim).

Data flow: app writes, components select slices. `src/ui/store.ts:74-208` (HudState), `:311-316` set, `:326` useHud. `GameApp.publish` `src/engine/GameApp.ts:1808-1931`, every `HUD_INTERVAL = 1/12 s` (`:67`). The HUD never writes to the simulation.

## 1. Pond HUD map (live)

Layout `src/ui/hud/Hud.tsx:28-69`; CSS `src/styles/hud.css`.

| Place | What | Reference |
| --- | --- | --- |
| Top left (264 px column) | wave title 30 px, five lozenges for the wave cycle, season, enemies left, omen line; rank name 22 px + 200 px meter; power; blessings with roman levels and bonds | hud.css:56,119,130-150,160-217; `WavePanel.tsx`, `RankPanel.tsx`, `../parts/Gifts.tsx:11-59` |
| Top centre | boss bar | `BossBar.tsx`, hud.css:265-351 |
| Top right | auto-slash, perf (F3), pause, seasons; 40x40 buttons with 22 px icons | `QuickControls.tsx:8-41`, hud.css:238-249 |
| Under top right | notes lane (toasts) | `Banners.tsx` |
| Upper centre | headline lane | `Banners.tsx` |
| Bottom left | health number 36 px, bar 10 px, soul gauge 3 px, katana edge, fervor, sword intent; width min(300px,100%) | `Vitals.tsx`, hud.css:372-389 |
| Bottom centre | Dash label, fan of up to six blades (`MAX_BLADES` `src/game/config.ts:287`), formation name, Volley label | `Arsenal.tsx`, fan 236x106 units hud.css:656-664, ability 92 px :583 |
| Pinned in world | lotus blessing labels (name, meaning, effect, bond; oath gives/takes) | `Offer.tsx` |
| Off by default | text radar, rival delta, stance button | Hud.tsx:23-26, 62-65 |

- Margins 32 px (16 small), ink gradients 260 px top and 230 px bottom (hud.css:43,69-93). HUD zoom 1.3 at 2200x1200 and 1.9 at 3400x1900 with a fine pointer (:23-32).
- The centre is empty on purpose. No box, frame, backdrop or panel behind HUD text; text stands on a 3-layer shadow (hud.css:16-20).
- Radar, rival delta and stance use **hard-coded inline colours** (`#130f0ed9`, `#13262bdf`, `#aee9ef`...) outside the tokens. Do not copy that pattern.

### Boss bar
`min(520px,100%)`, name 30 px display type, bar 7 px trapezoid with loss trail, up to ten cracks (BossBar.tsx:16-38), epithet 19 px italic which is replaced by the art being cast (:61), **two lozenges "Phase N of 2"**, vermilion in phase 2, fade in after 1500 ms, lingers 1600 ms after the kill (:8). One boss at a time. No stagger/poise bar; the cracks are the nearest.

### Skill slots and cooldowns
- Dash and Volley are words with a key cap and a thin 2 px meter; the fan rail sweeps as volley cooldown (`Arsenal.tsx:75-87,150-172`). Volley label names its phase.
- Each blade shows its state (home, away, returning, under), roman tier, gold when awakened, star when its family counters a visible enemy (:22-28,54).
- **No numeric seconds in the pond.** The world shows seconds only for the duel volley (`World.tsx:765`).
- `Meter` (`src/ui/parts/Meter.tsx`): role=meter, trail delay 380 ms over 620 ms.

### Toasts and banners
`Banners.tsx`: two lanes. Headlines (wave, ordeal, duel, boss, entrance, zone, phase, offer) 34-60 px, bosses 38-76 px; notes 20/13 px, at most 3 (2 small, 1 smallest). Hold 2300-7000 ms per kind (:12). Screen-reader speech is throttled by 5 s (:20,46).

### Run ends
`src/ui/screens/Fallen.tsx`: buttons arm after 1100 ms (:16); **"Felled by" and "Hurt most by ... %"** (:60-65); rehearsal rewind 3/5/10 s (:106-108). Paused shows gifts, lords, counters and the control list (`Paused.tsx:74-77`).

## 2. In-canvas feedback (pond, live)

| Element | Numbers | Reference |
| --- | --- | --- |
| Damage numbers | max 26; blows within .24 s on one enemy merge; life .72 s; size 3.0% of view height, crit 5.0%; counter hit x1.22 plus star; one draw call. No off switch | `src/render/vfx/numbers.ts:14-24` |
| Number colours | hand white, blades soul-cyan, shield gold, player hurt red | same file |
| Enemy bars | max 40; elites always, others 2.2 s after a hit; elites in trait colour; bosses excluded | `src/render/vfx/bars.ts:11-18` |
| Edge arrows "Sat Khi" | at most 5; attackers, bolts (miss radius 2.2 m) and the last 3 of a wave; 13-34 px; keeps clear of the HUD | `src/render/beyond.ts:10-19,72,106,142,164`, `src/render/vfx/beyond.ts:71` |
| Telegraphs | max 28 shown; optional patterns: stripes evade, dots area, rings parry | `src/render/vfx/telegraphs.ts:13-17` |
| Lock-on ring | on the focus target | `src/render/vfx/lockon.ts` |
| Low health | below 30%: HUD vermilion (Vitals.tsx:9), colour drain (GameApp.ts:1361-1363), music low-pass 2100 Hz and heartbeat (`music.ts:35,60`, `Soundscape.ts:29,208`) | |
| Shake/stop/kick | crit stop .045 s; parry shake .34 stop .1; player hit shake .5 stop .07; boss defeated shake 1 stop .22 crawl 1.3; 3 kills in .25 s stop .095 | `src/engine/feel.ts`, applied GameApp.ts:1649-1664, one stop per .28 s |

Caps held by `tests/feel.test.ts:74-98`: shake <= 1, stop < .26, crawl < 1.6.

HUD panels are measured from the page every .4 s so arrows and the camera avoid them: `src/ui/panels.ts:5` lists the selectors. **A new permanent panel must be added there** (`docs/ARCHITECTURE.md:421`).

## 3. Minimap, quest tracker, map

- **HUD minimap: absent in both modes.** `minimap|mini-map` gives 0 hits in `src/`.
- World tracker `.world-track` in the top-left (`World.tsx:535-585`): destination, rotating arrow, distance in metres; click opens the map or stops auto-walk; variants for duel and run timers.
- World map is a page: `WorldPanels.tsx:118-297` (goal, route length and seconds, "Di toi" auto-walk, pins, camps with respawn) and `WorldAtlas.tsx:118-233` (SVG 324x232, 9 landmarks, camps filled/hollow, party, ping, self).
- `docs/mmorpg/plan.md:72` fixes the top strip as direction, bell and distance. `docs/mmorpg/expansion-plan.md:118` forbids multi-row quest boards in combat.

## 4. Items, comparison, loot

- **Comparison: partial.** The workshop runs the command on a clone and prints cost before/after, materials before/after and `Truoc` / `Sau` lines "Luc x, Toc y, z HP" (`WorldWorkshop.tsx:38-41,113-125`). Page is behind `gear`.
- The live Forge list shows only title, description and price (`WorldPanels.tsx:334-362`). No difference shown.
- `docs/mmorpg/expansion-plan.md:106` plans "So sanh" inside the item page (**planned**).
- Tooltip/popover: absent (`tooltip|popover` 0 hits; only native `title=`).
- Loot on the ground, beams, labels, rarity colours: absent. Rewards arrive as notes (`src/ui/notes.ts:4-7`, lightest weight LOOT).
- Quality is told by words and engraving, not by colour (`expansion-plan.md:115`). A rarity-colour ladder like the genre's usual one conflicts with this rule.
- Nearest "choose with trade-offs" patterns: `ArmsChoice.tsx:22-49` (gives/takes) and `Offer.tsx`.

## 5. Controls

- 12 actions, rebindable with swap: `src/engine/keys.ts:8-27,48`. WASD/arrows, dash Space/Shift, volley E/K, wheel R/L, ten thousand swords X/O, formation C/I, slash J, target Q, auto F. Reserved: P, M, V, 1-4, Esc, F3 (:31).
- No mouse aim, crosshair or aim assist setting; automatic targeting by nearest/threat.
- Optional precise queue: 16 slots, 200 ms (`src/engine/input.ts:49-70`).
- Gamepad `src/engine/gamepad.ts`: dead zone .2, full .94, trigger .35, menu repeat .42/.13 s, Xbox and PlayStation key names.
- Touch `src/ui/touch/TouchControls.tsx`: floating stick (reach 52 px, dead zone .14, `stick.ts:4-6`); 2x2 thumbs of 76 px (`hud.css:6`), 72 px small (`small.css:9`), `clamp(58px,10.7vh,72px)` in the world (`world.css:469`); other targets at least 44 px (`touch.css:191-196`, `world.css:594-624`). Landscape lock and rotate tip (`src/engine/landscape.ts`, `RotateTip.tsx`).
- **Four thumb slots are all in use.** Any TARAE-like fifth/sixth skill has no free place on a phone; the world already puts Map in the formation slot (`World.tsx:851`).
- Haptics: rumble when jolt >= .18 (GameApp.ts:80,1338-1339), pad or `navigator.vibrate` (`input.ts:245-248`). World: .62 on parry, .33 on hurt, 120 ms apart (`WorldApp.ts:207-210`).
- Full table: `README.md:155-185`.

## 6. Settings and accessibility

`src/engine/settings.ts:19-100` (ALLOWED from :61), pond page `src/ui/screens/Settings.tsx:20-68`, world subset `src/ui/WorldSettings.tsx:12-43`.

| Group | Fields |
| --- | --- |
| Fight | auto-slash, stops, impact off/soft/full, slow finish, radar, precise, frame the target, patterns, vibration, warning colour vermilion/yellow |
| Picture | quality, adaptive, target FPS 30/45/60, shake, flashes, camera leaves him, and optional looks (ink currents, ink accents, boss weather, finisher, ...) |
| Sound | level off/soft/full, output flat/phone/headphones, music and effects 0-100 by 25 |

- System reduced motion turns shake and flashes off and camera shots false (`settings.ts:97-100`), CSS in `still.css:3` and `entrance.css:97`.
- Colour-blind: yellow warnings and patterns; `tests/settings.test.ts:81-128` simulates protan/deutan in OKLab and forbids a copy of `HOSTILE_COLOR`.
- Accessible names, role=meter, live regions, focus ring with a dark halo for snow (`base.css:94-99`), `inert`, focus return, pad navigation.
- World settings lack: key rebinding, music volume, shake, impact.
- Absent: text size, UI scale, language choice, subtitles, number toggle, high contrast (`fontScale|textScale|locale|i18n|subtitle|prefers-contrast|forced-colors` searched). Font sizes are px, so browser font size does not scale them. `scripts/verify/world-pages.mjs:424-452` does test five world pages with text enlarged by 1.2 through script.

### Contrast (calculated here from the tokens, not a repo test)
On ink `8 9 11`: paper 16.0, text-soft (.82) 10.7, text-faint (.64) 6.8, danger 4.7, danger-text 9.6, divine 13.7. Paper on snow-like `#e8eef2` is only 1.06, which is why the text shadow and the shades are not optional. `contrast|WCAG|luminance` has no hit in `tests/` or `scripts/verify/`, so **no automated contrast ratio check exists**.

## 7. Visual identity rules any new UI must follow

1. **Tokens** (`src/styles/base.css:1-21`): ink, paper, danger (vermilion: low health and the second phase), danger-text, divine (gold of the last tier). Comments say "nothing else", but code already uses danger-text for art names, oath costs and alerts, and divine for `.world-milestone` (`world.css:543-545`). Treat the comment as the intent.
2. **Colour has meaning** (`ARCHITECTURE.md:427`): cold cyan = player and souls, hot vermilion = danger, the season owns the rest. Palette `src/render/palette.ts:240-278`: SOUL `#5ff0ff`, HOSTILE `#ff3a1f`, yellow warning `#ffe11f`, GOLD `#ffb52e` for the last tier only; families slash `#dcecff`, pierce `#5b9bff`, crush `#2fd08c`. **TARAE's five element colours (fire red, lightning yellow, poison green...) collide with this on player effects.**
3. `HOSTILE_COLOR` is one shared object; never copy it (`ARCHITECTURE.md:413`).
4. Shape tells the family, amount tells the tier, gold only the fifth, "No outline, ever" (`docs/soul-swords-plan.md:35-40`). Silhouette readable at about 100 px.
5. Nothing brighter than the warning when a blow is about to land; creature moments at most 1.6 s and never in front of him or a red warning (`soul-swords-plan.md:146-157,244-246`). Brush strokes lie beneath every warning (`ARCHITECTURE.md:105`).
6. Effects are hard-edged drawn shapes in 2-3 steps, not soft glow (`docs/rebuild-plan.md:113`). Lit surfaces capped at .96; only emissive glows (`ARCHITECTURE.md:426`).
7. Type: Cormorant Garamond 500 for names and figures, Be Vietnam Pro 400 for text (`src/styles/fonts.css`). Latin and Vietnamese subsets only.
8. Shapes: lozenges, thin rules, brush strokes, paper-cut primary button (`parts.css:80-129`), 24-grid line icons (`src/ui/parts/icons.tsx`, 15 icons). Dong Son ornament, no kanji, no neon outline (`docs/concepts/prompts/swords-common.txt`).
9. World UX contract (`docs/mmorpg/expansion-plan.md:87-133`): centre kept free; one sheet at a time; reuse Button/Choice/Meter/Icon; priority **attack warning > PvP risk > party state > goal > loot** (:117); **no currency bar, gift boxes, chains of edge buttons, red badges or multi-row quest boards in combat; no vital information by colour alone** (:118); loading, empty, missing, sending and lost states (:119); before/after with price before a change (`realm-progression.md:203`).
10. Pull-request gate for UI (`expansion-plan.md:133`): pictures at 320x568, 568x320, 390x844, 844x390, 1100x680, 1440x900 in empty/enough/missing/sending/error, targets >= 44x44, names, focus order, Esc/pad back.
11. Teammates: dim their blades, hide others' numbers (`plan.md:72`; code does it, `worldView.ts:422-444`).

## 8. Sound (pond, live)

- **Everything is synthesised at load; there are no audio files.** `src/audio/sounds.ts` has 44 sounds: 39 effects (slash, heavySlash, cut, crit, brim, crescent, volley, launch, pierce, boom, recall, catch, cleave, kindled, wheel, whirl, lock, dash, dodge, still, hurt, death, ash, bolt, warn, roar, bloom, flurry, frost, soul, gain, merge, wave, clear, gong, triumph, rank, chimes, toggle) and 5 instruments (string, bassString, bell, taiko, rim).
- One cue per event (`cues.ts:96-433`, about 110 events); layers are baked into the sample rather than stacked at run time. Crit, backstab and flank have variants (:110-119).
- About 27 heavy attacks announce themselves (:32) with a swell timed to the blow (`SWELL .55 / duration`, :342); outside the picture louder, x1.7 heavy and .8 light (:36,343).
- Mixer `Soundscape.ts`: master 0/.32/1 (:25), music .75, max 24 voices except vital ones (:37,188), music ducks to .55 while something important sounds (:33-35, from .5 s dodge to 3 s triumph/death), pan offset/13 m capped at .7, limiter -10 dB 12:1 (:355), 3 EQ profiles, 2 s generated hall, music low-pass 340 Hz in slowed time.
- Soul pickups climb a 12-step ladder within .9 s (:41-42,191-195).
- Music: moods calm/fight/boss/hush (`music.ts:8`), heat 0-2 from crowd weight, elites x2, near 7 m (:27-45), five boss themes (`themes.ts:132-245`), extra drums in the second half, phrases per season, live flute.
- Tests `tests/audio.test.ts`: peak .6-.9001, no clicks, under 60 s of samples in total, tuning within 8 cents. `web.mjs:288` first fight above -45 dB, `:3891` every lord has its own theme.
- `docs/STATUS.md:26` admits nobody has judged the feel by ear.
- Absent: footsteps, ambience beds beyond synthesised wind/rain, voice, status-effect sounds, UI clicks other than `toggle`.

## 9. Open world HUD and feedback

HUD `src/ui/World.tsx` (935 lines): status :535-645, boss :648-703 (duel, run boss with hint, Thach Ve; Quy Mon with seals/locks), quick :704-743, note :744-750 (one at a time, 3.5 s or 6 s if refused), vitals :753-793 (health, souls, state word, poise "Tu the"), arsenal :794-833 (dash, two-blade fan, Phi kiem), context buttons :835-844, touch :847-875.

Canvas overlay `src/render/worldView.ts` (2D canvas): names, landmarks, 42x4 px bars for everyone within 23 m (:638-643), "!" / diamond over attackers (:644-649), damage numbers 16 px .56 s, own events within 14 m, max 24 (:336,422-444), "DO"/"PHAN KIEM" on parry.

Gap against the pond:

| Pond has | World |
| --- | --- |
| Shake, hit-stop | none (grep `shake|kick|hitstop|feel` in worldView, worldEffects, WorldApp: 0) |
| Edge arrows | none (grep `beyond|threatsOf|isBeyond` in world render/app/HUD: 0) |
| Lock-on ring | none (grep `lockon|reticle`: 0) |
| Low-health drain and sound | only the HUD bar; drain reacts to death only (`worldView.ts:564`) |
| Crit/counter styles on numbers | none (one style, own hurt red, heal jade) |
| Phase lozenges | none; run bosses are named by step |
| Music | muted: `setVolumes(0, effects)` (`WorldApp.ts:72,87`) and `Soundscape.update` is not fed a world state |
| Attack warning sounds | none; `feedback()` (`WorldApp.ts:166-212`) maps 12 effect types to about 11 sounds, 12 m range, one of each per message |

The protocol `Effect` (`src/world/protocol.ts:61-69`) carries type, amount, family, remote, hurt. **There is no crit field and no status field**, so crit styling needs a protocol change; counter styling can use `family` with the target kind.

Pages: single `Sheet` with stack, focus and scroll restore, busy and refusal states (`WorldSheet.tsx:23-111`); 15 adventure pages (`WorldAdventure.tsx:18-34`) by feature flag.

Classes: `src/world/callings.ts` has sword (120 HP, poise 30), fist (140, 40), seal (105, 24); only sword and fist open (`opened`), behind `classes`, which needs `realm`. **No class-select page** in `src/ui` (grep `calling|classes` in `src/ui`: only an unrelated gate word). `docs/mmorpg/classes.md` lists it as a later wave. No resource orb per class.

## 10. Onboarding and coaching

- **Explain once per run**: about 50 one-line hint calls when a thing first happens (`GameApp.explain` :1704-1708, uses at :1321-1609 and :1824-1830). Cleared at the start of each run (:859), not kept between sessions.
- Practice coach (`src/engine/practice.ts:94-113`), Sandbox with boss pattern drills (`Sandbox.tsx:32-150`, "Tap slash in the final 280 ms before a marked blow"), School with skill tree and presets (`School.tsx:16-99`).
- World: "Chuyen dau" help page (`World.tsx:439-449`), parry lesson at the dummy (`WorldPanels.tsx:69`), step-by-step goal text (`src/world/route.ts:83-175`).
- Behind flags: teaching with 4 forms, tasks, cues and a teacher's demonstration (`src/world/teaching.ts:6-18`, `WorldTeaching.tsx`), realm trials with correction (`WorldRealm.tsx:103-115`), arts drills with "compare two attempts" (`WorldArts.tsx:209-220`), session planner for 10/20/40/60 minutes (`WorldPlan.tsx`).
- No forced tutorial, no coach marks over the HUD.

## 11. Guards and budgets

| Guard | What it holds |
| --- | --- |
| tests: audio, beyond, feel, keys, gamepad, settings, precision-input, third-input, still, practice, meter, camera, entrance; `src/ui/format.test.ts`; `src/ui/touch/stick.test.ts` | logic of each area |
| `tests/world/shell.test.ts:297-335` | world settings are a subset of the pond's; colour channels mixed properly; finger-size controls |
| `scripts/verify/web.mjs` | <= 400 draw calls (:31), fps >= 45 (:3476), any console warning fails, phone sizes, arrows clear of the HUD (:5077-5091), settings and keys (:5328-5473), reduced motion (:3735,5386) |
| `scripts/verify/budgets.mjs:22-25` | title payload < 13,750,000 bytes; draw calls <= 147 High / 105 Low; triangles <= 1,490,000 / 955,000; programs <= 156 |
| `scripts/verify/world-layout.mjs:35-40` | HUD at 4 phone sizes: nothing clipped or covered |
| `scripts/verify/world-pages.mjs:17` | every world page at 20 sizes, large text and reduced motion passes |
| `vite.config.ts:40-53,79` | rules bundle hash from `src/game/replay.ts`; 900 kB chunk warning; strict CSP |

## 12. Constraints for any change

- UI, sound and camera only read the simulation. The 60 Hz pond sim replays from tapes and is judged by the server (`ARCHITECTURE.md:23,249-257,395`). A setting that changes rules must go through the tape (:412). Hit-stop is presentation time, not simulation.
- World truth is the server; `WorldEffects` draws confirmed events only (`src/render/worldEffects.ts:43`). New information in numbers or status needs protocol fields.
- No external assets or connections (CSP). New sound = new recipe in `sounds.ts` inside the 60 s total.
- New HUD permanent panel: `panels.ts`, both layout checks, phone sizes.
- New setting: type, ALLOWED, default, Settings line (`ARCHITECTURE.md:411`), respect reduced motion.
- Vietnamese diacritics in both fonts; world text Vietnamese, pond text English.

## 13. Cheap hooks for TARAE lessons

| Lesson | Hook | Cost/risk |
| --- | --- | --- |
| Heavy impact in the world | pass confirmed own `hit`/`parry`/`death` through `feel.ts` values into the world camera; settings `shake`/`impact` exist | render only; add both lines to `WorldSettings.tsx:12-43`; stop must not delay network state |
| Off-screen danger in the world | `beyond.ts` pure functions + active list in `worldThreats.ts:10-60` | low; add to `panels` avoidance |
| Hear the blow coming | `warn`/`roar` from world wind-ups in `WorldApp.feedback` (:166) with SWELL timing | low |
| World music | feed the composer a scene from area/combat/boss; restore music volume and slider | medium; `update(sim)` takes the pond state |
| Low health in the world | `worldView.ts:564` drain also when `hp/max < .3` | one line plus test |
| Comparison | reuse `describe` and the clone in `WorldWorkshop.tsx:38-41,113-125` for the Forge list; show signed differences with words | low, UI only |
| Boss phases/champion packs | lozenge pattern from `BossBar.tsx` in `World.tsx:648`; elite trait names already in pond bars | low for display |
| Timed event on the route | `.world-track` line and `gateText` seconds; no new widget | low for display; the event is server work |
| Class choice and resource | `Choice` + `ArmsChoice` gives/takes; `SwordGauge` as the resource shape | behind `classes`; keep to one gauge |
| Death lesson | "Felled by / Hurt most by" (`Fallen.tsx:60-65`) in the world death sheet | needs a per-source tally from the server |
| Cooldown seconds | world duel volley already prints seconds (`World.tsx:765`) | low |

Do not take from the genre: colour-coded loot rarity, ground loot labels, five element colours on player effects, corner minimap with icons, dense skill bars, big ornate orbs. Each conflicts with a written rule above or with the four touch slots.

## 14. Where docs and code differ

- `docs/mmorpg/realm-progression.md:3` says levels 1-8 are still used and code is unchanged; realm titles are in code (`World.tsx:598`, `WorldRealm.tsx`), behind `realm`.
- "Nothing else" comments for danger and divine tokens are not strictly followed.
- Radar, rival delta and stance button ignore the token system.
- `docs/mmorpg/expansion-plan.md:133` asks for large text, but sizes are px and there is no text-size setting; only a scripted 1.2x check on five pages.
- `World` builds are described as opt-in in `deploy/world/world.yaml:1`, while the main image workflow already builds with `VITE_WORLD=1`.
- `STATUS.md` says real phones and sound by ear are unverified.
