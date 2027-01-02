# Tower entities loop state

Loop over the looks of all foes and lords of the Infinite Tower: models, motion, effects and warnings. Started 1 January 2027 from `11fb9f91`, scored again on `deb17f5c` after the four workshops came in. One small slice per round, one commit per round that held, one pull request after every tenth round.

**Since round 27 blind votes decide, not my own scores.** Rounds 1 to 26 were kept on scores that their maker gave them, and the loop was to end at 8.5. It does not end any more by itself. Scores are only good for choosing what comes next. See [Votes](#votes).

**Out of reach:** `src/game/` and `server/` stay as they are, because ranked runs are played again by the same rules. Lengths of warnings, blows and recoveries are theirs, and clips and effects are fitted to them. Maps, signs of the Tower and the six characters of the players belong to other work.

**Switch:** `savage` (open). `?try=-savage` shows the effects as they were before the loop. Changes of a model have no switch.

## Votes

What changes the look stays only if fresh judges who do not know which side is new choose it with more than two thirds of all votes and no scene loses; "the same" counts against it. What only repairs or speeds up may draw. Every fifth round the first state of the foes is put against the present one in the same way.

- `scripts/verify/tower-votes.mjs` takes the pairs: whole frames from the game's camera without HUD, eight moments of one blow on a sheet with their times, or a fight with the sword on its own. Seeds come from the names of the scenes, so nobody picks them. Two builds give sheets that differ in nothing else.
- Three judges, each a fresh agent, about ten pairs and one pair of identical pictures each. Sides and order are dealt out by a script of its own, the key lies outside their folders.
- The question is which side is closer to the taste of the owner, with both ways to fail in it: cluttered or harsh, and dull. Tried first on spoiled controls: 18 of 18 votes went against pictures that had been sharpened too much or blurred under a veil, and 3 of 3 judges saw that the identical pair was one.
- The first state of the foes is the present game with `savage` off and with the models of `deb17f5c`, because the maps, the HUD and the players have changed since as well.

| Against the first state | New | Old | Same | |
| --- | ---: | ---: | ---: | --- |
| Lords (round 27) | 26 | 1 | 3 | stays: warden 6–0, giant 6–0, rival 5–0, fox 5–0, dragon 4–1 |
| Workshop foes (27) | 32 | 0 | 4 | stays; the beetle looks the same to all three |
| Elites (27) | 13 | 1 | 13 | no win: volatile 7–0, shade 4–1, aegis the same to seven of nine |
| Common foes (27) | 14 | 7 | 9 | **no win**: husk, umbrella, toad and ghost 3–0 each, but a crowded fight 1–4 and the brute 0–3; wisp and gate the same to all |
| Common foes (32) | 38 | 0 | 4 | stays, and the two losses of round 27 are made good: brute 3–0, crowded fights 23–0 and 4 the same, wisp 6–0, gate 3–0 |
| Elites and half of the lords (32) | 31 | 1 | 13 | stays, by a hair (68.9 %): volatile 9–0, shade 9–0, dragon 3–0, giant 3–0, warden 3–0 and 3 the same, rival 3–1, **aegis the same to eight of nine** |
| Workshop foes and the other lords (32) | 34 | 1 | 10 | stays: ten of twelve workshop foes 3–0, beetle and keeper the same to all; fox 4–1 |

## How a score is given

Judged from pictures of a production build, before and after with the same seed (321), floor, season, quality and window, taken by `scripts/verify/tower-foes.mjs`. Marks between the steps are allowed.

| Criterion | 2 | 5 | 8 | 10 |
| --- | --- | --- | --- | --- |
| Silhouette & Model Craft | Cannot be told from others, holes or wrong normals in sight | Told by its outline from close by, but plain surfaces, blobs for hands or feet, or a wrong colour at some angle | Known from the game's own camera in one look; faces, hands, cloth and metal hold up at two body heights | Could stand in a book of the game's art: no flaw at one body height, from any side, in any season |
| Animation & Hit-Stop Readability | Slides or jumps; the blow lands where nothing moves | Warning, blow and recovery are there, but the effect or the limb points another way, or feet slide | The blow is prepared, strikes on the tick of the rules and settles; reeling and dying read at once | Weight in every pose, overlap in cloth and limbs, and the kind of blow is told from the pose alone |
| VFX & Shader Depth | None, or only the sign on the ground | One of the four phases (charge, release, impact, linger) is clear, the others faint | All four are there, in ink and light, and read on snow, on autumn red and at night | As above, and the shape belongs to nobody else; nothing of it hides a warning |
| Floor-to-Floor Identity | Same look as another foe | Differs in colour only | Differs in shape, motion and blow; elites and second phases are seen without reading a bar | One frame without the body still says who it was |
| Performance (Draw Calls, Bones & VRAM) | Over the budget of its level, or grows with every floor | Inside the budget, but allocates per frame or needs several calls per body | One call and one shadow call per body, pooled, nothing grows over six climbs | As above, and cheaper than it was with the same look |

The score of a round is the average over the layer it changed. The table below gives the whole entity.

## Measured at the start

RTX 3060 Ti, Chromium 161 (ANGLE, D3D11), 1280×720, quality high, spring, pond floor 13. Other programs held the card at 60 to 90 % and the processor near 100 %, so frame times are only good for comparing two builds taken in turns. Apple Silicon: not measured.

| Scene | P50 ms | P95 ms | Draw calls (P95) | Triangles |
| --- | ---: | ---: | ---: | ---: |
| Nobody | 11.6 to 15.4 | 17.9 to 24.3 | 96 (98) | 1,018,087 |
| 12 husks | 14.5 to 18.1 | 29.3 | 130 (130) | 1,177,680 |
| 12 brutes | 16.8 | 26.3 | 126 (131) | 1,290,998 |
| 12 spiders | 15.5 | 26.8 | 126 (128) | 1,359,850 |
| 20 mixed | 15.1 to 17.7 | 20.5 to 28.4 | 146 (152) | 1,257,046 |

156 programs, 178.9 MB on the card. Six climbs over floors 3, 5, 8, 10, 13, 15: 156 programs each time, 92 to 96 geometries, 78 to 79 textures, 178.8 to 178.9 MB, and no growth after the fourth. Budgets: `scripts/verify/budgets.mjs` and `src/render/gpuMemory.ts`. On a workshop floor nobody at all already costs 1,485,237 triangles.

## Inventory

Each pond foe is one skinned mesh of one welded material. Times are warning / blow / recovery in seconds.

| Who | Where | Model & Rig/Sockets | Animation & Timing | VFX & Telegraph |
| --- | --- | --- | --- | --- |
| Drowned husk `husk` | Every floor from 1, 32 and more per wave | 4,964 triangles, 32 bones, `socket_core` | claw 0.50 / 0.30 / 0.40 | Sector |
| Lantern wisp `wisp` | From 2 | 3,444, 27 | bolt 0.80 / 0.30 / 0.40 | Line, ball of fire |
| Paper umbrella `kasa` | From 3 | 4,499, 29 | rush 0.90 / 0.65, again 0.65 / 0.65 / 1.30 | Strip |
| Stone brute `brute` | From 3 | 8,520, 29 | slam 0.95 / 0.35 / 0.90 | Circle, cracks, ring from 6 |
| Moon toad `toad` | From 6 | 9,403, 26 | pounce 0.80 / 0.55 / 0.55, tongue, croak | Circle, line, ring |
| Silk spider `spider` | From 7 | 9,834, 22 | spin 0.70 / 0.40 / 0.40, pounce 0.75 / 0.50 / 0.80 | Webs, circle |
| Water ghost `mada` | From 8 | 6,790, 42 | grasp 0.85 / 0.30 / 1.40, drag | Circle, ropes of hair |
| Ghost gate `gate` | Fourth floor of a zone | 17,920, 8, moved by code | exhale 1.00 / 3.80 / 0.70 | Strip of wind |
| Elites: volatile, aegis, shade | From 3, every kind but wisp and mada | The same body, 1.2 times as tall | As the kind | Core, shield and banner, ghost of itself |
| Drowned warden `warden` | 5, then in turn | 23,820, 51 | cleave 0.90 / 0.40 / 0.70, leap 0.70 / 0.70 / 0.80, barrage 0.80 / 1.20 / 0.50, summon, art | Sector, circle, lines |
| Inner demon `rival` | From 10, in turn | Body of the swordsman | iai 0.82 / 0.44 / 1.25, cut 0.62 / 0.36, swarm 0.70 / 1.53, reap 0.87 / 0.50 / 1.10 | Strip, sector, swords |
| River dragon `dragon` | From 10, in turn | 13,236, 48, moved by code | breach 1.10 / 0.72 / 0.45, jets 0.95 / 0.84 / 0.75, coil 1.35 / 0.30 / 1.50, bite 0.80 / 0.36 / 0.95 | Circle, lines, ring |
| Giant of bones `giant` | From 10, in turn | 25,108, 76, moved by code | dig 1.05 / 0.25 / 1.45, sweep 1.15 / 0.62 / 1.35, spit 0.80 / 0.72 / 0.50, palm, clap, cage | Circle, sector, pits |
| Nine-tailed fox `fox` | From 10, in turn | 21,990, 68 | lash 0.82 / 0.66 / 0.95, pounce 0.74 / 0.42 / 0.80, maze, fires 0.95 / 0.85 / 0.80, flit | Sector, circle, fires |
| Paper mill: marten, brush (elite), painter | Workshop zones, 6 to 10 and every other zone | 9,134 / 11,354 (14,326) / 14,980, 9 to 12 bones, moved by code | skitter, ink; painter also sweep, slam | Ink stripes |
| Kiln: fan, beetle (elite), potter | As above | 10,422 / 10,454 (11,638) / 25,866, 10 to 13 | flame, salvo; potter also slam, sweep | Flame lanes, shards |
| Puppet stage: buffalo (elite), jester, master | As above | 13,460 (17,622) / 13,578 / 22,290, 9 to 11 | rail, peg; master also sweep, slam | Rails |
| Drum terrace: stork (elite), strongman, keeper | As above | 14,362 (16,562) / 17,382 / 24,634, 6 to 10 | beat; keeper also slam, sweep | Beats of the drum |

## Scores

S silhouette and model, A animation, V effects, I identity, P performance. Start: as first judged. Now: after the last round that touched it.

| Who | S | A | V | I | P | Start | Now | What is weakest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| husk | 8 | 8.5 | 8.5 | 8.5 | 9 | 7.0 | **8.5** | Was: hardly any stroke, and it ran against the hand |
| wisp | 8.5 | 8.5 | 8.5 | 8.5 | 9 | 7.4 | **8.6** | Done; drift and idle are plain |
| kasa | 8.5 | 8 | 8.5 | 8.5 | 9 | 7.7 | **8.5** | Paper without fibre; the leg is a plain tube |
| brute | 8.5 | 8.5 | 8.8 | 8.7 | 8.5 | 8.3 | **8.6** | Seen from above its moss hides the face |
| toad | 9 | 8 | 8.6 | 8.5 | 8.5 | 7.4 | **8.5** | Done; the crouch could be deeper |
| spider | 9 | 8.5 | 8.5 | 8.5 | 8 | 8.4 | **8.5** | Done; twenty-two bones for each of a dozen |
| mada | 8.5 | 8.5 | 8.5 | 9 | 9 | 7.4 | **8.7** | Done; linen on her shoulders still takes much of the spring's pink |
| gate | 9 | 8.5 | 8.5 | 8.5 | 8 | 8.0 | **8.5** | Done; eighteen thousand triangles and six draws are much for one foe |
| elites | 8.7 | 8.5 | 8.7 | 8.8 | 8.5 | 8.3 | **8.6** | Done; the break of a shield is still a plain ring |
| warden | 8.5 | 9 | 8.9 | 9 | 8.5 | 7.8 | **8.8** | Arts of all four seasons judged; autumn now leaves ink, foam and leaves |
| rival | 9 | 8.5 | 8.5 | 9 | 8.5 | 7.3 | **8.7** | Lining of the coat still a little pale from one side; all blows of both phases seen |
| dragon | 9 | 8.5 | 8.9 | 9 | 8 | 7.9 | **8.7** | Bow waves and teeth of foam at the bite; coil and jets judged and left |
| giant | 9 | 8.5 | 9 | 8.9 | 8 | 8.3 | **8.7** | Every blow on film now; the gnaw leaves two bows of teeth |
| fox | 9 | 8.5 | 8.7 | 9 | 8 | 7.8 | **8.6** | Fires and maze judged in round 24 and left |
| paper mill: marten, brush, painter | 9 | 8.6 | 8.7 | 9 | 9 | 7.9 | **8.9** | The brush of the painter still passes through the sleeve at the lowest point |
| kiln: fan, beetle, potter | 9 | 8.5 | 8.8 | 9 | 9 | 7.9 | **8.9** | The fan bearer is small beside the flames |
| theatre: buffalo, jester, master | 9 | 8.5 | 8.6 | 9 | 9 | 7.8 | **8.8** | The puppets on the master's poles do not swing |
| drums: stork, strongman, keeper | 9 | 8.7 | 8.7 | 9 | 9 | 8.0 | **8.9** | The red waves are quieter than the blue ones |

## Where the work stands (2 January 2027, after round 60)

- **Rounds 27 to 57 are live**: 27 to 36 with pull request 372, 37 to 47 with pull request 375 (merge `feb114e3`), 48 to 57 with pull request 376 (merge `ff7a5b1b`, 2 January 2027, on the page since 19:15). The live page and its Tower were looked at after each.
- **Rounds 58 to 60 are on the branch** and go out with the next pull request, after round 67. Rounds 39, 41, 47, 48 and 50 kept nothing; of round 54 the fox stays and the gate does not.
- The next comparison with the first state is due after round 65, the next critic after round 62.
- A large wave at high quality after round 55: 149 calls, 1,264,501 triangles, 151 programs, as after round 32 (first state: 146 calls). `artifacts/cost55/`.
- The first state of the foes is built from `f7b9912f` with `savage` off, the models of `deb17f5c`, pull requests 373 and 374 on top and one missing import added to `enemyView.ts` (folder `old` in the scratchpad of this session, build `dist374`).
- On the live page look for `static/index-….js`: the name `assets/manifest` never changes.
- Seeds used for votes so far: up to 630; take 641 and up. Critics had 617, 619, 733, 739, 811, 823.

## Queue

What players meet most and what lost, first.

**Before anything else, round 61:** the dragon lost against the first state at +1.38 s (see the check after round 60): pour slower, so that a third of him still stands out of the water then, and vote again on `plunges` and on `lords` breaches together.

From the seventh critique of 2 January 2027 (a fresh agent, 30 sheets, seeds 811 and 823, the state after round 59), by what they change for the player:

1. the arrows for foes beyond the edge land in the middle of the fight, on his chest or on red lanes, because they stop before a panel of the HUD instead of going round it (`reachOf` in `src/render/beyond.ts`; the fan at the bottom stops them at y 573 of 720): slide along the edge past the panel, never nearer to him than 120 px at 720p, an edge of ink and bone. Test: over ten floors with the HUD on no arrow touches him or lies in a warning
2. the rival's reap comes from behind and its source is a red-brown knot of 28 px: during the warning the blades stand there as one tall black fan with edges of bone; at rest they fold behind the rival and lose the salmon tassels. Test: judges point to the far end at −0.43 s
3. the warden's spring art is candy pink on red, 9 to 11 % of the frame: petals of black ink with an edge of bone and a drop of old bronze, and a spent disc goes dark at once. Test: pink under 1 %
4. the keeper's blow is a smudge of 50 x 21 px under the largest wedge of all: one wave of ink with a front of bone over the length of the wedge. Test: ink over 60 % of the wedge at +0.08 s
5. the gate's breath is beams, shards, ink and red curls in one lane, and the curls stay red when it is over: ink with a core of bone and nothing else. Test: no red in the lane once the warning is gone
6. smaller: the water ghost (below, 3); red edges on spent blows of fox, rival and master

Not ours, and passed on: in 20 of 72 frames of a crowd he cannot be found at a glance, mostly under his own cyan slashes, sparks and numbers.

From the sixth critique of 2 January 2027 (a fresh agent, 30 sheets opened, nine of them workshop foes, seeds 733 and 739, the state after round 55), by what they change for the player:

1. (round 57: done, 12–0–0) under the red moon in summer and winter strikers stay dark on a dark floor: light them there as well, by how dark the floor really is. Test: in `blood`, scenes `moon-pale`, a striker's body at least 30 L lighter than the floor
2. (round 57: the giant's stroke done, 8–0–1; round 60: the buffalo done, 36–0–0) spent ink and live red mix to raspberry: the giant's stroke on snow, and the buffalo's second run, whose lane is filled with the plum streaks of the first. Test: a quarter of the left third of the fan darker than 50 in winter as in spring
3. the water ghost's mark reads as trousers and white shoes, and she has no face: two black hooks with a core of bone that close on him from both sides, gone by +0.5 s; a pale face with black hair at the rim of the circle during the warning. No fingers
4. (round 58: done, 21–0–0) the beetle's shots are icons of a menu, a red ring with a white square: a black shard with a red-hot core and a tail of ink along its lane. Test: one still frame says which way all six fly
5. (round 59: done, 15–0–0, without the edge round him) the jester's blow is a white stick and some leaves: one black stroke as wide as the plate with a core of bone, and an ink edge round him while he strikes
6. smaller: the toad's landing is a white crown, a pale ring, red bits and brown twigs on one spot; workshop foes strike from the rim, cut off by the frame

From the fifth critique of 2 January 2027 (a fresh agent, 30 sheets of its own, seeds 617 and 619, the state after round 49; without the workshops), by what they change for the player:

1. the swordsman drowns in bars and numbers once there are eight foes: no bar for a foe at full life unless it is an elite, a lord or the target; what crosses his outline fades to a quarter. Test: no opaque bar or number on him in `covered` and `fights`. (Most of what hides him there are his own slashes, which are not ours. Fewer bars lost in round 47.)
2. (round 53: done, 12–0–0) the giant's sweep has no stroke while it happens: ink above the red, growing behind the hand from the first moment, without streaks, specks and smoke. Test: darker than 50 at +0.37 s, in winter as in spring
3. (round 55: done, 18–0–0) the shade looks like any husk: a torn trail of ink instead of legs, a bone mask twice as large, a bar in bone or ink. Test: judges pick it out of four husks with the bars hidden
4. (round 54: the fox's flames done, 14–0–1; the gate lost, 4–8–0) red is brightest when nothing strikes: the gate's mouth and the fox's flames in old gold, vermilion only from warning to blow. Test: fewer than 200 red pixels without a warning on the floor
5. (round 51: done) the warden's cleave
6. smaller: (round 56: the post done, 12–0–0; the lump is wanted, since it shows where he is) a headless lump before the dragon breaches, and his body stands like a post from +0.75 s; the rival's recalled swords are a pink scrawl at the edge of the frame; the landings of toad and spider pile up too much; the burst leaves a red-brown blot; the water ghost is a dark tuft behind the swordsman

From the fourth critique of 2 January 2027 (a fresh agent, 64 sheets of its own, thirty opened, the state after round 45), by what they change for the player:

1. (round 47: a stroke to its owner and fewer bars, nothing kept) a red circle has no owner: in a crowd nobody can say who will come down in it, and lightning uses the same circle. One stroke of ink over the floor from the leaper to the edge of his circle, none for what falls from the sky. And life bars cover the heads: no more than the two struck last. Test: a judge points at the owner in 8 of 10; `dark/rain.7943` +0.67 s shows two bars or fewer
2. (round 48: one joined hand, lost 1–5–3) the water ghost's mark reads as trousers and white shoes: one black hand, palm, five fingers that taper, hooked claws of bone, gone half a second after the blow. Test: three judges say "hand" or "claw marks" at `mada.8526` +0.18 s
3. (round 49: done, 27–0–0) spider, toad and the burst end in threads, specks and red smoke: one flat splash of ink as wide as the circle with few long arms. Test: more than 3,500 dark pixels round the toad at +0.75 s; no more red 0.5 s after a burst than when the foe stands
4. (round 50: tried twice, lost) webs are the brightest thing on a dark floor and stay for 15 s; the spider turns red to spin one, which hurts nobody. Half the threads, thicker, dimmed once they hang; bone light while she spins. Test: fewer than 1,200 pixels brighter than 120 in `covered.1793`. The gate's red mouth is the strongest red while it is the thing to attack (judges did not see its pool in round 46)
5. (round 51: done, 27–0–0) the warden's cleave is a comb of orange lines along the rim: one broad black crescent through the whole sector, heavier than the rival's, and an edge of bone on his blade. Test: more than 6,000 dark pixels in the arc at +0.10 s, and judges call his blow the heavier one
6. smaller: the shade husk is hard to tell from a husk; the jester's blow is two crossed sticks

From the third critique of 2 January 2027 (a fresh agent, 29 sheets of its own, the state after round 40), by what they change for the player:

1. (round 43) the light of the floor, not the weather, decides who lights up before a blow
2. (round 46: the shield's ring and the red of the lash are gone; nobody sees the pool before the gate) red ends with the danger: the warden's stroke and the smoke of a blast turn to ink
3. (round 44: the hands are there, the face after the blow is not) a body for the water ghost: hair and two pale hands rise at the edge of the circle on the side she comes from, and after the blow a pale face clear of his outline. Test: at least 30 pixels in every frame from half a second before the blow to a second after it, and a judge can say from which side she came
4. (round 45: the strokes are there; the planted blade, the fan and the hat are not) the rival: one figure and one blade. Blades that come home are one broad stroke of ink along the lane, those at rest one dark fan behind his back, the hat stays level through the cut
5. the jaws of the dragon above the water at the near end of the lane for the last 0.3 s of the warning
6. smaller: the life bar of a foe nobody has struck for a second fades; the stork of the workshop is weak

From the second critique of 2 January 2027 (a fresh agent, thirty sheets of its own, the state after round 35), by what they change for the player:

1. (round 38) the husk's claws stand upright in the air, as tall as the swordsman, hide him and do not show where the blow lands. Lay them flat on the floor inside the cone, three broad strokes that fill it. Test: near black in his box at `middle.7233` +0.80 s from 29 % to under 10 %, and no stroke of `husk.2317` outside the cone
2. a toad that lands on him swallows him: his cyan shape breaks into 63 pixels of crumbs, for he stands inside the body. Draw the landing toad half a body further back. Test: at least 340 pixels in one piece at `middle.7233` +2.52 s and on every landing of the group `covered`
3. (round 41: a hand 2.4 times as large, nothing kept) by day nobody can tell which of five husks strikes. Not paleness (lost in round 33): one large claw of bone raised above the crowd. Measure the present build first. Test: a judge points to the striker in 8 warnings of 10 with five husks
4. (round 40: only the pink of the shades is gone; judges do not see the warden's stroke and like the rival's ring) red that hurts nobody: the stroke the warden's cleave leaves (still there at +1.07 s), the pool of light before the open gate, the ring round the rival after his reap; and pink, which is outside the palette: shades and the cords of the rival's swords
5. the rival's reap shows its sword as a pink tuft of 10 by 25 pixels, and the sword comes from behind the swordsman. Let it stand upright at the far end, and let one black stroke run the whole strip
6. weakest of all: the jester of the workshop (brown on brown boards, his blow a white bar), then the keeper's first blow, the fox from behind, the shade toad

From the loop of the maps (`yeu-cau/quai-thap.md`, 2 January 2027):

1. (round 42) the red warnings are as light as the floor, and vanish in black and white. Test: the edge 25 L or more away from the floor

From the critique of 2 January 2027 (a fresh agent, thirty sheets of its own), by what they change for the player, each with the test it must pass:

1. (round 33 settled rain and eclipse; by day the dark body is the better one) who strikes must differ in light and not in outline: in a crowd the red rim is a pixel wide, and toad and spider are red at rest. Test: on 24 new pictures of crowds, 320 pixels wide, a judge names the striker in 20
2. (round 35 gave him a hat of bone and a lunge) the rival still wears the outline of the swordsman, and the hat takes the colour of straw in warm light. Test: a judge is as sure as with the old look who the foe is (4.8 of 5)
3. (round 34; not yet called a hand by a judge) mada: one big hand that closes, and no loose scraps. Test: a judge says "a hand from the ground" unasked
4. (round 36: two tries, nothing kept; what is left belongs to `shade.ts`) the swordsman is lost under toads and claws. Test: no stroke of a claw on his hat or chest, and 400 pixels of his cyan shape wherever more than half of him is hidden
5. (round 37) the warden's bamboo is fresh green, covers 8 % of the picture and hides the ground between the two after the lanes are gone
6. aegis: lost twice in round 30; leave the seal alone until the owner has seen both
7. black ink on the darkest floors: the claw of round 28 nearly vanishes there

## Notes for whoever goes on

- There is no lint command in this repository. `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm assets:check` and `pnpm verify:web` are the checks, and none was added.
- Blender 5.3 stands in for the 5.2 of the README. Eleven models built with it have the same triangles as the committed ones, and for husk, wisp, kasa and mada every position, normal and colour is the same. Clips differ by at most 0.00044 rad. Files are not the same byte for byte (signs of quaternions, order of weights). Not compared: warden.
- The desktop build holds some files of the web byte for byte (`scripts/ue5/render_source.py`, checked by `python -m unittest discover -s scripts/ue5`, about 10 s). So what foes wear lives in `src/render/actors/hides.ts`, their strokes in `FOES_GLSL` of `hands.ts`, and the lantern's breath in `vfx/spits.ts`; `weld.ts`, `enemyView.ts`, `arcs.ts` and `bolts.ts` only call them. Run that check every round. After a model is rebuilt, `scripts/ue5/native/bind.check.mjs` also holds the sum of all vertices: `HK_BIND_REPORT=1 npx vitest run --config scripts/ue5/native/vitest.config.mjs scripts/ue5/native/bind.check.mjs`.
- Tell it where Blender is: `BLENDER_BIN="C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.
- On Windows the page with the open world is built with `VITE_WORLD=1 node node_modules/vite/bin/vite.js build --outDir <folder>`; `pnpm build:world:web` needs a POSIX shell. Never build while models are being built.
- Warnings may turn yellow for who cannot tell red from green: take `COLORS.hostile` by reference and copy it at the moment of use.

## Iterations

### 1 · husk, claw (effect)

**Weakness.** 32 and more husks per wave, and their blow was three hairlines in the air for a sixth of a second. They ran from its left to its right, while the clip rakes from high on its right down to its left.

**Research.** A claw reads as one gesture if its lines share one sweep and differ in start, length and width; ink keeps it visible on snow where added light is lost (the house rule of premultiplied light and cover in `vfx/shading.ts`). One instance that draws four nails in its fragment is cheaper than four instances. Marks on the ground give the linger without hiding the next warning, if their heat goes within a second.

**Change.** `HAND.nails` in `vfx/arcs.ts`: one stroke, four furrows of ink with a burning rim, exactly as long as the blow reaches, on the path of the hand. `rake` in `vfx/scars.ts`: four scratches in the stone where the hand comes down, gone after 7.5 s. Sparks, and grit or water, on the tick the blow strikes.

**Files.** `src/render/vfx/{arcs,hands,scars,slashes}.ts`, `src/flags.ts`, `docs/STATUS.md`, `scripts/verify/tower-foes.mjs` (new), `docs/checks.md`.

**Scores of the layer.** S 5 → 8.5, A 5 → 8.5, V 4 → 9, I 5 → 9, P 9 → 9; average 5.6 → **8.8**.

**Numbers.** 12 husks: 128 (130) → 130 (132) draw calls, 1,170,322 → 1,167,618 triangles. Programs 156 → 156, memory 178.9 → 178.9 MB, the same over six climbs. P50 14.5 → 9.7 ms and P95 29.3 → 14.3 ms under changing load of other programs, so: not slower, no more is claimed.

**Seen in** spring and winter at high, autumn at low. Not seen: yellow warnings, a real phone.

### 2 · warden, cleave (effect)

**Weakness.** A thin orange line on a red sector, so nobody saw it, and it ran from his left to his right while the blade goes from right to left. Nothing stayed after a third of a second.

**Research.** Light added on a red warning stays red; what separates is value, so the stroke needs black next to its fire. A loaded brush runs dry along its way and its hairs part from the inside (dry brush, `vfx/layered.ts` does the same for the fist): a threshold that rises along the stroke, across it and with its age over two stretched noises gives that in one draw. The tick at which the blade crosses the middle was read off the clip (0.09 s) and the stroke was fitted to it.

**Change.** `HAND.brush` in `vfx/arcs.ts`: an edge of fire with ink behind it, from rim to rim of the sector, in step with the blade, and mirrored for the cut that comes back in autumn. `vfx/scars.ts`: a cut may bend round somebody now, and his drags a furrow of 6 m that glows for a second and then is dark stone. Dust, chips, or water where the blade passes over the pond.

**Files.** `src/render/vfx/{arcs,hands,scars,slashes}.ts`, `scripts/verify/tower-foes.mjs` (the season is really changed now; pictures named winter in round 1 were taken again after that).

**Scores of the layer.** S 5 → 9, A 4 → 9, V 5 → 9, I 5 → 9, P 8 → 8.5; average 5.4 → **8.9**.

**Numbers.** 20 mixed foes 146 (152) → 149 (152) draw calls; programs 156 → 156; memory 178.9 → 178.9 MB, the same over six climbs; P50 14.9 ms, P95 22.3 ms under load, as before.

**Seen in** spring and summer at high, autumn at high in the second phase with the cut that comes back, winter at low. Not seen: yellow warnings, a real phone.

### 3 · rival, the three cuts (effect)

**Weakness.** His cuts were the ronin's own in red, drawn over a red sector: a tenth of a second of red on red.

**Research.** He is the ronin in ink, so his stroke should be the negative of the ronin's: where that one is light with nothing between its threads, this one is black with a thin edge. The brush of round 2 gives it once its embers are left out; they now come in only with a strong stroke, so the warden keeps them and the demon has none.

**Change.** All three cuts are drawn with the brush, fade over 0.44 to 0.48 s instead of 0.24 to 0.28 s, throw ink to the side they swing to, and leave a furrow: bent round him after the first two, straight ahead after the one from above.

**Files.** `src/render/vfx/{arcs,scars,slashes}.ts`.

**Scores of the layer.** S 5 → 9, A 7 → 8.5, V 5 → 9, I 5 → 9, P 8.5 → 8.5; average 6.1 → **8.8**.

**Numbers.** No new program, batch or texture: one instance in `arcs`, one in `scars`, 14 to 19 particles for each cut.

**Seen in** spring at high, summer at high and winter at low in the second phase with the whole chain of three. Not seen: yellow warnings, a real phone.

### 4 · rival, his coat (model, material)

**Weakness.** The heat on his silhouette followed the angle alone, as `pow(1 - facing, 2.5)`. On the wide skirt and the flat brim that is no edge but half of the surface, so he shone like rose plastic.

**Research.** A Fresnel term cannot tell an edge from a flat piece seen from the side; how fast the angle turns on the screen can (`fwidth(facing)` is about 0.16 a pixel at a true edge and below 0.02 on the cloth). What burns in ink painting is the torn edge of the paper, so the light belongs to a thin line and to threads where a slow noise passes through its middle. The noise is read at the place on the model at rest, or it would swim over him when he moves. A program of his own would break the budget of 156, so the code sits in the shader of all welded bodies behind a uniform that is 0 for everybody else.

**Change.** `inked()` in `actors/weld.ts`: thin torn edge, threads of embers that climb from the hem, no gloss on cloth, a fifth of the season's rim light. The demon and his two halves use it. At rest he is black with a few embers, in the second phase and before a blow the threads flare.

**Files.** `src/render/actors/{weld,rival}.ts`.

**Scores of the layer.** S 6 → 9, A 8 → 8.5, V 6 → 9, I 7 → 9, P 8.5 → 8.5; average 7.1 → **8.8**.

**Numbers.** 156 programs as before, 96 (98) calls with nobody, 149 (152) with 20 mixed, 178.9 MB, the same over six climbs. One noise texture is read twice more for his pixels only.

**Seen in** spring at high from six sides, winter at low in the second phase, summer at high from rising to falling. Not seen: the body of the Nữ Kiếm Sĩ as the demon, autumn, a real phone.

### 5 · mada, hair (model, material) and the marks of her hands (effect)

**Weakness.** Hair is flat ribbons that lie nearly edge on to the camera, so rim light and the heat of a blow covered them: black hair was pink. The grasp left nothing behind.

**Research.** Hair cards get their strands from a noise stretched along the lock. Hers run down from the crown and out over the water, so the angle round her axis is the coordinate across all of them, which needs no new texture coordinates. The jump of that angle behind her back would draw a line; reading it from two sides and taking the one that changes less hides it. Blender 5.3 would give the same model, but the model did not have to change: the white stripes on her back are the ends of her band of mourning.

**Change.** `HAIR` in `actors/weld.ts` for cloth darker than 0.06 where a kind asks for it (`rims.hair`): strands, a wet cold shine along them, ends that fray, a sixth of the rim light, heat at true edges only. `vfx/scars.ts`: two hands drag five furrows each from where they came up back to her.

**Files.** `src/render/actors/{weld,enemyView}.ts`, `src/render/vfx/scars.ts`.

**Scores of the layer.** S 6 → 8.5, A 7.5 → 8.5, V 7 → 8.5, I 7.5 → 9, P 9 → 9; average 7.4 → **8.7**.

**Numbers.** 156 programs as before; 12 of her 126 (131) calls, 1,235,338 triangles; 20 mixed 149 (152); 179.0 MB, the same over six climbs.

**Seen in** spring at high, winter at high from rising to burning away, autumn at low. Not seen: summer, holding on to somebody over several pulls, a real phone.

### 6 · wisp, its ball from breath to ashes (effect)

**Weakness.** Four sparks where the ball left, seven where it ended, nothing on the ground. Nothing but the swelling of the paper told that it was about to spit, and there is no painted warning for balls.

**Research.** The four phases of an effect: what gathers must move the other way from what leaves. Embers that start on a sphere and arrive at the mouth when they die need only a speed of radius over life, no new shader. Soot with fire in front of it is lost; it has to stay behind when the ball has gone.

**Change.** Breath: 20 embers drawn into the mouth over the first 0.6 s, a halo at the end. Release: a tongue of sparks along its way, soot that hangs at the mouth for a second, light on the ground. Burst: blots of ink, soot, a ring of fire, steam over the pond. Linger: a scorched spot that glows out and stays. Many that end in one frame still share the limit of eight.

**Files.** `src/render/vfx/{bolts,scars}.ts`.

**Scores of the layer.** S 7 → 8.5, A 7 → 8.5, V 6 → 8.5, I 7 → 8.5, P 9 → 9; average 7.2 → **8.6**.

**Numbers** in turns with the build before the loop: 12 wisps 127 (129) → 127 (129) calls, 1,101,758 → 1,101,904 triangles; 20 mixed 146 (152) → 149 (152); 156 programs, 178.9 MB, the same over six climbs. P50 11.9 → 10.1 ms for 12 wisps, which is the load of the PC and not a gain.

**Seen in** spring at high, winter at low. Not seen: a ball that ends over the pond, the end of a zone with many balls in the air, a real phone.

### 7 · fox, coat and paws (model)

**Weakness.** A ruff of locks in front and behind it a smooth white tube; four sticks that end in balls.

**Research.** Fur in a low polygon style is made of overlapping cards, and a card must lie across the normal of the skin. The first two attempts kept the lock of the ruff, whose flat side faces the sky: on her flanks it stood like a fin and showed as a white scratch. With the normal of the skin as the second axis it lies down, and its underside can go, which halves its triangles. Wide cards looked like the leaves of an artichoke; 2.5 cm by 21 cm reads as fur.

**Change.** 99 locks in nine rows from the withers to the tails, breeches on the thighs, feathers behind the forelegs; four toes and four claws on each paw. The skin below is a fifth coarser, since the coat hides it.

**Files.** `scripts/blender/models/fox.py`, `public/assets/{fox.glb,manifest.json}`, and the record of files for the desktop build (`docs/ue5/*`, `tests/ue5-assets.test.mjs`), written anew as it was for the bell. Bones, clips and sockets are the same.

**Scores of the layer** (V is the depth of the surface here). S 6.5 → 9, A 8.5 → 8.5, V 6.5 → 8.5, I 8.5 → 8.5, P 8 → 8; average 7.6 → **8.5**.

**Numbers.** 21,990 → 22,756 triangles (limit 23,000), 3 draws as before, file 1194 → 1251 KB; 116.9 MB at low, the same over six climbs. `assets:check` 0.

**Seen in** spring at high from six sides, winter at low with lash and pounce. She is also a lord of the Open World, where the same model is drawn: its tests passed, it was not looked at there. Not seen: summer, autumn, a real phone.

### 8 · toad, skin and eyes (model, material)

**Weakness.** Skin as smooth as plastic, and eyes that were two flat orange discs with a jagged lower edge where the ball came out of the bulge.

**Research.** Warts as geometry cost 20 triangles each, and a toad needs hundreds. Cell noise laid on from three sides (the place at rest, blended by the normal at rest) gives them to every pixel, and the slope of that height turns the normal as three's own bump map does. The house noise has cells in its second channel, so no picture is added. For an iris the shader must know where on the eye it is: glowing vertices use neither roughness nor metal, so those two numbers carry the place.

**Change.** Pebbled bronze with ink in the furrows, wet on top, dark spots with a pale border on the back. Iris with veins, gold around the slit, dark at the rim. In the model: a lower lid along the line where ball and bulge meet, three horns on each brow, nine warts on each limb; what of a wart sits in the skin is gone, which pays for all of it.

**Files.** `src/render/actors/weld.ts` (`rims.hide`), `enemyView.ts`, `scripts/blender/models/toad.py`, `public/assets/{toad.glb,manifest.json}`, the record for the desktop build. Without the switch `savage` the material draws as before.

**Scores of the layer.** S 6.5 → 9, A 8 → 8, V 6.5 → 9, I 7 → 8.5, P 8.5 → 8.5; average 7.3 → **8.6**.

**Numbers.** 9,403 → 9,268 triangles, 3 draws; autumn at high: twelve toads 127 (130) calls as before the loop, 156 programs, 184.1 MB against 182.3; P50 13.5 ms against 12.0 with 10.9 against 10.0 for the empty arena, other sessions working, so a few tenths of a millisecond at most are its own. No growth over six climbs.

**Seen in** spring high, autumn high (rise, stagger, death in halves, twelve at once), winter low. The model is in the Open World as well; its tests passed, it was not looked at there. Not seen: summer, a real phone.

### 9 · dragon, bite and head (effect, material)

**Weakness.** Its commonest blow, the bite, showed eight drops of ink at the start and nothing where the jaws meet. The head was smooth beside a body full of scales, eyes and pearl two flat orange discs.

**Research.** A bite seen from above is two curves that close: the same arcs as for claws, mirrored, each tilted up at its outer end, around the hinge of the jaw and not around the foe. The moment has to come from the clock of the beast (share of its blow at which the view shuts the jaws), not from a delay after the event, or hit-stop and slow time part them. For the scales: rows along the axis of the head, each half a scale aside, and per pixel only two candidates, of which the one nearer the nose lies on top; its shadow on the next one and a worn bright rim give the depth. They fade where a scale is smaller than two pixels.

**Change.** Bite: star on the fangs (as before), two brush strokes and two rows of teeth that close in 0.08 s, ink thrown to both sides, a crown of water and one ring where they met, then water that runs out between the teeth while it lifts its head. Head: scales, iris with a slit, fire that turns inside the pearl; the roots of the mane are ink and no longer blue.

**Files.** `src/render/vfx/dragon.ts`, `src/render/actors/{weld,index}.ts`, `scripts/blender/models/dragon.py`, `public/assets/{dragon.glb,manifest.json}`, the record for the desktop build. Behind `savage`, in the Tower only: the dragon of the Open World is drawn as before.

**Scores of the layer.** S 8 → 9, A 7 → 8.5, V 7 → 8.5, I 9 → 9, P 8 → 8; average 7.8 → **8.6**.

**Numbers.** 13,236 triangles and 3 draws as before; 156 programs; 179.0 MB high, 118.8 MB low without growth over six climbs; mixed scene 150 (153) calls against 149 (152). P50 11.5 ms empty, 17.2 ms with the dragon, measured while the tests ran and worth little.

**Seen in** spring high, autumn low, all four blows. Not seen: winter (the pond is open for it there too), summer, a real phone.

### 10 · umbrella, trace of the rush (effect) and its eye

**Weakness.** It crosses half the arena as a saw and nothing tells where it went; the eye, its whole face, was a flat orange disc.

**Research.** A trail as one ribbon would say "something flew here"; what flies is a wheel, so the trace has to be made of turns. Strokes laid on the rim, one every 0.07 s (0.9 m) and on either side in turn, overlap like the waves of a painted sea and show speed by their spacing. Each is the brush arc that already exists, so nothing new is compiled; one layer each, since the pool holds eighteen and two umbrellas may rush at once.

**Change.** A chain of curled ink strokes with a hot rim behind it, dust from its foot on stone, four scratches along its way that last five seconds, and where it comes to rest a last turn of the brush and torn paper. Iris with veins around the slit.

**Files.** `src/render/vfx/{rushes,scars}.ts`, `src/render/actors/{weld,enemyView,index}.ts`, `scripts/blender/models/kasa.py`, `public/assets/{kasa.glb,manifest.json}`, the record for the desktop build. Behind `savage`.

**Scores of the layer.** S 8 → 8.5, A 8 → 8.5, V 6 → 8.5, I 7 → 8.5, P 9 → 9; average 7.7 → **8.6**.

**Numbers.** 4,499 triangles as before; summer at high: twelve of them 132 (134) calls, mixed 149 (152), 156 programs, 184.2 MB; winter at low 81 (82) calls, 117.0 MB without growth over six climbs. P50 9.3 ms empty, 12.3 ms with twelve.

**Seen in** spring high, summer high, winter low; both rushes, mixed wave. Not seen: one that is thrown off its way by a parry (the scratches are laid for the whole strip at once and would run on), a real phone.

### 11 · Ghost Gate, the wind out of its doors (effect) and how it blows (animation)

**Weakness.** The blow is a wind, and all that was seen of it was grey fog before the doors and spray; the doors reached their stop a fifth of a second after the strike.

**Research.** Painters of screens draw wind as long lines that roll up at their ends. Tried first with the arcs of the foes: a large circle drifts five hundredths of its radius while it dries, so strokes of seven metres crossed each other. The ribbons of the swords take any path, and their picture already holds wet ink; a path is worked out once by adding up small steps whose direction turns faster and faster. A pen of `pens.ts` spares foes it passes before, and the gate is so large that two of three strokes vanished; so these have a veil of their own, for the ronin only. Points closer than a hundredth of a second replace each other (`trail.ts`): 22 a stroke is the most.

**Change.** Three scrolls of ink, left, right and far out; less fog, and lower. The doors rattle harder, hold still for the last sixth of the warning and are blown open in five ticks; all of the gate bends forward as it draws breath and is thrown back by what it breathes out. Times and reach are those of the rules.

**Files.** `src/render/vfx/gate.ts`, `src/render/actors/gate.ts`. Behind `savage`.

**Scores of the layer.** S 9 → 9, A 8 → 8.5, V 6.5 → 8.5, I 8.5 → 8.5, P 8 → 8; average 8.0 → **8.5**.

**Numbers.** Same triangles and draws (17,920, 6); spring at high: mixed wave 149 (152) calls against 146 (152) before the loop, 156 programs, 179.0 MB against 178.9, six climbs without growth after the fourth (one texture of the fourth floor). P95 15.4 ms against 20.4 under the load of other sessions, so no verdict.

**Seen in** spring high, winter high. Not seen: the wind over the ronin himself (the veil is worked out, not looked at), low quality, a real phone.

### 12 · fox, toad, spider: how they come down (effect)

**Weakness.** Three foes that have nothing in common leap in the same way, and all three landed in the same dust, ring and web of cracks. Nothing on the stone told who had been there. The tails of the fox came down with fire, and two frames later nothing was left of it.

**Research.** A mark on the ground that outlives the blow tells where the reach was, and a mark of its own tells whose it was. Ink laid flat under the red fields (order of `ORDER`) makes a warning stronger and never hides one. The pictures are in the brush sheet already, so there is no new program, texture or draw.

**What changed.** The fox leaves as many strokes as she has tails, in a fan behind her, the middle ones first, and both forepaws tear four furrows each. The toad leaves a blot that is thrown out in seven directions, and a crown of water. The spider leaves eight legs, each with its cut in the stone. Each tail that whips down leaves a long furrow that glows and cools. Cracks under fox and spider are gone; the heavy toad keeps them. A foe that lands on the ronin is pushed aside in the same tick, so it is looked for within a metre.

**Files.** `src/render/vfx/pounces.ts` (new), `scars.ts`, `index.ts`. Nothing of the rules. All of it behind `savage`.

**Seen.** Landing at 28 to 64 ticks after the leap, in spring at high and in winter at low, before and after from the same seed. Lash before and after in spring.

**Numbers.** Autumn at high: twelve toads 127 (P95 134) calls, mixed wave 149 (156) against 149 (152) in round 11, 156 programs, 182.5 MB. Six climbs: no growth after the fourth. Frame times were taken under the load of other sessions: P50 11.6 ms with twelve toads against 8.7 ms in the empty arena. Apple Silicon: not measured.

**Not seen.** The maze of the fox with its copies, a real phone.

### 13 · elites: what they are made of (material, effect)

**Weakness.** First judged now: 8, 8.4, 8, 8.4, 8.5, so 8.3. One that will burst was wrapped in a fog of orange light as large as itself, which hid the very body it should tell of. One that shields the others wore a golden rim and nothing else once its banner was out of the picture. A shade that stood still was a foe with a pink edge.

**Research.** A trait has to be read from the body at any angle and distance, so it belongs into its material. The worn material has the place at rest and the noise already. One uniform more is no new program: all bodies of the crowd share one source, and a branch on a uniform costs those without a trait next to nothing. Joining a broken bowl with gold (kintsugi) is the picture for whoever holds the others together.

**What changed.** Cracks run out from the heart of a volatile one, wide and white hot there and as thin as hair at its hands. They beat with its heart, and what lies round them is burnt to coal. The fog is a third of what it was. An aegis is a body that broke once and was joined with gold: thin seams of metal all over it. A shade is seven tenths ink. Fire and gold go out in the first 0.4 s of a death. The same works on stone, paper, warts, shell and cloth.

**Files.** `src/render/actors/hides.ts` (`SEAMS`, `bears`), `enemies.ts`, `src/render/vfx/traits.ts`, `scripts/verify/tower-foes.mjs` (scene `elites`, and `--trait` for the portraits, which did not work before). Nothing of the rules. All of it behind `savage`; the record of the desktop build is untouched.

**Seen.** Stone demon and husk in spring, umbrella, toad, spider and drowned woman in autumn, all at high: each trait standing, broken, bursting and slipping.

**Numbers.** 156 programs as before. Mixed wave 149 (P95 156) calls, 179.1 MB, no growth after the fourth climb. The PC was full (3.4 GB of memory free, two other sessions with browsers and Blender): P50 19.1 ms for the mixed wave against 18.2 ms for the empty arena, so the share of the foes is about 1 ms. Apple Silicon: not measured.

**Not seen.** Elites at low quality and in winter, several elites at once, a real phone.

### 14 · paper mill: a stroke that is there when it falls (effect)

**Weakness.** All four workshops judged for the first time, with a new scene that plays every work of a role from the warning to the rest after it. The warnings are the best of the whole Tower. Then the time is up, the red goes out, and nothing at all is seen: no stroke, no fire, no dust. The loop asks for four phases, and here three of them were missing. The rules send no event for these blows, so nobody drew them. Paper, kiln, theatre: V 5.5. Drums: 6, for a thin ring.

**Research.** The rules stay as they are, so the blow has to be read off: a cast that is gone although its time had come has fallen, one that is gone earlier was stopped. In ink painting the gesture is the blow: the brush is set down round and thick, runs in a tenth of a second and lifts off in hairs. Ink then dries, it does not shine; anything that stays red for longer than a blink would be taken for a warning. Hence the light goes out with e^-7t and only the black stays.

**What changed.** The line of the brush lies across the mill, 22 m in 0.11 s, with spray beside it and scraps of paper. Where a channel has washed it out it is open, as the warning promised. The sweep of the lord is one turn of a great brush from side to side. His slam is a circle in one breath, just as wide as the blow was, with his seal in cinnabar in it. The marten used to stand six metres further on from one tick to the next: now a streak leads to it, thin where it set out and thick where it is, with wet paws to both sides.

**Files.** New: `src/render/vfx/crafts.ts`. `src/render/vfx/index.ts`, `scripts/verify/tower-foes.mjs` (scene `crafts`). Nothing of the rules, all behind `savage`, the record of the desktop build untouched.

**Seen.** Painter in spring and autumn at high and in winter at low; marten and brush in spring and autumn.

**Numbers.** In the mill, autumn, high: 71 calls with the blow on the ground, 68 without it. 163 programs and 194 MB with and without. Lines go into the batch of strokes that is there already; nothing is made anew while drawing.

**Not seen.** The echo of the second phase beside another line, a real phone.

### 15 · kiln: fire runs out of the fan and leaves soot (effect)

**Weakness.** The fan of the kiln opens, the cone of the warning fills with red, and when the fire comes there is none. The jar of the potter is thrown without a jar, his poker is drawn through the embers without embers.

**Research.** Fire seen from above is no flat cone: it runs in tongues that part, sway and lick at different lengths, its front is hot and what it has passed is soot at once. In ink it is drawn from its root, black below and light only in the gaps. The tip has to run in the time the rules take for the blow, so the eye sees from where to where; what stays must be dark, for the next warning is laid over it.

**What changed.** Five tongues out of the fan, seven out of the lord's, each with its own length and sway, run to the edge in 0.2 s. Along them flames leap up with the same mark that stone and water are thrown up with, sparks rise, and soot stays for a second and a half. The lord's poker draws one thick stroke and throws embers off its end. His jar breaks into clay and glaze from half way out, with cracks of fire under it. The beetle spits soot where the plates leave it. The fire is more yellow than any warning and lies under the red of the next one.

**Taken back on the way.** Tongues as straight stripes (looked like a searchlight). Flames from the marks for feathers (looked like feathers). Blocks with a broken side that glows: their light is the blue of the ronin. Sherds thrown from the middle: they pass in front of the ronin, who then shines through in blue.

**Files.** New: `src/render/vfx/crafts/kiln.ts`. What was `crafts.ts` is now `crafts/index.ts` (who has fallen), `crafts/lines.ts` (the strokes) and `crafts/paper.ts`.

**Seen.** Fan, beetle and potter in autumn at high, in winter at low and at high.

**Numbers.** Autumn, high: 101 calls at the most with the fire, 93 without it, of 147. Winter, low: 59 of 105. 162 and 159 programs, 192 and 127 MB, the same as without.

**Not seen.** Two cones at once in the second phase, a real phone.

### 16 · puppet theatre: strings, pegs and wheels (effect)

**Weakness.** The warning on the rails is a marvel, 2.4 s of a red way with a turntable in it. Then the buffalo stands at the other end and nobody has seen it pass. The peg is a small cross on a pad. The two blows of the master show nothing.

**Research.** Each workshop should strike with its own material, or four of them look like one: the mill writes with a wide brush, the kiln burns, so here it is the string. A string is thin and hard, leaves no wash, and there are always several that move together. What runs on rails leaves two lines and not one, and takes longer over a long way than over a short one.

**What changed.** The buffalo leaves the ruts of both its wheels over the whole way, down to the turntable and out again in 0.16 s, grinding sparks and standing dust along it, and it skids on the corner. The calf of the strong ones has a narrower track. The peg comes down on three strings and breaks the boards. The master sweeps with five strings off five fingers, the outer ones ahead. For his slam ten strings tighten from all sides round whoever stands there, and the boards break under them.

**Files.** New: `src/render/vfx/crafts/theatre.ts`.

**Seen.** Buffalo, jester and master in autumn and spring at high, in winter at low.

**Numbers.** Autumn, high: 100 calls at the most, of 147; winter, low: 59 of 105. 162 and 159 programs, as without.

**Not seen.** The calf, the way out to the left and right side, a real phone.

### 17 · bronze drums: waves, the star and the Lac birds (effect)

**Weakness.** A beat was one thin ring on a pad, while the blow itself covers a cone of fifteen metres. Nothing told that it is sound that strikes. When the ronin answers the beat in time, the blow is theirs, and it looked no different. The two blows of the keeper showed nothing.

**Research.** Sound is seen by what it moves: fronts that leave one middle one after the other, each wider and weaker at its ends, and dust that jumps where they pass. The drum has its own pictures, cast in bronze for two thousand years: a star of fourteen rays in the middle and birds that fly round it. They say where one is faster than any shape out of a kit.

**What changed.** Six waves run through the cone in 0.2 s, each in two halves from the line it was struck along. An answer in time sends them out in the blue of souls, with light, and a missed one in red. The keeper's mallet drives four Lac birds of bronze before it. His slam makes the star of the drum spring up with its fourteen rays, and the skin swings in three rings under it.

**Files.** New: `src/render/vfx/crafts/drums.ts`. `crafts/index.ts` tells a blow whether it was kept. `scripts/verify/tower-foes.mjs` can put the ronin somewhere (`--stand`, `--then`).

**Seen.** Stork, strongman and keeper in autumn at high, strongman and keeper in winter at low and high, an answer that was kept.

**Numbers.** Autumn, high: 101 calls at the most, of 147; winter, low: 58 of 105. 162 and 159 programs, as without.

**Not seen.** The feint of the strong ones, an answer that was missed, a real phone.

### 18 · the twelve foes of the workshops: bodies that wind up, strike and run (animation, sockets)

**Weakness.** All twelve stood upright through their blows. A painter lifted an arm by half a hand's breadth, the strongman held his mallet over his head while the blow landed, and buffalo and marten were at the end of their lane one tick after they had been at its start. The tools were skinned to the arm, so no pose could have brought a mallet down.

**Research.** What makes a blow read from above is the line of the whole body: weight back and the far shoulder turned away while it is drawn, then hips low, one foot forward, the back foot planted. The head stays on its target. A tool has to trail the arm at the draw and overtake it at the strike, which takes a joint in the hand. The rules fix the tick of the blow, so the draw is fitted to the cast (full at 84 % of it) and the strike to the 0.06 s after it.

**What changed.** *Animation:* `strikes.ts` gives every move a drawn and a struck shape (bend, turn, lift, reach, step, lean of the tool) and lays them over the old motion: brushes sweep low, mallet and pegs come down on the floor, the master throws both arms out, the potter's six arms open as a wheel, the beetle rears and stamps, the stork stabs. Buffalo and marten now cross the floor in 0.13 s and 0.1 s. Where they stand for the rules did not change. *Sockets:* brush, painter, jester, strongman and keeper have a wrist behind each arm (`pivots.json`), and hand and tool hang on it. Proof first: with Blender 5.3 the unchanged drums came out byte for byte as in git.

**Files.** `src/render/workshops/strikes.ts` (new), `actors.ts`, `motion.ts`, `pivots.json`, `models/paper.glb`, `puppet.glb`, `drum.glb`, `scripts/blender/workshops/paper.py`, `puppet.py`, `drum.py`, `src/render/vfx/crafts/theatre.ts` (the ruts run with the buffalo), `tests/workshop-render.test.ts`, `docs/tower/atelier.md`.

**Seen.** All twelve roles from the camera of the fight and from close by, 45 and 4 ticks before the blow and 2 to 30 after it, in spring high; five of them in winter low or in autumn in the second phase; the elites of brush, stork, beetle and buffalo. Before and after with the same seed, floor and window.

**Numbers.** At most 102 draw calls and 163 programs on high (as before), 59 and 160 on low; 194 and 130 MB on the card. Triangles of the models the same, two more joints in each of five roles. Packs +0.8 kB, +0.4 kB and +0.5 kB. No object is made per frame.

**Not seen.** Jester, fan, potter and the marten have no elite of their own. Frame time was not measured in this round; it is due before the release after round 20.

### 19 · fox: the leap, and the fur under her tails (animation, model)

**Weakness.** She flew like a board. From the crouch to the landing her spine hardly moved, the tails stood up while she climbed, and nothing gave way when she came down. From behind, two bare haunches stood under nine brushes.

**Research.** A fox that hunts mice under the snow leaves the ground as steep as a wave, folds in the air with all four paws under her, turns nose down at the top and lands on her forepaws, and her hind feet come last. Three shapes of the spine say it all: hollow, arched, hollow again. Tails have no will of their own in the air: they lie where the body has just been, down behind while she climbs and up over her while she dives.

**What changed.** *Animation:* `pounce_windup`, `pounce` and `recover` have new poses in the same seconds: hind feet under her, a steep start, an arch at the top, a dive, and a landing that gives way by 12 cm. *Tails:* they follow the path of the leap (behind `savage`), open over her before she lands, and come down in the same moment as the strokes of round 12. The shadows of the maze leap alike. *Model:* twenty locks in three rows fall from the roots of the tails.

**Files.** `scripts/blender/models/fox.py`, `public/assets/{fox.glb,manifest.json}`, `src/render/actors/fox.ts`, and the records for the desktop build (`docs/ue5/*`, `scripts/ue5/native/bind.check.mjs`, `tests/ue5-assets.test.mjs`).

**Seen.** The leap from 4 ticks before it to 40 after it, from the camera of the fight and from close by, in spring high and winter low, all her attacks in the second phase in autumn, her body from six sides, her falls.

**Numbers.** 22,996 triangles (22,756 before, 23,000 allowed), 3 draw calls, 68 bones, file +10 kB. Draw calls and programs of the scene unchanged. Frame time is measured after round 20.

**Not seen.** A shadow in the maze at the moment of its leap from close by.

### 20 · brute: the floor answers its fists (effect)

**Weakness.** The heaviest of the common foes left the ring, the web of cracks and the chips that everybody leaves. Only the model told who had struck.

**Research.** Stone that is pressed down comes up beside it: round a fist in wet clay stands a crown that leans outwards. Solid pieces with faces read as weight where flat marks read as light. The game already has such a thing: the crags of a relic, one draw call for all of them, whose shader takes the colour of its heat as a uniform. A second batch of it needs no new program, and the budget of 156 leaves no room for one.

**What changed.** `slabs.ts`: nine crags lean away from the blow in an arc ahead of the brute, the highest in the middle, stand for a second, glow faintly in their clefts and sink back. From wave 6 on, where a ring runs out, lower ones come up 0.05 s behind its front, so they are never taken for the ring. Small stones jump on the spot during the second half of the windup. Two fists leave two pits with a furrow each, in place of one web. The plain ring and crack of the impact are left out for the brute. No crag comes up within a metre of the ronin.

**Files.** `src/render/vfx/slabs.ts` (new), `growths.ts` (colour of the heat), `scars.ts`, `impacts.ts`, `index.ts`. All of it behind `savage`.

**Seen.** The slam from 6 ticks before it to 50 after, from the camera of the fight and from close by, spring high and winter low; twelve brutes at once and a mixed wave.

**Numbers.** Wave of twelve, with and without, in turns: 126 and 125 draw calls, 1,297,476 triangles, 156 programs both, P50 12.9 and 12.4 ms with, 12.9 and 13.5 ms without (RTX 3060 Ti at 30 % load by others, so these say only that nothing is slower). On the card +0.05 MB.

**Mended after the full tests.** The clefts held a copy of the colour of warnings and would have stayed red for a player who has chosen yellow; they follow it now. The record of the desktop build knows of the new argument in `growths.ts`.

**Not seen.** A brute that strikes on open water in the rain season.

### 21 · giant: his arm is a brush (effect)

**Weakness.** The widest blow of the game went over the whole floor and left it clean. A few pale clouds looked like cotton on the red field.

**Research.** A sweep is read from what it pushes: matter piles up before the front, flies on when the front stops, and lies combed behind it. Effects that follow a time of their own part from the limb as soon as it is stopped, so stroke and furrows take their length from the bearing that the rules give, not from a clock.

**What changed.** `rakes.ts`: his forearm writes one broad stroke of ink with a dry one beside it, both exactly as far as the arm has come. Drops of ink, sheaves of it and chips of stone fly before the hand; the clouds are fewer, larger and thinner. Where the arm ends, four last sheaves fly on. Four fingers comb the stone (`scars.ts`, the nails that were there, now able to run either way). If a sword stops the arm, stroke and furrows end under the hand and splinters of bone fly.

**Files.** `src/render/vfx/rakes.ts` (new), `scars.ts`, `crafts/lines.ts` (a line may follow something else than its time), `index.ts`, `scripts/verify/tower-foes.mjs` (`duel` measures a fight, `--halt` stops a blow). Behind `savage`.

**Seen.** The sweep from 10 ticks before it to 60 after, from the camera of the fight and from close by, spring high and winter low, and stopped after 20 ticks.

**Numbers.** Ten seconds of a fight, high: giant 93 draw calls (P95 101, most 110), 1,216,594 triangles, P50 11.0 and P95 19.8 ms; warden 94, 1,192,892, 9.9; dragon 96, 1,156,590, 9.6; fox 96, 1,191,516, 9.4. Low: giant 58 calls, 488,600 triangles, 7.0 ms, 115 MB. 156 programs. Measured with other programs at work. He is one call and one shadow call like the other lords, which is an 8 by the scale above; the 7.5 had been given for his 76 bones without a measurement.

**Not seen.** The sweep in a rage, where a second one follows at once; on a real parry of the rules, only on a blow stopped by hand.

### 22 · warden: the roof of a lantern (effect)

**Weakness.** In the second phase only his cleave was his own. He came down like a brute, his men rose out of the same white rings as in any wave, and nothing on the ground said that they were his.

**Research.** He is a lantern of stone, and its roof has eight sides. A shape with corners is told from rings at a glance, in any colour and on any ground. First try: the eight sides in one stroke, then in four; the brush runs dry on its way, so half of the sides were missing. What held: eight straight beams, each a stroke of its own, that cross at the corners as in carpentry.

**What changed.** `lanterns.ts`. Landing: the roof with its eight ribs is printed on the floor as wide as the blow was, fire spills through four windows, dust and blocks over the four walls. Two feet and four cracks from corner to corner in place of the common web (`scars.ts`), the plain ring of the impact is left out. Summoning: ink runs from him to each place where somebody rises, and each rises out of a small roof. Barrage: he stands in a roof while he fires. The ink has cooled when the warning is gone.

**Files.** `src/render/vfx/lanterns.ts` (new), `impacts.ts`, `scars.ts`, `slabs.ts` (recipes shared), `crafts/lines.ts` (a hand may ask for more lines), `index.ts`. Behind `savage`.

**Seen.** Leap, summoning and barrage in the second phase, spring high; leap, second leap and summoning in winter low; the first phase in spring. His art of spring and the roar were looked at and left as they are, and so were all blows of the rival in the second phase: each of them has its own shape.

**Numbers.** Ten seconds of a fight in the second phase, high: 94 draw calls (P95 97, most 109), 1,186,117 triangles, 156 programs, 178.9 MB, as before. P50 11.2 ms against 9.9 before, with other programs at work: not told apart from noise.

**Not seen.** His arts of summer, autumn and winter.

### 23 · giant: the hand that seals, the palms that meet (effect)

**Weakness.** His palm is as large as a cart and left the same web of cracks as the fist of a brute. Where both palms met, a flash went off and then there was nothing at all.

**Research.** A hand dipped in ink and laid on paper is the oldest of all signatures. What makes it readable is that it is exactly this hand, so the print has to come from the bones themselves and not from a picture. A dry stroke that is straight and narrow is only a few hairs: on stone nobody sees it, while the wet one is solid. And as long as its light is fresh, ink looks brown; the light has to be gone after a tenth of a second.

**What changed.** `handprints.ts`. The model tells where all twenty joints of either hand are (`GiantAnchors.hands`), and with the blow each bone is printed where it lies. Ink runs on from each fingertip, drops and dust shoot out between the fingers, the stone bursts from each fingertip on. While he lies there the hand hides the print; he lifts it, and there it is, for 6.5 seconds in all. Clap: one broad seam and two beside it out at both ends, and the ink between the palms flies off with them. The plain ring and the web are left out for both.

**Files.** `src/render/vfx/handprints.ts` (new), `src/render/actors/knuckles.ts` (new), `actors/giant.ts`, `contracts.ts`, `GameApp.ts`, `lords/giant.ts` (room for the joints), `scars.ts`, `impacts.ts`, `index.ts`. Behind `savage`.

**Seen.** Clap, palm and second palm in spring high and winter low, up to 170 ticks after the blow. On water there is a splash and no print.

**Numbers.** Ten seconds of a fight, second phase, high: 94 draw calls (P95 100, most 110), 1,247,446 triangles, 156 programs, 178.8 MB. Frame time in turns with the change and without: P50 10.0 and 9.9 ms against 9.9 and 9.6 ms, with the processor at 100 % from other programs. Low: 58 calls, 498,356 triangles, 115 MB.

**Also judged, and left as they are.** Giant: dig, spit, the cage of ribs. Dragon: coil (its body is the ring, and the water stands up round it) and jets. Toad: it has no other blow than its leap.

**Not seen.** His bite (gnaw): he did not choose it in seventy seconds.

### 24 · dragon: the bite leaves its teeth (effect)

**Weakness.** A head as long as a boat shot six metres over the pond, and the water did not notice it. Where the jaws shut there was a flash and one ring. Score of this blow before: 8.

**Research.** A hull is known by the two waves at its bow, which fall off to either side at a steady angle and last longer than the hull needs to pass. A bite is known by its marks: two rows of wedges that point at each other. On dark water ink is not seen, so both are foam, which is light, and white already means "no danger" in this game.

**What changed.** `fangs.ts`. While the head goes forward two bow waves grow with it, sheets of water stand up beside it and drops fly off. At the tick at which the jaws are shut, two bent rows of six teeth are printed in foam, broad at the root and pointed at the tip, the longest in front. They fade to ink and are gone after a second and a half. Follows the mouth of the model and the clock of the foe, so it stands still in a hit-stop. The jaws of light of round 9 stay as they were.

**Files.** `src/render/vfx/fangs.ts` (new), `index.ts`. Behind `savage`.

**Seen.** Bite and second bite in spring high and winter low.

**Numbers.** Measured again in round 26, because the ten seconds taken first held only a roar and the art, no bite. Thirty seconds of the second phase with all six blows in them, high: 95 draw calls (P95 99, most 111) as before, 1,148,692 triangles against 1,147,247, 156 programs, 178.9 MB; P50 8.7 ms, P95 14.1, against 7.1 and 10.6 without it. Low: 60 calls, 485,049 triangles, 115 MB, as before; P50 5.7 ms against 5.0. Other programs kept the processor busy, so these times are one pair each and no proof of a difference or of none.

**Not seen.** A bite over bare stone: there are no bow waves there, and the teeth are written on the stone.

### 25 · warden: the cuts of autumn (effect)

**Weakness.** Arts of all four seasons judged. Spring grows blossoms, summer bamboo, winter ice. Autumn, named after the crimson leaf, had lines of light that went out after a third of a second and left nothing, and the leaves were too small to be seen from the camera of the game. Score of this art before: 7.9. The other three: 8.7 to 9, left alone.

**Research.** A cut that is only light has no weight; a stroke of the brush that stays for a moment after it has both. It has to be dark, because the next figure is already being shown in red while this one fades. Petals, stalks and ice are things of the season standing in the figure; for autumn that can only be leaves, and they are read by their outline, so a few large ones do more than many small ones.

**What changed.** `maples.ts`. Every cut writes one stroke from rim to rim in under a tenth of a second, ink on stone and foam on the pond, which run into each other at the edge of the stone. It is dark after a fifth of a second and gone after one. Leaves two and a half times as large as those of a footstep fly up along every cut and most of them where the cuts cross. A leaf of maple printed at the crossing was tried and taken out: it could not be told from the cuts.

**Files.** `src/render/vfx/maples.ts` (new), `debris.ts` (size of a burst), `index.ts`. Behind `savage`.

**Seen.** All three figures in autumn, high and low.

**Numbers.** Ten seconds of a fight, second phase, autumn, high: 94 draw calls (P95 99, most 116) as before, 1,125,825 triangles against 1,123,577, 156 programs, 182.4 MB as before. P50 in turns 8.5 and 6.7 ms against 11.3 and 7.7 without it. Low: 58 calls, 498,313 triangles, 118.6 MB, P50 5.2 ms.

**Not seen.** The art while the ronin stands at the rim, where cuts are short.

### 26 · giant: the gnaw closes two jaws (effect), and a fault in the measuring

**Weakness.** This blow had never been on film, because he only tries it when the ronin stands within 6.8 m of him. The skull falls eight metres in half a second, and where it landed there were a little dust and a few chips; on the pond, three rings. Score of this blow before: 7.6.

**Research.** His are the jaws of a man: two bows of broad teeth, one inside the other, not the wedges of an animal (round 24). What makes a large thing heavy is what gives way under it, and how long that takes to settle. The print has to stay for as long as the head lies there and can be struck, which is the reward of the blow: 1.45 s.

**What changed.** `jaws.ts`. Two bows of nine and six broad teeth, open towards him, foam on the pond and ink on stone, the lower jaw a twentieth of a second after the upper. On water a crown of 3 m and fifteen sheets stand up round them, on stone eleven sprays of ink, blocks, dust and a crack. Chips of bone in both cases, and the light of a blow.

**Files.** `src/render/vfx/jaws.ts` (new), `index.ts`, `scripts/verify/tower-foes.mjs` (`--stand` for `attacks` and `duel`, `--seconds` for `duel`, which now tells its blows). Behind `savage`.

**Seen.** Gnaw in spring high on stone and on water, winter low on stone.

**Numbers.** Thirty seconds of the second phase with roar, art, palm, gnaw and clap in them, high: 97 draw calls (P95 101, most 110) against 96, 1,209,471 triangles, 156 programs, 178.9 MB, the same as without it; P50 7.5 ms, P95 12.1, against 7.9 and 15.6.

**A fault found.** Until now `duel` always took ten seconds. In the second phase these hold only a roar and an art. The numbers of rounds 21 to 24 taken in that phase therefore say little about the blow that had changed. All five lords have been measured again for thirty seconds of the second phase (calls: half of the frames, 95 % of them, most; triangles: half, most; frame time P50 and P95, with other programs at work):

| Who | Blows in it | Calls | Triangles | ms | MB |
| --- | --- | --- | --- | --- | ---: |
| warden | roar, art, cleave, summon, leap, barrage | 113 / 120 / 121 | 1,233,805 / 1,311,997 | 8.6 / 12.9 | 179.1 |
| rival | roar, art, iai, cut, swarm, reap | 114 / 129 / 133 | 1,250,446 / 1,684,496 | 6.2 / 9.1 | 179.4 |
| dragon | roar, art, breach, coil, bite, jets | 95 / 99 / 111 | 1,148,692 / 1,394,072 | 8.7 / 14.1 | 178.9 |
| giant | roar, art, palm, gnaw, clap | 97 / 101 / 110 | 1,209,471 / 1,327,787 | 7.5 / 12.1 | 178.9 |
| fox | roar, maze, fires, pounce | 100 / 105 / 116 | 1,241,561 / 1,544,493 | 8.2 / 11.9 | 179.6 |
| warden, winter, low | the same as above | 70 / 75 / 76 | 478,645 / 662,755 | 4.6 / 6.8 | 116.9 |
| giant, winter, low | the same as above | 60 / 64 / 73 | 438,416 / 643,229 | 4.6 / 6.5 | 116.6 |

The budget of 1,490,000 triangles is for the mean of a scene and holds. The moments in which rival and fox go beyond it are their mirror images and doubles; for the rival it is the same number with `savage` off. Runs begun again and again leave 96 geometries, 79 textures and 179.1 MB with giant, dragon and warden, the same every time. The bow waves of round 24 made new objects in every frame of a bite; they no longer do.

**Not seen.** The gnaw on ice in winter, and the giant's first phase.

### 27 · all: the first state against the present one

**What was done.** The rules changed (see [Votes](#votes)), so the twenty-six rounds were put before judges who knew nothing of them: 41 pairs, twelve judges, 123 votes.

**What came out.** The loop is not as good as its scores. Lords and workshop foes won clearly. Elites drew. The common foes, which every floor is full of, did not win: alone against one foe most changes please, but in a crowd the same strokes are clutter. Words of the judges: "adds white shards and orange claw fans to an already crowded melee", "red scratch marks beside the swordsman that borrow the colour of danger", "scatters hazy slabs and small shards that muddy the ring". My own pictures had been taken close by and of one foe at a time, so I never saw it.

**Measured** over all sheets, first state to present: light +0.3, −0.1, +0.3, +0.7 % (common, elites, workshops, lords), contrast +0.3, 0, +0.8, +0.7 %, contrast within 17 pixels +0.4, −0.1, +0.9, +1.0 %, edges +1.3, +0.4, +1.0, +2.0 %, nearly black pixels +0.1, 0, −0.1, −0.9 %. No single sheet moved by more than 5 %. So nothing drifted over the whole frame; what judges object to is small and lies in the middle of the fight.

**Cost** in turns on a PC with other work: twenty mixed foes P50 12.5 and 10.7 ms before, 12.1 and 10.3 ms now; 146 (152) and 149 (156) calls; 1,264,884 and 1,264,501 triangles; 180.5 and 180.7 MB. In a first pass the present build took 15 to 28 ms, while another program held the card.

**Files.** `scripts/verify/tower-votes.mjs` (new), `tower-stage.mjs` (new, taken out of `tower-foes.mjs`).

### 28 · common foes: the crowded fight (effect)

**Weakness.** Lost 1–4 against the first state. Four nails with a burning rim on either side are eight orange lines, and four of them at once are a grille over the red of the warnings. Scratches, scorched spots and the furrows of hands glowed red for two seconds beside the swordsman, where nothing could hurt him any more. Soot, spray and torn paper of six foes together hid who struck.

**What changed.** The claw is three strokes of black ink whose edge burns only while they tear: the sword is light, what foes write is ink. Marks of common foes on the ground hardly glow (`SPENT`), for red means danger. `crowd.ts` gives a blow all of its by-work while one or two foes are near the swordsman and a quarter of it from six on.

**Tried and dropped.** Nails whose whole body glowed for the first moment: brown instead of black.

**Votes** against round 27, eleven pairs, nine of them fights on floors 2 to 4, 11 to 13 and 21 to 23: **25 new, 2 old, 6 the same**; low 9–0, middle 9–0, high 4–2, husk 3–0, wisp the same to all. Kept. Worst loss: `high.5433`, a winter night, where black strokes sink into black stone.

**Files.** `src/render/vfx/crowd.ts` (new), `hands.ts`, `slashes.ts`, `scars.ts`, `pounces.ts`, `spits.ts`; `scripts/verify/tower-votes.mjs` (group `fights`, whose moments are those of blows).

### 29 · brute: the blow of two fists (effect)

**Weakness.** Lost 0–3 against the first state. Crags rose round the fists at the very moment the ring of fire ran out from there, so grey-red slabs stood before the ring and before the swordsman, and broken pieces lay about after the danger had gone by. The cracks under the fists were red like the warning.

**What changed.** The fists press ink out of the floor: a blot under each of them and five broad jets ahead, one black star of cracks, a few blocks that fly. All of it lies flat and hardly glows, so the ring is the only thing that stands and the only red. `writer` in `pounces.ts` is the pen that the toad and the brute share.

**Tried and dropped.** Seven jets with the fire of the toad's ink in their seams: orange stripes, not ink.

**Votes**, twelve pairs on new seeds: six against round 28, six against the first state. **36 new, 0 old, 0 the same.** Kept. Worst loss: none.

**Files.** `src/render/vfx/slabs.ts`, `pounces.ts`, `scars.ts`; `tower-votes.mjs` has `--many`.

### 30 · aegis: the seal of the shield (effect) · taken out

**Weakness.** Judged the same as the first state 7 times of 9. The seal on the ground is two thin lines of orange gold, which on autumn stone have the colour of the stone; when its bearer falls, two soft yellow hoops swim through the red warning.

**What was tried.** One: the rim of a bronze drum, a band of ink with 44 teeth of gold, which breaks into twelve pieces when the bearer falls. Two, after the critique of the first vote: one broad stroke of ink with a thread of gold and eight leaves, the same leaf as on his banner, gone in 0.4 s. With both of them gold on the silhouettes of the shielded.

**Votes**, twelve pairs each, nine against round 29 and three against the first state: **24 new, 12 old**, which is two thirds and not more; then **23 new, 13 old**. Taken out. Both times two judges were all for it and one all against it: "hard", "boxes in the fight", "competes with the red wedge" against "thin gold strokes leave the floor open". A judge votes the same way in every pair here, so twelve pairs of one shape are hardly more than three opinions; next time such a shape goes to the vote with other scenes between.

**Kept for the owner.** `artifacts/votes/r30-seal.patch` and `artifacts/votes/owner/khien.jpg`, on this machine only.

### 31 · wisp, warden, giant, fox: thrown fire (effect)

**Weakness.** The wisp was judged the same as in the first state by all three. Its fire is a soft orange blot, and on the orange stone of autumn or among lanterns a soft orange blot is what everything is.

**What changed.** Every bolt of a foe flies in a stroke of ink: a black edge round the hot head, and behind it a tail whose hairs part. The fire itself is a third shorter, so the ink shows. What the swordsman sends back stays without ink, as his light is his own. The fires on the fox's tails and the burning skulls of the giant are the same flame and have it too.

**Votes** against round 29, twelve pairs on new seeds, three each of wisp, warden (barrage), giant (spit) and fox (fires): **36 new, 0 old, 0 the same.** Kept. Worst loss: none.

**Files.** `src/render/vfx/bolts.ts`; `tower-votes.mjs` has the group `fires`.

### 32 · red ends with the danger (effect)

**Weakness.** From the critique: the pink hole of the shade looks like a circle of danger, the crescents behind the umbrella's wheel read as broken horns, the marks of lords glow on after the blow, the open gate burns red while nothing but men comes out.

**Tried together.** The hole of the shade is ink with a rim of bone; the crescents of the wheel are black and gone in 0.27 s; the marks of lords glow as little as those of common foes; the fire behind the gate sinks to old bronze once its breath is out.

**First vote**, thirteen pairs: **16 new, 1 old, 22 the same.** Not enough. Shade 9–0 and umbrella 3–0, but the marks of the lords the same to all but two votes of 24, and the gate 2–1 (`gate.4690`: "one sees where the foes come from" in the red one). Marks and gate taken out (`artifacts/votes/r32-red.patch`). Shade and wheel go to a vote of their own on new seeds, because parts picked out after the count prove nothing.

**Second vote**, ten new pairs (six of the shade, four of the umbrella): **30 new, 0 old, 0 the same.** Both stay. No loss.

**Tests.** The full run begun in round 31 ended with 18 failures in 12 files: 17 ran out of time and one was refused a temporary folder (`EPERM`), while three other programs held the processor at 100 %. The same 12 files alone, with a limit of 90 s: 288 passed, 3 skipped.

### 33 · common foes: who is about to strike (effect)

**Weakness.** In a crowd the red rim of the one who strikes is a pixel wide, and under all of them the ground is red already. On floors under rain or an eclipse dark bodies sink into dark stone.

**What changed.** From the first third of its warning until the blow has fallen, a foe grows pale with heat from the head down and out along the arms, broken by a noise like ash, each kind by its own share (stone hardly, paper half). It shines only where the sun or the moon is weak: in full at a strength of 1.5 and below, not at all from 2.4 on. In the game that is rain and the eclipse; under a clear sky nothing changes.

**First vote** (light at all times, and longer orange traces of the fox's lash), sixteen pairs: **17 new, 21 old, 10 the same.** Lost. New won on dark floors (middle 7–2, high 8–1) and lost on pale ones (husk, toad and brute 0–3 each, low 1–4): "washed out", "tan", against a dark silhouette that is the clearest thing on pale stone. The fox was 0–2–4: judges like the trace that stays, the critic does not. Left as it was.

**Second vote**, seven new pairs of fights under rain and eclipse (`tower-votes.mjs --group dark`): **21 new, 0 old, 0 the same.** Kept. Worst loss: none.

**Files.** `src/render/actors/hides.ts`, `enemyView.ts`, `scripts/ue5/render_source.py` (which also had to be told of the bolts of round 31; the check had been red since then, unseen).

### 34 · mada: the hand from the ground (effect)

**Weakness.** From the critique: drops, a pale ring and two bundles of thin red scratches, and nobody would say that a hand has grasped.

**What changed.** The grasp draws one black hand on the floor: a thumb and four fingers, each a stroke of the brush with a nail of bone, gone in a second and a half. Left and right hands take turns by the ghost that grasps. The scratches are gone, the crown of water is smaller. On open water there is no hand, as ink does not lie there.

**Votes**, seven pairs on new seeds, in the same sheets as the second vote of round 33: **21 new, 0 old, 0 the same.** Kept. Worst loss: none. Judges praise "long dark strikes with bone-white tips that show where the blow landed"; none of the three called it a hand, so the test of the critique is **not** met.

**Files.** `src/render/vfx/ghosts.ts`, `scars.ts`.

### 35 · rival: a body of his own (model, material, motion)

**Weakness.** From the critique: 24 by 47 pixels, black with red speckle, the hat and robe of the swordsman, the same pose through the whole cut. On dark floors he was lost (`rival.3336` of the check after round 32).

**What changed.** His hat is bone, and ink has been poured over its crown and runs out towards the brim; seen from the camera of the Tower the hat is most of him. And the whole of him moves with a cut: he leans away as he draws, is thrown over his front foot as the blade crosses, hangs there and comes up again. Each of the three cuts turns him to its own side. The rules know nothing of it, only the drawing moves, by 0.4 m at most.

**Tried and dropped.** A ring drawn with one turn of the wrist on the hat: with the dot of the crown it was a smiling face.

**Votes**, ten pairs on new seeds: **30 new, 0 old, 0 the same.** Kept. Worst loss: none. They saw the defect "hard to see" 21 times on the old side and never on the new one.

**What the votes do not say.** Several judges wrote "the swordsman" when they meant the rival. So one more fresh agent was asked, over six scenes of each build in mixed order, which of the two men is the foe. Right 12 times of 12, and never "I could confuse them"; but it was surer with the old look (4.8 of 5) than with the new (4.3), and five times of six it noted that the pale hat is like the swordsman's. Next time he is worked on: colder bone, or another outline.

**Files.** `src/render/actors/rival.ts`, `hides.ts`.

### 36 · the swordsman kept free (effect, model) · nothing kept

**Weakness.** From the critique: in a crowd he is lost under toads and claws.

**First try.** Strokes of claws break off where they would cross his hat and his chest (a mask in `arcs.ts` against his place on the screen). In nine scenes of claws and crowds there is next to no difference: when a foe stands on the near side its stroke passes behind him already. Not put to a vote.

**Second try.** A toad, spider, stone brute or warden between him and the camera tears open where he stands, with an edge of ink. In six scenes of just such moments (`tower-votes.mjs --group covered`) the old picture is plainly better: there his cyan shape shines through the body that covers him, and it is the brightest thing in the frame, while through the gap one sees a dark man on a dark toad. Taken out without a vote; a fresh eye is not needed to see a loss of this size (`artifacts/votes/owner/vong-36-che.jpg`, left the old one).

**What was learned.** His cyan shape does the work when a body covers him whole. Where he is half covered only flakes of it remain, and the rest of him is dark on dark. To show the whole shape whenever a large foe stands before him would be the next thing to try, but it is part of his own figure (`actors/shade.ts`), which is not for this loop to change.

**Files.** `scripts/verify/tower-votes.mjs` (the group `covered`). Patches: `artifacts/votes/r36-claws.patch`, `r36-gap.patch`.

### 37 · warden: bamboo of ink (effect)

His art of summer set rows of fresh green stalks, the only green on the pond, over 8 % of the picture, and they stand for more than a second after the lanes are gone. The model keeps its shape. Its colours are made anew by how light they were: what was dark is wet black ink, the brightest twentieth stays as thin grey. It glows a sixth as much (`inkedOver` in `arts.ts`, behind `savage`).

**Votes** (set p18, seeds from 172, three fresh judges): 18 for the ink, 0 for the green, 0 the same. All three say that the green stole the eye and that the black reads as painting. Worst loss: none.

**Cost:** nothing, the same model in the same batch.

New in `tower-votes.mjs`: the group `arts` asks for the art of one season.

### 38 · husk: claws flat in the cone (effect)

The critic measured it: the claws of round 28 stood upright, as tall as the swordsman, covered 29 % of his box with near black, and rose 40 pixels beyond the cone. Now the same three strokes lie 7 cm over the floor, go from the right edge of the cone to its left, and end where it ends (`rake` in `slashes.ts`; radius and half angle come from the telegraph).

**Votes** (set p19, seeds from 201): **24 for the flat claws, 6 for the upright ones, 0 the same.** Crowds 18 to 0. Alone in the open it is a draw of 6 to 6. Worst loss: `husk.8454` and its like, where "the long black strokes leave a high-contrast trace that the cuts inside the fan barely give". In the critic's own picture (`middle.7233`, +0.80 s) the swordsman is free.

### 39 · husk: stronger strokes in the cone (effect) · nothing kept

To mend that draw: strokes that run out beyond both edges, lie farther from the body and stay 0.62 s instead of 0.38. **Votes** (set p20): 3 for it, 0 against, 12 the same. Nobody sees it at the size of the game. Patch: `artifacts/votes/r39-claws.patch`.

### 40 · colour that means danger where there is none (effect) · one of three kept

Three changes that do not touch each other, each in scenes of its own, in the same set p20 as round 39. The set as a whole did not pass (20, 5, 20), so each change was judged by its own scenes:

| Change | New, old, the same | |
| --- | --- | --- |
| shades burn in dusk (`#8f88c4`) instead of hot pink, their bar too | 16, 2, 0 | kept |
| the warden's cleave leaves a dull stroke instead of a red one | 1, 0, 5 | out |
| no red ring round the rival when his swords come home | 0, 3, 3 | out: "shows more plainly who strikes and when" |

Six pairs are fewer than the ten a change should have; 16 of 18 is clear enough. Worst loss: `shade.5141`, the pink eyes of the toad mark it as a foe more clearly. Patch of the two that are out: `artifacts/votes/r40-red.patch`. `palette.ts` is held by the desktop record, so the colour is declared in `render_source.py`.

**What it teaches:** what the critic finds with a ruler, judges often do not see. A change has to be seen at 768 by 432 pixels before it is worth a vote.

### 41 · husk: a large hand over the crowd (model) · nothing kept

The hand he strikes with grew to 2.4 times its size while it was raised, the forearm to 1.3 times, and shrank as the blow fell. First the present build was measured: nine pictures of crowds with a number under everybody's feet, and the question who is about to strike (`--group who` writes down where everybody stands; `artifacts/votes/who.py` and `who-count.py`).

| Who strikes, two judges each | Strikers found | Named wrongly | Pictures all right |
| --- | --- | --- | --- |
| present | 21 of 30 | 10 | 9 of 18 |
| large hand | 25 of 30 | 12 | 9 of 18 |

**Votes** (set p21, seeds from 231 and 251): 9 for it, 0 against, 18 the same. Alone in the open 9, 0, 3; in crowds 0, 0, 15, and it was made for crowds. All judges find the striker by the red cone that starts at its feet, not by its body. Patch: `artifacts/votes/r41-grip.patch`.

**What it teaches:** the sign on the floor tells who strikes. Whatever shall tell it better has to be on the floor.

### 42 · an edge of bone round every warning (effect)

Asked for by the loop of the maps. Red on stone was between 7 L darker and 25 L lighter than the stone beside it, in most seasons less than 10: without its colour the edge was gone. Now an even line of bone runs along the inside of the edge, 5 cm wide, and outside it a brush of ink that swells and thins between 3 and 14 cm (`EDGED` in `telegraphs.ts`, behind `savage`). Where it lands, and the red inside, are as before. In grey the edge now is 26 to 63 L lighter than the floor while a blow is being raised (`artifacts/votes/edge-light.py`; single frames in which half of it lies under effects go down to 19).

**Votes** (set p22, seeds from 281, three fresh judges, 15 pairs): **45 for the edge, 0 against, 0 the same**, crowds and single blows alike. Worst loss: none. One judge notes that swordsman and foes are still hard to pick out on dark floors, with the edge and without it.

**Cost:** a few operations more in a shader that was there; no call, no texture. The Open World and the Arena draw their warnings with the same layer, so they get the edge too; both have to be looked at before the release. Declared in `render_source.py`.

### 43 · who strikes turns to bone where the floor is brown (effect)

First of the third critique. Until now a foe lit up before its blow only when the sky was dark. Now the light of its floor decides: that of the sky times what the season leaves of it (`FLOOR` in `enemyView.ts`: spring 0.75, autumn 0.65, summer 1, snow 1.3). In rain and eclipse it stays straw; by day, where straw looked grey-green, the cloth itself turns to bone (`uBleach` in `hides.ts`). The toad gets as much of it as the others.

**Votes:** a build that did it in every season went first, so that the seasons themselves would say where it belongs (set p24, seeds from 311, 14 pairs): autumn 11 to 1, spring 9 to 3, **summer 0 to 9, winter 0 to 9**. So bone only on brown and mossy floors, and on a second set (p25, seeds from 321, clear sky and red moon, nine pairs): **24 for it, 2 against, 1 the same**; autumn 9, 0, 0; red moon 5, 0, 1; spring 10, 2, 0. Kept.

**Worst loss:** `spring.6963` and `spring.4921` (one judge, low confidence): on the lightest stones of spring dark foes are firmer shapes, and pale ones mix with the swordsman's slashes. Summer and winter are as they were.

**Cost:** one number more for a shader that was there. Patch of the straw version: `artifacts/votes/r43-straw-plain.patch`.

### 44 · mada: two hands out of the floor (motion)

Her clip of the warning always had her hands come up beside him, but 0.3 m too low and no larger than his: from the game's camera there was a red circle and nobody in it. `src/render/actors/surfacing.ts` lifts all but her hair by 0.5 m between 12 and 50 % of the warning, sets her shoulders 0.42 m further apart under the floor, and lets her hands grow to three times their size. Once the blow falls, or is broken off, she is herself again within a fifth of a second; the hand of ink from round 34 takes over there. She turns to bone in every season, for what stands behind her is the red of her circle and not the stone. Where and when she grasps is as it was.

**Votes** (set p26, seeds from 321, five pairs in four seasons): **15 for it, 0 against, 0 the same.** 300 to 730 pixels of bone in the last moment of the warning, where there were none. Worst loss: none.

**Left:** after the blow the judges still cannot part her from the swordsman on grey stone. Her left hand stands a little outside the circle, which only says where she is, not where it hurts.

### 45 · rival: his blades come home as strokes of ink (effect)

When he called his blades back, the red strip went out and nothing said that they had passed. Now each one draws one broad stroke of ink (1.2 m) with an edge of bone in it from where it stood to his hand, as fast as it flies. The edge is gone after 0.55 s, the ink after 0.95 s. New file `src/render/vfx/reaps.ts`, behind `savage`.

**Votes** (the same set, seeds from 331, five pairs in four seasons): **15 for it, 0 against, 0 the same.** Worst loss: none.

**Left:** before the blow the planted blade is still a small pink tuft at the far end of the strip, and the blades he carries are a bundle of twigs over his head.

**Cost of both:** no model, no texture, no program; two strokes a blade in the batch that is drawn anyway.

### 46 · colour that outlasts the danger (effect) · two of three kept

Three parts in scenes of their own, in one set (p27, seeds from 341 and 351, four seasons):

| Change | New, old, the same | |
| --- | --- | --- |
| **a broken shield** lies where it was, as six pieces of its circle: gold on ink, gone within a second. No ring of gold runs outwards any more, for a ring that runs outwards is what the brute's fire does, and that one hurts (`splinter` in `traits.ts`) | 18, 0, 0 | kept |
| **the lash of the fox**: each tail leaves one stroke of ink with an edge of bone, widest where the tip came down, and the furrow in the stone is black at once instead of red for two seconds (`passed` in `reaps.ts`, `whipped` in `scars.ts`) | 11, 1, 0 | kept |
| the pool of red light before the open gate is gone | 0, 0, 12 | out: nobody sees it |

All in all 29, 1, 12. Worst loss: `fox.9008`, low: "colder blue-white streaks that read like the swordsman's light, while A's traces are warmer". What a judge means there are the edges of bone on the wet floor of spring.

Two things were mended by looking before the vote: eleven small straight pieces of the shield read as crumbs, six long bent ones as a circle that broke; and strokes that begin at the fox's feet run into one blot there, so they begin at the tips. Patch of the third part: `artifacts/votes/r46-gate.patch`.

**Cost:** twelve strokes for a shield, two for a tail, in the batch that is drawn anyway.

### 47 · whose circle is it (effect) · nothing kept

First of the fourth critique. From whoever was about to come down in a circle a stroke ran over the floor to the edge of it, thick at his feet and pointed at the circle, ink with an edge of bone; and of the common foes only the two struck last kept their life bar. Ink alone could not be seen on a dark floor at all.

**Votes** (set p28, twelve pairs of crowds with a leap in them, seeds from 362): **0 for it, 6 against, 6 the same** from the one judge who counts; two judges had nearly always chosen the same side and were struck out. With their votes it would be 5, 17, 14, so nobody was asked again. "Stray spears", "hard clutter in a crowded fight". Nobody was helped by the missing bars, and one liked the old ones better. Patch: `artifacts/votes/r47-leashes.patch`.

**What it teaches:** a long straight stroke that has not struck anybody is a weapon to who sees it. In a crowd nothing new may be laid on the floor; what tells the owner would have to be the owner. New in `tower-votes.mjs`: the group `leaps`, crowds in which somebody is about to come down elsewhere.

### 48 · the water ghost's mark as one hand (effect) · nothing kept

Second of the fourth critique. Palm and five curved fingers as strokes that run into one another, with small hooked claws of bone, instead of five separate quills with white tips. Patch: `artifacts/votes/r48-mada.patch`.

**Votes** (in set p29, three pairs, seeds from 372): **1 for it, 5 against, 3 the same.** All five were given for the same thing: the old quills are longer and stay a little longer. From the game's camera nobody takes them for trousers, and nobody saw a hand in the new ones either. Not tried again: whoever goes back to it has to make the mark larger, not better drawn.

### 49 · who comes down leaves a splash (effect) · three of three kept

Third of the fourth critique: toad, spider and the burst of a volatile foe ended in threads, specks and red smoke. Now one flat splash of ink with few long arms, as wide as the circle that warned of it (`splashed` and `waysOut` in `vfx/reaps.ts`): seven arms for the toad, one under each leg of the spider, eight for the burst. Under a body only thick arms that reach beyond the circle are seen, so the toad's are twice as thick and the spider's 1.6 times. The red ring of the burst is gone after 0.22 s instead of 0.4, its smoke is ink, and the cracks they leave in the stone do not glow any more.

**Votes** (set p29, seeds from 372): toad **9, 0, 0**, spider **9, 0, 0**, burst **9, 0, 0**. Worst loss: none.

**Cost:** seven to nine strokes and a blot in the batch that is drawn anyway; a wave of twenty at high quality as before: 149 calls, 1,264,501 triangles, 151 programs (`artifacts/cost50/`).

### 50 · quieter webs (effect) · nothing kept

Fourth of the fourth critique: webs are the brightest thing on a dark floor and hang there for fifteen seconds, and the spider turns red to spin one, which hurts nobody. Tried: 11 spokes instead of 17, rings twice as far apart, threads 1.6 to 1.75 times as thick, and no red on her body while she spins. Patch of the second try: `artifacts/votes/r50-webs.patch`.

| | Web that hangs | While she spins |
| --- | --- | --- |
| first try (set p31, seeds from 401): half the light once it hangs, a third of the dew | 0, 15, 0: "a faint grey dotted net", "washed out" | 13, 0, 2 |
| mended (set p32, seeds from 411): as white as before, no dew | 0, 0, 18: nobody sees a difference | 6, 12, 0: "flushes red, so one sees better who is casting" |

**What it teaches:** what hangs there white is liked white, and grey on stone is dirt. Number and thickness of fine threads cannot be seen from the game's camera. Her red while she spins helps to see who is at work, so red is not only for what hurts. The two votes on that part contradict each other (13 to 0, then 6 to 12), which means it is not worth a third. New in `tower-votes.mjs`: the group `webs`.

### 51 · warden: one black crescent (effect)

Fifth of the fourth critique. His cleave was a comb of glossy orange and brown lines in the air along the rim of the red sector, and a red furrow lay in the stone for a second after it. Now one broad crescent of ink on the floor through the whole sector, thin at both ends and fullest a little after the middle, with its back on a white edge of bone where the point of the blade went (`cleave` in `vfx/reaps.ts`; `swells` in `vfx/crafts/lines.ts` lets a stroke round a middle be a crescent). The furrow under it is narrow and dark, the red sparks along it are gone; dust, chips and water stay.

Mended by looking before the vote: of one width and without a shared rim it was a puddle of shadow with a white line beside it.

**Votes** (set p33, nine pairs, seeds from 431, all four seasons): **27, 0, 0**, most of them sure. "Decided and clear"; of the old one "looks harsh, and its red leftover line stays like a warning", "foreign". Worst loss: none.

**Cost:** two strokes in the batch that is drawn anyway instead of two arcs.

### 52 · brute: black before his blow (model)

The only vote lost against the first state after round 49. Before a blow the stones of his body lit up to a pale beige on dark floors, like all foes do since round 46, but he is the one whose shape is made of black boulders. Now he keeps his stone (`kindles: 0` for the brute in `actors/enemyView.ts`); the red seams and the circle on the ground still tell.

**Votes.** First (set p34, nine pairs, seeds from 441): 15, 0, 12. The twelve were four pairs in summer and winter, where he never lit up, so nothing had changed there. Second (set p35, nine new pairs, seeds from 451, chosen by season before any vote: spring and autumn): **26, 1, 0.** "A dark, firm shape", "a washed-out grey ghost". Worst loss: `brute.9099`, where the judge described the black body as the better one and then wrote down the other letter.

**Cost:** none, one light less.

### 53 · giant: a sweep as one stroke of a brush (effect)

Second of the fifth critique. While his arm swept the red field away there was no stroke: streaks of light, grey puffs and specks on bare stone. Now a stroke of ink follows the palm over the field, drawn above the red so that it wipes the warning away as it goes (`vfx/rakes.ts`, the batch `kit.spent`, `ORDER.spent`); it splits into the grain of the brush and dries out towards its tail, and three thin lines of bone run where the tips of the fingers go. A sixth of the smoke, no specks. While he winds up the next blow the ink lies under the new red, or it would hide the warning.

**Votes.** First (set p36, eleven pairs): 11, 22, 0. It was one solid patch of an even black: "a flat cut-out", "a decal", "a dead shape". The same blow as a split stroke that follows the hand (set p37, four pairs, seeds from 461): **12, 0, 0.** Worst loss: none.

**What it teaches:** a large black shape needs the grain of a brush, a dry tail and a way it went. The bright lines of the old sweep showed the way and stay.

**Cost:** one draw call while the ink lies there, the program is shared with the other strokes: 151 as before.

### 54 · what burns at rest is old bronze (effect) · fox kept, gate not

Fourth of the fifth critique: red is strongest when nobody strikes. Tried on both: bronze (`REST_COLOR`) while nothing comes, vermilion from the warning to the blow.

| | Votes |
| --- | --- |
| gate (set p37, four pairs) | 4, 8, 0: "the red mouth shows where they come from"; taken out, patch `artifacts/votes/r54-gate-bronze.patch` |
| fox, lash and pounce (set p37, four pairs) | 6, 0, 6: all six at the lash, where she rests within the sheet; at the pounce nothing differs |
| fox, lash and the rest after it (set p38, five new pairs, seeds from 481, new group `rests`) | **14, 0, 1** |

She burns red from the first moment of a warning until 15 % of the blow are over, and all through her maze. The fox of the open world stays as she was.

**Cost:** none.

### 55 · shade: black, with a mask of bone (model and effect)

Third of the fifth critique: a shade looked like any husk with lilac seams. Now whatever it copies is black through and through but for what is bone on it, which is as pale as a mask; below the knees it is torn into tongues and smoke stays there instead of legs (`SHADE` in `actors/hides.ts`, `TRAIN` in `vfx/traits.ts`). Its bar and the edge where it dissolves are bone instead of lilac, and it sheds no cinders.

Mended by looking before the vote: the threads of light that the ink of the rival has looked like scratches on black, a quarter of them is left.

**Votes** (set p38, six pairs, three kinds of body, seeds from 481): **18, 0, 0.** "A decided ink-black figure with bone touches", "one clear shape, the other a busy mottle of orange, green and lilac". Worst loss: none. Two judges add that on a brown floor in autumn the black giant lies darker on the ground than the old one.

**Cost:** none on the card's side: a wave of twenty at high quality 149 calls (P95 156), 1,264,501 triangles, 151 programs, as after round 50 (`artifacts/cost55/`).

### 56 · dragon: the body follows the head into the water (motion)

Sixth of the fifth critique. After a leap the rules keep his head still under the water for half a second and more, and since the body lies where the head has been, it stood in the air like a post until he swam on. Now it goes on behind the head and winds itself up in a ring below the surface (`POUR` in `actors/dragon.ts`), fast at first and then slower, and the tail throws up water of its own where it goes in (`TAIL` in `vfx/dragon.ts`).

**Votes.** First (set p40, seeds from 531): the body went under before the leap as well, and after it twice as fast. All three judges took the old one in all four pairs: "the foe has all but vanished", "one cannot tell where it is". Mended: before a leap he stays as he lies, and after it he goes in at less than half the speed. Second (set p41, four new pairs, seeds from 551, eight moments 0.1 s apart from +0.57 to +1.40 s, new group `plunges`, because what stands still looks right in a single picture): **12, 0, 0.** "The swordsman and the ring read clearly". Worst loss: none.

**What it teaches:** a foe that is hidden still has to be seen somewhere. And motion is only judged by moments close together.

### 57 · the red moon, and ink on snow (effect)

First and second of the sixth critique.

- Under the red moon in summer and winter nobody lit up before a blow, because the light there counted as strong. It is so red that stone looks as dark under it as autumn's: 0.85 of it counts now (`REDDENED` in `actors/enemyView.ts`).
- The giant's stroke was raspberry in winter: all strokes of ink are a fifth thinner on snow, and the red came through this one. It has all of its ink now (`kit.spent` has a snow of its own, and it is none).

Tried and taken out: his ink gives way at once to the warning of his next blow. All three judges missed the trace (set p40).

**Votes.** Set p40 (seeds from 531) does not count: every judge happened to find what he liked on one side ten times of eleven, and the counting tool throws such judges out. By their reasons the pale strikers and the ink on snow were liked by all three. Judged anew with other scenes (set p41, seeds from 541 and 551): **red moon 12, 0, 0; ink on snow 8, 0, 1.** Worst loss: none.

**Cost:** none.

### 58 · the kiln: what flies out of the beetle burns (effect)

Fourth of the sixth critique: six flat red rings with a white square on each, like icons of a menu, that did not say which way they fly. They are burning sherds now, drawn in the one batch of burning bolts with the wisp's fire (`SHERD` in `vfx/bolts.ts`): black rim, hot core, a tail that points back to the beetle. The signs (`workshops/signs.ts`) leave out their rings. The potter throws the same ones. Where they fly, how fast and how wide they hit is the rules' and unchanged.

**Votes.** Set p42, seven pairs, all seasons, seeds from 571: **21, 0, 0.** "Flat tags with rings like interface icons". Worst loss: none. A first draft with a radius of 0.3 m instead of 0.25 was left: near the beetle the six ran into one lump.

### 59 · the theatre: the jester's blow has weight (effect)

Fifth of the sixth critique: three thin strings and a small blot, and the blot lay black on a black plate. One pull of a broad brush from his hands to the plate, and the splash of round 49 under it, whose arms reach over the rim of the plate onto the boards.

**Votes.** Set p42, five pairs, seeds from 575: **15, 0, 0.** "In A the blow barely leaves a trace." Worst loss: none. On snow it is weaker than elsewhere, for the boards are in patches there.

**Cost of both:** not measured yet. They are drawn in batches that were there before.

### 60 · the theatre: the calf's way is free of ink, and red (effect)

What was left of the second point of the sixth critique. The calf of a strong buffalo comes after it on a narrower way, and the ink of the first run lay all over that way: plum instead of red. If a calf follows, the first run leaves its ink to both sides of that way and none on it (`run` in `vfx/crafts/theatre.ts`, which learns from the workshop's state whether one comes), and once the calf is all that still comes, its way has a fuller red (`puppetCharge` in `workshops/signs.ts`, behind `savage`).

**Votes.** Set p43, twelve pairs, all seasons, seeds from 591 and 601: **36, 0, 0.** "B's lanes go mauve and leave less of a stroke." Worst loss: none. **Cost:** not measured yet; one stroke less and no new batch.

## Check against the first state after round 60

Ten pairs, seeds from 621, the first of each scene by name: fights on low, middle and high floors, the red moon in summer, umbrella, dragon, the giant's sweep, beetle, buffalo, jester (set p44): **26 for the present, 4 for the first state, 0 the same.** One scene type loses: the dragon, 1 to 2. Both judges name +1.38 s: in the first state "one sees who struck", now there is "only a small tail". That is round 56, which won 12 to 0 when eight moments lay close together and loses where only the last one shows him. Round 61 tries a slower pour that leaves a good piece of him above the water. The other two: `moon-pale.2965` and `low.1617`, one judge each.

**Drift** over 48 scenes: light −1.8 to +1.3 % (mean 0.0), contrast −0.7 to +2.6 % (mean +0.8), near black 0.0 points.

## Check against the first state after round 55

Ten pairs, seeds from 501, the first of each scene by name: fights on low, middle and high floors, shade, burst, the giant's sweep, fox, rival, water ghost, brute (set p39): **30 for the present, 0 for the first state, 0 the same.** The brute, lost once after round 49, won all three. The first state has pull request 374 (the light on whoever is played) in it as well, build `dist374`.

**Drift** over 40 scenes: light −1.3 to +1.6 % (mean 0.0), contrast −2.7 to +3.2 % (mean +0.8), near black −0.1 to +0.2 points. After round 49 it was +1.0 and +1.3: rounds 51 to 55 took the light away again.

## Check against the first state after round 49

Ten pairs, seeds from 381, the first of each scene by name: fights on low, middle and high floors, shield, burst, brute, gate, dragon, fox, warden (set p30): **29 for the present, 1 for the first state, 0 the same.** The one loss is `brute.8225` (low): his body in the first state is "a darker and more solid ink shape", now it is paler while he strikes. The first state has been built anew with what the loop of the players' effects has released since (pull request 373), so only these foes differ.

**Drift** over 51 scenes: light −1.3 to +3.3 % (mean +1.0), contrast −2.5 to +3.7 % (mean +1.3), near black −0.4 to +0.1 points. Inside the limits (mean 1.5), but after round 42 it was +0.2 and +0.4: the edge of bone round the warnings and the bone in the strokes add up. What comes next should rather take light away than add it.

## Check against the first state after round 42

Nine pairs with new seeds (from 291), fights on low, middle and high floors (set p23): **27 for the present, 0 for the first state, 0 the same.** Mean light +0.21, contrast +0.43, share of near black +0.02: no drift.

## Check against the first state after round 37

Nine pairs with new seeds (from 181), the first of each scene by name, mixed into set p18: **26 for the present, 1 for the first state, 0 the same.** The one loss is `high.1082` (judge 1, low confidence): a toad of ink with red eyes stands out well on grey stone, and the claws at +2.73 s are noise. Round 38 is about those claws.

## Check against the first state after round 32

New seeds, 44 pairs, nine fresh judges: **103 new, 2 old, 27 the same** of 132 votes. Each of the three sets passes by itself. Lost votes: `rival.3336` ("A's red foe stands out against the dark floor, B's near black foe sinks into it") and `fox.8291` ("vermilion lines on the floor at +1.33 s that look like leftover danger"). Both are in the queue.

**Drift**, whole pictures, 44 scenes: light −2.1 to +2.2 % (mean 0.0), contrast −2.6 to +2.5 % (mean 0.0), share of near black −0.2 to +0.3 points. Nothing has crept darker or harsher. `scripts/verify/tower-drift.py` holds these numbers as limits and fails at a big change or at small ones that all go one way; tried on pictures made 3 % darker, it fails.

**Cost**, in turns with the first state (high, pond 13, other programs at work, so milliseconds are rough): 20 mixed foes P50 12.1 and 13.9 ms before, 12.6 and 10.7 now; draw calls 146 before, 149 now (P95 152 and 156), the same as in round 27; 151 programs and 95 textures on both sides; triangles the same to 400. Memory on the card was not taken this time.
