# Feature backlog

What was added after the first release, newest first, and what may come next.

## Done

### Third roadmap · F21–F40

| Priority | Features |
| --- | --- |
| P0 | F36 frame profiler, F37 benchmark, F21 action timeline, F31 save vault, F32 indexed rewind, F22 threat radar, F26 adaptive targets |
| P1 | F27 reflection reuse, F28 scenery detail, F23 chain counter, F24 decoy, F29 flowing ink, F33 skill seals, F34 Rush variants, F38 replay analysis |
| P2 | F25 stance switch, F30 boss weather, F39 personal ghost, F40 challenge codes, F35 seasonal expedition |

The input fixes preserve held slash through formation changes and preserve queued dash aim during cooldown and replay. Rehearsal rebuilds the damage ledger. A damaged local checkpoint can fall back to the previous generation. See [Playtest](playtest.md).

### Second roadmap · F01–F20

IDs below are local to this round. [Playtest](playtest.md) covers switches and local saves.

| Priority | Change | Verification |
| --- | --- | --- |
| P0 · #11–12 | F16 async GPU timing, F17 render budgets, F18 context and restart soak | GPU benchmark, regression CI |
| P0 · #13–14 | F01 tick-ordered combat feedback, F02 priority warnings, F11 IndexedDB migration | Combat clock, threat capacity, journal reload |
| P0 · #15–16 | F06 mirror cell culling, F19 replay divergence inspector | Fixed High samples, seeded tape tests |
| P1 · #17–18 | F03 precise inputs, F04 HUD-aware framing, F07 optional stage shadow cache | Fight and Picture settings |
| P1 · #19–20 | F08 distant pose scheduling, F10 sparse particle compaction, F13 encounter loading | Animation, ring and asset tests |
| P1 · #21 | F12 loadout library and F14 profile V2 | Sandbox and title settings |
| P2 · #22–23 | F05 death rehearsal and F09 optional ice lookup | Recorded defeat and winter soak |
| P2 · #24–25 | F15 ten-gate Boss Rush and F20 weekly recap | Sandbox and title settings |


### Combat, rendering and progression roadmap

See [playtest instructions](playtest.md) for the controls and [performance notes](web-perf-report.md) for the asset tradeoffs.

| Release | Scope | Where to verify |
| --- | --- | --- |
| P0 · #5 | F16 frame and GPU measurements, F17 startup scheduling and marks, F18 visual and context recovery tests | Sandbox → Benchmark, browser performance timeline and regression job |
| P0 · #6 | F01 parry coach, F06 stone shadow cells, F11 profile backups | Sandbox, Medium or Low, title settings |
| P1 · #7 | F02 dash direction lock, F03 camera focus, F04 impact controls and sound cue timing, F09 patterned warnings | Sandbox and Fight settings |
| P1 · #8 | F07 adaptive reflection budget, F08 optional Meshopt and offline KTX2 trial | Adaptive Medium, `?meshopt` and `scripts/assets/texture-trial.py` |
| P1 · #9 | F12 run journal, F13 cosmetic mastery, F19 replay timeline | Title settings after a normal run |
| P2 · #10 | F05 Warden drills, F10 ink finisher, F14 build codex, F15 offline checkpoints, F20 weekly goals | Sandbox, Picture and title settings |

Offline runs, practice and replays never grant ranked results. Weekly progress and mastery are local. The optional mastery silks in #10 use the seals from #9.

### Sandbox and listening profiles

- The sword icon on the title opens [Sandbox](playtest.md). It uses a fixed seed and keeps training separate from the book and competitive runs.
- Picture settings can add a finer stroke along the katana tip and folded crests on elite enemies. Sound settings include phone and headphone equalization. Both start with the original presentation.

### 2026-12-26: Thu Phong, the wind of autumn

- After winter, autumn has a law of its own as well. Every six to nine seconds a gust rises. For 1.4 seconds only the leaves run ahead of it, in a front that comes in from where the wind does, and then it blows for 3.4.
- It takes sides with whoever has it at his back: a dash goes a third further, whoever is struck flies up to 70 % further (and a third less far against it), and everybody walks a fifth faster or slower. Umbrellas are carried off two metres a second, husks not half as fast, brutes hardly at all. It hurts nobody.
- *Lốc Lá*: behind each gust a whirl of leaves stays on the pond for up to twelve seconds, two at most. It lifts whoever is light and gets into it. A cut or a dash sends it off that way at nine metres a second: it strikes and lifts everybody on its way, puts out fire in the air, and runs further with the wind.
- The air stands still between waves, in the flood of the dragon, in the maze of the fox, under the clouds of an ordeal and before the soldiers of the night, for whoever moves there is seen.
- New to see: 1,500 leaves over the stone and pale threads of wind, trees and scarf that bend with it, and funnels of leaves and dust that light up once he has sent them off. No new model: the leaves are those of the maples. The wind can be heard to swell.
- Rules in `src/game/wind.ts`, numbers in `WIND` (`src/game/config.ts`), views in `src/render/world/gale.ts`, `src/render/actors/whirls.ts` and `src/render/vfx/wind.ts`, tests in `tests/wind.test.ts`, pictures from `pnpm verify:web --part wind`.
- Over 400 bot runs each, the sensible one comes to wave 20.6 on average (21.1 without), the expert to 26.7 (26.3). The wave that ends most runs of the sensible one, the eighteenth, ends 15 % of them.
- The bots found one mistake: who changed the season while time stood still kept the wind of autumn. Now it goes with its season at once.
- Chosen with 17 of 20 points: full marks for feel and for cost, four for looks, three for scope.

### 2026-12-25: Băng Hồ, the frozen pond

- Until now winter was something to look at. Now its ice is part of the fight: whatever is pushed slides nearly twice as far on it, and a dash carries him on a little.
- Every blow that shakes the ground breaks a hole: his breakers, the slam of a brute, the spear of a lord, and a foe that he has thrown into the air with a rising cut. Foes who stand there go in up to their thighs, are not thrown about any more, and hardly get on, so a hole between him and a crowd is a trap.
- *Băng Phong*: after three seconds the hole freezes over from its rim inwards, and whoever is still in it is sealed in for 2.6 seconds (brutes and elites 1.6). Blows go a third deeper meanwhile. If one of them falls it bursts, and its splinters strike everybody within two metres, who may burst in turn.
- *Hàn Băng*: he can stand in a hole as well as they, but then the ice has him by the feet for a second. The rim turns red while he stands inside it, a dash tears him loose, and nobody is hurt by it.
- Lords, stone gates, wisps and water ghosts are not held. There is no ice round the giant, in the flood of the dragon, in the maze of the fox and under the clouds of an ordeal.
- New to see: clear black ice with long cracks where no snow lies, open water with a torn white rim, slabs that are thrown up and then float (Blender, `scripts/blender/models/ice.py`, 976 triangles, 40 KB), crystals round whoever is caught, and splinters. Scars in the ice are gone with it. Known sounds at other pitches.
- Rules in `src/game/ice.ts`, numbers in `ICE` (`src/game/config.ts`), views in `src/render/world/water.ts`, `src/render/actors/ice.ts` and `src/render/vfx/ice.ts`, tests in `tests/ice.test.ts`, pictures from `pnpm verify:web --part ice`.
- Balance, 400 runs each: sensible play now ends in wave 21.0 on average (21.3 before), expert play in wave 26.3 (26.9 before), and no wave ends more than 16 % of the runs.
- Chosen with 17 of 20 points: full marks for feel and for cost, four for looks, three for scope.

### 2026-12-25: Âm Binh Quá Lộ, the soldiers of the night

- An old belief: at night the armies of the dead go their way, and whoever meets them had better stand aside and keep still. In the third wave of every zone from the eighth wave on, five seconds after it has begun, a column of ghosts comes out of the mist and marches straight across the pond, over the dais, from the upper left in one zone and from the upper right in the next.
- They tread on whoever is in their way, friend and foe, and throw them to the side. So a crowd lured into their path is worth more than a slash.
- *Chiêng Gọi Hồn*: a gong goes before them. The mallet is raised for a good second while a ring closes round him. When it sounds, everything holds its breath, his foes and all their warnings too, and every head turns to him, the hats glowing red. Whoever walks, dashes or slashes now has given himself away: three spears come down one after the other, each under a red ring, on whoever stands there. Whoever keeps still for a second and a quarter is left alone, and his sword intent grows.
- His flying blades may go on all the while, as the dead take them for birds. So the gong is also a chance: a volley at foes who cannot move.
- *Âm Tướng Bái*: if he has not stirred once, the general on his horse bows as he passes, and the sword intent grows by twice as much again.
- New to see: the soldiers (Blender, 16,184 triangles, 458 KB, `scripts/blender/models/army.py`) with round hats, rattan shields, spears, five-coloured festival flags, square within square, a gong on a pole between two bearers, and a general in armour on a horse with bells. Eleven draw calls for all of them. The camera goes lower while they are there. Known sounds at other pitches.
- Rules in `src/game/army.ts`, numbers in `ARMY` (`src/game/config.ts`), views in `src/render/actors/army.ts` and `src/render/vfx/army.ts`, tests in `tests/army.test.ts`, pictures from `pnpm verify:web --part army`. Their model comes after the title, as do all who are met later, and nothing is compiled during a fight.
- Balance, 400 runs each: sensible play now ends in wave 21.3 on average (21.7 before), expert play in wave 26.9 (28.1 before), and no wave ends more than 16 % of the runs.
- Mended on the way: when bamboo, a pole or a spear felled him, the rest of that tick still ran, so a soul could give him health although he was dead, and his blades stayed where they were instead of coming to stand round him.
- Chosen with 17 of 20 points: full marks for feel and for looks, four for cost, three for scope. It takes the place of the idea of a night parade of a hundred ghosts.

### 2026-12-25: a title that does not wait for everybody

- The toad, the spider, Tâm Ma, the gate, the warden, the dragon, the giant, the fox, the crane and the boat of the dead, almost a third of the download, come while he looks at the title or fights the first waves. On a line of 10 Mbit/s the title stands after 10 seconds instead of 14, three loads each of both builds side by side on a busy machine, before the fox was one of them.
- They are made and their shaders compiled only while nobody is about, so the fight does not stutter for it.
- If a fight asks for one of them before it is there, it stands still and says so. Nothing in it is lost: the simulation knows nothing of downloads, and the tape stays true. If the line breaks, the game tries again by itself.
- `src/render/late.ts`, tests in `tests/late.test.ts`, pictures from `pnpm verify:web --part late`, which cuts the line first.

### 2026-12-25: keys of his own

- He may choose the key for everything he does in a fight, on the page of settings: press the one on the list, then the one he would rather have. If that is in use, the two change places, so nothing is ever left without a key. Second keys such as the arrows and Shift stay where they are until he needs them for something else.
- Pause, sound, picture, seasons and what the browser needs cannot be taken. Escape while choosing keeps the old key.
- The hints in the fight, the lists of controls and the keys that move a picture all follow, and where the browser tells what is written on the keyboard, keys are called by that: on a French one, Z and not W.
- Heavy blows are felt on a phone as well, where the browser can do it, and vibration can be switched off.
- The map from keys to actions is in `src/engine/keys.ts`, plain functions, with tests in `tests/keys.test.ts`, pictures from `pnpm verify:web --part keys`.

### 2026-12-25: settings that are kept

- One page for all that can be set, over the title and over the pause: auto-slash, whether heavy hits stop time, quality, shake of the camera, whether it may leave him, flashes, and the volume of everything, of the music, and of blades, foes and signals. A change is seen and heard at once.
- **Warnings in yellow** for whoever cannot tell red from green: strips, rings, arrows, bolts and the low health of the HUD. A test compares both colours with the ground of every season as such eyes see it.
- Only what he has touched is kept. Everything else goes on following the device and the system: a request for less motion means no shake, no flashes and a camera that stays with him, until he says otherwise. Shake and slow motion can now be had one without the other.
- In a run that waits, auto-slash is passed on as if he had pressed the key, so the tape of the run stays true and the leaderboard still plays it again.
- `src/engine/settings.ts` holds the record (`hon-kiem.settings`), which has a version and survives storage that is blocked or full of nonsense. `GameApp.applySettings` hands everything on. Tests in `tests/settings.test.ts`, pictures from `pnpm verify:web --part settings`.

### 2026-12-25: Nhật Luyện, the trial of the day

- Once a day there is one run that is the same for everybody: same season, same omen over every wave, same arms, same foes at the same places. It can be taken as often as he likes until midnight in Greenwich, and his best counts.
- A third board beside those for all time and for the week, with the boards of the last 30 days to leaf through.
- The seed says all of it: its upper half marks a trial, its lower half gives season, omen and arms, so the tape needs nothing new and the server plays a trial again like any other run (`src/game/daily.ts`). The server hands the seed out with the ticket. All sixty mixtures of season, omen and arms come up once before the first returns.
- A run belongs to the day of its ticket, even if it ends after midnight. Trials stay off the other boards and leave his best run alone, because everybody can practise them.
- Balance: over all sixty mixtures the sensible bot falls in wave 21.1 on average and wave 20 in the middle, against 21.8 and 22 in a usual run.
- Tests in `tests/daily.test.ts`, `tests/board.test.ts` and `tests/ladder.test.ts`, pictures from `pnpm verify:web --part daily`.

### 2026-12-25: Khai Phong, other ways to begin

- The marks he wins in duels now open something: four more ways to begin a run, chosen on the title. *Độc Nguyệt*, one moon sabre of the second tier for a little health; *Cô Sơn*, a single mountain breaker and more health; *Tam Tài*, a blade of every family for a little health; *Vô Kiếm*, no blade at all, but ten thousand swords that can be called at once. What each gives and takes stands beside it, and whoever has not won enough marks sees how many are missing.
- Each is another way to play and not a better one. 80 bot runs each, by the wave in the middle: 22 with the usual arms, 22 with the lone moon and with the lone mountain, 20 with every family, 20 with empty hands. With 30 less health instead of 15 the three families fell to wave 19, so that was too much.
- The choice goes into the tape, so such runs count on the leaderboard.
- `ARMS` in `src/game/config.ts`, `src/engine/arms.ts` for what is open, tests in `tests/arms.test.ts`, pictures from `pnpm verify:web --part arms`.

### 2026-12-25: Vi Công, a siege that takes turns

- Shots come one after the other: at most two are in the making at once, bolts and umbrellas together, and they set out at least 0.35 s apart. So each of them can be cut, turned or stepped round, however many lanterns there are.
- While a brute or a husk keeps him busy from the front, up to two other husks go round him and strike from behind. If he turns to them, others go. Nobody waits longer than a second and a half for his back, and one alone still comes straight at him.
- Whoever strikes from outside the picture is announced by *Sát Khí*.
- Who may strike next is decided in `src/game/enemies/director.ts`, tests in `tests/director.test.ts`, and the bots count shots on every tick now. Balance: over 100 runs with the same seeds the sensible bot falls in wave 21.7 on average instead of 21.3, and in wave 22 in the middle as before; the expert, over 60 runs, in 27.5. Pictures from `pnpm verify:web --part siege`.

### 2026-12-25: quality that follows the pixels

- How finely edges are smoothed now depends on how small the pixels are: four samples on ordinary screens, two on fine ones, where nobody can tell the difference. On High at twice the pixels a frame takes 14 to 29 % less time, depending on the scene, measured twice beside the build before.
- When frames take too long, the game gives things up in an order: first the samples, then part of the mirror in the pond, the resolution of the picture last. The first two wait for a moment when nobody is about, because they cost a hitch. If none of it helps, it takes everything back.
- A paused run draws fifteen pictures a second instead of sixty, so a laptop on the table keeps cool. Menus answer as fast as ever.
- `src/render/quality.ts`, tests in `tests/quality.test.ts`. `pnpm verify:web --part sharp --against <build>` draws the same moments with two builds, one after the other, and compares pictures and times.

### 2026-12-25: Sát Khí, what comes from beyond the edge

- Whoever winds up a blow where he cannot see it gets an arrowhead at the edge of the picture. It fills up from the barbs to the point, grows meanwhile, and blazes in the moment the blow falls. What has been thrown or spat keeps its arrow until it can be seen itself. At most five at once, those who strike first before all others.
- The last three of a wave, or of a duel, have one as well: small, pale and without any hurry, so nobody has to look for them.
- It counts as out of the picture as well if somebody stands under a panel or under a thumb, which on a phone is half of the pond. The arrows themselves keep clear of everything that lies over the picture, and make room for each other.
- A heavy blow from out of sight sounds louder than one he can see, and the light ones, which are silent otherwise, can be heard. A note tells of it once in a run.
- One more draw call while there is an arrow, none otherwise. No change to the rules, no new model, no new sound. Not in pictures, and not while the camera is with a boss. In the maze of the nine-tailed fox nobody has one, because it would tell which of them is real.
- In `src/render/beyond.ts` and `src/render/vfx/beyond.ts`, tests in `tests/beyond.test.ts`, pictures from `pnpm verify:web --part beyond`, on a wide screen and on a phone held either way.

### 2026-12-25: Tam Linh, nine swords in ink and the three spirits in them

- Steps 3 to 6 in [soul-swords-plan.md](soul-swords-plan.md). The other eight flying weapons have shapes of their own: moon sabres that grow wings and feathers, thunder swords guarded by a dragon, with a storm in the split steel, iron slabs on the shell of a turtle that split open.
- Whatever they do is a stroke of the brush. A sabre sweeps a broad one and sheds feathers, a slender sword draws a line, a slab falls as a column of ink and throws up a crown of stone. On the way home they leave dry hairs, the wheel is a ring of calligraphy, and two that become one wind up in ink.
- When a blade comes to the fifth tier its creature rises behind the ronin and goes into it: the Lạc bird, the river dragon or the turtle with a mountain on its back. With each power of that blade it is there again for a moment.
- The great sword of *Vạn Kiếm Quy Tông* is black steel with all three on its guard, and comes down in ink.
- The signs on the screen are nine instead of three, drawn from the models. In the book the stroke or the creature of a blade stands behind it.
- Red warnings are easier to see than before, on snow as well: strokes and light cover about half as much of a foe who is about to strike.
- Only the picture: rules, runs and the leaderboard are untouched. New in `src/render/vfx/` are `pens.ts`, `sweeps.ts`, `stamps.ts`, `spirits.ts` and `pages.ts`, in `scripts/assets/` there is `glyphs.mjs`. No new sounds, no credits.

### 2026-12-25: Độ Kiếp, the ordeal

- Whoever rises to a new rank is tried by heaven for it, as in the tales of those who seek to become immortal. Once the last foe of the wave has fallen, the clouds wind up over the pond, and lightning comes down on him: three bolts for the first rank, one more for every rank after that, nine at most. Every rank with a name of its own is tried for, and beyond those one in three.
- The circle that shows where a bolt comes down goes after him until shortly before. From the second rank on others fall beside it. The last bolt is a great one, far too wide to walk away from.
- He can dash clear. Or he slashes as it falls: *Dẫn Lôi*, he holds the sword up to heaven with both hands, and the bolt runs down the steel into his flying blades. That is *Lôi Kiếm*: their next four blows, eight for the great one, let lightning leap from whoever they strike to two others. The thunder rain, an omen since long ago, can be caught in the same way.
- Heaven wants to see him stronger, not dead. It leaves him his last breath, and gives back three quarters of what it has taken. Whoever is not touched once is tempered as if he had survived another wave. The next wave and the lotuses wait until it is over.
- New to see: a whirl of clouds with a dark eye. The pond wells up over the stones and mirrors it, so that he stands in the middle of the sky. On the lowest quality, where there is no mirror, the water draws the whirl itself. A clip for the ronin, his thirtieth: the sword goes up, the blow drives him into his knees, and he sweeps it down to his side. Arcs that run from the sword into every blade and keep crackling there, a ring over his head that closes as the bolt comes. Known sounds at other pitches.
- Rules in `src/game/ordeal.ts` and `src/game/bolts.ts`, numbers in `ORDEAL` and `LEVIN` (`src/game/config.ts`), sky in `src/render/world/sky.ts`, light in `src/render/vfx/lightning.ts`, tests in `tests/ordeal.test.ts`, pictures from `pnpm verify:web --part ordeal`.
- The first set of rules punished him for rising: every ordeal cost a sensible player a fifth of his health, and a run ended almost two waves earlier. So heaven gives back most of it now, and comes less often late in a run, where an expert had to go through twelve of them.
- Balance, 400 runs each: sensible play ends in wave 21.7 on average (21.4 before), expert play in wave 28.1 (27.5 before), and no wave ends more than one run in six
- Chosen with 17 of 20 points: full marks for feel and for looks, four for cost, three for scope.

### 2026-12-25: Cửu Vĩ Hồ, the nine-tailed fox

- A fifth lord. After the warden the other four come in an order that the seed of a run decides, so she may be met in wave 10 or not before wave 25.
- Every tail is a ninth of her life, and goes out with it. A soul hangs on each.
- She is the quickest of the five. She springs two times in a row, three times in the second half, brings her tails down over her head, three or five strips one after the other, sends the fires of her tails after him, and leaps aside when his swords come for her.
- *Mê Hồn*, the maze of lost souls: she goes into the mist, and where it clears she sits round the dais three times over, five times in the second half. The pond wells up over the stones, stands perfectly still, and mirrors only one of them. He has a little more than three seconds to look. Steel finds the fox: a tail goes out, whatever was left on it, she reels, and One Flash can follow. Steel on a shadow makes it burst. Whoever is still there after that leaps at him, one after the other.
- Her soul serves him like that of the others: *Cửu Hỏa*, nine fires, one after each foe around him.
- New to see: the fox (Blender, 21,990 triangles, 1.2 MB, 17 clips, `scripts/blender/models/fox.py`), white with the red strokes of a festival mask. Her tails move by themselves, link by link on springs, and grow to more than four times their length when they strike. She waves them behind her like a peacock when she comes. On the lowest quality, where there is no mirror, her likeness is drawn on the water, so nobody has to guess. A theme of her own, a dance that limps. Known sounds at other pitches. A page in the book, and a duel.
- Rules in `src/game/enemies/fox.ts` and `src/game/maze.ts`, numbers in `FOX` (`src/game/config.ts`), views in `src/render/actors/fox.ts`, `tails.ts`, `likeness.ts` and `src/render/vfx/fox.ts`, tests in `tests/fox.test.ts`, pictures from `pnpm verify:web --part fox`.
- The first set of numbers looked right on average and was wrong all the same: a run ended in the same wave as before, but she felled 4 % of the sensible players in wave 20, and the other three between 12 and 31 %. So she springs more often now, rests less, lasts longer and hits harder: 20 % against 15 to 25 %.
- Balance, 400 runs each: a sensible player ends in wave 21 (21.4 on average, 21.7 before her), an expert in wave 27 (27.5 on average, 27.2 before).
- Found on the way: three shaders for shadows were only made when the first foes rose. Now every one of them is made while the game loads (`castOnce` in `src/render/post.ts`).
- Chosen with 17 of 20 points: full marks for feel and for looks, four for cost, three for scope.

### 2026-12-25: Nhện Tinh, the silk spider

- From wave 7 on, in the second and third wave of a zone. She comes down from the sky on a thread, keeps six metres away and walks round him, and hangs up to two webs between the two of them.
- *Thiên La*, the net of heaven: thunder swords stick in it, two at most, and work themselves loose after five and a half seconds, and whoever stands behind it is out of their reach. A third one tears it. So does every blade of his that cuts: his slash, a moon sabre in flight, a crescent, the wheel, a moon, a ridge, One Flash.
- When he cuts a web by hand, whatever was stuck in it flies at her, twice as hard as it was thrown. So a web full of swords is a chance, not only a nuisance.
- Walking into one tears it too, but the silk clings to him for a second, he gets on at less than half his pace, and she leaps at once, with a red ring where she will land. A dash goes through clean.
- A foe he sends flying into a web hangs there and reels.
- Mountain breakers fly over it and crack her shell. That makes the third family worth having in the middle of a zone, where there was little stone before.
- New to see: a spider in black lacquer over red with bronze rings on her needles, and on her back the white mask of a warrior woman from the *tuồng* stage, eyes and all, so that she always looks at him (Blender, 9,834 triangles, 457 KB, 11 clips, legs set by inverse kinematics, `scripts/blender/models/spider.py`). The webs are drawn by a shader: threads that stay thin, dew that glints, a shadow on the stone, a dent where a sword hangs in it, and two halves that fly apart where it was cut. Known sounds at other pitches. A page in the book, a duel against three of them.
- Rules in `src/game/webs.ts` and `src/game/enemies/spider.ts`, numbers in `SPIDER` (`src/game/config.ts`), views in `src/render/vfx/webs.ts`, tests in `tests/spider.test.ts`, pictures from `pnpm verify:web --part spiders`. The leap of toad and spider is now one piece of code, `src/game/enemies/pounce.ts`.
- The list in the book of souls was too long for low screens with a twelfth foe, so it is set tighter there.
- Balance, 400 runs each: sensible play ends in wave 21.7 on average (21.4 before), expert play in wave 27.2 (27.3 before). The error of the measurement is about 0.3, so the spider makes a run neither easier nor harder.
- Chosen with 16 of 20 points: all of them for feel, four each for looks and cost, three for scope.

### 2026-12-25: Vong Thuyền, the boat of the dead

- In the first wave of every zone from the sixth wave on, six seconds after it has begun, a boat gathers out of the mist and goes round behind the dais. It stops for nobody, pushes aside whoever stands in its way, and thins into mist again half a minute later. From which side it comes changes from zone to zone.
- Five lanterns hang on the side that looks at the dais, with two to five souls in each. One stroke of the katana cuts down one, the closest. Flying blades, crescents, the wheel and a ride cut them too, and One Flash takes whatever hangs along its way. With nobody in reach a slash goes for a lantern.
- The ferryman does not let go of them easily. Whoever comes near him gets a red ring under his feet, and a second later his pole comes up there. He stops once he has nothing left to lose.
- *Siêu Độ*: with the fifth lantern gone he bows, and gives back 15 % of the ronin's life. So the boat asks a question in the middle of a wave: stay with the crowd, or go for the souls before they are out of reach.
- New to see: the boat (Blender, 18,561 triangles, 608 KB, `scripts/blender/models/ferry.py`) after those on the bronze drums of Đông Sơn, with the head of a bird at the bow, tail feathers at the stern, bands of circles along its side and a drum on deck; and a ferryman in a robe with nobody in it, under a crown of feathers. The souls are what lights the lanterns, and every one of them lights its own part of the boat, which goes dark when it falls. It breaks its way through the ice in winter. Known sounds at other pitches.
- Rules in `src/game/ferry.ts`, numbers in `FERRY` (`src/game/config.ts`), views in `src/render/actors/ferry.ts` and `src/render/vfx/ferry.ts`, tests in `tests/ferry.test.ts`, pictures from `pnpm verify:web --part ferry`. Nothing is compiled or loaded late.
- Balance, 400 runs each: sensible play ends in wave 21.4 on average (21.5 before), expert play in wave 27.3 (27.4 before). Both differences lie within the noise, so the boat makes a run neither easier nor harder.
- Chosen with 17 of 20 points: full marks for looks, four each for feel, cost and scope.

### 2026-12-25: Mặc Long, the first sword that writes in ink

- The second step in [soul-swords-plan.md](soul-swords-plan.md), on one weapon: *Tử Điện*, the thunder sword of the third and fourth tier. The other eight keep their looks until it is decided whether they follow.
- A new weapon. The head of a dragon in green bronze guards it, cast in the round, with antlers, fangs and eyes that glow. The steel is split, and a bolt runs in the cleft that never looks the same twice and beats faster in flight. Two short swords of light attend it and point where it does.
- At rest thin strokes of a brush wind round it, one for every tier. When he takes aim they run up into the point, and out of that breaks a river dragon in ink, with its jaws wide open. It bites the first in its way: a moment before the blow it waits at his skin, the blow snaps its jaws shut, lightning branches over his body and ink flies out behind him, while the sword goes on. Those behind him are struck by lightning alone. Where the point goes into the stone, the lightning runs on through it, and the way home is written with a dry brush.
- None of it hides a foe who is about to strike. Strokes before him give way, all of them lie beneath the red warnings, and as long as a blow is about to reach the ronin no stroke of ink is brighter than the warning.
- The strokes of Tâm Ma are soot and no dragon, for his swords strike in the instant they leave him.
- Only the picture: rules, runs and the leaderboard are untouched. The strokes are in `src/render/vfx/` (`brush.ts`, `strokes.ts`, `inks.ts`, `coils.ts`, `thrusts.ts`, `bites.ts`, `clear.ts`), the bolt in `src/render/actors/storm.ts`, the mould of the head in `scripts/blender/lib/sculpt.py` and `heads.py`, tests in `tests/ink.test.ts`. No new sounds.

### 2026-12-25: Kiếm Quang, light and room for the flying weapons

- The first of six steps in [soul-swords-plan.md](soul-swords-plan.md), on the models there are. At rest the blades are metal, no longer signs of light: steel mirrors a night sky and flashes when it turns, bronze and iron stay dark. The outline only burns in flight.
- Light tells the family: moon silver, thunder blue, jade. Gold is kept for the fifth tier. How bright it is still tells the tier.
- The fan opens wider, is drawn a fifth larger and never stands edge-on to the camera. Less than 4 % of the blades are hidden by others, where it was up to 32 %. A wash of ink lies behind it instead of the drum, which now only shows when it flares.
- A blade at rest that covers an enemy who is about to strike can be seen through.
- Only the picture: rules, runs and the leaderboard are untouched. Where a blade is shown is decided in `src/render/stage.ts`, tests in `tests/stage.test.ts`.

### 2026-12-25: kills that land

- Until now only a gate and a lord stopped time when they fell; everybody else went like smoke. Now whoever falls by his own hand is felt in the hand: time stands still for 47 to 88 thousandths of a second and the view is pushed the way the blow went, more for a stone brute or an elite than for a lantern. What his flying blades fell further off is only seen, unless it is heavy.
- Three who fall within a quarter of a second are one great blow.
- The last of a wave gets a moment of its own: time crawls at a third of its pace, the view goes a little way to where it fell, and a ring runs out from there. After a second all is as before.
- In a busy fight a stop is still rationed, one in 0.28 seconds, but now a kill outweighs the critical blow that brought it.
- Whoever asks the system for less motion gets neither the slow motion nor the look aside.
- What every event does to camera and clock was scattered over 270 lines of `GameApp`. Now it is one table, a plain function of the event, in `src/engine/feel.ts`. No change to the rules, and the clock of the simulation still goes in whole ticks. Tests in `tests/feel.test.ts` and `tests/camera.test.ts`, a picture from `pnpm verify:web --part kills`.
- Chosen with 17 of 20 points, first of the open proposals: full marks for feel, cost and scope, few for looks.

### 2026-12-25: Chiến Khúc, music that follows the fight

- Every lord has a theme of his own. The warden marches, stone on stone, with a low bell for a tune. The reflection is a duel for one string: each phrase is answered by the same one upside down, first when it is over and later while it still sounds. The dragon comes in waves of three and three and two, with a flute high above the water. The giant takes two steps, rattles its bones and cries. All of them press on once half the lord's strength is gone.
- In every other wave the music listens to how many are about, how close they are, who among them is an elite, and how high his fervor burns. A few foes get a drum now and then, a crowd drives the drums and the bass, and when he is surrounded the string strikes every note twice. It heats up with the next bar and cools down only after a while.
- While a lord waits on his knees there is nothing but a heart that beats and one long breath. When he falls, the flute brings the tune home. When the ronin falls, it laments.
- With little life left he hears his own pulse, and the music only from far away. It also steps aside for a moment when a warning, a bell or a roar matters more.
- New: a bamboo flute, *sáo trúc*, blown while it sounds, because what makes it a flute lies between the notes. It slides into a pitch, swells, and begins to tremble when it is held. Nothing is downloaded for it, and the sounds take half the memory they took.
- The tunes and themes are in `src/audio/themes.ts`, who plays what and when in `music.ts`, the flute in `flute.ts`, tests in `tests/audio.test.ts`, and `pnpm verify:web --part music` listens to the running game. No change to the rules.
- Chosen with 15 of 20 points: full marks for feel and cost, few for looks, because there are none.

### 2026-12-25: Trúc Lâm, the bamboo grove

- In the second wave of a zone three clumps of bamboo break out of the pond, brown shoots first and then stalks of six metres, and in the fourth whatever has been cut grows again. Before a lord everything that still stands bows down.
- *Đoạn Trúc*: what the ronin cuts falls the way he strikes, several stalks open like a fan, and whoever stands under them is struck and pushed. His flying blades, the crescent, the wheel, a ride and One Flash fell it as well, each in its own way. With nobody in reach a slash goes for the bamboo, but never behind his back.
- *Trúc Gãy*: a brute's blow, lightning and an umbrella in its rush break it too. That falls on friend and foe, a second later, and a red strip shows where.
- *Đạp Trúc*: whoever leaves a stalk standing can dash past it. It bends, throws him on, and he may dash again at once. So it is worth thinking before cutting.
- New to see: a stalk with its crown (Blender, 2,547 triangles, 95 KB, `scripts/blender/models/grove.py`). Every stalk, stump and piece is an instance of that one mesh with a plane of its own at which it ends, so a cut needs no new geometry and shows pale wood where the sword went through. They sway in the wind, bend when somebody brushes past, and topple with a bounce. Four seasons, with snow on the leaves in winter. Leaves in front of the ronin are thinned out. Known sounds at other pitches.
- Rules in `src/game/grove.ts`, numbers in `GROVE` (`src/game/config.ts`), views in `src/render/actors/grove.ts` and `src/render/vfx/grove.ts`, tests in `tests/grove.test.ts`, pictures from `pnpm verify:web --part grove`.
- Balance over 400 bot runs of each kind: the sensible bot falls in wave 21.5 on average instead of 21.2, the expert in 27.4 instead of 27.0. Both are within the error of the measurement (0.3), so the numbers of the grove stay as they are.
- Chosen with 17 of 20 points: all of them for feel and looks, four for cost because it is one draw call, three for scope.

### 2026-12-25: Vạn Cốt, ten thousand bones

- A fourth lord: a skeleton nine metres tall, put together from everybody who was never buried. It rises from the pond bone by bone, stands there up to its waist and never leaves the place. Its hands and its jaws reach everybody.
- Its ribs let only half of a blow through. What has struck lies there for a second and a half, and takes all of it: so the way to win is to be missed, and to be close by. A moon sabre holds it down a little longer.
- Six attacks: a palm from above with a ring over the water, a hand that goes under and comes up claws first beneath his feet, an arm that sweeps the stone like the hand of a clock, two palms that meet, a bite for whoever comes too close, and burning skulls that a cut sends back. The arm can be dashed through, or stopped with a slash at the last moment; then all of it lies open.
- *Bạch Cốt Lao*: in its second half ribs come out of the ground round him, three times, wherever he is then. There is one gap, lights run through it, and it never leads against a lantern. Whoever stays inside is crushed, a dash slips between the ribs, and afterwards the giant is spent and lies with its chin on the stone.
- The last stroke splits its skull, seen from the stones with one of its hands close to the lens. As a guardian (*Hợp Chưởng*) it gets up behind the ronin and brings its palms together on the thickest of them.
- From now on the seed of a run decides in what order the lords come after the warden, who is always the first. So one run is not like the next.
- New to see: the model (Blender, 25,108 triangles, 754 KB, skull and joints modelled from soft shapes that melt into one another, `scripts/blender/lib/clay.py`), and nothing baked: all of its movement is worked out from what the rules say. A camera further back that keeps ronin and skull in the picture, a hole in the ice in winter, a page in the book, duels against it. Known sounds at other pitches. A frame with it takes as long as one with the dragon, and nothing is compiled or loaded late.
- Rules in `src/game/enemies/giant.ts` and `guard.ts`, numbers in `GIANT` and `GUARD` (`src/game/config.ts`), views in `src/render/actors/giant.ts`, `postures.ts`, `colossus.ts`, `bonefall.ts` and `ossuary.ts`, light in `src/render/vfx/giant.ts`, tests in `tests/giant.test.ts`, pictures from `pnpm verify:web --part giant`.
- Over 400 bot runs each, the sensible one comes to wave 21.2 on average (21.9 without), the expert to 27.0 (27.8). It fells as many sensible ones as the reflection and the dragon, and somewhat more experts from wave 25 on.
- Chosen with 16 of 20 points: all of them for feel and looks, few for scope, because it is the largest foe so far.

### 2026-12-25: an inspector, and who felled him

- After a fall he is told who felled him, and who hurt him most if more than one did.
- The performance panel (F3) says what each pass of a frame costs in draw calls, triangles and time on the graphics card. On a wide screen it also shows the fight: hit-stop, who is about to strike, damage a second by source, harm done by whom. Players load none of it before they open it.
- `pnpm verify:web --against <build>` draws four busy scenes at twice the pixel density in this build and in another, taking turns, and fails if one of them takes 10 % longer. `--software` plays without a graphics card. CI plays the parts `fight` and `screens` that way; a release does not wait for them yet.
- No change to the rules. How it works: [ARCHITECTURE.md](ARCHITECTURE.md#the-inspector). Tests in `tests/ledger.test.ts` and `tests/meter.test.ts`, pictures from `pnpm verify:web --part screens,ladder`.

### 2026-12-25: a lighter first visit

- The first visit loads 8.0 MB instead of 11.8, a third less. On a line of 16 Mbit that is about two seconds. All models together went from 19.9 to 15.6 MB, which makes room for new ones under the limit of 20.
- Nothing was taken away: the same triangles, bones, clips and pictures, in shorter numbers. Under the same light the old and the new models differ by 0.1 of 255 steps on average, and only along edges.
- The step is `scripts/assets/lighten.mjs` and runs at the end of `pnpm assets:build`. The models that are here were packed again as they were, without Blender. `blades` and `onesword` follow when they are built the next time, because work on them is under way.
- Measured on the live server's terms, with gzip. Loading the big foes after the title was left out: seven tenths of the weight are the pond, the trees, the ronin and his weapons, which the title needs.
- Chosen with 15 of 20 points: little to feel, but every player gets it, it costs nothing at run time, and it was small.

### 2026-12-25: Hộ Pháp, the guardians

- A boss that falls by the last stroke serves him from then on, for the rest of the run. Its soul stands up out of the body, see-through and full of light, and flows into his sheath. One that falls by itself, because nobody came, serves nobody.
- One Flash calls them, one after the other, when it has struck somebody and anybody is left within reach. Then they rest for 20 seconds, or 16 with two of them, or 13 with all three. There is no new key. Signs under the dash show who serves him and who is next; on a phone they sit on the rim of the dash button.
- *Khai Sơn*: the warden rises behind him and sweeps everything before him away with one blow. The great bell sounds if it hangs in the way. *Thập Bộ*: the reflection goes through up to six of them, rather into a crowd than for one who stands alone, and all are struck in the moment its sword goes home. With only a giant left it draws a five-pointed star through him. *Long Đằng*: the dragon comes out of the water behind him, leaps over his head and hunts through the crowd, puts out the fire in its way, and turns round for one who has endured it.
- Like One Flash, their blows fell the lesser and take a share of full health from the others. A first version had blows that only grew with his strength: 70 % of a foe in the first waves, 11 % from wave 21 on. Now it is about 80 % all the way.
- The book of souls says what each lord does for him. On upright phones its camera no longer stands in a tree, and on phones that lie on their side a long name no longer comes up under the way out.
- Rules in `src/game/guard.ts`, numbers in `GUARD` (`src/game/config.ts`), views in `src/render/actors/guardian.ts`, `spirit.ts` and `serpent.ts`, light in `src/render/vfx/guard.ts`, tests in `tests/guard.test.ts`, pictures from `pnpm verify:web --part guard`. No new model and no new sound.
- Over 400 bot runs each, the sensible one comes to wave 21.9 on average (21.9 without), the expert to 27.8 (27.2). A call comes about once a minute and is worth one or two foes.
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Đoạn Hồn, the last stroke

- A boss whose health is gone does not fall any more. It goes down on its knees and waits for five seconds while souls work loose from it and its fire gutters. Nothing else can touch it, and it does nothing. A dash through it, from up to nine metres away, is the last stroke: it falls as the sword goes home and leaves eight souls more than otherwise. If nobody comes, it falls by itself. One Flash that takes the last of its health is the last stroke at once.
- For the stroke the picture cuts to the edge of the water, ahead of the ronin and to one side, where neither a lantern nor a tree stands in the way. Time runs at a third of its pace, everything turns to ink, he passes, the guard clicks, and the colours come back as the body parts. Dash or volley cut the shot short once that has been seen; with motion reduced the camera stays where it is.
- The warden and the reflection come apart in two halves, like lesser foes. The dragon is too long for that: its head lies on the water while it waits, and it rears up once more before it sinks. He never comes to a stand on its neck any more, not after an ordinary One Flash either.
- The dash key says "The last stroke" meanwhile, and a note explains it the first time in a run. In a duel the clock stops as the boss goes down, so times can still be held against older ones.
- On narrow upright screens the notes at the side no longer lie over the health number.
- Rules in `src/game/enemies/boss.ts` (`kneel`), `combat.ts` and `issen.ts`, numbers in `LAST` (`src/game/config.ts`), the shot in `src/render/finale.ts`, light in `src/render/vfx/last.ts`, tests in `tests/last.test.ts`, pictures from `pnpm verify:web --part last`. No new model and no new sound.
- Over 400 bot runs each, the sensible one comes to wave 21.9 on average (22.0 without), the expert to 27.2 (27.0).
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Hồng Chung, the great bell

- A bronze bell hangs in a rack of dark lacquer at the head of the right-hand stepping stones, between two lanterns. It stands in the way like they do, and whatever hits it hard makes it sound: his cut, a dash into it, a foe thrown against it, a breaker or the fist of a giant that comes down beside it.
- The toll runs over the pond at 15 metres a second. Light foes and brutes reel for a second and a half as it reaches them, a boss loses balance, bolts go out, ghosts are thrown up from the water and toads spill what they have swallowed. For four seconds it rings in their ears, and whoever falls meanwhile leaves one more soul.
- Then the bell has to gather its voice, for 32 seconds of fighting. It shows that itself: the signs and lotuses cut into the bronze fill with light from the lip up, and once they are full it glows. Struck too early it only clanks. No new bar, no new button.
- New to see: the bell (Blender, 7,472 triangles, 222 KB) with a sign each for water, moon, mountain and heart, a bồ lao dragon for a handle and snow on its beam in winter; it swings by its own weight after a blow. Three swells on the water, drawn at the very radius the rules use, a ring of bent light through the picture, and small arcs at the heads of those who still hear it. Known sounds at other pitches. A note tells of it once, when a crowd is about.
- Rules in `src/game/toll.ts`, numbers in `TOLL` (`src/game/config.ts`), model in `scripts/blender/models/bell.py`, views in `src/render/world/greatBell.ts` and `src/render/vfx/toll.ts`, tests in `tests/toll.test.ts`, pictures from `pnpm verify:web --part toll`.
- Over 400 bot runs each, the sensible one comes to wave 22.0 on average (21.4 without), the expert to 27.0 (27.0). It sounds about once a minute, and two times in five nobody meant it to.
- Chosen with 16 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Họa Quyển, the painted scroll

- V in a fight, or "Paint this moment" in the pause menu: everything stands still, and the camera is his. Drag, wheel, W A S D, two fingers or the right stick and the triggers; it goes low, close and all the way round, but never under water or out of the garden.
- Three ways to keep the moment. *Ink*: grey washes on paper, a brush line round whatever stands before something else, the distance lost in mist, and no colour but the red of danger and the cyan of souls. *Woodblock*: a few flat colours, dark outlines, a sky wiped from blue to pale. Or as it is.
- "Save picture" makes a PNG of up to 2560 pixels, larger than the screen, with a cinnabar seal that bears the sign of the season, the name of the game and the wave. On a phone it goes to the share sheet, elsewhere to the downloads. Nothing leaves the browser.
- Bars, numbers and marks are left out, and whoever was just struck keeps his colours.
- It costs a fight nothing: pass, target and depth texture exist only while the picture is open. No new models, textures or sounds.
- In `src/render/painting.ts`, `src/render/camera.ts`, `src/ui/screens/Picture.tsx` and `src/ui/picture.ts`, tests in `tests/camera.test.ts`, pictures from `pnpm verify:web --part picture`.
- Chosen with 17 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Kiếm Chỉ, sword fingers

- Hold the volley instead of tapping it, and he puts out two fingers and points: one foe after another gets a sign, one for every blade, about eight in a second. Each blade gets the foe that its family undoes, or else one that is near and has no sign yet; a boss alone gets them all.
- Let go, and each blade goes its own way, in every formation. The blow it was meant for is a critical one and does half as much again, once. Whoever dies before that frees his blade for another.
- The price is time: he walks at three fifths of his pace and does not slash. A dash or a blow lets the blades go at once, and nobody holds them longer than 2.6 seconds. A tap throws exactly as before.
- On keys, mouse, glass and gamepad: it is the same button, held. After four plain volleys a note tells of it, once.
- New to see: two poses of the ronin, swords that turn to their foes, a small sword in a ring over each of them, a thread of light with beads that run along it, and a flash where a sign is spent. One more draw call. Known sounds at other pitches; every sign is a step higher than the last.
- Rules in `src/game/volley.ts`, numbers in `POINT` (`src/game/config.ts`), light in `src/render/vfx/pointing.ts`, tests in `tests/point.test.ts`, pictures from `pnpm verify:web --part point`.
- Over 400 bot runs each, the sensible one comes to wave 21.4 on average (21.8 without), the expert to 27.0 (27.0). They point with every fifth or sixth volley, and only while nobody is within two and a half metres; when they pointed with somebody upon them, they fell sooner.
- Chosen with 17 of 20 points for feel, looks, cost and scope.

### 2026-12-25: A gamepad in hand

- The whole game can be played with a gamepad, from the title to the leaderboard: move with the stick (as slowly as he likes) or the d-pad, dash and ride with A, cut with X, blades with RB or RT, formation B, wheel Y, the ten thousand swords LT, target LB, auto-slash with the right stick.
- Menus walk with the stick or the d-pad, with repeats while it is held. A presses, B goes back, Menu presses the main button or pauses.
- Every key cap on the screen changes to the button of the gamepad that was touched last, with letters for Xbox and shapes for PlayStation, and back to keys at the first key. On a phone with a gamepad the buttons on the glass go away.
- It shakes with the heavy blows, as hard as the camera does. If its battery dies the game pauses.
- The dead middle of the stick is a fifth of its way. Only gamepads in the standard layout count; others are left alone rather than guessed at.
- In `src/engine/gamepad.ts` and `src/engine/input.ts`, tests in `tests/gamepad.test.ts`, pictures from `pnpm verify:web --part gamepad`. No real gamepad was at hand: it was checked with one that the page makes up.
- Chosen with 17 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Kiếm Ngân, scars on the stone

- What hits the ground stays to be seen: a furrow where a third or a drawn cut went, long for the lunge and round for the whirl; a crater with cracks for a breaker, a small one for a spear; burnt veins where lightning came down; a line behind *Nhất Thiểm*; and the craters of the bosses.
- A scar glows in the colour of whoever struck it for about a second, cools in patches, lies there dark with a lit and a shaded lip, and wears away from the edges after 17 to 22 seconds. Forty-eight at most.
- On stone, and in winter on the ice, where they are white. Water keeps none, and a new season or the flood of the dragon wipes them away.
- For the eye only: nothing in the simulation has changed. One more draw call while there is a scar, no texture, no new models or sounds.
- In `src/render/vfx/scars.ts`, pictures from `pnpm verify:web --part scars`.
- Chosen with 16 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Huyết Thệ, the blood oath

- From wave 9 on a black lotus opens beside the three, in every second offer, until he has sworn. It holds one strength and one burden, both for the rest of the run:
  - *Tuyệt Hồn*: everything cuts 45 % deeper, and souls heal about a third of what they did.
  - *Khinh Sinh*: cuts, dash and volleys come sooner, and a third of his health is gone.
  - *Chiêu Ma*: souls count twice for his blades, and foes are a fifth quicker and hit a fifth harder.
- He has to stand in it for more than a second, twice as long as in the others, so nobody swears in passing. The three stay open afterwards, for at least seven seconds. One oath in a run, and he may walk past it.
- The label says what it gives and, in the colour of danger, what it takes. The sign of the oath stays in the HUD, and the pause and the end of the run spell it out.
- New to see: charred petals with glowing veins, a sign that burns behind his back, and embers that come off him from then on. The roar of a boss, slower, is its sound; no new models or sounds.
- Rules in `src/game/oaths.ts`, numbers in `OATH` and `SWORN` (`src/game/config.ts`), light in `src/render/vfx/lotuses.ts`, tests in `tests/oaths.test.ts`, pictures from `pnpm verify:web --part oath`.
- Bots that swear a given oath at wave 9 come about as far as those that never do (240 runs each): the sensible one reaches wave 21.6, 21.7 and 22.2 on average (22.4 without), the expert 27.0, 28.0 and 26.3 (27.4). Left to choose, they swear every second time they are asked, and reach 21.8 and 27.2.
- Chosen with 17 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Trùng Lãng, wave upon wave

- Whoever is pushed at 4.9 m/s or more flies across the water and strikes whoever stands in the way. That one flies on, and the third blow is 1.8 times as strong as the first. One blow knocks over three at most, and nobody twice.
- The dead fly as well. A rock, a gate or a boss takes the hit and stays where it is. A stone lantern ends the flight: one and a half times the damage, and 1.1 s of reeling.
- A breaker nails down whoever is right under it, so that the recall finds that one again, and sends everyone around flying.
- Any blow that pushes hard enough will do: the third cut (all but the rising form), a crescent, a breaker, the cleave of a recall, the bell, a turned blow, an elite that bursts. Where he stands decides who is hit, which gives the lunge and the whirl of *Tam Thức* a second use.
- New to see: a furrow and spray behind the body, which leans the way it flies; a star, a ring and a crown of water where two meet, higher for each one in the row. No new sounds: the boom of a breaker, deeper each time.
- Rules in `src/game/hurl.ts`, numbers in `HURL`, light in `src/render/vfx/hurls.ts`, tests in `tests/hurl.test.ts`, pictures from `pnpm verify:web --part hurl`.
- Over 400 runs each, the sensible bot reaches wave 22.4 on average (22.3 before), the expert 27.4 (27.3). A bot, which does not aim for it, sees about eight collisions a minute.
- Chosen with 17 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Tam Thức, three forms

- His step decides what becomes of the third cut, seen from whom he cuts. Standing still he cuts straight down, as before.
  - Towards them, *Xuyên Vân*: a lunge that goes through everyone in a line of 4.6 m and carries him in, up to a sword's length from his mark.
  - Away from them, *Hồi Phong*: he leaps back and turns once round himself, and the blade sweeps the whole circle. It turns fire from every side.
  - To the side, *Thăng Long*: the blade scoops through the water behind him and comes up under them. Husks, umbrellas and toads turn over in the air, come down with a splash and reel. An umbrella or a toad is open to *Nhất Thiểm* meanwhile. The same one cannot be thrown again for three seconds.
- Against one foe none of them does as much as the cut from above (85 to 97 % of it). What they add is reach, room and time.
- New to see: three movements of the ronin with the whole body in them (`thrust`, `whirl`, `rise` in `scripts/ronin/clips.mjs`), a needle of light with rings, a full circle, a stroke that rises out of the water, and the somersault. Whoever falls to a thrust does not fall in two.
- Rules in `src/game/forms.ts`, numbers in `FORMS` and `TOSS` (`src/game/config.ts`), light in `src/render/vfx/slashes.ts`, tests in `tests/forms.test.ts`, pictures from `pnpm verify:web --part forms`. No new sounds.
- Over 400 runs each, the sensible bot reaches wave 22.3 on average (22.3 before), the expert 27.3 (27.2).
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Song Liên, twin lotuses

- Every blessing has a twin. Once both have reached level II they wake a bond:
  - *Phong Lôi* (Phong Bộ and Lôi Ấn): the first enemy a dash cuts is struck by lightning out of the sky, which leaps on.
  - *Nguyệt Kiếm* (Tam Nguyệt and Ngự Kiếm): the flying blades set out with the crescent, at no cost. Those that are out already come home.
  - *Thủy Hỏa* (Minh Kính and Hồn Hỏa): still water stirs about a third of his fervor, and it does not burn out meanwhile.
  - *Liên Giáp* (Huyết Liên and Thiết Cốt): healing beyond full health becomes armour, up to a quarter of his health. It takes blows first, and as long as it holds nothing staggers him. It wears off by itself.
- A choice with a direction: as soon as one twin is ready, the other opens among the three lotuses every time. That lotus has the colours of both, the sign of the twin circles its own, and the label says what would wake.
- New to see: both signs rise behind his back and slide into each other, rings and pillars in two colours, petals that circle him and are thrown apart by a blow. The HUD underlines twins that are awake, and shows the armour over his health.
- Rules in `src/game/bonds.ts` and where they matter, numbers in `BOUND` (`src/game/config.ts`), light in `src/render/vfx/bonds.ts`, tests in `tests/bonds.test.ts`, pictures from `pnpm verify:web --part bonds`. No new models or sounds.
- Bots that choose at random wake one in four runs out of five, the first around wave 14. Over 400 runs each, the sensible one reaches wave 22.3 on average (22.2 before), the expert 27.2 (27.0).
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Nhất Đao Lưỡng Đoạn, one stroke, two halves

- Whoever falls by the edge of a blade falls in two: by the katana, *Nhất Thiểm*, *Phản Kiếm*, the crescent of the third cut and the moon sabres. The body stands for a breath with a line of light through it. Then the upper half slides off along the cut, tips over and burns away from the cut outwards, while the lower half sinks the other way.
  - The plane is that of the stroke that dealt the blow: nearly level for the first two cuts and the drawn one, from the shoulder down for the third.
  - Inside there is ink, and the light of the soul at its heart. Paper lanterns turn out to be hollow.
  - Thunder swords pierce, mountain breakers crush and the wheel grinds, so these deaths look as before. Bosses and gates keep an end of their own, and *Ma Da* goes back under the water in peace: cut in two she was gruesome, not beautiful.
- Only the picture has changed. The rules, the balance and the leaderboard are as they were.
- Rules of the picture in `src/render/severed.ts`, bodies in `src/render/actors/halves.ts`, light in `src/render/vfx/severed.ts`, tests in `tests/severed.test.ts`, pictures from `pnpm verify:web --part halves`. No new models or sounds.
- At most ten draw calls more in a crowd, and no measurable change of the frame time. Five more shaders to prepare while loading.
- Chosen with 17 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Phản Kiếm, the answering blade

- One stroke at the right moment turns a blow aside: a claw, the rush of an umbrella, the sweep of the stone warden, the cuts and the drawn cut of Tâm Ma, the bite of the dragon. Nothing touches him, the attacker takes a critical blow and reels for more than a second, open to *Nhất Thiểm*, and his next slash is the third cut. It feeds fervor and sword intent.
  - Half a second before such a blow a ring of light closes between the two, and a star lights up in it once it is time: there is a little more than a quarter of a second to strike in. In still water the ring closes as slowly as the blow falls.
  - Only a single press counts, after 0.4 seconds without one, so hammering on the key is no help. This works with auto-slash on too.
  - A boss does not reel at once. Each blow turned aside costs him part of his balance: a cut a fifth, the sweep of the warden almost half.
  - Slams, leaps, arts, bolts and the hands of the drowned are not for the sword. For those there are the dash and *Đẩu Chuyển Tinh Di*.
- New to see: he raises the blade across his chest with the other hand behind it, and throws the blow off to his right or his left, in turn. A white star, two crossing cuts, a sheet of sparks along his blade, and the water between them gives way.
- Rules in `src/game/parry.ts`, numbers in `PARRY` (`src/game/config.ts`), three new clips in `scripts/ronin/clips.mjs`, light in `src/render/vfx/parry.ts`, tests in `tests/parry.test.ts`, pictures from `pnpm verify:web --part parry`. The clash is made of sounds the game already had.
- The bots have learnt it: they stand their ground for half of the blows they notice. Over 400 runs each, the sensible one reaches wave 22.2 on average (22.3 before), the expert 27.0 (27.2).
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Hạ, summer

- The year has its fourth season, between spring and autumn. Weeping willows hang down to the water, ten lotuses open on the lily pads, and at dusk the air is full of fireflies. Leaves drift, the light is warm and the pond jade green. Summer has a scale and phrases of its own.
- The stone warden of summer pours his lantern fire over the pond twice in a row, the second time sooner. His art is *Thanh Trúc Trận*, the green bamboo weave: rows of bamboo shoot out of the pond from rim to rim, side by side, one of them through the ronin. They come three times, each time a third of a half-turn further, like the strips of a basket. Between two rows there is always room to stand.
- Three lords now simply take turns over four seasons. After twelve zones everyone has been met in every season, and nobody twice in a row. The fourth boss is the warden again, in winter, instead of Tâm Ma.
- New in Blender: a willow with single hanging switches, a willow leaf and a stalk of bamboo, all in `trees.glb` (850 KB more). Rules in `src/game/enemies/arts.ts` and `warden.ts`, light in `src/render/palette.ts`, `world/` and `vfx/growths.ts`, tests in `tests/arts.test.ts` and `tests/enemies.test.ts`, pictures from `pnpm verify:web --part summer`. No new sounds.
- Balance over 400 bot runs each: the sensible one reaches wave 22.3 on average (21.8 before), the expert 27.2 (27.6).
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Đẩu Chuyển Tinh Di, the Dipper turns

- A slash that meets a bolt sends it back, blue, three times as fast, to whoever spat it. Whoever it strikes reels and is open to *Nhất Thiểm*. A lantern wisp goes out in its own fire; an elite one loses half its life. The bolts of the stone warden shake his balance.
  - A press of the slash key turns him to the bolt that arrives first, and there is about a third of a second to do it in. This works with auto-slash on too, where the key did nothing before.
  - With his sword at home he draws at fire by himself. *Cư Hợp* reaches further, so it often turns two bolts at once.
  - Whoever only holds the key down, or fights an enemy close by, turns what happens to fly into his cut.
- Wisps are worth the trouble now: of the two bolts they throw from wave 6 to 15, one comes straight at him, and the other bars one side. Before, both missed whoever stood still.
- New to see: he stands where the pole star is. The seven stars of the Dipper light up on the ground one after another, joined by lines, and wheel round him by a fifth of a turn, while all other stars draw arcs like on a plate left open all night.
- Rules in `src/game/turning.ts`, numbers in `DIPPER` (`src/game/config.ts`), light in `src/render/vfx/dipper.ts` and `bolts.ts`, tests in `tests/turning.test.ts`, pictures from `pnpm verify:web --part turning`. No new models or sounds.
- The bots have learnt it: they strike at half of the fire they notice. Over 400 runs each, the sensible one reaches wave 21.8 on average as before, and the expert 27.6 (27.3).
- Chosen with 19 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Cư Hợp, the drawn cut

- Left alone for half a second and standing still, the ronin flicks the blood off his blade, brings the point round to the mouth of the scabbard and lets it slide home, slower and slower, until the guard clicks. If nobody is left on the pond, the camera comes down to watch.
  - The sword stays there while he runs, dashes, rides and commands his blades. Every other breath a gleam shows under the guard, and a ring spreads on the water.
  - The first cut out of the scabbard is *Cư Hợp*. He draws as soon as somebody is within three metres. It reaches 4.1 m instead of 2.6 and wide to both sides, does 2.6 times the damage and is always critical. Whoever survives it reels, which is an opening for *Nhất Thiểm*.
  - A blow that hurts him, or the ten thousand swords, bring the sword out as well. One Flash leaves it where it was.
- So there is something to do in the quiet between two waves, and a reason to get away in the middle of one. While a boss makes his entrance the ronin stands still, and is ready for him.
- New to see: three clips (`sheathe`, `poised`, `draw`), 100 KB together. The blade really lies inside the scabbard; the clip builder has learnt to put it there.
- Rules in `src/game/iaido.ts`, clips in `scripts/ronin/clips.mjs`, light in `src/render/vfx/slashes.ts`, tests in `tests/iaido.test.ts`, pictures from `pnpm verify:web --part iaido`. No new sounds.
- Over 400 runs each, the sensible bot reaches wave 21.5 on average (21.7 before) and the expert 27.1 (27.8), which is within chance. Neither stands still on purpose, so what the drawn cut is worth lies with the player.
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: the whole leaderboard

- The board plays every run again before it counts. The page writes down what was pressed, the board deals the seed, and the server plays it all once more by the very rules the run was played with. A made-up score or somebody else's run no longer gets in.
  - For this, `src/game` has maths of its own (`exact.ts`), because browsers differ in the last digit.
  - A run that began before a release counts after it: the server keeps the rules of the last versions.
- To be seen: as many places as there are, 50 at a time, and the way to one's own; every week of the last year; a line opens and shows the day, the season, the bosses, the blades and the blessings; and after a fall, who stands next ahead.
- *Your line*: another name at any time, a code of eight letters that lets a phone and a computer share one line, and the way off the board.
- Nothing is lost when the board is away for a moment: the page tries for a minute, and otherwise on the next visit. The board is copied every day on its volume, and every night to GitHub.
- Design, measurements, and what was left out: [leaderboard-plan.md](leaderboard-plan.md). Tests in `tests/exact.test.ts`, `tests/tape.test.ts`, `tests/board.test.ts` and `tests/ladder.test.ts`, pictures from `pnpm verify:web --part ladder`.

### 2026-12-25: Xuất Thế, a lord comes into the world

- When a boss rises, the camera leaves the ronin for two seconds and stands low before whoever comes, with the shore and the sky behind. Bars close in, the panels step back, and a broad brush writes the name on a stroke of ink that runs dry.
  - Each has a scene of its own: the view climbs from the warden's knees to the lantern in his chest, goes up to the reflection as close as to a mirror, and waits low over the water for the dragon to break through.
  - It costs him nothing. No boss strikes before the picture is his again, and his keys do nothing meanwhile, so nobody dashes blindly. A dash or a volley cuts it short at any moment, and a pause holds it.
  - It is shown once in a run for each boss, and once for a duel however often he tries again. After that the brush writes the name over the fight. Whoever has asked the system for less motion keeps the camera where it is.
- Fixed on the way: the skyline had a step behind the camera, which nobody had looked at before. The ring under a target waits until a boss stands.
- Shots in `src/render/entrance.ts`, mixed into the picture by `CameraRig.enter` (`src/render/camera.ts`), stroke in `src/ui/parts/Brush.tsx`, tests in `tests/entrance.test.ts`, pictures from `pnpm verify:web --part entrance`. No new models or sounds, and no change to the rules.
- Chosen with 18 of 20 points for feel, looks, cost and scope.

### 2026-12-25: Luận Kiếm, crossing swords

- A duel out of the book. On the page of anybody he has met, *Cross swords* calls that foe out: no waves, no gifts, the same three blades of the third tier every time, and a clock.
  - Bosses come alone, and so does the ghost gate. The others come in as many as make a fight of it, from three stone brutes to fourteen drowned husks in a circle round him.
  - Each of the ten has three marks to earn: win, win within a set time, and win without a scratch. They need not be earned in one duel. The book shows them beside the names, with the best time on the page.
  - Whoever loses keeps what he had, and is one key away from trying again. A duel never touches the best run or the leaderboard.
- New to see: a ring of 36 old swords that rise out of the pond one after another and stand there point down as long as the duel lasts; a panel with a stopwatch instead of wave and rank; a screen for how it ended. No new models or sounds.
- Rules in `src/game/duel.ts`, numbers in `DUEL` (`src/game/config.ts`), memory in `src/engine/duels.ts`, ring in `src/render/world/ring.ts`, screens in `src/ui/screens/Verdict.tsx` and `src/ui/hud/DuelPanel.tsx`, tests in `tests/duel.test.ts`, pictures from `pnpm verify:web --part duel`.
- Over 36 bot duels with each foe, beginners win between 39 and 89 percent, sensible players between 78 and 100, experts nearly always. The set times lie a little below what a sensible player usually needs.
- Chosen with 17 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-25: Linh Hạc, the spirit crane

- Once his first boss has fallen, a white crane flies in over the water and stays with him for the rest of the run. It circles above him, leans into its turns, beats its wings to catch up when he rides away, and keeps circling over him when he falls.
  - It watches his back. Whoever winds up a blow where he cannot see it is struck down before the blow falls, and reels for a second, which is long enough for *Nhất Thiểm*.
  - It leaves everybody in front of him to him, and cannot stop a boss, the ghost gate or anybody who will not be interrupted.
  - After a strike it rests for five seconds. If nobody threatens him for a while after that, it picks prey of its own, and lanterns that keep their distance come first.
- New to see: the crane (`scripts/blender/models/crane.py`, 4,860 triangles, 279 KB) with single quills of light at the tips of its wings, and four movements: gliding, beating, stooping and striking. Two lines of light follow it down, and feathers drift where it strikes. No new sounds, only old ones at other pitches.
- Rules in `src/game/crane.ts`, numbers in `CRANE` (`src/game/config.ts`), body in `src/render/actors/crane.ts`, effects in `src/render/vfx/crane.ts`, tests in `tests/crane.test.ts`, pictures from `pnpm verify:web --part crane`.
- Over 24 bot runs each, beginners fall at wave 16.5 (16.5 before), sensible players at 22.0 (23.4) and experts at 30.2 (29.9), which is within the spread from one series to the next. It does less than half a percent of all damage: what it is worth lies in the blows that never fall.
- Over the last rounds he had become a little too strong for the waves: 96 runs of a sensible player ended at wave 23.0, with or without the crane (0.35 ± 0.5 apart), close to the limit of 24 that the tests set. The blows of the enemies now grow by 14 instead of 13 percent a wave, and those runs end at wave 21.0, after twelve minutes. The first waves feel the same.
- Chosen with 17 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Vạn Hồn Lục, the record of ten thousand souls

- A book on the title screen with ten foes and fifteen blades. One at a time stands on the real pond, in the real light, with the ronin beside it for its size. It can be turned with a drag and brought nearer with the wheel or two fingers.
  - Every foe has its name, a tale, a word of advice, the family of blades that undoes it, and how many of it he has felled.
  - *Show what it does* lets it fight as it always does. The ronin gets out of the way and never strikes back, nobody is hurt, and a boss shows its second half after eleven seconds. It is a place to learn the warnings in peace.
  - Whoever he has not met is a drawing in ink with the wave it comes from, and a blade he has not forged says what it takes.
- The record is kept in the browser, written as soon as somebody new turns up. Runs from before the book count: everybody up to the wave of the best run is known.
- Rules in `src/game/gallery.ts`, memory in `src/engine/souls.ts`, words in `src/ui/screens/pages.ts`, screen in `src/ui/screens/Record.tsx`, tests in `tests/gallery.test.ts` and `tests/book.test.ts`, pictures from `pnpm verify:web --part record`.
- Fixed on the way: on phones two lines of the controls ran off the title screen.
- Chosen with 17 of 20 points for feel, looks, cost and scope, level with a crane that fights beside him (17), because it shows models and warnings that go by in a moment during a run.

### 2026-12-24: Ngự Kiếm Phi Hành, riding the sword

- Whoever does not let go of the dash steps on to the best blade at his side, and crosses the pond on it for 2.2 seconds at most. It is twice as fast as running, and it turns like something with weight: he leans into the curve, and the shore and the lanterns lead him round instead of stopping him.
  - Rings of water pass beneath him, and the hands of drowned ghosts do not reach him. Everything else does, and a blow throws him off.
  - Whoever is in his way feels the full blow of that blade, once in each ride, and is thrown aside. It counts as a blow of its family, so a breaker still cracks stone.
  - When he lets go of the key he leaps off, and the blade shoots on ahead for ten metres, twice as hard, through everybody. Then it comes home by itself.
  - The price: he cannot slash meanwhile, the blade is missing from his formation, and the dash only starts to recover once he is off.
  - Calling a volley or the wheel ends the ride at once, and the blade under his feet goes along.
- New to see: an eighteenth clip for the ronin, side-on with bent knees and the seal pointing ahead (`RIDE` in `scripts/ronin/clips.mjs`); two lines of light and ripples that part behind him, spray that is thrown up on the side he leans to, wind in the air, a leap with a splash at the end. The camera steps back a little and looks further ahead. No new sounds.
- A note explains it after the third dash of a run, unless he has found out by himself. On a phone it is the Dash button, held.
- Rules in `src/game/ride.ts`, numbers in `RIDE` (`src/game/config.ts`), pose in `src/render/actors/mounted.ts`, effects in `src/render/vfx/ride.ts`, tests in `tests/ride.test.ts`, pictures from `pnpm verify:web --part ride`.
- Over 24 bot runs each, beginners fall at wave 16.5 (17.5 before), sensible players at 23.4 (22.6) and experts at 29.9 (29.5). It does less than half a percent of all damage: it is a way to be somewhere else.
- Chosen with 19 of 20 points for feel, looks, cost and scope, ahead of a gallery of everything met and forged (17) and a crane that fights beside him (17).

### 2026-12-24: Quỷ Môn, the ghost gate

- A gate that rises at the rim of the pond in the fourth wave of every zone, and the first enemy that fights by letting others in.
  - It draws breath, and a red strip shows where the wind will go. Then its doors burst open, and three drowned husks come out at a run, one more in every second zone and five at most.
  - Whoever came through it owes it his soul. He leaves nothing on the pond, neither souls nor points; a small cyan flame goes back to the gate and burns on its ridge. When the gate falls, all of them come free at once, and everybody it let out falls with it.
  - Behind shut doors only a fifth of a blow reaches it. The moment to strike is while they stand open, which is also when the husks come out.
  - A mountain breaker smashes the doors in with four blows. After that they hang open for good, and the gate reels: a dash through it is *Nhất Thiểm*.
- What it lets out does not count towards the wave, so nobody has to hunt it down. The line under the number of the wave says *Break the gate*, and a gate always shows its health.
- New to see: the gate (`scripts/blender/models/gate.py`, 17,920 triangles, 858 KB) with a tiled roof, bronze bells, paper charms and the face of a *hổ phù* that snarls when it opens; doors that swing on springs; a fall in which the posts give way and the roof comes down into the water. The camera steps back until it is in the picture up to the ridge. No new sounds, only old ones at other pitches.
- Rules in `src/game/enemies/gate.ts`, numbers in `GATE` (`src/game/config.ts`), body in `src/render/actors/gate.ts`, effects in `src/render/vfx/gate.ts`, tests in `tests/gate.test.ts`, pictures from `pnpm verify:web --part gate`.
- Over 24 bot runs each, beginners fall at wave 17.5 (15.5 before), sensible players at 22.6 (22.7) and experts at 29.5 (29.0). A gate stands for about twelve seconds, opens once or twice, and has its doors smashed in almost every second time.
- The dragon can no longer leave the pond: on its way round a ronin at the rim it now follows the shore.
- Chosen with 18 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Vạn Kiếm Quy Tông, ten thousand swords return to one

- An ultimate. Whatever he does well adds to his *Kiếm Ý*, his sword intent: One Flash, a dodge at the last moment, a blow the bell takes, tearing free, undoing an enemy, a crescent, a cut on the way home, and a little for every soul. A great sword lying on its side under the gauges fills with light. When it is bright to the point, *X* calls (on a phone, a tap on the words).
  - He raises two fingers. The pond turns to ink, his enemies stand in awe, and 216 swords of light rise out of the water round him, with everything that hides in it.
  - They rain down for a second and a half on everybody within 15 metres.
  - Then they pull themselves out of the ground and stream together into one sword as tall as a house. It comes down where most health stands together, on a boss if there is one.
  - Nothing can touch him from the raised hand to the last blow.
- It is worth what his blades are worth: the damage is that of all of them together, so it grows with every merge. One call takes about a quarter of a boss.
- New to see: the great sword (`scripts/blender/models/onesword.py`, 4,137 triangles, 282 KB) with a bronze guard, and twelve small swords in a ring that turns round it; a gesture of the ronin (his seventeenth clip); a camera that steps back for it. No new sounds, only old ones at other pitches.
- Rules in `src/game/myriad.ts`, numbers in `INTENT` and `MYRIAD` (`src/game/config.ts`), effects in `src/render/vfx/myriad.ts` and `src/render/actors/greatSword.ts`, tests in `tests/myriad.test.ts`, pictures from `pnpm verify:web --part myriad`.
- Bots call it about every two minutes: four times in a run of a beginner, seven times for a sensible player, twelve times for an expert. Over 24 runs each, beginners fall at wave 15.5 (17.1 before), sensible players at 22.7 (20.7) and experts at 29.0 (30.0). Without a counterweight sensible players came to wave 24.2, so the damage of enemies now grows by 13 % from wave to wave instead of 12.5 %. That costs beginners a little, because they call less often.
- Chosen with 18 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Ma Da, the water ghost

- An enemy that no blade reaches. It swims beneath the ronin, and all that shows of it is black hair on the water. Then the ground under him turns red, and two hands come up.
  - Whoever still stands there is held by the legs. He cannot walk, sinks a little deeper with every pull, and loses health each half second until it lets go of him after 2.4 seconds. He can still use his sword.
  - A dash tears him free and drags the ghost up with him. It reels, so the next dash is *Nhất Thiểm*. While he is held, the label of the dash says *Tear free*.
  - A moon sabre cuts its hands off. A mountain breaker that comes down near it throws it out of the water, the only way to get at one that hides.
  - Hands that close on nothing grope about above the water for a while, and then it can be struck.
- It comes from wave 8 on, one at first and never more than three in a wave. However many there are, only one reaches for him at a time.
- New to see: a drowned woman in the white linen of mourning, with ten strands of hair that spread on the water by themselves (`scripts/blender/models/mada.py`, 6,790 triangles, 815 KB, 9 clips). No new sounds, only old ones at other pitches.
- Rules in `src/game/enemies/mada.ts`, numbers in `MADA` (`src/game/config.ts`), effects in `src/render/vfx/ghosts.ts`, tests in `tests/mada.test.ts`, pictures from `pnpm verify:web --part ghosts`.
- Over 24 bot runs each, beginners fall at wave 17.1 (16.2 before), sensible players at 20.7 (22.8) and experts at 30.0 (29.1), which is within chance. The souls and openings a ghost gives took everyone about a wave further at first, so the damage of enemies now grows by 12.5 % from wave to wave instead of 12 %.
- The bots are caught once or twice in a run and hardly ever stay: they see every red ring. Somebody who stands still to fight will meet it more often.
- Chosen with 16 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Giao Long, the flood dragon

- A third boss, 18 metres long. When it comes, the pond rises over the platform and breaks its ice, and nobody has dry stone under his feet until it is dead. It never stands still: it swims round the ronin in arches, and only its head can be struck, and only above water.
  - **Bite.** It rears up, turns, and its jaws go along a red strip.
  - **Breach.** It dives, comes up on the far side of him in a leap that ends in a ring on the water, and the rest of the body follows over his head.
  - **Coil.** It winds itself round him under water, comes up as a ring and draws tight. Whoever is out in time finds it out of breath, and wide open.
  - **Jets.** Three strips from its mouth, later five, one after the other.
  - **Nộ Đào, raging billows.** At half its health the flood obeys it. Three walls of water cross the pond from three sides, each with one gap that he can always reach. A dash through the wall works as well.
- A thunder sword that hits it while it draws breath chokes it.
- The three bosses now move on by one season every time round. Until now each of two had every second zone. Wave 15 is the first of the dragon.
- New to see: the dragon (`scripts/blender/models/dragon.py`, 13,236 triangles, 634 KB, 48 bones), with the antlers, whiskers and pearl of the Vietnamese *rồng*. It has no clips; its body follows the way its head has come. Water that rises and ebbs, walls and jets of water, foam along its back. No new sounds, only old ones at other pitches.
- Rules in `src/game/enemies/dragon.ts`, numbers in `DRAGON` (`src/game/config.ts`), body in `src/render/actors/dragon.ts` and `wake.ts`, effects in `src/render/vfx/dragon.ts` and `billows.ts`, flood in `src/render/world/water.ts`, tests in `tests/dragon.test.ts`, pictures from `pnpm verify:web --part dragon`.
- Over 24 bot runs each, beginners fall at wave 16.2 (17.1 before), sensible players at 22.8 (23.4) and experts at 29.1 (32.7). It costs a sensible player a quarter of his health, a little more than the reflection does.
- Chosen with 15 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Nhất Thiểm, one flash

- An enemy that reels stands open, and a dash at it becomes one cut from the sheath. He is behind it before anything is seen, puts the sword away with his back to it, and only when the guard clicks home does the cut tell.
  - It fells umbrellas and toads, takes two fifths of a stone brute, 30 % of an elite and 5 % of a boss. Others who reel on the way are cut as well.
  - The dash is ready again at once, so whoever finds the next opening goes from one to the next. Each stagger can be used once.
  - Until now a stagger only gave time to hit harder. Breakers that crack stone, thunder swords that tear umbrellas down, lanterns they run into and a boss whose balance breaks all lead to it.
- He sees it coming: a slit of light over whoever is open, with a ring that burns down as the chance runs out, and a dashed line to the one a dash would reach. The label of the dash says *One flash*.
- New to see: the pond turns to ink while the sword is out, and only souls and danger keep their colour; a hair of light on the way, a long cut at the end. A clip of his own, `issen`: hand to the hilt, draw, cut, and the sword goes home (`scripts/ronin/clips.mjs`). No new sounds, only old ones at other pitches.
- Rules in `src/game/issen.ts`, numbers in `ISSEN` (`src/game/config.ts`), effects in `src/render/vfx/issen.ts`, ink in `src/render/stillness.ts` and `post.ts`, tests in `tests/issen.test.ts`, pictures from `pnpm verify:web --part issen`.
- Over 24 bot runs each, beginners fall at wave 17.1 (17.3 before), sensible players at 23.4 (22.6) and experts at 32.7 (30.6). At first the cut took more and could open an enemy again by itself, and everyone came two to three waves further. Enemies hit a little harder in return: their damage grows by 12 % from wave to wave instead of 11.5 %.
- The bots found a fault on the way: the turning blade wheel was left standing where he set off. Now he drags it along.
- Chosen with 18 of 20 points for feel, looks, cost and scope, ahead of a water dragon as a third boss (15) and a sandbox with a combat inspector (11).

### 2026-12-24: Thiềm Thừ, the moon toad

- An enemy that is after his souls, not after him. It squats near the fight, and as soon as souls come loose its tongue snatches them out of the air. One of the seven stars on its back lights up for each, its belly swells, and it hops away with them, glowing like what it has stolen.
  - Whoever fells it gets everything back and half as much again. A moon sabre cuts it open at once, even while its tongue is out. A blow makes it let go of what sticks to its tongue.
  - After eleven seconds it has digested them. It swells up, croaks, sends out a ring and is healed by a third. Those souls are gone.
  - With an empty belly it has nothing to lose, and throws itself onto the ronin. Where it will land is painted on the ground. The tongue does him no harm, so it needs no warning.
- It comes from wave 6 on, one at first and never more than four in a wave.
- New to see: a bronze toad off the rim of the drums of Đông Sơn, on three legs like the one that brings wealth, with the Plough on its back and a coin round its neck (`scripts/blender/models/toad.py`, 9,403 triangles, 560 KB, 13 clips). Belly, stars and tongue are bones that the game moves by itself. No new sounds, only old ones at other pitches.
- Rules in `src/game/enemies/toad.ts`, numbers in `TOAD` (`src/game/config.ts`), body in `src/render/actors/gullet.ts`, effects in `src/render/vfx/toads.ts`, tests in `tests/toad.test.ts`, pictures from `pnpm verify:web --part toads`.
- Over 24 bot runs each, beginners fall at wave 17.3 (16.3 before), sensible players at 22.6 (22.4) and experts at 30.6 (31.4), which is within chance.
- Four toads on the platform cost no more than four stone brutes: 56 to 60 frames a second at 1600 × 900 with either, and with neither.
- The tests found an old fault on the way: enemies could rise two and a half metres from the ronin if he walked to where they were due. Now they rise across the pond instead.
- Chosen with 17 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Thần Binh, divine weapons

- A flying blade that reaches the fifth tier awakens. Each family lets its power loose once in every volley, where the first of its awakened blades strikes; every further one makes it 30 % stronger.
  - *Thủy Nguyệt*, the moon in the water: a sabre leaves a moon in the pond. It draws light enemies in, cuts whoever stands in it every 0.3 seconds, and wanes for two seconds until it is gone.
  - *Thiên Lôi*, heaven's thunder: lightning strikes the thunder sword and leaps to the eight closest enemies.
  - *Thái Sơn*, Mount Tai: from where the breaker lands a ridge of mountains bursts out of the pond, six metres long, and throws everyone on its way aside.
  - Their blows count as those of the family, so they reap, tear and crack like the blades themselves.
- New to see: a pillar of gold and the face of the drum round the ronin when a blade awakens, blades that breathe light from then on, gilded blades on the HUD, a line for every family in the pause menu. The peak is a new model (`scripts/blender/models/props.py`). No new sounds, only old ones at other pitches.
- Rules in `src/game/relics.ts`, numbers in `RELIC`, `RELICS`, `MOON`, `HEAVEN` and `PEAKS` (`src/game/config.ts`), effects in `src/render/vfx/relics.ts` and `lightning.ts`, tests in `tests/relics.test.ts`, pictures from `pnpm verify:web --part relics`.
- The first blade of the fifth tier comes at wave 11 in the middle, so the powers belong to the later half of a run. Over 24 bot runs each, beginners fall at wave 16.3 (16.2 without the powers), sensible players at 22.4 (23.6) and experts at 31.4 (30.4). That is within chance, so nothing else had to give.
- The bots found the one fault: a sabre of the wild geese can come to rest beyond the rim, and its moon lay outside the pond.
- Chosen with 16 of 20 points for feel, looks, cost and scope, ahead of a sandbox with a combat inspector (11).

### 2026-12-24: Tương Khắc, each family of blades undoes one sort of enemy

- A flying blade that meets what it undoes cuts a quarter deeper, on its way out as on its way home, and leaves a wound that never closes.
  - *Nhiếp Hồn*: the moon sabre cuts the soul of a drowned husk loose. Whoever fells it later, it gives up two.
  - *Liệt Chỉ*: the thunder sword tears paper. A wisp loses the bolt it was about to spit, an umbrella falls out of its rush and reels as if it had run into a lantern. No other light blade stops that rush.
  - *Toái Thạch*: the mountain breaker cracks stone. Every crack lets all blows go deeper, up to 36 % after the third in a brute and the tenth in the warden. The last one makes the stone give way, however steady it stands.
  - The ronin's own reflection has no weakness.
- He sees it before he throws. Blades that undo the enemy in sight flare up behind his back, and a small star stands over them on the HUD. The same star stands before the number of such a blow. The bar of the warden cracks with him, the first counter of each family is explained at the side, and the pause menu lists all three.
- New to see: straight cracks of light through stone, which open further with every blow and burst when it falls; holes burnt through paper with glowing rims; a cut that the soul of a husk shines out of. Rubble and scraps of paper come from Blender (`scripts/blender/models/props.py`). No new sounds, only old ones at other pitches.
- Blades that look for prey of their own prefer what they undo, unless it is much further round.
- Souls are a little dearer in return: 0.5 health and 4 % fervor each instead of 0.6 and 4.5 %, and every blade costs five souls more than the last instead of four. Without that, bots came two and a half waves further. With it, over 42 runs each, beginners fall at wave 16.1 (16.9 before), sensible players at 22.4 (22.1) and experts at 30.2 (28.7): the counters pay for whoever uses them.
- Rules in `src/game/counters.ts` and `wounds.ts`, numbers in `COUNTER`, `COUNTERS` and `UNDOING` (`src/game/config.ts`), wounds in `src/render/actors/wounds.ts`, effects in `src/render/vfx/counters.ts`, tests in `tests/counters.test.ts`, pictures from `pnpm verify:web --part counters`.
- A frame costs no more than before, not even with the warden and four brutes cracked all over right before the camera. The first version of the cracks took two milliseconds there; looking at 8 blocks around each point instead of 27 made up for it.
- Chosen with 18 of 20 points for feel, looks, cost and scope, ahead of *Thần Binh* (16; a weapon of the fifth tier awakens to a power of its own) and a sandbox with a combat inspector (11).

### 2026-12-24: Kiếm Trận, three sword formations

- One key, C, changes how the blades stand around the ronin, how they leave him, and what they do for him meanwhile. On a touch screen he taps the blades.
  - *Khổng Tước*, the peacock: the fan behind his back. All blades strike one enemy, and each does 10 % more for every one that struck it before.
  - *Kim Chung*, the golden bell: a ring that turns around him, points down, under a bell of light. It closes a second and a half after the blades come home. Then it takes one whole blow and throws back whoever stands near. In a volley each blade finds prey of its own.
  - *Nhạn Hành*, the wild geese: two wings from his shoulders. He runs 10 % faster. The blades sweep side by side and push along what they cut; for a lone enemy they close ranks.
- New to see: the bell of light, which shows its cast bands and bosses when it is struck, a drum of light of its own for each formation, thin ribbons while the blades change places, the formation and its name on the HUD. No new models and no new sounds.
- Rules in `src/game/formation.ts`, `places.ts` and `volley.ts`, numbers in `PEACOCK`, `BELL` and `GEESE` (`src/game/config.ts`), light in `src/render/vfx/formation.ts` and `bell.ts`, tests in `tests/formation.test.ts` and `balance.test.ts`, pictures from `pnpm verify:web --part formations`.
- Mean wave of death over 24 bot runs each: 20.9 as the peacock, 22.9 as the bell, 21.0 as the geese. The bell helps the clumsy most: 17.4 against 15.5 and 15.2 for beginners, 30.3 against 30.2 and 28.5 for experts. At first it was good for four waves more, whatever its rest and however slowly he ran under it; that it has to close first is what put it right, for now it is worth holding the blades back.
- Chosen with 17 of 20 points for feel, looks, cost and scope, ahead of *Tương Khắc* (16; slash, pierce and crush each strong against some enemies) and a sandbox with a combat inspector (11).

### 2026-12-24: Kiếm Linh, flying weapons with a spirit

- Nine new weapons in the manner of wuxia and xianxia, in place of nine flat plates with neon signs: *Nguyệt Đao* (moon sabre), *Kinh Lôi* (thunder sword, a thunder spear until now) and *Phá Sơn* (mountain breaker), each in three forms. Their ornament comes from the bronze drums of Đông Sơn.
- They live: up to nine parts float beside the steel, spread when he takes aim, close up and whirl in flight, and fly apart when two blades become one. Ribbons of silk hang from the pommels, and a flame burns along the outline.
- A drum of light stands behind the fan and flares when blades leave or come home. A thrust takes swords of light with it, a swing leaves its likeness in the air, a giant falls with a heavy blade, and the face of the drum is stamped into the ground.
- Damage, speed, reach and timing are untouched, so are all tests of the rules. New icons on the HUD.
- Design and limits in [flying-blades-plan.md](flying-blades-plan.md), code in *Flying weapons* in [ARCHITECTURE.md](ARCHITECTURE.md), models in `scripts/blender/models/blades.py`, tests in `tests/weapons.test.ts`.

### 2026-12-24: a new ronin

- The ronin has a new body, made in AAA Studio's Character workshop: straw hat, short jacket, wide striped trousers, wrapped arms, a painted scarf with torn ends. Hair, hems, sash and tassels swing by themselves.
- All fifteen movements are new. Hips lead, the blade follows; feet stay where they stand; cuts are fastest in the frame that hits. One movement runs into the next at about half the jolt it had before, and from a run into the first cut the point of the sword no longer whirls round him (change of speed from one frame to the next: 18 instead of 159 m/s).
- Tâm Ma wears the same body in ink.
- Sources in `scripts/ronin`, how it works in [ARCHITECTURE.md](ARCHITECTURE.md), what was tried in [rebuild-plan.md](rebuild-plan.md).
- 33,428 triangles instead of 23,868, and still 60 frames a second at 1600 × 900.

### 2026-12-23: Điềm báo, an omen over every zone

- From wave 11 on, every zone has an omen that changes one rule for all five of its waves. The three take turns; the seed of the run decides which comes first and which way round they go.
  - *Lôi Vũ*, thunder rain: lightning seeks the ronin every 3.3 seconds, a warning circle ahead of it. It strikes enemies far harder than him, so it pays to lead it onto them.
  - *Huyết Nguyệt*, blood moon: enemies move and recover faster, and souls heal twice as much.
  - *Nguyệt Thực*, eclipse: one stone lantern burns. Within its light he deals 40 % more damage, outside it 10 % less, and after 16 seconds its flame leaps to another.
- The omen crosses the pond with the wind of the new season. New: rain with ripples and wet stone, bolts from the sky, a red moon and its light on the water, a darkened sun, a ring of light round the lantern and the flame that flies from it, a line in the HUD, three sounds out of existing ones. Reduced motion turns the flash of the lightning off.
- Rules in `src/game/signs.ts` and `omens.ts`, numbers in `STORM`, `BLOOD` and `ECLIPSE` (`src/game/config.ts`), light in `src/render/palette.ts`, `world/rain.ts` and `vfx/beacon.ts`, tests in `tests/omens.test.ts`, pictures from `pnpm verify:web --part omens`.
- Over 400 bot runs the wave of death lies between 13 and 31, the median at 21. Of the waves under each omen, the storm ends 11 %, the blood moon 5 % and the eclipse 10 %. The worst single wave is still 20, with 21 to 27 %.

### 2026-12-23: Tâm Ma, the ronin's own reflection

- A second boss. It holds waves 10, 20, 30 and so on, and the Lantern Warden keeps 5, 15, 25. It has the ronin's body, drawn like ink with embers in the seams, and carries copies of his three best blades on its back.
- It fights as he does: slashes in twos and later threes, *iai* (one step along a painted strip, right through him), and its blades, which fly out one after another, stay in the ground around him, and come home all at once through his back.
- Throw a volley while it is only waiting and it dashes clear. Throw it while it recovers and every blade lands. It stands open for about a second after everything it does.
- At half its health it remembers all six blades and learns *Tam Ảnh Trảm*: it goes up in smoke, shadows cross the pond from all sides, and the last of the seven is no shadow. Meanwhile it can be neither hit nor locked on.
- New: four Blender clips for the ronin (`prowl`, `iai_windup`, `iai`, `awaken`), ink afterimages, waiting shadows, trails and strips for its blades, a banner for its second phase, "Defeat your reflection" as the goal. The sounds are existing ones at other pitches.
- What both bosses share now lives in `src/game/enemies/boss.ts`. Rules in `rival.ts` and `fangs.ts` next to it, light in `src/render/actors/rival.ts` and `src/render/vfx/rivalry.ts`, tests in `tests/rival.test.ts`, pictures from `pnpm verify:web --part rival`.
- Over 280 bot runs the wave of death lies between 13 and 31. The median is still 20, and the worst single wave still takes 21 % of them: it is wave 20, where the reflection comes for the second time. A fight with it takes about half a minute.

### 2026-12-23: waves without end, and a leaderboard

- One run is one count of waves, "Wave 17" instead of "zone 4, wave 2 of 5", until the ronin falls. Enemies grow with every wave instead of in a leap every fifth. The seasons, the warden in every fifth wave and the lotuses keep their rhythm.
- He grows too. *Tôi Luyện*: every wave survived adds 3 % damage and 3 health for good. Ranks go on after *Hồn Chủ* as II, III and so on. The HUD shows the sum of it as "Power ×1.84".
- A leaderboard for all time and one for the week: wave, then points, then the shorter time. After the first fall it asks for a name, later runs are entered by themselves. It opens from the title and from the end screen and marks the player's own line.
- `server/` is the board: Node and SQLite, no packages, a second container in the same pod. It turns down results no run could reach. Without it the game plays on.
- Over 100 bot runs the wave of death now lies between 14 and 33, median 20, and the worst single wave takes 21 % of them. Before, 95 of 100 fell at the bosses of waves 10, 15 and 20.
- The best score saved in the browser under the old rules is not carried over; the farthest wave is kept instead.
- Plan, limits and what comes next: [endless-plan.md](endless-plan.md). Tests in `tests/waves.test.ts`, `runs.test.ts`, `skill.test.ts`, `board.test.ts` and `board-runs.test.ts`.

### 2026-12-23: a paper umbrella that charges

- A fourth lesser enemy, *Tán Quỷ*, built in Blender (`scripts/blender/models/kasa.py`): an old rain umbrella with one eye, a tongue and a single leg. It hops about out of reach, shuts tight, bursts open and skims over the water as a spinning blade, along a painted strip that vanishes under it.
- A light blow does not stop the rush, a heavy one does. Afterwards it reels, takes a third more damage and does not flinch out of it.
- It never sets out against a stone lantern of its own accord, but whoever steps behind one while it takes aim sees it crash and reel twice as long.
- It joins in the third wave. From the third zone on it comes straight back once. At most two rush at the same time.
- Damage to the ronin now grows by 1.45 a zone instead of 1.4, which keeps the bots' share of zones won about where it was.
- Fixed on the way: a shade could go up in smoke in the middle of its own attack and leave the warning behind.

### 2026-12-23: a season that passes over the pond

- When the warden has fallen and his zone is announced as conquered, the season he held goes: a ring of wind breaks out where he fell and runs over the pond to the last tree. Behind it everything belongs to the next season, ahead of it still to the old one. Snow, ice, the colour of the water, lotus pads and reeds all follow it from place to place, and the crowns of the trees are torn off and grow again.
- The front carries a breaker of petals, maple leaves or snow, lifts what floats on the water, pushes a wave before it and nearly blows out the lanterns. The camera steps back and down to show the whole garden (not with reduced motion), and the wind can be heard to rise and pass.
- The seasons chosen by hand arrive the same way, from the ronin outwards, faster and without the camera.
- One place decides what a spot on the ground looks like: `SEASON_GLSL`, `passed()` and `gustAt()` in `src/render/environment.ts`. Leaves in `src/render/world/weather.ts`, light in `src/render/vfx/passage.ts`, tests in `tests/season.test.ts`.
- The pause after a zone is 0.6 s longer, so the front is gone before the lotuses open.

### 2026-12-23: Phúc lành, a gift out of three lotuses

- Before waves 2 and 4 of every zone, and before wave 1 from the second zone on, three lotuses open on the pond. Each holds a gift that lasts for the run. Standing in one for a moment takes it and the others close; running across is not a choice. There is no menu, so it plays the same with keys and by touch. The next wave waits, for fifteen seconds at most.
- Eight gifts, each up to level III: *Phong Bộ* (the dash cuts), *Lôi Ấn* (critical cuts leap on as lightning), *Tam Nguyệt* (two lesser crescents), *Minh Kính* (longer still water), *Hồn Hỏa* (fervor lasts), *Huyết Liên* (souls heal more), *Ngự Kiếm* (stronger, quicker flying blades), *Thiết Cốt* (health and armour).
- New: petals that unfold from the water, a sign of light over each lotus, a seal that shows how much of the choice is made, a burst as the gift goes into the ronin, lightning, blades of wind, a camera that leans towards the lotuses. The HUD writes what each holds above it, and lists what he has, also on the pause and end screens. The sounds are existing ones at other pitches.
- Rules in `src/game/blessings.ts` and `src/game/thunder.ts`, numbers in `OFFER` and `GIFTS` (`src/game/config.ts`), light in `src/render/vfx/lotuses.ts` and `lightning.ts`, signs in `src/emblems.ts`, tests in `tests/blessings.test.ts`.
- To make up for the gifts, enemies now gain health by 2.7 instead of 2.2 per zone and damage by 1.4 instead of 1.3. Balance over 120 bot runs: zones 1, 2 and 3 are won in 99, 91 and 63 % (before: 99, 89 and 64 %).

### 2026-12-23: elites with traits of their own

- Elites used to be larger copies of the others. Now each has one of three traits, dealt out in turn so that the first zone shows all of them:
  - *Hộ Hồn* shields every ordinary enemy within 4.8 m: only 35 % of a blow gets through. When it falls, those behind it reel for a second.
  - *Bạo Hồn* leaves its core behind. It bursts 1.3 s later and hurts the ronin and enemies alike, so it pays to lead a crowd into it. Cores set each other off.
  - *Ảnh Hồn* turns to smoke every few seconds and takes shape again behind the ronin, where a pool of ink has announced it.
- New: a gold seal on the ground with threads to everyone it protects, a cracking core, smoke and a whirl of ink, health bars that are always there and wear the colour of the trait, a note the first time each appears in a run. The sounds are existing ones at other pitches.
- Rules in `src/game/enemies/traits.ts` and `src/game/cores.ts`, numbers in `AEGIS`, `VOLATILE` and `SHADE` (`src/game/config.ts`), light in `src/render/vfx/traits.ts`, tests in `tests/traits.test.ts`.
- Balance over 120 bot runs: zones 1, 2 and 3 are won in 99, 89 and 64 % (before: 100, 84 and 58 %).

### 2026-12-23: Phệ Hồn Trảm, the soul-devouring cut

- Every soul devoured also burns in the edge of the katana, from the guard towards the point. Twelve fill it, and the next finishing cut lets them fly: a crescent that goes straight on for 13 m, through everyone in its way, and breaks the bolts it meets.
- The katana itself is the gauge, with a small one of the same shape beside the souls in the HUD. New: a flame along the blade, the crescent with its shreds and wake, ripples under it, brighter slashes as the edge fills, two sounds, a note the first time in a run.
- Rules in `src/game/crescent.ts`, numbers in `CRESCENT` (`src/game/config.ts`), light in `src/render/vfx/crescents.ts`, tests in `tests/crescent.test.ts`.
- Each upgrade so far had made the game easier, so enemies now gain health by 2.2 instead of 2.1 per zone. Over 120 bot runs zones 1, 2 and 3 are won in 100, 84 and 58 % (before: 99, 92 and 68 %). About 33 crescents fly in a run and deal 6 % of all damage.

### 2026-12-23: Tĩnh Thủy, still water

- A dash that begins at most 0.18 s before the blow it avoids stills the pond for 1.7 seconds, at most once every six. Enemies, their warnings, bolts and shockwaves drop to a quarter of their pace; the ronin and his blades do not. The dash is ready again at once, and every slash of the katana is a critical one.
- The season loses its colour, and only danger and souls keep theirs. A ring of bent light runs through the picture, drops and petals hang in the air, and the music sinks under water. The first one in a run is explained by a note.
- The enemies still move in whole ticks, only fewer of them, so none of their rules changed. Views draw them with `foeAlpha` and `foeDt` (`src/render/contracts.ts`).
- Rules in `src/game/still.ts`, numbers in `STILL` (`src/game/config.ts`), picture in `src/render/stillness.ts` and `post.ts`, tests in `tests/still.test.ts`.
- Balance over 120 bot runs: zones 1, 2 and 3 are won in 99, 92 and 68 % (before: 99, 89 and 61 %). The bot does not aim for it and still gets about ten in a run.

### 2026-12-23: an art for the warden of each season

- Once his lantern burns red, right after the roar and then every fifteen seconds, the warden drives his sword into the pond and calls on his season. Three figures appear one after the other, and each strikes a moment later:
  - Spring, *Vạn Hoa Lạc*: a ring of blossoms round the ronin, then one over his heart with a wider ring, then the first again.
  - Autumn, *Hồng Diệp Trảm*: two, three, then four cuts across the pond that meet where he stands.
  - Winter, *Băng Hoa Trận*: six arms of ice round the warden that turn by half a step each time.
- Every figure leaves room within reach on foot. The warden stands still meanwhile, and breaking his balance ends it.
- New: a Blender animation (`art_windup`, `art`), solid petals and ice crystals, cuts of light, three sounds, the name of the art under the boss bar, a slightly wider camera.
- Rules in `src/game/enemies/arts.ts`, light in `src/render/vfx/arts.ts` and `growths.ts`, tests in `tests/arts.test.ts`.
- Balance over 120 bot runs: zones 1, 2 and 3 are won in 99, 89 and 61 % (before: 99, 87 and 55 %). His second phase runs at 1.28 times the pace instead of 1.22, because he is open during the art.

### 2026-12-23: Kiếm Luân, the blade wheel

- Fervor above one half can turn the whole fan into a wheel around the ronin (R, L or the Wheel button). It cuts everyone in reach, draws light enemies in and shatters bolts. He can still move, dash and slash.
- It burns fervor; souls devoured meanwhile keep it turning, for seven seconds at most. Pressing R or E lets the blades go, each at prey of its own, and the usual recall and cleave follow.
- New: ground circle and spray, ribbons along the edges, three sounds, a prompt over the fan, a notch on the fervor bar, a touch button, a wider camera while it turns.
- Rules in `src/game/wheel.ts`, numbers in `WHEEL` (`src/game/config.ts`), light in `src/render/vfx/wheel.ts`, tests in `tests/wheel.test.ts`.
- Balance over 120 bot runs: zones 1, 2 and 3 are won in 99, 87 and 55 % (before: 98, 77 and 50 %). The wheel deals 19 % of all damage.
