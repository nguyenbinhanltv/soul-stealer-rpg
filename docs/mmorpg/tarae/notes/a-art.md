# A-ART. Camera, light, world art, effects, readability. TARAE: The Unbound demo video

Source: 1280x720, 60 fps, 51:37. Four runs of the same route: Samurai 0:00-11:17, Fengshui Master 11:18-22:37, Gunner 22:38-37:37, Brawler 37:38-51:15. "ENFANT TERRIBLE" top left is the uploader's watermark, not game HUD.

## 0. How to read these notes
- **SEEN** = visible in a frame I opened. **MEASURED** = computed by script from exact frames. **INFERRED** = my reading.
- Whole video looked at with 1 frame every 2 s, plus bursts of 4-60 fps at the moments below.
- Times with decimals (`mm:ss.ff`) come from exact frame extraction. Times without decimals can be off by +0.5 s.
- Duplicate-frame check on 24 clips: capture is true 60 fps (0-2 near-duplicates in 120 frames; worse only near 38:00 and 48:10). Frame counts below are +-1 frame.
- L = luminance 0..1 of the video pixel (sRGB values, not linear). "Chroma" = max minus min channel. Video is compressed, so L and hex are +-5 %.
- "px" = pixels of the 1280x720 frame.

## 1. Camera

### 1.1 Numbers
| Item | Value | Kind | Evidence |
|---|---|---|---|
| Yaw | Fixed in all 51 min; the same rocks and hut always face the same way | SEEN | hut 02:00, 26:12, 40:52 |
| Pitch at screen centre | about 42 deg below horizontal (+-3) | MEASURED | brawler's round ground field fitted as an ellipse at 43:26.6, 43:42.4, 43:58.4, 46:06.5, 48:40.4, 50:50.4 (height/width .54 high on screen to .74 low on screen) |
| Vertical FOV | about 36 deg (range 30-46); horizontal about 60 deg | MEASURED, weak | same rings, how the ratio changes with height on screen |
| Perspective | Clear, not orthographic: an object low on screen is about 1.2x bigger than high on screen | MEASURED | toad corpse 19:18.5 vs 19:20.5: 1.25x with no zoom |
| Player position | x about 640, feet y 345-360: screen centre, not lower third | MEASURED | 11:24, 24:28, 37:42 |
| Player height, forest/farm | 59-94 px = 8-13 % of screen height (typical 11-12 %) | MEASURED | 11:24 69 px, 24:28 78, 30:20 87, 37:42 91, 42:16 82 |
| Player height, canyon/cave/bone field | 96-109 px = 13-15 % | MEASURED | 44:18 100, 44:50 106, 47:14 104, 19:34 97 |
| Player height, boss 2 | 87-91 px = 12-13 % | MEASURED | 33:30, 09:10 |
| Toad boss | 353-387 px tall = 49-54 % of height, 480 px wide = 38 % of width | MEASURED | 06:44, 07:28 |
| Boss 2 | about 134 px = 19 % of height, 1.5x the player | MEASURED | 33:30 |
| Distance and height | about 14-16 m from player, 10 m above ground if the hero is 1.75 m | INFERRED | from the values above |

### 1.2 Zoom
- The same ground ring measures 643-786 px (width/ratio) in hut, event arena, cave and boss 2: camera distance differs only about 8-10 % between fights. **There is no big boss zoom-out.** (MEASURED: 40:20.5, 43:26.6, 46:06.5, 48:40.4)
- Player size changes about 20-25 % between forest and canyon/cave: a small camera change per area. (MEASURED, cause INFERRED)
- No zoom on the kill: corpse keeps the same size 32:28.7 to 32:31 and 46:54.2 to 46:57. (MEASURED)

### 1.3 Follow and framing
- Running scrolls the ground at about 325 px/s = 25 % of screen width per second (00:00-00:02).
- The player drifts 20-60 px **in the running direction**: camera lags about 0.10-0.15 s. No look-ahead: you see less ground ahead than behind. (00:00, 11:20, 14:52, 41:56, 47:22)
- **Boss fights use two-target framing.** Camera target sits about 40 % of the way from player to boss (median .42, range .23-.55). Player stands 100-270 px (8-21 % of width) off-centre on the far side from the boss. (35:00, 35:16, 36:18, 36:22, 48:06; toad 07:42, 31:44, 45:50, 46:46)
- Limits of this framing: toad completely off-screen after a jump 31:40; toad cut in half by the screen edge 45:20, 46:06.

### 1.4 Shake
| Event | Time | Size | Length |
|---|---|---|---|
| Toad landing | 18:36.40-.50, 18:22.40-.53 | 25-45 px (up to 6 % of height), zoom-like, seen as radial blur | 7-9 frames |
| Brawler violet blast | 43:49.8 | 8-14 px | short |
| Gunner big blast, fire | 26:08, 27:02, 33:12 | 3-7 px | 8-10 frames |
| White slash, fire ring, red cross, pink ring | 01:09, 02:50, 05:18, 40:20, 48:28, 48:40 | 0-5 px | - |

Rule seen: **shake belongs to mass landing on the ground, not to the player's normal hits.** Fast hits get flash and sparks, not shake.

### 1.5 Motion blur and depth of field
- Motion blur is strong on near rocks and bushes while running (00:02, 04:38, 26:58, 37:40) and on toad jumps (31:10, 45:38). Whole screen smears at 01:22.4 and 12:04.4: small enemies and loot cannot be read there.
- Depth of field: no blur on near objects when the camera is still. Edge sharpness from top row to bottom row at 40:52: 23, 26, 34, 34, 51, 50 (near = sharpest). The soft top edge is fog, not lens blur. (MEASURED)

### 1.6 Things between camera and player
- **Occluders are left in. No fade, no cut, no player silhouette through them.** Wreck beams at the cave mouth pass in front of the player in all four runs: 06:40.4-.6, 17:38.2-.5 (fully hidden at .50), 30:52.2-.6, 44:47.9-48.2. Hidden time is only 0.1-0.3 s because the player is running past.
- Pines and boulders fill the lower third and stay solid: 08:46, 19:52 (one pine about 25 % of width), 33:06-33:12. Thin bare trees cross the hero at 00:01.6.
- It works because the big pieces stand at the lower and side edges, and thin branches hide only parts of the body. It fails when a fight stays there: 40:26-40:48 (hut bushes hide the brawler).

## 2. Light and colour

### 2.1 Colour script of the route (MEASURED, HUD masked, 1 frame/s)
Columns: mean L; share of pixels darker than .2; saturation; mean colour; 6-colour palette dark to light where taken.

| # | Area (time) | L | <.2 | Sat | Mean | Shadow to light | Feeling, main light |
|---|---|---|---|---|---|---|---|
| 1 | Forest entry (0:00-0:44) | .295 | 27 % | .18 | #4e4b4a | #232122 to #7c7673; palette #201e1e #353435 #4a4848 #635f5e #807a78 #b0a3a0 | Low sun through bare trees, ochre leaves, blue fog behind |
| 2 | Stone-step path (0:54-1:54) | .302 | 26 % | .17 | #4e4d4e | #212122 to #7d7979 | Same, narrower |
| 3 | Hut clearing (1:56-3:09) | .305 | 27 % | .17 | #504d4e | #1f1e21 to #847e7d | Bright dirt clearing in dark frame |
| 4 | Bridge and ridge (3:18-3:52) | .288 | 33 % | .17 | #4b494a | #1d1b1b to #817d7e | Gorge = cold dark gap |
| 5 | Farm terrace (3:56-4:36) | .299 | 28 % | .15 | #4c4c4e | #1e1c1e to #7d7c7c | Cooler (blue 49 % of hue), fog heavier |
| 6 | Pass and cliff (4:40-5:02) | .315 | 27 % | .19 | #515051 | #1f1c1c to #838385 | Pale cliff, blue void |
| 7 | Event arena (5:06-6:02) | .225 | 48 % | .25 | #373941 | #131316 #26282f #393d47 #4e5462 #77777d #bfb8b1 | **Navy wash**, 72 % blue hues, only the yellow border is warm |
| 8 | Grey canyon (6:14-6:35) | **.365** | 17 % | .15 | #5d5d5e | #272628 to #8f8e8e | **Brightest and greyest**: rest before the cave |
| 9 | Toad cave (6:42-8:06) | .180 | 68 % | .31 | #352d27 | #16110d #27201c #39302a #50443d #796457 #c1a495 | **Warm brown, 91 % warm hues, no blue** |
| 10 | Bone field (8:34-8:54) | .322 | 23 % | .17 | #56514f | #24201e to #86817f | Back to sun; most yellow grass and green pine |
| 11 | Tree-hole gate (8:56-8:58) | .229 | 49 % | .13 | #3d3a38 | #110f0f to #6d6965 | Dark roots around one white hole |
| 12 | Boss 2, lit (9:10-9:46) | .163 | 70 % | .22 | #29292e | #0a0b0d #1a1b1f #2b2c32 #414249 #646169 #a39ca2 | Black roots, cold grey light from outside |
| 13 | Boss 2, darkness | **.038** | 95 % | .39 | #0b090c | #000000 to #1f1a22 | Screen is black: 90 % of pixels under .1 |

What the table says:
- Brightness falls in steps: .30 outside, .18 boss 1, .16 boss 2, .04 darkness. A bright grey area (.365) stands **right before** the dark cave, so the cave feels darker than it is.
- Each place has one hue family, saturation only .13-.31. The world is nearly grey; hue sits in light and fog.
- Pixels brighter than .7 are only 0.6-1.8 % of the screen in **every** area. White is reserved for effects, loot and HUD.

### 2.2 Light
- Outdoor sun: from upper left and behind. Player shadow falls to the lower right, about one body length (24:28.4, 06:36.4, 44:18.4). Sun height about 45-55 deg (INFERRED). Same direction in all outdoor areas.
- Tall bare trees off-screen throw long branch shadows over the path (04:58, 05:03, 02:00, 44:08): shadows decorate the empty bright path at no prop cost. Shadow edges are soft-ish but readable.
- Cave: one broad diagonal shaft from upper left over the boss floor (07:28-07:48, 19:20-19:32, 06:59). The rest is near black.
- Boss 2: pale light curtains outside the island (09:06, 11:00-11:10, 34:30, 49:20-49:52), blown-out white gaps at the arena edge (09:08, 20:28, 33:46, 33:58). The island itself is a silhouette on a lit background.
- Light from effects on the ground: strong and clear for red bombs (07:39.88 whole left side red), tongue tip (06:49.2 orange floor), muzzle fire (33:34.5 cyan roots under the gun), gold star (05:05.8 small orange pool). Each is one coloured light with a short life.

### 2.3 Fog and materials
- Fog gets thicker toward the top edge and in valleys. Blue-grey, e.g. #525b67 at 24:28.4 and #52677b over the void at 44:18.4 (sd only .01: a flat colour, no detail drawn there). It replaces a horizon and hides the end of the level.
- Low moving smoke cards over the ground at 00:03, 02:00, 06:36.
- Materials: matte rock with pale top, dry grass, dead wood, cloth. Wet look only on boss 2 roots and toad skin (thin grey highlights, 09:10, 33:30, 07:46). No mirror-like water seen on the main path.
- Corners are darkened by a vignette; a red one is added on damage/low HP (04:46, 09:30, 13:50, 25:26, 37:12-37:30).

## 3. Value structure

### 3.1 Ground (MEASURED, single frames)
| Frame | Path L / sat | Beside the path L / sat | Path is brighter by |
|---|---|---|---|
| 24:28.4 | .46 / .07 | .25-.32 / .14-.30 | 1.4-1.8x |
| 00:03.0 | .45 / .11 | .20-.30 / .13-.24 | 1.5-2.3x |
| 06:36.4 | .53 / .04 | .21-.27 / .22 | 2.0-2.5x |
| 44:18.4 | .49 / .13 | .19 rock | 2.6x |
| 02:00.4 | .56 / .06 | .19 roof, .26 in shadow | 2.2-2.9x |
| 09:06.4 (boss 2) | .12-.16 / .02-.12 | void .28-.32 | reversed: ground is dark, void is bright |

**Walkable = pale and grey. Not walkable = dark and more coloured.** The route can be read in a blurred thumbnail.

### 3.2 How the hero stays visible
- No ground circle, no outline, no arrow under the hero anywhere I looked (16 close crops, 00:03-48:06).
- **Costume does the work: light or warm upper body, near-black lower body.** Samurai straw cape + pale blades (06:36.4, 09:06.4); Fengshui white shirt + black trousers (11:24.4, 17:38.0, 19:34.4); Gunner orange fur collar + red sleeves (24:28.4, 30:20.4); Brawler bare skin + black cloth (37:42.4, 44:18.4).
- Inside the hero's 50-90 px box, 10th and 90th percentile L are .08-.15 and .50-.63 (24:28.4, 00:03.0, 06:36.4, 02:00.4, 44:18.4). The hero has both extremes, so on a pale path the trousers read, on a dark floor the shirt reads.
- A dark cast shadow ties the feet to the ground.
- In darkness only: a small warm glow near the hero (09:48.67-09:49.3).

### 3.3 Effects against ground (MEASURED at peak frame)
| Effect | Time | Core L, hex | Most coloured part | Ground L | Core / ground |
|---|---|---|---|---|---|
| White crescent, dark arena | 09:36.48 | 1.00 #fefefe | #787896 | .12 | 8.5x |
| White crescent, daylight | 00:06.48 | .90 #ebe5e7 | #867461 | .58 | **1.6x** |
| Violet crescents | 09:40.00 | .96 #faf3fd | #8a7dba | .16 | 6.2x |
| Toad red bomb | 07:39.88 | 1.00 #ffffff | #fb5821 (chroma .86) | .16 | 6.3x |
| Tongue fire arc | 06:50.15 | .79 #fec170 | #f77c13 (.90) | .09 | 8.7x |
| Gunner blast, daylight | 33:12.50 | 1.00 #fefdfb | #e49871 (.45) | .51 | 2.0x |
| Ice muzzle fan | 33:34.49 | .99 #f7fdfe | #63778e | .11 | 9.2x |
| Green plant | 20:07.43 | .91 #e1edc8 | #aab97e | .07 | 13.9x |
| Whirlwind | 20:07.10 | .72 #b2b7b9 | #6c767e (.09) | .11 | 6.3x |
| Red cross, warning | 33:57.60 | .65 #de959f | #cf4e4d (.53) | .10 | 6.3x |
| Red cross, fire | 33:57.87 | .95 #fef0d2 | #f9361f (.86) | .05 | 18x |
| Pink field | 48:37.07 | .80 #e3c4d4 | #a83a63 (.46) | .07 | 12.3x |
| Yellow arena border | 05:05.80 | .76 #cfc280 | #ab9d5e | .29 | 2.6x |

- Player slashes: white core, weak colour (chroma .13-.24). Boss danger: strong colour (chroma .53-.90). **Saturation, not only brightness, separates "mine" from "danger".**
- In daylight the same effect has 1.6-2x contrast; in the dark arenas 6-18x. Effects look best where the designers made the floor black.

## 4. World building

| Element | What is seen | Times |
|---|---|---|
| Path | Pale dirt with small stones, wheel/cart ruts as long lines leading forward, stone steps, wooden bridge | 24:28 ruts, 01:22 steps, 03:18 bridge |
| Borders | Never an invisible wall in sight: boulders, thick bushes, root walls, fallen logs, cliff drop, gorge | 00:03, 05:00, 44:17 |
| Density | Off-path is full: about 5-8 kinds together (dead tree, shrub, dry grass, moss rock, root, jar, broken wood). On-path: only stones, leaves, shadows | 00:03, 02:00, 24:28 |
| Landmarks | One per area: thatched hut 02:00, bridge 03:18, fenced farm 04:00, cliff face 05:00, giant skulls and red-lacquer ship/house wreck 06:36, honeycomb bone wall 08:36, glowing tree hole 08:56, root island 09:06 | |
| Story props | Jars and broken cart at the start, farm furrows and fence, skulls that grow in number toward the cave | 00:03, 04:00, 44:43, 06:36 |
| Vertical layers | Drop with blue fog below path, bridge over gorge, cliff above, terrace steps. The hero never climbs in fights | 03:18, 05:00, 44:17-44:41 |
| Foreground framing | Dark branches, pine tops and boulders on the lower and side edges, sharp, dark | 00:03, 08:46, 33:06 |
| Moving things | Grass and shrubs sway (temporal std 5.9 vs 1.8 on the hut with a still camera, 40:53), fog drift, falling leaves/gold dust, cloth and capes, larvae on the toad | MEASURED + SEEN |
| Static things | Trunks, rocks, hut, roots | 40:53 |

Decals and leftovers (MEASURED from 2 fps bursts):
- Blood splash: star shape, dark red, about 60-80 px wide. One appears 44:26.0, full until 44:31.5, shrinks/fades, gone 44:33.0: **6-7 s, last 1-1.5 s fading.** Others at 28:32-28:37 behave the same.
- Round blood pool under a corpse stays longer than the splash (44:27.5 to at least 44:35).
- Boss fire leaves glowing cracks on the floor for about 1 s after the cross (33:58.0-33:59.0).
- Ember crack from the fire hit: visible about 0.5 s and fading (09:36.0-.7).
- Violet-magenta "pollution" stains stay for the whole phase in the cave and boss 2 (06:50, 07:46, 33:56, 49:50).
- No footprints and no lasting burn marks from player skills could be confirmed at 720p.

## 5. Effects: frame-by-frame

Times in frames at 60 fps, from birth.

| # | Effect, owner, time | Build-up | Peak | Decay | Total | Size | Layers | Ground light | Leftover |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **White crescent**, samurai, 09:36.48-.76, 00:06.40-.63 | none: born at full size | 1 frame | f2 half width, f3 thin line, f4 hair line | **3-5 frames** (50-80 ms) | about 200-230 px (16-18 % of width) | fat white arc + thinner inner arc + soft bloom; orange sparks on target 1-3 frames later | short white bloom | none |
| 2 | **Violet blade storm**, samurai, 09:39.9-09:41.7 | blue star at the hero | each ring 1-2 frames | each ring 3-4 frames | about 1.8 s of repeated rings | ring 150-200 px, area about 400 px | white crescent with violet edge, thin orbit lines, small violet dots | faint violet | dots stay about 0.3-0.5 s |
| 3 | **Fire ring**, samurai, 05:18.47 | - | 1-4 frames | gone by about f10 | about 0.15 s | about 330 px | orange streak ribbon, white cut inside | weak | none |
| 4 | **Toad larva bomb**, 07:39.82-07:40.12, 45:29.60-30.00 | orange dart falls 0.3-0.8 s; spark 1-2 f | f2-f6: white core + red halo | f7-f10 torn red ball, halo off; f11-f18 embers | about 18 frames | core 100 px, **halo 250-300 px** | dart, core, halo light, fire shreds, embers, smoke | **strong red** | grey puffs about 0.3 s |
| 5 | **Toad tongue with burning tip**, 06:49.8-06:50.9 | tongue hangs out to the side 0.15 s or more (06:49.80-.95) | sweep 06:49.95-06:50.35 = 24 f | ribbon breaks into stripes in about 6 f | 1.1 s | arc about 65 % of screen width | tongue mesh, burning tip, 5-8 orange ribbon stripes, sparks | orange pool under the tip | embers 0.5 s |
| 6 | **Toad acid ring**, 06:59.5-07:00.9 | body lands, ring small | grows about 1.3 s until off-screen | thins while growing | 1.4 s | up to full screen | yellow sparks standing on the ring line + low green-yellow splash | dim yellow | olive haze about 1 s |
| 7 | **Ice shot**, gunner, 33:34.45-.87 | 1 f | f1-f3 muzzle fan, white, 5 fingers | fan fades over 8 f | fire to hit = **8 f** | fan 100 px, impact 200 px | fan, 4-5 white darts, needle tracks, star flash, blue lightning mist, sparks | cyan light on roots | mist 15+ f |
| 8 | **Gunner blast**, 33:12.50-33:13.05 | 1-2 f | 3-4 f white-orange ball | f6-f9 fire breaks into dark | about 0.2 s fire | 250 px | white core, orange spikes, dirt, dark red smoke | orange | **dark smoke 0.4 s or more** |
| 9 | **Green plant burst**, Fengshui, 20:07.38-20:08.2, 22:00.0-22:01.1 | born overexposed lime | 2-4 f glow | plant mesh sharp 10-15 f, then green mist | 0.8-1.1 s | 130-150 px each, chain of 3-5, one every 6-8 f | glow ball, leaf mesh, mist | green-white | green mist 0.4-0.6 s |
| 10 | **Whirlwind**, Fengshui, 20:06.2-about 20:09 | ring of 30+ white stars on the ground 0.3 s, rises | column from 20:06.6 | slow fade | 2.5-3 s | base about 330 px, column higher than the screen | star ring, twisting grey-blue cards, bright floor swirl | pale floor | many overlap |
| 11 | **Pink field**, brawler, 48:37.00 and 48:39.90 | dim red dotted ring already on the floor | pink-white core + violet flower 2-4 f | smoke veins .2-.4 s, clean ring lines .5 s | about 0.6 s, field stays 2 s or more | 507-543 px = **40-42 % of width** | dotted ring, spiral line, violet smoke, rays, core | red-pink | dotted ring until the next blast |
| 12 | **Red cross**, boss 2, 33:56.3-33:59.1 | cracks glow from dim to red **1.5 s** | flames 33:57.83-33:58.0 | flames 0.3 s, cracks 1 s | 2.8 s | visible arm about 560-780 px (45-60 % of width) | red ornament lines on the ground, then flame wall | red | next cross, rotated, starts at once (33:59.3) and fires 34:00.33 |
| 13 | **Rows of figures**, boss 2, 49:49.55-49:52.1 | two rows of grey bodies rise (0.2 s); violet lines between them one by one 49:50.3-49:50.9 | black slabs fall 49:51.16-.71, near-far order, about 0.1 s apart | beige dust curtain 0.3-0.5 s | 2.6 s; **1.6 s from first figure, about 0.8 s from first line** | corridor about 280 px wide, full screen height | statues, violet line, blurred black slab, dust curtain, orange-violet edge fire | violet | statues turn into black patches with violet specks 49:52.75-49:53.6; pale dust lane for about 1.5 s |
| 14 | **Darkness**, boss 2, 09:43.9-09:54.7 | violet smoke bank creeps in 4 s; mean L .17 to .11 | 09:48.0 to 09:48.67 L .088 to .009 | light returns 09:52.3-09:54.7 through white torn holes | about 11 s, **4 s black** | whole screen | smoke, black overlay, one 200 px light pool with rainbow shaft (from 09:49.7), magenta smoke | pool only | - |
| 15 | **Event arena opens**, 05:03.6-05:04.8 | gold star at the hero | shadows and sun fade out, veins drawn 05:04.0-.5 | - | 1.2-1.5 s | ring about 900 px wide | gold dust, blue fog layer, yellow veins, green/orange streaks | small gold pool | - |

Timing details worth keeping:
- Samurai crescents repeat every 5 frames (09:36.48, .56, .65, .73) = 12 cuts per second. Readable only because each one is gone in 3-5 frames and **turns to another angle**.
- Red cross: share of strongly coloured pixels .1 % (33:56) to 3.5 % (33:57.73) to 28 % (33:57.87). Warning uses the **same shape** as the damage, at one eighth of the coloured area.
- Arena opening: mean L stays .36 to .35, but pixels above .6 fall from 15 % to 1 %. The world does not get darker first; it loses sunlight and contrast.

### 5.1 Who owns which colour
| Colour | Owner | Times |
|---|---|---|
| White, short | Player melee cut | 00:06, 09:36 |
| Blue-violet with white | Samurai skill, **also** boss 2's ribbon columns and lines (conflict) | 09:40 vs 09:30, 49:50 |
| Cyan-white | Gunner ice, Fengshui wind/lightning, parry flash ring | 33:34, 20:13, 18:21.7 |
| Orange-white | Gunner fire, hit sparks, **also** toad bombs and tongue (conflict) | 33:12 vs 07:40 |
| Lime green | Fengshui plants/totem | 20:07, 16:08 |
| Pink-magenta | Brawler field; dark magenta also = pollution stains (near conflict) | 48:40, 09:52 |
| Red | Danger, leader outline, low HP, blood | 02:00, 33:57, 37:12 |
| Yellow-green | Poison/acid | 07:00 |
| Yellow gold | Event border, reward | 05:05, 44:10 |
| Pale blue bodies | Ghost adds of the hut event | 02:00 |
| Loot | Beam blue / yellow / orange-red + dark name plate | 40:52, 44:08 |

## 6. Readability

### Best five
1. **05:42.4 event arena.** Navy floor, only the border is yellow. The limit of the fight is clear in one look; loot, enemies and hero all sit on an empty floor.
2. **33:57.6 red cross.** Dim red pattern shows exact shape for 1.5 s, then the same shape burns.
3. **49:50.4 figure corridor.** Danger told by objects, not a red decal: two rows of bodies, lines between them, then slabs.
4. **07:00.4 acid ring.** A thin bright line moving out over brown floor; centre and outside are empty. Player rolls through it (the word 회피, "dodge", shows).
5. **06:20.4 / 09:10.4.** Hero on an empty floor: dark figure with long shadow on pale rock; warm figure on black roots.
(Also strong: 09:50.4 one white light pool in a black screen = "go there".)

### Worst five
1. **12:04.4 and 15:20.4 Fengshui.** 3-5 whirlwinds, green pillar, blood, lightning, loot plates and motion blur together. Hero and enemies cannot be found.
2. **44:08.4 loot after the event.** About 25 name plates in about 270x240 px, over the loot itself. Again 06:06, 17:00, 30:08.
3. **10:27.4 and 35:54.4 darkness without the light pool on screen.** 95 % black; hero not visible; only HUD readable.
4. **40:30.4 hut bushes.** Brown body behind brown twigs, no fade, no outline, four loot beams competing.
5. **27:02.4 gunner blast.** White ball about 350 px over the target; hides what the enemies do. Pure white core with about 2x contrast on a pale path.
Extra: **09:30.4** boss column and player skill are the same blue-violet; red damage vignette covers the edges at the same time.

### Patterns
- Clear when the floor is empty and there is one saturated colour. Unclear when three or more coloured systems overlap.
- Clear effects are thin (rings, lines, arcs). Unclear effects are filled volumes (whirlwinds, mist, white balls).

## 7. What needs a big engine, what is cheap (ALL INFERRED)

### Probably needs a high-end engine, or is too costly for a browser with a very small team
| Item | Why |
|---|---|
| Dense scanned rocks, roots, bushes with full dynamic shadows | geometry and texture memory |
| Hundreds of shadowed branches moving in wind | shadow passes |
| Volumetric fog that reacts to light | many samples per pixel |
| Good per-object motion blur | velocity buffer |
| Toad with separate moving larvae, soft skin | asset cost more than render cost |
| Smoke volumes of the darkness phase as true 3D fluid look | overdraw |

### Cheap choices with most of the effect
| Choice | Cheap way in three.js | Evidence |
|---|---|---|
| Pale grey path, dark coloured sides, 1.5-2.5x | vertex colour or splat map multiply | 24:28, 06:36 |
| Costume with light top and dark bottom | texture edit only | 24:28, 11:24, 44:18 |
| Bright pixels kept under 2 % of the screen in the world | clamp albedo and light; check with a histogram | table 2.1 |
| One hue family per area, low saturation | per-area fog colour, light colour, colour LUT, lerp over 1.2 s | table 2.1, 05:03.6-04.8 |
| Bright rest area before the dark boss | level order | 06:14 to 06:42 |
| Fog as level edge | exponential height/distance fog + 3-6 moving cards | 44:18, 05:00 |
| Branch shadows on the path | one scrolling shadow texture multiplied on the ground | 05:03, 02:00 |
| 3-5 frame slash: full size at frame 1, then thinner | one arc mesh, shader threshold by age | 09:36.48 |
| Two arcs + sparks 1-3 frames later | second mesh with offset | 09:36.50 |
| Halo 2.5-3x larger than the core | additive sprite on the ground + one short light | 07:39.88 |
| Warning = same mesh as the hit, dim then bright | one decal, two intensity levels | 33:57.6 to .87 |
| Telegraph by statues/objects | instanced low-poly bodies | 49:50 |
| Splash decals 6 s + 1 s fade | pooled quads | 44:26-44:33 |
| Darkness | full-screen black overlay with round hole + one light cone sprite | 09:48-09:54 |
| Boss framing at 40 % | one line of camera code, plus clamp so the boss stays on screen | 35:00, 48:06 |
| Shake only for heavy landings, 7-9 frames | already common camera code | 18:36.4 |

### Improve on the original instead of copying
- Fade or outline the hero behind bushes (they do not; 40:30).
- Cap how much screen player effects may fill, and lower their opacity in groups (12:04).
- Never show darkness without the goal light or an edge arrow to it (10:27, 35:54).
- Give the boss a colour no player class uses (09:30).
- Stack or filter loot plates (44:08).

## 8. Gaps
- FOV is weak (30-46 deg vertical); pitch is good to about 3 deg. Real metres unknown.
- 720p video compression hides rim light, small particles and exact text; I could not confirm a rim light on the hero.
- Cannot separate engine motion blur from video compression in very fast frames.
- Cannot know if the hero or enemies have accessibility options (outline, reduced effects).
- Exact decal lifetime measured in two places only.
- Damage timing against the visual peak is not measured here (combat notes).
