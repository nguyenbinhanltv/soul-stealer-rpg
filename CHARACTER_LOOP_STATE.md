# Character loop state

Continuous improvement loop, started 2026-12-31. One target per iteration.

**Stopped by the owner on 1 January 2027 after 45 iterations.** The work goes on inside the three animation loops, one model turn in each of their rounds: prompts in `docs/concepts/prompts/loop-animation-them-model.md`, guide, tools, model files, approved drawings and the log of each calling in `D:/METAGRIT/nhan-vat-3d/` (not in git). Nothing more is written here.

**Scope:** character models, accessories and weapons only (geometry, proportions, materials, UVs, attachment sockets, bug fixes).
**Out of scope:** animation, rigging and skinning for motion, VFX, SFX, UI, gameplay, game code. No commit until the owner says so (they did on 1 January 2027, for this log and the reports).
**Order:** P1 broken models, material bugs, wrong attachment points · P2 better quality · P3 new model that fits the art direction.
**Skills:** `D:/METAGRIT/aaa-studio/.agents/skills/` (mainly `aaa-character-3d`, `tripo-agent-workflow`, `character-images`).
**Sources:** newest six in `D:/METAGRIT/nhan-vat-3d/goc/` (not in git); report `docs/concepts/callings/plan-co-toc.md`.

## Backlog

From the audit of 2026-12-31 (close-ups of all six, registered files):

- [x] P1 Kiem Si nu: the lining comes through the front silk as a dark hole, threads hang under the back silk
- [x] P1 Vo phu nam: a piece is missing in the border of the front flap; blotches on both upper arms; ragged edge of the inner collar
- [x] P1 Tran su nam: black tear in the fringe; ragged seams in the long hair at the back
- [x] P2 All six: hands without nails, knuckles and shading
- [x] P3 Tran su nam: brush (190 cm) from the approved drawing was never built
- [x] P3 Tran su nam: box (40 cm) from the approved drawing was never built
- [x] P3 Tran su nu: brush (180 cm) was never built
- [x] P2 Tran su nu: turban edge and outline angular; small turban star melted
- [x] P2 Tran su nam: tips of the long hair end like a comb
- [x] P2 Tran su nam: crane on the left sleeve hard to read when the arm hangs
- [x] P2 Tran su nam: carved top of the brush is spiky seen from the side
- [x] P3 Spirit swords of both Kiem Si (75 and 70 cm) from the approved drawings
- [x] P1 Kiem Si nam: edge of the grey veil is saw-toothed (left thigh, seen from the front); small step in the hem where the two front panels meet
- [x] P2 Vo phu nam: gold embroidery on the trousers is blurred (looked into: the sheet is sharp at 4096, only the small preview file was soft; nothing changed)
- [x] P2 Tran su nu: rest of the old bright green at the turban edge beside the star
- [x] P2 Tran su nam: pale smear on the cloth around the star of the turban; thin golden arc above the left sleeve hem
- [x] P2 Kiem Si nu: broken pattern low on the back silk, seen between the shins
- [x] P1 Tran su nu: loose cloth strips at the left hip: the wide sleeve and the skirt cut into each other when the arm hangs straight (motion side, out of scope); the angular sleeve itself is mended in 16
- [x] P1 Tran su nu: lavender rectangles under both forearms
- [x] P1 Tran su nam: lower edge of the white sleeves ends in torn points, row of small teeth under the green sleeve (only about 490 triangles left)
- [x] P1 Vo phu nam: golden border at the sleeve ends is broken into pieces at the back
- [x] P2 Vo phu nam: bare upper arms look flat, no shade of the muscles, tone apart from the face
- [x] P2 Vo phu nu: pink tint in the metal of the bracers and on the chest instead of old gold
- [x] P2 Tran su nu: short peach-coloured bars on the sleeve near the shoulder ornament, hem still pink instead of golden on the upper front edge
- [x] P2 Vo phu nam: collar embroidery at the back of the neck looks soft (compare with the 4096 file first)
- [x] P2 All: gear pictures are 4096 but use little of it, 2048 would save graphics memory
- [x] P1 Vo phu nu: sleeve came through the lower plate of the pauldron; golden hem of that sleeve broken on the outer side
- [x] P1 Vo phu nam: zigzag of broken gold in the front fold of the right sleeve
- [x] P1 Kiem Si nam and nu: faint thin lines left in the air under the tips of the gauze (cause found: the picture wraps round at the edge of the sheet; mended in 26)
- [x] P1 Tran su nam: black tears, dashes and the step of tone on the back of the robe and left sleeve (the green and white strips between sleeve and back come from the skin weights with the arm down: motion side, left)
- [x] P2 Tran su nu: blocky patch in the jacket hem on the right side above the belt
- [x] P2 Kiem Si nu: metal of the chest and bracers paler and greyer than the bronze of the drawing (same cure as 21)
- [x] P2 Vo phu nam: inner collar edge ragged against the neck; embroidery on the chest soft
- [x] P2 Vo phu nu: pale blob in run (it is the end of the yellow sash showing behind the panel, as in motion; nothing to mend in the model). The small corner of the sleeve beside the plate in idle stays, motion side
- [x] P2 Tran su nam: white robe looks rose-coloured (measured: within 1 % of the drawing, nothing changed)

From the audit of 1 January 2027 (whole figures beside their drawings, front, side, back; shape and proportions agree, what differs is colour and ornament):

- [x] P2 Vo phu nam: golden dragon on the outer side of both trouser legs is missing (the drawing has it from the hip to the knee); buckles at the back of the greaves missing
- [x] P2 Kiem Si nu: hip scales too dark and brown, the drawing has pale gold
- [x] P2 Kiem Si nu: golden ornament on the outer side of the boots missing
- [x] P2 Tran su nu: belt, clasp, medallions and bracelets still yellow beside the bronze of the jacket
- [x] P2 Kiem Si nam: golden pattern on the sides of the boots missing
- [x] P2 Kiem Si nam: wavy golden trims of the gauze fainter than drawn
- [x] P2 Tran su nam: crane on the sleeve pale beside the gold of the drawing; belt ornament flat

From the close look at the six heads (1 January 2027): faces and hair agree with the drawings.

- [x] P2 Tran su nam: collar, earrings and star olive beside the warm gold of the drawing; the cloth roll on the left shoulder painted gold, the drawing has black cloth
- [x] P2 Tran su nu: stars and hair jewellery more orange than the drawing
- [x] P2 Vo phu nam: belt buckle (beast head), hip plates and apron ornament duller and softer than drawn (compared with body-front, body-left, body-back)
- [x] P1 Kiem Si nu: hip scales, dark blue triangles between the scales (44)
- Out of scope, asks for the owner's word: Kiem Si nu, 4 to 5 scales on each side pulled into long bars. The mesh is even at rest (radius against angle measured); the weights jump from one skirt bone to the next (p03 to p04, p07 to p06) between 90 and 100 degrees with no blend, so the swing pulls them apart. There since before the loop. The cure is a blend of the weights over about 40 degrees
- Out of scope, asks for the owner's word: Kiem Si nam, golden edge at the back stops short of the bottom panel on both sides. The last two curls are there and lie in front of the cloth at rest, but they hang on hips and upper leg while scales and cloth hang on the skirt bones, so the cloth swings over them; the pale fleck is the tip of one curl. The cure is to give the curls the weights of the scales next to them
- Out of scope: Kiem Si nam, broken golden pieces at the front slit in the run. The sheet is clean at rest; the triangles at the slit are stretched by the motion (weights and swing), so it belongs to the motion work
- [x] P1 Tran su nam: square patches and pale beads round the chain on the inner shirt, small gap in the shirt beside the chain

## Iterations

| # | Target | What changed | Checked |
|---|---|---|---|
| 1 | P1 Kiem Si nu, silk | Lining moved 4 mm behind the outer silk (338 points), 79 faces of lining that showed under the hem taken off | Close-ups front and back at rest, run, dash, whirl, slash, thrust: no hole, no threads. Registered 31 December |
| 2 | P1 Vo phu nam, flap and arms | Missing piece of the flap border closed (4 faces), skin of both upper arms repainted from its own clean parts, skin-coloured rim of the sleeves turned into cloth | Close-ups from four sides and run: border whole, no blotches. Registered 31 December |
| 3 | P1 Tran su nam, hair | Hole in the fringe closed (77 faces under it), 48 long locks sorted into four layers 4.5 mm apart instead of cutting through each other, ends of different length, hair 22 % wider below, lower edge of the turban in turban colour | Close-ups at rest, five moves; hair inside the body as before (run 9.9 %, dash 3.2 %); 97,770 triangles. Registered 31 December |
| 4 | P2 all six, hands | Nails, creases at the joints, flush at the knuckles, shade on the sides and between the tendons, painted from the 3D shape of every finger (`hands.py`); gloves, wraps and metal left as they were | Looked at back, side and palm of all six. No change of shape, weights or triangles. Registered 31 December |
| 5 | P3 Tran su nam and nu, brushes | New meshes `Gear_Brush` (3,632 and 3,302 triangles, 190 and 180 cm) from the approved drawings: outline and colours taken from the picture, carved finial, star; in the right fist on a bone `Brush` like the katana, 75 cm behind the fist. Room made by 0.6-1.5k unseen faces under the turban and lighter chains (12 and 20 %) | Pictures from two sides and close up, ten moves; chains look the same before and after; 99,557 and 99,654 triangles, no NaN, weights whole. Shaft 31 and 30 mm thick instead of about 40 mm in the drawing, so that a fist closes round it. With the swordsman's moves the end of the shaft passes through the robe |
| 6 | P2 Tran su nu, turban | Colour set to the approved drawing (it was a bright green), turned-in edge in cloth instead of hair colour, loose scraps under it gone, lobe at the back lifted 12 mm, melted star (885 faces) replaced by a clean four-pointed one (8 faces) | Pictures from front, side, back and close up. Registered 31 December |
| 7 | P2 Tran su nu, long hair | 46 long locks sorted into four layers 4.5 mm apart like those of the man, ends of different length | Pictures at rest and in run; hair inside the body in run 6.3 -> 7.2 %, dash 2.7 -> 2.5 %; 98,706 triangles. Registered 31 December |
| 8 | P2 Tran su nam, crane | Painted whole on the upper arm for the hanging arm (25 cm, above the elbow, `f08.py`); the broken pieces of the old one cleaned off, golden hem kept | Pictures from three sides at rest, idle, run, strike; no change of shape or weights. One thin golden arc above the hem stays. Registered 31 December |
| 9 | P2 Tran su nam, brush top | Two-sided relief replaced by a round body (792 faces) with the drawn scrolls on all four sides (`top.py`, `f09.py`) | Straight pictures beside the drawing: no spikes from the side; 99,501 triangles in all, export checked: no NaN, no missing weights. Registered 31 December |
| 10 | P3 Box of Tran su nam (40 cm) | New separate accessory `hop-tran-su.glb`, 4,959 triangles, 2048 sheet with relief map; raised bronze on a black ground, hinges, clasp, handle; origin in the handle (`Socket_Hand`). Not on the character: he has 499 triangles left | Pictures beside the drawing; loads in three.js without a warning; 402 mm high |
| 11 | P3 Spirit swords of both Kiem Si | New separate weapons `kiem-linh-nam.glb` (75 cm, 1,946 triangles) and `kiem-linh-nu.glb` (70 cm, 2,110), 1024 sheets with relief and glow; `Socket_Hand`, `Socket_Tip`. The katana stays their weapon | Pictures beside the drawings; no edge with three faces; loads in three.js without a warning, size right beside the characters |

Copies of all six (`h6-*.blend`) and the scripts: `artifacts/nhan-vat-3d/co/vong-lap/` (git-ignored). Boards: `docs/concepts/callings/vong-lap/`. Accessories: `artifacts/nhan-vat-3d/phu-kien/` (git-ignored).
| 12 | P1 both Kiem Si, gauze | Gauze drawn anew in real millimetres (pleats, golden trims, hem; `veildraw.py`, `f12.py`), its top tucked under the armour; golden edge along the front slit of the man, hem whole at the corner, inner panel set back up to 26 mm (`slit.py`) | Pictures from several sides at rest and in run: edges clean. In one frame of the run the inner panel still touches the slit edge. 94,925 and 93,194 triangles, export checked: no NaN, no missing weights. Registered 31 December |
| 13 | P2 Vo phu nam, trousers | No change: the embroidery is sharp in the registered file, the preview was a smaller copy | Compared at 4096; a filter was tried and thrown away because it lost thin strokes |
| 14 | P2 both array masters, turbans | Smears round the stars and the rest of the old bright green cleaned, half-painted golden rays filled (`f14a.py`, `f14b.py`, `f14.py`); colour only | Pictures from three sides and close up; 99,501 and 98,706 triangles as before, export checked. Registered 31 December |
| 15 | P2 Kiem Si nu, inner back silk | Plain dark panel with a straight cut now takes the colour of the folds, hem in soft waves, light pleats (moved 18 mm at most, `f15.py`) | Pictures front, back, from below, and two moments of the run. Registered 31 December |
| 16 | P2 Tran su nu, wide sleeves | Longest edges cut along a curve (1,196 triangles more), corners rounded (14.5 mm at most), thin golden hem along every open edge as in the drawing (`f16.py`) | Arms stretched out from front, back and below, run, idle. 99,902 triangles; no NaN, no missing weights, no point on more than 4 bones. Registered 31 December |
| 17 | P1 Tran su nu, forearms | Lavender rectangles under both forearms filled from the cloth beside them (`f17a.py`, `f17b.py`, `f17.py`); colour only | Pictures from below and front; hands unchanged. A first try coloured the hands white and was thrown away. Registered 31 December |
| 18 | P1 Tran su nam, wide sleeves | Same way as 16 with 471 triangles: corners of the sleeves rounded (14 mm at most), thin golden hem on the white cloth as in the drawing (`f18.py`) | Arms stretched out front and back, hanging, two moments of the run, idle. 99,971 triangles; no NaN, no missing weights. A few small torn points stay on the inner side at the back. Registered 31 December |
| 19 | P1 Vo phu nam, sleeve ends | New golden scroll border painted in millimetres round both sleeves (`f19a.py`, `f19b.py`) as in the drawing | Pictures from all sides: whole all round. Registered 31 December |
| 20 | P2 Vo phu nam, upper arms | Shade of the muscles and skin tone taken from the drawing by its outline (`f20b.py`) | Beside the drawing, front, back, side; tone matches face and hands. Registered 31 December |
| 21 | P2 Vo phu nu, metal | Pink metal of chest, bracers, shoulder and hip plates set to the bronze of the drawing; skin and bandage of the bare arm evened (`f21b.py`, `f21c.py`) | Pictures front, side, back. Registered 31 December |
| 22 | P2 Tran su nu, neckline and sleeves | Inner collar, two lapels with double golden lines, jacket edge and amber drop painted anew; pink stains on the sleeves gone (`f22b.py`) | Beside the drawing on a 1 cm grid, rest and idle. Registered 31 December |
| 23 | P2 all six, gear pictures | Used parts of the 4096 gear picture packed into a small one without loss, whole pixels moved (`f23.py`): 2048x256, 1024x256, 2048x256, 2048x256, 2048x2048, 2048x1024 | Colours at the moved places equal to 6e-5; gear looked at on all six. Registered 31 December |
| 24 | P1 Vo phu nu, pauldron | Lower plate bent outward (30 mm at most, 1,327 points, measured against the posed arm in nine poses, `pos24.mjs`, `f24g.py`); golden hem of the sleeve whole all round, clean skin and bandage (`f24e.py`) | Standing and two of four run moments: nothing comes through. In idle and walk a small corner still does. 99,592 triangles. Registered 31 December |
| 25 | P2 Vo phu nam, collar and sleeve fold | Collar band behind the neck and over both shoulders painted in one piece with the scroll of the drawing (`f25a.py`, `f25b.py`); broken gold in the sleeve fold back to plain cloth | Back, both sides, front, run. 94,548 triangles. Registered 31 December |
| 26 | P1 both Kiem Si, gauze | Faint lines under the tips of the gauze: the picture no longer repeats at the edge of the sheet (`f26.py`) | Close-ups of all four tips: lines gone but for one barely visible speck beside the woman's right tip. Registered 1 January |
| 27 | P1 Tran su nam, back and left sleeve | Specks, flat patches and loose gold on the sleeve painted over with the silk sheen of the other sleeve; 0.8 mm gap down the back closed (220 points, 3.2 mm at most); black tears on the skirt folds and the step of tone at the waist gone (`f27a.py` to `f27d.py`, `f27.py`) | Standing, T-pose, run. A faint dashed hairline is left at the waist. 99,971 triangles. Registered 1 January |
| 28 | P2 Kiem Si nu, armour | Chest painted from the approved drawing (drawing bent onto the model point by point, `f28b.py`, `f28c.py`), bracers in its bronze, blue gaps between the hip scales closed (`f28d.py`) | Front, both sides, back, run. Left: one dark dot on the left breast, one brown patch in the hip scales. 93,194 triangles. Registered 1 January |
| 29 | P2 Tran su nu, jacket hem | Blocky patch, second golden band and pale smears gone, jacket runs plain into the belt as drawn (`f29.py`) | Front, both sides, belt from behind. 99,902 triangles. Registered 1 January |
| 30 | P2 Vo phu nam, chest | Same method as 28 (`f30b.py`, `f30c.py`): collar bands, dragon and silk folds of the drawing; inner collar with a clean edge; skin in the opening whole. The dragon on the left breast is gone, the drawing has none there | Front, 45 degrees both sides, T-pose. Sides of the lapels stay a little stretched seen from 45 degrees. 94,548 triangles. Registered 1 January |
| 31 | P2 Vo phu nu, Kiem Si nam, Tran su nu, chests | Same method (`f31b.py`, `f31c.py`): dragon with a readable head, phoenix, golden vines; the gold of the whole jacket of Tran su nu in the bronze of the drawing | Front, 45 degrees both sides, sides, run. Small broken bits in the phoenix seen from under 20 cm. Registered 1 January |
| 32 | P1 Vo phu nu, waist | Two gaps (3 x 8 mm) under the cuirass let one see through the body from the side: closed from inside (`f32.py`, 4 triangles) | Both sides, 60 degrees, run, idle: closed. 99,596 triangles. Registered 1 January |
| 33 | P2 Kiem Si nu, hip scales | Brightness and hue of the scales moved to those of the drawing, pattern and golden hem kept (`f33.py`); middle brightness 0.36 to 0.48, drawing 0.48 | Front, side, back at rest. Registered 1 January |
| 34 | P2 Vo phu nam, trousers and greaves | Golden dragons of the side drawings wrapped round the outer side of both legs, two straps with buckles at the back of both greaves (`f34.py`) | Front, 50 and 90 degrees both sides, back, run. A tiny golden bit is left at the front hem of the right leg. Registered 1 January |
| 35 | P2 Tran su nu, belt and jewellery | Phoenix clasp and front of the belt from the approved drawing; belt, bracelets, chain and medallions in its bronze; the step in skin tone at both wrists gone (`f35.py`) | Front, 45 degrees, back, wrist, whole figure. Registered 1 January |
| 36 | P2 both Kiem Si, boots | Sides of the boots from the approved side drawings (`f36.py`) | Both sides, front, 45 degrees. Registered 1 January |
| 37 | P2 Tran su nam, crane and belt ornament | Crane turned to the outer side of the arm (64 degrees), so neither wing disappears in the armpit, in the gold of the drawing; old one filled with cloth in the sheet first; belt ornament from the drawing, fitted by the outline of the ornament (overlap 0.66 to 0.95) (`f37d.py`, `f37c.py`) | 70 and 40 degrees, front, T-pose from above, run. Registered 1 January |
| 38 | P2 both Tran su, metal of the heads | Collar, earrings, star and lotus of the man, stars and hair jewellery of the woman in the gold of their drawings; the shoulder roll of the man is black cloth again (`f38.py`) | Front, 50 and 90 degrees. Registered 1 January |
| 39 | P1 Tran su nam, inner shirt | Shirt, chain, collar and square clasp from the approved drawing (`f39b.py`, `f39c.py`), white matched to the skirt; the gap in the shirt (4 x 14 mm) closed from behind with one quad (`f39e.py`) | Front, 20, 30 and 45 degrees, run, idle, whole figure. 99,973 triangles. Hairline dark slits under the lapel seen from under 20 cm. Registered 1 January |
| 40 | P2 Kiem Si nam, gauze | Drawn in the body's own space (length of cloth, height) instead of the sheet, so the lines run smooth over the mesh: four wavy golden trims on each side, pleats with light and dark streaks, hem kept (`f40.py`, `wsheet4.py`) | Front, both sides, back, 40 degrees both sides, run, whole figure. 94,925 triangles. Registered 1 January |
| 41 | P2 Vo phu nam, belt and hip plates | Metal of buckle, plates and back clasp takes the light and dark of the approved drawing, placed by the relief of the mesh (`f41a.py`, `f41.py`); belt cords painted cleanly all the way round, two red bands, golden lines | Front, both sides, back, close views, run, whole figure. 94,548 triangles, preview export clean. Registered 1 January, registered file checked: clean |
| 42 | P1 Vo phu nu, waist; P2 belt and hip plates | Two openings (about 20 x 25 mm) between the top of the skirt and the belt beside the front panel let one see into the body: closed with a small piece of cloth on each side, 12 triangles (`f42a.py`). Metal of star clasp, belt and hip plates in the light and dark of the approved drawings (`f42.py`) | Front, 60 degrees, back, close views, two run moments, idle: closed. 99,608 triangles, preview export clean. Registered 1 January, registered file checked: clean |
| 43 | P1 Kiem Si nam, lining; P2 belt and hip scales | The lining behind the front slit stood out in front of the scales as a black sliver at the tassels: 24 points moved back behind the plates (`f43a.py`). Rims, scale faces and belt in the light and dark of the approved drawing (`f43.py`) | Front, 55 degrees, side, back, two run moments, idle, whole figure. 94,925 triangles, preview export clean. Registered 1 January, registered file checked: clean |
| 44 | P1 Kiem Si nu, hip scales | Blue bits (311,000 texels) and flat brown bits between the scales painted as shade between bronze scales (`f44.py`) | Six views round the hip, run. The bars remain (weights, out of scope). 93,194 triangles. Registered 1 January, registered file checked: clean |
| 45 | P1 Kiem Si nu, breast; P2 hip scales and belt | The dark dot on the left breast was a hole in the cloth: six small holes closed with the points of their own rim, 28 triangles (`f45a.py`). Scales from pale beige to the bronze of the drawing, shade under each plate from the real depth, drawn lines and golden hem kept; upper belt, medallion and flower brighter (`f45.py`). Three earlier paints were thrown away: too orange, too flat, dark rims | Breast close, front, both sides, back, run. Triangles 93,222, preview export clean. Registered 1 January, registered file checked: clean |
