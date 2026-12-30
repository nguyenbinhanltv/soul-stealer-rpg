# Hồn Kiếm web performance

## Room on the graphics card, December 2026

A budget of memory now belongs to a window: 150 MB on low at 1280 × 720, 280 on medium at 1440 × 900 and 450 on high at 1920 × 1080, each with as many pixels to one of the window's as the level draws (1, 1.5 and 2). In a larger window only what is drawn into may grow. The figures stand in `render/gpuMemory.ts`, and `world-memory.mjs` fails where the open world is over them.

What gave the room, none of it to be seen:

- The canvas of the open world has no depth of its own any more, which nothing used: 4 bytes a pixel. The picture before it that is drawn with several samples lost a second one that three makes and nobody reads: 4 more.
- Light is packed into 4 bytes a pixel instead of 8 from 2.5 million pixels on, with all of its samples and in the glow as well. At 1920 × 1080 and pixel ratio 2 the picture moves by 0.6 of 255 on average.
- A shadow map keeps one byte of colour a pixel beside its depth instead of four.
- On low the figures, the blades, the fists and the great sword of the open world have pictures of half their size, made by the browser in 10 ms each from what was loaded anyway. At 844 × 390 no pixel moves by more than 22 of 255, and even at 1920 × 1080 the two cannot be told apart.
- Whoever leaves takes the model of his calling along: a minute after the last fist fighter or array master has gone it is let go of, which gives 52 MB back above low. The next one is drawn as the ronin until his own is loaded again, as the first one always was.

The open world is measured at the dock with all three classes about and the great sword called, the Tower in winter with everything loaded. "Before" had no great sword in it, which is another 12 MB.

| Window, pixel ratio | Drawn into, open world | Open world, before → after | Tower, before → after | Budget |
| --- | ---: | ---: | ---: | ---: |
| Low, 844 × 390 | 7 | 132 → 70 | 92 → 82 | 150 |
| **Low, 1280 × 720** | 20 | 147 → 83 | 105 → 95 | 150 |
| Low, 1920 × 1080 | 45 | 177 → 107 | 130 → 120 | 175 |
| Medium, 1280 × 720 | 50 | 189 → 190 | 138 → 121 | 280 |
| Medium, 1920 × 1080 | 99 | 246 → 239 | 191 → 169 | 280 |
| **Medium, 1440 × 900, ratio 2 (drawn at 1.5)** | 98 | 288 → 238 | 230 → 168 | 280 |
| High, 1280 × 720 | 82 | 225 → 222 | 175 → 152 | 450 |
| High, 1920 × 1080 | 159 | 312 → 299 | 256 → 229 | 450 |
| **High, 1920 × 1080, ratio 2** | 281 | 586 → 421 | 507 → 351 | 450 |

## Light and materials of the scenery, December 2026

All of this is behind the flag `scenery`, off by default. With it off the open world and the Tower on high are the same as before to within 1 of 255. Below, "before" is `d667c90`, and "after" the same scenes with `?try=scenery`.

- Draw calls are the same in every scene and at every level. At the 95th percentile they are 48 to 62 on low and 73 to 91 on medium and high in the open world, and 98 to 104 and 140 to 150 in the four seasons of the Tower. The bank of the lake adds 2,590 triangles, everything else none.
- Memory is the same to the megabyte in all eleven windows of `world-memory.mjs`. New are one small picture for the light around a lantern, and corners with a colour for the rocks.
- No file is added. The code grows by 4 kB packed in the Tower and by 7 kB in the open world.
- Building the set takes no longer than the noise of the measurement: over 14 rounds, turn about with the flag off and on, the median moved by −23 to +21 ms of about 900.

The time of a frame was taken turn about in one browser, with the card made to finish every frame, and for every frame the best of 7 to 8 rounds. The machine was busy with other work, and the same build measured against itself differs by up to 12% that way, so single figures say little.

| Open world | Before, ms | After, ms | |
| --- | ---: | ---: | ---: |
| Low, 844 × 390: dock, camp, four at the gate, lake | 3.61, 3.88, 4.85, 4.06 | 3.57, 3.87, 4.74, 4.18 | −2.3 to +3.0% |
| High, 1280 × 720: the same | 6.48, 4.52, 5.84, 6.38 | 5.71, 4.73, 5.36, 6.28 | −11.8 to +4.6% |
| High, 1920 × 1080, ratio 2: camp, lake, gate | 7.01, 9.44, 8.46 | 6.63, 9.33, 7.94 | −6.2 to −1.2% |

In the Tower whole frames moved by −9.2 to +5.3% on high and −6.9 to +11.2% on low. The +11.2% (autumn) came down to +5.9% and +1.1% with more rounds, and to −0.2% with the order of the two pages turned round.

After that the mist, the snow and the banks of the Tower were changed, and the frames were taken again: one build with the flag off and on, each pair in both orders of the two pages, 7 to 16 rounds. The processor was fully busy with other work. Whole frames, flag off → on, in the first and in the second order:

| | Low | High |
| --- | ---: | ---: |
| Tower: spring | +2.0, +4.8% | +8.7, +5.2% |
| Tower: summer | +2.6, −1.7% | +2.4, +1.9% |
| Tower: autumn | +2.6, +5.7% | +2.6, +6.6% |
| Tower: winter | −3.0, +2.7% | +4.2, +0.7% |
| Open world: dock | +6.0, −6.6% | +1.4, −3.8% |
| Open world: camp | −3.8, +12.6% | +5.3, −2.6% |
| Open world: four at the gate | +0.3, −0.8% | +4.6, +2.3% |
| Open world: lake | +6.1, +10.4% | +2.1, +9.4% |

The mean of the two orders is within 5% on low and 10% on high everywhere but at the lake on low. The lake on low, and the gate and the lake on high, were taken twice, and the table has the longer runs. The first ones, of 7 rounds, gave +16.3 and +14.7% for the lake on low and +14.4 and +6.9% for the gate on high. At the lake on low the same build measured against itself differs by 6.7%, and against `d667c90` the lake is 3.4 and 0.3% slower. So on this machine it is not shown that the lake on low stays under 5%. The clock of the graphics card alone puts the scenery at 0.01 to 0.05 ms a frame on low in the open world, −0.16 to +0.13 ms on low in the Tower, and −0.09 to +0.29 ms on high. Against `d667c90` it is up to 0.20 ms on low in the Tower.

How a warning on the ground stands out was measured on pictures of the same moment with and without it: the distance of its colour from the ground beside it (CIE Lab). In the open world these are four to six pictures for each season, `d667c90` against the flag. In the Tower they are 9 to 16, one build with the flag off and on at exactly the same moments, and there no single warning loses more than 0.4. Medium is as high in the open world.

| | Spring | Summer | Autumn | Winter |
| --- | ---: | ---: | ---: | ---: |
| Open world, high | 36.9 → 38.8 | 39.5 → 44.2 | 33.9 → 35.3 | 50.6 → 53.5 |
| Open world, low | 36.6 → 38.5 | 38.9 → 43.5 | 33.8 → 34.9 | 47.2 → 47.5 |
| Tower, high | 39.1 → 39.1 | 40.1 → 39.9 | 36.2 → 36.0 | 49.8 → 49.9 |
| Tower, low | 39.9 → 40.1 | 40.1 → 40.1 | 35.9 → 35.7 | 51.0 → 51.2 |

**The mist** changes the upper third of the picture by 4 to 18 of 255 on average in the open world and by 5 to 11 in the Tower, in every season and on low as on high. It changes the middle third by 1 to 3 and the lower third by nothing. Before, it was 1 to 4 in the upper third outside winter, which can hardly be seen.

**The snow** flickered while the camera moved: over the same walk 2.07% of the pixels of the ground were single specks with the glints, 1.38% without them, and 1.40% with the flag off. The ground still changes more from one picture to the next than with the flag off, by 6.1 of 255 on average against 3.9, because the new snow has more contrast.

## Plants and wind of the scenery, December 2026

This too is behind the flag `scenery`, off by default. With it off the Tower (48 pictures) and the open world (72 pictures) are the same as before to within 1 of 255 at all three levels. Below, "before" is `398344f` with `?try=scenery`, and "after" the same with this step, unless a line says that the flag itself was turned off and on.

**What is drawn.** In the Tower the trunks of the trees and the rack of the bell go along with the rest of the stone and wood, and what is out of sight is left out by cell. The four seasons have plants of their own, and still less is drawn than before. 95th percentile, spring, summer, autumn and winter:

| Tower | Draw calls before | After | Triangles before, thousands | After |
| --- | ---: | ---: | ---: | ---: |
| Low | 98, 101, 111, 107 | 85, 86, 98, 96 | 1,020, 870, 1,088, 946 | 792, 726, 830, 780 |
| Medium | 138, 144, 152, 151 | 119, 123, 133, 135 | | |
| High | 138, 144, 152, 151 | 119, 123, 133, 135 | 1,485, 1,251, 1,530, 1,384 | 1,273, 1,182, 1,260, 1,188 |

- `budgets.mjs` with the flag off → on: 130.3 → 111.3 draw calls and 1.300 → 1.101 million triangles on high, 94.5 → 81.6 and 865 → 676 thousand on low. The estimate of GPU memory grows by 5 MB (105 → 110 and 84 → 89), and there are 142 programs instead of 137.
- In 35 fixed scenes of the open world draw calls move by −1 to +1 on low and −4 to +3 on high, and in 20 on medium by −3 to +2. The most triangles saved are 50 thousand on low, 82 on medium and 72 on high. The most added are 3 thousand on low and 12 on high.
- `world-profile.mjs`, four players, flag off → on, two runs: 48, 49 → 48, 47 of 62 draw calls on low, 61, 59 → 58, 60 of 96 on medium. Twenty players: 83 → 63 of 102 and 103 → 95 of 160. That script does not know high.
- `world-memory.mjs`: no window is over its budget, and off and on are the same to within 1 MB.
- No file is added. The code of the Tower grows by 8 kB packed.

**Time.** The set of the open world takes longer to build, once, while it loads. A test that builds it without the graphics card needed 113 ms with the flag off and 270 with it on. A quarter of that went into looking for corners that lie together and for trails nearby. Both are faster now, with the same shapes to the last corner. Taken in turns, four times each, the flag cost 2.0 to 2.8 times the time without it before that change, and 1.7 to 2.0 times after it.

Frames were taken in turns in one browser, with the card made to finish every one: flag off, on, off, on, and `398344f`. The machine was busy with other work. "Itself" is the same build with the same flag against itself.

| | Flag off → on | Against `398344f` | Itself, at most |
| --- | ---: | ---: | ---: |
| Tower, low | −2.9 to +4.6% | −6.2 to −0.9% | 6.2% |
| Tower, high | −6.8 to −0.6% | −11.7 to −6.4% | 5.5% |
| Open world, low: dock, camp, four at the gate | +1.1 to +6.6% | −3.3 to +1.8% | 4.5% |
| Open world, low: lake, three runs | +2.4 to +14.1% | −1.9 to +5.3% | 4.4% |
| Open world, low: lake, two more with 10.6 to 11.5 of 12 cores in use | −17.3 to +1.3% | −7.8 to +10.3% | 12.6% |
| Open world, high: camp | +1.7, +6.5% | −1.0, −0.6% | 4.1% |
| Open world, high: lake, three runs | +0.4 to +12.4% | −3.3 to +6.7% | 7.6% |

So it is **still not shown that the lake on low stays under 5%** of the flag off, as it was not after the step before. There it is about 0.2 ms of 3, most of it from the light and the materials. In the real game with four players (`world-profile.mjs`, two runs) the 95th percentile on low was 23.1 and 20.7 ms with the flag on and 23.0 and 23.4 with it off, under the 33.3 of the plan. On medium it was 18.9 and 21.3 ms with it on and 18.7 and 22.3 with it off, where the plan allows 20: one run of two was over, both ways.

**A warning on the ground** stands out as much as before. Measured as above, on four to eight pictures for each season:

| | Spring | Summer | Autumn | Winter |
| --- | ---: | ---: | ---: | ---: |
| Open world, high | 38.8 → 38.7 | 44.2 → 44.2 | 35.2 → 38.6 | 53.5 → 53.6 |
| Open world, low | 38.5 → 38.5 | 43.5 → 43.5 | 34.9 → 37.9 | 47.5 → 47.6 |
| Tower, high | 42.2 → 42.2 | 39.2 → 39.2 | 35.0 → 35.0 | 49.4 → 49.4 |
| Tower, low | 43.1 → 43.1 | 38.8 → 38.8 | 36.7 → 36.7 | 52.5 → 52.4 |

The Tower on high was run three times with the build before and three times with the one after. The fight falls out in one of two ways there: the build before gave 51.4, 49.4 and 51.4 for winter, the one after 49.4 each time. The table compares the runs with the same fight. In spring no single picture of the open world loses more than 0.1.

**The dry grass of autumn** first had the colour of straw, and the low sun made it orange, close to embers. It is greyer now. On a walk on high, loud pixels of the hues next to the red of a warning were 1,467 before this step, 1,784 with the straw and 915 now, and loud orange ones 1,830, 9,953 and 8,268. A test looks at every plant in the sun of its season and fails if one comes near that red.

**After the review**, joined with `main` at `5ee3786`. All numbers above are from before that.

- Nothing grows any more in the water of the lake, where the rocks on its banks had dealt out 334 tufts on high and 159 on low. The golem of the ice pass is fought on open snow now: the seven trees of the camp next to him stood between him and the camera or close beside, and low plants have taken the place of those that are not on the floor of his fight. The shrine, the grove and the bridge, where a hunt has its stages, are kept free as well.
- Those trees also shaded the ground under his warning, so the warning stands out less against it by the measure above, and more of it is seen. The first four pictures, one by one, high: 47.5, 50.6, 61.0, 55.4 → 42.8, 46.7, 58.6, 52.9, with 11 to 15% more pixels of it. Eight pictures on low: 47.6 → 45.1. That is still more than in any other season (38 to 44). Spring, summer and autumn and all of the Tower are as before to within 0.1.
- The lotus flowers of the Tower were lit from below and looked brown. Their normals look up now, and in summer they are as bright as they were. Mean colour of the pixels of a flower on high, `398344f` → review → now: summer (166, 130, 115) → (130, 128, 92) → (172, 133, 128), spring (142, 95, 100) → (137, 97, 102) → (165, 110, 116).
- With the flag off 108 pictures of the open world and 72 of the Tower are the same as those of `main` to within 1 of 255 at all three levels.
- Draw calls of the Tower, flag off → on, 95th percentile, spring, summer, autumn, winter: low 104, 98, 104, 101 → 91, 83, 91, 90, high 150, 140, 142, 143 → 131, 118, 123, 127. In the open world the pass of the lake went from 51 to 42 on low and from 90 to 72 on high.

## Corners and kept shadows of the scenery, December 2026

This too is behind the flag `scenery`, off by default. With it off 33 pictures (the Tower in four seasons, seven places of the open world, three levels) are the same as those of `6d01d93` to within 1 of 255, with as many draw calls and programs. The pictures were taken again once the review was settled and `a929b278` joined. Below, "off" and "on" are the same build with the flag on and only the point in question left out or in, unless a line says otherwise. RTX 3060 Ti, Chromium 161, on a machine that did other work at the same time.

**What came of each point**

| Point | Where | Outcome |
| --- | --- | --- |
| Dark in the corners (GTAO) | High, both modes | Kept. Half of the resolution, a quarter from four million pixels on |
| A second map for the set further out | High, Tower | Kept. The seam at the top of the picture is gone |
| The same | High, open world | Left out: it changed 0.00% of the picture in ten scenes. The furthest ground one sees is about 16 metres away, and the map around the player reaches 20 |
| The set in a map that is kept | Medium and low, Tower | Kept, for fewer draws and triangles. No time was gained that could be measured |
| The same | Medium with a mouse, open world | Left out: 3 of 50 draw calls for 11 MB |
| The same, beside the dark spots under the figures | Low, and medium on a touch screen, open world | Kept |
| "Cache static shadows" (`cacheDiorama`) as the rule | Medium and low, Tower, flag off | Left out: no gain. The light goes along with the player, so the copy is soon out of date. It has no effect with the scenery, and the setting is not shown there |
| The far map as a step of the governor | High | Left out: it costs nothing that could be measured, so nothing is won by giving it up. The corners go first, then samples, mirror and resolution as before |

**Whole frames**, ms, the card made to finish each. The states took turns in one page, 6 to 20 times each, and for each of 60 frames the best of them counts. "Itself" is "off" taken a second time, so a difference below it says nothing.

| | Off | On | Itself |
| --- | ---: | ---: | ---: |
| Corners, Tower, 1280 × 720, spring, winter | 6.05, 5.50 | 6.17, 6.05 | 5.47, 5.55 |
| Corners, open world, 1280 × 720, dock, camp, gate | 5.21, 3.85, 4.30 | 5.61, 4.07, 4.50 | 5.15, 3.99, 4.25 |
| Corners, Tower, 1920 × 1080 at ratio 2, spring | 12.58 | 13.91 | 12.40 |
| Corners, open world, 1920 × 1080 at ratio 2, dock, camp | 8.72, 6.36 | 10.08, 7.91 | 8.74, 6.29 |
| Far map, Tower, high, spring, winter | 6.05, 5.50 | 5.64, 5.64 | 5.47, 5.55 |
| Kept map, Tower, medium, spring, winter | 6.58, 6.50 | 6.66, 6.41 | 6.65, 6.50 |
| Kept map, Tower, low, spring, winter | 5.00, 3.73 | 4.93, 3.81 | 4.85, 3.84 |
| Kept map, open world, low, walk, camp, gate | 3.05, 3.35, 3.99 | 3.18, 3.50, 4.14 | 3.24, 3.42, 4.13 |
| Kept map, open world, medium on a touch screen, dock, camp, walk | 4.42, 3.60, 4.31 | 4.69, 3.59, 4.07 | 4.51, 3.53, 4.26 |

The first run on medium in the Tower, 8 rounds, had +10.8 and +15.0% with "itself" at +16.2 and +12.3%. The table has the longer one. So the corners cost 0.2 to 0.5 ms in a small window and 1.3 to 1.6 in the largest, and the maps nothing that shows above the noise.

**Draw calls and triangles**, mean of 240 frames of play, and **memory** by the game's own estimate:

| | Draw calls | Thousand triangles | MB |
| --- | ---: | ---: | ---: |
| Corners, Tower, high, spring, winter | 117.7 → 120.7, 124.8 → 127.8 | the same | +4, +33 in the largest window |
| Corners, open world, high, walk, camp, gate | 52.1 → 55.1, 43.1 → 46.4, 49.1 → 51.4 | the same | +4, +33 in the largest window |
| Far map, Tower, high | the same | the same, up to +185 in a frame that draws it | +5 |
| Kept map, Tower, medium, spring, winter | 117.6 → 110.7, 124.8 → 117.9 | 1,196 → 987, 1,073 → 908 | +11 |
| Kept map, Tower, low, spring, winter | 82.9 → 76.1, 89.2 → 82.2 | 769 → 567, 730 → 566 | +5 |
| Kept map, open world, low, walk, camp, gate | 41 → 41, 35 → 36, 39 → 38.3 | 195 → 196, 153 → 154, 290 → 290 | +5 |
| "Cache static shadows", flag off, Tower, medium, low | 136.6 → 135.9, 95.9 → 95.4 | 1,451 → 1,396, 1,002 → 947 | |

- The Tower with the whole flag, off → on: 82 → 94 MB on low at 844 × 390, 95 → 107 at 1280 × 720, 168 → 184 on medium at 1440 × 900 with ratio 2, 152 → 167 on high at 1280 × 720 and 351 → 385 in the largest window.
- `world-memory.mjs` with the flag on: low 75, 88, 96 and 113 MB, medium 190, 236 and 239, high 226, 308, 337 and **443 of 450** in the largest window. That is little room. In fixed scenes a walk past all camps and places added 2 MB to what the dock holds. The 11 MB said further down for such a walk in the real game were not measured again. If they still hold, that window would go some 4 MB over, which is a warning and stops nobody.
- `budgets.mjs` with the flag on, before → after this step: 111.3 → 114.3 draw calls on high and 81.6 → 74.5 on low, 1.101 → 1.101 million triangles and 671 → 469 thousand, 110 → 115 and 89 → 94 MB, 142 → 145 and 142 → 142 programs. After going through all levels in a fight there are 147 of the 156 allowed.

**Long runs**, flag on. `world-profile.mjs`, 300 s at each level, one player: 95th percentile 18.5 ms on high, 18.2 on medium (20 allowed) and 18.2 on low (33.3), with 54, 51 and 42 draw calls of 84, 84 and 55. Four players, 30 s, flag off → on: 17.9 → 17.9, 18.1 → 18.1 and 18.1 → 17.9 ms, 60 → 63, 60 → 58 and 49 → 47 draw calls. That script knows high now. The Tower, a script of its own, four seasons one after the other: 16.8 ms on high in 300 s, 16.8 on medium and 16.7 on low in 200 s each, by the clock of a screen with 60 pictures a second. The 99th was 33.3 ms on high in those 300 s, and 16.8 in 200 s more, as with the flag off. Not one program was added from the first frame to the last. Single long frames, up to seconds, come when that script jumps to another wave or season, with the flag off as well.

**Half an hour in each mode, 31 December 2026**, with every feature on and Trận sư with her four skills, a script of its own. i5-12400F, RTX 3060 Ti, Chromium 161, 1280 × 720 on medium and 844 × 390 on low. Every row is 300 s without a pause in the fight. In the open world five people stand at a camp whose foes get up again after two seconds, up to 25 figures. In the arena one round lasts 40 minutes and both have 30,000 health, against Võ phu. Both servers were built for this and thrown away. Other work kept the machine busy, by so much:

| | 95th percentile | the machine | page, after collecting | graphics card |
| --- | --- | --- | --- | --- |
| Open world, medium, 6 × 300 s | 18.8, **20.2**, 17.9, 18.5, 18.1, 18.0 ms | 84, 71, 40, 72, 76, 75% | 34.2 → 35.9 MB | 183.3 → 183.8 MB |
| Open world, low | 19.4 ms | 80% | 34.3 MB | 68 MB |
| Arena, medium, 6 × 300 s | 18.0, 18.8, 19.9, **21.5**, 19.6, **24.7** ms | 60, 89, 90, 97, 82, 90% | 28.0 → 28.6 MB | 161.7 → 161.7 MB |
| The same again | **20.2**, **36.3**, **27.6**, 18.1, 17.8, 17.8 ms | 96, 97, 95, 68, 41, 45% | 28.2 → 28.6 MB | 161.7 → 161.7 MB |
| Arena, low | 20.2 ms | 78% | 27.5 MB | 45 MB |
| Tower, floors 9 and 10, up to 21 foes, medium, 2 × 300 s | 20.0, 18.5 ms | not noted, 50% | 39.5, 43.1 MB | 129, 171 MB |
| Tower, up to 23 foes, low | 22.7 ms | not noted, 100% just after | 40.3 MB | 92 MB |

What is allowed is 20 ms on medium and 33.3 on low. After collecting, the page holds 0.6 MB more in the arena at the thirtieth minute than at the fifth, and 1.6 MB more in the open world, where it went up and down in between. In the Tower `tower-callings.mjs --parts long --calling seal` went from 41.2 MB in the middle to 42.5 at the end, and from 168.8 to 169.7 on the graphics card. Of the eighteen windows on medium in the open world and the arena six are over 20 ms, all of them while the other work left less than 30% of the machine free: in the arena the page needs 2.7 ms of its thread for a frame when the machine is at 41% and 11.7 ms at 97%. With half of the machine free every mode stays under 19 ms. Single long frames, up to seconds, were there in most windows and were not looked into.

**A change of level in a fight**, eleven in a row, in both modes: what is drawn into is each time as large as on a page that began at that level, but for 12 MB in the open world after the first change from low to high, which are gone with the next one. `6d01d93` has the same 12. After the graphics card had taken its context away in the Tower, the kept map was drawn again and the picture came back as it does in `6d01d93`.

**A change of size.** The review found that each one left the framebuffer behind with which the corners copy the depth, and the depth and the light of the old size with it, which the game's own estimate does not see. It is deleted now. The memory of the browser's process for the graphics card, on high at 1920 × 1080 with ratio 2, before and after 24 changes between the whole resolution and nine tenths of it: 775 → 1,627 MB in the Tower and 675 → 2,564 in the open world without the repair, 690 → 506 and 596 → 742 with it, 641 → 491 and 515 → 722 with the flag off. A window of 1280 × 720 whose edge was dragged there and back twice went from 307 to 340 MB. In both modes the picture after five changes is the one from before.

**The governor on a slow card.** The review also found that it took a lower resolution for useless once it had given up the corners first, went back to the whole of it and stayed there for a minute. It goes on measuring now until something else is given up. A card that needs 60 ms for the whole picture and 24 at six tenths, in a fight of 75 s: 62 s at the whole resolution before, 2 s now. Over 495 kinds of cards the resolution came back in 350 before and in none now, as without the scenery.

**Warnings.** The same moments without and with this step, 14 for each season, level and mode, all of them measured and one of each looked at. Measured as above, on high a warning stands out as much or more (up to +2.7), on medium and low the same. The most lost anywhere is 0.5, at the rim, in the Tower on low in spring (36.8 → 36.3). No dark rim showed around a running figure at four times its size.

**While the camera moves** by 1 to 5 pixels, the floor changes by 1.2 of 255 with the corners and 1.12 without, figures by 2.5 and 2.0, bamboo by 1.95 and 1.1. Bamboo was at 3.3 at first: leaves too thin to have a surface are spared now.

**The lake on low**, left open by the two steps before: it is **not within 5%** of the flag off. 24 rounds, two pages of each: 1.74 and 1.80 ms off, 1.90 and 1.91 on (+7.7%), and a second run on a busier card had +16.1%, with 9.5% between two pages of the same kind. On the crossing it is +3.9%. That is 0.15 ms of the 33.3 allowed. By the clock of the card the lake took 0.27 ms off, 0.32 with the steps before this one and 0.34 with it. The rest is spread over the numbers that the materials hand to the shaders, with no single place to save it.

**Building the set**, low, off → on, median of 6 with the profiler running:

| | Off | On | Where the difference goes |
| --- | ---: | ---: | --- |
| Tower: all of the set, once, behind the loading screen | 64 ms | 282 ms | 137 plants, 62 trees, 33 the stage |
| Tower: from opening the page until it is ready | 2,991 ms | 2,954 ms | |
| Tower: longest of the first 90 frames of a run | 9 ms | 11 ms | |
| Open world: a new set for the shore | 137 ms | 323 ms | 75 the shade of bodies (people 29, finery 15, works 10, keepsakes 7), 50 trees and rocks, 22 putting copies together |
| Open world: longest frame on coming back to the shore | 460 ms | 646 ms | |

So nobody notices it at the start of a run in the Tower. On the way from one area of the open world to the other the picture already stands still for about half a second, and with the flag for 0.2 s more, with nothing to cover it. The shade of the people and the finery is reckoned anew each time although it never changes, so that is the first place to look.

## Room for more picture, December 2026

What stands still in the open world is now drawn by kind: all that has the same shape and the same material is one draw, however much of it is in view (`src/render/shore/copies.ts`). The rows are written again only when other pieces come into view. Triangles stay within 3.3% of what they were in every scene, and in most of them they are the same.

**Draw calls**, 95th percentile, in the real game with `world-profile.mjs` (30 s with four players, 15 s with the others, 1280 × 720 on medium and 844 × 390 on low), with `--guests phone,desk`, and with `world-hub-profile.mjs`. RTX 3060 Ti, Chromium 161, before at `origin/main`. The budget is what `world-budget.mjs` now holds the gate to; it was 70 + 2.5 n on low and 110 + 4 n on medium.

| Place | Low, before → after | Budget | Medium, before → after | Budget |
| --- | ---: | ---: | ---: | ---: |
| Quỷ Môn, 1 player | 66 → 42 | 55 | 100 → 51 | 84 |
| Quỷ Môn, 4 players | 74 → 48 | 62 | 109 → 60 | 96 |
| Quỷ Môn, 20 players | 105 → 61 | 102 | 160 → 99 | 160 |
| Quỷ Môn, 30 players | 137 → 87 | 127 | 196 → 110 | 200 |
| Bến Đèn, a guest of level 8 | 136 → 49 | | 256 → 89 | |
| A camp, a guest of level 8 | 71 → 43 | | 88 → 52 | |
| Bến Đèn, 12 players (second pair on high) | 185 → 56 | | 388 → 120 | |

The other places come from fixed scenes: the same frames, the same step of time and no network, 90 frames each. High draws as often as medium there.

| Fixed scene | Low | Medium | | Fixed scene | Low | Medium |
| --- | ---: | ---: | --- | --- | ---: | ---: |
| Hub, party of four | 171 → 51 | 321 → 101 | | Bridge | 70 → 37 | 102 → 49 |
| Hub, new areas on | 169 → 53 | 321 → 105 | | Stone guard, 4 players | 83 → 49 | 108 → 59 |
| Dummy | 125 → 41 | 236 → 77 | | Lake | 99 → 46 | 197 → 82 |
| Forge | 144 → 47 | 238 → 83 | | Lake, crossing | 65 → 33 | 119 → 57 |
| Watch | 94 → 41 | 112 → 50 | | Palace | 49 → 32 | 66 → 41 |
| Shrine | 57 → 39 | 89 → 49 | | Dock with all that can be bought, in snow | 221 → 88 | 404 → 171 |

**Time on the processor** for a frame of the same scenes, median in ms, both builds in turn and four times each, the least of the four. Other programs were running, so compare only within the table.

| Fixed scene | Low | Medium |
| --- | ---: | ---: |
| On the way | 2.1 → 0.8 | 3.2 → 2.6 |
| Bến Đèn | 2.0 → 0.7 | 3.5 → 2.1 |
| Quỷ Môn, 4 players | 2.6 → 1.9 | 3.0 → 2.5 |
| Quỷ Môn, 20 players | 4.0 → 3.6 | 4.9 → 4.3 |

**GPU memory** in MB as `render/gpuMemory.ts` estimates it. These are **small windows**: 844 × 390 on low, 1280 × 720 on the others, and device pixel ratio 1. The change left it as it was.

| | Low, budget 150 | Medium, budget 280 | High, budget 450 |
| --- | ---: | ---: | ---: |
| Tower, four seasons, everything loaded | 85–93 | 130–139 | 167–175 |
| Open world, sword bearers only | 79–83 | 134–137 | 173–174 |
| Open world, once somebody of another class was near | 135–143 | 192–199 | 228–236 |

Textures take 65 MB in the open world. The figures of the two other classes bring 50 MB more when the first of them is met, and those stay.

What is drawn into grows with the window, so the room in that table is not there on larger screens. **Low from 1366 × 768 up, medium at 1440 × 900 with pixel ratio 2, and high at 1920 × 1080 with pixel ratio 2 are over their budget today**, before anything is added. `world-memory.mjs` measures the open world at the dock with all three classes about. A walk over the whole map adds up to 11 MB more. The Tower is the most of its four seasons, with everything loaded.

| Window, pixel ratio | Drawn into, open world | Open world | Tower | Budget |
| --- | ---: | ---: | ---: | ---: |
| Low, 844 × 390 | 8 | 132 | 92 | 150 |
| Low, 1280 × 720 | 23 | 147 | 105 | 150 |
| Low, 1440 × 900 | 33 | **157** | 113 | 150 |
| Low, 1920 × 1080 | 53 | **177** | 130 | 150 |
| Medium, 1280 × 720 | 64 | 189 | 138 | 280 |
| Medium, 1920 × 1080 | 122 | 246 | 191 | 280 |
| Medium, 1440 × 900, ratio 2 (drawn at 1.5) | 164 | **288** | 230 | 280 |
| High, 1280 × 720 | 101 | 225 | 175 | 450 |
| High, 1920 × 1080 | 187 | 312 | 256 | 450 |
| High, 1440 × 900, ratio 2 | 301 | 425 | 358 | 450 |
| High, 1920 × 1080, ratio 2 | 462 | **586** | **507** | 450 |

So nothing could be added on low, and little on medium, until something shrank: the figures of the other classes, which take 50 MB at every level, or what is drawn into. The step above did both, and gave each budget its window. `world-profile.mjs` and `world-hub-profile.mjs` open windows of 1440 × 900 at most, at pixel ratio 1, and without the other classes, so that they warn of none of this.

The Tower draws 98–105 times on low and 140–151 times on medium and high, before and after.

**Pictures.** 31 open world scenes at three levels, three pictures each: a median of 0.013% of the pixels is off by more than 8 of 255. The worst is 0.36%, where a banner and a boat sway one frame ahead of before; with the old clock it is 0.07%. What remains are single pixels along edges. Tower, four seasons at three levels, three pictures each: no pixel is off by more than 1 of 255. `world-stones.mjs` draws one frozen frame of the real game both ways and fails if more than one pixel in a thousand moves.

## The ground for the effects of the open world, December 2026

Quỷ Môn with four fighters, two swords, a fist and an array master, who all use everything they have on the same beat, on top of the fight itself. A fixed scene, 90 frames, RTX 3060 Ti, 844 × 390 on low and 1280 × 720 on the others. "New pieces" is the same with what waits for the new skills on top: walls of water, drum faces, splinters, 264 swords of shadow, the great sword, discs, slits, feathers and a storm of nine bolts.

| | Low | Medium | High |
| --- | ---: | ---: | ---: |
| Draw calls, 95th percentile, before → after | 58 → 60 | 71 → 73 | 71 → 73 |
| With the new pieces | 65 | 80 | 80 |
| Ceiling of the plan for four, 70 + 2.5 n and 110 + 4 n | 80 | 126 | 126 |
| Processor, 95th percentile in ms, before → after | 1.0 → 1.5 | 1.8 → 1.7 | 1.4 → 1.5 |
| Processor and graphics card, before → after | 2.8 → 2.9 | 3.4 → 4.3 | 2.8 → 3.8 |
| With the new pieces | 2.7 | 3.5 | 4.0 |
| GPU memory in MB, before → after | 135 → 136 | 190 → 190 | 225 → 225 |
| With the new pieces | **148** | 203 | 238 |
| Budget | 150 | 280 | 450 |

Both builds ran in turn, twice each, and the lesser of the two is given. Other programs were running: a second pair was off by more than the two builds are from each other.

In the real game (`world-profile.mjs --participants 4`, 30 s) the gate draws 50 times on low and 60 on medium, with frames of 18.6 and 18.4 ms at the 95th percentile.

The great sword brings 12 MB of pictures when it is first called. On low that is all the room there is at 844 × 390, and more than there is in a larger window.

**The Tower** did not change: four seasons and a fight with the sword wheel, Nhất Thiểm and Vạn Kiếm, where no pixel is off by more than 1 of 255.

## The stage of the arena, December 2026

Before, a match was held on the open ice of the lake with a line around it. A fixed match of a swordsman and a fist, 25 moments of it, each drawn three times: as it is, without the warnings, and without the fighters. What stands out is the distance of its colour from the ground right beside it (CIE Lab), as it was measured for the light of the scenery. The number in brackets is the least of the 25. RTX 3060 Ti, without → with the stage.

| | High, 1280 × 720 | Low, 844 × 390 |
| --- | ---: | ---: |
| Warnings | 55.5 (29.2) → 57.5 (28.9) | 58.4 (31.1) → 57.6 (29.9) |
| Fighters | 12.7 (8.0) → 15.9 (13.0) | 19.3 (14.1) → 20.9 (16.9) |
| Of a fighter hardly to be told from the ground (less than 8) | 31.3 → 12.4% | 23.7 → 10.1% |
| Rings under their feet | 36.9 (25.9) → 36.0 (26.1) | 35.7 (26.3) → 34.4 (26.4) |
| With the flag `scenery`: warnings | 43.6 (19.0) → 56.8 (28.6) | 45.2 (17.8) → 57.1 (29.6) |
| With the flag `scenery`: fighters | 23.4 (20.7) → 16.5 (13.5) | 25.2 (23.0) → 22.1 (19.2) |

With `scenery` the ice was so bright (lightness 45 against 27) that dark clothes stood out better on it and warnings worse. The haze did more than the light, as it was measured while the stone still ended 0.9 metres inside the border: at the density of the lake (0.024) the fighters came to 12.9, at 0.016 to 15.8 and at 0.010, which it is, to 17.5. A moon twice as strong over stone half as light changed them by less than 1.5.

| Draw calls of a match, most of six places | Low | Medium | High |
| --- | ---: | ---: | ---: |
| 844 × 390 | 36 | 55 | 66 |
| 1280 × 720 | | 66 | 66 |
| Budget for two (`world-budget.mjs`) | 57 | 88 | 88 |

Graphics memory after 200 frames of that match, without → with the stage: 55 → 35 MB on low at 844 × 390, 164 → 146 on medium at 1440 × 900, 178 → 161 on high at 1280 × 720. The stage needs none of the pictures of the lake.

## Second roadmap measurements

The same production preview harness compared the deployed #10 build (350093f) with the final #25 build (fd5eb0d). A single Low run on each build used Chromium SwiftShader at 480 × 270, DPR 1, with 10 warm-up frames and 105 measured frames. The comparison uses `scripts/verify/compare-profiles.mjs`. The timings are sensitive to CPU contention and the 1% low uses just two frames.

| Low sample | #10 | #25 |
| --- | ---: | ---: |
| Title payload in bytes | 12,486,674 | 12,494,616 |
| Title / full preparation in seconds | 7.69 / 10.23 | 7.42 / 10.97 |
| Mean / p99 frame in ms | 548.4 / 1,624.3 | 498.8 / 1,470.7 |
| Mean FPS / 1% low | 1.824 / 0.616 | 2.005 / 0.645 |
| Median submission in ms | 7.0 | 6.8 |
| Mean draw calls / triangles | 94.49 / 865,334 | 94.49 / 865,338 |
| Peak geometries / textures / linked programs | 101 / 71 / 136 | 102 / 71 / 136 |
| V8 GC events / total ms / maximum ms | 34 / 61.4 / 21.2 | 34 / 77.6 / 26.4 |
| GC events over 5 ms | 2 | 3 |

The title appeared sooner in this sample. Full preparation took 0.74 s longer and the longest GC pause increased by 5.2 ms. The scheduler can start an encounter once its group is ready. Next, measure first playable time by encounter on mobile, repeat GC tracing and compare the two optional GPU paths on physical hardware.

The High controls before these changes and after #25 used the same three spring slash poses. The mirror now tests merged cells against the oblique camera. Geometry submission fell by 19,344 to 19,598 triangles per sampled frame. Draw calls were unchanged. These counts cover submitted work. They do not measure a hardware FPS gain.

| Tick | Mirror triangles before | After | Calls across all passes, both runs |
| --- | ---: | ---: | ---: |
| 32 | 477,650 | 458,306 | 127 |
| 51 | 427,294 | 407,950 | 132 |
| 68 | 427,294 | 407,696 | 132 |

The three slash samples and winter reference had zero RGB error in local Chromium with SwiftShader. After six boss restarts, quality changes and context recovery, disposal reported zero resident geometries and textures. The opt-in Low shadow cache removed 68,988 submitted triangles on a stationary sample. Moving light invalidates it. The optional 32 KiB ice lookup can shift fine cracks and needs GPU-specific timing.

CI checks the initial payload, draw calls, triangles and shader counts via `scripts/verify/budgets.mjs`. Frame percentiles on virtual runners are diagnostics. Compare matched devices using [the playtest protocol](playtest.md) before enabling either switch by default.

## Earlier optimization baseline

Baseline `83bc316` → optimized `f3fd3ff`. **Mean FPS improved 19.5% on the software renderer.** Hardware FPS and thermal behavior remain unmeasured. No gameplay, GLB, texture or shader-quality tier was replaced.

## What changed

| Metric | Original | Optimized |
|---|---:|---:|
| Encoded resource bodies through title, bytes | 13,364,146 | 12,466,042 |
| Title GLBs, count / decoded bytes | 14 / 12,571,328 | 12 / 11,724,220 |
| Title JS, decoded bytes | 1,994,682 | 1,920,826 |
| Cold navigation to title, Low | 7.03 s | 4.46 s |
| Navigation through late preparation, Low | 9.80 s | 10.32 s |
| Mean / median frame, Low | 526.2 / 515.9 ms | 440.3 / 413.9 ms |
| p95 / p99 frame, Low | 1498.4 / 1683.3 ms | 1225.1 / 1563.3 ms |
| Mean FPS / 1% low FPS | 1.90 / 0.594 | 2.27 / 0.618 |
| Median JS frame submission including driver waits | 6.5 ms | 5.6 ms |
| Mean calls / triangles, all passes | 101.1 / 965,991 | 94.5 / 880,262 |
| Peak resident geometries / textures / linked programs | 99 / 76 / 135 | 96 / 71 / 135 |
| V8 GC events / total duration | 34 / 72.1 ms | 29 / 61.2 ms |
| GC events over 5 ms / longest | 3 / 16.5 ms | 3 / 18.9 ms |

These are single paired runs of local Vite production previews in fresh Chromium 156 processes on Linux, four CPU cores available, SwiftShader WebGL2, 480×270, DPR 1. Software rasterization dominates timings. The small tail sample and **longer maximum GC pause** warrant repeat hardware tests. The title arrives earlier, but full background readiness took 0.52 s longer. A late fight still waits for its models. Resource Timing sums navigation and completed response bodies, excluding headers. One 22,320-byte font finished on different sides of the title marker. Preview served uncompressed GLBs. Production nginx enables gzip. Offline gzip level 6 estimates 6,188,319 → 5,883,645 bytes for initial GLBs alone.

## Rendering and visual parity

High kept its original 4× MSAA at DPR 1, 2048 shadow map, half-scale planar reflection, six bloom levels, final grade, full particle density and ink effects. Adaptive adjustments were disabled for comparison. The same seeded spring encounter ran against ten spawned opponents. The harness samples the game canvas before compositing the React overlay. Three High slash frames were compared as 8-bit RGB pixels.

| Simulation tick | Calls before → after | Triangles before → after | Largest channel difference |
|---|---:|---:|---:|
| 32 | 138 → 127 | 1,499,546 → 1,389,711 | 0 / 255 |
| 51 | 143 → 132 | 1,403,580 → 1,289,033 | 1 / 255 |
| 68 | 143 → 132 | 1,403,586 → 1,298,618 | 1 / 255 |

No pixel exceeded one channel level. This covers slash silhouettes, water, lighting and impact effects in that encounter. Boss sequences, other seasons, print/ink picture mode and physical mobile GPUs need separate visual review. Mean shadow triangles rose from 441,309 to 445,133 as some static meshes now cull together. Mean main-scene triangles fell from 524,670 to 435,117.

## Decisions by pass

1. Preload the manifest, stream decoded bytes into exact buffers and report whole-percent progress. Keep versioned model URLs. Fetch the procedural sound bank alongside models. Defer boss renderer code and the kasa/brute pools and assets until after title. Existing Inspector and engine splits remain.
2. Merge opaque diorama pieces per material. Keep dynamic skinned enemies pooled with separate pose and damage controls. Rehearse one per species. Compact visible tree instances independently for the pond and main camera, keeping off-camera shadow casters.
3. Skip expired ripples and unpopulated particle slots, out-of-range light math, zero-strength grade effects and redundant clears. Retain moving shadows and original bloom. **Settings → Picture → Adaptive quality** defaults on as before. Off restores the selected tier and fixes resolution within the original High / Medium / Low DPR caps of 2 / 1.5 / 1.
4. Reuse frame, pose and meter storage. Combine HUD, debug and performance updates in the existing 12 Hz store publication. Keep 60 Hz simulation on the main thread. No measured justification for worker synchronization overhead.
5. Cancel hidden frames, reset clocks on return, guard overlapping context restores, release inactive reflection targets and close bitmaps decoded after disposal. The single arena reuses shared pools across waves. A Chromium smoke test spawned both newly deferred species, simulated tab hiding, forced WebGL loss and restoration, then disposed twice. Hidden frame counters stayed fixed. Recovery returned to pause. Zero geometries, textures or canvases remained.

## Verification

Production build and TypeScript checks passed. Vitest passed 1,143 tests in 82 files and four additional loader tests run separately. The asset contract passed for 25 GLBs. The built gameplay rules file was byte-identical to the original. The standalone profiling script reproduced the three optimized PNGs byte for byte. The full 52-part headless game walkthrough was not run.

## Reproduction and P2

Use Node 24 and the pinned pnpm lock. Build each revision separately with `pnpm build` and preserve its dist folder. Run the optimized checkout's harness once per build and per mode. Set CHROMIUM to a local Chromium executable or install Playwright Chromium.

```sh
node scripts/verify/profile.mjs dist artifacts/after timing
node scripts/verify/profile.mjs dist artifacts/after visual
node scripts/verify/profile.mjs /tmp/original-web artifacts/before timing
node scripts/verify/profile.mjs /tmp/original-web artifacts/before visual
```

Timing drives one 1/60 s update per displayed frame after late loading, spring seed 321. Discard the first ten frames including captures. Summarize the next 105 RAF intervals. FPS is 1000 / mean ms. Percentiles use nearest rank. The 1% low uses 1000 / mean of the slowest two intervals. GC is the sum of complete MinorGC and MajorGC trace durations in microseconds across all 115 frames. Visual mode seeds cosmetic randomness per sample and advances extra undrawn ticks. Its readback timing is excluded.

Next, repeat several longer runs at native resolutions on desktop and mobile GPUs. Investigate major GC allocation stacks and shadow caster partitioning first. The GameApp chunk remains about 903 kB uncompressed. All 25 source GLBs already use mesh quantization and four have embedded WebP. Test lossless Meshopt with a configured decoder against gzip, including worker startup and CSP. Do not stack Draco on the same primitives. Evaluate KTX2 only with a supported transcoder and alpha, color-space and mip comparisons against the custom WebP loader.

## Sandbox and rendering follow-up

The comparison below starts from the merged PR #3 build at `506119d`. Use the same local preview protocol and the updated harness for both revisions. The added `load.ready` field samples the first automation callback after the encounter models and shaders are ready. Title and readiness times include the software driver. Repeated measurements vary with CPU load and shader caches.

| Metric | Before A | After A | Before B | After B |
| --- | ---: | ---: | ---: | ---: |
| Title payload / JS bytes | 12466042 / 1920826 | 12454668 / 1882975 | 12466042 / 1920826 | 12454668 / 1882975 |
| Title / full readiness in seconds | 4.56 / 10.54 | 6.62 / 11.06 | 4.92 / 11.63 | 6.37 / 10.82 |
| Mean / p99 frame in ms | 520.8 / 1547.8 | 550.7 / 1616.6 | 508.5 / 1690.6 | 475.2 / 1402.3 |
| Mean FPS / 1% low | 1.920 / 0.640 | 1.816 / 0.618 | 1.966 / 0.561 | 2.104 / 0.627 |
| Median submission in ms | 6.6 | 6.5 | 6.8 | 6.1 |
| Mean calls / triangles | 94.49 / 880262 | 94.49 / 873435 | 94.49 / 880262 | 94.49 / 873435 |
| Mean shadow triangles | 445133 | 438302 | 445133 | 438302 |
| Peak geometries / textures / programs | 96 / 71 / 135 | 101 / 71 / 136 | 96 / 71 / 135 | 101 / 71 / 136 |
| V8 GC events / total ms / maximum ms | 33 / 99.4 / 20.9 | 36 / 56.1 / 15.6 | 36 / 53.5 / 16.1 | 37 / 52.5 / 16.4 |
| GC events over 5 ms | 5 | 3 | 3 | 2 |
Pair B was run back to back without other tests. From title to full readiness, the background phase fell from 6.70 to 4.44 seconds in B and 5.98 to 4.44 in A. The title itself arrived 1.45 to 2.06 seconds later. The cause of the slower title remains unresolved. Total readiness moved in opposite directions. Mean FPS also varied in both directions. In B, 1% low improved 11.8%, but A regressed 3.4%. GC time fell in both pairs while the longest pause grew by 0.3 ms in B. Five more geometries and one extra program were resident at peak. These runs do not establish a consistent FPS or load-time improvement. Profile on hardware before rollout.

To reproduce the table, run `node scripts/verify/compare-profiles.mjs <before-folder> <after-folder>` with the two timing captures. Extra pairs can be appended.

The High captures at ticks 32, 51 and 68 matched the three baseline PNGs byte for byte. The default EQ is flat and Ink accents is off. Shader warmup now compiles the newly loaded group with the world lights. The main GameApp file fell from 903 to 738 kB uncompressed, with a shared 125 kB dependency still fetched at startup. Use the sum of initial JS resources to judge transfer savings. Optional visual details use the existing trail strip and an instanced mesh per active enemy pool. The geometry and texture counters returned to zero on teardown.

### Asset experiment

`pnpm build:meshopt` writes a separate preview under `artifacts/meshopt`. Use `pnpm exec vite preview --outDir artifacts/meshopt` or pass that folder to the profiler. This variant uses the pinned JavaScript reference decoder to avoid weakening the site's script policy. The normal build still uses the original GLBs. The reference decoder is intended for comparison, pending tests on mobile CPUs.

- For 24 of 25 GLBs, lossless vertex and index sequence coding beat gzip alone. Across all 25, the sum of gzip sizes fell from 9,544,536 to 7,478,001 bytes (21.7%). All 850 buffer views were byte-identical after decoding. Three High slash captures also matched in the isolated Meshopt test.
- Four WebP images total 1,253,540 bytes. The two sword maps (1536² and 2048²) have alpha values from 15 to 255. The ronin (2048²) and brush atlas (1024 × 2048) use RGB. A full RGBA8 mip chain would use about 65.3 MiB, versus 16.3 MiB for an 8-bit-per-pixel block format, before padding. These are storage estimates. No KTX2 transcode or hardware measurement was performed. The custom loader expects EXT_texture_webp and direct ImageBitmap decoding. A Basis transcoder, compatible worker policy, alpha and colour checks, and brush mip comparisons are needed before shipping KTX2.
- For the device and balance protocol, see [Sandbox and phone playtest](playtest.md). No difficulty constants or ranked simulation rules changed. The built rules.js matched the baseline byte for byte.

## Compact profile and reflection budget

The production build now writes optional packed GLBs and a separate packed.json beside the ordinary assets. Append `?meshopt` to opt in. The portable decoder uses no wasm. Missing compact manifests, failed downloads and decode errors fall back to original files. Original GLBs are still the default until mobile CPU costs are known. With a built dist run `HK_COMPACT=1 HK_REGRESSION=check node scripts/verify/profile.mjs dist artifacts/compact visual`.

For the offline experiment run `BASISU=/path/to/basisu python3 scripts/assets/texture-trial.py` with Pillow installed. Basis Universal v1.15 validated all four UASTC KTX2 files with mipmaps. They total 7,051,862 bytes vs 1,253,540 for WebP. Runtime transcoding, mobile VRAM use, brush mips and sword alpha parity remain unverified. Keep the WebP texture path on production. No change to CSP.

Adaptive Medium limits the mirror to about 320,000 pixels. High and fixed presets keep their resolution. The oblique mirror already culls stands by frustum. Repeated redraws at the same game and environment time reuse the target only with matching view, lens and size. Events, quality changes, restore and advancing either clock invalidate it.

## Roadmap release, PRs #5–10

Two alternating pairs compare a fresh build of `b4bcfc5` against the PR #10 candidate built before the optional Mastery silks toggle was added. The final build adds 466 decoded bytes across the entry and GameApp chunks. The table describes the measured candidate. Each pair ran the old build first. Local Chromium with SwiftShader, 480 × 270, DPR 1, fixed Low, original GLBs. The profiler recorded 115 frames per run and dropped the first ten. These numbers describe software rendering on a shared machine. The earlier FPS improvement at the top of this document belongs to an earlier release.

| Measurement | Before 1 | Candidate 1 | Before 2 | Candidate 2 |
| --- | ---: | ---: | ---: | ---: |
| Response body bytes through title | 12,454,668 | 12,486,404 | 12,454,668 | 12,486,404 |
| Title / all encounters ready, s | 5.67 / 11.49 | 7.10 / 10.03 | 6.34 / 10.38 | 7.23 / 10.26 |
| Mean / p99 frame, ms | 536.4 / 1823.5 | 507.6 / 1735.3 | 522.3 / 1536.4 | 550.8 / 1669.1 |
| Mean FPS / 1% low | 1.864 / 0.513 | 1.970 / 0.521 | 1.915 / 0.623 | 1.815 / 0.528 |
| Median CPU submission, ms | 6.6 | 6.5 | 6.5 | 7.0 |
| Mean draw calls | 94.49 | 94.49 | 94.49 | 94.49 |
| Mean triangles | 873,435 | 865,334 | 873,435 | 865,334 |
| Mean shadow triangles | 438,302 | 430,201 | 438,302 | 430,201 |
| Peak geometries / textures / programs | 101 / 71 / 136 | 101 / 71 / 136 | 101 / 71 / 136 | 101 / 71 / 136 |
| V8 pauses over 5 ms / worst pause, ms | 2 / 51.9 | 2 / 19.4 | 3 / 16.1 | 2 / 32.8 |

The candidate reached the title 0.89–1.43 s later and finished preparing late encounters 0.12–1.46 s earlier. The extra 31,736 response bytes include resources that finished by the title mark. Decoded JS increased by 25,955 bytes. Shadow triangles fell 1.85% on Low. FPS, tail latency and GC moved in opposite directions between pairs. Test the Sandbox benchmark on physical phones before drawing conclusions about battery or smoothness.

Two alternatives were tested locally. A worker matched all 44 sample buffers against the fallback but added an 11 kB script without a consistent title improvement. Waiting for audio ahead of shader compilation reached the title in 5.76 and 5.36 s but delayed full readiness to 12.52 and 12.48 s. Both alternatives were dropped. The shipped loader overlaps audio with shader compilation.

All three High slash PNGs matched the pre-roadmap captures byte for byte. The winter encounter matched the 32 × 18 regression signature. After WebGL recovery and disposal the renderer reported zero geometries and textures. The opt-in effects require a separate visual playtest.
