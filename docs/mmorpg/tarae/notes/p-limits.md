# p-limits: constraints, process and direction of Hồn Kiếm

Repository read at HEAD `ac2364c` (28 Dec 2026), branch `claude/gameplay-video-analysis-cbf569`, equal to `origin/main`. Read-only pass: no test, build or server was run. Anything called "measured" below was measured by the project, not by this pass. All paths are relative to the worktree root.

Labels: LIVE = in the shipped pond game. FLAG = in the code, off for players. PLANNED = in documents only. ABSENT = searched, not found.

---

## 1. What the project is, and where it is heading

- A browser 3D action RPG: one ronin on a lantern pond, flying blades, endless waves (`README.md:3`, `:7` no install, no account, WebGL2). three.js, React, TypeScript, Vite.
- **The whole repository is 6 days old.** First commit `2b49bd4` on 23 Dec 2026, 700 commits, about 233 PRs. So "git log of the last two weeks" is the entire history.
- Three products share one code base:
  1. **Sân hồ (the pond)**, LIVE. The original ranked game.
  2. **Open world** (`?world`, own server with PostgreSQL), LIVE as a small invitation build with the expansion FLAGGED OFF.
  3. **Unreal 5.9 port**, in progress, parity port of the pond.
- Direction, read from the merge order:

| Days | Work |
| --- | --- |
| 23–26 Dec | Pond features: counters, divine weapons, bosses, omens, parry, oaths, duels, daily, leaderboard |
| 26 Dec | Roadmaps F01–F40 (#11–#49), Kiếm Đường local mode (#50–#52) |
| 27 Dec | UE5 port, #53–#228 almost entirely; open world to K3s (#199) |
| 27–28 Dec | Open-world expansion behind flags (#229, #230), account deletion and Google sign-in (#231), classes (#232), fist fighter model (#233) |

- **Newest direction is the open world and classes, not the pond.** Last new pond rule is the wind of autumn, 26 Dec.
- `docs/STATUS.md` (26 Dec) names the next steps for the pond: play on a real phone and tune, listen and mix, new models/rigs/clips/effects per `docs/rebuild-plan.md`.
- `docs/mmorpg/handoff.md:3` names the open-world priority: R0–R1, long-term farming, one consistent interface; leave pond, UE5, other worktrees and the live game alone.

## 2. Decisions the owner has already taken

| Decision | Where |
| --- | --- |
| Character data kept 30 days after account deletion | `docs/mmorpg/handoff.md:9-16` |
| Sign-in provider is Google; the owner creates the client himself | same |
| Real phones and play testers: the owner tests himself | same |
| Off-server backups: the owner sets them up later | same |
| **Load tests are stopped.** Do not run `world-drain.mjs`, `world-load.mjs`, `world-limits.mjs`; E33 waits for permission, E34 waits for E33 | `handoff.md:3`, `:20`, `:53` |
| Turning any world flag on in public is a separate decision, never part of a merge | `handoff.md:80`, `docs/mmorpg/classes.md` (after the phase table) |
| Three classes, approved 28 Dec, replacing "one common path": Võ phu, Kiếm tu, Trận sư | `docs/mmorpg/classes.md` |
| Ronin look A; the ronin first and alone; enemies and bosses "wait until they are asked for" | `docs/rebuild-plan.md` Decisions table and gates |
| Paid generation (Tripo credits) is asked for each time; Blender scripts are free | `docs/rebuild-plan.md` |
| Kiếm Đường is always unranked | `docs/ue5/15-mac-590.md:10`, `docs/feature-backlog.md:33-46` |
| UE keeps camera, ink style, outlines, warning colours, blade trails, hit sounds | `docs/ue5/README.md:152` |
| Four players per world region stays; nothing measured allows more | `docs/mmorpg/expansion-playtest.md` (end of "Quyết định tạm thời"), `deploy/k3s/app.yaml:247` `WORLD_LIMIT "4"` |

Provisional keep / fix / not-yet table per world feature: `docs/mmorpg/expansion-playtest.md:160-184`. "Chưa bật" (not yet): guild war, market, sign-in, eight-player raid.

## 3. Out of scope, stopped or rejected

- Load testing and capacity claims (above). The 12-person playtest T12 has no completed sheet (`docs/mmorpg/playtest.md`, `expansion-playtest.md`).
- Raid 2×4 and guild war 4v4: MISSING (E34), blocked by E33.
- Cross-class PvP: phase 5 of classes, not done.
- Watching replays, boards per season, reserved names: "Left out, and why", `docs/leaderboard-plan.md:133-140`.
- Login streaks, item breaking on failed upgrade, red badges, extra currency bars in the fight: ruled out by `docs/mmorpg/expansion-plan.md` UI and upgrade rules (§ UX and gear).
- Enemy restyling and new bosses for the pond: only when asked for (`docs/rebuild-plan.md`).
- No new skeleton or clips for Kiếm Đường (`docs/sword-school.md:16`).

## 4. Team and working mode

- One owner; three git identities of the same person, plus "Codex" (6 commits). About 190 commit messages carry a Claude co-author line. No `CLAUDE.md` or `AGENTS.md` in the repository, so rules live in docs and tests.
- One PR per slice. A day can hold 50+ merges. Merge commits for slice PRs, squash with a sentence title for large ones ("… (#230)").
- Branch prefixes seen: `feat/`, `perf/`, `next/NN-`, `third/NN-`, `school/pN-`, `ue5/<slice>`, `world/`, `codex/<topic>`, `claude/<topic>`, `integration/`, `release/`. `deploy` is written by CI only.
- Commit style: early `feat(game): …`; now plain English sentences ("Let a fighter with bare hands punch and rush behind the `classes` switch").
- Planning assumption in `docs/mmorpg/plan.md:344` is two programmers and 94–146 person-days; the real pace with agents is far quicker. Use the plan's sizes as relative, not as calendar.
- Pond features took 13–33 minutes each according to `docs/rebuild-plan.md`.

### Unmerged remote branches (local git only; open PRs are not visible from git)

| Branch | Last commit | Ahead / behind main |
| --- | --- | --- |
| `claude/painted-foes` | 25 Dec "foes with a skin" | 9 / 566 |
| `feat/combat-inspector` | 25 Dec | 8 / 579 |
| `feat/frame-portfolio` | 24 Dec | 1 / 616 |
| `codex/mmorpg-realms` | 27 Dec | 30 / 69 (content came in as squash #229) |
| `codex/mmorpg-depth` | 28 Dec | 15 / 8 (squash #230) |
| `codex/world-accounts` | 28 Dec | 3 / 7 (squash #231) |
| `ue5/mac-590-continuation` | 27 Dec | 1 / 10 (squash #228) |
| `deploy` | "Deploy ac2364c…" | CI branch; HEAD is what is live |

`claude/painted-foes` is the only one with unshipped art direction relevant to a darker, richer look for enemies. Look at it before proposing new enemy materials.

## 5. Definition of done

Pieced together from docs, CI and the backlog entry format:

1. Rules in `src/game` with numbers in `src/game/config.ts`; events for view and sound.
2. Unit tests, plus a part in `scripts/verify/web.mjs` with screenshots, no console error, no leaked GPU resource (`web.mjs:1-6`).
3. Bots before and after, 400 runs each, if the feature touches a run (§8).
4. Backlog entry in `docs/feature-backlog.md`: legend, rules with numbers, counterplay, "New to see" (triangles, KB, draw calls), files, balance, faults the bots found, score.
5. World features: per-flag off switch that keeps owned data, exact withdrawal behaviour (`docs/mmorpg/expansion-delivery.md:272-285`).
6. Honest "Not verified" section. Phrase used: "Không báo đạt nếu chưa chạy" (`docs/mmorpg/master-prompt.md` §6).
7. Merge to `main` = live deploy (`docs/DEPLOYMENT.md`); docs-only commits use `[skip ci]`.

### Commands (`package.json`)

| Command | What it guards |
| --- | --- |
| `pnpm typecheck`, `pnpm test` | types, Vitest (docs claim 1,684 tests without DB + 478 world tests; not re-run here) |
| `pnpm assets:check` | `scripts/assets/contract.json`: triangles, draws, height, bones, clip lengths, hash in manifest |
| `pnpm build` | page and `dist/rules.js` |
| `pnpm verify:web [--part X] [--software] [--against <build>]` | real play in Chromium; 54 named parts, `scripts/verify/web.mjs:12` |
| `pnpm verify` | all of the above in order, `scripts/deploy.sh verify()` |
| `pnpm verify:world`, `:restore`, `:balance`, `:builds`, `:years`, `:mobile`… | open world; DB tests need `WORLD_TEST_DB` (e.g. `tests/world/economy.test.ts:39`) and one DB per run |
| `node scripts/verify/school.mjs` | Kiếm Đường |

CI: `.github/workflows/image.yml` (check, then `play` matrix fight/screens/regression, then publish and deploy on main), `world.yml` (world paths only), `ue5-native.yml` (native C++ core on three systems), `board-copy.yml` (nightly). In CI the browser runs in software, so **CI never proves a frame rate**.

## 6. Hard technical constraints

### Simulation
- `TICK = 1/60` (`src/game/config.ts:5`). Arena radius 15 m, spawns 9–14 m (`:7-13`). Player 120 HP, 6.4 m/s, dash 25 m/s for 0.2 s with 0.3 s invulnerable, cooldown 0.85 s, 0.7 s hurt grace (`:50-60`).
- Every file in `src/game` that does maths imports `Math` from `./exact`; no `**`, no `Date`, no `Math.random` (`src/game/exact.ts:1-10`, guarded by `tests/exact.test.ts`).
- Randomness only through the run's `Rng`; same tape gives same run (`tests/determinism.test.ts`, `tests/tape.test.ts`).
- **`replay(tape, seed, mostTicks)` must keep its shape**: the server calls it in old rule versions (`src/game/replay.ts:1-6`). New input buttons mean a tape format question.
- Every rule change makes a new rules version (hash of `dist/rules.js`, `vite.config.ts`, `server/shelf.ts`). The judge replays each claim and compares wave, points, kills, time (`server/judge.ts` `difference`).
- `server/limits.ts` `isPossible`: at most `90*wave+60` kills, `1500*wave+1000` kill points, at least 12 s per wave. **More enemies or richer kills must raise these.** A tape holds at most 3 h.
- Hit-stop and slow motion are view effects or counted ticks; never wall-clock time in rules.
- World: server-authoritative, same 60 Hz, commands with ids, one receipt per reward.

### Fairness rules of a fight
- At most 3 melee wind-ups at once (2 beside the warden), 2 shots, 0.35 s apart (`docs/ARCHITECTURE.md:76-82`).
- Nothing may cover a warning: ink goes under warnings, bright effects thin out (`ARCHITECTURE.md:105-108`, `vfx/clear.ts`); soul swords plan measured ≥99.7 % of warning red left.
- "Warnings are restyled last and least. They are rules of the game" (`docs/rebuild-plan.md`).

### Look
- Cold cyan = player and souls; hot vermilion = danger; season owns the rest (`ARCHITECTURE.md:427`).
- `HOSTILE_COLOR` is one shared `Color` changed in place (`src/render/palette.ts:242-252`); colour-blind yellow `#ffe11f`. Never keep a copy (`ARCHITECTURE.md:413`).
- Lit surfaces capped at 0.96, bloom only above 1 (`ARCHITECTURE.md:423-427`).

### Budgets
| Budget | Number | Guard |
| --- | --- | --- |
| Draw calls, any scene | 400 | `scripts/verify/web.mjs:31`, `:3473` |
| Frame rate with a real GPU | ≥45 fps in the check | `web.mjs:3476` |
| Regression, High pose | ≤147 draws, ≤1.49 M triangles | `scripts/verify/budgets.mjs` |
| Regression, Low sample | ≤105 draws, ≤955 k triangles | same |
| Shader variants | ≤156 | same |
| Title payload | <13.75 MB | same |
| Per model | e.g. ronin 35 k tris / 15 draws, husk 5 k / 3, brute 9 k / 3, warden 24 k / 5, giant 26 k / 12 | `scripts/assets/contract.json` |
| All models | 20 MB "at most" in `docs/rebuild-plan.md:106` | **not enforced; HEAD is 22,518,908 bytes = 21.5 MiB** |

- Regression headroom is small: `docs/web-perf-report.md` gives High 127–132 draws, Low about 94.5. New always-on effects have roughly 10–15 draws to spend.
- Boss and rare models load late (`LATE_MODELS`, 13 names, `src/render/late.ts:10`); class models only when near (`ON_CALL`, `:13`).
- CSP `default-src 'none'`, scripts only from self (`deploy/nginx/security-headers.conf:2`): no CDN, no WASM decoders, no blob URLs.
- Sound: nothing is downloaded; all synthesised (`ARCHITECTURE.md:459-461`).

### Input, access, settings
- Keyboard, gamepad and touch must all work. Touch: stick wherever the left thumb lands, buttons right (`src/ui/touch/TouchControls.tsx`). World targets ≥44×44 px and landscape sizes 568×320 to 932×430 (`docs/mmorpg/expansion-plan.md` UX).
- New ability button = touch slot + gamepad cap + rebindable key + tape bit.
- Reduced motion turns shake, flashes and camera looks off by default (`src/engine/settings.ts` `settingsOf`, `calm`).
- `impact` (off / soft / full, `settings.ts` `ALLOWED`) scales hit-stop only (`src/engine/GameApp.ts:1658-1659`). Heavier hits must respect it, plus `stops`, `slowdown`, `shake`, `flashes`, `rumble`.
- A new setting needs: the type, a line in `ALLOWED`, a default in `settingsOf`, a row in `src/ui/screens/Settings.tsx`. A setting that changes rules must go through the tape.

## 7. Feature flags and how to add one

| Kind | Example | Use |
| --- | --- | --- |
| Server flag per account | `WORLD_FEATURES`, `WORLD_PREVIEW_IDS` | open world only |
| Build flag | `VITE_WORLD=1` | includes the open world in the page |
| URL switch | `?world`, `?school=off`, `?meshopt`, earlier `?look=new` | pilot or way back |
| Setting, default off | radar, inkFlow, weather, focusTarget, patterns, finisher | visual or comfort options in the pond |

World flags in code (`src/world/journey.ts:21-38`, 16 of them): realm, story, routes, gear, jobs, pets, arts, runs, guild, pvp, market, auto, teaching, home, echoes, classes.

To add one:
1. Append the name to `features` in `src/world/journey.ts`. `WorldStore` accepts it from `WORLD_FEATURES` automatically (`server/world/store.ts:131-133`); unknown names are dropped silently.
2. Give its data a default in `unlock()` in the same file. Nearly everything needs `realm`, because `enabled()` asks for `journey.active`, which is `flags.includes('realm')`.
3. Ask `enabled(hero, 'name')` in the rule on the server, not only in the interface.
4. Turning it off must keep what the player owns.
5. Test with and without it (pattern: `tests/world/callings.test.ts:11`).
6. `scripts/world.mjs` turns on `all` locally. **`deploy/k3s/app.yaml` sets no `WORLD_FEATURES`, so everything is off in public.**

The flag names proposed in `docs/mmorpg/expansion-delivery.md:272-285` (realm_view, trade, auction…) were not built under those names. Trust the code list.

The pond has no server flag. A ranked rule is either in for everybody or in an unranked mode (Kiếm Đường, Sandbox, Duels).

## 8. Balance with bots

- Player made of code: `tests/bot.ts`. `Skill = { reaction, awareness }`. Profiles:

| Profile | reaction s | awareness | Where |
| --- | --- | --- | --- |
| Beginner | 0.42 | 0.45 | `tests/skill.test.ts:10` |
| Sensible | 0.26 | 0.80 | `tests/bot.ts:54` `SENSIBLE` |
| Expert | 0.16 | 0.97 | `tests/skill.test.ts:11` |

- CI asserts little and cheaply: `tests/skill.test.ts` 12 runs per profile, beginner median > wave 8, expert > beginner + 5; `tests/balance.test.ts` 10 runs per formation, mean > 15, best/worst < 1.3.
- The real judgement is by hand: 400 runs per profile before and after, written into the backlog. Error about 0.3 wave (`docs/feature-backlog.md:199`). Latest: sensible 20.6, expert 26.7. No wave should end more than about 1 run in 6.
- Levers when a feature adds power: `WAVE_GROWTH = { hp 1.2, full 21, late 1.08, damage 1.14 }` (`src/game/config.ts:1301`), soul prices, `TEMPER` +3 HP and +3 % damage per wave (`:1310`).
- **The bot must learn every new mechanic**, or the numbers mean nothing: see the many special cases in `Bot.decide`.
- World: separate scripts (`world-balance.mjs`, `world-years.mjs`, `world-builds.mjs`, `world-cohort.mjs`). Bot numbers are never merged with human numbers.
- No human balance data exists for any mode (`docs/STATUS.md` "Not verified").

## 9. How features were scored

- Rule: **feel, looks, cost, scope; 5 points each; 20 in all.** Used for pond features 24–26 Dec. The rubric itself is not written down; it is inferred from entries that give the split:

| Entry (line in `docs/feature-backlog.md`) | feel | looks | cost | scope |
| --- | --- | --- | --- | --- |
| :63, :75 (17) | 5 | 4 | 5 | 3 |
| :88, :172, :186 (17) | 5 | 5 | 4 | 3 |
| :200 (16) | 5 | 4 | 4 | 3 |
| :211 (17) | 4 | 5 | 4 | 4 |
| :238 (17) | 5 | 2 | 5 | 5 |
| :259 (17), "four for cost because it is one draw call" | 5 | 5 | 4 | 3 |
| :272 (16), "few for scope, because it is the largest foe so far" | 5 | 5 | inferred | inferred |
| :287 (15), "little to feel … costs nothing at run time, and it was small" | low | – | 5 | 5 |

- Meaning: **cost = run-time cost, high is cheap. Scope = size of the work, high is small.**
- Accepted scores 15–19. Two at 19: `:452`, `:532`. Below about 15 lost: "sandbox with a combat inspector" stood at 11 for many rounds, later built as practice tools under another roadmap.
- Each round names what it beat, so propose several and compare.
- F01–F40, E01–E34 and V01–V06 use P0/P1/P2 or R0–R7 order instead of points. For TARAE ideas aimed at the pond, use the /20 rubric; for world ideas, use an E-style row with dependency, evidence, off switch.

## 10. Nearest things to TARAE, so the planner does not propose what exists

| TARAE | Hồn Kiếm | State |
| --- | --- | --- |
| Champion packs | Elites with one of three traits: Hộ Hồn aegis (shields within 4.8 m), Bạo Hồn volatile (3.2 m, 1.3 s fuse), Ảnh Hồn shade (slips behind). `ELITE` ×2.4 HP, ×1.35 damage, 3 souls (`config.ts:1274-1282`, `src/game/waves.ts:46`, `src/game/enemies/traits.ts`) | LIVE, one trait per elite |
| Five elements | Tương Khắc: three blade families, each undoes some enemies, ×1.25 and a wound (`config.ts:386-420`, `src/game/counters.ts`) | LIVE, three not five |
| Four classes | Three callings, two playable in code (`src/world/callings.ts`) | FLAG `classes` + `realm` |
| Gear with comparison | Workshop, qualities Thô/Tinh/Linh/Huyền by item level (`src/world/workshop.ts:168`), interface in `src/ui/WorldWorkshop.tsx`; how far it compares two items is for the gear mapper | FLAG `gear` |
| Timed route events | Omens from zone 3 (`OMENS_FROM`), daily run, world gate and runs | LIVE / FLAG |
| Two multi-phase bosses | Five lords: warden, rival, dragon, giant, fox (`isLord`) | LIVE |
| Heavy impact | `src/engine/feel.ts` table of shake, kick, stop, crawl; stops at most one per 0.28 s | LIVE |

Details of each belong to the other mappers.

## 11. How research and master prompts were written before

**Research, `docs/mmorpg/kiem-lai-research.md`** (Vietnamese, 85 lines):
title as a question → limits and dates → most important finding first → which sources were read and which not → table "passage | what happens | how it becomes a choice in Hồn Kiếm" → when to do it differently → source / observed / decision table → three tests that the spirit is kept. Proposals with numbers go to separate linked files.

**Earlier master prompt, `docs/mmorpg/master-prompt.md`** (Vietnamese, 84 lines):
role and task → one bold concrete player question the plan must answer → "Chỉ lập kế hoạch", keep file names, no code, no PR → table of code starting points → every item sorted into đã có / cần tách hoặc sửa / cần xây mới with paths → a playable 20-minute example → numbers before and after → architecture → milestones and PR backlog with observable result, files, dependency, effort, risk, test, rollback → first three PRs in detail → thresholds and a test matrix → self-check → first thing to do, the risk it settles, a short demo script.

A TARAE master prompt should keep that skeleton and add timestamps of the video as evidence, "seen / inferred / not visible".

### Language and tone
- Vietnamese: `docs/mmorpg/*`, `docs/ue5/*` (except the parity checklist), `docs/sword-school.md`. English: README, ARCHITECTURE, STATUS, DEPLOYMENT, backlog, pond plans.
- Short plain sentences, numbers, links to code, tables for decisions, no marketing words. States what was not tried. Feature names are Vietnamese with an English meaning, usually from Vietnamese legend.
- The owner wrote in Vietnamese, so plan and master prompt should be Vietnamese with file and symbol names untouched.

## 12. Art and IP rules

- `docs/mmorpg/kiem-lai-research.md:78`: learn emphasis and economy from other works; reuse Hồn Kiếm's own materials, layout, fonts, motion, sound and controls. No frames, quotes, character likeness, music or identifying graphics of the work in the game. **Applies directly to TARAE**: video frames stay in research notes outside the repository.
- `docs/concepts/prompts/common.txt`: original designs only, no gore, no text or logo, Đông Sơn bronze-drum ornament, no kanji or kana, readable from a high three-quarter camera. "Brutal" gore of TARAE is outside this.
- Every asset needs a clear source and rights (`docs/mmorpg/expansion-delivery.md`, "Chuẩn bị ngoài mã nguồn"). README licence section: Apache 2.0 for code, docs, pictures and models; fonts OFL.
- Soul swords plan: "No outline, ever", "At rest it is quiet", gold only for tier V.

## 13. Unreal port, and what a TARAE-like look would mean

- UE 5.9.0. Native C++ core compared with the web tick by tick; interface is the web React layer in a web view on Mac. Mac arm64 Development build: Spring, two waves, lotus choice, Sandbox, Độ Kiếp, picture mode; stops after wave 2 (`docs/ue5/15-mac-590.md`, `README.md`).
- Windows: editor content restores (288 files); **no confirmed UE build, DX12 or gamepad on a PC** (`docs/ue5/11-windows.md:3`). No Android or iOS package.
- `docs/ue5/05-parity-checklist.md:3`: all parity boxes still open. Desktop budget missed on an M4: 432 of 99,859 frames over 100 ms (`15-mac-590.md`).
- Budgets: desktop 1080p60, p95 ≤16.67 ms, ≤1,200 draws, 2 M triangles; mobile 720p30, 350 draws, 350 k triangles.
- The web pinned at `09d97f4` is the reference. Score submission stays off until replay parity.
- A TARAE look (dark natural light, volumetric fog, physical materials, debris) is reachable in UE but **contradicts the parity contract**: the port copies a stylised ink look, fixed camera and warning colours. It also breaks on the web, where surfaces are capped and warnings need a dusky ground.
- Sensible order: finish P0/P1 parity first; then a separate optional look, off by default, with the same rules and the same warning test. Never fold it into U06. On the web, take only light lessons: contrast between the fight and the edge, light that follows danger, weight in hits.

## 14. Where documents and code differ

| Document | Says | Code / HEAD |
| --- | --- | --- |
| `docs/endless-plan.md` | damage ×1.13 per wave | 1.14 (`config.ts:1301`) |
| `docs/STATUS.md` (26 Dec) | 25 models, 19.8 MB; no word on classes | 26 GLB, 21.5 MiB, `vophu.glb` added |
| `docs/rebuild-plan.md:106` | 20 MB at most | exceeded, not enforced |
| `docs/ARCHITECTURE.md` | eleven late models | 13 in `late.ts:10` |
| `docs/mmorpg/implementation-status.md` | written before #232/#233 | classes phase 1–2 are in |
| `docs/mmorpg/realm-progression.md` | one common path | replaced by `classes.md` |
| `docs/mmorpg/expansion-delivery.md` | about 25 proposed flags | 16 flags with other names |
| `docs/feature-backlog.md` intro | what may come next | only finished work is listed |

## 15. Absent (searched)

- Written definition of the /20 rubric (searched `feature-backlog.md` and commit messages).
- `CLAUDE.md`, `AGENTS.md`, contribution guide.
- Open proposals list for the pond after F40.
- Human playtest results of any kind; frame rates on real phones or Windows GPUs.
- Five elements and resistances (searched `element`, `resist`, `ngũ hành` in `src`, `server`, `docs`).
- Rage/mana/stamina-style class resource, talent tree, minimap in `src/game`, `src/world`, `server` (word search only; the class mapper should confirm under Vietnamese names).
- Any mention of TARAE (searched `.md` and `.ts`): none, so this is the first study of it.

## 16. Cheap places for a lesson to attach

1. `src/engine/feel.ts` (`Feel`: shake, kick, stop, weight, crawl; `HEFT` per enemy) + setting `impact`: weight of hits, no rule change, no new version of the board.
2. `src/game/waves.ts` `TRAITS` + `src/game/enemies/traits.ts`: a pack rule or a second trait for elites. Rule change: tape stays, rules version changes, bots needed.
3. `src/game/config.ts` `OMENS` / `OMENS_FROM`: a timed event inside a zone fits as an omen.
4. `src/game/enemies/director.ts`: attack rhythm of groups, within 3 wind-ups.
5. `src/world/callings.ts` with phase 3 and 4 of `docs/mmorpg/classes.md`: class identity and a resource per class, already approved and unfinished. Best fit for the four-class lesson.
6. `src/ui/WorldWorkshop.tsx`: clearer comparison of two items, no balance risk.
7. `src/engine/settings.ts`: any look experiment starts as a default-off setting.
8. Kiếm Đường (`docs/sword-school.md`): unranked place to try new combat without touching the ranked board.
9. `src/render/late.ts`: new models cost nothing on the first visit if listed there.
