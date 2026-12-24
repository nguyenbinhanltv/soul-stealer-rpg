# Rebuild plan: characters, weapons, rigs, animation, effects

Written on 23 December 2026. The first part is under way: the ronin himself and his nine flying weapons are live since 24 December, his other effects follow. *State* below tells what has happened; everything after it is the plan as it was first written.

The rules of the game stay as they are. What changes is everything that is seen of the ronin and his blades, later of the enemies and the bosses, made with the workflows of [AAA Studio](https://github.com/nguyenbinhanltv/aaa-studio) and reviewed there.

## Decisions

| Question | Decided on 23 December 2026 |
|---|---|
| Which ronin? | **A**, close to today: wide straw hat, short jacket, wide trousers, straw sandals |
| What first? | The ronin alone. Enemies and bosses wait, and their sheets are only a first draft |
| Where do the meshes come from? | Blender scripts, as now: free, repeatable, no upload. A base from Tripo stays the way out if gate 2 disappoints; every run of it costs credits and is asked for |
| How often to approve? | At the gates below, not at every step of the studio's workflows |

## State, 2026-12-24

- **Gate 1 passed.** The ronin comes first, in version A. Enemies and bosses wait until they are asked for.
- **Three ways to build the figure were tried** in the studio's Character workshop: Tripo, Meshy, and Blender scripts. The Tripo figure was chosen. The row about meshes below is the plan as first written; for the ronin a Tripo base is now the way.
- **Texture of the chosen figure:** split into parts, unwrapped and painted by Tripo at 4096 x 4096 in four groups (hair, head, upper body, lower body), from eight reference pictures drawn over the wire guides. Hair, face, hands and feet are clean on all sides.
- **Repaired after the texture run:** the bare chest inside the collar had come out as dark cloth, because the reference picture of the jacket showed it so. A corrected drawing was baked onto the faces of throat and chest alone, and the throat fades into the neck's own colour. No further Tripo run was needed.
- **Proportions approved** on 2026-12-24.
- **Rigged without a paid run.** The 54 standard bones were placed by a local Blender script on joints measured from the mesh, and the studio's own tools moved the body weights over from its donor. 17 chains (51 bones) sway: the pony tail, the front locks on each side, and 14 around the slit skirt. The skirt hangs from the thighs, not the hips, because it lies on wide trousers: hung from the hips it sank into a lifted leg.
- **Checked in poses:** standing, guard with a closed fist, running, sitting. Up to a running stride at most 2 % of the skirt goes under the trousers. Sitting is the weak pose (13 % in front); the game has no such move.
- **Expressions made without a paid run.** 26 face shapes (eyes, mouth, brows) were shaped by a local Blender script and put on the body by the studio's own tools, with no warnings. They are smaller than the studio's usual anime shapes, so the face stays a stern grown man's. Closed lids hide the eyeball from the front and from 35 degrees to each side. The eyes turn 12 degrees outward and 8 inward, up and down. The review VRM is 22.2 MB.
- **Neck joined, without a paid run.** The head and the body each brought a raw-cut piece of neck. The two overlapped, and because the head's piece followed the head bone alone, turning the head tore them apart. The body's stump was cut at 1.41 m and laid onto the surface of the head's neck, the ragged edge was tucked inside, and the skin now passes from chest to neck to head bone by one rule for both meshes. The collar follows the chest alone; its rim at the nape, cut 12 mm too low, was raised and closed; the skin and the rim were repainted there. Checked standing, turning 48 degrees, looking up and down, tilting with the mouth open, arms up and on guard. No face shape changed. The figure is now 76,116 triangles. The repair sits on top of the expressions: making the rig or the expressions again from an earlier step loses it, and it must then be run again.
- **Gear made without a paid run.** Hat, sword, scabbard, scarf, sash end and tassels were built by a local Blender script from the approved sheets: 8,507 triangles, one texture of 2048 x 2048. The straw and the cloth were drawn by Codex. It refused to draw the sword and the scabbard, so steel, cord, lacquer and bronze were painted by script. The hat (0.685 m across), the sword and the scabbard each have a bone of their own for the clips to move. The two scarf ends, the sash end and the tassels sway on 4 new chains, with 9 new colliders for the back and the wide trousers. The scabbard is longer than in the turnaround, because the blade has to fit into it. The figure is now 84,623 triangles and the review VRM 29.3 MB; body, face and face shapes are unchanged to the last number.
- **Gear checked** in the studio and in the VRM library: standing, walking, running, turning, stopping short, a slash, a crouch. The turn of the scarf stays clear of the jacket in seven stances. In a slash and in a crouch a few points of the scarf ends dip 16 to 28 mm into the back. As in the concept, the brim hides his eyes when he is seen at eye level or from above; the whole face shows only from below. Like the neck, the gear is lost if the rig or the expressions are made again from an earlier step.
- **Fifteen clips made anew** in code (`scripts/ronin`), and played on the figure in the workshop. Against the clips he had before: no more jumps of 340 to 515 degrees of twist in one frame (they were in ten of fifteen clips, about half a turn of a forearm), no standing still inside a cut, and the point of the sword is fastest in the frame that hits. A foot on the ground stays within 1 mm a frame while he runs. Wrists bend 62 degrees at most, in the third cut.
- **Finished in the workshop.** All fifteen clips are in its Test run step, where any character of the project can play them, and the ronin stands at *Finished*. Exporting him as a VRM still needs the name of an author, which only the owner can give.
- **Nine flying weapons made anew** by Blender scripts, with a design of their own: [flying-blades-plan.md](flying-blades-plan.md). It takes the place of what the tables below say about the blades. *Lôi Thương* became *Kinh Lôi*, a straight sword.
- **Jacket repaired.** The trousers came through the front of the jacket in every clip, up to 84 cm² in the fall. Now it is 4 cm² at worst, in the dash, and next to nothing elsewhere.
- **Reduced and built into the game:** 33,428 triangles, 14 draw calls, 2.4 MB, one picture of 2048 x 2048 that is graded for the game's camera (brighter straw, stronger crimson). The browser check plays at 60 frames a second in every scene, with 156 draw calls of 400.
- **Faults known.** (1) There are no teeth or tongue, so an open mouth is plain dark brown. (2) Looking fully down shows a dark strip at the top of the eye, because only the visible part of the eyeball is painted. (3) In the studio, the gaze buttons Up and Down on the Expressions screen are the wrong way round; the VRM itself is right, which was checked against the VRM library. (4) Arms raised high pass through the brim of the hat. (5) In the rest pose the hand is open and the sword lies under the palm; every clip has to close the fist.
- **Two things differ between workshop and game.** The hat falls off and the scabbard sinks beside him only in the game, because VRM animations move human bones alone. And the workshop shows the full figure of 85,000 triangles.

## Concepts

Drawn by Codex on 23 December 2026; the briefs are in [concepts/prompts](concepts/prompts). `common.txt` was part of every one, `common-sheets.txt` of the three working sheets of the ronin.

| Sheet | Shows |
|---|---|
| [key](concepts/key.jpg) | Look target from the game's camera |
| [ronin-a](concepts/ronin-a.jpg) | The hero. [ronin-b](concepts/ronin-b.jpg) was the other option |
| [ronin-turnaround](concepts/ronin-turnaround.jpg), [ronin-head](concepts/ronin-head.jpg), [ronin-gear](concepts/ronin-gear.jpg) | Working sheets of the ronin: three sides, head, gear. Approved at gate 1 on 2026-12-23 |
| [husk](concepts/husk.jpg), [wisp](concepts/wisp.jpg), [kasa](concepts/kasa.jpg), [brute](concepts/brute.jpg) | Enemies |
| [warden](concepts/warden.jpg), [tam-ma](concepts/tam-ma.jpg) | Bosses |
| [weapons](concepts/weapons.jpg) | Sword, scabbard, three families of blades in three tiers |
| [motion](concepts/motion.jpg) | Eight key poses |
| [vfx](concepts/vfx.jpg) | Six effects |

What ties them together:

- Ornament from the bronze drums of Đông Sơn: rings, sawteeth, birds with long bills, a star. It replaces the made-up signs on today's blades.
- Cyan is the hero and the souls. Vermilion is danger. Everything else is indigo, ink, bronze, wet stone, straw and bone.
- Every shape has to read from above: hat, scarf and wide trousers for him, a mantle of reeds for the husk, a round canopy, a block of stone, a roof with a flame.

Three sheets were drawn with option B before the choice was made. What counts:

| Sheet | Not valid | What counts |
|---|---|---|
| key, motion, vfx | His clothes, shoulder guard and the ring on his back | ronin-a. Poses, camera, light and the shapes of the effects stand |
| key, vfx | All flying blades look alike | The three families in weapons |
| tam-ma | It mirrors option B, and hair grows through the hat | To be drawn again from ronin-a, when its turn comes |

## The ronin in numbers

Read off the turnaround and scaled so that the crown of his head stays where it is today, at 1.72 m. The widths of the three views agree to a centimetre at every height but where scarf and scabbard hang.

| Part | Height above ground | Width, depth |
|---|---|---|
| Bronze boss of the hat | 1.78 m | |
| Brim | 1.59 m | 0.68 m across |
| Chin | 1.50 m | |
| Shoulders | 1.37 m | 0.48 m, 0.26 m |
| Waist, middle of the sash | 1.10 m | 0.26 m |
| Hem of the jacket | 0.78 m | 0.47 m, 0.35 m |
| Hem of the trousers | 0.27 m | 0.61 m, 0.38 m |
| Ankle wraps | 0.27 to 0.10 m | 0.08 m |

- The hat is 19 % narrower than today's 0.84 m. From the game's camera the hat is most of what one sees of him, so the grey model is shown with both widths.
- It was widened by measure from 0.32 to 0.38 of his height, because the drawing had come out narrower than the concept.
- Scabbard: an open mouth, as in the gear sheet. The turnaround closes it with a cap.
- Scarf: two ends that reach the middle of the thigh, as in the turnaround. The gear sheet draws it too short.
- Hat: the flat cone of the turnaround, not the deeper one of the head sheet. A thin line of cyan under the brim, as in the concept.

## Limits that hold

The simulation knows clip lengths, sockets and names, so the new files have to fit the old [contract](../scripts/assets/contract.json):

- All 66 clips keep their names and lengths. Hits land on the same tick.
- The sockets of hat, scarf, hands, sheath, back, chest and blade stay. New: chains for the sash end, the tassels and the hem of the jacket. The wide trousers keep the four `skirt_*` bones and gain a second joint each.
- Blades keep `blade_<family>_<tier>` with `base` and `tip`.

| Model | Triangles now | Budget | At once | Texture |
|---|---|---|---|---|
| ronin | 23 868 | 35 000 | 1 | 2K |
| Tâm Ma | the ronin's | + 3 000 | 1 | the ronin's, ink material |
| nine blades | 13 999 | 18 000 | 6, and 6 for Tâm Ma | 1K, shared |
| husk | 4 964 | 7 000, far 2 500 | 20 | 1K |
| wisp | 3 444 | 6 000 | 9 | 1K |
| kasa | 4 499 | 6 000 | 7 | 1K |
| brute | 8 520 | 12 000 | 6 | 1K |
| warden | 23 820 | 40 000 | 1 | 2K |

- All models together: 13.5 MB now, 20 MB at most, textures included.
- A frame: at least 50 frames a second at 1600 × 900 on an Apple M1, in a storm and against both bosses as well. It measures 53 to 58 now. At most 400 draw calls.

## How each part is made

**Studio.** The project "Hồn Kiếm" in the studio holds data only: it shows models and clips, but not the effects workspace. That needs a package, `projects/hon-kiem/`, in the studio. This repository stays the source. `scripts/studio/sync.mjs` copies GLB files, clip marks and effects into the package, and nothing is edited over there. The studio runs three.js 0.180 and the game 0.188, so every effect is judged in the game last.

**Models.** One turnaround per figure first: front, side, back in one scale. Then a grey model against it, then UVs, painted textures, baked shade. `stylize()` learns to read a texture and a light ramp; vertex colours stay for masks. Skill: `aaa-character-3d`.

**Rig.** The same skeleton with those chains added. Sash, tassels, jacket hem and scarf follow springs in the game, because baked cloth cannot answer a dash in the middle of a slash. Legs and trousers are what they collide with.

**Animation.** Key poses from the sheet, blocked, then refined. Weight, feet, arc of the blade and loops are measured with the studio's tools (`sample-glb`, `check-motion`, `gait`, `stroke`) and looked at from the game's camera. Skill: `aaa-combat-animation`.

**Effects.** Hard-edged drawn shapes with two or three steps of brightness and tapering ends instead of soft glow. Each is a function of time that can be stopped and played backwards, painted over a real pose first, then rebuilt from meshes and shaders. Souls take the shape of the drum's birds. Skill: `aaa-combat-vfx`.

## Stages and gates

| Stage | Contents | Gate: what there is to approve |
|---|---|---|
| 0 | Package in the studio, sync script, today's models as a baseline, new budgets in the contract | none |
| 1 | Turnaround, head and gear of the ronin | 1. The sheets |
| 2 | Ronin: grey model, then textures and light | 2. Grey model 3. Finished model |
| 3 | Ronin: rig, sash and scarf, four clips (`idle`, `run`, `slash_1`, `dash`) | 4. Rig and clips, as a film |
| 4 | Three effects (slash, impact, devouring a soul), all of it in the game behind `?look=new` | 5. The pilot, playable: go on, change or stop |
| 5 | Ronin's other eleven clips, sword, nine blades, his remaining effects | 6. The ronin complete. **The first part ends here and can go live by itself** |
| 6, later | Turnarounds, then husk, wisp, kasa, brute with 33 clips | 7. The enemies together in a wave |
| 7, later | Warden with 18 clips and his three arts, Tâm Ma | 8. The boss fight |
| 8, later | Effects of enemies, bosses and world; the stone platform as a bronze drum, as in the look target | none, shown with 9 |
| 9, later | Old files out, tests, speed, dispose check, docs | 9. Release |

The pilot comes first because it answers the open questions with one figure: whether the look holds at the distance of the camera, what a texture costs, and whether the cloth behaves. Until gate 6 the live game keeps the old ronin.

Each figure is done when it passes `pnpm assets:check`, the tests, the browser check and a look at it beside its concept from the game's camera.

## Effects

| Group | Effects | Files |
|---|---|---|
| Pilot | slash, impact, devouring a soul | `swings`, `slashes`, `arcs`, `impacts`, `sparks`, `souls` |
| Blades, stage 5 | trails, volley, recall and cleave, wheel, crescent | `trail`, `trails`, `ribbons`, `wheel`, `crescents` |
| Body, stage 5 | dash, still water, wounds, fervor in the katana | `flourishes`, `afterimages`, `stillness` |
| Enemies, later | warnings, bolts, charge, shockwaves, traits | `telegraphs`, `bolts`, `rushes`, `shockwaves`, `traits` |
| Bosses, later | the three arts, ink of Tâm Ma | `arts`, `growths`, `rivalry` |
| World, later | lotuses, omens, season change | `lotuses`, `lightning`, `beacon`, `passage` |

Warnings are restyled last and least. They are rules of the game, and players have to read them before they admire them.

## Effort

The last nine features of this project took 13 to 33 minutes each, tests included. Measured in rounds of that kind: stages 0 and 1 two rounds, 2 to 4 eight to ten, 5 four to six. That is 14 to 18 rounds for the ronin, so roughly 4 to 8 hours of work, without the time spent waiting at the gates. The later stages were guessed at 12 to 17 rounds more. The figure for the models is the least certain, because painted textures are new here.

## Risks

| Risk | Answer |
|---|---|
| A model built by script falls short of the drawing | Gate 2 shows it early. For the ronin and the warden a Tripo base is the way out |
| Fine ornament turns to noise from 14 m away | Three wide bands per surface, no more; judged in the game, not in close-up |
| Twenty husks with textures and springs slow the phone down | Springs for the ronin, Tâm Ma and the warden only; a second, coarser husk |
| Two versions of three.js | The game has the last word |
| The studio's repository is public and has rules of its own | The package goes in as a pull request that its owner merges, or stays on this machine |
