# Architecture

Hồn Kiếm is split into layers that only depend downwards. Each can be worked on, tested and replaced on its own.

| Layer | Folder | Depends on | Job |
|---|---|---|---|
| Simulation | `src/game` | nothing | Rules of the game: movement, blades, enemies, waves, progression. Plain TypeScript, fixed 60 Hz ticks, seeded randomness. |
| Rendering | `src/render` | `src/game` types and config | Draws the simulation with Three.js. Never changes it. |
| Sound | `src/audio` | `src/game` types and config | Synthesises every sound and plays the simulation's events and the music. Never changes the simulation. |
| Interface | `src/ui` | the HUD store | React. Reads `HudState`, sends `GameCommands`. Never touches Three.js. |
| Words | `src/i18n`, `src/modes.ts`, `src/flags.ts` | nothing | Every text of the page in Vietnamese and in English, the ids of the three modes, and what is not open to everybody yet. |
| App | `src/engine` | all of the above | `GameApp` owns the renderer, the loop, input, and cleanup. |
| Net | `src/net` | the HUD store, `server/protocol.ts` | `Ladder` keeps a ticket ready, hands runs in, loads the boards and looks after the player's own line. Every failure ends as a line of text in the HUD, never as an error. |
| Board server | `server`, but not `server/world` | Node alone, and the rules of the game as one file | Plays every run again and keeps the best one of every player. |
| Open world | `src/world` | `src/game`, which it only draws from | Rules and protocol of the open world, which its server and the page share. |
| World server | `server/world` | `src/world`, `src/tower`, PostgreSQL | Simulates the areas and the arena, and keeps characters and accounts. |
| Assets | `scripts/blender`, `scripts/ronin`, `scripts/assets` | Blender 5.2, except for the ronin | Python models, and the ronin with his clips, exported to `public/assets/*.glb`. |

## Contracts

- `src/game/types.ts`: simulation state, events, player input. Start here.
- `src/game/config.ts`: every tuning number that more than one module needs.
- `src/game/callings/calling.ts`: all that the rules ask of whoever fights in the Tower.
- `src/render/contracts.ts`: `SceneSystem`, the interface each visual feature implements, and `RenderContext`, what it is given.
- `src/ui/store.ts`: `HudState` and `GameCommands`.
- `server/protocol.ts`: what the browser and the board server say to each other.
- `src/game/replay.ts`: `replay(tape, seed, mostTicks)`, all that the board server knows of the game. It has to stay as it is, because the server also calls it in older versions of the rules.
- `scripts/assets/contract.json`: names, clip lengths and budgets each GLB must meet. `pnpm assets:check` enforces it.

## Conventions

- Metres, seconds, radians. Y up, gameplay on XZ. `facing` 0 looks along +Z and turns towards +X.
- In Blender: Z up, characters face -Y, and their left hand is on +X. The exporter converts, so in the game they face +Z.
- The walkable surface is y = 0. The pond surface is `WATER_LEVEL` (-0.06), so stepping off a slab reads as walking on water.
- The arena is a circle of radius 15 around the origin. The camera looks from +Z towards -Z.
- vitest runs test files side by side, and the tests of one file one after another, so a simulation of several seconds gets a file of its own. In its loop it looks at the enemies without building a list on every tick. `quickModules` in `vite.config.ts` halves what the rest of it costs.

## Words

Whatever the player reads belongs in `src/i18n/en/<area>.ts` and `src/i18n/vi/<area>.ts`. English is the measure: a line that is missing in the other language, or that wants other things filled in, is an error of types. `glossary` holds the one name each thing has. Sentences take their names from there.

- **In a component:** `const t = useT('tower')`, then `t('title.best', { floor, points })`. It draws again when the language changes.
- **In plain code:** `t(key, …)` from `src/i18n`, which goes by the mode being played.
- **How many:** a line of the form `{ one: '{n} mark', other: '{n} marks' }` picks its form by `n`. Numbers and dates are written as the language writes them.
- **Loading:** each language is a file of its own, fetched when it is first needed. What only the open world says is a second one (`openWorld.ts`), which nobody loads for the tower. A new area goes into `index.ts`, or there if the open world alone names it. `main.tsx` asks for the first one, and for the other if it cannot be had. What is on the page is drawn again when a dictionary arrives. `worldPage` waits for the one of the open world.
- **Without a dictionary:** the lines of `carried.ts` are in the page itself, in both languages. What is said while the game loads belongs there, and what is said about a failure, because the dictionary may be what could not be fetched.

`Settings.language` holds in every mode. Whoever has chosen none reads in that of the browser (`browserLanguage`): Vietnamese if it asks for that before English, else English. With the switch `languages` closed nobody can choose: the tower speaks English and the open world Vietnamese, which is why every call names its mode.

On screen a wave of the tower is a floor (`Tầng`, `Floor`), and every fifth one a lord's floor (`Tầng trùm`). In the code, and in the texts that have not been moved yet, it is still a wave.

What the rules call things is English, and stays in `src/game/config.ts`, because it counts towards their hash. The interface goes by the id instead: `t('foes.husk')`, `t('gifts.gale')`. `ui/lords.ts` finds the line for a lord by what the rules call it. News of a fight is made in `ui/notices.ts`: `GameApp` hands on what happened, and the words are only picked as they are drawn, so they change with the language in the middle of a run. `tests/hud-words.test.ts` holds the English lines against the rules.

**The rules and the server of the open world speak in codes.** `src/world/say.ts` names a line of the dictionary and what goes into it: `say('receipts.opened', { what: thing('sun'), ash: 60 })`. That is a `Saying`, and a receipt, a refusal (`RuleError`), a note, a line on the canvas, a hint of a lesson and what a dungeon asks for all carry one.

- **Who reads it:** `useWords(hero)` in a component and `wordsNow(hero)` in plain code, both in `src/ui/words.ts`. The page chooses the language and the class. The server never does.
- **Names of people** go in as `{ id, name }`. They are never put into other words, and React escapes them. Erasing somebody finds them by the id.
- **The sentence of before** goes along as `message`, in Vietnamese, beside `said`. A page from before the codes shows it, and a page of today shows it when it meets a code it does not know. Both are only added, so the version of the protocol stays. The sentence can go once no page from before the codes is served.
- **Who may be named:** the areas in the book of `say.ts`, and nothing else. `tests/world/codes.test.ts` finds every code in the source and fails for one without words in both languages.

**A class says some lines in its own words.** They stand beside the common line, as `cut_fist` and `cut_seal` beside `cut`, and `useLines(hero)` and `useWords(hero)` take them by themselves. A receipt from before the codes is a sentence and nothing else. `voice(calling)` in `src/world/voice.ts` finds those by the whole line, or by what stands between two points, and never looks inside one. `tests/world/voicePages.test.ts` draws every page for a fighter with fists and one with seals and fails when a sword is left. It draws them all in English too, and fails for a Vietnamese word that is no name (`tests/names.ts`).

**What the server or a save holds as a sentence is a value.** The names of guardians, medals, trips and callings go over the wire and into the books in Vietnamese and stay so. The page finds the line for them (`nameOf`, `standingOf`, `medalSaid`).

`tests/words.test.ts` counts the texts each file still says by itself and fails when a file gains any. `WORDS=write pnpm exec vitest run tests/words.test.ts` writes the numbers down again. Text in `src/game/config.ts` is part of the rules a run is held against and is not counted.

## Switches

`src/flags.ts` lists what is built, and whether it is open to everybody. `?try=pseudo` in the address turns a closed one on for this tab, and `?try=-clips,-scenery` shuts two open ones, to see the game as it was before. The tab keeps what it was asked for across a reload, and an empty `?try=` forgets it. The name of one that has opened since does no harm there. All are read once. `pseudo` only works under `pnpm dev`: it makes every line of the dictionaries a third longer, with more accents and in brackets, so that what does not fit or is still in the code shows.

Open to everybody are `languages`, `hub` (not in the desktop build), `footwork`, `scenery`, `clips`, `tower`, `keys`, `feel`, `layers`, `tower_layers`, `fist_real`, `seal_real`, `figures`, `felled`, `tower_classes`, `ordeal`, `escapes`, `tells`, `winded`, `banner`, `moonlit`, `overhead`, `regrip`, `pairs`, `reels`, `foils`, `lamps`, `mends`, `amounts`, `shine`, `heat`, `swells`, `beckons`, `midway` and `refusals`. Closed is `pseudo`, a tool.

The open world has switches of its own on the server: `WORLD_FEATURES`, read by `server/world/switches.ts`. Most name a feature of the fighter (`src/world/journey.ts`); `account`, `tower` and `season` are switches of the server, the last two need `account`, and `all` leaves all three out. A page shows what the server says is open, and a server that lacks a feature keeps what was saved under it.

## Frame

1. `GameApp` steps the simulation as many 1/60 s ticks as real time requires, at most five.
2. Events from those ticks go to the sound and to every system's `onEvent`, in order.
3. `Environment` blends the season palette. Each system's `update` runs: world, then actors, then effects.
4. The camera moves. `beforeRender` runs, for off-screen passes such as the pond reflection.
5. `PostPipeline` renders the HDR scene, the bloom chain and the final grade. Each pass is enclosed in `ctx.meter.begin` and `end`, which count what it draws.
6. About 12 times a second, a snapshot goes to the HUD store.

Views interpolate positions between `px/py/pz` and `x/y/z` by `frame.alpha`, so motion stays smooth on displays faster than 60 Hz. Enemies, warnings, bolts and shockwaves are drawn with `frame.foeAlpha` instead: in still water they take one step in four ticks, and the picture has to spread that step over all four.

## Waves

One number, `wave.number`, counts without end. `zoneOf`, `stepOf`, `isBossWave`, `foeHealth` and `foeDamage` in `src/game/config.ts` derive everything else from it.

Five bosses take turns: `enemies/warden.ts`, `enemies/rival.ts`, `enemies/dragon.ts`, `enemies/giant.ts` and `enemies/fox.ts`. The warden is always the first, and the seed of the run decides in what order the others follow (`lordOf` in `signs.ts`). Five of them over four seasons, so in time everyone is met in every season. `enemies/boss.ts` holds what they share: the name over the pond, attacks that do not repeat, a balance that breaks, the second phase. The rival wears the ronin's body (`actors/roninMotion.ts` and `outfit.ts` move and dress them both), tinted like ink, with a fan of its own from `enemies/fangs.ts`.

The dragon is 18 metres long, but to the rules it is only its head, which can be struck wherever it is above water. `SimState.dragon` holds what the picture needs beyond that: where the ring it lies in has its middle, and how tight it is drawn. It has no clips. `actors/wake.ts` remembers the way the head has come, and `actors/dragon.ts` lays thirty bones along it, in arches that stand still while the body swims through them; near the ronin they go under his feet. `SimState.billows` are its walls of water, straight lines with a gap that cross the pond. `vfx/billows.ts` draws them exactly there.

The giant skeleton is nine metres tall and never leaves its place at the end of the pond. To the rules it is one part of itself at a time: its breast behind the ribs, which let half of a blow through, or the hand, the arm, the two palms or the head that has just struck and still lies there. `SimState.giant` says which, where it goes, how the sweeping arm is turned, and what cage stands. The arm is as long as the picture has it, so it strikes on the very tick on which it is seen to pass. In a cage `constrain` holds the ronin between the ribs, but not in the gap, and a dash slips through.

It has no clips either. `actors/postures.ts` turns what the rules say into a `Pose`, which is no more than a lean, a gaze, an opening of the jaw and two places for the hands, and `actors/colossus.ts` puts 76 bones where they have to be for that: a spine that bends, arms of two bones with shoulders that give, fingers that curl, a necklace that swings. Poses blend into each other, and a hand on its way from one to the next goes in an arc. `actors/bonefall.ts` lets go of all of it: the bones fly out of the pond when it rises, and fall back when it dies. `actors/ossuary.ts` draws the ribs and the skulls it spits, each kind in one draw call. In winter the ice breaks round it (`uHole` in `world/water.ts`).

The nine-tailed fox carries `SimState.fox`: how many tails burn, how still the pond is, and the maze if there is one. Her tails follow her health, so `countTails` (`maze.ts`) only compares the two and lets go of what hung on each. In the maze (`Mê Hồn`, all of it in `maze.ts`) the rules know a `DenState` for everyone who sits round the dais, one of them `real`. She herself is taken to that place, and nothing can strike her there but what goes through her den: `cutDens` for the katana, `cutBySteel` for whatever flies. Each den paints its own strip and leaps along it when it is due. A shadow that is struck paints a circle and bursts. If the fox reels, kneels or falls, all of them go.

What tells them apart is the picture, and nothing but the picture: `actors/fox.ts` draws the shadows with the same shape, light and fires, but takes them out of `LAYER_REFLECT` and lets them cast no shadow. Meanwhile `world/water.ts` stills the waves (`uStill`), turns the pond into a mirror, thaws the ice, and lets it well up over the stones as for the dragon, so that no stone lies where a reflection ought to be; the camera steps back until all of them are in the frame (`MAZE`). On the lowest quality there is no mirror, and `actors/likeness.ts` draws her upside down on the surface of the water instead. So nobody has to guess there either.

Her body moves by seventeen clips, and her tails by themselves (`actors/tails.ts`): five links each, held like a fan whose spread, lift and curl belong to whatever she does, every link on a spring and a little later than the one before it. A tail that strikes goes over her head, grows to four and a half times its length and lies on its strip on the tick on which the rules let it fall. Its tip says where its fire burns, and `vfx/fox.ts` draws all of the fires in two calls, those of the shadows apart, because they must not be in the mirror either.

While the dragon is about, `world/water.ts` lifts the pond by eight centimetres, just over the top of the stones. A sheet covers the hole the platform leaves in the water, ice breaks up, and whoever reads `uWaterLevel` follows: wet edges, lily pads, the mirror.

From wave 11 on each zone has an omen (`omens.ts`). It belongs to the clock of the enemies, so still water slows it as well. What it changes for others is asked for in `signs.ts`: `haste`, `mercy` and `guidance` are 1 without one. The picture follows through `paletteOf(biome, omen)`, which lays a veil over the season; leaves and flowers stay as they are.

## Heaven tries him

`promote` in `progression.ts` notes in `World.director.trial` which rank he is to be tried for. Nothing happens before the wave is over: `pause` in `waves.ts` asks `beginOrdeal`, and as long as `SimState.ordeal` is there, neither the clock of the next wave nor the lotuses move on. The gift that was due waits in `director.gift`.

`ordeal.ts` owns its course: `gathers`, `falls`, `passes`. A bolt is an ordinary circle on the ground whose owner is the ordeal, so it is painted, slowed by still water and wiped like all others. The circles in `Ordeal.marks` are meant for him and go after him until `ORDEAL.locks` before they fall. The strays beside them stay where they are. `fates` keeps what became of each bolt, for the HUD and for the sum at the end.

`bolts.ts` holds what a bolt from the sky does, whether the ordeal or a storm has sent it. `comeDown` asks whether his sword is up. `parry.ts` knows lightning as `SKY`, an opponent without a body: `watchBlades` counts down to it as to any blow, the same ring closes, and the same press answers it. What he has caught is a number, `SimState.laden`. After the blades have moved, `letFly` reads the blows of this tick from the events and spends one of them on each. The lightning that leaps from there is `thunder` as after a critical cut, its source `levin`.

The picture hangs on one uniform, `uHeaven`. The sky dome winds its clouds about an eye (`HEAVEN_GLSL` in `environment.ts`), placed so that the mirror shows it right behind him, `lights.ts` takes the light back, and `water.ts` lets the pond well up over the stones and lie almost still. On the lowest quality there is no mirror. There the water asks `heavenAt` by itself which clouds it looks up to.

## Who strikes next

`enemies/director.ts` keeps a crowd readable. All of it is worked out from the state of the moment, so there is nothing to keep or to clean up.

- `mayWindUp`: at most three melee attackers wind up at once, two beside the warden. Bosses have a place of their own.
- `mayShoot`: at most two shots are in the making, and a new one may begin only if it sets out 0.35 s before or after every other one. Bolts and the rush of an umbrella count alike. A new attack from afar goes into `RANGED`.
- `goesRound`: of the husks around him the two closest to his back go there, as long as somebody stands before him. `cooldown` runs on below zero while a husk waits, and that is its patience.

## Flying weapons

The simulation knows a blade as a point with an attitude, a family, a tier and a phase. Everything alive about it belongs to the picture.

1. `scripts/blender/lib/forge.py` numbers the parts of a weapon and writes that number into every vertex (`_PIECE`), and how each part moves into the extras of the node: `pieces` holds 13 numbers per part, `silks` five per ribbon. `src/render/actors/living.ts` and `silks.ts` read them in the same order. `tests/weapons.test.ts` checks that model and shader agree.
2. `Pieces` (`living.ts`) works out ten matrices per weapon, and the vertex shader moves the parts. A weapon stays one draw call for its steel and one for its light, however many parts it has.
3. The picture's alpha is not transparency. It is 1 on plain steel and lower where the paint glows, so `assets.ts` decodes pictures without multiplying colours by it.
4. `BladeView` (`bladeView.ts`) turns the phase of a blade into a mood: how brightly it burns, how far its parts spread, how fast they whirl. The table `MOOD` is the place to tune that. The light of a blade tells its family (`FAMILY_COLORS` in `palette.ts`), its strength the tier (`TIER_GLOW`), and gold belongs to the last one. At rest there is no outline; it burns only in flight, and as an ember on the family that undoes the enemy in sight.
5. What is made of light and shared by several effects comes from two pools in the kit: `kit.seals`, the face of a bronze drum (behind the fan when it flares, under the wheel and the one great sword), and `kit.phantoms`, swords of light (`vfx/phantoms.ts`). Each is one draw call for all it shows. The drum is drawn beneath the enemies' warnings, never over them.
6. Metal mirrors a sky of its own (`night` in `bladeView.ts`): one hard bright band on black, bent along the blade, so that a flash runs over it when it turns. `BLADE_METALS` says how polished each material is.
7. **Where a blade is shown is not where it is.** The simulation keeps the fan close to his back, and volleys start from there. `src/render/stage.ts` opens it wider, draws it larger, and turns it so that it never stands more than 40 degrees edge-on to the camera. A blade that takes aim slips back to its true place within 0.2 seconds, and one on its way is never moved. A blade at rest or taking aim that hides an enemy who is about to strike lets two thirds of the picture behind it through. `createBlades` brings `ctx.stages` up to date once a frame; whoever draws a blade or something at it asks `Stage.show`, never the state. Behind the blades at rest lies a wash of ink (`vfx/wash.ts`), and under the wild geese it lies on the ground.
8. What has to be sculpted, the dragon, the bird and the turtle, comes out of a mould. `lib/sculpt.py` keeps a block of space that knows how far away the surface is, melts shapes on it and carves others out, and casts the rest with as few triangles as asked for. `lib/heads.py` describes the creatures that way. `Blade.cast` paints it like everything else.
9. The lightning in a split blade is part of the blade. The workshop marks the floor of the cleft with a material of its own (`M_Storm`) and writes its size into the extra `cleft`; the shader (`actors/storm.ts`) draws a bolt there that keeps changing its shape. It costs no draw call.

Tâm Ma carries the same weapons, on a stage of its own, where none of them may hide the ronin. The tint differs, nothing is written round them at rest or when they take aim, and in flight they leave soot instead of a dragon: they strike in the instant they leave his hand, and no picture may promise a blow that has already fallen.

## Strokes of the brush

What a sword does is written in ink. The straight swords have a dragon from the third tier on (`hasDragon` in `vfx/blades.ts`).

1. `brush.glb` is one card with one picture of 1024 x 2048 pixels in a single channel: twenty-one marks, from a wet stroke to the head of a dragon. They were drawn in black on white (`docs/concepts/prompts/ink-*.txt`), and `scripts/blender/models/brush.py` cuts them up and lays them out. Where each one lies is in the extras of the node. `vfx/brush.ts` reads that and holds the GLSL all ink has in common. Ink never fades as light does: it wears away from its edges, along the hairs of a dry brush.
2. There are two batches of one draw call each. `kit.strokes` holds strokes along a path (`vfx/strokes.ts`, a strip like that of the ribbons), and `kit.inks` single marks that stand in the air (`vfx/inks.ts`). Both lie beneath every warning: ink under a red field makes it stronger, light over it would drown it.
3. `vfx/coils.ts` winds one stroke for every tier round a sword at rest, and lets them run up into its point when it takes aim. `vfx/thrusts.ts` draws the light on that point, the dragon on the way out, and with a dry brush the rest and the way home. `vfx/bites.ts` takes over its head a moment before the blow: it waits at the skin of the prey with open jaws, and the event `hit` snaps them shut. The body ends there and goes when the head goes. It is a `Trail` with a `Sway`: the way the sword has come, moved aside in waves that belong to places. So it stands still in the air while its skin slides along it.
4. `vfx/clear.ts` says what no stroke may hide: whoever winds up or is on his way to the ronin, and the ground at his feet. Of a stroke in front of such a foe a third to two thirds stay, by his size. While a blow is about to reach the ronin himself, no stroke may be brighter than the warning. What is written in flight and every single mark go through `Clear.veil` or `Clear.dim`. Strokes at rest go by `Clear.calm` and by how far their sword is let through, and the soot of Tâm Ma by nothing.
5. The event `hit` says who was struck and not by which sword. `BladePoses.credit` finds that out, first of all effects, from the list every blade keeps of those it has struck on its way out (`BladeState.struck`). The others read `blades.striker`. Blows on the way home belong to nobody.
6. With reduced motion strokes at rest stand still, lightning keeps one shape, in the steel and where a sword strikes, and nothing there turns white.
7. A `Pen` (`vfx/pens.ts`) writes one stroke from where the brush is set down to where it lifts off, and shows as much of its mark as the sword has come along. `vfx/sweeps.ts` uses it for sabres and heavy swords, `vfx/thrusts.ts` for the slender one, `vfx/myriad.ts` for the fall of the great sword. `vfx/homeward.ts` leaves dry hairs on the way home. Single marks that live for a moment, feathers, crowns, cracks and swirls, are `kit.stamps` (`vfx/stamps.ts`): they fly, sink and turn, and are drawn as prints.
8. `vfx/spirits.ts` draws the three creatures, `vfx/pages.ts` the strokes behind the blades in the book. Both only use the two batches there are.
9. The signs of the nine weapons on the screen are not drawn by hand. After a change to `blades.glb` run `node scripts/assets/glyphs.mjs`, which writes `src/ui/parts/glyphs.ts`.

### In the open world

`WorldKit` (`render/worldKit.ts`) holds the same pieces for the open world, opened once with the area, and `WorldEffects` hands them to the callings (`worldFists.ts`, `worldFistSkills.ts`, `worldSeals.ts`, `worldSealSkills.ts`, `worldFlights.ts`, `worldInk.ts`). A new skill takes what it needs from there and brings no batch of its own.

1. **Fixed sets.** Every piece has an upper limit and is one draw call, or none while nobody uses it. Nothing is made while people fight, and what does not fit is left out.
2. **His own first.** Whoever sets off an effect says whose it is (`whose.own` in `vfx/pool.ts`; `WorldEffects.receive` does it for every event). In a full pool the effects of others go first, and never one of his for theirs. What is shown anew for every frame has to be shown for him first. In the Tower everything is his own.
3. **One table of colours.** `inkFor` in `worldInk.ts` gives the colour of a ring, a hit, ash or a seal, in every area. Slash, pierce and crush have theirs, everything else is the light of souls, and only danger is warm. `tests/world/effects.test.ts` looks at every colour in the frames after every deed of every calling, down to the sparks and the ash, and fails if a piece is drawn that it cannot read. It allows one exception: the dust under a fist fighter has the colour of sand (`DUST` in `worldFists.ts`).
4. **Under every warning.** `kit.marks` and `kit.faces` lie beneath the dangerous ground (`WorldGround`) and the telegraphs. What a rival leaves there goes to `kit.dangers`, above both his marks and theirs. Wind that goes round close to the ground is drawn beneath them too (`kit.gusts`). What stands in the air on somebody, like the star of a drum, is thin enough to see him through it.
5. **Ink that reads.** Ink has no light and covers 92%. `brushed`, `drum` and `loop` in `vfx/glints.ts` draw the ink and the light in it as one thing. A ring of sawteeth is one mark as well (`marks.teeth`).
6. **Low quality.** `kit.plain` says that walls of dust and splinters stay away. Ghosts of a dash are two there. The great sword costs 12 MB of pictures from the moment it is first called.
7. **A dash of bare feet** leaves its dust by the ground he has really covered (`Run` in `worldFists.ts`), not by the time his pose began. So nothing rises where a wall stops him, two dashes in one pose are two, and one that a late region shows twice is one. The way he goes is where he looks, in a match as well.
8. **What stays for seconds is written anew for every frame.** The ward of a fist fighter and the ground he has broken (`worldFistSkills.ts`) hold no mark of the pool. They know when they began, by the clock of the region, and `draw` asks how far they have come. So a page that hears of them late shows them as they are by then, his own page begins them by itself and the word of the region only confirms them, and what the region never confirms goes away. The light on his arms and fists is where the bones are (`Field.hands`), not where a table thinks they might be.
9. **A circle has one owner.** `WorldSeals` draws every circle and alone knows where it lies. A skill of a master of seals (`worldSealSkills.ts`) tells it to `move`, `grow` or `spend` one, and says for each frame how large and how bright it is meanwhile. Her own page does so before the region has answered. Until `agree` a late beat from the old place does not pull the circle back, and `restore` undoes what the region never confirms. The band of Đại Trận is the face of a drum of which only the part outside the first rim is drawn (`from` in `kit.faces`), so nothing ever lies over those who stand in the middle.

## Formations

`places.ts` says where blade `slot` of `count` belongs in each formation, as a pure function of the ronin's position, his heading and the time. `homeOf` in `fan.ts` asks it for blades at rest and on their way home, and glides from the old place to the new one after a change. The rival's fan uses the same functions and always stays in the fan.

A volley keeps the formation it was thrown from (`World.volley.formation`), so changing while the blades are out alters nothing for them. A released wheel counts as the bell. What a formation does for the ronin meanwhile is in `formation.ts`: `swiftness` for the geese, `takeBlow` for the bell, which `strikePlayer` asks before any damage is done. The bell only notes the blow; it answers in `ringOut`, when the blades have their turn, so that enemies are never struck in the middle of their own.

`formation.restLeft` is the only clock of the bell. It runs down from `BELL.rest` after a blow and does not get below `BELL.close` until the ring is together, and the picture and the HUD read it through `bellClosed` and `bellRested`.

## Sword fingers

A volley leaves on the press, as it always did. `holdOn` (`volley.ts`) looks at the key again 0.2 seconds later, before the first blade is due: if it is still down, the phase `flying` becomes `pointing` and his action `point`. So a tap costs nothing, and a hold needs no key of its own. Whoever reads `PlayerInput.volleyHeld` gets it from the keys, the mouse, the glass or the gamepad (`setVolley` in `input.ts`).

While he points, `point` gives one blade after the other a `markId`. `preyFor` (`lock.ts`), which the bell uses as well, picks the foe: what the blade undoes, what is near and in front of him, and who has no mark yet. Letting go, a dash, a blow that lands on him or 2.6 seconds call `loosen`: every blade hunts on its own, whatever the formation, in the order of the marks. A mark is worth one critical blow and is spent with it (`spendMark`); the way home knows nothing of it.

`vfx/pointing.ts` draws a sign over every marked foe and a thread to it from the tip of its blade, in one batch. A sign that would leave the picture at the top slides down its foe. The clips `point` and `point_home` keep the hand of `cast` in the air, with the sword drawn and with it at home.

## The painted scroll

`openPicture` in `GameApp` pauses the run and gives the camera away: while `CameraRig.roam` is on, `turn`, `approach` and `drift` move it round a point of its own, never under the water nor out of the garden, and the rig goes on following the ronin underneath, so the way back is no jump. Nothing of this reaches the simulation, and the tape of the run does not know of it.

`Painter` (`render/painting.ts`) is one more pass over the finished frame, after bloom and colour. It exists only while the picture is open; that is also when the scene target gets a depth texture, so a fight never pays for either. The pass breaks the frame into patches, each as even as the brush would leave it, and draws outlines where the depth bends. Ink keeps two pigments, the cyan of souls and the red of danger; the print cuts every colour into a few steps. Paper, margin and strokes are measured by the height of the sheet, so a saved picture looks like the one on the screen.

`takePicture` draws a single frame at up to 2560 pixels along the longer side and copies it before the browser clears the canvas. `ui/picture.ts` adds seal and words, the same as on the screen, and hands the file to the share sheet of a phone or to the downloads. Bars, numbers and marks are left out, and the white flash of a blow fades (`Flinch.share`).

## Counters

`UNDOING` in `config.ts` says which family of blades undoes which enemy, and how many wounds it can bear. `wounds.ts` answers every question about that without changing anything, so the rules, the picture and the HUD can all ask it: `undoes`, `depthOf`, `brittle`, `loosened`, `answerTo`. `counters.ts` deals the wounds. `strikeEnemy` calls it only for blows that name a `family`. Those are the blows of a blade that flies out or home, and the ground that shakes where a breaker lands. The katana, the crescent, the bell and the turning wheel leave no wound.

A wound is a count on the enemy (`EnemyState.wounds`), nothing more. `Wounds` (`actors/wounds.ts`) turns it into how far a crack has opened and how brightly it burns, and three pieces of shader draw it: seams between blocks for stone, holes for paper, one cut for a husk. They work in the coordinates of the body at rest, so wounds move with it. Which parts can be wounded is known by their rim light (`RIM` in `weld.ts`): the same number that makes stone look like stone lets it crack, and armour, rope and flames stay whole.

## Moon toads

A toad (`enemies/toad.ts`) is the only enemy that touches souls. `isLoose` in `orbs.ts` says which ones it can still get hold of. One that sticks to its tongue is in the phase `caught` and carries the id of the toad (`Orb.holderId`); it follows the tip for as long as there is a tongue, and hangs in the air again once there is none. So nothing has to hand souls back when a toad is struck: `interrupt`, `defeat` and `loseInterest` set `tongue` to null, and that is all. What has been swallowed is a number, `EnemyState.belly`, and `spill` turns it into souls again.

The tip of the tongue has a position of its own in the simulation, with the one before it, so the picture can glide between them. `Gullet` (`actors/gullet.ts`) moves the bones of the tongue there after the clips have played, and does the same for belly and stars. To the clips those bones are at rest.

## Silk spiders

A spider (`enemies/spider.ts`) walks round the ronin at `SPIDER.lurks` metres and hangs a web in front of her whenever `placeFor` finds room for one. Her leap is that of the toad: both hand a `PounceSpec` to `enemies/pounce.ts`.

`webs.ts` owns `SimState.webs`. A web is a line on the ground as wide as `SPIDER.web.half` to either side, with a height, and everything goes by one question: where does the way of something in this tick cross that line (`crossing`)? `catchBlades` asks it for whatever flies, from the last position of the blade to the new one, so nothing is too fast for it. A blade that sticks gets the phase `snared` and does nothing but wait; the volley counts it as gone and is ready again without it. `walkThrough` asks the same for the ronin, `wrap` for a foe somebody has sent flying, `flashWebs` for One Flash. His slash uses the reach of its form (`cutWebs`), and all other steel goes through `sweptBySteel`, which bamboo and lanterns use as well.

When he tears a web, `letGo` turns every blade in it into a `dart`, the same as one he has leapt off, aimed at whoever hung it. When it tears by itself they just come home. A web asks every tick whether its owner still lives, so nobody has to tell it that she has fallen.

`vfx/webs.ts` draws all of them in one call: a sheet for each web, with threads worked out in the shader so that they stay thin from any distance, and a second one laid on the ground along the light, which is its shadow. A blade that sticks pushes a dent into the sheet, and a cut parts it at `WebState.at`.

## Water ghosts

A ghost (`enemies/mada.ts`) is under water whenever it swims or waits. `isSunken` in `enemies/common.ts` says so from its animation alone, and `isHittable` asks it, so no blade, lightning or lock has to know about ghosts. Bodies pass over one that is sunken. Only `dredge`, called where a mountain breaker lands, looks for them there.

`PlayerState.heldBy` is the id of the ghost that has him, or 0. The ghost does not have to let go when it is struck down, thrown off balance or cut: every tick `captorOf` looks whether the one with that id still holds, and sets him free if not. Damage while he is held goes through `drainPlayer`, which neither pushes him nor covers him afterwards. `startDash` calls `tearFree`. How deep he sinks is only a picture, in `actors/player.ts`.

## The ghost gate

A gate (`enemies/gate.ts`) is an enemy like the others, except that nothing moves it. `isBarred` says from its animation and its wounds whether its doors are shut; blows then lose most of their strength in `combat.ts`, and `lock.ts` sends blades elsewhere if anyone else is near. Four blows of a mountain breaker leave it open for good (`isBroken`).

Whoever comes out carries the id of the gate in `EnemyState.bornOf`, and that one number is the whole difference. `defeat` gives such an enemy's soul to the gate (`claim`, counted in `belly`) instead of to the pond, and takes along everybody with that id when the gate falls. `waves.ts` does not count them, so a wave ends with its gate and cannot be kept going by it.

`waves.ts` puts one into the second group of the fourth wave of every zone. `siteOf` picks one of three places at the far rim, because its doors have to face the camera, and `camera.ts` keeps gate and ronin in the picture as it does with a boss, only closer.

`actors/gate.ts` moves doors, face and roof by bones, without clips. The flames on the ridge are one instanced mesh, as many as `belly` says; where they stand comes from the model (`lamps` in the extras of `gate_body`).

## The bamboo grove

`grove.ts` owns `SimState.grove`, a list of stalks. `tendGrove` plants two clumps near the dais and one further out in the second wave of a zone, and in the fourth lets everything grow again that has been cut. Where they stand follows from the seed and the wave through a generator of its own, so no other draw of the run changes. A stalk is no obstacle to anybody. `bowBefore` fells what is left when a lord rises.

A stalk falls once, and everything about its fall is settled in that moment (`fell`): the heading, by whose doing, and when it will be down. `cutStalks` is called by `landSlash` with the arc of the stroke, `partStalks` when the sword is home after One Flash. For everything else `updateGrove` looks at what is on its way through (blades, crescents, wheel, moons, ridges, a ride, a body sent flying) and at the heavy blows among the events of this tick (`groundImpact`, `skyfall`, …), so nobody who deals one has to know about bamboo. What he fells comes down after 0.62 s and hurts only his foes. What a foe breaks takes 1.1 s, has a painted strip like any other attack, and hurts whoever is in it; for the ledger it counts as `bamboo`.

He slashes at a stalk within reach only if there is nobody to strike (`stalkInReach`). Dashing past one resets his dash (`springOn`), and that stalk then rests for five seconds.

`actors/grove.ts` draws stalks, stumps and what has been cut off as one instanced mesh. Each instance has a plane at which it ends, so a cut is a matter of two instances and no new geometry, and the inside of the wood shows there. How a stalk sways, is brushed aside and topples is worked out from springs that the rules know nothing of. Leaves between the camera and the ronin are thinned out by a fixed pattern of dots.

## The boat of the dead

`ferry.ts` owns `SimState.ferry`, or null. `callFerry` is called by `startWave` and sets it down at one end of its course, a part of a circle round the dais on water where nothing stands. `updateFerry` moves it by `FERRY.speed` in the time of the foes, so it is slower in still water, and faster once the wave it came with is over (`Ferry.wave`). The boat is no obstacle in the sense of `arena.ts`: it moves, so `shove` pushes bodies out of its hull instead.

A lantern is a number in `lamps`: -1, or the seconds since it was cut down. Where it hangs follows from the boat (`lampAt`), for the rules and for the views alike. `landSlash` calls `cutLamps`, which takes one lantern a stroke, `issen.ts` calls `flashLamps`, and for everything that flies `updateFerry` asks `cutBySteel`, the same function the bamboo uses. What is in it goes out as ordinary orbs. The ferryman paints a circle like any other attack; `playerHit` names him as `ferry`.

`actors/ferry.ts` draws hull, ferryman and pole from the model, moves them without clips, and draws the lanterns as one instanced mesh with a light for each. The same five lights are handed to the shader of the boat, in its own axes (`uHung`, `uAboard`), so no light of the scene is spent on them.

## Soldiers of the night

`army.ts` owns `SimState.army`, or null. `callArmy` is called by `startWave`. The whole column is one number, `at`, the metres the first of them has gone past the middle; where everybody else is follows from `ARMY.column` (`placeOf`), for the rules, the camera and the views alike. `updateArmy` moves it in the time of the foes. A foe underfoot is struck once every `ARMY.tread.every` seconds and thrown to the side it stands on, and so is he, unless he dashes through. Both name `army` as whoever did it.

The gong counts down in `lifts`, then `gazes` counts up. Meanwhile `flow` in `still.ts` lets no foe move and no warning go on, so nobody is hurt for standing still, and the gaze itself runs in his time, or it would never end. `stirs` decides what gives him away: his pace, and the actions in `LOUD`. What he began before the gong, or within `grace` of it, does not count, and `trySlash` holds back the slash that comes by itself. A spear is an ordinary circle on the ground whose owner is the army. Once the wave is over `forget` lets go of all this, and they hurry off without harming anybody.

`actors/army.ts` draws each part of the model as one instanced mesh, eleven draw calls for all of them, with number, presence and the glow of the eyes as attributes of the instance. They have no clips: steps, turned heads, lowered spears, the horse and the bow are worked out from the same few numbers. Below the knees they are thinned out into mist. `camera.ts` goes lower and leans towards whoever of them is closest to him.

## The wind of autumn

`wind.ts` owns `SimState.wind` and `SimState.whirls`. A gust goes from `calm` over `rising` to `blowing`, and `plan` draws rest, heading and the place of the whirl from a generator of its own, made from the seed and the number of the gust, so nothing else in a run changes with it. `hasWind` says when it may blow at all: only in autumn and in a fight, and not while the dragon, the maze, an ordeal or the soldiers of the night are there. The others ask how strong it is: `gainOf` in `combat.ts`, `dashIn` and `paceIn` in `player.ts`, `carryOf` in `enemies/index.ts`. Whoever is about to strike is not carried, so the warnings on the ground stay true.

`world/gale.ts` draws leaves and threads and tells the environment through `env.gale`, which bends trees, scarf and falling leaves the same way. `actors/whirls.ts` draws up to four whirls, two of them falling apart, with two draw calls. `Soundscape.ts` lets the wind swell; there is no sample for it.

## The frozen pond

`ice.ts` owns `SimState.holes`. `updateIce` reads the events of the tick from number `heard` on, as webs and the grove do: a `groundImpact`, a `myriadFall` or a `landed` breaks the ice where it stands, and a `kill` of somebody sealed in makes it burst. Bursting strikes others, so the list of events grows while it is read, and a whole row goes in one tick. `hasIce` says when there is any at all, `isOnIce` where, and `openness` how wide a hole still is; rules, bot and views ask the same functions. Holes age in the time of the foes.

A foe with `iced` above zero is held by `standFrozen` in `enemies/index.ts` before anything else moves it, and `footing` and `stiffness` tell `combat.ts` how far it can be pushed and how deep blows go. `isWading` slows it down in a hole, and `EnemyView` lets it stand as deep in the water as that looks.

`water.ts` writes the holes into the shared uniform `uHoles`. The shader of the water draws rim and open water from it, and that of the scars leaves them out there. `actors/ice.ts` draws crystals and slabs as two instanced meshes.

## Divine weapons

A blade of the last tier is awake (`isAwake` in `relics.ts`). `volley.ts` calls `letLoose` at the moment a blade strikes, or comes to rest in the air, which is all that a sabre of the wild geese ever does. `World.volley.spent` lists the families whose power is gone until the next volley, so a second awakened blade of a family adds strength instead of a second blow.

Lightning strikes at once. The moon (`SimState.moons`) and the ridge (`SimState.ridges`) stay on the field, and `updateRelics` moves them on every tick. Both belong to the ronin, so Tĩnh Thủy does not slow them. Their blows name a family, so they leave wounds like the blades themselves.

`vfx/relics.ts` draws what is there. The moon is one quad on the ground whose shader takes the share that is lit; the peaks are a `Growths` batch of their own, thrust out of the water one after another at the speed at which the ridge runs (`PEAKS.speed`), so that picture and blow agree. Below the water they are cut off in the shader, because the mirror pass would show them otherwise. The lightning is in `vfx/lightning.ts` with all other lightning; the event `thunder` says with `divine` whose it is.

## Twin lotuses

`BONDS` (`config.ts`) pairs the eight gifts. A bond is awake when both have reached `BOND.level`. Nothing stores that: `isBonded(levels, id)` in `bonds.ts` works it out from `state.blessings`, in the rules, the views and the HUD alike. `bless` reports the moment with a `bond` event.

- `storm`: the first enemy a dash cuts gets a bolt from the sky (`callDown` in `thunder.ts`), which then leaps on as after a critical cut.
- `moonlit`: `loose` sets `World.volley.called`, and the volley answers on the same tick (`heed` in `volley.ts`). A volley called in this way is `free`: no cooldown follows, and he does not interrupt his slash for it.
- `tide`: fervor for each still water, and no drain while it lasts.
- `mail`: `healPlayer` turns what is too much into `player.mail`, which `lose` spends before health. A blow that gets no further does not stagger him.

As soon as one of a pair has reached the level, its twin is always among the three lotuses, so a bond is something to aim for. `vfx/bonds.ts` draws the awakening and the mail.

## The black lotus

`beginOffer` asks `pledge` (`oaths.ts`) for a fourth lotus: from wave `OATH.from` on, with the chance `OATH.chance`, until he has sworn. It stands at the first of `OATH.angles` that is clear of him. `OfferState.oath` holds it, apart from `lotuses`, because it does not end the offer: once it is sworn, at least `OATH.leaves` seconds remain to choose a gift.

`SimState.oath` names the oath for the rest of the run, and `SWORN` has the numbers. Each is read where it matters:

- `soulless`: `powerOf`, and `devour`, which heals about a third. The blood lotus is not offered any longer, and whoever holds it is never asked for this oath.
- `frail`: `swear` lowers `maxHp` once; `refreshCooldowns` works out both waits from gifts and oath together, so that their order does not matter.
- `hunted`: `haste` in `signs.ts`, on top of a blood moon, `lose` in `vitals.ts`, and `feed`.

**Tầng Kiếp** is the same three, sworn before he sets out (`src/game/vows.ts`). `SimState.vows` holds them from the first wave on, and the black lotus offers only what is left. `isSworn` is the one that says whether an oath holds, wherever it came from, and `burden` what it takes: `SWORN.<oath>.vowed` for whoever swore it before he set out, because the oath itself is a fair trade that makes a run no harder. The first byte of a tape has a bit for each of them, behind the calling, so a tape without any is the same as before.

- Whoever has left floor 25 behind him may swear them. The page asks that itself (`src/engine/vows.ts`), of its records and of the account. The board does not.
- To the board he plays as `sword-frail-hunted` (`Self` in `server/protocol.ts`), which the tape has to bear out. A server from before takes that for a calling it does not know and turns the run down, so it never comes onto a usual board.
- Boards of all time, `sworn-1` to `sworn-3`, by how many rules, each once for everybody and once for each calling (`sworn:1` and `fist:sworn:1` in the table). The callings do not come equally far with them (`docs/checks.md`), so the page opens that of his own calling, and the end of a run tells his place there first. The server that is live on 31 December 2026 has the first three alone: `Store.fill` puts its lines on the others when the server starts and an hour later, and a page that asks it for those of a calling is given those of everybody and shows no choice of a calling (`swornMixed`). Such a run counts on no other board, for no season and for no record. For the tasks, the book and the ash of a receipt it is a run like any other: `Receipt.sworn` only keeps the world from proving it or letting it climb.
- The rules are weighed anew when they have to be, so `isLevel` and `compatible` hold such a run to the very same rules, whoever plays it.
- The choice and the boards are behind the switch `ordeal`: `VowsButton` on the title and in the lobby, there in the row of the seasons, and the sheet `src/ui/screens/Vows.tsx`.

`debug.offer(oath)` opens a black lotus at any time, `debug.swear(oath)` swears it. `vfx/lotuses.ts` draws it with the petals of the others: a girth below zero makes a petal black.

## Who fights in the Tower

A run has a calling, `SimState.calling`: `sword`, or `fist` and `seal` behind the switch `tower_classes`. The switch only hides the choice. It comes with the options of the run and stays until the next one. No rule asks which calling it is: `callingOf` (`src/game/callings`) gives its description, and that holds everything that differs. `Calling` lists it: health, speed, the three blows, four keys, the gifts of the lotuses, and what a lord loses of his posture when a blow or a shot of his is answered. `sword.ts` fills it in for the swordsman, with numbers from `config.ts` and functions from the modules of his skills. `tests/callings.test.ts` puts a stranger in his place and watches each of them count.

A key is a set of moments (`Skill`), and `player.ts` and `sim.ts` ask for them in a fixed order, which the comments there give: it is not the same at every moment. They ask on every tick, so a skill looks itself whether its key was pressed. Whatever a calling draws at random belongs to one of them. Nothing in a description may draw when a run begins, a wave rises or a lotus opens.

**One seed is the same for every calling** as far as it is for two swordsmen: the kinds and the number of the foes, the lords, the omens and the terms of a trial follow from the seed or the wave alone. Which foe is an elite, where a group rises and what the lotuses hold come out of the one stream that the fight draws from as well, so they hang on how somebody fights. The same draws bring everybody the same offer, because all lists of gifts are equally long and have what they share at the same place.

**Võ phu** has no blades. His frames and reaches are those of the open world (`fistTable.ts`, held next to `src/world/crafts/fist.ts` by `tests/fist.test.ts`), and what his blows are worth is the Tower's own. What he has beside the state of everybody is `SimState.fist`, which nobody else has. Hits gather the wind for Địa Chấn, a full gauge of souls gives a Nội Lực instead of a blade, Hộ Thể stops what comes from the front instead of a parry at the right moment, and Liên Hoàn ends a lord on his knees, where the swordsman has One Flash. What needs a blade, such as the wheel, the formations, riding and Ten Thousand Swords, he does not have. The reflection stays the ronin, whose moves its rules are made of.

**Trận sư** has no blades either, and a brush that reaches seven metres. Her numbers are in `sealTable.ts`, next to `src/world/crafts/seal.ts` by way of `tests/seal.test.ts`, her rules in `seal.ts`, and her state is `SimState.seal`. One circle at a time, as in the open world, and its beats are counted in ticks, so a run that is kept in the middle of one goes on there. A few things are her own in the Tower:

- A circle has the family that undoes whoever she draws it for, and strikes as that blade would. A beat takes hold of no more than `SEAL.circle.most`, lords first. The open world has no pull, so here it is a gift, Tụ Linh, and draws no more than a beat strikes.
- Điểm Tinh stands where the others parry: with somebody upon her the star falls at her feet and pushes them off. Its place is settled as it falls. For as long as it lies there, every beat of a circle near enough strikes along the line to it as well (`cross` in `seal.ts`).
- Beats that meet somebody gather for Đại Trận, those of a circle that has grown do not. Khai Trận under a lord on his knees is her last stroke, and needs no circle.
- Whatever throws her out of a skill takes back what it has not done yet: `breakOff` is the only place for it.

The page asks for no calling by name either. `HANDS` (`engine/commands.ts`) says which keys he has, `FIGHTERS` (`engine/fighters.ts`) what stands in the slots, their rings and why one refuses, `looks` (`ui/crafts`) the signs, and `useVoice` (`ui/voice.ts`) finds a line of his own, `slash_fist` beside `slash`. `render/callings.ts` fetches the code that draws him: `actors/fighter.ts` for the figure, and `vfx/fists.ts` and `vfx/circles.ts`, which tell the effects of the open world of him and of her in their own words. What burns on the ground for seconds lies beneath every warning (`ORDER.seal`). `cuts` (`render/bladed.ts`) says whether his blows leave cuts in the air, on the ground and in bodies. If a file of his is missing, the title opens as for the swordsman (`GameApp.bring`) and goes on asking, so a choice of another day never keeps the Tower shut.

**What he plays as** is chosen on the card of the Tower, or on the title of the old layout (`CallingChoice`). A guest has the swordsman until he picks another, and that is kept. Whoever has a fighter in the open world begins with his calling, and what he picks instead holds until he leaves the page. An unfinished run goes on as whoever began it. His farthest run is kept for each calling (`engine/record.ts`, and `callings` in `src/tower/profile.ts`), while foes, days, goals and marks count for all of them together. What needs a blade, such as arms, forms and mastery, says that it is the swordsman's (`SwordOnly`) and is not counted as missing for the others.

**The three are equally strong**, which `scripts/verify/tower-balance.mjs` measures: the bot climbs with each of them on the same seeds at three grades of skill, and the floors in the middle may be 10% apart. The swordsman is the measure, so only the numbers in `fistTable.ts` and `sealTable.ts` change. `--gifts` counts how often the better half of the runs took a gift that was offered to it. The numbers of the last time stand in [checks.md](checks.md).

A new calling needs a file beside `sword.ts`, its name in `CallingId`, at the end of `CALLING_ORDER` and in `CALLINGS` (`server/protocol.ts`), and its limits in `server/limits.ts`. To be seen it needs its models in `OWN_MODELS` (`render/late.ts`), a line in `render/callings.ts`, `HANDS` and `FIGHTERS`, and its words.

## Leaderboard

1. The page fetches a ticket before a run begins (`POST /api/runs`) and names the version of its rules. The ticket brings the seed.
2. `src/game/tape.ts` wraps the simulation and writes down every input on its way in. It has room for one change of season between two ticks, so `engine/seasonChoice.ts` keeps what he picks in a pause and hands on the last of it when the fight goes on. `POST /api/scores` hands the result in, with the tape.
3. `server/limits.ts` turns down what no run could reach, among it a run longer than its ticket is old. `tests/board-runs.test.ts` sends whole bot runs through these limits, so a change of balance that breaks them shows up there.
4. `server/judge.ts` replays the run in a thread of its own, with the rules it was played with, and refuses it if anything else comes out. The page asks until the place is there.
5. `server/store.ts` keeps one line per player and board, for all time and for each week of the last year. A player is a random key in his browser, and only its SHA-256 is stored.

**Every board is there once for everybody and once for each calling.** The one of everybody has the best of all his runs, so his best with another calling would be lost without the second. Its lines are in the same table under the name of the calling, `sword:all` or `sword:day-2026-12-24`. A server from before takes such a name for none of its boards, but renames, hands on and removes the line with all the others of the player, so a release can be rolled back. `fill` copies what it has written meanwhile as soon as the file is opened again. The column `calling` is worked out from the details of the replay and never written. The page hands in what he says he fought as, and the judge refuses the run if the tape says something else. A page that says nothing means the swordsman. `GET /api/scores?calling=sword` reads such a board, and with `tower_classes` the page has a tab for each.

**A season has boards of its own**, `term-1` and `sword:term-1`, beside those of all time and of the week. `server/terms.ts` is the one place that says which season runs at a time, for the world, the board and the page. The board learns the calendar from the world (`server/almanac.ts`) and keeps it in its file, so it goes on without it and says since when. Nothing happens at the end of a season: what counts follows from the time at which a run was handed in. `arrange` in `store.ts` puts a season right when its dates have changed, and `arrangeTerms` at the start and an hour later what a server from before has taken in meanwhile. [The rules](mmorpg/seasons.md) are written down once.

**A page and a server need not be of the same age.** A ticket and a board name the callings that the server takes (`callings`). Where they are missing it knows the swordsman alone: `Ladder` (`src/net/ladder.ts`) then asks for no ticket for the two others, says so before the run begins, and keeps the run in his own records. A page from before goes on sending and reading what it always did.

**Whoever is not the swordsman plays by the rules of the server.** The page names the rules of its ticket, and the shelf keeps old ones for as long as somebody asks for them. The swordsman comes to the same by all of those, but the two others are weighed anew from version to version, and nobody may go on with the one in which they were the strongest. So a run of theirs counts by the rules that the server came with, or by those that the server had come with when it gave out the ticket (`isLevel` in `server/limits.ts`), which stand on the ticket itself (`runs.own`). When a ticket was given out is not enough: whoever asked for old rules just before a release would be let in with them after it. A page with older rules is told so with every ticket and offers the new version (`Outdated`). A run that is turned down stays in his records and in the journal, where its replay opens for as long as the page has the rules of it.

**Every browser has to play the same run.** Their maths differs in the last digit, so a file in `src/game` that uses `Math` begins with `import { Math } from './exact'`, and uses `Math.pow` instead of `**`. Nothing there may depend on the time, on `Math.random`, on what an earlier run left behind, or on the absolute `id` of something, which goes on counting from run to run: `numberOf` in `world.ts` gives its number within the run. `tests/exact.test.ts` and `tests/tape.test.ts` watch over this. The debug shortcuts (`sim.debug`) spoil the tape, so such a run never reaches the board.

**A tape begins with the calling**, 128 and its place in `CALLING_ORDER`. Those from before there were callings begin with the season, which is below 4, so they are told apart and read as the swordsman's. A page from before turns down a new one for the same reason. `RunTape.h` of the desktop build does the same.

**A new key goes above the old ones.** On the tape every key is a bit. The first ten are in the order of `nothing()` in `tape.ts`, and whatever came later stands in `LATER` and has the bits above them. So a tape from before says the same with the rules of today, and `tests/moon.test.ts` holds two whole runs to what they came to before there was anything on Q.

**Every version of the rules has a name**, the hash of `dist/rules.js`, which `pnpm build` makes from `src/game/replay.ts` (`scripts/rules.ts`). The server keeps the last versions on its volume (`server/shelf.ts`), so a run that began before a release still counts after it. What a player keeps in his browser is another matter: an unfinished run, a replay and a file with his saves are taken only if `src/storage/compat.ts` knows the version that wrote them. A test fails as soon as the rules have another name, and `scripts/verify/rules-same.mjs` says whether old tapes still come to the same. Where they do for one calling only, `compat.ts` says for which: of a run from before the Q that stays, only a swordsman's goes on, and only if he never pressed Q. `tests/fixtures/kept` has a file from each of the last versions, with a run that was left on its second floor, and `tests/compat.test.ts` plays both to the end.

`server/` runs as it is written, because Node strips the types itself. That is why its imports end in `.ts`, and why it uses no enums and no parameter properties. `vite` and `vite preview` mount the same handler (`vite.config.ts`). In production nginx passes `/api/` on to the container next door.

**The trial of the day** is a usual run with a seed that says so. `DAILY_MARK` fills its upper half, and `dailyTerms` (`src/game/daily.ts`) reads season, omen and arms from the lower one, so replay, tape and judge know nothing of it. `dealt` in `store.ts` hands out the seed of the day, `dayOf` says to which day a ticket belongs, and boards named `day-…` are kept for 30 days. A run with any other seed is refused there, and a trial never reaches the other boards. In code it is called `daily`, because a `Trial` in the server is a run that waits for the judge.

**The arms he begins with** (`ARMS`) go into the head of the tape. The server cannot know who has earned them, and need not: none is better than the usual ones.

[leaderboard-plan.md](leaderboard-plan.md) has the design, the data, the measurements, and what was left out.

## Riding the sword

`ride.ts` holds the whole rule. A dash ends in `finishAction`; if its key is still held (`PlayerInput.dashHeld`), `stepOn` puts him on the best blade at his side. From then on `SimState.ride` says which blade that is, which way it carries him and how far he leans, and `ride` steers him instead of `updatePlayer`: the shore and the lanterns turn him, so nothing stops him.

The blade has two phases of its own. In `ride` it is sprung to a place under his feet, a little early, because he has already moved in that tick. In `dart` it flies straight on after he has leapt off, then takes the ordinary way home (`recall`). A volley or the wheel therefore takes only blades that are at his side (`isHome`), and the volley can be ready while one is still on its way.

Whatever else ends a ride, a blow, his fall or the ten thousand swords, simply changes his action. `watchRide` runs before the blades move, sees that he no longer rides, and lets go of the blade.

In the picture any blade grows to the same length under his feet (`sizeOf` in `palette.ts`) and turns its flat side up. `Lift` (`actors/mounted.ts`) raises him to it and lets him fall when he leaps off; until his feet touch the water he keeps the pose of the clip `ride`. `bankOf` tilts both by the same angle.

## The spirit crane

`src/game/crane.ts` holds the whole rule, and `SimState.crane` its state: `away`, `soars`, `stoops` or `strikes`. It comes once `stats.bossKills` is above zero and stays for the run. It uses no random numbers.

While it soars it always flies at its own speed and only turns, towards a point a little further round its circle; that alone makes it lean, and lets it hurry after him when he rides. The circle is as wide and as low as it can be without hiding him or leaving the picture.

`findMenace` asks the same question a player would: who is in a windup, whose warning covers him (`covers` in `hazards.ts`), who stands outside his view, and is there still time? Bosses, the gate and whoever cannot be interrupted are left out. The blow goes through `strikeEnemy` like any other, so shields, poise and the counts of the run hold for it. With nobody at his back for a while it picks prey of its own, lanterns first.

`actors/crane.ts` blends four clips by what it does, and stretches the stoop to the time the way takes. `vfx/crane.ts` draws the lines behind its wings and the feathers.

## The book of souls

A page of *Vạn Hồn Lục* is the game itself, not a second scene. `Sim.show(exhibit, acting)` clears the pond, changes the phase to `gallery` and hangs one foe or one blade there (`gallery.ts`). The views, the sky and the effects need not know about it.

While a foe holds still, `holdStill` keeps it in its pose. Once it is asked to act, its own behaviour runs as in any fight, and `giveGround` makes up the keys of a ronin who cannot be hurt, gets out of every warning at the last moment, and never strikes. `direct` sees to it that everything is shown: souls for the toad, the second phase of a boss, and no more than six companions. Nothing that happens there counts: `GameApp.remember` writes only while the phase is `playing`.

`src/engine/souls.ts` is what he remembers, under `hon-kiem.souls` in the browser: who has been met, how many have fallen, and the highest tier of each family. `FIRST_MET` in `config.ts` says when each foe comes for the first time, and a test holds it against `composeWave`. Someone who played before there was a book is credited with everybody up to the wave he fell in.

The camera has two shots for it, `PORTRAIT` and `DISPLAY` in `camera.ts`, and `turn` and `approach` add what the hand does. The ink of a page that is not known is the ink of still water (`stillness.hearsay`).

## Duels

*Luận Kiếm* is a run without waves. `Sim.startDuel(kind, seed)` resets the world with the blades in `DUEL.blades`, sets `SimState.duel`, and `callOut` (`duel.ts`) raises as many as `DUEL.foes` says, as strong as in the wave named there. From then on `updateDuel` takes the place of `updateWaves`. Everything else, fervor, sword intent and all his skills included, works as ever; there are only no points, no omens, no lotuses and no crane.

The clock starts when the last of them has risen and stops with the last blow. Companions that a toad's belly or a gate lets out do not count, and go down with whoever brought them (`sweep`, which a won zone uses as well). After that nothing can hurt him.

`GameApp` tells a duel from a run by `state.duel`: no best run, no leaderboard. `src/engine/duels.ts` holds the best times and marks under `hon-kiem.duels` in the browser; `judge` makes the verdict and `enter` writes it down. The ring of swords (`render/world/ring.ts`) is the steel of his own first blades, instanced, and is hidden outside a duel.

## One Flash

`issen.ts` holds the whole rule. `isBare` says who stands open: elites, stone, umbrellas, toads, ghosts and bosses while they stagger. `startDash` asks `tryIssen` first, and only if nobody bare is near the line of the dash does it become an ordinary one. What is due is written down at once (`Player.issen`: from where, to where, and through whom), so nothing on the way can change it.

The cut lands late, at `ISSEN.lands`, when the sword is back in its sheath. Until then `isFlashing` is true: he cannot be hurt, cannot throw or call his blades, and enemies move as slowly as in still water. `EnemyState.severed` keeps an opening from being used twice; any new animation clears it, except for the stagger that the cut itself causes.

The blade wheel follows him like something heavy, and `LEASH` in `wheel.ts` keeps it from being left behind.

Everything seen of it reads that state: the clip `issen` lasts as long as the action, `Stillness` turns the picture to ink while the sword is out (`uInk` in `post.ts`, which spares souls and danger), and `vfx/issen.ts` draws the slit of light over whoever is open, the line that leads there, and the cut. The ring round the slit burns down with the stagger.

## A moon that stays

No Q takes anybody to a foe any more: the dash does that. Each of the three leaves something out there instead, and is the same skill in the Tower, in the open world and in the Arena. Huyền Nguyệt (`moon.ts`, `HUYEN_NGUYET` in `config.ts`) is one cut that opens far from him, across the way he looks, and hangs there as a moon. A second press shuts it, whatever he does meanwhile, and that strikes whoever stands in it. `Player.hung` is the moon that hangs. Thốn Lôi (`thunder` in `fist.ts`) is a blow four metres long, after which thunder comes down on whom it has met first, and Điểm Tinh (`star` in `seal.ts`) is told above. Frames and reaches are those of the open world, and a test for each calling holds them next to its table. What a blow is worth is the Tower's own.

`WorldStills` (`render/worldStills.ts`) draws all three for every mode. In the Tower `vfx/moon.ts`, `vfx/fists.ts` and `vfx/circles.ts` tell it what happens in the words of the open world.

It has the key Q, and only with the switch `keys`. The native desktop build does not know it yet.

## One stroke, two halves

`Severed` (`render/severed.ts`) reads the events in order and says of each death whether it was the edge of a blade that dealt it, along which heading and how steeply. The simulation knows nothing of it. Whoever wants to answer such a death keeps a reader of its own, as `actors/enemies.ts` and `vfx/severed.ts` do.

`Halves` (`actors/halves.ts`) takes the place of the body, on the same bones, which stop where they are. It draws the whole body twice. The shader works out on which side of the plane a point lies after skinning, leaves out the other side and moves the rest as one rigid piece, so the cut is flat whatever the pose. There is no geometry for the surface of the cut: what one sees through it is the inside of the skin, and the shader paints that as if it lay in the plane. The halves burn away from the cut outwards.

Every kind has a few pairs ready (`HALVED` in `enemies.ts`). If they are all in use the next one dies whole, so a crowd costs ten draw calls more at most, and nobody will notice.

## Three forms of the third cut

`formOf` (`forms.ts`) turns the angle between his step and whom he cuts into a `CutForm`, once, when the third cut begins. `FORMS` (`config.ts`) holds the numbers of each: a sector or a straight strip, damage, push, and `stride`, the speed at which he goes with the cut until it lands. `strideIn` stops a thrust short of its mark. The first two cuts and the drawn one always have the form `fall`.

The rising cut calls `toss`. Whoever is light, stands on the water and belongs to nobody's shield reels and gets `EnemyState.thrown`, the seconds since. `soar` moves it along its arc on every tick, dead or alive, and `groundedLeft` keeps the same foe from being juggled. The view only adds the somersault about its middle (`EnemyView.tumble`).

The clips `thrust`, `whirl` and `rise` begin where `slash_2` ends, so each is solved together with the two cuts before it (`GROUPS` in `clips.mjs`). The channel `whirl` turns the whole figure, feet and sword included, and `aim` keeps the point of the blade on its line against the wish of the wrist. A lunge and a leap take the legs along until the feet are down again (`STRIDES` in `actors/player.ts`); after that they may run.

## Scars on the stone

`vfx/scars.ts` listens to the events that already tell of deep blows (`slash` with a third or drawn cut, `bladeImpact`, `recallCleave`, `issen`, `thunder` from the sky, hostile `groundImpact`) and writes one instance each into a `RingBatch` of 48: the oldest gives way, and the shader works out everything else from the time of birth. The simulation knows nothing of it.

One function, `carved`, says where the ground is missing: a furrow along a line or a circle, the cracks of `marks.ts` (`CRACKS_GLSL`), or a vein from the picture of the brush. It is asked three times, a step towards the light and a step away from it, which gives the lit lip and the shaded one without a normal map. Fragments beyond the dais (`DAIS` in `ground.ts`) are dropped, except in winter, when the ice takes the marks in white. A new season, a new run and the flood of the dragon clear them (`uCleared`).

## Foes knocked into foes

`strikeEnemy` hands every push to `hurl` (`hurl.ts`). From `HURL.from` metres per second on, the foe gets `EnemyState.surge`, an object that holds how many more this blow can knock over and who has been struck already. Whoever is hit shares the same object, so a chain has one budget, never strikes anybody twice, and always ends. While `surge` is set, the water slows a body less than usual, dead or alive.

`rollOn` looks for collisions once per tick, before `separate` pushes bodies apart. `constrain` (`arena.ts`) reports the lantern that has stopped a body, and `smash` deals with that. `knockOver` makes light foes reel even if the blow has made them flinch a moment before, but shares its rest with the rising cut (`Enemy.groundedLeft`), so that nobody is kept down.

Both send the event `collide`, with `otherId` 0 for a lantern. Light and spray are in `vfx/hurls.ts`; `EnemyView.lean` tips the body the way it flies.

## The great bell

`TOLL` stands in `OBSTACLES` beside the lanterns, so bodies slide along it, foes walk round it and bolts end at it. `toll.ts` holds the rest. `strikeBell` is the only way to make it sound, and four things call it: `landSlash` when the shape of a cut touches it, `smash` when a flying body does, and in `updateToll` a dash that goes for it, and every `groundImpact` or `bladeImpact` of a breaker in this tick whose circle covers it.

`SimState.toll` is all there is to know: how much voice it has back (`charge`), and for how long it has been sounding (`age`, below zero when it is silent). The ring is `age` times `TOLL.speed`, and `vfx/toll.ts` draws the first swell at that radius. Each foe hears a toll once (`World.heard`). `EnemyState.tolled` counts down what still rings in its ears, and `defeat` adds a soul while it does.

In `bell.glb` the bronze and the light in its signs are two meshes round the point they hang from. The first texture coordinate of the light is its height on the bell, which is how `world/greatBell.ts` fills it. The swing is a pendulum of the view alone: the rules know nothing of it.

## The last stroke

`strikeEnemy` asks `kneel` (`enemies/boss.ts`) before a lord may fall. It refuses for whoever has no mind of a lord, and for blows that nothing could follow (`FINAL`). Otherwise the lord keeps one point of health and gets `EnemyState.kneels`, the seconds he still waits, with the animation `stagger` for as long. `isHittable` is false for him, which keeps blades, bolts, locks and the crane away from him; only a cut with the source `issen` gets through. `tickKneeling` lets him fall when the time is up, and `holdOut` gives a stroke that is on its way the time to arrive.

The stroke is One Flash with a longer reach. `strikeEnemy` sends `lastStroke` just before `kill`, and `Severed` turns that into a cut. `EnemyView` and `rival.ts` remember that a body has knelt, so that its death goes on from there.

`Finale` (`render/finale.ts`) is the shot. It is chosen once, as the dash begins, from ten headings: a lantern or the bell in the line of sight, trees behind the camera and a long way round cost points. It runs on simulated time, like everything that has to wait during a pause, while `GameApp` slows the game down. `CameraRig.presenting` holds the keys back meanwhile, as in the entrance of a boss.

## The guardians

`guard.ts` runs near the end of a tick and listens to what has happened in it: `lastStroke` of a lord makes his soul the ronin's (`guardTaken`), and `issenLand` that has struck somebody calls the lord whose turn it is, if anybody stands within what he can reach (`sees`). If not, he stays ready. `GuardState.guardian` is the one who is there. The rules know him as a place, a heading and a time, and each of the five has one function that moves him on: `sweep`, `pass`, `hunt`, `clap` and `kindle`. His blows have the source `guard`. `partOf` (`combat.ts`) says what a great blow takes at least from somebody, for One Flash and the guardians alike, so neither grows weaker as the waves grow stronger. Souls belong to a run: `sim.ts` begins every run and every duel without any.

A soul is drawn by `Spirit` (`actors/spirit.ts`): the geometry of the enemy itself on bones of its own, once into the depth buffer only and once as light, so nothing of its inside shows through. The enemies' views own the shapes and dispose of them. A `Spirit` is measured at full size, and `rehearse` then draws it once, too small for any eye, behind the loading screen. The body of the dragon is `Serpent` (`actors/serpent.ts`), which the enemy and its soul share: thirty bones laid along the way the head has gone. The reflection needs no model of its own: it is a row of `Afterimages`.

## The drawn cut

`iaido.ts` decides when his sword goes home: `tendSword` counts the seconds he stands still with nobody within `IAIDO.clear`, and then starts the action `sheathe`, which any key and any enemy may interrupt. `PlayerState.home` holds from the click of the guard until `setAction` begins something that needs the sword in his hand. `cutOf` and `landsAt` say what the next slash is like, so `trySlash` and `landSlash` know no special case beyond `Player.drawn`.

While the sword is home, his torso plays `poised` and the legs go on by themselves (`Act.legs`), so there is no second set of clips for running, dashing or riding with it. In the clips the channel `home` puts the blade on the line through the mouth of the scabbard, `out` says how much of it still shows, and `dress.mjs` turns the scabbard along with it.

## Turned fire

A bolt that meets his cut leaves `state.projectiles` and goes on in `state.returned` (`turning.ts`). There it moves on his time, not on that of his enemies, so in still water it flies at full speed. It goes after its owner, or whoever is closest to the way it came, and strikes the first body it touches.

The blade turns bolts from the moment the cut lands until `DIPPER.sweep` later. A fresh press of the slash key (`Player.slashBuffer`) turns him to the bolt that arrives first, also with auto-slash on; holding the key does not. With his sword at home `trySlash` treats a coming bolt like an enemy within reach. `vfx/dipper.ts` draws the sky he stands under, with the pole star where he is.

## The answering blade

`parry.ts` asks one question of every enemy: when is its blow upon him? `dueIn` reads the answer from the warning on the ground and the way that is still left, so the picture, the rule and the bots of the tests go by the same number. `watchBlades` keeps the soonest one in `PlayerState.threatId` and `threatIn` for `vfx/parry.ts`, whose ring closes as slowly as the blow falls, also in still water.

A fresh press of the slash key within `PARRY.notice` of a blow starts the action `guard` instead of a slash, unless he pressed within the last `PARRY.calm` seconds (`Player.restless`). `hurtPlayer` asks `turnsAside` before it does any harm. An attack with a blow still to come has to ask afterwards whether it was thrown off balance, as `husk.ts`, `kasa.ts` and `rival.ts` do. What comes down on the ground, the arts of the bosses and the hands of the drowned never ask.

## Ten Thousand Swords

`myriad.ts` holds the rule, and `MYRIAD` in `config.ts` says what happens when. Sword intent is fed by events alone: `play` in `sim.ts` remembers how many there were when the tick began, and `gatherIntent` weighs the ones that have come since. A new deed that should count needs one line in `GAINS`, and nothing else has to know.

From the raised hand to the last blow `isCalling` is true: he cannot be hurt, moved, or do anything else. While the swords rise `isAwed` is true, and `flow` in `still.ts` slows his enemies as still water does. The rain strikes everybody within reach on every other beat. The great sword picks the place where most health stands together, follows whoever stands in the middle of it until `MYRIAD.settles`, and then falls where it is.

`vfx/myriad.ts` draws the swords of light, one instanced draw call for all of them. Each knows from the start when it rises, on which beat it flies and where it lands, so its place follows from the clock and nothing has to be simulated. The great sword (`actors/greatSword.ts`, model `onesword`) is a blade like the nine others and uses their material. It is drawn once, invisibly small, in the first frame of the game, so that its shader is ready when it is called.

## Input

`InputController` (`engine/input.ts`) merges keyboard, mouse, glass and gamepad into one `PlayerInput` per tick, so the simulation, its tape and the server never learn what was in his hand.

Browsers send no events for a gamepad. `PadReader` (`engine/gamepad.ts`) asks for its state once a frame, takes the dead middle out of the stick, and tells a fresh press from one that lasts. It listens to whichever gamepad was touched last, and only to those in the standard layout.

- In a fight buttons become the same edges as keys. In a menu the stick sends arrow keys to the focused element and B sends Escape, so a screen that works with a keyboard works with a gamepad.
- A button that closes a menu counts again only once it has been let go, and a menu that has just come up does not listen for a third of a second. Nobody dashes out of a pause, or into a new run.
- `HudState.pad` says which gamepad is in hand, if any. `KeyHint` and `ControlList` then draw its buttons instead of keys, and the buttons on the glass go away. Any key or touch turns that back. While a finger or a mouse button is down, and for a third of a second after it, the page is not told, because it would be laid out anew under the finger and another button would take the tap.
- Select asks for the page that was open last, or in the open world for the second of two things on offer. On a page the shoulder buttons change its group, and Start closes it.
- The camera remembers its hardest shake (`takeJolt`), and the gamepad gets the same.

Which key does what is in `engine/keys.ts`: actions have a key of their own, which the player may choose, and second keys that yield to it. `rebind` swaps instead of refusing, so no action is ever without a key, and `InputController.bind` turns the choice into its map from codes to actions. Hints ask `ownKey` and `nameOfKey`, never a letter written down.

### The same keys in every mode

`engine/commands.ts` has the one table of what he can ask for, for the tower and the open world, with the key and the button of each. The rest of the game asks it (`keymapOf`, `codesOf`, `ownKey`, `buttonsOf`) and knows only its commands: `q`, `e`, `r` and `f` are the four skills, and the open world has `book`, `map`, `party` and `interact` instead of borrowing `cycleTarget`, `wheel`, `myriad` and `formation`.

- The switch `keys`, which is open, brings the new layout. Without it (`?try=-keys`) the table answers with the keys of `keys.ts`, so every hint and every press is as before.
- What somebody has chosen under the old names (`settings.keys`) is read and never written over. `carried` works it out for each hand, so his key for the one skill of every class follows that skill, whichever class he plays, and the usual keys make way for it. A choice made in the new layout is kept beside it, as `settings.binds`.
- `ui/habits.ts` says in one line which keys have changed for him. The line comes with every start until it has stood long enough to be read, and then never again. Whoever has never played hears nothing.
- `Hand` says where he fights, which slots have a skill there, and as which class. It is in the HUD store, so hints and buttons follow the class. `engine/hands.ts` has the one hand of each class.
- A skill reports its release as well as its press, from a key, a button or a thumb (`InputController.holding`), and every message to the server says which are still down.
- On a gamepad L1, R1, R2 and the upper button are Q, E, R and F, and Select opens the pages. On glass every skill has a place that never changes, F is only there while it can be used, and the map opens from the circle above.

## Settings

`engine/settings.ts` keeps what the player has touched (`Chosen`), and `settingsOf` adds the rest from the device and the system each time. So a default can still change, and a laptop does not inherit the quality of a desk.

- `GameApp.set` keeps a change, and `applySettings` hands on what everything comes to: camera, flashes, sound, quality, keys. It is the only place that does. `WorldApp.set` and its `apply` are the same for the open world.
- `ui/hub/settings.ts` lists them in the order of the page, each with its part, its words and the modes it applies in. `SettingsPage` draws from it whatever applies in the mode it is given, so both modes show one page.
- A new field needs a type, its choices in `ALLOWED`, a default, and an entry in that list, without which it does not compile. What is not among its choices is dropped when it is read. A mode may only be named there once its app does something with the field.
- Whatever changes the rules of a run has to go through the tape. Auto-slash does: `clearUp` sets it before a run begins, and later `turnsAuto` presses the key for it.
- The colour of warnings is one shared `Color` (`HOSTILE_COLOR`), changed in place. Do not make a copy of it that is kept. The HUD follows by `data-warning`, and `post.ts` spares it from the grey of slowed time with `uYellow`.

## Pages

Every page that lies over a fight stands in one frame, `Frame` in `src/ui/hub`, which knows no mode. A mode hands it the words, the groups, and whether its fight `stops` (the tower, with the button `Tiếp tục`) or `runs` (the open world and the arena, with `Về trận`, and with health and danger beside the page).

- `GROUPS` (`way.ts`) are the six groups in their order. A mode says in its `Book` which pages stand in each: `World.tsx` for the open world, `towerPages.ts` for the tower. A group without a page is not shown.
- `Way` holds the pages he came through. `open` goes one level in, `back` one level out, `leave` straight to the fight, and `again` finds what was open last as he left it. Every page keeps its place in the list and its focus in its `Stop`.
- The frame takes the focus and gives it back to whatever had it. Whoever walks along the groups stays on their row.
- The row of groups and the way out never move. So nothing that comes and goes may stand over them: answers, refusals and the readout of the fight stand under the page (`hub-said`), and beside the title only where there are no groups.
- Styles for the frame are in `src/styles/page.css`. What a mode adds goes by the names it hands over as `className`.
- The switch `hub` is open but in the desktop build, whose engine has no answer to the commands of the pages yet. There the tower keeps the title, the pause and the corners from before. `pnpm verify:web --part hub`, `world-ways.mjs` and the part `groups` of `world-access.mjs` walk the pages.

### The pages of the tower

The pause is a page like the others: `pause` shows `menu`, and one step back from the last page is the fight. `TowerHub` puts each page of `src/ui/tower` into the frame and tells it its `Place`: over the title, over a run that waits, or over the end of one. What would begin something else, a duel, a replay or the trial of the day, is only offered where no run waits.

| Before, and in the desktop build | Now |
| --- | --- |
| Title: start, first season, start blades, farthest run | Lobby; season and blades also under Map and Arts |
| Title: list of controls | Menu |
| Title: book of souls | Records, tab `book`; its scene with the figure (`Record`) opens from an entry |
| Title: leaderboard, daily trial | Records, tabs `board` and `daily` |
| Leaderboard: own line, saved runs, week, seals, mastery | Records, tabs `board`, `runs` and `feats` |
| Title: sandbox, with the sword school, rushes, challenge and measuring | Menu, page `practice`; the school also under Arts |
| Title and pause: settings | Menu, page `settings`; sound, auto attack and language on the menu itself |
| Pause: resume | The button of the frame, and Escape |
| Pause: start again, paint, back to the book, to the title | Menu |
| Pause: what run it is, checkpoint, result of a practice | Menu, at its top |
| Pause: blessings, lords who serve him | Character |
| Pause: counters | Arts |
| End of a run, verdict, replay, picture, the choice of a blessing | The same screens, dressed by `towerEnds.css` |

- What a run has shown of its way stands in `HudState.course`: `walked` (`engine/course.ts`) adds a leg for each zone. `wayOf` and `gatesOf` (`ui/tower/course.ts`) make the map of it, and say nothing that he cannot know: a lord has a name once he has risen or can be nobody else, and never before he has been met in some run.
- A formation chosen on the page Arts goes through `setFormation`, which presses the key for it once the fight goes on. So it is on the tape like any other change.
- The texts are in `pages.ts` of both languages. Names, advice and tales come from the areas that had them already. Where the pages want other English than the title and the pause had, it is in `en/hubLines.ts` and counts only with the switch, so without it not a word changes.
- The leaderboard is asked for each time its tab opens, because others write on it too. The menu offers the arena only if the server has told the lobby that it is open.

### The Tower on the account

With the page flag `tower` and the server features `account` and `tower`, `TowerLink` (`src/net/tower.ts`) holds this browser against the account and tells `hud.tower` how things stand. The rules of joining are in `src/tower/profile.ts`, which the page and the server share, so the page shows exactly what will be written.

- The page `saves` (`ui/tower/SavesPage.tsx`) has everything about it: both sides and what they come to, the choice where there are more builds than room, what was added and how to take it back, what was put aside, and one line for whatever stands in the way. What a line of the table says is in `saves/sides.ts`, which draws nothing.
- `saves` stands in no group of `towerBook`. So it counts to the page it was opened from, and `Way.leave` forgets it: nobody comes back to it from a fight. Over a run that waits it can only be read, and says so.
- What a guest had is kept in the link's memory with the account that took it in and the import that did it (`into`). It is offered as put aside only while no account has it: after "use the account alone", or once that import was taken back, on this device or another one. Whoever deletes a build that he has joined does not find it there, and nobody is offered what went into somebody else's account.
- Only the last import can be taken back. If another device has added one since, or the thirty days are over, the server turns the order down, and `undo` looks at the account again in place of taking that for an account that is held.
- Both sides come up by themselves once for each account (`unasked`), over a lobby that nobody has touched. After that they are a line in the corner of the lobby and a row of the menu.
- What a run has brought (`parts/Brought.tsx`) is said when the board has placed it. The trial of the day brings nothing, so nothing is said there. `brought` goes by the ticket of each run, because the board may count an earlier one later, and the end of a run looks for its own (`entry.run`).
- `Session.fighter.carried` is what the character of the open world has on it. The lobby and the page of the character only show it (`parts/Carried.tsx`): in the tower everybody has standard power. The names of the gear are in the area `gear`, and `tests/fighter.test.ts` holds the Vietnamese ones to those of the server.

### The lobby

Behind the same switch, `src/ui/lobby` takes the place of the title. The tower, the open world and the arena stand one under the other, the first press shows what belongs to a mode, and the second goes in. It opens on the mode played last, which any run of the tower sets as well. The arena is only known once the server has answered: whoever fought there last is led back to it then, unless he has touched something before.

- The tower never waits for the server, and nothing it says speaks of one. A build without the open world has only the tower here, and asks nobody.
- `useSession` asks the server who is here, for the first time while the game is still loading, so that the modes are usually all in their places when the lobby comes up. It asks again by itself while nobody answers. `doors.ts` turns the answer into a way on: straight in, to the provider, to the choice of a class, or to the entry of the open world, which settles whatever an account still needs. The lobby repeats none of that. What is only worth a look, such as an account that was just recovered, stands beside the name and keeps nobody out.
- A press that asks the server is dropped as soon as he turns to another mode, another page or the tower, so that a late answer cannot take him out of a run.
- Nothing of the open world is loaded before somebody goes there. The realm and the class come with the session, and the small portrait is the only picture fetched for them.
- The arena is listed once the server says in the session that it is open.
- What the title offered by itself stands on the pages of its groups, see the table above.
- `pnpm verify:web --part hub` walks the lobby of the tower. `node scripts/verify/world-lobby.mjs` walks a guest, a character, an account and a server that is gone, sends an answer late, and looks for overlaps at every size in both languages.

### A match in the arena

Over a match lies no page but the plate at the top (`src/ui/arena/Plate.tsx`): both names, both bars and the clock, one's own side in cold blue and the other one in the colour of danger. `Pause.tsx` says in the count who has come and with what, and between two rounds how the last one went and which set may be put on. It keeps to the edges, because in the middle both already stand where they will begin, and the camera lowers them a little for as long as the count runs.

- `setsOf` (`WorldBout.tsx`) names on each set only what tells it from the others. A set that is like an earlier one says so, and if all of them are alike none is offered.
- The server says who has won and what was left to whom, and never what became of a blow. `Tally` (`src/world/tally.ts`) counts that on the page, from the frames it is sent anyway. A frame that is missing during a round makes the count worthless, and then the result says that there is none. So it does in a page that was opened during the match.
- `verdictOf` (`src/world/verdict.ts`) picks the one fact with which the result begins: somebody left, the clock, or the blow that has made the difference.
- `Result.tsx` lies over the empty stage until it is read. As long as it does the controls of the fight are off, and `lingers` brings the camera down beside the character. The match of a friend who came from the open world is read back there, with health and the direction of danger beside it (`Watch`), because nothing there waits until it is read. Which result has been read is kept for the tab (`read.ts`), since the server goes on telling of the last one.
- Its layout goes by the width of its own column, which is as narrow on a phone lying down as on one held upright: under 600 px the blows of the two stand behind each other as tabs, under 380 the sentence on the gap has a line of its own. Where somebody has put on another set, each round has its own line of strengths.
- Another match (`rematch.ts`) can be asked for by both at once. The server takes an invitation that meets one on the same terms as the answer to it (`crossed` in `challenges.ts`).
- Playing for a place stands behind the feature `ranked`. `src/world/ranks.ts` holds every number of it and the one function that weighs a match, `server/world/ranked.ts` the tables. The arena only learns where somebody stands (`Standing`), for the search and for the title. What a match has changed (`Verdict`) is written with the match and comes to the page in the own record. See [the rules](mmorpg/ranked.md).
- `node scripts/verify/world-arena-rounds.mjs` fights every kind of match in two browsers, one of them a phone, and `world-arena.mjs` does it with a slow connection.

## Over a fight

Whatever stands over a fight has one place in every mode: his face, health and progress in the lower left, a hexagon for each thing he can do in the lower right, the circle in the upper right, the lord and the news in the upper middle.

- `src/ui/parts` has one component for each: `Vital`, `Hex`, `Dial`, `LordBar`, `Notice`. They know no mode and no store. The open world fills them in `WorldHub.tsx`, the tower in `ui/hud` (`Self`, `Keys`, `Floor`, `Lord`, `Strip`), put together by `Fight`.
- `src/styles/field.css` is the look they share and applies under `.field`. `tower.css` and `worldHub.css` only add what one mode has for itself.
- With the switch `hub` closed, as in the desktop build, `Hud` shows `Corners`, the layout from before.
- Fervor and sword intent are rings round the wheel. `Gauges` says both, and the edge of the sword, to whoever cannot see them.
- News takes turns in one strip. `queue.ts` decides: a warning about this very moment and a new floor take the place at once, the rest waits its turn, and the news of his blades goes last. A hint that he had no time to read goes back to `notices.ts`, which tells it again the next time it applies. `boss`, `entrance` and `duel` are scenes over the whole picture and stay with the headline.
- Under two thumbs the stick listens to the whole left half. The buttons of the HUD lie above it.
- `pnpm verify:web --part places` measures it at ten sizes: nothing on top of anything else, 44 pixels for a thumb, every button within reach, how fast the news comes up, and how much of the picture is covered. On a floor that is at most 11 % at 1280 by 720 and 28 % at 667 by 375, before a lord 14 % and 31 %.

## The servers of the open world

`server/world/main.ts` only starts. With `--region <area>` it is a child process that simulates one place, with an order of the operator (`handover.ts`) it does that and ends, and otherwise it is the gateway: it opens the database (`store.ts`), the game (`game.ts`) and the door (`http.ts`, which answers HTTP and takes the sockets). `identity.ts` is signing in at a provider, `limits.ts` what is turned down for being too much.

- A region (`region.ts`) runs a `Zone` (`src/world/zone.ts`) for each area. `host.ts` forks the process, watches its heartbeat and steps it at 60 Hz; `localRegion` runs the same without processes, for the tests.
- Fights apart from the field have a room of their own in the region (`rooms.ts`): `HuntRoom`, or a `Trial` (`trial.ts`), which is an `Encounter` or a `LordRoom`.
- The page draws the world from `src/render`. The set of the two areas is `render/shore`, put together by its `index.ts`, with one file for each part of it.

### Accounts and characters

An account says who somebody is, a character is what he plays, and an account can be without one: `world_account` holds it, and its sessions and codes are in tables of their own until there is a fighter (`server/world/accounts.ts`, `ownSchema`). `/world/session` says which of the two the page has. With an account that was moved by a recovery code, whoever had it before can undo that for three days (`undoDays`).

### What the Tower and the board bring the world

The board server and the world server share no database. A **receipt** (`server/receipt.ts`) carries what a run came to from the one to the other, by way of the page.

1. The board has played the run again and signs with Ed25519 (`RECEIPT_KEY`). The page asks for it at `GET /api/receipts/<run>`.
2. `TowerLink` (`src/net/tower.ts`) hands it to `/world/tower` (`server/world/towerRoute.ts`). The world has only the public halves (`WORLD_RECEIPT_KEYS`, two while a key is changed), so whoever gets into it cannot make one.
3. `checkReceipt` (`server/world/tower.ts`) takes it for one account only and only while it is fresh. A character is paid ash for it once. An account without a character keeps what the run has proven.

Ash from the Tower, the arena and the tasks of the day shares one limit, counted from the journal (`server/world/rewards.ts`). The one thing the board asks the world for is the calendar of the seasons (`server/almanac.ts`, `/world/terms`). Seasons stay closed until ranked matches open.

## Skills of the open world

With the feature `skills` there are four slots, Q, E, R and F (`src/slots.ts`), and the server speaks version 3 of the protocol (`src/world/protocol.ts`). Whoever has not been given it is still spoken to in version 2, with one button for all skills.

- `src/world/skills.ts` says which skill of a calling stands in which slot and why one refuses, the same on the server and on the page.
- `src/world/crafts` has what a calling has beyond the one skill that everybody starts with, behind `skills_sword`, `skills_fist` or `skills_seal`: a table that the page reads too (`sword.ts`, `fist.ts`, `seal.ts`) and rules for the region (`swordRules.ts`, `fistRules.ts`, `sealRules.ts`). Nothing in one of them knows of another calling.

These are not the callings of the Tower (`src/game/callings`): the numbers agree where a test holds them together, the rules are written twice.

## The arena

It runs in a process of its own beside the regions (`server/world/arena.ts`), only with the feature `arena`, and only for a character with an account. It writes nothing but results, so when it stops, all it holds is void and everybody is told.

- The gateway moves somebody there as between two regions. The place in the world is where he comes back to, and nobody keeps it free.
- A match has a room from the count to the result (`arenaRoom.ts`), and a round of it is a `Spar` (`spar.ts`). `WORLD_ARENA_LIMIT` is how many there are at once, 8 unless said; the live server has 4 until somebody has measured what it takes.
- `queue.ts` only decides who is brought together: within 5 hundredths of strength, 10 after 20 seconds (`searching` in `src/world/versus.ts`). Somebody further off can be offered, and both have to agree.
- After 30 seconds without anybody a machine begins the match by itself (`machineFor` in `shadow.ts`): a random calling and blade, exactly as strong as the player, and called a machine everywhere. It begins as a beginner for whoever has fewer than three matches with real people, and otherwise practised; for the rest of the visit it plays one step better after each match the player wins, and one worse after each they lose. The search goes on behind it, somebody real calls the player away, and with the end of the match the search ends too. Nothing of it is written down.
- A search for a match that counts never brings a machine. After 60 seconds it offers a shadow, the gear of a real fighter, to fight meanwhile.
- Machines and shadows together take at most half of the rooms.

## Lords in the open world

The dragon, the giant and the fox of the tower each hold a dungeon of the open world as well, for one to four people, behind the flag `lords`. None of the tower's rules run there: `src/game` is only drawn from.

- `server/world/lordRoom.ts` is the room, `dragon.ts`, `giant.ts` and `fox.ts` beside it are what each of them does. That is one generator, `life`, in which every `yield` is a tick, so a blow reads from top to bottom as it is seen: `throw`, `show`, `wait`.
- A blow is a `Stroke` (`src/world/lords.ts`): a plate (`fan`, `lane` or `band`), the tick on which it lands, and for one that runs (`on`, `in`, `left`, `right`) the tick on which it is over. `strikes` and `front` say whom it meets and when, `arrives` when it is upon somebody, `nextBlow` what a guard would turn. The room strikes with these, the page predicts a guard with them, warns with them, and `src/render/worldSigns.ts` draws the ground from them. `tests/world/lords.test.ts` compares the drawing with the blow point by point.
- `throw` never lets a blow be shown shorter than `shown`: 40 ticks for one that can be guarded, 60 for one that cannot (`firm`: water, bone, fire).
- A frame carries `run.lord` (`LordView`): what he does, since when, and the strokes that are on their way. A lord who cannot be reached is `away`.
- The shadows of the fox are foxes like herself, with her name and her health. Only the page knows from the lowest number which of them to mirror in the water, so what tells her apart is seen and not written. A blow knows whose it is (`by`), so a guard answers the shadow that leapt and not her. While somebody still has to tell which of them she is, the room calls them `veiled`: the automatic strike leaves them alone, and whatever somebody has begun before the mist cleared, a circle, a wheel, a rain of swords or broken ground (`began`), does them nothing. Nor does the ward of a fist fighter that goes off by itself. No mark of a broken stance is sent of them and no sword follows her into the mist (`Zone.plain`), and nothing throws a shadow down. Whoever cuts one has asked for it.
- What somebody reads (`tipOf`) may be his alone. Only whoever has the fire of a shadow under his feet is told to leave it, for as long as it burns.
- `src/render/worldLords.ts` fetches a lord's model and his code when his door is open on the page, and lets go of both a minute after the last one has left. One that is on its way is not asked for again, and is given back if nobody stands at that door when it comes. `src/render/lords` dresses the bodies and effects of the tower in what the server says. Each `Show` makes up the little of `SimState` that the body reads, relative to the middle of the court.
- `tests/world/lordPlayer.ts` plays him carefully from what everybody is shown. In the maze of the fox it knows her by her number, as somebody does who looks at the water. With `blind` it goes for any one of them, and `world-dungeons.mjs --blind` measures that. The tests, the balance and the pictures use these hands: `node scripts/verify/world-lords.mjs --lord=fox [--party] [--hard] [--level=low]` takes one picture of every blow and counts the draws.

## The rift in the open field

For one minute more foes stand up in one of the camps, and every one that falls fills a bar whose next reward is shown. It is behind the flag `rift`.

- `src/world/rift.ts` holds the rules. A region has at most one (`Zone.rift`) and steps it. A foe counts for whoever would be paid for it in the field (`Zone.earned`), and a bar pays whoever has a share of a tenth of its foes, of two at most. It opens the places that a crowd at the camp opens anyway, so a frame is as long as before. It is saved with the region while it is open, and each reward has a receipt of its own, named by the tick at which the rift began.
- `Frame.rift` (`RiftView`) says where it is and how long it lasts. Only whoever is near, or has a share already, is told how the bar stands.
- `src/render/worldRift.ts` draws the golden line and takes a quarter of the light, `src/ui/WorldRift.tsx` the bar at the top, the line above the map and the mark on it.

## The boards of the open world

Who has the most cultivation, and which party was the fastest through each dungeon. They are behind the flag `boards`.

- `src/world/boards.ts` says which boards there are (`Look`) and what a reader gets (`BoardView`). `server/world/boards.ts` has their three tables, whose version stands there alone (`boardsVersion`).
- Nothing is ranked while somebody reads. `cleared` writes a time in the transaction that pays for the fight. `Boards` collects whose cultivation has changed and writes it down once a minute. After a start it looks once through everybody for what it has missed, five hundred at a time so that other orders go in between, and takes off whoever an older release has erased.
- A place is the true one, so a reader sees a gap where somebody stands whom he has blocked, or who has blocked him.
- `src/ui/WorldBoards.tsx` is the page, on the table and the tabs of the Tower's leaderboard. Another board needs a `Look` of its own and a place in `src/ui/boards/WorldBoard.tsx`.

### One page for the boards of all modes, and one profile

The lobby, the open world and the arena open the same page, `src/ui/boards/BoardsPage.tsx`, with a tab for each board: the Tower, the realms, the dungeons, the arena. The names and their order are in `NAMES`. Whoever opens the page hands in what it can draw, and what is not handed in has no tab.

- `LobbyBoards` draws the Tower's by itself. It fetches the code of the open world only once somebody turns to one of the others, and says why a board cannot be read: no answer, no character, or a server that keeps none (`Shut.tsx`).
- `src/ui/profile/Ladders.tsx` shows the farthest floor, the realm and the rank side by side, in the group Character of every mode. In the lobby the floor is that of the saves in this browser, which `TowerLink` holds against the account. The open world does not touch them, so there it shows what the session says of the account (`tower`), and the saves only if they belong to the same one. The boards of a harder Tower are one more line in `NAMES`.
- `src/ui/profile/Season.tsx` stands below it: how long the season lasts, how far it is to the next title, and what the seasons before have left. `useSeason` takes the calendar from the session, and from the board while the open world is away. Every calendar carries when it was heard (`heardNow` in `server/terms.ts`), so the time goes on from there however late a page is opened. `src/ui/parts/Season.tsx` has the words for the time that is left, for the boards of both modes and for the profile.
- `server/world/terms.ts` writes down how far an account has climbed in a season, and gives a title for it when somebody comes back after its end (`giveHonours`). `shown` in `src/world/terms.ts` picks the one that stands beside the name.
- `useSession` asks for the session once for all who show it, and again by itself while the open world is away. The question belongs to nobody in particular, so a page that is closed takes nothing away from the lobby below it.
- `node scripts/verify/world-ladders.mjs` opens all of it from all three modes, and from a lobby without a character, without the features and without a server.

## Three tasks a day

They are behind the feature `daily_tasks`. `src/world/tasks.ts` says what a day can ask for and what counts for it in each mode, `server/world/tasks.ts` draws and counts.

- The tasks follow from the day (UTC) and from what the server has open, so nobody writes them down and everybody has the same. What somebody has done is counted from the journal (`world_receipt`) whenever he looks. There is no counter that could disagree with it.
- Each task pays 20 ash, once: the order is `task/<day>/<kind>`, and the journal takes an order only once. They share the 210 ash of the day with the Tower and the arena (`leftToday`). A task that no longer fits waits until the end of the next day. Nothing is lost by missing a day.
- Of the matches in the arena only those count that the search has made, with a round fought to its end, and three a day against the same opponent (`credited`). It is written into the receipt with the match, so a match from before the feature was on counts for nothing.
- A run of the Tower counts on the day it is handed in. Automatic hunting counts for nothing. The task `far` can be done in the open world only where `runs` or `hunts` is on, so elsewhere nobody is asked for it. The page names only the ways that are open (`extras` in the answer), and for a guest only the open world.
- When nobody answers, `useTasks` goes on asking, a little later each time, and the page says so above what it knew last.
- Table version 11 is only an index for the ash of the day. An older release does not know `task/` in the journal, but keeps it.

## The gate to the Tower at Bến Đèn

A way from the open world into the Tower and back, behind the feature `tower_gate`. A page without the lobby has none, for nothing would lead back. Nobody needs it: the lobby leads into the Tower as it always did.

- It is a place (`towerDoor`, `src/world/shore.ts`) beside the small pagoda west of the dock, where two lanterns burn as long as it is open. The order `tower:enter` is taken only there. It is refused in a party, which has to be left first, so that nobody loses one without having been told.
- `climb` (`server/world/game.ts`) takes the character out of the region like a journey does, writes down the spot, answers `tower` and closes the connection. So the place in the region is free at once, and for whoever comes back the region may be full, as for everybody.
- The page then opens the lobby on the Tower. `src/ui/towerGate.ts` remembers in the tab that he came by the gate, and the lobby, the menu of a run and the end of a run offer the way back. It leads to the spot that was written down. Whether the gate is open by then does not matter.
- `node scripts/verify/world-tower-gate.mjs` walks it on a computer and on a phone in both languages, and closes the gate while somebody is in the Tower.


## Beyond the edge

`Sight` (`render/beyond.ts`) knows the picture as the camera has it. `isBeyond` says whether a place is outside of it or under a panel, and `wayTo` which way it lies from the ronin, also for whoever stands behind the camera: a straight line over the water stays one in the picture, so its direction follows from both ends without dividing by the depth.

`threatsOf` picks who gets an arrow: whoever winds up or strikes out there, a bolt under the name of its owner, and the last few of a wave. `reachOf` goes from the ronin towards the edge until it meets the frame or a panel, and `spread` turns arrows apart that would lie on each other. All three are plain functions. `vfx/beyond.ts` draws the outcome in one batch, straight on the screen.

`waysTo` says the same more quietly for the rim of the circle in the tower: which way the nearest three lie whom he cannot see, in sixteenths of a turn.

Where the interface lies is asked of the page itself (`ui/panels.ts`), about twice a second, and handed on as `RenderContext.panels`. A new panel that stays has to be named there.

## Look

- Lit materials go through `stylize()` in `src/render/stylized.ts`: rim light, stone grain, wet edges, snow cover, hit flash, dissolve.
- Whoever is played stands in more light than the ground (`limelit` in `actors/limelight.ts`, flag `limelight`). The season's light is stronger on his body and on all that hangs on it, no cloth falls below a share of its own colour in any shade, and the backlight lies only on what faces up. Before that the season took a fifth of the brightness from white cloth, gold and skin, and the backlight lay all around him, pink in spring, and hid the pattern of dark cloth. The share is a uniform of each material, so everybody has one program and enemies, lords and Tâm Ma are drawn as they were. A new part of a player that is drawn on its own has to go through `limelit` too.
- What a season looks like is said once for both modes: its colours in `palette.ts`, and what follows from them in `season.ts`. That is the light from the whole sky as nine colours (spherical harmonics, reckoned once a season), the mist on the ground, the earth, and where a season begins in the open world (`seasonAt`). `Environment.season` holds what there is of it at the moment and is there only with the flag `scenery`, which is open (`?try=-scenery` shuts it). Without it every shader is the one it was before.
- With that flag `grain.ts` goes over what `stylize()` has made: `dress` puts the light of the sky in the place of the hemisphere light and draws stone in dry strokes, wood in fibres, damp earth with a darker rim, and snow combed by the wind. Which of them a material is follows from its name (`grainOf` there). The banks of the Tower are rock and soil in one mesh, so `bank` tells them apart by the colour of the vertices and by the slope, and leaves the paved arena alone. The snow has no glints: single bright pixels flicker as soon as the camera moves. All of it comes from the one noise texture and stays under the limit of 0.96. The finest layer ends between 20 and 42 metres and is left out on low (`uFine`). On level ground the light of the sky is the plain one still, so a warning reads there as before. In the open world the share is added that the Tower gets from its map of the sky.
- `Haze` (`haze.ts`) is fog that also knows height. The mist on the ground begins behind the point the camera looks at, so it lies in the upper third of the picture and never over the fight. How much of it a season has is `MIST` in `season.ts`. three has two numbers for its linear fog, which nothing here uses, and they carry density and mist into every shader. Its chunks are changed when the first `Haze` is made, so never without the flag.
- The same flag gives each season plants of its own (`plants.ts`): shapes built when the set is, out of blades, leaves and the flowers and pads that are there, so there is no new file. In the open world `Meadow` (`shore/wilds.ts`) sets them in thickets where the plain grass has its tufts, never in water or on a trail. `Land.fights` lists where people fight, the stages of a hunt that have a place of their own among them: within 7 metres of the middle nothing grows at all, around that nothing is higher than a knee, and a tree that would stand before a fight is left out, also where it belongs to the next camp. The Tower has one mesh for each season (`world/garden.ts`), and so one draw for all that grows there. No plant, crown or drifting leaf has a hue of a warning or of the souls while it is as bright and full as they are, which is why the maples turn ochre (`ochre`) and the heart of the lotus is pale. `tests/plants.test.ts` looks at every colour.
- One wind bends them all (`air.ts`). `Air` holds how far its gusts have come, and `bendAt` says how far a place gives way, in the shaders as on the processor, so neighbours bend one after the other. Grass, reeds, crowns, bamboo and flags ask it. The gale of the Tower is the same wind, only harder. With reduced motion `Air.still` holds everything where it is. The scarf is simulated and takes the strength of the wind from `uWind`, as before.
- How much grows is a matter of the level (`DENSITY`), where it grows is not. The set is laid out by one row of chance, so all is dealt first and then left out from the end of a list that is in the order of chance. Low shows a part of medium, and medium a part of high. Trees, rocks, lanterns and bamboo stand on every level (`tests/world/meadow.test.ts`).
- What is far away takes a simpler shape (`farShape.ts`): crowns have half the leaves, each larger, and lanterns fewer corners. Every corner moves from one shape to the other between the two distances in `SIMPLER`, so nothing jumps, and once all of a draw has got there the rest of its index is left out. Shadows and the mirror have the simpler shape everywhere. `shadowCells` in `world/cells.ts` leaves out what the camera does not see of the stage of the Tower, in cells of 4 metres.
- The set of the open world gets its shade when it is built (`shore/shade.ts`): rocks, ice and painted bodies on their corners, and the ground, which is a single flat picture, in that picture (`settleShade`).
- The set keeps its shadow (`KeptShadow` in `keptShadow.ts`, with the same flag): what stands still is on `LAYER_KEPT`, and its map is drawn again only after the player has walked five metres, the sun has turned, or a piece has come, gone or fallen. The light that owns it is in no scene, so three does not see it, and the shaders of `grain.ts` and of the water read the map themselves. On high in the Tower it takes over where the map of the fight ends. On medium and low all of the set comes from it, and the map of the fight draws only what moves. In the open world only those have it who have no map around the player: low, and medium on a touch screen. A new piece of the set that stands still goes on that layer; one that moves must not.
- On high `Occlusion` (`occlusion.ts`) takes light out of corners and from under whoever stands on the ground. It is a mesh in the scene that is drawn after all that is solid and before all that is see-through, so a warning, a stroke of ink or a glow is never darkened by it. It needs the samples of the picture, and works at half of the resolution, or at a quarter from four million pixels on.
- The arena has a stage of its own (`render/arena/stage.ts`), one for all matches: a round floor of stone on a frozen water at night, so wide that whoever is held at the border still stands on it and the ice begins right behind them, and no line is drawn. `PAVED` in there is where its stone can be seen to end, because the model goes on below the ice. `WorldView` puts it where the `Shore` would be (`Place` is what it asks of both) as long as the frame says `arena`. Everything on it comes from models the game has. Whatever is tall stands north of the floor, behind the fight as the camera sees it. Its air is clearer than that of the lake, because the haze there turns dark stone and dark clothes into the same grey.
- Bloom is selective by construction. `stylize()` caps lit surfaces at 0.96, and the bloom pass keeps only what is above 1. Only emissive materials and effect shaders can glow.
- Colour means something: cold cyan is the player and souls, hot vermilion is danger, and the season owns everything else.
- The interface of every mode reads one set of tokens. `src/styles/base.css` holds the colours, eight type sizes, spacing, speeds and layers, `src/styles/hub.css` the measures of the hub, and `src/styles/screens.css` the five kinds of screen, which `scripts/styles.ts` writes out when the page is built. `tests/styles.test.ts` counts what each other file still writes by hand, and those numbers may only fall.
- Every icon is a drawing on one grid of 24 in `src/ui/parts/icons.tsx`. The small signs that stand among words, and that the scene draws as well, are in `src/world/signs.ts`.

## Quality

`settingsFor` (`render/quality.ts`) says what a level comes to on this screen: the smoothing of edges follows the pixel ratio, four samples on ordinary pixels and two from a ratio of 1.5, where nobody can tell them from four and they cost far less.

- `Governor` watches how long frames take. The dark in the corners goes before all else (`freeStepsOf`): it builds nothing, so it may go in the middle of a fight. The samples go next, then two fifths of the mirror in the pond, and the resolution of the picture last. Samples and mirror build new targets, so they wait until nobody is about (`GameApp.calm`); in a fight the resolution helps out, in small steps, and comes back with the next step in the calm.
- If nothing it gave up has made the frames any shorter, something else sets the pace, such as a display that saves power, and it gives everything back.
- `GameApp.tune` is the only place that hands settings on. `setQuality` of a system may be called at any time, with settings that differ in a single number.
- While the run is paused, a frame is drawn fifteen times a second. The gamepad is still read with every frame of the screen, so menus answer at once. A picture that is being painted is drawn at the full rate.

## Camera

`CameraRig` eases between a handful of shots, among them play, boss, title and fallen.

- In a boss fight it looks at a point between ronin and boss, from the shortest distance that keeps both inside the part of the frame the HUD leaves free.
- On screens narrower than 1.45:1 the lens widens and the camera steps back. The title only widens, because a ring of lanterns stands right behind it.
- When the boss winds up a leap, the camera steps back at once to where the top of the leap fits in. `tests/camera.test.ts` checks this from six directions and on three shapes of screen.
- In the maze of the fox it steps back to `MAZE`, high enough to see everyone who sits round the dais and what is mirrored beneath them.
- When nobody is left and he puts his sword away, the camera comes close (`HUSH`), and goes back as soon as he moves or anybody rises.
- When a boss rises, `present` lays an entrance over the shot of the moment (`src/render/entrance.ts`): the usual camera goes on underneath, and `enter` mixes the two by how much of the entrance there is, so it can end at any time without a jump. `GameApp` hands the simulation empty input as long as `presenting` holds. The simulation knows nothing of it; `tests/entrance.test.ts` makes sure that no boss strikes before the camera is back.
- The haze thins as the camera steps back, so distant views stay clear.
- `linger` goes a little way to where the last of a wave fell. It is laid over the shot of the moment just before it is drawn, as an entrance is, so nothing has to be eased back.

## How a blow feels

`src/engine/feel.ts` is one table from an event to what the camera and the clock make of it: `shake`, `kick`, `stop` (time stands still), `crawl` (time slows down). `GameApp.feel` applies it, and `react` is left with words and pictures.

- `Feeling` remembers only what it needs to know how somebody fell: the last blow, and who fell in the last quarter of a second. It lives outside the simulation, which goes on in whole ticks and knows nothing of stops.
- Stops are rationed, one in 0.28 seconds. In between, only one with more `weight` gets through: a kill after a critical blow, and always a parry or the end of a lord.
- The settings have the last word: `stops` for stops and slow motion, `shake` for every shake, `looks` for all that takes the camera away from him. A request for less motion turns off the last two.

The open world cannot stop its clock, for others stand in the same one. Behind the flag `feel`, which is open (`?try=-feel` shuts it), a blow is felt there by poses alone. How long each blow holds, what is heard as it begins and how the view gives stands with the move itself (`Feel` in `src/world/frames.ts`).

- `src/world/feel.ts` is plain arithmetic. `Blow` says how far a clip is shown behind or ahead of its move, and `reaches` whom it meets by the numbers of the region, so that one's own page need not wait for the answer to hold a pose. It decides nothing else: every hit is still the region's word.
- `src/render/worldFeel.ts` follows everybody in sight, tells the view what to show, and takes what has been shown and heard out of the events of the region, whichever of the two was first. In a match the region announces a blow long before it lands. There everything keeps to the tick it has named, and a press that is only foreseen gets neither light nor sound.
- `src/render/worldTraces.ts` holds the light of a cut that has not landed yet. It is brightest in the frame of the hit, moves along if the region has it land at another time, and goes out if the cut is broken off.
- Whoever is about to strike never holds a pose, so no warning is late, and nothing holds or shakes for the one who is hit.

## Sound

Nothing is downloaded. `sounds.ts` builds each sound from the blocks in `dsp.ts` while the loading screen is up.

- `cues.ts` says which sound answers which event. It is a plain function without audio, and so is the score, so the tests cover both.
- The score has three parts. `sceneOf` in `music.ts` boils the state of the game down to what the music hears: season, mood, which lord, his second half, how hot the fight is, how much life is left. `Composer` turns that into notes, step by step, sixteen steps to a round. `themes.ts` holds what is played: phrases, bass, drums and tunes for the flute, all written in steps of the season's scale. A new lord needs an entry in `THEMES`, and TypeScript asks for it.
- A change of mood starts at once, heat only with the next round. The music cools down one step at a time, after two rounds that were quieter.
- The flute (`flute.ts`) is the one instrument that is not a recording made in advance. Every note is an oscillator and a band of noise that share one envelope, and the nodes are gone when it ends.
- `MATTERS` in `Soundscape` names the sounds for which the music steps aside, and for how long.
- Everything pitched is tuned to D, and souls climb the scale of the season, so effects and music never clash.
- `Soundscape` owns the audio context. Browsers allow one only after a touch or a key, so it is created then. It stops while the page is hidden or the sound is off.
- Heavy attacks swell while they wind up (`enemyWindup`): they can be heard coming from off screen. Four voices say what is drawn on the ground (`TELLS`, switch `tells`): `quake` a ring, `draft` a strip, `steel` a fan, and `embers` shots, which nothing marks. Each is made to be loudest at `STRUCK` seconds and is played as much faster or slower as it takes to be so when the blow lands. An art of a lord, a core that bursts, and a light blow from off screen keep `warn`.

## The ronin

`scripts/ronin` holds everything he is made of:

- `figure.glb` and `figure.webp`: his body with its bones, and the one picture all of it is painted from. `figure.py` made them out of the workshop's character, which is not in this repository.
- `clips.mjs`: his movements as keys for hips, chest, sword, hands and feet. `stance.mjs` turns them into joints: a foot on the ground stays where it is, the edge of the sword looks where the cut goes, and elbows and wrists find their own way.
- `dress.mjs`: what hat and scabbard do. `sway.json`: chains of bones that hang and swing.
- `vrma.mjs` writes the same clips as VRM animations, for the workshop.

`scripts/vophu` and `scripts/transu` hold the other two. They stand on the same 33 bones and use the same `stance.mjs`, with all twenty-five clips of their own. Nine of these (`BORROWED` in `src/render/worldActor.ts`) are behind the flag `clips`: while it is off, both take them from the ronin as before. The brushes of the array master hang on a bone of their own, `brush`. A clip can move such a bone with `loose`: when she falls, `drop.mjs` works out how the brush falls and comes to rest.

How somebody bears himself between his moves is in the `bearing.mjs` of each of the three: a stance, a walk, a sprint, a turn to either side, a fall, the way up again and a stagger. The ronin's eight are a file of their own, `bearing.glb`, which is loaded after the title, and only by those who will see it. `actors/bearing.ts` chooses among the calm five by how near the nearest foe is, how fast he goes and for how long, and which way he is to look. They are seen with the flag `clips`, in the tower as well, where they change the picture and no rule. In town nobody sprints or stands ready, but whoever runs there is seen to run: at full speed a walk would have to take three steps in the time of one. The other three are shown whenever the region says that somebody falls, gets up or staggers, which it does only with its feature `falls` (`src/world/moves.ts` and `downs.ts`, described in `docs/mmorpg/classes.md`).

In the game, `actors/motion.ts` blends one movement into the next. Into a loop the difference is eased away. Into an action every joint heads straight for the pose at the end of the blend, and `lead.ts` sees to it that the sword takes the shortest way there, not each joint by itself. `sway.ts` lets hair, hems and tassels swing, and `scarf.ts` draws the torn ends of the scarf over two simulated strips of cloth.

Everybody with the ronin's 33 bones is moved by `actors/figureMotion.ts`, which knows no class: legs and torso play clips of their own, the hips turn where he goes, the gait follows the metres he covers, and he leans against a start and a stop. What it is to show is in `actors/manners.ts`, one table for the tower and one for each calling of the open world: how long a state takes to take over (`fade`, `after` for one pair of states), whether the clock, the ground or the action sets its pace, whether the legs may run under it (`over`), whether it throws him about so that no foot is held (`tumbles`), and what stands in for it until its clip is made (`instead`). A new clip needs a line there and nothing else in the renderer. `actors/footing.ts` leaves a foot that stands where it is and lets him take a step when it is left behind; the tower does without it and looks as it always did (`tests/figureMotion.test.ts` holds its poses). A clip can also be shown in part, from one frame to another over a given time: `part` in `src/world/moves.ts` says which.

In the open world all of this is behind the flag `footwork`, which is open (`?try=-footwork` shuts it). With it other players also go evenly between two words of the region (`glide.ts`), and one's own fighter turns with the stick instead of after the region has answered. `LocalMotion` in `src/world/prediction.ts` remembers which command turned him last, so he stays turned after the stick is let go, and a foretold blow goes the same way, until the region has heard of that command. It also tells the legs whether he is on his way: his speed in a single picture does not, because every word of the region puts him right by a few centimetres. Without it only one's own fighter has legs and torso apart, and all others play one clip with the whole body. Whoever is more than 16 metres away is moved 15 times a second, on every quality: closer by it would show. `node scripts/verify/world-motion.mjs` measures it with the flag off and on in about two minutes: how far feet slide, whether he runs on while the stick is held, whether he turns round in one go, where a body faces after twenty dashes and cuts, how far a joint jumps at a change of state, and what twelve fighters cost on `low`. With `--sheets strike,dash,skill,hurt,turn,tap,cut,stop,fall,down,shaken,away,stroll,sprint,round` it writes rows of pictures instead, and `--try clips` turns another flag on for all of it.

## How models are packed

`scripts/assets/lighten.mjs` is the last step of every build. It stores each number in as few bytes as it is worth and as few as glTF allows without a decoder, which the page's security policy would not let run:

- Normals take one byte a part, coordinates on a picture two (`KHR_mesh_quantization`). Coordinates that leave the picture stay full numbers.
- Turns of bones take two bytes a part, which plain glTF allows.
- Places and movements stay full numbers, because shapes are instanced without the transform of their node. They are rounded to an eighth of a millimetre, so that gzip finds more to save.
- Numbers of one sort lie side by side in the file (`lib.mjs`), not vertex by vertex, for the same reason.

What is welded (`weld.ts`) becomes full numbers again on its way to the graphics card. The scenery stays small there too.

Pictures inside a GLB are decoded from their bytes (`assets.ts`), because the page's security policy allows no `blob:` addresses.

### Who comes later

`LoadedAssets.load` fetches what the title and the first waves need. The eleven models in `LATE_MODELS` (`src/render/late.ts`) follow through `loadLate`, which keeps what has arrived and is called again after a pause if the line breaks.

A `Latecomer` stands in for each system that needs one of them. It builds the real system in a hidden group once the models are there, passes on what happened to its foes meanwhile, and shows the group when all shaders are compiled. `GameApp` does each step of this in a moment without foes (`quiet`), also the one picture in which each sort of them throws its first shadow (`castOnce`). While a foe is about whose model is missing (`asksForLate`), no tick is taken and `HudState.awaits` is set.

**Only whoever is played is fetched.** `OWN_MODELS` lists what a single calling is drawn with. The title brings those of the calling that was chosen last, and the others wait until somebody chooses them, watches a run of theirs, or meets the reflection, which is the ronin. The flying swords come with every title, because the ring of a duel, the seals of the drum and the reflection are cut from their file. A `Latecomer` with a calling is hidden and told nothing while somebody else plays.

A new model that is not met in the first minutes belongs into `LATE_MODELS`, and its system into a `late(...)` in `src/render/actors/index.ts`.

## The inspector

F3 opens a panel for whoever works on the game (`ui/hud/PerfPanel.tsx`). What is in it, `Inspector.tsx`, is a file of its own that is loaded when it is first opened.

- **Passes** (`render/meter.ts`): draw calls and triangles of the reflection, the shadows, the scene, the bloom and the grading. They always add up to what the renderer counts. Whoever adds a pass encloses it in `begin` and `end` and gives it a name in `PASSES`. The brush of a picture counts as grading.
- **Time on the graphics card** is measured only while the panel is open. A card works on several passes at once, so a clock for each of them counts the same moment more than once. Instead one frame in six is timed by a single clock, which starts once the card is idle and stops after another pass every time; what a pass costs is the difference. Waiting for the card holds up that frame, so frame rates are to be read with the panel closed, as `verify:web` does. The figures include whatever other programs have the card do meanwhile. Browsers without `EXT_disjoint_timer_query_webgl2` show a dash.
- **GPU memory** (`render/gpuMemory.ts`): what the page has asked the graphics card to hold, next to what the quality level may take: 450 MB on high in a window of 1920 × 1080, 280 on medium at 1440 × 900, 150 on low at 1280 × 720, each with as many pixels to one of the window's as the level draws. In a larger window only what is drawn into may grow (`budgetFor`). More than that is a warning and stops nobody. Browsers do not tell how much it is, so the calls that make textures, targets and buffers are listened to and their sizes added up. A driver may round up. The open world has no inspector; `world-profile.mjs`, `world-hub-profile.mjs` and `profile.mjs` write the same figures for both games. How much it is depends on the size of the window: `world-memory.mjs` goes through them and fails above the budget, and `docs/web-perf-report.md` has the table. `render/targets.ts` keeps what is drawn into small: light in half the room where there are many pixels, no depth that nobody reads, shadow maps with next to no colour. In the open world the pictures of the models are half as wide and as high on low (`LoadedAssets.setSmall`), and the model of a calling is let go of a minute after the last who has it has gone (`WorldView.letGo`).
- **The fight** (`engine/ledger.ts`): hit-stop, attacks being wound up, damage a second by source over the last five seconds, and the harm done to the ronin by whom. It listens to the events, as the sound does.

`playerHit` and `drain` name in `by` whom the harm comes from: a kind of enemy, a bursting `core`, the `sky`, falling `bamboo`, the pole of the `ferry` or the `army` of the night. Bolts, rings and walls of water count for whoever sent them. A blow counts for what gets through armour and mail, so one that the petals take whole counts for nobody. The screen after a fall reads the same ledger. None of it reaches back into the rules, so it changes nothing about how a run is replayed.

With which blow it was the rules do not say. `engine/blow.ts` tells it from the tick he falls in: a shot that has ended on him, a ring that runs through him, or what they were doing. `captureStep` asks for it, because by the next tick they may have gone on to something else. Where that leaves a doubt it names no more than whose blow it was. The dictionaries hold a line for each under `escapes`, with the way out that holds for all three callings, and `Fallen.tsx` shows it (switch `escapes`). Beside it the swordsman can call out whoever felled him with `GameApp.duel`. The other two are not offered that, because in a duel everybody is the swordsman.

## Cleanup

Whoever creates a geometry, material, texture or render target disposes it. Systems release theirs in `dispose()`, `LoadedAssets` releases the GLB contents, and `GameApp.dispose()` runs all of it, closes the audio context, and gives up the WebGL context last.

A browser can take the WebGL context away, for instance when the graphics driver restarts. `GameApp` then pauses the run and waits. Once the context is back, three uploads geometries and textures again by itself. Only what was drawn once and kept needs help: a system that does so implements `onContextRestored`, as the reflection map does. So does the meter of the inspector, whose clock belongs to the context.

Safari takes the context away as well if one answer from the graphics card takes more than 15 seconds, and on a busy or slow machine a single shader can. So the first frame is laid out but not drawn (`frame(0, false)`), `PostPipeline.compile` asks for all shaders at once, and nothing is drawn before they are ready. Whoever draws before that makes the game wait for its shaders one by one. The shaders for shadows are not part of what can be asked for, so `castOnce` lets one of each sort throw its shadow in a picture that nobody sees.
