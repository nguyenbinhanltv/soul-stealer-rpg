# Soul swords: ink, bronze and three spirits

Plan of 25 December 2026. All six steps are built, each with what became of it under [Steps](#steps): the shown fan is in [stage.ts](../src/render/stage.ts), the dragon of step 2 in [dragon.ts](../src/render/vfx/dragon.ts), the nine weapons in [blades.py](../scripts/blender/models/blades.py) and [blades.glb](../public/assets/blades.glb), the brush strokes in [strokes.ts](../src/render/vfx/strokes.ts), the three spirits in [spirits.ts](../src/render/vfx/spirits.ts), and the signs and the one sword in [glyphs.mjs](../scripts/assets/glyphs.mjs) and [onesword.py](../scripts/blender/models/onesword.py). It takes the look of the flying blades further than [flying-blades-plan.md](flying-blades-plan.md) did; families, forms, names and creatures stay. The rules of the game stay as they are, so old runs still replay for the leaderboard.

![The target, painted over a picture of the running game](concepts/swords-ingame.jpg)

## What is wrong today

![Today, from the camera of the game](concepts/swords-today.jpg)

| | What one sees | Why, measured |
|---|---|---|
| 1 | Six blades are one tangle behind his hat | The hilts stand 0.38 m from his back and 25 degrees apart. Half-way up that leaves 0.43 m for each, and the widest form takes 0.78 m. When he looks to the side, the camera sees the fan edge-on: 42 to 47 % of the swords is hidden by others |
| 2 | Coloured outlines instead of steel | A thin bright band runs round every part, even at rest. At this size it is all that is left of the weapon |
| 3 | A bag of sweets: mint, lavender, blue, gold | The colour tells the tier, so one fan holds up to five colours, and one family has a different one each time |
| 4 | Milky grey steel | The steel is 25 % metal, and the surroundings are reflected at 42 %. There is hardly any black in it, and no flash |
| 5 | Cut out of card | A weapon is 2 to 4 cm thick, its guard as well. Dragon, bird and turtle are flat pictures |
| 6 | Details that nobody sees, or sees wrongly | The camera is 18.5 m away: 91 pixels a metre at 1600 x 900, and an upright sword is 70 to 105 pixels long. Whatever is narrower than 3 cm is noise. The harp strings of *Huyền Nguyệt* look like a ladder, the bands of *Liệt Sơn* like a strip of film |
| 7 | The highest tier drowns | Weapon, drum, pillar and ground all shine in the same gold |

The parts that float, the silk, the swords of light and the drum of the formation are sound. They stay and get better clothes.

## The direction

![Three ways to draw one sword](concepts/swords-directions.jpg)

| | Strong | Weak |
|---|---|---|
| **Ink**, left | The most wuxia of the three. Nobody else's game looks like it. The brush is there already: `BRUSH_GLSL`, the crescents, the entrance of the bosses | The sword itself is plain |
| **Bronze**, middle | Weight, age, and it is ours: the drums of Đông Sơn | Dark and heavy, little happens |
| **Spirit light**, right | Shines from afar | Glass and glow again, as in many other games |

**Proposal: bronze for the body, ink for the force, spirit light only for the fifth tier.** Steel and bronze are what one can touch. Everything that moves around them is written with a brush. Light is what a sword earns.

Five rules follow, and every picture is held against them:

1. **The shape tells the family.** A curve, a line, a slab. It has to work as a black spot 100 pixels high.
2. **The colour tells the family, too.** One light for each, and only cold ones, because hot ones belong to the enemy.
3. **The amount tells the tier.** More parts, more strokes, longer silk. Gold is only in the fifth, in small places.
4. **No outline, ever.** What makes a sword stand out is a bright edge against black iron, and dark ink behind it.
5. **At rest it is quiet.** Then a volley is an event.

| Family | Its light | At rest | Metal |
|---|---|---|---|
| Nguyệt Đao | moon silver `#dcecff` | almost white | mirror steel, black lacquer |
| Kinh Lôi | azure `#5b9bff`, violet at the ends `#8a6bff` | a thread in the steel | mirror steel, green bronze |
| Phá Sơn | deep jade `#2fd08c` | glows in the cleft | black iron, stone |

## The nine weapons

![At the size they have in the game: today above, the drawings below](concepts/swords-size.jpg)

The test that counts. Both rows are shrunk to the pixels of the game and enlarged again. The drawings have it easier, as they stand on dark ground. That is why the fan brings its own darkness, see below.

### Nguyệt Đao, moon sabre, the Lạc bird

![Moon sabre](concepts/swords-moon.jpg)

| Form | Tiers | New |
|---|---|---|
| Tân Nguyệt | I, II | A slim curve with a black back. The moons along the blade go; a folded wing of bronze is the collar |
| Huyền Nguyệt | III, IV | No more strings. The bird lies along the back, wing to one side, and three long feathers of steel float behind it |
| Vọng Nguyệt | V | The curve nearly closes round a moon of pale jade with the star of the drums. Seven feathers are one wing: folded at rest, open when he takes aim |

### Kinh Lôi, thunder sword, the dragon

![Thunder sword](concepts/swords-thunder.jpg)

| Form | Tiers | New |
|---|---|---|
| Thất Tinh | I, II | The straight sword of the tales: slender, bright, seven stars, whiskers of a dragon for a guard |
| Tử Điện | III, IV | A dragon's head in the round holds the blade in its jaws. The steel is split, and the lightning is in the gap. A short sword at either side |
| Thiên Cổ | V | Two tongues of steel, antlers that sweep forward, six swords of light behind it like a crown, a ring of six drums |

### Phá Sơn, mountain breaker, the golden turtle

![Mountain breaker](concepts/swords-mountain.jpg)

| Form | Tiers | New |
|---|---|---|
| Trọng Kiếm | I, II | One broad piece of black iron, ground on one side only. The broken point floats above it |
| Liệt Sơn | III, IV | One cleft from edge to edge instead of three blocks one above the other. Jade light in the depth of it |
| Trấn Nhạc | V | A mountain with a cutting edge, a waterfall of light in the middle, a turtle in the round that carries it |

### Guards

![Guards, for the modeller](concepts/swords-guards.jpg)

### What does not count in these drawings

- The swords of light beside Kinh Lôi point down. They have to point the way the blade does.
- The bill of the bird on *Huyền Nguyệt* crosses the cutting edge. It runs up the back, as on the sheet of the guards.
- Trees and clouds on *Trấn Nhạc* are smaller than 3 cm. Peaks, edge and waterfall are enough.
- In the target picture the swords are about twice as large as they can be, or they would hide the enemies behind him. It also shows a companion of the second sword as if it were a seventh.
- The sixth panel of the sheet below joins two families. Only equals become one.
- Pavilions, bridges and moons in the background are not our garden.

## The fan

- **Wider.** Hilts 0.62 m from his back instead of 0.38, the fan 150 degrees wide instead of 124.
- **It turns to whoever looks.** The fan as drawn never stands more than 45 degrees away from the camera, whichever way he faces. This matters most, see the table.
- **Larger to the eye.** At home a blade is drawn 1.2 times its size, and shrinks to its true one while he takes aim (0.28 s).
- **Folded.** Floating parts lie close at rest, so that no form is wider than 0.55 m. They open when he takes aim.
- **Its own night.** The lavender drum behind the fan becomes a wash of dark ink with a dry rim, and the drum is only a breath of light in it. Bright edges have something to stand against, on grey stone as on snow.

How much of six swords is hidden by others, in percent, with every sword taken as a rectangle:

| He looks | to the camera | half to the side | to the side | half away | away |
|---|---|---|---|---|---|
| Today | 12 | 15 to 17 | 42 to 47 | 17 to 20 | 11 |
| Wider, larger, folded | 2 | 4 to 5 | 38 to 46 | 5 to 6 | 2 |
| The same, and turned to the camera | 2 | 4 to 5 | 4 to 6 | 5 to 6 | 2 |

All this is only drawn. `src/game/places.ts` does not change, so a volley starts where it always did and the balance is the same. For that, one function says where a blade is *shown* (`src/render/stage.ts`, new). `bladeView.ts` and `vfx/blades.ts` both ask it, or the trails would start beside the blades.

## Metal that flashes

- **Steel**: all metal, roughness 0.12 at the edge and 0.35 on the flat. It mirrors a small painted sky of its own, with one hard bright band on black, instead of the dim surroundings. So a flash runs over it whenever he turns or it moves. This is one texture lookup.
- **Edge**: a ground face at least 2.5 cm wide, so that it is two pixels in the game.
- **Volume**: blades have a ridge and are up to 6 cm thick, guards up to 16 cm. From above one sees their upper side, so this is worth more than it sounds.
- **Bronze**: dark green in the depths, polished on the heights. Painted from the shape itself by the workshop (`scripts/blender/lib/paint.py`).
- **Light sits inside**: the vein, the cleft, the moon. The band round the outline (`swordLight.ts`) is gone at rest and becomes a brush stroke in flight.

## Force, written with a brush

![Six moments](concepts/swords-qi.jpg)

Six real brush strokes, drawn by Codex as one black and white picture (wet, dry, split, hooked, a ring, a splash), replace noise as the grain of the ribbons. Ink outside, light in the core. It works on snow, where pure light is lost.

| Moment | Phase in the code | What happens | Lasts |
|---|---|---|---|
| At rest | `orbit` | One thin stroke for each tier breathes round the blade. A flash along the edge every 5 s | always |
| Taking aim | `aim` | Parts open, the points hum and throw a short fan of light, rings run over the water | 0.28 s |
| Thrust | `flight`, Kinh Lôi | One long stroke. From the third tier a dragon's head runs at its tip | the flight |
| Sweep | `flight`, Nguyệt Đao | One crescent stroke, feathers come loose at its end | 0.4 s |
| Fall | `flight`, Phá Sơn | A column of ink above, then a crown of stone, a black ring and cracks of jade in the ground. All of it lies under the red warnings | 0.6 s |
| Coming home | `recall` | The stroke is wiped away backwards, dry | the flight |
| Wheel | `wheel` | Six strokes make one ring of calligraphy | as today |
| Riding | `ride` | The stroke lies on the water behind him | the ride |
| Two become one | `evolveLeft` | Both run into ink, swirl, and the new form steps out of the swirl point first | as today |

## Three spirits

![Three spirits](concepts/swords-spirits.jpg)

The moment to show others. When a blade reaches the fifth tier, its creature rises round it out of the pond, 7 m high, in brush strokes. Today there is a pillar of gold and the face of the drum.

| | 0 to 0.3 s | 0.3 to 1.1 s | 1.1 to 1.6 s |
|---|---|---|---|
| **Lạc bird** | Wings of ink open behind him | One beat of the wings, feathers fly | It folds into the moon |
| **Dragon** of the Lý, a smooth body in even waves | Winds up out of the water | Coils once round the blade, lightning at its head | It enters the jaws of the guard |
| **Turtle** | The ground heaves, water runs off | It raises its head, the mountain on its back | It sinks into the cleft |

- It is over in 1.6 s, never in front of him or of a red warning, and the game does not stop for it.
- Each volley of an awakened blade shows the same creature at a third of the size, for half a second, where it strikes. It joins the powers that are there: *Thủy Nguyệt*, *Thiên Lôi* and the peaks.
- Made of one painted picture and few surfaces: the dragon is a ribbon on a curve with a head, the bird a body with two wings, the turtle a dome with a head. No skeletons, at most 4 draw calls.
- With reduced motion they stand still and only fade in and out.

## Everything else that shows them

- **HUD** (`BladeGlyph.tsx`): nine signs instead of three, one for each form, in the light of the family.
- **The book**: a page of a blade shows the weapon turning slowly, its strokes, and from the fifth tier on its creature.
- **Tâm Ma** carries the same nine weapons in ember red. This needs no work, but a look.
- **The one sword** of *Vạn Kiếm Quy Tông* (`onesword.py`) gets the new metal, ink instead of its outline, and all three creatures on the guard.
- **The katana** stays as it is. It is his, and not a spirit.
- **Sound**: nothing new, the total length is at its limit.

## Making it

Blades, stone, drums, hilts and silk come from our own workshop in Blender, as now: free and repeatable. The three creatures do not. A dragon's head in the round is beyond scripts that cut plates.

*It was not, see [step 2](#step-2-as-built): the workshop has learned to cast from a mould, and nothing has been paid for. The table is what was thought before.*

| Way for the three creatures | Cost | Result |
|---|---|---|
| **Meshy, from the sheet of the guards** (proposed) | 20 credits each without texture, so 60; at most 180 if every one needs three tries | Real sculpture. Bronze is painted by our own workshop, so it matches the rest |
| By script, from lofted shapes | none | Simple heads like masks. Good enough from the game's camera, weak in the book |

The smaller guards of the second form are made from the same three figures.

| Limit | Today | Then |
|---|---|---|
| Triangles, all nine | 15,500 of 18,000 | at most 40,000, the heaviest weapon 7,000 |
| `blades.glb` | 1.2 MB | at most 2.5 MB |
| New pictures (strokes, creatures, painted sky) | | at most 0.7 MB |
| Draw calls in the browser check | 118 to 189 of 400 | at most 230 |
| Frame rate on an Apple M1, 1600 x 900 | 60 | 60, and never less than today's check allows |

What must not change: `base`, `tip` and the length up to the point, the names `blade_<family>_<form>`, ten parts at most, everything in `src/game`.

## Steps

Each step is complete in itself and can go live alone.

| | Step | One can see | Finished when |
|---|---|---|---|
| 1 | **Light and room.** Light of the family instead of the tier, no outline at rest, mirror steel, ink behind the fan, a wider fan that turns to the camera. On today's models | The largest jump for the least work | In all three formations and three seasons, facing eight ways, at most a tenth of the blades at rest is hidden by others, measured by script |
| 2 | **One sword to the end**: *Tử Điện*, with dragon, split steel, strokes, flight and strike | What all of them will be like | Side by side with today's picture and the drawing. **Here you decide whether it goes on like this** |
| 3 | **The other eight** | Three families that nobody mixes up | As black spots 100 pixels high all nine can be told apart. `tests/weapons.test.ts` passes |
| 4 | **Brush strokes** for sweep, fall, way home, wheel, ride and merging | Every volley is written | Red warnings are as easy to see as before, on snow as well |
| 5 | **Three spirits** | The moment to show others | 60 frames a second while one rises in a full wave |
| 6 | **HUD, book, Tâm Ma, the one sword, pictures for the README** | All of a piece | The whole browser check passes |

### Step 1, as built

Measured on 25 December 2026 with six mixed blades, facing eight ways, counting the pixels of the real models on a picture of 1040 x 840:

| Formation | Hidden before | Hidden now, in spring, autumn and winter | Pixels of blades one sees |
|---|---|---|---|
| Peacock | 4 to 32 % | 0.5 to 3.6 % | 7,200 to 13,700 before, 17,200 to 21,800 now |
| Golden bell | 0 | 0 to 1.6 % | |
| Wild geese | 3 to 11 % | 0 to 3.5 % | |

- The fan is not only wider. It never stands more than 40 degrees edge-on to the camera, and swings round to his other side when he turns.
- It is a picture only. The simulation keeps its fan, a volley starts where it always did, and the rules the server replays are the same to the byte.
- A blade at rest that covers an enemy in the middle of winding up lets two thirds of the picture behind it through. Other enemies it may hide. In runs played by the bot that happens to 3 to 4 % of the blades at rest, for a third of a second at a time, and in 87 to 92 % of all frames to none.
- The family that undoes the enemy in sight still flares up and keeps an ember of its outline, because that tells the player something.
- The powers of awakened blades are golden as before. They get their colours together with the brush strokes of step 4.

### Step 2, as built

![From left to right: before, after step 2, and the drawings](concepts/swords-step2.jpg)

Left the game before step 1, in the middle *Tử Điện* as built, right the drawings. The pictures of the game are taken in the browser, by the same camera at the same moment.

| | In the plan | Built |
|---|---|---|
| Head of the dragon | From Meshy, for 20 to 60 credits | By script. The workshop now casts from a mould: shapes are melted together and carved out, then cast with as few triangles as asked for. It followed [a sheet of the head from three sides](concepts/swords-mask.jpg). No credits were used |
| Steel | Split, with lightning in the gap | One cleft from the jaws to 15 cm below the point. The bolt in it is drawn by the shader: a new shape about twice a second at rest, fourteen times in flight. The steel begins at 0.42 instead of 0.22, where it leaves the jaws |
| Two short swords | Beside it | Made of light, and they point where the blade does |
| Strokes at rest | One for each tier, always | One for each tier, painted, there for a while and wiped away. All but one are there at any time, so one can count them |
| Taking aim | Parts open, light at the points, rings on the water | The strokes run up into the point, and light shoots out of it as from a brush that is pressed down. No rings: a ring on the ground is a warning in this game |
| Thrust | A long stroke with the head of a dragon at its tip | A river dragon of the Lý in even waves, in ink with light between its lines. The body stands still in the air while its skin slides along it, and wears away like dry ink |
| Strike | Not drawn | The dragon bites. A moment before the blow its head waits at the skin of its prey with torn jaws, and the blow snaps them shut. Lightning branches over whoever was struck, in three shapes if it begins in white and otherwise in two, never the same, and ink flies out on the far side. The head holds on while further blows fall; a tenth of a second after the last one it goes on through him and wears away, and its body with it |
| In the ground | Not drawn | The lightning runs on through the stone from where the point went in |
| Way home | Dry, wiped away backwards | As planned |

**What it may not do.** A volley answers a wind-up, so it strikes at the very moment in which he has to be out of the red. Measured on a brute that winds up while the swords fly at him, over 23 pictures each, with two *Tử Điện* and with six mixed blades:

| | Two, before | Two, now | Six, before | Six, now |
|---|---|---|---|---|
| Of his body changed by strokes and light, on average | 2.6 % | 1.1 % | 5.6 % | 3.8 % |
| The most in one picture | 12 % | 6 % | 12 % | 11 % |
| Red left in the field on the ground, at worst | 98 % | 99.7 % | 97.4 % | 99.7 % |

- Strokes before a foe who is about to strike give way, more so before a small one, and all of them lie beneath the red. The head only snaps at him and is gone at once. While a blow is about to reach the ronin himself, no stroke is brighter than the warning.
- Swords that fly close together share one dragon. A second one gets a head of its own only where there is room beside the first.
- Swords of Tâm Ma leave soot. They strike in the instant they leave him, and a dragon would promise a blow that has already fallen.
- White is there for a fortieth of a second and at most three times a second, however many swords strike. With reduced motion there is none, the lightning keeps one shape, and the strokes at rest stand still.

**What it costs.** The weapon has 6,076 triangles of at most 7,000, all nine together 20,361 of 40,000. `blades.glb` is as heavy as before, 1.2 MB, since it is packed better now, and the picture of the brush adds 0.12 MB. A volley of six among twelve foes takes 177 draw calls at the most, against 175 before, and a frame of it takes as long as before.

**What the others get from it.** The mould is there for the bird and the turtle, and *Thiên Cổ* can take over the head. The picture of the brush has thirteen marks, among them those for sweeps, the way home and splashes. So steps 3 and 4 should need neither credits nor new tools, only shapes.

### Step 3, as built

![The nine weapons as they are in the game](concepts/swords-built.jpg)

- All nine are cut and cast by the workshop, without a credit: the bird and the turtle came out of the same mould as the dragon. Together they have 30,073 triangles of 40,000, the heaviest 6,952 of 7,000. `blades.glb` is 1.5 MB.
- The dragon of *Tử Điện* guards *Thiên Cổ* too, there with two tongues of steel, a storm between them, six swords of light and six drums that wheel round the guard.
- Three new sheets of ink, for feathers, the bird and the turtle, brought the picture of the brush to twenty-one marks on 1024 x 2048 pixels. It adds 0.1 MB.

### Step 4, as built

| | In the plan | Built |
|---|---|---|
| Sweep | One crescent, feathers at its end | One broad stroke along the way of the sword. Feathers come loose where it strikes as well |
| Fall | A column, a crown of stone, a black ring, cracks of jade | The same, with a dry scratch on the way up |
| Thrust of the slender sword | Not told apart | One thin line without a dragon, which begins with the third tier |
| Way home | Dry | Dry hairs, for all of them |
| Wheel | Six strokes | One for each blade, as a ring of calligraphy |
| Merging, and a new blade | Both run into ink and swirl | The same |
| Powers of the last tier | In the colours of the family | The same: silver, lightning blue and jade instead of gold |

The swarm of ghost swords and the streaks of light in the colours of glass are gone.

Warnings are as easy to see as before. Measured like step 2, against the build of step 2, with six mixed blades and with two heavy ones, on stone and on snow:

| | Six | Six, snow | Heavy | Heavy, snow |
|---|---|---|---|---|
| Of the foe's body changed by strokes and light, on average before | 3.8 % | 3.6 % | 2.4 % | 2.3 % |
| The same now | 2.1 % | 1.8 % | 0.9 % | 0.6 % |
| The most in one picture, before | 11.4 % | 11.8 % | 13.8 % | 13.4 % |
| The same now | 8.6 % | 7.5 % | 6.4 % | 3.4 % |

Of the red in the field on the ground at least 99.7 % is left everywhere.

### Step 5, as built

![The bird, the dragon and the turtle](concepts/swords-spirits-built.jpg)

- They rise behind him in 1.6 seconds and go into their blade. The first of a family in a run is as large as the picture above his back allows, about four metres and not seven: more than that would leave the picture or cover the fight. Later ones are smaller and shorter.
- With each power its blade sets loose the creature is there again for three quarters of a second, a little under half as large, where it strikes. Half a second was too short to see the turtle behind the dust.
- They take the place of the pillar of gold and the face of the drum. The dragon is a ribbon with a head, the bird a body with two wings, the turtle one print, all in the two batches that strokes and prints have anyway: no further draw call.
- With reduced motion they stand still, fade in and out, and there is no lightning.

### Step 6, as built

- **HUD**: nine signs, drawn from the models themselves by `scripts/assets/glyphs.mjs`, so that a sign always is the weapon. They are used wherever a blade is named, on the leaderboard too.
- **The book**: behind a turning blade stands the stroke it writes, behind a straight sword from the third tier on a dragon that circles it, and from the fifth tier on the creature, for as long as one looks.
- **The one sword**: black steel with bright edges. The turtle bears the blade, the wings of the bird are its guard, the dragon looks out over the root, and twelve swords stand round them. The outline is gone. It falls in a column of ink, and ink, cracks of light and a crown of water run out from where it lands. It has 10,272 triangles, and its limit is 10,500 now instead of 9,000.
- **Tâm Ma** carries all nine in steel like coal with veins of ember. Nothing had to be changed.

**What steps 3 to 6 cost.** A volley of six among twelve foes takes 175 draw calls at the most, against 174 before. A frame of it takes as long as before, and so does one in which a spirit rises, measured by turns with the build of step 2 on the same machine. The models have grown by 0.6 MB, 0.2 MB of that on the way to a visitor.

## Risks

| Risk | What to do |
|---|---|
| A larger fan hides enemies behind him | 1.2 is the most. If a blade at rest covers an enemy that is about to strike, it fades to a third. Judged in step 1, before any model is made |
| Colour no longer tells the tier | Form, number of strokes, the Roman numeral on the HUD, and gold for the fifth do. If it is missed in play, the silk can carry the colour of the tier |
| Moon silver is lost on snow | Ink round the strokes and the dark wash behind the fan. Winter is checked in every step |
| Jade is taken for the green of the pond | Phá Sơn is the darkest of the three: mostly iron, light only in the cleft |
| A creature from Meshy is lumpy or has too many triangles | Settled: the way by script is good enough |
| The other session changes the same files | Nothing here changes what `src/game` does; step 2 only added a type there. Each step starts from the newest `main` |

## The drawings

By Codex on 25 December 2026. The briefs are in [concepts/prompts](concepts/prompts); `swords-common.txt` was part of every one, except for the seven sheets of ink (`ink-*.txt`) that became the strokes in the game. Earlier Codex would not draw weapons. It does when the brief speaks of a relic from a tale that floats by itself.
