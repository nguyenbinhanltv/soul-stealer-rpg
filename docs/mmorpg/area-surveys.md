# Area surveys: Hồn Kiếm against MMORPG standards (working notes)

> **Ghi chú sau PR 234** · [Kế hoạch trên `74ad9a4`](tarae-plan.md) đối chiếu lại 12 mảng và tách khuyến nghị có nguồn khỏi mục tiêu thử của dự án. Các mục Standards, Acceptance và Not provable bên dưới là tư liệu ở mốc cũ. Chỉ dùng ngưỡng được kế hoạch giữ lại với đúng phạm vi đo.

Machine-written notes behind [tarae-master-prompt.md](tarae-master-prompt.md). Read at commit `ac2364c`, 28/12/2026. Section 2 holds the refutation pass that finished; the other pass was stopped, so what it covers is unchecked.

## 1. Art identity of the original project

Hồn Kiếm is an ink-and-soul-light sword tale in a flooded stone garden, seen from one high fixed camera. Old stone, black water, warm lanterns and one season's trees make a calm, matte, painted stage. Only two things may shout on it: cold cyan (the player and the souls he devours) and hot vermilion (danger). Everything else belongs to the season. Force is written with a brush: dark ink outside, light in the core, dry split ends that wear away and never fade like smoke. Blood does not exist; ink flies, the body burns away in cyan and its soul comes free. Ornament comes only from Đông Sơn bronze drums: many-pointed star, rings, sawteeth, long-billed Lạc birds. The interface is ivory words on ink shade, a serif for names, hairlines, lozenges and blade-cut ends, with no boxes. An MMORPG standard may add states, timers, sorting and feedback, but it must use this same vocabulary. The open world already shares the pond's PostPipeline, season palettes, camera shots, ground telegraph shader, fonts and CSS tokens. Most drift below is therefore fixed by reusing pond modules, not by inventing art. Limits of this evidence: I found no open world screenshot in docs/images, so every world_drift entry comes from reading code (fog figures are computed, the Võ phu colours are averages sampled from its texture). Confirm each one on a live capture before work starts.

### Rules

- Two colours carry meaning and are never decoration. Cyan is the player and souls. Vermilion is danger and enemy eyes. The season owns the rest. — SOUL_COLOR #5ff0ff, SLASH_COLOR #e8fbff, HOSTILE_COLOR #ff3a1f. setWarning() swaps danger to #ffe11f everywhere at once. Concept sheets say #6fe3ff and #ff4a26; the code values win. (src/render/palette.ts (SOUL_COLOR, HOSTILE_COLOR, setWarning); docs/concepts/prompts/common.txt; docs/ARCHITECTURE.md Look)
- Each blade family has one light of its own. The player's weapons never give off red or orange light. Gold is only for the last tier. — FAMILY_COLORS slash #dcecff, pierce #5b9bff (violet edge #8a6bff), crush #2fd08c. GOLD #ffb52e. TIER_GLOW for tiers 1 to 5: 1.6, 2.4, 3.2, 4.2, 5.5. Blessings run cold, from jade #5cf0c0 to violet #d08cff. (src/render/palette.ts; src/render/vfx/strokes.ts VIOLET; docs/concepts/prompts/swords-common.txt)
- Lit surfaces are matte and capped. Every lit material goes through stylize(). Only emissive materials and effect shaders can glow. — LIT_LIMIT 0.96. stylize() defaults: rim 0.5, lamp 1, detail 0. Stage stone uses rim 0.3 and detail 0.75, with snow and wet edges on. (src/render/stylized.ts (LIT_LIMIT, stylize); src/render/world/diorama.ts SURFACES)
- Bloom is selective and rare. — The prefilter keeps max(c - 1, 0), over 6 mips, strength 0.8. Effect light is clamped to 5. Measured in the middle of pond screenshots: 0.7 to 1.6 % of pixels above 0.7 luma in ordinary play, 5.4 % in One Flash, 13.8 % at a parry peak. The reference video behaves the same: 0.7 to 1.8 % on average, single peaks of 5 to 15 % at 13:43 and 23:01. (src/render/post.ts DOWN and uBloom; src/render/vfx/shading.ts paint(); measured on docs/images summer, autumn, winter, bamboo, issen, parry; verdicts.txt A10)
- The grade keeps hue at any brightness and leaves the corners dark. — toneMap mixes 50 % per-channel filmic with 50 % hue-preserving filmic. Vignette 0.62 between 0.12 and 0.62 of squared radius. Unsharp 0.22 on the capped range only. Grain 1.6/255. Exposure 0.95 to 1.05 by season. (src/render/post.ts FINAL; src/render/palette.ts PALETTES exposure)
- Light, fog, water and leaves always come from the season palette, never from a constant. — Fog: spring #33465a at 0.017, summer #447a70 at 0.017, autumn #3d2022 at 0.019, winter #4d6076 at 0.022. Density thins once the camera is more than 19 m away. (src/render/palette.ts PALETTES; src/render/world/lights.ts createLights (HAZE_DISTANCE))
- One high three-quarter camera that never yaws in play and uses a narrow lens. — play 18.5 m, pitch 0.82 rad (47°), fov 30. boss 22 m, 0.78 (45°), fov 31. gate 20 m, 0.76, fov 31. giant 24.5 m, 0.58 (33°), fov 33. quiet 11.5 m, 0.52 (30°), fov 30. Composed for 1.45:1 or wider; narrower screens step back and widen. (src/render/camera.ts PLAY, BOSS, GATE, COLOSSUS, HUSH, COMPOSED_ASPECT)
- Every character, foe and weapon must be recognised from above by its outline alone. — A sword is about 110 px long at play distance, so use few, large, different shapes. Husk: reed mantle. Kasa: round canopy. Brute: block of stone. Warden: tiled roof with a flame inside. Sabre: crescent. Thunder sword: straight blade. Breaker: heavy slab. (docs/concepts/prompts/swords-common.txt; docs/rebuild-plan.md 'What ties them together'; docs/concepts/husk.jpg, warden.jpg, key.jpg)
- The ronin is fixed by the approved turnaround (version A). — Shallow straw hat 0.68 m across with bronze boss, star and bird band; torn crimson scarf with two long ends; crimson sash with round star medallion; indigo cross-collar jacket; wide charcoal trousers; pale forearm wraps; straw sandals; black lacquer scabbard with bronze bands on the left hip. 7.5 heads tall, a stern grown man. (docs/concepts/ronin-turnaround.jpg; docs/concepts/prompts/ronin-turnaround.txt; docs/rebuild-plan.md 'The ronin in numbers')
- Some concept sheets are only partly valid, so check before copying. — key, motion and vfx show version B. Ignore the bronze half ring on his back, the shoulder guard and the long coat; keep poses, camera, light and effect shapes. tam-ma mirrors version B too. The shipped dais has a lotus medallion with scallop waves; the drum-star floor of key.jpg is planned (stage 8), not built. (docs/rebuild-plan.md Concepts table and Stages; docs/images/issen.jpg against docs/concepts/key.jpg)
- Ornament comes only from Đông Sơn bronze drums, in small doses. — Many-pointed star, concentric rings, sawtooth bands, long-billed Lạc birds in flight. At most three wide bands per surface. No kanji, kana or any real writing on models. (docs/concepts/prompts/common.txt; docs/rebuild-plan.md Risks; docs/concepts/weapons.jpg)
- Materials are hand painted, with visible brush planes and clear separate groups. — Weathered bronze with green patina, near-black iron and lacquer against bright edges, wet grey stone with moss, straw, bone white, raw silk. Clean cel-like light and shadow with soft gradients inside. (docs/concepts/prompts/common.txt and swords-common.txt)
- The stage is a flooded garden: stone set in dark reflecting water. — Round paved dais, stepping stones, stone lanterns with an amber halo, lily pads, petals or leaves in the air, moss in the joints. Water sits at -0.06 m and stone at 0. The mirror image in the water is part of the look. (docs/images/issen.jpg, winter.jpg, autumn.jpg, summer.jpg; src/render/environment.ts WATER_LEVEL)
- Effects are flat drawn shapes with hard edges, not soft glow. — Two or three brightness steps, tapering ends, very little blur, plenty of dark space. Each effect pairs light with cover, so it stays readable on snow and stacked layers do not burn to white. (docs/concepts/prompts/vfx.txt; docs/rebuild-plan.md Effects; src/render/vfx/shading.ts GLSL comment)
- Sword energy is calligraphy: ink outside, light between the hairs. — brush.glb holds 21 marks on one 1024 x 2048 single-channel picture. Ink is linear rgb 0.012, 0.03, 0.06. Hairs repeat every 4.4 m. stays() moves an edge along the hairs. Never use an alpha fade or a neon outline. (src/render/vfx/brush.ts MARKS, stays, written; src/render/vfx/shading.ts INK; docs/ARCHITECTURE.md Strokes of the brush)
- Ink lies beneath every warning. — ORDER: scar 0.4, seal 0.5, stroke 0.6, ink 0.62, telegraph 1, mark 2, reticle 3, wall 4, ribbon 7, soul and bolt 8, arc 9, spark 10, glint 11, bar 20, number 21, screen edge 22. (src/render/vfx/shading.ts ORDER)
- Ink gives way to danger. — In front of a foe that winds up, 35 % (small) to 70 % (large) of a stroke stays. Stroke light is at most 3, and at most 1 while the player is threatened. A red field has the light to itself in its last 0.6 s. Strokes thin within 0.7 to 2.2 m of the player. (src/render/vfx/clear.ts STAYS, LIGHT, LAST, NEAR)
- A warning is one brush line in the exact shape of the blow, with a fill that reaches the rim when it lands. — Circle, sector or line. Rim 0.045 to 0.115 m, sharp outside and bleeding inwards, cover 0.96, dark line outside it. Appears in 0.14 s, snaps for 0.17 s on landing, leaves in 0.16 s if cancelled. Optional patterns for colour-blind play. At most 28 shown. (src/render/vfx/telegraphs.ts FRAGMENT, APPEAR, SNAP, CANCEL, MAX_SHOWN)
- A hit is a cyan-white cut line, a few sparks, ink blots and black slivers. — Cut line lives 0.17 s. Blots are ink, slivers #10151d. The number of sparks and slivers follows the weight of the blow. (src/render/vfx/impacts.ts cut, strike, spill, SLIVER; docs/concepts/vfx.jpg panel 5)
- No gore. Death is ink, ash and a freed soul. — Eyes turn from vermilion to cyan, the body burns upward with a cyan edge, and dust, wisps, ink blots and embers rise. A cut body parts in two halves with ink and cyan light, never flesh. (src/render/actors/enemyView.ts burn; src/render/vfx/impacts.ts kill; src/render/vfx/severed.ts; docs/images/halves.jpg)
- Damage numbers are heavy ivory or pale cyan digits with a thick ink outline. — Be Vietnam Pro 800. 3.0 % of view height, critical 5.0 %, strong against the target x1.22 with a star. Blows within 0.24 s on one target add up. Life 0.72 s. Harm to the player is red. (src/render/vfx/numbers.ts SIZE, CRIT_SIZE, STRONG, JOIN, LIFE; src/render/vfx/glyphs.ts)
- Foe health bars are thin ivory lines. Red shows only what was just lost. — Thickness 0.88 % of view height, one pixel of dark frame. Shown for elites and gates, or for 2.2 s after a blow. (src/render/vfx/bars.ts IVORY, THICKNESS, LINGER)
- A lord enters like a scene from a scroll. — The camera drops low before him (0.5 s in, back from 2.05 s, 0.6 s out), black bars of 11vh close, a black brush stroke is laid and his Vietnamese name is written on it, with an italic epithet under a thin danger line. (src/render/entrance.ts ENTRANCE, SCENES; src/styles/entrance.css; docs/images/entrance-dragon.jpg)
- Reduced motion and flash settings keep the look and remove the movement. — Strokes at rest stand still, lightning keeps one shape, nothing turns white, and the brush heading simply appears. (docs/ARCHITECTURE.md Strokes of the brush, item 6; src/styles/entrance.css prefers-reduced-motion)

### Palette

| Name | Hex | Meaning | Source |
| --- | --- | --- | --- |
| Soul cyan | #5ff0ff | The player, his cuts and the souls. Nothing hostile and no plain decoration. | src/render/palette.ts SOUL_COLOR |
| Slash white | #e8fbff | Hot core of the player's cut | src/render/palette.ts SLASH_COLOR |
| Soul deep | #308bce (linear 0.03, 0.26, 0.62) | Shells of souls and the far end of trails | src/render/vfx/shading.ts SOUL_DEEP |
| Vermilion | #ff3a1f | Danger: warnings, enemy eyes, hostile bolts | src/render/palette.ts HOSTILE_COLOR |
| Warning yellow | #ffe11f | Replaces vermilion everywhere when the player picks it | src/render/palette.ts WARNING |
| Effect ink | #1d3045 (linear 0.012, 0.03, 0.06) | Body of every brush stroke, and what flies off instead of blood | src/render/vfx/shading.ts INK |
| Moon silver | #dcecff | Slash family, Nguyệt Đao | src/render/palette.ts FAMILY_COLORS.slash |
| Thunder azure | #5b9bff, violet ends #8a6bff | Pierce family, Kinh Lôi | src/render/palette.ts FAMILY_COLORS.pierce; src/render/vfx/strokes.ts VIOLET |
| Deep jade | #2fd08c | Crush family, Phá Sơn | src/render/palette.ts FAMILY_COLORS.crush |
| Molten gold | #ffb52e | Only what belongs to the last tier | src/render/palette.ts GOLD |
| Lantern amber | #ffc27a spring, #ffc66c summer, #ffa14e autumn, #ffbe78 winter | The warmth of the garden. It is a place, never a player effect. | src/render/palette.ts PALETTES lantern |
| UI ink | #08090b (--ink 8 9 11) | All shade behind words, at 0.4 to 0.94 opacity | src/styles/base.css |
| UI paper | #e9e6df (--paper 233 230 223) | All text, rules, icons and bars. Opacity 1, 0.82 soft, 0.64 faint, 0.26 rule. Computed contrast on ink: 16, 10.8 and 6.8 to 1. | src/styles/base.css |
| UI danger | #ce543a, text #f49e89 | Low health and a boss's second phase, nothing else | src/styles/base.css --danger, --danger-text |
| UI divine | #ffce80 | An awakened last-tier blade, nothing else | src/styles/base.css --divine |
| Cinnabar seal | #b3341d on paper #ece4d2, ink #15161a | The square season seal on saved pictures | src/ui/picture.ts CINNABAR, PAPER, INK; docs/images/picture-ink.jpg |
| Spring (Xuân) | sky #2b4058, horizon #c98f9f, leaves #f08fb0 to #ffd9e2, deep water #071820 | Blue hour under blossoms: teal shadow, pink horizon | src/render/palette.ts PALETTES.spring |
| Summer (Hạ) | sky #4f9a92, horizon #f1e0ae, leaves #47913f to #e3ee92, deep water #051d1a | After the rain: wet jade, pale gold, fireflies #d8ff5a | src/render/palette.ts PALETTES.summer |
| Autumn (Thu) | sky #4b1d22, horizon #e2813f, leaves #a80f1c to #f0602c, deep water #12080b | Ember dusk. Warnings still need their dark outer line here. | src/render/palette.ts PALETTES.autumn |
| Winter (Đông) | sky #1b2a41, horizon #7d97b8, snow #dfe9f5 to #ffffff, deep water #0a1521 | Moonlit and nearly one colour, so lanterns are the only warmth | src/render/palette.ts PALETTES.winter |

### Interface

- Type: names, titles and big figures use 'Hon Kiem Display' (Cormorant Garamond 500, plus italic). Running text uses 'Hon Kiem Text' (Be Vietnam Pro 400, 14px/1.45) with its digits taken from Cormorant 600 at size-adjust 112 % so numbers do not jump. src/styles/fonts.css, base.css
- Naming pattern: the Vietnamese name in upright display, its meaning or epithet beside or below it in italic display, details in body text. docs/images/book.jpg, dragon.jpg
- No boxes. Words sit on the scene over eased ink gradients (HUD: 260px at the top, 230px at the bottom), with a three-layer ink text shadow for snow. Full pages are ink at 0.9 with a sheet up to 720px wide. src/styles/hud.css, settings.css
- Lists are parted by hairlines, 1px paper at 0.26 (--rule). No cards, no zebra rows, no filled table heads. src/styles/settings.css
- Corners are square. Exceptions that exist: 3px on key caps; full circles for thumb buttons, the stick and pad keys; one 24px touch prompt. src/styles/parts.css, touch.css
- The primary button is paper cut like a blade tip: clip-path with an 18px slanted right end, 56px high, 28px display text in ink. One per screen. src/styles/parts.css .button--primary
- Other actions are plain display words (24px, 44px high). A 1px line grows from the left on hover or focus. A chosen option is marked by a 1.5px underline. src/styles/parts.css .button, .choice
- Bars are paper on ink with cut ends: health 10px with a 10px slant, boss 7px cut at both ends with crack lines, thin meters 2px. The lost part trails at 0.45. src/styles/parts.css .meter, hud.css
- Gauges are objects, not generic orbs: souls fill the edge of a katana, sword intent lights a great sword from guard to point, blades stand in a fan on a curved rail. src/styles/hud.css .edge, .intent, .fan
- Marks are 7px lozenges turned 45°: hollow is not yet, filled is done, 10px for the boss step. src/styles/parts.css .lozenge, hud.css .wave__mark
- Icons are 24-unit line drawings, 1.5 stroke, round caps, in the text colour. Weapon signs are generated from the real 3D blades by scripts/assets/glyphs.mjs, never drawn by hand. src/ui/parts/icons.tsx, BladeGlyph.tsx
- Brush heading, for bosses and entrances only: a dry-ended stroke at ink 0.93, tilted -1.6°, laid in 620ms, then the name is wiped in over 900ms at clamp(38px, 8vmin, 76px). src/ui/parts/Brush.tsx, src/styles/entrance.css
- Notes wait at the left with a 1.5px paper edge and a shade that fades to the right, at most 3 at once. The middle belongs to the swordsman and the warnings. src/ui/hud/Banners.tsx MAX_NOTES, src/styles/banners.css
- Margins 32px in play and 64px on the title, plus safe-area insets. Focus ring 1.5px paper at 4px offset with a 7px ink halo. Motion 160 to 640ms with cubic-bezier(0.2, 0.7, 0.2, 1). src/styles/hud.css, menus.css, base.css

### Forbidden

- Red, orange or amber light on the player's skills, classes, trails, rings or cosmetics. The reference video shows why: the brawler's seal burst (#eb2a69, 50:24.7) looks close to the boss's red cross (#fb2712, 33:57.87) (verdicts.txt A17).
- Cyan on an enemy, a hostile area, a shop highlight or a rarity frame.
- A rainbow rarity ladder (green, blue, purple, orange). Show tier by form, Roman numeral and amount of light; gold for the last tier only.
- Soft round glow blobs, lens flares, neon outlines, additive smoke, or strokes that fade out with alpha.
- Any player effect, label or loot plate drawn over a warning, or hiding a foe that winds up. In the video 24 loot plates crowd the hero at 44:08.4 (verdicts.txt A21).
- Blood, flesh, bones or corpses left lying. Use ink, ash and a freed soul.
- Lit materials that skip stylize(), and raising LIT_LIMIT or lowering the bloom threshold to make something pop.
- Fixed fog, sky or light colours that ignore the season palette.
- A camera that yaws in play, a wide lens or an over-the-shoulder view.
- Kanji, kana, fake runes or mixed-culture ornament: Celtic knots, Greek keys, sci-fi panels.
- Stock MMORPG interface skin: stone or gold frames, bevels, glass blur, round-corner cards, gem buttons, rows of square icon slots with coloured borders.
- Red notification dots on the hub. Red means danger; use a filled lozenge instead.
- Emoji, filled multicolour icons, or hand-drawn weapon icons that do not match the 3D blade.
- Photoreal PBR, glossy plastic, chibi proportions, gravure costumes or oversized armour that hides the outline from above.
- Tiny ornament noise: more than three pattern bands on one surface, or detail that vanishes at 18.5 m.
- Copying the look of the reference game (fogged ink arenas, violet columns, loot plates). Take its clarity lessons only.

### Review questions for a screenshot

- Cover the interface: do you still see stone, dark water, lantern light and one clear season, with real blacks instead of milky haze?
- Is every cyan thing the player or a soul, and every vermilion thing a danger or an enemy's eye?
- Is every player class and skill free of red, orange and amber, with gold only on last-tier items?
- Shrink the picture to 320 px wide: can you still name each class, foe and weapon family by its outline?
- Pause on a heavy blow: do you see brush marks with dark ink edges and dry split ends, not round glow or smoke?
- Is every ground warning complete, on top of ink and player effects, with a sharp rim and the foe that winds up visible?
- In ordinary play, are fewer than about 2 % of pixels in the middle of the frame brighter than 0.7 luma, and under about 15 % at the peak of a parry?
- Are the only ornaments drum stars, rings, sawteeth, Lạc birds, lotus or wave, with no foreign writing?
- Is the interface ivory words on ink shade with hairlines, lozenges and blade-cut ends, and no boxes, bevels, gem buttons or rarity colours?
- Put it beside docs/images/issen.jpg, dragon.jpg and book.jpg: would a stranger say all four come from the same game?

### Where the open world drifts

- src/render/worldView.ts WorldView.draw, where it creates Shore and sets scene.fog: Haze is a constant pale colour instead of the season's dark fog: #958696 on the shore and #b0dbe9 on the lake, density 0.024. Computed at 18.5 m, the shore haze covers 18 % of a surface and adds about 0.046 luminance; pond spring adds 0.005 and autumn 0.002. The lake adds 0.118 against 0.017 in pond winter. Blacks turn milky and all shore seasons share one mauve. Fix: Read palette.fog and palette.fogDensity every frame, with the same distance thinning as src/render/world/lights.ts. If far view needs more haze, scale the density, not the colour. Compare captures of all four seasons with docs/images.
- src/render/worldEffects.ts WorldEffects (imports only arcs, glints, ribbons, shading, sparks, swings): There is no ink in the open world. No strokes, inks, stamps, pens, slivers or blots. A hit is a soft halo plus 3 to 6 sparks. The signature brush language of the pond is missing, although brush.glb belongs to the first download set (src/render/assets.ts LoadedAssets.load). Fix: Behind a WORLD_FEATURES flag, bring in kit.strokes, kit.inks and the impacts recipe (cut line, blots, slivers) for the nearest blows, with fewer marks for remote players. Port the Clear rules together with them, never later.
- src/world/zone.ts visible() and server/world/interest.ts drop a monster at 0 HP; src/render/worldActor.ts never sets fx.dissolve: Fallen monsters vanish at once under one halo and 12 cyan sparks. No burning body, no eyes turning cyan, no ink, no ash. Fix: Keep the avatar on the client for the length of its death clip after the 'death' event and reuse EnemyView.burn and the kill recipe from src/render/vfx/impacts.ts. Picture only; the rules do not change.
- src/world/merits.ts crestHue, used by PALMS in src/render/worldEffects.ts: Family colours contradict the pond. Crush is warm gold #ffce80 instead of jade #2fd08c, and slash is pinkish #fbdaea instead of moon silver #dcecff. A Võ phu's crush palm therefore throws warm sparks, the colour range of danger and last-tier gold. Fix: Take the light of palms and crests from FAMILY_COLORS in src/render/palette.ts. Keep the saved ids, change only the colours. Add a test that no player effect uses a warm hue below the last tier.
- src/render/worldView.ts ring(), fallingBamboo(), drawFx(), and the HP bars in draw(): Many marks are flat 2D canvas drawings on top of the finished 3D frame: hairline circles over bodies, a flat hostile bamboo lane without the brush rim or fill, an orange 16px line for an ally's falling tree, peach #ffdfbe 16px damage numbers with no critical size and no adding up, and foe bars filled red. I count 17 cosmetic ring hues. A third red, #ff7258, appears that is in neither palette.ts nor base.css. Fix: Draw hostile bamboo with createTelegraphLayer (shape line). Draw rings with brushRing from src/render/vfx/shading.ts at ORDER.seal. Reuse numbers.ts and bars.ts. Give allied falls a cool or ink line. Keep the canvas for names only.
- src/render/worldActor.ts constructor (Outfit is made only when own) and src/render/worldBlades.ts (drawn only for link.me): Other players have no crimson scarf and no fan of flying swords. From above they lose two of the shapes that make a swordsman of this game, so a crowd looks like plain men in hats. Fix: Give the nearest few players a cheap scarf (baked sway, no cloth solver) and their two blades in the peacock pose. Beyond that keep hat, body and one blade. Measure the cost against scripts/verify/budgets.mjs.
- src/render/worldFolk.ts, src/render/worldModel.ts, src/render/worldCompanions.ts, grassMaterial in src/render/shore.ts: Story people are lathes, rods and balls with vertex colours; travel animals are flat-shaded balls. Animals use a plain MeshStandardMaterial and grass a MeshLambertMaterial, so they skip the rim light, lantern light and 0.96 cap that every lit surface must have. Fix: Pass both materials through stylize() first, which is cheap. Then replace the five story people with painted models made from a concept sheet using docs/concepts/prompts/common.txt.
- src/render/shore.ts paint() and the ground plane: Most walkable land is one blurred canvas of 2048 px over 341 m, or 6 px per metre, while the play camera shows about 109 screen px per metre at 1080p. Soft smudges and pale paths replace stone set in water. The garden identity survives only at the landmarks. Fix: Lay trails with existing kit: stepping stones, paved slabs, shallow pond water, moss joints and lantern pairs. Tell routes apart by stone, water and season. Give important floors the drum star from docs/concepts/key.jpg.
- public/assets/vophu.glb and scripts/vophu/figure.webp (Võ phu): No concept sheet for this class exists in docs/concepts. Its texture is dominated by an ochre sash (about #b36a26), brown cloth (about #6c442e) and bare skin. It has no hat and no indigo, so nothing planned marks the class from above. The star medallion, frayed hems and pale wraps do fit. Fix: Draw a turnaround with the common art direction before phase 3. Move the sash to crimson or bronze, add indigo, and choose one large sign seen from above. Approve it from the 47° play camera. Do the same first for Trận sư.
- src/ui/World.tsx and src/styles/world.css (.world-milestone, .world-recipe button, .world-message): The world never uses Banners or Brush, so a boss gets only a bar and no written name or entrance. The gold reserved for awakened blades marks the current realm in WorldRealm.tsx. Row actions look like underlined web links. Fix: Use the brush heading for boss arrival and first entry to an area; online, skip the camera move or keep it local and out of combat. Mark the current realm with a filled lozenge and full paper. Use the .button and .choice line for actions.

### Block for image and 3D prompts

> Original dark-fantasy wuxia action game set in a flooded Vietnamese night garden: round weathered stone platforms on black mirror water, stone lanterns with amber light, lily pads, moss, drifting petals, low mist. Premium stylised anime look, hand-painted materials with visible brush planes, clean cel-like light with soft inner gradients, crisp silhouettes, matte surfaces, cool rim light. Seen from a high fixed three-quarter camera, about 47 degrees down, narrow 30 degree lens: every design must read from above by its outline alone. Materials: indigo cloth, ink black, dark bronze with green patina, black lacquer, wet grey stone, straw, bone white, pale bandage, torn crimson scarf or sash. Colour law: cold cyan #5ff0ff only for the hero and souls. Hot vermilion #ff3a1f only for danger and enemy eyes. Weapon light: moon silver #dcecff, thunder azure #5b9bff with violet edge #8a6bff, deep jade #2fd08c. Molten gold #ffb52e only on the highest tier, in small amounts. Energy is calligraphy: a few wide fast brush strokes, dark ink outside, light in the core, dry split tapering ends, two or three hard brightness steps, much dark space. Ornament only from ancient Dong Son bronze drums: many-pointed star, concentric rings, sawtooth bands, long-billed birds in flight; at most three wide bands per surface. Buildable as a real-time 3D model with clear separate material groups. Plain dark grey-blue background for sheets. No text, kanji, kana, runes, logo, watermark or interface. No gore, neon outlines, lens flare, soft smoke glow, photorealism, chibi proportions or tiny clutter. Original design, resembling no existing game.

## 2. Refutation

### code (182 claims checked)

- **Bosses** Claim: The world plays cleave_windup, cleave, move, idle, spawn and death of warden.glb. Truth: Only 4 of the 18 clips ever play: idle, move, cleave_windup, cleave. 'spawn' runs only in the respawn branch, and the warden is deleted at 0 HP, so it never respawns. 'death' never plays because nobody receives a dead body. The made spawn clip (2.0 s) and death clip (2.4 s) are free to use. Evidence: src/world/zone.ts: enemyStep line 904 is the only 'spawn' animate; resolve deletes the boss (mobs.delete, bossReady + 300 s); summon calls spawn without animate; src/world/hits.ts actor starts at anim 'idle'.
- **Animation** Claim: The world plays 5 warden clips: idle, move, cleave_windup, cleave, spawn. Truth: It is 4, not 5, for the same reason. This survey and the boss survey also contradict each other about 'death'. Use 4 in the prompt. Evidence: src/world/zone.ts enemyStep, resolve, summon; src/world/hits.ts actor.
- **Animation** Claim: Risk: new animation names on the wire must be appended, never inserted. Truth: Not true. Animation names travel as text. Only effect types and blade families are sent as index numbers and must be appended. Evidence: src/world/wire.ts: names are sent in the 'animations' list and as a string; effect type and families.indexOf are index coded.
- **UI hub** Claim: An elite looks like a normal enemy with more HP; normal and elite enemies have no name. Truth: There are no elites in the open world. A search for 'elite' and EliteTrait finds nothing in the world code. An elite frame needs elites first. The journey survey says this correctly. Evidence: grep in src/world, server/world, src/render/world*.ts, src/ui/World*.tsx gives no hit; ELITE lives in src/game/config.ts line 1274.
- **UI hub** Claim: No ally rows in the fight. Party health is only text inside the Đồng hành page. Truth: Each party member within 23 m already has a jade name and a 42x4 HP bar over the head. Missing are a fixed list on the HUD and any sign of a member who is off screen or far away. Evidence: src/render/worldView.ts draw, about lines 609-643, uses link.companions; src/net/world.ts fills companions from the team.
- **UI hub** Claim: Being hit does not close the page or warn the player; the page only speaks after death. Truth: The page gives no picture sign, but the hurt sound and the rumble still play while a page is open. The red screen edge also runs, but it lies under the 0.9 ink panel. So the job is to make the sign visible, not to invent it. Evidence: src/engine/WorldApp.ts feedback stops only for a hidden tab; src/render/worldView.ts pipeline.feedback.hurt; src/styles/settings.css .settings background 0.9.
- **UI hub** Claim: Doors open by server flag only, never by player progress. Truth: True only for the buttons that lead from page to page. The place buttons at the dock already follow progress: dungeons need quest 'warden', the market needs a linked account, the workshop needs 1,200 XP and slot II, the specialty needs tier 4. Evidence: src/ui/WorldPanels.tsx localActions; src/world/workshop.ts canWork; src/ui/World.tsx ways.
- **UI hub** Claim: world-pages.mjs opens every page at 20 sizes and checks 44 px targets, overlap, clipping and 1.2x text. Truth: The 1.2x text pass covers only 5 pages (plan, realm, gear, market, community) at 4 sizes. The overlap check between items runs only for the HUD, not inside pages. A 200 % text rule on all pages is new work, not a small change. Evidence: scripts/verify/world-pages.mjs: 'few' (4 sizes), pass 'large-', and the hud branch of inspect.
- **UI hub** Claim: Key rebinding exists only in the pond. Truth: Only the screen is pond-only. The world already uses keys that were rebound in the pond. Evidence: src/engine/WorldApp.ts line 99 this.input.bind(settings.keys); src/ui/parts/KeyList.tsx is used by the pond Settings screen only.
- **Budgets (hub, collision, classes, gear, routes accept lines)** Claim: scripts/verify/budgets.mjs guards the open world: the hub town, collision work, worn gear with the zone full, the Võ phu download, route draw calls. Truth: It cannot catch an open-world regression. It only reads visual.json and timing.json, which profile.mjs records from the pond with a fixed script. The 147 / 105 calls, 156 programs and 13.75 MB are pond limits. The open world has no draw or triangle limit today, so the prompt must set one and add it to world-profile.mjs, which already records draws. Evidence: scripts/verify/budgets.mjs (reads 'visual' and 'timing', 11 and 115 frames); scripts/verify/profile.mjs opens '?automation' and window.__HON_KIEM__; .github/workflows/image.yml regression part.
- **Class resources, Gear** Claim: scripts/verify/world-layout.mjs has six screen sizes and can prove that the comparison fits without scrolling. Truth: It has 4 sizes (320x568, 568x320, 390x844, 844x390). It checks buttons that are cut off or covered, not page text or scrolling. Use world-pages.mjs (20 sizes, all pages) for HUD and gear pages. The script with six sizes is world-realms.mjs. Evidence: scripts/verify/world-layout.mjs sizes and check; scripts/verify/world-pages.mjs sizes; scripts/verify/world-realms.mjs line 7.
- **Events** Claim: Gate length: bot run in the style of scripts/verify/world-gate.mjs with fixed seeds, 10 runs. Truth: world-gate.mjs is the wrong pattern. It is one real-browser test with two players that cuts a socket while the reward arrives. It has no seeds and no repeats. The seeded headless pattern is world-balance.mjs, which already reports gateSeconds. Evidence: scripts/verify/world-gate.mjs header and cutOnCommit; scripts/verify/world-balance.mjs dice, run, gateTime.
- **Events, Routes** Claim: Add a row for the lost or missed gate to the balance run. Truth: A missed-gate row already exists (projection.missedGate and crowdedAndMissed). It is only a recalculation of rewards from finished runs. What is missing is a real simulated run where the gate is lost or never fought. Evidence: scripts/verify/world-balance.mjs projected and summary.projection; docs/mmorpg/playtest.md section on a missed gate.
- **Events** Claim: Nobody far away is told anything about the gate. Truth: Nearly right. No notice says that it is calling or fighting. But the goal line already sends players there: with every camp empty it reads 'Các bãi đang hồi · đến cổng', and later goals also point to the gate when it is not resting. The new notice must agree with that line. Evidence: src/world/route.ts quest: farm fallback, and the last returns that choose 'gate' or 'boss' by gate phase.
- **Events** Claim: Chuông gọi: tapping the line starts the existing auto-walk; size S, no flag named. Truth: Auto-walk works only with the flag 'routes', which the live server does not set. Without it the tap can only pin the goal and show arrow and metres. The proposal must name this dependency or fall back to the pin. Evidence: src/ui/WorldPanels.tsx line 141 enabled(hero, 'routes'); docs/mmorpg/handoff.md line 80.
- **Events** Claim: Camps 8 and 9 are 2-3 s from the gate ring. Truth: Camp 9 is about 2.2 s, camp 8 about 3.5 s: 44.3 m to the gate, minus the 22 m ring, at 6.4 m/s. A small error, but the aftermath idea also uses '2-3 s'. Evidence: src/world/shore.ts camps and places.gate; PLAYER.speed in src/game/config.ts.
- **Routes** Claim: Thủ lĩnh bãi reuses pond traits: a stone skin that breaks only when hit from behind or by falling bamboo. Truth: No such trait exists. The pond has exactly three: aegis (shields the lesser foes around it, which reel when it falls), volatile (bursts) and shade (slips behind the player). Aegis does nothing for a leader who stands alone in place of the 4 enemies. The stone skin is a new rule and must be sized as new work. Evidence: src/game/types.ts EliteTrait line 207; src/game/enemies/traits.ts guards, needsWard, breakWard; src/game/config.ts AEGIS, VOLATILE, SHADE.
- **Routes** Claim: Ba dạng bãi: two wisps behind a bamboo screen, so you cut the screen or walk round; positions and delays only. Truth: A bamboo screen would stop nothing. Trees have no body, and a wisp hits its target at any point under 13 m with no line of sight. This shape needs new blocking and sight rules, or another idea. Evidence: src/world/shore.ts constrain (only stones, edge and ice cleft); src/world/telegraph.ts threatened, wisp branch.
- **Bosses (dungeons)** Claim: The five guardians have a shield that returns at 2/3 and 1/3 health. Truth: Only the first three do. The twin lamp keepers raise a shield when one of them falls. The last guardian raises it once, at 1/2. Evidence: server/world/encounter.ts guards = [[2/3,1/3],[2/3,1/3],[2/3,1/3],[],[1/2]] and the twin branch.
- **Bosses (dungeons)** Claim: Dungeon times stay 70-120 s per guardian in story mode. Truth: Today's table already breaks this. Story mode runs from 61 s (forged gear, 4 people) to 137 s (new gear, alone, the twins). Hard mode reaches 201 s. Fix a limit from the real table, or say that times must change. Evidence: docs/mmorpg/expansion-playtest.md, table 'Thời gian phụ bản'.
- **Bosses** Claim: Every blow must meet 0.5 s + (radius - 2) / 6.4, tested by a loop over all attack kinds. Truth: The formula fits only sector blows (husk, brute, warden). A wisp's circle follows its target and its stored radius is 12 m, so the formula would ask for 2.1 s. The gate is a line 8 m long and 3 m wide, where the way out is 1.5 m sideways. The rule needs one escape distance per shape, and no walk-out rule for the wisp. Evidence: src/world/telegraph.ts threatened, telegraph (gateWidth 3, bolt circle 1.25 at the player); src/world/zone.ts enemyStep m.radius = 12 for ranged.
- **Bosses** Claim: pnpm verify:world:response can test a player just inside and just outside of the boss edge. Truth: It cannot today. The script measures only the training dummy: key press to pose, and dummy contact to drawn guard. No boss, no position and no own-hit case exists. It must be extended first. Evidence: scripts/verify/world-response.mjs hooks (traceHit only when m.kind is 'dummy') and trace().
- **VFX** Claim: The project's own test shows 63 ms median from server contact to drawn effect, used as evidence for the late swing light. Truth: The number is real, but it is for the guard on the dummy, which gets an early 'urgent' frame. Own cuts do not get that frame and wait for the 15 per second one, so they are slower. Do not quote 63 ms for swings or hits. Evidence: docs/mmorpg/playtest.md lines 194-195; scripts/verify/world-response.mjs; src/world/zone.ts urgent and alert.
- **Collision** Claim: After a perfect guard, a second blow 0 to 30 ticks later always hurts. Truth: True only without a new press, or when two blows land in the same tick. A guard clears the 0.4 s press pause and does not lock the player, so a new press can guard the next blow. The real gap is that the sword does not stay ready by itself, as the pond's 0.32 s does. This is read from code, not run. Evidence: src/world/zone.ts strike sets p.lastSlash = -1000 and leaves p.free alone; src/world/timing.ts guardAt; src/game/config.ts PARRY.calm, PARRY.holds.
- **Class resources** Claim: Souls come from kills: +1 per kill, +2 for a wisp. Truth: One source is missing. A won gate gives every paid living player who is not at home up to 12 extra souls, one per gate child killed. That is a whole first sword tier at once and matters for any tier moment. Evidence: src/world/zone.ts endGate (p.souls += g.shards) and resolve (g.shards up to 12).
- **Classes** Claim: vophu.glb borrows 17 clips; source: scripts/vophu/build.mjs BORROWED. Truth: The numbers are right, the symbol is not. The 17 names are in CLIPS. BORROWED holds only rush: 'thrust'. Someone who edits BORROWED to add clips would change the wrong table. Evidence: scripts/vophu/build.mjs lines 16-17.
- **Classes** Claim: The command class:<id> works at the stele. Truth: The page must send 'path:class:<id>'. 'class:' is only what is left after the path prefix is removed. It also needs the flags 'classes' and 'realm'. Evidence: src/world/journey.ts line 187; docs/mmorpg/classes.md, rule 'Đổi lớp' and the flag note.
- **Gear** Claim: 30 sword patterns: src/world/build.ts styles; blade signs: src/ui/BladeGlyph.tsx. Truth: There is no 'styles' in build.ts. The symbol is 'patterns' (6 motifs x 5 hues = 30). The glyph file is src/ui/parts/BladeGlyph.tsx. Evidence: src/world/build.ts lines 292-297; file listing of src/ui/parts.
- **VFX** Claim: The settings panel has quality, adaptive, sound, warning colour, warning patterns, flashes, looks and rumble. Truth: It also has effects volume and the speaker profile. New lines such as ally effects, music or shake must fit into this longer list. Evidence: src/ui/WorldSettings.tsx parts.
- **SFX** Claim: Hear the blow coming: reuse WARNINGS, UNSEEN and STRIKES from cues.ts. Truth: They are private constants of that file and are keyed by pond attack names (slam, cleave, pounce). The world sends only an enemy kind and Pose.warn. They must be exported and a map from world enemy to pond attack must be written. Evidence: src/audio/cues.ts lines 32-38 (no export); src/world/protocol.ts Pose.
- **Identity** Claim: Gold is only for the last tier. Truth: One more gold exists. The aegis elite uses shield gold #ffc25a, close to lantern amber, and shielded damage numbers use a darker version of it. If elites or a shield answer come to the world, decide this exception first. Evidence: src/render/palette.ts TRAIT_COLORS.aegis; src/render/vfx/numbers.ts WARD_FACE.

Not provable:

- Gate break times 157-164 / 133-142 / 129-131 / 123 s for 1, 4, 8 and 20 people: own bot run, no script in the repo.
- Thạch Vệ kill times 64 / 36 / 17 / 9 / 3 s: own bot run. The cause is proven in code: 4600 HP that never scales.
- Solo route numbers (3.6 s fight, 5.3 s gap, 42.9 s longest gap, 24 % foe near, 22 % and 69 % empty): own simulation, no script kept.
- Slide of 0.32 / 0.53 / 0.96 m after the stick is released, and the hit news table 0-50 / 67-117 / 100-150 / 167-217 ms: own measurement. The 45 % pull without replay is proven.
- 48 % of blows in a camp of four come within 20 ticks of another: own run.
- Three husks 0.08-0.16 m apart and one cut hitting 12 of 12: own run. No body separation and no target limit are proven in code.
- Bloom shares (0.7-1.6 % in play, 5.4 % in One Flash, 13.8 % at a parry): picture measurement, not repeated.
- Haze numbers (18 % cover, +0.046 and +0.118 luminance): own calculation. The constant fog colours and density 0.024 are proven.
- Text contrast 4.6 / 3.7 / 2.9 to 1 over snow: calculated for one assumed background, not measured on a frame.
- Parry at about -35 dBFS against -14 for hurt and -24 for cut: own offline render. Gain 1.8 in the pond and 1.0 in the world is proven.
- Sound bank length 59.9 s: own render. The test limit of 60 s is proven, so any new recipe may fail that test.
- The brute's walk clip is made for 1.45 m/s: worked out from foot positions by the survey, not written in the repo.
- Võ phu texture colours #b36a26 and #6c442e: picked by eye from figure.webp.
- 'About 12 states share one line': a fair reading of rank__goal in World.tsx, but the count depends on what is called a state.
- The live server has WORLD_FEATURES unset: only the repo documents say so. The running server was not checked.
- Kill time after scaling (54-66 s) and the 35 % limit on enemy flinch time are estimates, not results.
- Reference video brightness and peaks at 13:43 and 23:01: taken from verdicts.txt, not checked here.

Missing:

- scripts/verify/world-compare.mjs: an identity check for menus already exists. It puts pond menus and world pages side by side and fails if a world page uses a typeface, corner, shadow or gradient the pond does not have.
- scripts/verify/world-scenes.mjs: takes gameplay pictures at 12 named places (dock, gate, warden, snow and more). It is the natural tool for before/after picture reviews.
- Command check: every pnpm command and script named in accept exists. But verify:world:pages does not build. It and the other browser scripts need pnpm build:world and pnpm build:world:web first. world-response.mjs builds for itself; world-balance, world-builds and world-dungeons run without a browser.
- Screen feedback is live in the world: red edge on own hurt, colour drain on death, Tĩnh Thủy tint (src/render/worldView.ts, pipeline.feedback).
- Own hero effects are live: dash and rush afterimages, and glow and aura that grow with souls (src/render/worldActor.ts). A soul tier moment should build on these.
- Water splash on dash, hit and parry is already drawn in the world (src/render/worldView.ts receive).
- Early 'urgent' frames: the server already sends a frame at once for own guard, own hurt and new warnings (src/world/zone.ts urgent, alert; server/world/interest.ts). Own-hit news could use the same path.
- The shore already changes season by place: west summer, north autumn, spring elsewhere, lake winter (src/render/worldView.ts). Route identity can use this.
- The twin lamp keepers already strike in turn (75 ticks apart alone, 40 in a group). Related defect: the boss bar on the HUD shows only the first of the two (src/ui/World.tsx).
- Solo way past the gate quest: 4 + 4 kills in two eastern camps open it without breaking the gate (src/world/route.ts quest, watch-east and watch-north).
- Pity counter for rare seals: guaranteed after 11 misses (src/world/build.ts roll). Any reward change must keep it.
- Camp records already exist: time, hits and kills per camp and specialty (src/world/zone.ts study, src/world/arts.ts artLoot). A leader or personal-best idea can use them.
- A cosmetic already sits on the own hero's scabbard (src/render/worldFinery.ts BambooInlay, src/render/worldActor.ts), so an attach point for worn gear is proven.
- Teaching mode with an NPC sparring body and replayed demos (server/world/spar.ts, dojo.ts). It can show a class's first moves before the choice.
- world-fights.mjs plays all five guardians in a real browser by keyboard, and world-weak.mjs measures a slowed phone. Boss and VFX work should be accepted with them.

### standards

Stopped before it finished. Treat these claims as unchecked.

## 3. Areas

### UI hub and HUD

Today:

- [flag] Menu hub size: 22 page types. With no feature flag on, a player has 7: near actions, sword manual, party, help, journal, settings, map. The flags add up to 15 more. The live server has WORLD_FEATURES unset, so real players do not see those 15 yet. (src/ui/WorldAdventure.tsx `chapters`; src/ui/World.tsx page titles; docs/mmorpg/handoff.md, milestone 28/12/2026)
- [flag] Menu depth, counted from code: 36 named tabs on 11 pages. 1 click from the HUD: character, map, forge manual, party, help. 2 clicks: most expansion pages. 3 clicks: merits (Nhân vật > Võ cảnh > Dấu ghi công). Buying a market lot takes 5 clicks (Đồng hành > Chợ bến > Mua > Mua cả lô > Xác nhận). (src/ui/World.tsx `pageOf`, `ways`; src/ui/WorldMarket.tsx; src/ui/WorldMerits.tsx)
- [flag] Doors open by server flag only, never by player progress. With all flags on, a brand-new swordsman gets 6 extra doors under Nhân vật and up to 5 under Đồng hành. Market, guild, dungeon search, duels and teaching all sit under the button named Đồng hành (party). (src/world/journey.ts `enabled`; src/ui/World.tsx `ways`)
- [missing] The `classes` flag has a server command (`class:` in the journey command handler) but no screen. No World*.tsx file has a class picker. The class document marks the pick screen as phase 3, not done. (src/world/journey.ts line 187; docs/mmorpg/classes.md phase table)
- [live] Combat HUD. Top left: place, realm, one tracked goal with arrow and metres, thin tu vi meter, one status line, ash and seals. Top centre: bar for Thạch Vệ, gate, dungeon boss or duel rival. Top right: tools. Bottom left: HP, souls, poise as a sword gauge. Bottom centre: dash, sword slots, volley fan. (src/ui/World.tsx; src/ui/hud/Vitals.tsx; src/ui/hud/Arsenal.tsx; src/ui/hud/QuickControls.tsx)
- [missing] No party frames (HUD only says "Đội n/4"), no target frame or name for normal and elite enemies (each has a nameless 42x4 px bar), no buff row, no minimap, no HUD layout or size option, no text chat (three preset signals instead). Party members already arrive with name, hp, max, area, online and goal. (src/render/worldView.ts line 640; src/world/protocol.ts `Member`)
- [live] About 12 different states (practice, duel, invite, dungeon, warden wait, camp wait, ward, pet hint, quest and others) take turns in one line, `rank__goal`. Focus and Tĩnh Thủy share one word near the HP bar. The answer windows `turn` and `chase` reach the client but the HUD does not show them. (src/ui/World.tsx line 606; src/world/protocol.ts lines 139-140)
- [live] Opening any page fades the whole HUD to opacity 0, puts a 0.9 ink panel over the full screen, and stops the player's input and auto walk. The world keeps running. Being hit does not close the page or warn the player; the page only speaks after death. (src/styles/hud.css `.hud[inert]`; src/styles/settings.css `.settings`; src/engine/WorldApp.ts `release`; src/ui/WorldSheet.tsx)
- [live] Touch at 390x844: four 72 px thumb buttons (Bản đồ, Chém, Phi kiếm, Lướt) with 8 px gaps, a 116 px stick, HP and swords in a row above the thumbs, notes left and actions right. The map takes one of the four thumb slots although it has two other doors on the HUD. (src/styles/small.css; src/styles/touch.css; src/styles/world.css; src/ui/World.tsx)
- [live] Text: body 14 px; many HUD lines 13 px; thumb labels, souls and goal line 12 px on phones; map labels about 10-11 px. No text size option. Computed contrast over a snow-white ground with only the top edge shade: main text 4.6:1, soft text 3.7:1, faint text 2.9:1. On the 0.9 page panel faint text is 6.2:1. (src/styles/base.css; src/styles/hud.css `.hud::before`; src/styles/small.css; src/styles/touch.css)
- [live] Focus and layout checks are already strong: arrow-key menus, focus, tab and scroll restored on back, visible focus outline. world-pages.mjs opens every page at 20 emulated sizes and checks 44 px targets, overlap, clipping and 1.2x text. It does not check contrast, smallest text, click depth or HP visibility. No real phone has been tried. (src/ui/WorldSheet.tsx `Sheet`; scripts/verify/world-pages.mjs; docs/mmorpg/expansion-playtest.md line 180)
- [live] Town Bến Đèn: services are invisible circles (forge 12 m, market 14 m, dungeons 18 m, dummy 3 m, shrine 8 m). At the dock up to 6 actions fold into one "..." button. The forge is a bell model; market and dungeons have no stall or board. The shrine, needed for breakthroughs, stands about 78 m away. Threat arrows and key rebinding exist only in the pond. (src/world/shore.ts `places`; src/ui/WorldPanels.tsx `localActions`; src/render/shore.ts; src/render/beyond.ts `threatsOf`; src/ui/parts/KeyList.tsx)

MMORPG standard:

- Text must be big enough and must grow. The guideline asks for 18 px letter height at 1080p on PC and at 100 DPI on phones, and text that scales to 200 % without lost content or two-way scrolling. Test: Measure the smallest text on HUD and pages at 390x844 and 1920x1080. Set text to 200 %: is every page still usable with one scroll direction? (All Xbox and PC games (guideline); official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101)
- Contrast is at least 4.5:1 for normal text and important HUD parts, 3:1 for large text and inactive items, measured at the worst part of the background. Test: Sample pixels behind each HUD text in snow, noon and night shots. Is every pair at or above the limit? (All Xbox and PC games (guideline); official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102)
- Colour never carries key information alone. Add a shape, pattern, icon or word. If colour is the main signal, the player can change it. Test: Turn the screenshot grey. Can a tester still tell ally from enemy, danger from safe, ready from cooling? (Grounded, Forza Horizon 4, Call of Duty: Black Ops Cold War (examples in the guideline); official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)
- In a group fight the HUD answers three questions without a click: how are my allies and what is affecting them, what am I hitting, and who is it hitting. The party list hides when you play alone. A small map shows shops and quest places and opens the big map. Test: In a 3-player fight, can a tester name the weakest ally and the enemy's target within 1 second from a still picture? (Final Fantasy XIV; official; https://na.finalfantasyxiv.com/uiguide/know/know-hud/hud-name.html)
- Cooldowns and buffs are readable during a fight, and the player decides which appear, their order and whether a sound plays. HUD parts can be moved and layouts saved. Test: Can the player tell a ready skill from a cooling one without looking at the screen edge? Is there at least one size or position choice, and is it kept after a reload? (World of Warcraft; official; https://worldofwarcraft.blizzard.com/en-us/news/24226697 and https://worldofwarcraft.blizzard.com/en-us/news/23841481)
- Do not show everything at minute 0. Hide menu buttons until they matter, bring PvP and large modes later, show one suggested place with a direction arrow that can be turned off, and keep unlocked doors open for the account's later characters. Test: Count menu doors for a new character at minute 1, 10 and 60. Does each new door arrive with a reason the player just met? (Guild Wars 2 (2014 new player change); official; https://guildwars2.com/en/news/a-fresh-start-the-new-player-experience-in-guild-wars-2)
- Prefer showing a state on the body or in the world before adding an icon row. The studio plans far fewer HUD parts than usual for an MMO because its game is also for console, where players cannot hover over icons. Test: For each new status: can a tester name it from the character or enemy alone, with the HUD hidden? (Guild Wars 3 (announced design, not a released game); press-or-community; TechRadar, 18 September 2026, report of a Gamescom presentation by the studio head)
- If the world does not pause, a menu must keep HP and a danger signal in view. Every daily function is at most 2 clicks from the HUD, or 3 with a tab. Test: Open each page while an enemy attacks: is HP readable and is the first hit noticed? Count clicks for the 15 most used functions. (General rule for online games; no official source was found; judgement; Own judgement, supported by the video: the low-health edge stays over the open menu at 37:22.5-37:27)

Video:

- A quiet HUD can still be complete. The resting HUD covers about 8.7 % of a 720p frame and nothing permanent sits in the centre. (0:20, 8:29, 17:20, 28:05, 40:00)
- One target bar at top centre serves every enemy and grows with rank: about 20 % of the width for normal and elite, 35 % for a boss, 6 px thick, no numbers. Weak point to avoid: in a crowd it jumps between targets. (Dossier finding UI-06; HUD frames 0:20, 8:29, 17:20, 28:05, 40:00)
- The menu leaves about 47 % of the width as live world, and the low-health edge stays visible over it. Weak point: two compare cards then cover most of that free part. (0:44.65-0:45.15, 17:04-17:07, 37:22.5-37:27; cards at 0:47.1)
- Ready flashes become noise when every skill does it: a white flash of 0.15-0.2 s, up to 15.8 flashes per minute. (0:37.67, 2:10.40, 44:10.38)
- Text straight on live terrain fails: 1.8:1 to 4.1:1, against 7.4:1 on a dark card. Hồn Kiếm also writes on the scene, so it needs a measured shade behind the text, not a box. (1:14, 6:24, 17:20; dark card 0:47.1)
- Places must be told apart from far away. Three caskets with different uses look the same until a few steps away, and in a dark boss phase no arrow points to the light the player must reach. (12:08.0, 23:28.7, 38:28.5; dark phase 10:25-10:31)

Gaps:

- [5] Every page hides HP, enemies and warnings while the online fight continues. Player: "I opened my sword page, and when I closed it I was dead." They stop using menus outside the town.
- [4] No ally rows in the fight. Party health is only text inside the Đồng hành page. Player: Playing together feels like playing alone next to others. Nobody notices a friend about to fall, so helping skills have no moment.
- [4] Normal and elite enemies have no name and no larger bar. Only bosses, the gate and duel rivals get one. Player: "Is this one special? Am I winning?" An elite looks like a normal enemy with more HP.
- [4] Doors do not follow progress. Social and market pages hide under a party button, the character button has no key, and class choice has no page at all. Player: New players see many names they cannot use yet. Older players cannot remember where the market is.
- [4] Small text (12-14 px, map about 10-11 px), no size option, and soft or faint text below 4.5:1 over snow by calculation. Player: Squinting on a phone, and missing the goal line in winter or bright scenes.
- [3] Around 12 states compete for one line, and answer windows the client already receives are not shown on the HUD. Player: "Why was my hit stronger just now?" The best moments of the combat system stay unexplained.
- [3] The town has functions but few places. Circles overlap at the dock, and the market and dungeons have nothing to see from afar. Player: They search a list instead of walking to a forge, a stall or a board. The town does not feel lived in.

Identity:

- Text and gauges sit directly on the scene, with ink shade behind them and no boxed frames. Source: src/styles/hud.css `.hud::before`, src/styles/base.css `:root`.
- Colour roles are fixed: ink and paper for everything, cyan for the player and souls, vermilion only for low health and danger, gold only for the awakened tier. Source: src/styles/base.css, docs/ARCHITECTURE.md (Look).
- Two typefaces only: Cormorant Garamond for titles, Be Vietnam Pro for reading text. Source: src/styles/fonts.css.
- Gauges are thin lines, lozenges and sword shapes. A new meter must reuse `Meter`, `.lozenge` or `SwordGauge`. Source: src/ui/parts/Meter.tsx, src/styles/parts.css, src/ui/hud/Vitals.tsx.
- Weapon signs are generated from the real models, not drawn by hand or taken from an icon pack. Source: docs/ARCHITECTURE.md, src/ui/parts/glyphs.ts.
- Ornament comes from the Đông Sơn drum: rings, sawtooth, long-billed birds, many-pointed star. No kanji or kana. Source: docs/concepts/prompts/common.txt.
- Keep the page structure: no xianxia frames, rows of tabs, qi bar, meridian grid or floating claim button, and no new hard keys. The pinned goal always comes before suggestions. Source: docs/mmorpg/realm-progression.md section 7.
- The guard ring stays on top of effects, allies' swords are dimmed, other players' damage numbers are hidden, and the thumb area is kept for dash, slash and volley. Source: docs/mmorpg/plan.md, "HUD và điều khiển".

Questions:

- Which facts must a player read within 1 second in a solo fight, a 4-player fight, a boss fight and a duel? For each: where does it sit at 390x844 and at 1440x900, and what does it replace?
- For every new HUD part: could the character, enemy or ground show it instead? If not, why must it be on the HUD, and when does it disappear?
- How does the player see HP and incoming danger on every page, given that online play can never slow down?
- List all 22 pages with the click count from the HUD, the town place they belong to, and the moment a new player first needs them. Which doors move, merge or stay hidden until then?
- What happens to players who already use a page when doors start to follow progress? How is that stored without changing old saves?
- Which town object stands for each service, how is it recognised from 25 m without a label, and how many draw calls does it add on High and on Low?
- How will text size, contrast and colour-blind safety be measured by a script, on which scenes, and with which limits?
- Which finished pond parts (threat arrows, `Banners`, boss lozenges, `KeyList`) are reused, and what stops them from working in the open world today?

Accept when:

- HP and an incoming-hit signal are visible on every page. How: Extend scripts/verify/world-pages.mjs: at all 20 sizes with all flags on, the HP element is on screen and not covered on each page; a scripted hit must change the picture within 200 ms.
- Daily functions are at most 2 clicks from the HUD, or 3 with a tab. How: A table of 15 functions in the page script. It clicks through each path, counts, and fails above the limit. A confirmation step for spending is counted separately.
- No text below 14 px at 390x844 at normal size, and a text setting that reaches 200 % without sideways scroll. 14 px is a compromise; the guideline asks for more. How: Read the computed font size of every visible text node in the page script, then repeat its overlap and clipping checks at 200 %.
- HUD text and important marks reach 4.5:1, large text 3:1. How: Screenshots with and without text over snow, noon, night and black water. Compare the text colour with the lightest pixels behind it and list the worst value for each element.
- The HUD stays quiet: at most 10 % of a 1280x720 frame at rest, and nothing permanent in the middle third. How: First measure today's value the same way, since it is unknown. Then compare HUD-on and HUD-off pictures solo, with 3 allies, and against an elite.
- A new character sees at most 5 menu doors in the first 10 minutes, and each new door follows an event the player took part in. No existing player loses a page. How: Scripted new hero plus an old save as fixtures: count doors at each step from `agenda()` and compare the old save's doors before and after.
- From the dock, a first-time player finds the forge, market, dungeon board and shrine without opening the map. How: Five new testers, one task each, limit 20 seconds per town service. Budgets in scripts/verify/budgets.mjs must still pass (147 calls High, 105 Low, 156 programs).

Proposals:

- **Trang không che máu** (M) The player opens the sword page in the wild. A thin HP line stays at the edge, and on wide screens the page takes one side while the world keeps moving on the other. When an enemy hits, the edge turns vermilion and one press closes the page. Reuse: `Sheet` and its page stack, `Meter`, the HP markup in Vitals.tsx, danger colours, and the `zoom` rule in hud.css as the base for a text size choice. Paths: src/ui/WorldSheet.tsx, src/ui/World.tsx, src/ui/WorldSettings.tsx, src/engine/settings.ts, src/styles/world.css, src/styles/settings.css Risk: A side page narrows long tables such as market and gear compare. On phones there is no room for a side page, so only the HP line and the danger edge apply.
- **Đội, mục tiêu, trạng thái** (M) Two friends join. Two thin jade lines with names appear under the goal, and one shortens when a friend is hit. An elite steps in and its name and bar open at top centre. A short mark beside the sword fan shows the answer window after a clean guard. Reuse: `Member` and `Frame` fields already sent to the client, `Meter`, the `.boss` bar, cracks and lozenges from src/ui/hud/BossBar.tsx, src/ui/parts/Emblem.tsx. Paths: src/ui/World.tsx, src/ui/hud/, src/styles/world.css, src/styles/small.css, src/render/worldView.ts, scripts/verify/world-pages.mjs Risk: Crowding at 390x844 and 568x320. Limit to 3 ally rows and 3 states, hide rows when alone, and hold the target for about 1 second so the bar does not jump.
- **Cửa mở theo bước** (M) A new swordsman opens Nhân vật and sees two or three doors, not nine. After the first forging, a short note says the workshop door is open. At the shrine, a class page finally lets the player try and choose a class. Reuse: `chapters`, `needs`, `agenda()`, `quest()`, the `Notes` queue, and the existing `class:` command. Paths: src/ui/WorldAdventure.tsx, src/ui/World.tsx, src/world/agenda.ts, src/world/journey.ts, a new class page in src/ui, scripts/verify/world-pages.mjs Risk: Hiding too much makes veterans think pages were removed. Open every door for heroes past the first steps, and keep one list of all doors with the reason each is closed.
- **Bến Đèn đọc được từ xa** (L) The player lands at the dock. A glowing forge, a boat stall with cloth and a lantern board stand at three separate spots, each with one person. A row of lanterns leads toward the shrine, and the goal arrow agrees with it. Reuse: Lantern, lotus, bell and boat meshes, `Model` shapes in src/render/worldModel.ts, people in worldFolk.ts, guild rack in worldWorks.ts, trail points shared with the map, arrows from src/render/beyond.ts. Paths: src/world/shore.ts, src/ui/WorldPanels.tsx, src/render/shore.ts, src/render/worldFolk.ts, src/render/worldWorks.ts Risk: Draw calls, collisions and the busy dock. Moving service points changes server rules and tests, so move the look first and the circles second.

Traps:

- Copying the reference game's look: boxed frames, white ready flashes, icon rows. The owner asked for MMORPG standards but wants the graphics to keep the project's own identity.
- Adding a second mana or XP bar, a fifth action button on touch, or new hard keys. If a thumb slot is needed, the map button could give up its place because it has two other doors; that is an owner decision.
- Treating "flag on" as "players have it". The live server has all expansion flags off, so a plan must say what is improved for today's 7 pages and what waits for a flag.
- Refusals and labels without meaning. In the video one refusal with no reason appears 64 times for about 105 s (62 of them in 37:48.1-50:51.7), and a raw text key shows each time the menu opens (0:44.65). Our refusals already give a reason; new ones must too.
- Promising free text chat to look like an MMORPG. The project left it out on purpose until someone can moderate it (docs/mmorpg/implementation-status.md, E24).
- Calling an emulated size "tested on a phone", or a green layout script "readable". No real device has been tried, and no script checks contrast or text size today.

Notes:

- No test, build, server or verify script was run for this entry. Page, tab and click counts, distances and map label sizes come from reading the code, not from playing.
- The contrast values for our HUD are a calculation: paper text over an assumed snow colour (225,232,240) with the 0.58 top shade. Text shadows and local washes were not counted, so real values may be better at the top edge and worse further down where the shade fades.
- Our HUD's share of the screen has not been measured. Measure it before setting the 10 % limit; the 8.7 % figure belongs to the reference video.
- Sources: Xbox guidelines 101, 102, 103 and 112 were read on archived pages; the current home is docs.xbox.com. The Final Fantasy XIV, Guild Wars 2 and World of Warcraft pages were read directly. The WoW post on cooldowns describes plans that may change.
- No official source was found for a maximum click count, for HP inside menus, or for a quest tracker limit. An old Final Fantasy XIV forum thread mentions 5 tracked quests, which is weak evidence. Hồn Kiếm tracks one goal, and realm-progression.md protects that rule.
- Guideline 112 adds two useful checks: a repeated control keeps the same place on every page, and a map needs a text list of its places. W3C sets 44x44 px as its stricter target size, which our page script already enforces.
- Owner decisions needed: does "no new hard keys" still hold for the character page; may the thumb map button give way to something else; should a minimap exist or do the goal arrow and lantern trails stay the answer.
- The pond settings screen already has key rebinding (src/ui/screens/Settings.tsx uses `KeyList`), and the open world reads the same saved keys, but WorldSettings.tsx offers no way to change them.

### VFX

Today:

- [pond-only] The open world draws combat with only four shared batches (arcs, glints, sparks, ribbons) plus hoof prints. None of the pond's brush strokes, ink blots, stamps, ground marks, shards or debris are used, although brush.glb is already in the set that is downloaded. (src/render/worldEffects.ts WorldEffects; src/render/assets.ts LoadedAssets.load; pond originals in src/render/vfx/strokes.ts, inks.ts, stamps.ts, brush.ts)
- [live] The player's own events are sorted first, then the nearest, before effects are made. Own effects therefore do not lose their place to a crowd (limits per frame: 6 swings, 9 bursts). (src/engine/WorldApp.ts, event sort before view.receive; src/render/worldEffects.ts receive)
- [live] Effects of other players are already reduced, but by fixed numbers: light x0.32, 2 sparks instead of 3 to 16, 9 flights instead of 18, no souls, no damage numbers, no light on the ground, nothing beyond 19 m. (src/render/worldEffects.ts receive (visibility); src/render/worldView.ts receive (e.remote))
- [missing] There is no player setting for ally effects, camera shake or hit stop in the open world. The settings panel has quality, adaptive, sound, warning colour, warning patterns, flashes, looks and rumble. (src/ui/WorldSettings.tsx parts; unused fields stops and shake in src/engine/settings.ts)
- [live] Warnings on the ground use the same geometry for the rule and for the picture, and the same ink ground shader as the pond: the fill touches the rim when the blow lands, a 0.17 s flash marks landing, a 0.16 s fade marks a cancelled blow. At most 28 are drawn, the player's own threat first. (src/world/telegraph.ts threatened, telegraph; src/render/worldThreats.ts; src/render/vfx/telegraphs.ts; src/render/vfx/threatPriority.ts)
- [live] Danger is not shown by colour alone: '!' turns into a diamond near the parry moment, there is a yellow warning option, and optional patterns (rings to parry, dots for a slam, stripes to avoid). (src/render/worldView.ts drawFx; src/ui/WorldSettings.tsx parts (patterns); src/render/palette.ts setWarning)
- [live] Every sword swing is tinted soul cyan, also the swing of a duel rival. The flying swords of all three families leave the same cyan ribbon. The pond gives each family its own light and gives the rival soot. (src/render/worldEffects.ts receive (arc.tint) and trail (tint); src/render/palette.ts FAMILY_COLORS)
- [live] When the player hits an enemy, the ground around the enemy is lit with the hostile vermilion light. The sparks and the number are coloured correctly (pale for own hits, red when hurt), only the light is wrong. (src/render/worldView.ts receive, env.flash with HOSTILE_COLOR for every 'hit')
- [missing] A wisp's shot has no projectile picture. The code that would draw a 'bolt' flight exists, but nothing in the simulation emits that event. The damage lands at once. (src/render/worldEffects.ts receive and trail ('bolt'); no emit('bolt') found in src/world or server/world)
- [live] With flashes set to off, a hit draws no halo and no sparks at all. Only the number, the health bar and the sound tell that it landed. (src/render/worldEffects.ts receive (if this.light.flash))
- [pond-only] The rules that stop a brush stroke from covering an enemy that winds up, and that cap stroke light from 3 to 1 in danger, exist only in the pond. (src/render/vfx/clear.ts (STAYS, LIGHT))
- [pond-only] There is no hit stop and no camera kick in the open world. The table that rations both per event is used only by the pond. (src/engine/feel.ts Feeling.of (used by src/engine/GameApp.ts only))

MMORPG standard:

- The player can set the strength of ally effects apart from his own effects, with at least three levels. Test: Is there a setting with three or more levels that changes only allies' effects? Yes or no. (Final Fantasy XIV (own, party, others set separately), World of Warcraft 11.2 (three levels, allies only); official; https://na.finalfantasyxiv.com/uiguide/faq/faq-other/setting_bteffect.html (read); WoW through https://www.icy-veins.com/wow/news/too-many-spells-on-screen-patch-11-2-fixes-that-with-one-simple-setting/ (search summary only))
- Hiding ally effects must never hide enemy effects, a warning, or an ally effect that helps the player such as a healing area. Test: Capture the same boss blow at every level of the setting: the warning's pixels are identical, heals stay visible. (Guild Wars 2: the option (6 June 2023) leaves enemy players and group healing visible; the patch of 27 June 2023 fixed two fights where it hid a telegraph; official; Patch notes as mirrored at https://devtrackers.gg/guild-wars-2/p/3b1906dd-game-update-notes-june-6-2023 and https://devtrackers.gg/guild-wars-2/p/6f432b3a-game-update-notes-june-27-2023)
- The picture of a blow covers the area that it can hit, and its visual weight follows its weight in play. Test: For every attack: edge of the drawn arc against edge of the hit test, difference at most 10 percent (the 10 percent is my number). (League of Legends; talk-or-dev; https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)
- A projectile is visible and shows where it is heading, even in a still picture. Test: Pause any frame while a ranged attack flies: can a person name its direction? Yes or no. (League of Legends; talk-or-dev; https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)
- Each effect has one main element that carries the message; side elements are dimmer. The brightest moment falls in the first quarter of its life, then it clears the ground. Test: In a frame strip, peak brightness is reached before 25 percent of the effect's life. (League of Legends style rules, retold by an effects school; press-or-community; https://www.vfxapprentice.com/blog/10-league-of-legends-vfx-design-tips)
- Nothing important is told by colour alone; add shape, pattern, icon, text or sound. Test: Turn a capture to grey: a tester still tells own blow, enemy warning and heal apart. (Xbox Accessibility Guideline 103; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)
- No more than about three flashes per second, and no flashing over roughly a fifth of the screen; saturated red is stricter. Test: Record 10 s of the busiest fight and count luminance jumps of 10 percent over more than 20 percent of the picture: at most 3 per second. (Xbox Accessibility Guideline 118; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118)
- Order of importance when the budget is short: warnings against me, my hits and parries, my swing, heals on me, enemy players, allies, scenery. The lowest is dropped first. Test: Fill all pools in a test: the item dropped is always from the lowest class present. (Same order as the games above imply; judgement; Own judgement from the sources above)

Video:

- A cut feels sharp because it is full size on its first frame, half as thick on the second and gone after 3 to 5 frames (50 to 80 ms). In a flurry each new cut comes at a new angle. (9:11, 9:23)
- Headroom makes effects stand out: pixels brighter than 0.7 are only 0.7 to 1.8 percent of the screen outdoors and 5 to 15 percent in single effect frames. (13:43, 23:01)
- A warning that has exactly the shape of the damage is easy to trust. The red area then grows about 6 to 10 times at impact, so landing and warning cannot be confused. (33:57.8, 48:28.3)
- Danger colour fails when the player's own effects share it: the brawler's red-pink seal looks close to the boss's red cross. (50:24.7 against 33:57.87)
- The worst clutter comes from the player's own effects, not from enemies: whirlwinds, lightning and blur hide the hero. (12:04.4)
- One sign must mean one rhythm. The same blue ring announces a 0.4 s tongue and a 0.75 s leap, and the largest losses come from a second ring 0.5 to 0.6 s after the landing. (30:58.10, 46:43.6, 18:31.75, 45:21.3)

Gaps:

- [5] The brush and ink language of the original project is missing in the open world; combat is cyan arcs, halos and sparks. Player: It could be any glowing action game. My sword does not write anything, and a kill leaves no mark.
- [4] The third cut can be a full circle or a 4 m thrust (mastery 'form'), but the light is always the same overhead arc with normal reach. Player: I hit things that my sword did not touch, and I cannot learn how far it reaches.
- [4] A wisp's shot is never drawn, and its warning circle follows the player, so walking out of it does nothing. Player: I lose health from nowhere. I walk away from the circle as with every other enemy and am still hit.
- [4] In a duel or war the rival's cuts and flying swords have my own cyan colour. Player: In the middle of a fight I cannot tell which light is mine and which one will hurt me.
- [3] My own hits throw vermilion light on the ground, the colour that is reserved for danger. Player: The ground glows red all the time, so red stops meaning 'get out'.
- [3] The swing light waits for the server. By reading the code, at 100 ms ping it appears after the predicted blade has already crossed. The project's own simulated test has 63 ms (median) from server contact to drawn effect at that ping. Player: The blade and its light are two separate things; cuts feel soft on a normal connection.
- [3] Ally strength is a hidden fixed number, and turning flashes off removes all hit effects instead of making them calm. Player: In a crowd I cannot make it calmer, and if flashes hurt my eyes I lose the sign that I hit something.

Identity:

- Cyan #6fe3ff belongs to the hero and to devoured souls, vermilion #ff4a26 to danger and enemy eyes. Everything else stays indigo, ink black, bronze, wet stone, straw and bone (docs/concepts/prompts/common.txt).
- Sword energy is a calligraphy stroke, dark ink outside and light in the core, never a neon outline; never red or orange on the player's weapons; gold only on the highest form (docs/concepts/prompts/swords-common.txt).
- One light per family: moon silver, azure with a violet edge, jade green (swords-common.txt; FAMILY_COLORS in src/render/palette.ts).
- Ink lies beneath every warning. A stroke wears away from its edges and does not fade like light. No stroke is brighter than the warning when a blow is about to land (docs/ARCHITECTURE.md, Strokes of the brush; src/render/vfx/clear.ts).
- No gore: what flies off is ink, dust, ash and soul light (BLOTS, DUST, WISPS and spill in src/render/vfx/impacts.ts).
- Lit surfaces stay below 0.96 and only true light goes above 1 and blooms, so the world stays dark and effects have headroom (docs/ARCHITECTURE.md, Look).
- No picture may promise a blow that has not been confirmed or has already fallen (docs/ARCHITECTURE.md, Flying weapons; comment at WorldEffects in src/render/worldEffects.ts).
- With reduced motion, strokes stand still and nothing turns white (docs/ARCHITECTURE.md, Strokes of the brush).

Questions:

- For each effect you add or change: who sees it at what strength (me, party, other allies, rival, enemy), and which class is dropped first when the pool is full?
- Does the drawn shape equal the hit test? Name the function that both read.
- Which existing pond file do you reuse for this effect? If none fits, why not?
- How many frames until full size, how many frames at peak, how many until the ground is clear again?
- What does the effect look like with flashes off, with reduced motion, with yellow warnings and in a grey capture?
- Which part may be drawn from local prediction and which part must wait for the server? What is shown if the server rejects the action?
- How many draw calls, pool slots and shader programs does it add at Medium and at Low, with 30 fighters on screen?
- Put the new effect next to a frame of the pond: which stroke, ink or colour rule proves it is the same game?

Accept when:

- At every level of the ally setting, enemy warnings and my own effects are the same. How: Unit test on WorldEffects and WorldThreats with a fixed event list: compare what is added for own, enemy and heal events at all levels.
- Drawn reach of each cut, circle and thrust is within 10 percent of the area that hits. How: Unit test that compares the arc shape with the reach used by cut in src/world/zone.ts for normal, circle and thrust forms.
- Vermilion appears only for danger and for damage to me. How: Test the colour passed to env.flash and arc.tint for own hit, ally hit, rival hit and enemy hit; check one capture of each by eye.
- With flashes off, a hit still shows a mark that does not flash. How: Test that one hit adds at least one ink or spark item while added light is zero.
- At 100 ms ping the light of my swing starts within 2 frames of the predicted contact frame, and hit marks still come only from server events. How: Extend pnpm verify:world:response with the time from predicted contact to drawn swing.
- With 30 participants, p95 frame time stays within 1 ms of the value before the change at Medium 1280x720 and Low 390x844. How: pnpm verify:world:profile before and after on the same machine. It records draws and frame times; from what I read it sets no draw limit, so write the limit into the plan. scripts/verify/budgets.mjs checks only the pond.
- At least 8 of 10 viewers say that a world clip and a pond clip are the same game. How: Show 5-second pairs without the HUD. The 8 of 10 limit is a judgement.

Proposals:

- **Ink returns to the open world** (M) The third cut leaves a brush stroke in the air that wears away from its edges. A falling husk breaks into ink blots, dust and a rising soul thread, and a short ink mark stays on the ground. Reuse: strokes.ts, inks.ts, stamps.ts, brush.ts, impacts.ts and the rules of clear.ts from src/render/vfx, plus brush.glb that is already loaded. Only for the player's own third cut, parry and kills first. Paths: src/render/worldEffects.ts, src/render/worldView.ts, src/render/vfx/*, behind a new flag in src/world/journey.ts Risk: About two more draw calls and more overdraw on phones. Clear must be connected to world warnings first, or strokes will cover them.
- **Colours that tell the truth** (M) My hits glow in my sword family's colour, a rival's cut is dark soot with a hostile edge, and a wisp's shot is a visible bolt that flies toward me before it hurts. Reuse: FAMILY_COLORS, the pond's rival colours, and the 'bolt' flight that is already written in WorldEffects.trail. Paths: src/render/worldView.ts, src/render/worldEffects.ts, src/world/zone.ts (emit bolt, family on hit), src/world/wire.ts (append only) Risk: If damage waits for the bolt to arrive, parry timing and balance change. Draw the bolt during the end of the wind-up first, without moving the damage tick.
- **Ally effects setting** (S) In the settings, 'Hiệu ứng đồng đội' offers Đủ, Giảm and Tối thiểu. A crowded gate becomes calm at once while warnings and my own cuts stay as they were. Reuse: The existing visibility factor and the event sort; the strength choice control in the settings panel. Paths: src/engine/settings.ts, src/ui/WorldSettings.tsx, src/render/worldEffects.ts Risk: Hiding too much. Rivals, heals on me, parries and all warnings must be on a list that is never reduced.
- **The light sits on the blade** (S) At 100 ms ping the arc appears exactly as the blade crosses. The hit mark follows when the server confirms. Reuse: LocalMotion already predicts the pose; SLASH.hitAt gives the frame. Paths: src/world/prediction.ts, src/render/worldEffects.ts, src/engine/WorldApp.ts Risk: A double arc when the server event arrives, or an arc for a rejected swing. Match by action number and fade a rejected one.

Traps:

- Do not copy the video's white whole-screen flashes or its red and orange player effects. They break the flash limit and the danger colour of this game.
- Do not draw a hit, a soul or a kill before the server confirms it. Only the swing itself may be predicted.
- Hit stop is a local picture and sound only. Never slow the shared clock, and ration it as feel.ts does.
- Do not add an ally setting that also fades warnings or rivals. Guild Wars 2 had to repair exactly that.
- Do not add effect kinds in the middle of the list in src/world/wire.ts. Kinds are sent by their index, so only append.
- More particles are not a better standard. A new effect must say which older one it replaces or why the screen stays readable.

### Animation

Today:

- [live] ronin.glb holds 30 clips and the open world plays 12: idle, run, dash, cast, guard, parry_1, hurt, death, slash_1, slash_2, slash_3, title (greeting). Unused are prowl, ride, point, point_home, recall, awaken, issen, sheathe, poised, draw, parry_2, bear, myriad, thrust, whirl, rise, iai_windup, iai. (clip list read from ronin.glb; animate( calls in src/world/zone.ts; src/render/worldActor.ts pose)
- [flag] vophu.glb (fist fighter) holds 18 clips: 17 borrowed from the ronin, and 'rush', which is a copy of the ronin's thrust. The world plays 12. He therefore punches with sword cuts. (scripts/vophu/build.mjs BORROWED; phase 3 in docs/mmorpg/classes.md; flag 'classes')
- [pond-only] husk, wisp and brute hold 8 clips each and the world plays 5: idle, move, the wind-up, the strike, spawn. Their hurt, stagger and death clips are never played. (clip lists read from husk.glb, wisp.glb, brute.glb; src/world/zone.ts lines 881, 904, 958)
- [pond-only] warden.glb holds 18 clips and the world plays 5: idle, move, cleave_windup, cleave, spawn. Art, barrage, cleave_back, leap, roar, summon, stagger and death are unused. gate.glb has no clips; its doors are turned by code. (clip lists read from warden.glb and gate.glb; src/world/zone.ts animate calls)
- [missing] A killed enemy disappears in the next server frame. Visibility needs hp above 0, so nobody receives a dead body; one halo and 12 sparks are all that is left. (src/world/zone.ts line 336; server/world/interest.ts Interest.frame)
- [live] The own fighter has separate legs and torso, a run cycle driven by the metres moved, lean, planted feet, cloth, afterimages and blends of 0.02 to 0.45 s. (src/render/actors/roninMotion.ts, lead.ts, sway.ts; src/render/worldActor.ts)
- [live] All other fighters and enemies use one layer with a fixed 0.09 s blend. Loops run on time, not on distance, and all start at the same phase. (src/render/worldActor.ts pose (motion.play(clip, 0.09), elapsed % seconds))
- [live] Beyond 16 m poses are refreshed 15 times per second, but a change of action or a warning is never delayed. The pond decides by size on screen instead. (src/render/worldActor.ts line 236; src/render/actors/enemies.ts (cadence))
- [live] Own timing at 60 frames per second: cuts last 24, 24 and 31 frames, contact comes at 34 percent (about frame 8, 8 and 11). Cast lasts 18 frames and the swords leave on its first frame. (src/world/zone.ts slash and cast; SLASH.duration and SLASH.hitAt)
- [live] Cancel and buffer: dash cancels everything, guard cancels a cut, cut and cast wait for the current action. A cut is remembered for 12 frames, a cast for 30, a dash for none. The pond does remember a dash. (src/world/zone.ts lines 663 to 757; src/game/player.ts line 66 dashBuffer)
- [live] Enemy wind-ups are 40 frames for husk, brute and warden, 50 for the wisp, 60 for the gate. The brute's clip is made for 0.95 s and is played 1.42 times too fast; the warden's for 0.90 s, 1.35 times too fast. (src/world/telegraph.ts windup; clip lengths read from the model files)
- [live] The third cut always plays slash_3, also when it is a full circle or a 4 m thrust. The fitting clips whirl and thrust are already in both player models. (src/world/zone.ts line 757 ('slash_' + p.combo); src/world/prediction.ts LocalMotion)

MMORPG standard:

- Every attack is readable as opening pose, strike and return, and the opening pose shows by its outline which attack is coming. Test: Show the middle frame of each wind-up as a black shape: a tester names the attack in at least 8 of 10 cases (the limit is my number). (Dark Souls 3 analysis; press-or-community; https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- A warning must leave time for human reaction (about 240 ms in the model that the article uses, slow people more), plus ping, plus the move itself. For this game: at least 550 ms left on the player's screen at 180 ms ping, and more for heavier blows. Test: 5th percentile of remaining warning time in pnpm verify:world:response is at least 550 ms at 180 ms ping; docs/mmorpg/playtest.md records 552 to 555 today. (Dark Souls 3 analysis for reaction time; the 550 ms limit is mine; judgement; Reaction parts from https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- The cancel table is written down per move: which action may interrupt it, from which frame to which frame. Defence is open for longer than attack. Test: Is there one table with a from-frame and to-frame for every move and every cancel, and does a test read it? Yes or no. (God of War; talk-or-dev; https://www.gamedeveloper.com/pc/combat-canceled-i-god-of-war-i-action-game-design)
- A press that comes slightly early is remembered and runs when the window opens; a later command replaces it. This holds for defence too. Test: Press dash 100 ms before its cooldown ends: does it come out on the first allowed frame? Yes or no. (God of War (buffered input); Super Smash Bros. with about 10 frames; talk-or-dev; https://www.gamedeveloper.com/pc/combat-canceled-i-god-of-war-i-action-game-design ; https://www.ssbwiki.com/Buffering (search summary only))
- Step length follows real speed (speed divided by the speed the clip was made for), so feet do not slide. Test: A planted foot moves less than 5 cm on the ground during its contact, for the player, the nearest others and the brute (5 cm is my number). (Unreal Engine stride warping; official; https://dev.epicgames.com/documentation/en-us/unreal-engine/pose-warping-in-unreal-engine)
- Animation cost is shared by importance: the near ones update every frame, far ones less often with interpolation, and chosen ones are never skipped. Test: With 30 fighters: actors within 10 m update every frame, far ones at 10 to 15 per second, and a wind-up starts on the frame it arrives. (Unreal Engine Animation Budget Allocator (time budget, significance, never-skip flag); official; https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-budget-allocator-in-unreal-engine)
- Every hit has an answer in the victim's body within 2 frames of the hit event, and every death has an end that can be seen. Test: Frame-step 20 hits and 20 kills: pose changes within 2 frames in all; no body vanishes while standing. (Common in action games; no source with a number found; judgement; Own judgement; the pond already does both)
- A heavier blow has a longer wind-up than a light one from the same family of enemies, and no clip is played faster than 1.15 times its made speed. Test: Table of wind-up time, damage and playback speed per enemy: time rises with damage, speed is between 0.85 and 1.15. (The video shows wind-up growing with effect size; judgement; Own judgement with the measured video)

Video:

- The basic attack takes 16 to 18 frames of anticipation, the arc is white for 1 to 2 frames, then the pose is held for 8 to 10 frames. The held pose makes the cut feel heavy. (6:43, 9:11)
- After the slow first cut the hits speed up: gaps of 12, 17, 5, 5, 4 and 5 frames. Change of rhythm is what makes the flurry exciting. (9:11, 9:23)
- Wind-up grows with effect size up to about half a second: lance 8 frames, plant wave 21 to 22, totem 26, whirlwind 30 to 31, ultimate 27 to 32. (13:38.4, 22:02.4)
- The strongest skill takes 37 to 44 frames of wind-up and pays it back with rows of cuts 4 to 6 frames apart and a camera kick of 6 to 8 pixels. (9:47.0, 10:55.5)
- A long move with no way out punishes the player: a full charge holds him for about 5.5 s in a class without a guard, and the poison breath takes 207 health at the end. (31:47.1, 31:52.2)
- A dodge that works is confirmed at once by a white ghost and a word, so the player learns the timing. (6:43.7, 18:10.6, 45:03.7)

Gaps:

- [5] Enemies do not flinch, stagger or die on screen, although the clips are in the files that are already downloaded. Player: I am cutting statues that suddenly vanish. The kill, the best moment of a hunting game, is empty.
- [4] A dash that is pressed a moment too early is lost. Player: I pressed dodge and died. The game ate my input.
- [4] The circle and thrust forms of the third cut use the overhead cut clip. Player: I earned a new technique and my hero moves as before.
- [4] A brute's slam and a warden's sweep have the same 0.67 s as a husk's claw, and their clips are sped up to fit. Player: The giant swings like a small one. I cannot read weight, so a boss feels like a large ordinary enemy.
- [4] The fist fighter has no movement of his own: cuts are sword cuts and the rush is the sword thrust (behind the flag 'classes'). Player: The second class is the first class without a sword.
- [3] The warden uses 5 of 18 clips; roar, leap, summon, barrage and stagger are idle. Player: I have seen the whole boss after ten seconds.
- [3] Other players and enemies have no separate legs and their steps run on time. The brute's walk is made for 1.45 m/s and he moves at 2.1 m/s. Enemies that start together step together. Player: Other people skate over the lake while they cut, and a group marches like copies.

Identity:

- The ronin's clips are written as keys in code, with planted feet and an edge that looks where the cut goes. New clips are made the same way, not bought from a library (docs/ARCHITECTURE.md, The ronin; scripts/ronin/clips.mjs).
- The sword takes the shortest way between two poses, and the scarf and cloth follow it (src/render/actors/lead.ts, src/render/actors/sway.ts).
- Characters must be read from above by their shape: straw hat, scarf, lantern, drum ornament (docs/concepts/prompts/common.txt).
- The dead turn to ink, dust, ash and soul light. No blood and no lying corpses that stay (docs/concepts/prompts/common.txt; src/render/vfx/impacts.ts).
- Weight comes from the pose, a short stop and the ink, not from shouting effects. The stop is rationed to one in 0.28 s (src/engine/feel.ts).
- The simulation decides, the animation shows. The picture may never change when a blow lands (src/world/telegraph.ts feeds both).
- A stopped or cancelled enemy blow is shown as cancelled, so a parry is always readable (cancel fade in src/render/vfx/telegraphs.ts).

Questions:

- Give a table for every move that you touch: anticipation, contact and recovery in frames at 60 per second, and playback speed against the made length of the clip.
- Which action may cancel it, from which frame to which frame, and which press is remembered for how many frames?
- Which clip already in the model fits? Only if none fits: which keys do you add in scripts/ronin/clips.mjs?
- What does the victim's body do in the first 2 frames after the hit, and what may a hit not interrupt?
- How is the death shown when the server no longer sends the body, and how is it matched to the right enemy?
- How far do planted feet slide at the real speed, for the player, for other players and for each enemy?
- What happens at 100 and 180 ms ping, and when the server rejects the predicted move?
- Does this change XP per hour on any route? If a wind-up changes, show the balance run; the two routes must stay within 10 percent.

Accept when:

- 100 percent of kills within 16 m show the death clip and then ink or ash; the body is gone within 1.5 s and cannot be targeted or block anyone. The warden may use his full 2.4 s. How: Unit test for the client's list of falling bodies, plus a 30-kill browser recording.
- A hit starts the hurt pose within 2 frames, and never interrupts or hides a wind-up. How: Unit test on WorldActor: hit during idle or move changes the clip; hit while warn is set does not.
- A dash pressed up to 9 frames early comes out on the first allowed frame, in prediction and on the server alike. How: Tests next to tests/world/prediction.test.ts and tests/world/fist.test.ts with the same key sequence on both sides.
- The third cut plays whirl for the circle and thrust for the lunge, and contact stays at 34 percent. How: Zone test that reads p.anim for both forms, and a frame strip of each.
- No enemy clip plays faster than 1.15 times its made length, and wind-up time rises with damage. How: Test that reads clip lengths from the models and compares them with windup in src/world/telegraph.ts.
- XP per hour of the two hunting routes stays within 10 percent, and warning time left at 180 ms ping is at least 550 ms (5th percentile). How: pnpm verify:world:balance and pnpm verify:world:response.
- With 30 participants, p95 frame time stays within 1 ms of the value before the change on Medium and Low. How: pnpm verify:world:profile before and after on the same machine.

Proposals:

- **Enemies that feel the sword** (M) A husk jerks back at the first cut, sways at the second, falls at the third and burns away to ash and a thread of soul light. Reuse: hurt, stagger and death clips that are already in husk, wisp, brute and warden; the ink and dust of src/render/vfx/impacts.ts; repeat damping from src/render/actors/flinch.ts. Paths: src/render/worldActor.ts, src/render/worldView.ts; maybe a short stay for the dead in src/world/zone.ts and server/world/interest.ts Risk: Matching a death to the right body, because I saw no actor id in the effect record of src/world/wire.ts. Keep the flinch a picture only, so balance does not change.
- **A third cut worth learning** (S) With the circle form the hero spins and the light goes all the way round. With the thrust he drives 4 m forward in one line. Reuse: whirl and thrust clips in both player models; swing shapes in the effect kit. Paths: src/world/zone.ts, src/world/prediction.ts, src/render/worldActor.ts, src/render/worldEffects.ts Risk: The clip's contact frame must be moved to 34 percent. New animation names on the wire must be appended, never inserted.
- **A dodge that listens and blows with weight** (S) The dash comes out even when pressed a little early. The brute lifts his arms visibly longer than a husk before he slams. Reuse: The cut buffer in zone.ts as the pattern; the pond's dashBuffer; made clip lengths of about 57 frames for the brute and 54 for the warden. Paths: src/world/zone.ts, src/world/prediction.ts, src/world/telegraph.ts windup Risk: Longer wind-ups make brutes easier and change XP per hour. Do the dash buffer first, alone; change wind-ups only together with a balance run.
- **Feet that hold and fists of his own** (L) The nearest players run without sliding and can cut while their legs keep walking. The fist fighter throws three real punches and a rush of his own. Reuse: RoninMotion for the nearest few others; the pond's gait by distance and phase by id in src/render/actors/enemyView.ts; key-frame clips in scripts/ronin/clips.mjs. Paths: src/render/worldActor.ts, src/render/actors/*, scripts/vophu/build.mjs, flag 'classes' Risk: Bone work per frame on phones: limit the layered body to the nearest 4 to 6 fighters. Feet and fists should be two separate deliveries.

Traps:

- Do not trust the table in the draft research that says enemies' death is played in the open world. It is not; the body is dropped.
- Do not buy or generate a general animation pack first. 18 ronin clips, 13 warden clips and the hurt, stagger and death clips of all enemies are finished and unused.
- Do not let a flinch stop an enemy's wind-up by accident. That would be a balance change hidden in an animation task.
- Do not lower the update rate of an actor that is about to strike, however far away it is.
- Do not lengthen recovery to make a blow feel heavy without a cancel into dash and guard.
- Do not judge animation from a single screenshot. Ask for a frame strip or a recording at real speed, also at 100 ms ping.

Notes:

- All paths are relative to D:/METAGRIT/soul-stealer-rpg/.claude/worktrees/gameplay-video-analysis-cbf569. Line numbers belong to commit ac2364c.
- Clip lists and clip lengths were read out of the model files with a script. Foot speeds were measured from toe bones; husk and wisp have no such bones, so their sliding was not measured. No game, test, build or load run was started.
- The late swing light at 100 ms ping is a conclusion from the code and from the project's own simulated numbers in docs/mmorpg/playtest.md. It was not measured on screen, so the plan should measure it first.
- WoW and Smash Bros. facts come from search summaries, because Icy Veins blocked reading and the Smash page was not opened. The Guild Wars 2 notes were read on a mirror of the patch notes. The Riot style guide itself redirects to the home page; its rules are quoted from an effects school.
- No source with a number was found for telegraph length in an MMORPG. The 550 ms limit is a judgement built from human reaction time, ping and today's measured value.
- No official ally opacity setting was found for Lost Ark, Throne and Liberty, Black Desert, Diablo IV or Path of Exile. The master prompt should not claim one.
- Best order by value for cost: enemies' hurt and death, dash buffer, third-cut clip and light, own-hit light colour, ally effects setting, then ink strokes, then feet and fist clips.
- VFX and Animation share two jobs: enemy death (clip plus ink) and the third cut (clip plus light). They should be planned as one delivery each, not twice.

### Collision and impact (Va chạm)

Today:

- [missing] A struck enemy never flinches, never moves and never loses its attack. It only gets a white flash, sparks, a number and a sound. Checked in a headless run: a husk hit by the third cut during its wind-up went from 66 to 41 hp, moved 0 m and kept its attack. (src/world/zone.ts Zone.resolve; src/render/worldActor.ts WorldActor.pose)
- [pond-only] VERIFIED: the hurt and stagger clips of husk, wisp and brute (the warden has stagger only) are in the shipped GLB files but are never played in the open world. Only players ever get the 'hurt' animation. WorldActor.pose would play the clips if the server sent the name, and the motion row already carries anim, until, x and z. (public/assets/husk.glb, wisp.glb, brute.glb, warden.glb; src/world/zone.ts Zone.hurt; src/render/worldActor.ts; src/world/wire.ts)
- [live] The only interrupt is a piercing sword on a wisp that is winding up. The bolt is cancelled, but the body keeps showing the wind-up pose until its old end time, so the player cannot see that it worked. (src/world/zone.ts Zone.land)
- [pond-only] Bodies have no size. Three husks pulled in a line ended 0.08 to 0.16 m apart, and a player can stand inside a brute. One plain cut hit 12 of 12 stacked husks, because a cut has no target limit. (src/world/zone.ts Zone.enemyStep, Zone.cut; the pond has separate and makeWay in src/game/enemies/index.ts)
- [live] Solid terrain is only 7 stones, the map edge and the ice cleft of the lake. Trees, lanterns, bells and the gate are picture only. An enemy that walks home ignores even the stones: one passed through the exact middle of a stone. (src/world/shore.ts constrain, move, stones; src/render/shore.ts; src/world/zone.ts Zone.enemyStep)
- [live] Danger is honest: the server hit test and the ground marker use the same shape, and a guard gets a latency credit of at most 6 ticks (100 ms). At most 3 melee and 2 ranged enemies wind up against one player. (src/world/telegraph.ts threatened, telegraph; src/world/timing.ts guardAt; src/world/zone.ts Zone.enemyStep)
- [live] The player's own pose starts at once, but the swing arc, spark, sound and number wait for the server and for the 15 per second frame. Measured without jitter: the news of an own hit comes 0-50, 67-117, 100-150 and 167-217 ms after the local hit frame at RTT 0, 50, 100 and 180. (src/world/prediction.ts LocalMotion; src/render/worldEffects.ts receive; server/world/region.ts step)
- [live] Position repair pulls 45 percent toward an old server position and does not replay unconfirmed input. After the stick is released the hero slides 0.32, 0.53 and 0.96 m at RTT 50, 100 and 180. plan.md already asks for replay. (src/world/prediction.ts LocalMotion.receive; docs/mmorpg/plan.md 5.4)
- [pond-only] One perfect guard turns exactly one blow. A second blow 0 to 30 ticks later always hurts, and nothing protects the player after a guard, while being hit gives 0.7 s of safety. The pond keeps the sword ready for 0.32 s. (src/world/zone.ts Zone.strike, Zone.hurt; src/game/parry.ts turnsAside)
- [live] A hurt player plays a 0.3 s flinch but still walks at the full 6.4 m/s, is not pushed, and can dash out. Poise only saves the third cut and the rush of the fist class. (src/world/zone.ts Zone.hurt, Zone.heroStep; src/world/callings.ts craftsmen)
- [pond-only] No camera shake, camera kick or hit stop exists in the open world. The feel table is used only by the pond app. The world settings have no line for shake or stops. Rumble fires only for an own guard and an own hurt. (src/engine/feel.ts Feeling.of; src/engine/WorldApp.ts feedback; src/ui/WorldSettings.tsx parts)
- [missing] In dungeons a shielded guardian answers a blow with nothing: no number, spark or sound. When it is open, every member sees the sum of the whole party as his own number (two blows of 15 showed 30 to both). (server/world/encounter.ts Encounter.damage; src/world/zone.ts Zone.resolve, effectsFor)

MMORPG standard:

- Normal enemies react to hits, heavier hits react more, and the game limits how often one enemy can be staggered. Named or elite enemies are harder to stagger. Test: Does every non-boss enemy show a reaction to a hit? After 2-3 staggers in a row, is it steady until about 2 s without a hit? (New World; official; https://newworld.com/en-us/game/releases/season-of-opportunity)
- The limit on control is counted on the target and shared by everybody who hits it, so 20 players cannot lock one creature by taking turns. Test: With 1, 4 and 20 attackers, is the share of time in stagger the same within a small margin and under a written cap? (World of Warcraft; press-or-community; https://warcraft.wiki.gg/wiki/Diminishing_returns)
- A boss is not staggered by one skill. Control wears down a visible break state, stronger control takes more, and a broken boss is weak for a few seconds. No player can waste another player's control. Test: Can a player see how close the boss is to breaking, and does every heavy blow add to it whoever strikes first? (Guild Wars 2; official; https://www.guildwars2.com/en/news/meet-the-wyvern-in-guild-wars-2-heart-of-thorns/)
- The own move is shown at once. The server decides, and the client plays unconfirmed inputs again on top of each server state, so corrections are small and rare. Test: At RTT 100, is the slide after releasing the stick at most 0.15 m, and is a visible snap rarer than once per minute? (Valorant; talk-or-dev; https://www.riotgames.com/en/news/peeking-valorants-netcode ; https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html)
- Hide delay with an instant picture and sound that change nothing in the simulation. The result (damage, death, reward) still waits for the server. Test: Is there an own arc and whoosh within one drawn frame of the local blade moment, at any RTT? (Method described by a former Blizzard and ArenaNet lead programmer; talk-or-dev; https://www.codeofhonor.com/blog/reducing-perceived-latency/)
- Give each player a budget of attackers. Waiting enemies stand on places round the player, and their attacks have cooldowns so that the same blows do not fall together. Test: Count attackers per target and the time between two blows on one player. Is there always time for a second answer? (Kingdoms of Amalur: Reckoning; talk-or-dev; http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter28_Beyond_the_Kung-Fu_Circle_A_Flexible_System_for_Managing_NPC_Attacks.pdf)
- Hit stop has an upper limit, gets shorter when many fight at once, and the body may shake while its hit area stays still. Test: Is the longest stop written down, is it rationed in crowds, and does the server clock never change? (Super Smash Bros.; talk-or-dev; https://sourcegaming.info/2015/11/11/thoughts-on-hitstop-sakurais-famitsu-column-vol-490-1/)
- Camera shake can be switched off, and vibration is never the only sign of an event. Test: With shake, stops and rumble all off, can the player still tell hit, guard, shield and hurt apart? (Xbox Accessibility Guidelines 117 and 110; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117)

Video:

- No damage numbers at all. Short words of about 0.7 s appear only for exceptions: block, offset, immune, evade. Every special answer has a word, which our shielded guardian does not have. (1:31.6, 5:41.95, 10:40.55, 10:43.0)
- Camera shake marks the heavy class only. The brawler run has 48 clear shakes, the other three runs 4, 4 and 1. Shake keeps its meaning because light classes do not use it. (38:24.2, 42:52.6, 44:27.7, 50:23.0)
- A cut is mostly preparation and hold: 16-18 frames before the blow, a full white arc for 1-2 frames, then the pose is held for 8-10 frames. The held pose gives weight without stopping time. (6:43, 9:11)
- The broken state of a boss is shown by a shield icon beside its life bar that goes out only while it is broken, for a fixed 3.3, 5.3 or 10.3 s. (9:52.3-9:55.6, 35:43.6-35:48.9, 50:17.7-50:28.0)
- Do not copy: the deadliest toad hit is a late second beat 0.5-0.6 s after the landing and takes 48-59 percent of the life bar, with no sign that fits its size. Our second blow after a guard has the same problem. (18:31.75, 19:01.55, 45:21.3)
- Do not copy: in 7 of 7 toad landings the sound comes 75-180 ms after splash and shake. Picture, sound and shake of one blow should start together. (toad landings, for example 31:17.2)

Gaps:

- [5] Enemies do not react to being hit. Player: I am cutting a picture. Only the life bar tells me that I hit, and a heavy blow feels the same as a light one.
- [4] The confirmation of an own hit comes 100-150 ms after the blade has passed at RTT 100, and even the swing arc waits for the server. Player: The sword passes through first, then the hit happens. The game feels heavy although my hero moves at once.
- [4] A perfect guard is punished by the next blow. In a camp of four, 48 percent of blows came within 20 ticks after another one. Player: I did the hard thing right and still lost health.
- [4] A shielded guardian is silent, and party damage is shown as the player's own. Player: Is the game broken, or am I doing it wrong? And how much of that number was me?
- [3] Enemies melt into one body. Player: I cannot count them or see who winds up, and one cut hits all of them.
- [3] The hero slides and is pulled back, because unconfirmed input is not replayed. Player: I stop at the edge of a danger marker and drift into it.
- [3] No camera or hand weight, and no setting for it. Player: A great blow and a light cut look the same. The original pond feels stronger than the new world.

Identity:

- Blood is ink: what flies off a struck body is dark ink and ash, and the light belongs to the blade (comment on spill in src/render/vfx/impacts.ts). The open world shows only sparks today, so bringing the ink back is a return to the original, not a new style.
- Cyan is the player and souls, vermilion is danger. A hit spark is never red, and a warning is never cyan (docs/ARCHITECTURE.md, Look; src/render/palette.ts).
- No stroke may hide who winds up. Warnings lie above ink (docs/ARCHITECTURE.md, Strokes of the brush).
- Stops are rare: at most one per 0.28 s, and a perfect guard outweighs every other blow (src/engine/feel.ts, src/engine/GameApp.ts freeze). Online, a stop is local picture and sound only (docs/mmorpg/plan.md).
- All numbers for weight live in one table, Feeling.of in src/engine/feel.ts. The open world should read the same table and not start a second one.
- After a flinch a body is steady for 1 s, after a stagger for 1.3 s (STEADY_AFTER_HURT, STEADY_AFTER_STAGGER in src/game/enemies/common.ts). Nobody is locked for ever.
- Weight has meaning: husk 1, wisp 0.9, brute 4, gate and warden cannot be moved (WEIGHT in src/game/combat.ts). Pierce answers the wisp, and only heavy blows shake the brute.
- The player's settings have the last word, and less motion turns shakes off (docs/ARCHITECTURE.md, How a blow feels).

Questions:

- For each pair of enemy and blow (light cut, third cut, slash, pierce, crush, fist rush, perfect guard): is the answer nothing, flinch, push or stagger? Give seconds and metres, and say which ones cancel a wind-up.
- How is the limit per creature counted and shared by all attackers? What is the highest share of time that 1, 4 and 20 players can hold one enemy?
- When a wind-up is cancelled, which fields are cleared in the same tick (warn, until, anim, marker, attacker slot), and how does the player see that he caused it?
- Which bodies push which? State it for enemy-enemy, enemy-player, player-player and body-terrain, with the reason and the tick cost at the largest crowd.
- At the moment the own blade lands, what is shown from prediction and what waits for the server? What does the player see when the server says that it missed?
- What happens to a second blow that arrives within 0.32 s after a perfect guard, for one enemy, for three enemies and for the twin guardians?
- What does every blow without damage say (shield, immune, out of reach, dodged) in picture, word and sound?
- Flags are per hero but enemies are shared. Who switches the reaction on for an enemy that two players with different flags are fighting, and how do XP per hour and boss time change?

Accept when:

- Every non-lethal hit on a husk or wisp outside its steady time starts a reaction clip. A brute reacts only to heavy blows. A cancelled wind-up removes marker, pose and blow in the same tick. How: Unit test on Zone in tests/world: one case per enemy and blow, checking anim, until, warn and hp, plus no strike afterwards.
- One enemy spends at most 35 percent of its time in flinch or stagger with 1, 4 and 20 attackers, and still finishes attacks. How: Seeded headless run of 120 s for each group size. The 35 percent is a starting number and the owner may change it.
- The own arc and whoosh start within one drawn frame of the local blade moment, and the server's answer is shown within 120 ms at p95 with RTT 100. How: Extend scripts/verify/world-response.mjs, which measures only the guard today, with a hit event at RTT 0, 50, 100 and 180.
- Two living enemies are never nearer than 80 percent of their summed body radii for longer than 0.5 s, and no enemy ever stands inside a stone. How: Headless run with a player who pulls a full camp in a line and in a circle, then lets it walk home. Check every tick.
- After the stick is released the hero slides at most 0.15 m at RTT 100, and he never enters a danger marker that he had stopped before. How: Test on LocalMotion with delayed frames, next to tests/world/prediction.test.ts.
- No silent blow: each blow on a shielded guardian gives one word, one sound and one spark, and each member sees only his own number. How: Test on Encounter with two members: count events per member while shielded and while open.
- Both hunting routes stay within 10 percent XP per hour, the run is the same for the same seed, and draw calls and triangles stay inside scripts/verify/budgets.mjs. How: scripts/verify/world-balance.mjs before and after, a determinism test with two equal runs, and the existing budget check.

Proposals:

- **Quái biết đau (enemies feel it)** (M) The first cut makes a husk jerk back a little, the third cut throws it off its feet and its red marker goes out. A brute ignores light cuts and bends only under a heavy blow. Reuse: Clips hurt and stagger that already ship; interrupt, WEIGHT and the STEADY times of the pond; constrain for the push. No protocol change. Start: flinch 0.25 s and 0.25 m without interrupt, stagger 0.6 s and 0.8 m with interrupt. Paths: src/world/zone.ts (resolve, land, enemyStep), src/world/journey.ts (flag), src/render/worldActor.ts, tests/world Risk: Fights become easier and XP per hour moves. Needs the shared limit from the first day, a decision on per-hero flags, and a rule for pushes near leash, stones and water.
- **Đòn chạm tay (the blow reaches the hand)** (M) The arc and whoosh come with the arm, and ink flies the way the blade went. A third cut nudges the camera, and a perfect guard holds the picture for a breath. Reuse: Feeling.of, the ink recipes in vfx/impacts.ts, the shake and punch of render/camera.ts, the urgent frames that guards already use, the pond's settings for stops and shake. Paths: src/engine/WorldApp.ts feedback, src/render/worldView.ts, src/render/worldEffects.ts, src/world/zone.ts emit, src/ui/WorldSettings.tsx Risk: Double arcs when prediction and server both draw; more early frames cost bandwidth in crowds; motion sickness if shake is not rare.
- **Thân thể có chỗ đứng (every body has its place)** (M) Three husks spread round the player instead of melting together. One steps in while the others wait outside, and a second blow right after a perfect guard is turned too. Reuse: separate, director.ts (goesRound, shots 0.35 s apart), turnsAside with 0.32 s, body radii in src/game/config.ts. Paths: src/world/zone.ts enemyStep and strike, src/world/shore.ts, server/world/encounter.ts (twin beats), tests/world Risk: Tick cost grows with crowds, so compare only near neighbours. Wide cuts hit fewer bodies, which moves the XP of both routes.
- **Khiên biết trả lời, chân không trôi (shields answer, feet do not slide)** (M) A blow on a closed guardian rings, throws grey sparks and shows one short word that says it is shielded. My number is mine alone. The hero stops where I let go. Reuse: The word drawing in worldView.drawFx that guards use, the optional fields of Effect, the unused shield colour idea of the pond numbers (WARD_FACE), the replay rule already written in plan.md 5.4. Paths: server/world/encounter.ts, src/world/zone.ts resolve and effectsFor, src/world/prediction.ts, src/render/worldView.ts Risk: Input replay touches every movement case (dash, rush, stones), so ship it apart from the shield answer, which is small and safe.

Traps:

- Starting a reaction clip without clearing warn and until leaves a red marker without an attack, or an attack without a marker. The wisp already has a small form of this bug.
- Letting a hit stop touch the server clock, the warning clock or other players. Hold only the drawn body, and never while a danger marker near the player is running out.
- Balancing stagger with one player. Twenty players will lock every enemy unless the limit belongs to the creature.
- Making players block each other. It invites griefing at the dock and the gate, and plan.md says players walk through each other there.
- Adding flinch, push or interrupt to duels (server/world/spar.ts) as a side effect. Duels need their own rules and their own test.
- Counting on vibration for feedback on phones. iOS Safari does not support navigator.vibrate, so picture and sound must carry the message.

Notes:

- The numbers about reactions, crowding, guard and delay come from my own headless runs of the real Zone, Encounter and LocalMotion code with ideal delay and no jitter. Scripts: D:/claude-tmp/claude/s/373194851638/scratchpad/areas/impact/sim.mjs, sim2.mjs, sim3.mjs, sim4.mjs. Real networks will be worse.
- The clip names were read from the GLB files themselves and a search over src/world, server/world and the world renderer found no use of the enemy hurt or stagger clips. I did not look at the clips in motion.
- docs/mmorpg/playtest.md gives a good confirm time for the guard (74.93 ms at p95, RTT 100). That is for the guard only, because guards are sent early. Own hits are not, so do not quote that number for hits.
- Starting values for flinch, push, the 35 percent stagger cap, the 80 percent body distance and the 0.15 m slide are my judgement. They need a playtest.
- Suggested order: shield answer first (small and safe), then enemy reactions, then local feel, then bodies and places, then input replay.
- I found no developer source for body blocking between players. The advice against it rests on plan.md and one press article from 2008 that did not load again when I rechecked it, so treat it as judgement.
- The World of Warcraft rule comes from a community wiki. A web search result also pointed to official development notes with changed player limits, but I did not open them, so check the current numbers before quoting any.
- The video lessons follow verdicts.txt. Draft claims about one spark per struck body and about the length of hit stop were not independently checked and are left out.

### SFX and music

Today:

- [live] All sound is made in code. There are 44 recipes, nothing is downloaded, and everything pitched is tuned to D4 (293.66 Hz). The open world loads the same bank as the pond. I rendered the bank: it is 59.9 seconds long, and a test fails at 60. (src/audio/sounds.ts SOUNDS, ROOT; src/audio/dsp.ts; tests/audio.test.ts 'stay small enough for a phone')
- [live] The world can play only 11 of the 39 effect recipes (5 more are music instruments): slash, cut, hurt, catch, gain, soul, dash, volley, ash, cleave, and rank on level up. The choice is an if-chain inside a private method, not a plain tested function like the pond's cueFor. Its last branch, 'bolt', never runs because no server code emits that event. (src/engine/WorldApp.ts feedback() and the 'hero' branch in the constructor; src/world/zone.ts emit() callers; server/world/spar.ts)
- [missing] Enemy wind-ups and enemy strikes make no sound. The server sends a wind-up only as Pose.warn, and strike() emits nothing when it misses. The time to react is 0.67 s (husk, brute, Warden, duel), 0.83 s (wisp) and 1.0 s (gate). The page already works out who threatens me and how many ticks are left. (src/world/telegraph.ts windup(); src/world/zone.ts enemyStep(), strike(); src/render/worldThreats.ts WorldThreats.active)
- [pond-only] No music, wind, rain or drone in the world. WorldApp sets music volume to 0 in both places where it sets volumes and never calls Soundscape.update(). Wind, rain and drone hang on the music fader, so they are gone too. Neither the code nor the commit that added it gives a reason. (src/engine/WorldApp.ts set(), constructor: setVolumes(0, ...); src/audio/Soundscape.ts update(), createMixer())
- [pond-only] The score is ready: moods calm, fight, boss and hush, three heat levels, one theme per lord, a tune after a boss win, a lament after death and a soft pulse at low life. It needs only a small Scene object, but sceneOf() reads the pond's SimState. (src/audio/music.ts Scene, sceneOf(), Composer; src/audio/themes.ts THEMES, FIGHT, HOMECOMING, LAMENT, PULSE)
- [live] Other players are already softened: remote events play at 0.34 (about -9 dB), nothing beyond 12 m is heard, each sound plays once per network frame, and the player's own events are sorted first. (src/engine/WorldApp.ts feedback() and the msg.events.sort call)
- [live] Defect: the pause between two equal sounds is kept per sound name, not per owner. Frames come every 67 ms. A stranger's dash (pause 100 ms), swing (80 ms), cast or palm (200 ms) can silence mine in the next frame. Above 24 playing sounds my own cuts and swings are dropped as well. (src/audio/Soundscape.ts effect(): lastPlayed, rest, CROWD)
- [live] Defect: open-world kills and falling bamboo carry no owner. A stranger's kill or tree is not marked remote and plays as loud as mine at the same distance. (src/world/zone.ts emit('death', m), emit('fall', b, ...), effectsFor())
- [live] Different things sound the same. Combo cuts 1, 2 and 3 share one swing. Bare fists use the sword swing and the blade cut. A perfect dodge equals a plain guard. The ice opening rings like a parry. The gate falling and the gate timing out both play the small 'ash' of a dead husk. (src/engine/WorldApp.ts feedback(); src/world/zone.ts cut(), strike(), endGate(). The fist class is behind flag 'classes')
- [live] A parry is the quietest sound in use. The pond plays 'catch' at gain 1.8, the world at 1.0. By my offline render (loudest 100 ms at playback level) it is about -35 dBFS, against -14 for 'hurt' and -24 for 'cut'. (src/audio/cues.ts case 'parry'; src/engine/WorldApp.ts feedback(); src/audio/sounds.ts catch, hurt, cut)
- [missing] Big moments are silent: gate calling, start, seal broken, open or closed; Warden waking; dungeon mark lit, shield open, phase reset, ending; duel count and result; my own death (only the last 'hurt'), revival, low life, poise broken, button ready; camp cleared or back; party call and invite; loot, forging, quest, refusal; menus. The plan promises a bell that rings for 15 s before the gate. (src/world/protocol.ts Frame, Reply; src/ui/World.tsx receive callback; server/world/encounter.ts; docs/mmorpg/plan.md section 2.2)
- [live] Left and right already work, because the world camera never turns: a sound moves up to 0.7 to one side. There is a three-step speaker profile, a mute key (M) and an effects volume. The settings page has no line for music, ambience, other players, interface or mono. (src/audio/Soundscape.ts play(), EQ, setOutput(); src/render/worldView.ts draw() camera; src/ui/WorldSettings.tsx parts)

MMORPG standard:

- The player can set his own, his party's and other players' effect sounds separately. Test: Set 'others' to 0 while 8 strangers fight within 6 m: none of their sounds start and all of mine still do. At default, the same event from a stranger is at least 9 dB below mine at the same distance, for every event type including kills and falling trees. (Final Fantasy XIV (/soundeffectsself, /soundeffectsparty, /soundeffectsother, plus system and ambient sounds); official; https://na.finalfantasyxiv.com/lodestone/playguide/db/text_command/?category2=8)
- When too much happens at once, the game picks sounds by importance to this player, not by distance alone, with a fixed upper limit and a 'vital' mark for sounds that are never dropped. Test: With 20 fighters around the gate for 60 s: never more than 24 effect sounds at once, 0 danger cues aimed at me dropped, and 0 of my own cues dropped because of somebody else's sound. (EVE Online (hard cap, weights, 'vital'; distance alone failed in their prototype), Diablo IV (repeat limits and an importance system), Overwatch (a far enemy aiming at you ranks above a near one who is not); talk-or-dev; https://www.eveonline.com/news/view/sound-prioritization ; https://news.blizzard.com/en-us/article/23731236/diablo-iv-quarterly-updateoctober-2021 ; https://pcgamesn.com/overwatch/overwatch-devs-on-creating-a-game-you-can-play-by-sound-and-announcing-dolby-atmos-support)
- A dangerous attack that can be dodged is heard before it lands, and it stands out more the harder it hits. Everything else stays quiet. Test: For every heavy or unseen wind-up aimed at me, a cue starts within 50 ms of the frame that brings Pose.warn and at least 0.5 s before the blow at 100 ms round trip. Slam, sweep, bolt and gate line are told apart by ear in at least 8 of 10 trials. (League of Legends (importance by damage, crowd control and dodgeability; audio build-up before Taric's stun); official; https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)
- Nothing vital is told by sound alone or by picture alone, and that includes the direction it comes from. Test: List every danger and every fight result. Each has at least one sound and one picture. Play one route muted, then test direction with the screen covered: no danger is missed in the muted run, and left or right is right in 8 of 10 covered trials. (Xbox Accessibility Guideline 103, with Grounded and Gears 5 as examples; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)
- Volumes are separate for at least music, active effects and background ambience, and there is a mono switch for people who hear on one side. Test: Each slider at 0 silences only its own group. With mono on, left and right output are the same. All choices survive a reload. (Grounded (six sliders), Diablo III (mono); also asked for by the WHO-ITU safe listening standard; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/105)
- Average loudness over 30 minutes does not go above -23 LUFS (plus or minus 2), and peaks stay at or below -1 dB true peak. Test: Record the final output of a 30 minute bot hunt with every slider at full and measure it with a BS.1770 meter: at most -21 LUFS and at most -1 dBTP. (WHO-ITU global standard for safe listening in video gameplay and esports (2025), software feature 2; official; https://www.itu.int/dms_pub/itu-t/opb/joint/T-JOINT-WHO-2025-1-PDF-E.pdf)
- Music follows the player's situation and the size of the enemy. The mix changes too: rich ambience while travelling, clear cues while fighting. Test: Calm, fight and boss are recognised in 9 of 10 clips. Music changes within one bar when my own fight starts. Another player's fight never starts my fight music. A 10 minute boss fight never runs out of music. (Anarchy Online (14 layers driven by winning, losing and enemy size), Diablo IV (separate mix states for ambience and combat); talk-or-dev; https://www.gamedeveloper.com/audio/the-music-of-i-anarchy-online-i-creating-music-for-mmogs ; https://news.blizzard.com/en-us/article/23731236/diablo-iv-quarterly-updateoctober-2021)
- Sound and picture of one event belong together. On average people notice sound that comes 45 ms early or 125 ms late, so a game about timing should stay well inside that. Test: A cue for a confirmed hit starts within 33 ms of the first frame that shows its spark (own target, stricter than the source). At 100 ms round trip the dash whoosh starts within 50 ms of the key press. (ITU-R BT.1359-1, a broadcast recommendation used here as the outer limit; official; https://www.itu.int/dms_pubrec/itu-r/rec/bt/R-REC-BT.1359-1-199811-I!!PDF-E.pdf)

Video:

- Boss music starts at the door, before the boss acts. First the old music fades and the mix dips to about -29 to -33 LUFS, then the new cue adds about 11 LU in 1-2 s. The short dip is what makes the entry feel big. For us: a breath of silence, then the drums of the Warden's theme as the circle gathers. (6:38.8 and 17:36.8; seen in all four runs, 0.9-2.9 s before the boss bar)
- Quiet after a boss is the cheapest drama. In that quiet the reward sound becomes the loudest event of the minute, about -15 LUFS inside a stretch of about -30. (8:14.6, 32:36.6, 46:59.6)
- One fixed tone tells of the big danger 3.8-4.3 s ahead, and it works. But the third darkness of every fight has no tone, so the player must simply know it. For us: a danger either always has its cue or never has it. (Tone at 9:44.35, 10:21.17, 20:36.9; third darkness without tone at 10:40, 21:51, 35:48.7, 50:11.5)
- Do not copy: fight sounds sit almost in the centre, so sound gives no hint of left or right, even when the boss is off screen. We already move sounds to the side. Use that for danger from beyond the edge. (31:17.2 and 31:40)
- Do not copy: the heaviest landing in the demo sounds 75-180 ms after its splash and camera shake, in 7 of 7 checks. Test big enemy blows for timing, not only the player's own hits. (6:55.07, 18:01.12, 31:17.00, 45:10.32)
- Do not copy: audio states broke in long fights. Boss 2 music ended and never came back for the last 62 s, and in one run nearly all effects were gone for about 45 s after a kill. Test long fights and area changes, not only the first minute. (49:50-50:57 and 19:17-20:02)

Gaps:

- [5] No danger can be heard. Wind-ups, strikes and bolts from outside the picture are silent, and the world does not use the pond's edge arrows either. Player: I lose life to something I never saw or heard. It feels unfair, not hard.
- [4] No music and no ambience at all in the open world. Player: Between two camps there is dead silence. A walk, a fight and a boss all weigh the same.
- [4] Big moments have no sound, or the wrong one: the gate calling, a seal breaking, the Warden waking, my own death. Winning the gate sounds exactly like running out of time. Player: I look at a line of text to learn whether we won. The bell the plan promises never calls me.
- [4] In a crowd my own sounds can be swallowed by strangers, while strangers' kills and trees are as loud as mine. No slider for other players. Player: At the gate I press dash and hear nothing. I cannot tell which of the sounds are mine.
- [4] Blows have no weight ladder and no class voice. All three combo cuts, both families of thrown blades and even bare fists share the same few sounds, and the parry is the quietest of all. Player: The hardest thing I can do, a perfect parry, sounds smaller than a footman's scratch. My fists sound like a sword.
- [3] Accessibility holes: no mono, no music or ambience line in settings, no sound for low life. Player: With one good ear, or with my eyes on the enemy, I miss what I need to survive.
- [2] Menus, rewards and refusals make no sound. Success and refusal differ only in a line of text. Player: I press Forge and am not sure it worked.

Identity:

- Nothing is downloaded. Every sound is built from the blocks tone, air, ring and pluck while the page loads. No audio files, no sample packs, no generated tracks. (docs/ARCHITECTURE.md Sound; src/audio/dsp.ts)
- Everything pitched is tuned to D. Souls climb the five-note scale of the season, and fanfares use only the root, fifth and octave all four seasons share, so effects and music never clash. (docs/ARCHITECTURE.md Sound; src/audio/cues.ts SCALES, pitchOf; src/audio/sounds.ts climb)
- The instruments are few: plucked string, bell, big drum, rim, gong and one flute that breathes. No orchestra, synth lead, choir or guitar. (src/audio/sounds.ts, src/audio/flute.ts)
- Silence belongs to the score. Tests keep the melody sparse, string and flute never play together, and calm music has no drums. (tests/audio.test.ts 'the seasons')
- A light attack is seen, a heavy one is heard, and a light one is heard only when it comes from beyond the edge. Keep this rule, or a camp of four turns into constant growling. (src/audio/cues.ts WARNINGS, UNSEEN)
- Every warning is the same rising growl, 'warn', and rises faster for a quicker attack. It is the ear's version of vermilion: nothing friendly may use it. The clear high bell belongs to the player and souls, like cyan. (src/audio/cues.ts SWELL; the link to colour is my reading of docs/ARCHITECTURE.md Look)
- A fallen foe is ink and ash: a breath of falling noise, never a wet or bloody sound. The dead speak through gongs, bells and paper. (src/audio/sounds.ts ash; no-gore rule in docs/concepts/prompts/common.txt)
- Music makes room for what matters: MATTERS lowers it to 55 percent for a short time. Extend that list instead of making effects louder. (src/audio/Soundscape.ts MATTERS, ASIDE, stepAside)

Questions:

- Make one table for every Effect type, every change of a Frame field and every Reply: sound, whose it is (mine, party, others, enemy, world, interface), loudness step, how long before the event, what the eye sees at the same time, and whether music steps aside. Write 'silent on purpose' where that is the answer, with a reason.
- When 20 people hit the gate at once, which sounds must survive and in what order? What exactly makes a sound mine, and what does the server have to send so that a kill or a falling tree has an owner without exposing player IDs?
- Which attacks of husk, wisp, brute, Warden, gate and duel rival are heavy (always heard) and which are light (heard only from beyond the edge)? How does the page decide 'beyond the edge' with Sight and the panels of the world HUD?
- Which cues may play on the key press (dash, swing) and which only after the server confirms (parry, hit, soul, reward)? What happens if the server refuses the press?
- The bank is 59.9 of 60 allowed seconds. For each new meaning, which existing recipe serves it at which rate and gain? If a new recipe is truly needed, which one gets shorter?
- Which Frame fields decide calm, fight, boss and hush? Whose fight counts as mine? Which existing theme belongs to the Warden, the gate, each dungeon guardian and a duel? Where is music silent on purpose, and for how long?
- How do bare hands, sword and seal differ by ear using only existing recipes, and how does the third blow of a combo differ from the first in level and in low frequencies?
- The AI cannot listen. What will you measure (loudness, peaks, low share, start time, dropped sounds), what must the owner judge by ear, on which speakers, and what exact clips will you hand him?

Accept when:

- Every world event has a decided sound. How: Move the choice into a plain function and test it (new tests/world/cues.test.ts): every Effect type and every listed Frame change returns a cue or an explicit null. The file fails to compile if a new Effect type has no entry.
- Danger is heard in time. How: Replay recorded frames at 0, 100 and 180 ms round trip. For each heavy or unseen wind-up aimed at me, log the cue start: at most 50 ms after the frame that brings Pose.warn. At 100 ms round trip at least 0.5 s must remain. Zero missing cues in 200 wind-ups.
- A crowd never takes my sounds. How: Feed 60 s of events from 20 fighters into Soundscape with a fake audio clock: 0 own or vital cues dropped because of others, at most 24 effect sounds at once, and strangers at least 9 dB below mine for every event type.
- Music is alive, changes with me and can be silent. How: Test the new sceneOfWorld with fixed frames: calm, fight, boss and hush each appear, a stranger's fight changes nothing, and life below 30 percent sets 'faint'. Run a boss scene for 10 minutes of steps and expect notes in every 30 s.
- Loudness is healthy. How: Tap the output after the limiter in the browser during a 30 minute bot hunt with all sliders at full: at most -21 LUFS average and at most -1 dBTP. Report calm, fight and boss separately, with danger cues at least 6 dB above the music under them.
- Works without ears and without eyes. How: Muted run of the west route: every danger, including off-screen ones, has a visible sign. Covered-screen test with 20 played cues: side named right in at least 16. With mono on, no cue disappears.
- Identity and budgets hold. How: No audio file in the build. tests/audio.test.ts stays green, including the 60 s limit. Existing recipes are byte-identical (compare rendered buffers). Draw calls are unchanged and frame time p95 is within 5 percent of the current build. The owner approves a 3 minute recording.

Proposals:

- **Hear the blow coming** (M) A wisp behind you, off screen, raises its lamp. A low growl swells on the left and an arrow appears at the left edge. You dash. A brute in front draws back for a slam: the same growl, slower and deeper. A husk's claw in plain sight stays silent, as in the pond. Reuse: Recipe 'warn' with the pond's swell rule, WARNINGS and UNSEEN from cues.ts, WorldThreats.active for who and how long, Sight.isBeyond and the arrows from beyond.ts, and STRIKES for the blow itself. No server change for the wind-up. Paths: new src/audio/worldCues.ts; src/engine/WorldApp.ts feedback(); src/render/worldThreats.ts; src/render/worldView.ts; src/render/beyond.ts; src/render/vfx/beyond.ts; new tests/world/cues.test.ts Risk: Too many growls when several foes wind up together. Limit it to the most urgent one or two aimed at me and keep light attacks silent on screen. The arrows are a visual change shared with the VFX area, so plan them once.
- **My sounds first** (S) Ten people stand at the gate. Your dash, your cut and your parry are always there, clear and in front. The others are a soft bed behind them. A new slider 'Others' turns that bed down to nothing. Reuse: The existing remote factor 0.34, the 'vital' mark, CROWD and the parry level of the pond (gain 1.8). WorldLink.companions already says who is in the party. Paths: src/audio/Soundscape.ts effect() (pause and voice pool per owner, one fader per group, mono); src/world/zone.ts emit() for 'death' and 'fall'; src/engine/WorldApp.ts; src/engine/settings.ts; src/ui/WorldSettings.tsx; tests/audio.test.ts; tests/world Risk: Settings are shared with the pond, so new fields need safe defaults there. An owner on kills changes what the server tells the page: send only the 'remote' hint, never an ID.
- **Music that knows when to be silent** (M) You leave the dock: thin wind, one string, long gaps. At the first camp the drum joins and thickens as foes close in. When the Warden is called, everything falls quiet for a breath and then his theme begins. When he falls there are some seconds of wind only, then the short homecoming tune. Reuse: Composer, all themes, FIGHT heat levels, HOMECOMING, LAMENT, the season wind and drone, and MATTERS. Write one plain function that turns Frame plus actors into a Scene. The wind follows the season the picture already shows. Paths: src/audio/music.ts (add sceneOfWorld); src/audio/Soundscape.ts update() (accept a Scene and a biome instead of SimState); src/engine/WorldApp.ts (remove the fixed 0, call update every frame); src/ui/WorldSettings.tsx (line 'music'); tests/audio.test.ts Risk: Hours of hunting can make a short score tiring. Begin with long rests, let ordinary camps use only the lowest heat, and have the owner play 30 minutes before it goes on for everyone.
- **One sound for each turning point** (M) A deep gong rolls over the shore: the gate is calling, and it repeats, faster near the end of the 15 seconds. Each broken seal cracks like stone. Victory opens with gong and rising bells, a lost gate with one low bell that dies away. In a menu a tiny bell answers a success and a dull knock a refusal. Reuse: gong, frost, triumph, clear, chimes, still, death, kindled, toggle and catch at other rates. The page only compares this Frame with the last one: gate.phase, gate.layer, warden, run.shield, run.marks, duel.count, dead, hp. Success and refusal are already told apart by notes.ts weights. Paths: new src/audio/worldCues.ts; src/engine/WorldApp.ts; src/ui/World.tsx receive callback; src/ui/notes.ts; server/world/encounter.ts and src/world/zone.ts endGate() only if the page cannot tell a win from a timeout; tests/world/cues.test.ts Risk: Joining late or reconnecting must not replay old turning points: the first frame after 'welcome' or an area change only sets the state. How far the calling gong carries needs a decision, because frames reach every player in the area.

Traps:

- The bank is full. It renders to 59.9 s and tests/audio.test.ts fails at 60. A new two second sound breaks the build. Reuse recipes with rate and gain, or shorten one. Do not simply raise the limit. The UE5 checks also render these recipes, so changing one has effects outside the web game.
- Removing the 0 in setVolumes is not enough. Without calls to Soundscape.update() there is still no music, wind, rain or drone, and update() expects the pond's SimState with player, omen and still.
- Once music is on, a stranger's heal will lower my music, because 'gain' is in MATTERS and effect() does not know who caused it. Only my own events and danger aimed at me may push the music aside.
- Do not build the low-life warning from the music's heartbeat alone. It uses the big drum, with about 57 percent of its energy below 150 Hz, where 'boom' and 'hurt' also live, and it vanishes when music is at 0. Give it a mid-range voice on the effects fader and keep the red life bar as its visual twin.
- Distance is counted twice: feedback() lowers the gain with distance and play() lowers it again with sideways offset. Silence also starts at 12 m, while a wisp that aims at me can stand almost 13 m away. A danger cue must not go through that cut-off.
- enabled() in src/world/journey.ts is false for everyone whose realm journey is off, so a new sound flag there would hide the sound from them. Decide on purpose. The two defects (lost own sounds, kills without owner) are bug fixes and should not wait behind a flag.

Notes:

- Full list of world events without a sound of their own. Enemies: wind-up of husk, brute, wisp, Warden, gate and duel rival; the strike itself; bolt launch; spawn and respawn. Player: death, revival, life below 30 percent, poise broken, dash or cast ready again, blades growing with souls, the answer window after a parry or dodge, mount, boat, area or season change. Gate: ready, calling, start, crack, open, closed, new seal, win, timeout.
- Rest of the list. Warden: gathering, waking, join, fall (plays the same small 'ash' as a husk). Dungeon: mark lit, shield open, phase reset, light running out, last seconds, win, fail. Duel and lantern war: count-in, lantern taken, win, loss. Social and economy: party call, invite, lobby ready, challenge, loot, forge, trade, quest, refusal, disconnect. Interface: open, close, tab, button. The pond's menus are silent too; its 'toggle' sound is used only for switching auto-slash.
- Corrections to the draft docs/mmorpg/tarae-research.md: the boss is not simply '1.5 LU louder' (2.5-2.9 LU in two runs, 0.4-0.7 in the other two); the darkness tone covers 8 of 12 phases, not all; the late toad landing is 75-180 ms in 7 of 7 checks. The draft names music as a volume of 0 only; the missing update() call matters just as much.
- Levels and low-frequency shares are my own offline render of the unchanged recipes in the scratchpad (loudest 100 ms at playback gain). They are RMS numbers, not LUFS, and nobody listened to them. The real loudness of a play session is still unmeasured.
- Small identity slip worth fixing with the music: the world plays souls in the spring scale everywhere except on the winter lake, while the picture shows summer in the west and autumn in the north. See feedback() in src/engine/WorldApp.ts and the season choice in src/render/worldView.ts draw().
- Useful seams: src/render/worldThreats.ts already has the threats, src/ui/notes.ts already ranks loot, saved, party and refused, scripts/verify/web.mjs already taps the pond's mixer with an analyser, and scripts/verify/world-response.mjs already measures input to picture at 0, 50, 100 and 180 ms. The loudness check must tap after the limiter, which the Mixer object does not keep today.
- Source limits: the Overwatch and Diablo IV points come from articles, not the talks. Sony's loudness document could not be opened, so the WHO-ITU standard is used. Microsoft marks the two Xbox pages as archived and has moved the guidelines to docs.xbox.com. A -23 LUFS mix may feel quiet on a phone, so the owner should decide whether phones get a louder target.
- Overlap with other areas: edge arrows (VFX and UI), timing of hit stop and rumble (collision), fist class sounds (classes), gate and boss states (events, bosses). Plan the change detector that compares two frames once and let sound, banners and VFX share it.

### Classes

Today:

- [flag] Three classes are designed: Vo phu (fist, HP 140, poise 40), Kiem tu (sword, HP 120, poise 30), Tran su (seal, HP 105, poise 24). Only sword and fist are opened; seal borrows the sword's moves as a placeholder. (src/world/callings.ts craftsmen, moves, opened; docs/mmorpg/classes.md)
- [live] The public deploy does not set WORLD_FEATURES, so every live player is a Kiem tu. (docs/mmorpg/handoff.md line 80; src/world/callings.ts callingOf; src/world/journey.ts features)
- [flag] Vo phu has its own model, three punches and the rush Song Kinh, but still borrows 17 clips from the ronin. Its own animations, sets, effects and choice screen are batch 3, not done. (docs/mmorpg/classes.md batches 2-3; src/world/callings.ts rush; src/render/late.ts ON_CALL)
- [missing] A player cannot reach a class from the game. The command class:<id> works within 8 m of the stele, but no screen sends it, and a new character is created without a class even though freshHero accepts one. (src/world/journey.ts line 187; src/ui/WorldEntry.tsx; server/world/store.ts lines 240 and 273; src/world/build.ts freshHero)
- [flag] The HUD does not know the class. The second button is always named 'Phi kiem' and shows sword glyphs, while the world draws no flying swords for a Vo phu. (src/ui/World.tsx lines 758, 800, 826, 863; src/render/worldView.ts line 555)
- [flag] Changing class is free below 480 tu vi, then once per 30 days. XP, ash, materials and forged items are shared; sets, mastery and specialty are kept per class. (src/world/callings.ts changeCalling, freeUntil, restDays; docs/mmorpg/classes.md)
- [live] Unlock steps are the same for all classes: 40, 180, 480, 1,200, 2,880, 6,000, 12,000 XP. At about 940-1,020 XP per hour that is roughly 3, 12, 31 and 78 minutes, then 3, 6 and 13 hours (my arithmetic). (src/world/build.ts thresholds, recipes; docs/mmorpg/playtest.md; docs/mmorpg/expansion-balance.md)
- [flag] The first growth choice tied to a class is the specialty (Ta Luc, Truy Anh, Tran Lo) at tier 4, 12,000 XP plus the first door. (src/world/arts.ts reason; src/world/callings.ts owners, foreign)
- [missing] No check compares classes. world-builds compares only arts and variants; world-balance has no class option. (scripts/verify/world-builds.mjs; scripts/verify/world-balance.mjs)
- [flag] Duels accept only the sword class. (server/world/versus.ts lines 45 and 123)
- [pond-only] The pond already has a good choice card: glyph, name, meaning, what it gives, what it takes. (src/ui/parts/ArmsChoice.tsx; src/game/config.ts ARMS; used by src/ui/screens/Title.tsx)

MMORPG standard:

- Each class has a clear strength, a clear weakness and something it cannot do. Test: For every class the plan fills in three lines: best at, worst at, cannot. No two classes share a line. (World of Warcraft, Guild Wars 2; official; https://worldofwarcraft.blizzard.com/en-us/news/21366970/developer-watercooler-battle-for-azeroth-class-design-overview ; https://devtrackers.gg/guild-wars-2/p/c19406d2-guild-wars-2-balance-philosophy)
- A class can be told in one sentence about how you fight, not about its numbers. Test: After 5 minutes, 4 of 5 testers describe their class in one sentence that would be false for the other classes. (General practice; the Diablo III Monk began from one feeling, a fighting-game character; judgement; https://www.gamedeveloper.com/game-platforms/blizzcon-09-i-diablo-iii-i-monk-class-design-influenced-by-console-brawlers- (the feeling); the test numbers are my judgement)
- Without tank and healer roles, every class can keep itself alive and is told apart by playstyle. Test: Each class finishes the story, both hunting routes and a solo boss alone; no fight needs a named class. (Guild Wars 2; press-or-community; https://gameinformer.com/b/news/archive/2010/07/08/guild-wars-2-cutting-back-on-healers-death-penalties.aspx ; https://www.pcgamer.com/exclusive-guild-wars-2-to-scrap-healers-and-tanks)
- Classes are balanced to a stated band, and the band is written down before tuning. Test: Same routes, same seeds, same XP level: XP per hour of every class within 10 percent of the sword. This reuses the project's own route limit. (SWTOR published targets of about plus or minus 5 percent by type of damage dealer; talk-or-dev; https://forums.swtor.com/topic/842212-how-class-balance-happens/ (read through search extracts, the page refused a direct read). The 10 percent for this game is a judgement)
- New abilities come one at a time and the next one is always shown ahead. Test: In the first hour there is no gap over 20 minutes without a new thing to do, and the next unlock with its distance is visible at all times. (Guild Wars 2 New Player Experience: a reward every level, next reward previewed, systems layered; official; https://guildwars2.com/en/news/a-fresh-start-the-new-player-experience-in-guild-wars-2 (the 20 minutes is my judgement))
- Do not add a button that is always pressed in the same order; everything needed to use an ability is on screen. Test: Each class uses the same action buttons, and removing any one of them changes how the class plays. (World of Warcraft: Midnight; official; https://worldofwarcraft.blizzard.com/en-us/news/24235745/developer-insight-combat-for-everyone-in-midnight)

Video:

- One round emblem about 75 px wide, always in the same corner, carries each class's rule. Learn the fixed place and the changing shape, not the drawing. (0:20, 40:00)
- A shared action can still be a class trait: the brawler has 4 dodge segments, others 6, and refill differs (about 2.0 s against 0.5-0.9 s). (40:59, 42:54.5, 43:16.0, 49:15)
- A class skill is introduced by one card and a gold outline on its slot at first use. (2:49-2:51, 11:26, 22:44, 37:46)
- One boss took 83, 94, 91 and 119 s by class; another 113, 136, 227 and 178 s. One run each, so this shows why a measure is needed, not which class is weak. (boss times listed in verdicts.txt, one run per class)
- A class trick that costs a lot is not used: the riposte cost 35 percent health and was used once in 11 minutes. (2:48.95)

Gaps:

- [5] No screen lets a player choose or change class, even with the flag on. Player: I heard there are classes, but I cannot find one.
- [4] The HUD keeps sword words and sword glyphs for a fist fighter. Player: The game says flying swords, I have none. Is this a bug?
- [4] After choosing a class, no growth choice belongs to it until about 13 hours. Player: I am the same as everyone, only my first hit differs.
- [4] No script measures one class against another. Player: Friends who picked the other class level faster and nobody can say why.
- [3] Vo phu moves with ronin clips. Player: He looks like a swordsman who lost his sword.
- [2] Vo phu cannot duel; Tran su does not exist yet. Player: My class is second class in PvP.

Identity:

- The three classes are Vo phu, Kiem tu and Tran su, with Vietnamese martial and cultivation names. Do not rename them to warrior, mage or healer (docs/mmorpg/classes.md).
- All classes share one body language: ink strokes on the ground, straw, bronze, indigo cloth. A class is told by silhouette and stroke, not by its own neon colour (docs/ARCHITECTURE.md 'Look'; docs/concepts/prompts/common.txt).
- Cyan stays the player and souls for every class; vermilion stays danger. No class gets a red or orange power (common.txt, swords-common.txt).
- A new path must say which familiar action changes, what is given up, how to try it free, how to learn it alone and how to leave without losing old sets (docs/mmorpg/realm-progression.md, 'Mo rong ve sau').
- Four touch buttons for every class. The class changes what the second button does, never the number of buttons (src/ui/World.tsx).
- No blood on fist hits: ink splash and ash (common.txt).

Questions:

- Write each class in one sentence: how it fights, what it is best at, what it cannot do.
- Which one familiar action changes for this class, and what does the player give up for it?
- Where exactly does a new player choose, what do they see first, and how do they try before choosing?
- What does this class receive in minutes 0-5, 5-20, 20-60 and before hour 3 that no other class receives?
- What is the measured XP per hour and boss time against Kiem tu, at which XP level, on which seeds, in which group sizes?
- Which words, glyphs, sounds and models still say 'sword' when the class is not a sword class? List file and line.
- What happens to players who never chose, and what changes for them when the flag is off?

Accept when:

- With the classes flag off, nothing changes for existing heroes. How: tests/world/callings.test.ts and tests/world/fist.test.ts stay green, plus one new snapshot test of resolveHero for old saves.
- A new player can choose a class and an old player can change it, by touch, in at most 3 taps. How: Browser script on a local world with the flag on; no direct database write, unlike world-fist.mjs today.
- A Vo phu never sees the words 'Phi kiem' or a sword glyph in the fight HUD. How: UI test that renders the HUD for each calling and searches the text and labels.
- XP per hour of each opened class is within 10 percent of Kiem tu on both routes, for 1, 2 and 4 players. How: Add a calling option to scripts/verify/world-balance.mjs, 60 trips per cell, same seeds.
- 4 of 5 new testers say their class in one correct sentence after 5 minutes. How: Short playtest with written answers.
- The Vo phu model is still not downloaded until one is needed. How: scripts/verify/world-fist.mjs and the limits in scripts/verify/budgets.mjs.

Proposals:

- **Class choice card at entry and at the stele** (M) After the name, two cards stand side by side: silhouette, one sentence, 'gives', 'takes'. One tap plays the first hit, a second tap chooses. Reuse: ArmsChoice pattern, class:<id> command, changeWait text, freshHero(name, calling). Paths: src/ui/WorldEntry.tsx, src/ui/WorldPanels.tsx, src/ui/parts/ArmsChoice.tsx, server/world/store.ts, src/world/callings.ts Risk: The create request gets a new field: the server must validate it and old clients must still work. Do not show Tran su as choosable before it exists.
- **HUD speaks the class** (S) A Vo phu's second button reads 'Song Kinh' with a fist stroke; no sword slots are shown. Reuse: Existing Ability, Slot and FanRail; glyph pipeline scripts/assets/glyphs.mjs; craftsmen names. Paths: src/ui/World.tsx, src/world/callings.ts, src/world/protocol.ts label, scripts/assets/glyphs.mjs Risk: Vo phu still uses the sword families underneath, so decide what his sets are called before changing the words.
- **Measure classes before tuning** (S) The player sees nothing. The team sees one table: class by route by group size, XP per hour and time to kill. Reuse: world-balance.mjs and world-builds.mjs bots, seeds and table output. Paths: scripts/verify/world-balance.mjs, scripts/verify/world-builds.mjs, src/world/callings.ts Risk: Bots do not dodge or time blows like people, so a small playtest must confirm the table.
- **Finish Vo phu before opening Tran su** (L) The fighter stands in a real fist guard, the third punch lands with body weight and an ink ring on the ground, and he has a class choice of his own within the first hour. Reuse: Existing vophu model, moves, rush, ink effects, recipe steps at 180 and 480 XP. Paths: src/world/callings.ts, src/world/build.ts, src/world/arts.ts, src/render/worldActor.ts, src/render/late.ts Risk: New clips cost download size and must stay in budgets.mjs. An early class choice must be a new behaviour, not extra damage.

Traps:

- Opening a third class to look complete while the second still has no choice screen and no own animations.
- Making classes that differ only in HP and damage numbers.
- Copying tank, healer and damage roles into a game where most people hunt alone.
- Trusting the draft's line that verify:world:builds can compare Vo phu and Kiem tu. It cannot until it gets a class option.
- Reading the video's boss times as a balance test; each is one run.
- Giving each class its own bright colour. It breaks the cyan and vermilion rule at once.

### Class resources

Today:

- [live] The soul meter is the one thing you build: +1 per kill, +2 for a wisp, each soul also heals 2 HP. It goes to 0 at home and on death. It is never spent. (src/world/zone.ts (settle/grant part))
- [live] Souls raise the sword tier: first pair slot at 12 and 36, second at 24 and 48, each tier +35 percent blade damage. (src/world/build.ts bladeTier; src/world/zone.ts cast)
- [flag] Vo phu uses the same souls, tiers and 3.5 s cooldown under other shapes, so he has no loop of his own. (src/world/zone.ts cast and palms; src/world/callings.ts rush)
- [live] Poise is a hidden second resource you lose by being hit: it starts to return after 1.25 s at 30 per second, and while some is left the third cut is not interrupted. (src/world/zone.ts hurt; HUD SwordGauge 'Tu the' in src/ui/World.tsx)
- [live] A dodge within 0.18 s of the blow gives Tinh Thuy: 1.7 s, +25 percent power, dash reset, 6 s internal cooldown. (src/world/zone.ts still, cool)
- [missing] Perfect guard and perfect dodge open 4 s windows (turn, chase). The server sends them, but no client code reads them, so the player never sees them. (server/world/interest.ts lines 118-119; src/world/protocol.ts Frame; no reader in src/ui, src/render or src/engine)
- [live] One text slot is shared by practice text, Tinh Thuy, Focus and XP, so states replace each other. (src/ui/World.tsx HUD)
- [live] There is a precedent for a hit that shortens a cooldown: with 'flow', a dash finisher that lands gives back 0.4 s of dash (base 0.85 s). (src/world/zone.ts flow; src/game/config.ts line 58)
- [missing] There is no sound for 'cooldown is back', 'tier up' or 'window open'. A sword tier-up is drawn for swords only. (src/engine/WorldApp.ts feedback; src/render/worldBlades.ts evolveLeft)
- [pond-only] The pond has finished gauges with notches and a clear ready state. (src/ui/hud/Vitals.tsx Edge, Fervor, Intent; src/ui/hud/Arsenal.tsx WheelPrompt, CallPrompt)
- [flag] The Tran su ward is sent with place and time left, so an object on the ground could be the resource. (src/world/protocol.ts Frame.ward; src/world/arts.ts)

MMORPG standard:

- Something the player does fills the resource, and something the player chooses spends or uses it. Test: For each class name one builder and one use. Standing still for 10 s must not fill it. (FFXIV Monk: meditation skills and critical hits open up to 5 chakra, the finishers spend all 5; official; https://na.finalfantasyxiv.com/jobguide/monk/ (the 10 s idle test is my judgement))
- The resource is neither empty nor full most of the time. Test: In a normal 10 minute hunt the main ability is wanted but not ready less than about 20 percent of the time, and ready but unused less than about 20 percent. (World of Warcraft warns against both starving and flooding; official; https://worldofwarcraft.blizzard.com/en-us/news/21366970/developer-watercooler-battle-for-azeroth-class-design-overview (the 20 percent limits are my judgement, taken from the video))
- All information needed to use an ability on purpose is on screen, without outside tools. Test: Every state the server sends for the player's own hero has a visible sign, or is removed from the frame. (World of Warcraft: Midnight; official; https://worldofwarcraft.blizzard.com/en-us/news/24235745/developer-insight-combat-for-everyone-in-midnight)
- Only one thing at a time asks to be pressed. Test: In a recorded fight, never more than one 'ready now' highlight in the same moment, and a normal recharge does not flash. (World of Warcraft: Midnight reduces fights where many buttons light up together; official; https://worldofwarcraft.blizzard.com/en-us/news/24235745/developer-insight-combat-for-everyone-in-midnight)
- A class gauge must also be readable in a simple form. Test: The gauge shown as one plain shape at 44 px still answers: how much, is it ready. (FFXIV job gauge simple mode; official; http://na.finalfantasyxiv.com/blog/002175.html (the 44 px is my judgement))
- Ready, empty and full never depend on colour alone, and small signs have contrast of at least 4.5:1, large ones 3:1. Test: Greyscale screenshot: a tester names the state of each button. Measure contrast against the brightest season ground. (Xbox Accessibility Guidelines 102 and 103; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102 ; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)

Video:

- A gauge that fills by time is ignored: the samurai gauge was left unused for 95.9 s. (0:52.8-2:28.7)
- Big stored powers are hoarded, then lost: held 188 s and 158 s; 2 of 6 were lost, one because its timer ran through a cutscene. (16:36.9-19:45.4, 28:14.5-30:52.2, 32:53.8)
- A silent rule is the worst: a free shot blocked reloading and the gunner stood at zero rounds for 15.1 s. (28:37.4-28:52.5)
- Refusal text without a reason came 62 times and covered 13 percent of the brawler's run. (37:48.1-50:51.7)
- A flash on every recharge is noise, 15.8 per minute. Flash only for a rare window. (0:37.67, 2:10.40)
- The best signal in the video: a good dodge gives back half a segment, with a white ghost and one word. (42:48.2, 45:03.7)

Gaps:

- [5] The 4 s turn and chase windows are invisible. Player: I guarded perfectly and nothing happened.
- [4] Vo phu has no loop: hitting well does not bring his rush back. Player: I punch while I wait for the button.
- [3] Souls show a count to 12 but not the moment or the meaning of a tier. Player: The bar filled and started again. Did I gain something?
- [3] Pressing the second button with no target fails without a sign. Player: The button is broken.
- [3] No sound says that an ability is back. Player: I must look down at the corner in a fight.
- [2] Poise has no plain message for what it protects. Player: Sometimes my third cut is cut off and I do not know why.

Identity:

- No second mana bar and no second XP bar. Class loops live on cooldowns, souls, poise and things on the ground (docs/mmorpg/realm-progression.md).
- Souls are the heart of the game: they come from the fallen, they are cyan, and going home empties them. Keep this for every class (src/world/zone.ts; docs/ARCHITECTURE.md 'Look').
- A resource should be seen first on the hero, the blades or the ground, and only then in the HUD. A stronger sword looks stronger today (src/render/worldBlades.ts).
- Ink signs lie under every danger sign; a class window may never cover a vermilion warning (docs/ARCHITECTURE.md 'Strokes of the brush').
- Online there is no slow time; a window is shown by picture and sound on the player's own screen only (project rule).
- Gauges use drum rings, sawtooth and brush strokes, not glowing orbs (docs/concepts/prompts/common.txt).
- Any new permanent panel must be named in ui/panels.ts; prefer changing FanRail or SwordGauge to adding a panel (docs/ARCHITECTURE.md).

Questions:

- Write each class loop in one line: do X, get Y, use Y for Z, within how many seconds?
- What does the player do in the fight that fills it? If the answer is 'wait', design it again.
- Which existing number carries it (cooldown, souls, poise, ward)? Why is no new bar needed?
- What does the player see on the hero, hear, and see on the button when it is ready, when it is nearly gone and when it is refused?
- What is the longest time a normal player will hold it, and what happens to it at a cutscene, a zone change, death and going home?
- Which states does the server already send that the client does not show?
- What share of a 10 minute hunt is it empty, full and unused? Give the measured numbers.

Accept when:

- Turn, chase and still each have a visible sign and a sound, starting within 100 ms of the frame that opens them. How: Client test that feeds a Frame with turn or chase and checks the view and the cue; then a recorded clip.
- No new bar and still four touch buttons. How: scripts/verify/world-layout.mjs at its six screen sizes, plus a count of meters in src/ui/World.tsx before and after.
- A Vo phu who lands every punch rushes clearly more often than one who only waits, by a figure fixed in the plan, for example 25 percent. How: Fixed-seed unit test beside tests/world/fist.test.ts.
- The class loop stays inside the 10 percent XP per hour band. How: world-balance.mjs with the new calling option.
- Every refused press says why: no target, not ready, not here. How: UI test for each refusal; one short message, not repeated within 2 s.
- In greyscale a tester can tell ready, not ready and window open. How: Six screenshots, three testers.

Proposals:

- **Show the windows you already earned** (S) You guard at the last moment. A short brush stroke closes around the hero's feet for 4 s, one drum tap sounds, and the second button gets a sawtooth edge. Reuse: Frame.turn, Frame.chase, Frame.still are already sent; FanRail, Ability, ink effects, feedback(). Paths: src/ui/World.tsx, src/engine/WorldApp.ts, src/render/worldView.ts, src/world/protocol.ts Risk: Three signs could shout together. Give one place and one order: still, then turn, then chase.
- **Vo phu loop: fists bring back the rush** (M) Each punch that lands takes a slice off Song Kinh; the third takes a bigger one. You see the rail jump with every hit, so you stay close. Reuse: The flow precedent (0.4 s back on hit), moves.fist, rush, FanRail. Paths: src/world/zone.ts, src/world/callings.ts, src/ui/World.tsx, tests/world/fist.test.ts Risk: Large packs could give endless rushes: count once per punch, not per enemy, and set a floor. Tune only after the class measure exists.
- **Souls speak at each tier** (S) At the 12th soul the meter closes a drum ring, the blade changes with one bronze note, and a word names the sword that grew. At 48 the ring rests as full. Reuse: bladeTier, Meter, evolveLeft, soul sounds. Paths: src/ui/World.tsx, src/engine/WorldApp.ts, src/render/worldBlades.ts, src/world/build.ts Risk: Must also work for Vo phu, who has no blade to change: use his hands or his stroke.
- **Tran su loop: the ward on the ground is the gauge** (L) You place a talisman ring; each talisman stroke inside it lights one more tooth of the ring; when all are lit the next stroke closes it. Reuse: Frame.ward, ward art, sawtooth ring ornament, seal in callings.ts. Paths: src/world/callings.ts, src/world/arts.ts, src/world/zone.ts, src/render/worldView.ts Risk: Needs batch 4 first. The ring must stay readable below enemy warnings and be cheap to draw with several players.

Traps:

- Adding a mana, rage or ultimate bar because every MMORPG has one. This project forbids a second bar.
- Filling anything with time only; players ignore it.
- Making every recharge flash or sound at full volume.
- Giving all classes the same loop with another picture.
- Letting a window run out during a story scene, a loading moment or a server stall.
- Paying for class power with a large share of health; it will not be used.

### Gear and comparison

Today:

- [live] Two gear slots only: weapon (reed, sun, mist) and charm (cord, coal, pearl), with two pair bonuses, Binh Minh and Suong Mai. (src/game/schoolBuild.ts GEAR, resolveBuild; src/world/build.ts resolveHero)
- [live] The live Forge page equips on one tap with no preview. It prints only the current totals: Luc, Toc, HP, Tu the. Changing among the three sets also has no preview. (src/ui/WorldPanels.tsx tab 'Trang bi'; preset-N buttons)
- [flag] The workshop shows a before line and an after line at the confirm step, but only Luc, Toc and HP. Tu the, the pair bonus, skills and the net change are missing. (src/ui/WorldWorkshop.tsx describe and lines 93-123)
- [live] Item text and real result differ. The page promises Suong Mai '+8% toc va 10 tu the'; the code gives poise 30 to 33 and tempo about 108 to 113. Binh Minh '+10% luc' gives about 114.5 to 120.1 after the soft limit (my arithmetic from the code). (src/ui/WorldPanels.tsx line 438; src/game/schoolBuild.ts lines 55-68)
- [flag] Upgrades go from +0 to +9 in four named qualities (Tho, Tinh, Linh, Huyen), always succeed, never break, and list exactly what is missing. (src/world/workshop.ts costs, upgrade)
- [flag] The power curve is low: both items at +9 give +4.5 percent power and +9 percent HP. The document limits the gain to 12 percent on mobs and 10 percent on bosses. (src/world/build.ts resolveHero; docs/mmorpg/expansion-balance.md)
- [flag] Salvage gives one bound blank and refuses guarded, worn and base items. Forged gear is always bound; only 12 materials can be traded. (src/world/workshop.ts melt; src/world/market.ts goods)
- [flag] Looks are separate from numbers: 30 sword patterns and 4 finery items change nothing in the stats. (src/world/build.ts styles; src/world/market.ts finery; src/render/worldFinery.ts)
- [missing] The worn weapon, charm and level are not visible on the hero, and items have no picture, only a name. (no use of weapon, charm or level in src/render/world*.ts; src/ui/BladeGlyph.tsx covers sword families only)
- [flag] Weapons are named as swords for every class, also for bare-handed Vo phu. (gearNames used in src/ui/WorldWorkshop.tsx; src/world/callings.ts)
- [pond-only] A page for comparing and naming 12 builds exists only in the pond. (src/ui/parts/Loadouts.tsx)

MMORPG standard:

- Before equipping, the player sees worn and new side by side in the same row order, with the net change. Test: Every equip, upgrade and set change shows this before it happens. Worn is always on the left. (The recorded game does the two cards but not the net change; Diablo III gives summary stats for the change; judgement; https://news.blizzard.com/en-us/article/20120910 ; layout and the net-change rule are my judgement from the video)
- A summary number must not hide a loss. Few summary stats help, too few mislead. Test: If any of Luc, Toc, HP or Tu the drops, that row is always shown, even when another row rises. (Diablo III replaced Life and Protection because the first version had become too general; official; https://news.blizzard.com/en-us/article/20120910)
- Show what differs; hide or quieten rows that are the same. Test: A comparison with two changed stats has two strong rows. (General comparison design (web shops); press-or-community; https://baymard.com/research-articles/user-friendly-comparison-tools)
- Better and worse are told by sign and shape as well as by colour. Test: In a greyscale screenshot, 5 of 5 testers name the better row. Each change has plus or minus, an up or down mark and a number. (Xbox Accessibility Guideline 103; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)
- Fewer drops that matter are better than many that do not. Test: No more than one gear decision per 10 minutes of hunting, and each one changes a stat or a behaviour. (Diablo IV Season 4 cut the number of dropped items; official; https://news.blizzard.com/en-us/article/24077223 (the 10 minutes is my judgement))
- Top gear may be a goal without a large power gap. Test: Full +9 stays within the project's limits: 12 percent faster on mobs, 10 percent on bosses, no effect in duels. (Guild Wars 2 ascended gear was described as a very low power curve; press-or-community; https://www.pcgamer.com/arenanet-guild-wars-2-ascended-backlash ; docs/mmorpg/expansion-balance.md)
- Looks once earned stay earned and are chosen apart from stats. Test: Changing a look never changes a number; an unlocked look survives salvage and class change. (Guild Wars 2 account wardrobe; official; https://help.guildwars2.com/hc/en-us/articles/230633328-FAQ-Account-Wardrobe (read as a search extract))
- Bound state and what is lost are said before the act, not after. Test: Salvage, bind and trade confirmations name the item, what is lost and what is received, and whether it can be undone. (World of Warcraft soulbound items cannot be moved between characters; official; https://us.support.blizzard.com/en/article/13445 (the test is my judgement))

Video:

- Worn left, new right, equal 240 px cards and equal row order make a fast read. Keep this layout, not the look. (0:47.1, 17:05.4)
- Five 'upgrades' lowered maximum health with no net change shown; two clicks took 1,101 to 957, minus 13.1 percent. (17:05-17:07, 30:13, 38:34, 44:12.6)
- A headline number can mislead: 794 times 4 looks bigger than 340 times 11. (37:26.2)
- From the end of an event to a stronger hero took 8.5 s; a normal bag visit had a median of 3.7 s. Gear handling can be that short. (38:26.0-38:34.5; 15 bag visits in the run)
- 23 loot labels at once, and low items were left on the ground. More drops is not more reward. (6:08-6:12.5, 44:08-44:11)
- The tooltip on the ground did not compare with the worn item, and the refine count differed between ground and bag for 4 of 5 items. (0:39.5, 38:31.0, 8:08.1, 8:24)

Gaps:

- [5] No preview on the live Forge page or on set change. Player: I pressed it and only then saw my health go down.
- [4] The text of the pair bonus does not match the result. Player: It said 10 poise and I got 3. I do not trust the numbers.
- [4] The workshop confirm step leaves out poise, the pair bonus and the difference. Player: I must do the sum in my head and I miss that my pair broke.
- [4] A new item cannot be seen, neither as a picture nor on the hero. Player: I forged a rare blade and I look the same.
- [3] Swords are the only weapon names. Player: I fight with my fists, why do I forge a sword?
- [2] The three sets cannot be compared with each other. Player: I forgot what set II was for.

Identity:

- No random lines on gear, and forging always succeeds. This is a promise to the player, not a missing feature (src/world/workshop.ts; project rule).
- Few items with names and stories, not a rain of loot. Keep two slots until each new slot changes behaviour (src/game/schoolBuild.ts GEAR).
- Quality keeps the names Tho, Tinh, Linh, Huyen. Show it by material and ornament - straw, bronze, drum rings, gold only at the top - not by the common grey, green, blue, purple scale (src/world/workshop.ts; docs/concepts/prompts/swords-common.txt).
- Vermilion means danger, so a stat loss is not red. Use minus, a down mark, a word and a dull ash tone; use bone white or jade for a gain. This choice is my judgement from docs/concepts/prompts/common.txt.
- Item pictures come from real models through the glyph pipeline, as ink shapes, never bought icon packs (scripts/assets/glyphs.mjs; docs/ARCHITECTURE.md).
- Looks stay apart from power: patterns and finery never carry stats (src/world/build.ts styles; src/world/market.ts).
- One sheet style for all pages (src/ui/WorldSheet.tsx). A comparison is a part inside it, not a new window style.

Questions:

- For every action that changes gear, what does the player see before it happens? List each entry point: forge, workshop, set change, engraving, class change.
- Which stats can go down, and where is that said in words, sign and shape?
- Is every number in an item text computed from resolveHero? Show the test that proves it.
- What does the item change in play, not only in numbers? If nothing, why does it exist?
- How does a player see at a glance which quality an item has, in greyscale, at 44 px?
- What does another player see on the hero when the item is worn, and what does it cost in triangles, textures and draw calls?
- Which saved sets use this item, and what happens to them?
- What does the item mean for each class, and is its name true for that class?

Accept when:

- 100 percent of equip, upgrade and set changes show worn, new and net change first, and any drop is always listed. How: Unit test over all weapon and charm pairs and levels 0, 3, 6, 9: every lower stat appears in the compare result. UI test for each entry point.
- Every number in item and pair texts equals the resolver's result. How: Test that builds the text from resolveHero and fails on hand-written numbers; first case: Suong Mai poise.
- The comparison is readable without colour and without scrolling on the smallest phone size. How: scripts/verify/world-layout.mjs plus greyscale screenshots; text contrast at least 4.5:1.
- From opening the page to wearing the item: at most 3 taps, and a tester answers 'better at what, worse at what' in 5 s. How: Playtest with 5 people and a stopwatch.
- No random lines, no failed forging and no change to damage or HP results. How: Existing workshop and build tests stay green; same seed gives the same item.
- Any worn-gear visual stays inside the asset and draw limits with the zone full. How: scripts/verify/budgets.mjs and the existing browser checks.

Proposals:

- **One comparison card for every gear change** (M) You tap Nhat kiem. Left: what you wear. Right: the new blade. Below, only what changes: Luc +8 with an up stroke, Tu the -3 with a down stroke, 'Mat bo Suong Mai'. One button: wear. Reuse: resolveHero, the structuredClone and work() trick in WorldWorkshop, WorldSheet, preset data. Paths: src/world/build.ts (new pure compare function), src/ui/WorldPanels.tsx, src/ui/WorldWorkshop.tsx, src/ui/WorldSheet.tsx Risk: An extra step on each equip can annoy. Show the card on selection, so the tap that wears it stays the second tap.
- **Item words written by the resolver** (S) The pair line reads 'Suong Mai: Toc 108 to 113, Tu the 30 to 33' for your own hero, and it is true. Reuse: resolveBuild, stat, resolveHero. Paths: src/game/schoolBuild.ts, src/world/build.ts, src/ui/WorldPanels.tsx line 438 Risk: The owner may want 10 flat poise, as the text says. That changes balance, so ask first, then correct either the text or the code.
- **Give each item a face and a trace on the hero** (M) The forge shows an ink drawing of the blade with rings for its quality. You wear it, and the same bronze ring shows on the hero's scabbard or wrist wrap. Reuse: scripts/assets/glyphs.mjs, worldFinery.ts attach points, quality names in workshop.ts. Paths: scripts/assets/glyphs.mjs, src/ui/parts, src/render/worldFinery.ts, src/render/worldActor.ts, server/world/interest.ts Risk: Other players' gear needs a small new field in the frame, and more parts per hero cost draw calls. Start with quality only, not with each model.
- **Compare my three sets, with names that fit the class** (S) Sets I, II and III stand in three columns with the same four rows; the best in each row carries a small mark. A Vo phu reads 'bao tay', not 'kiem'. Reuse: Preset data, the same compare function, the idea of ui/parts/Loadouts.tsx. Paths: src/ui/WorldPanels.tsx, src/world/build.ts Preset, src/world/callings.ts Risk: Three columns are tight on a phone; show two at a time there. Class names must stay labels for the same item, so sharing between classes does not break.

Traps:

- Adding random lines, failure chance or protection items because other MMORPGs sell them. Here nothing can fail, so protection has no job.
- Adding one 'item level' or 'combat power' number and calling it a comparison. It hides losses.
- Using green and red. Red already means danger here, and many people cannot tell the two apart.
- Writing numbers in item texts by hand.
- Adding slots, tiers and sets to look bigger before the two present slots are clear.
- Repeating the draft's claim that the forge already shows before and after clearly. It is true only for three stats, only in the workshop, and only behind a flag.

Notes:

- Nothing was run and the game was not played. All facts about Hon Kiem come from reading code and documents in the worktree; the repo was not changed.
- Vietnamese terms are written without accents in this result. The master prompt should use the accented forms from the code and documents.
- My arithmetic, not measured: minutes to each unlock (thresholds divided by about 940-1,020 XP per hour) and the real effect of the pair bonuses (from stat() in src/game/schoolBuild.ts). Check both with a small test before acting.
- Corrections to the draft: verify:world:builds cannot compare classes yet, and before/after stats exist only in the workshop (flag), for three stats, not on the live Forge page.
- Weak sources: the SWTOR balance post, the GW2 wardrobe help page, the Diablo IV Season 4 post, the Blizzard binding page and the GW2 press pages were seen as search extracts, not read in full. The GW2 balance post was read on a mirror site.
- Not found: an official percentage for class balance in WoW, FFXIV or GW2; an official time per unlock for the first hour. Numbers for these are marked as judgement.
- Best order across the three areas: comparison card and true item texts first (they help live players today, no flag needed), then the invisible windows, then class choice and class HUD, then the class measure, and only then tuning or a new class.
- Owner decisions the master prompt should ask for: is Suong Mai meant to give 10 flat poise or 10 percent; should Vo phu keep sharing sword items under other names; and may other players see your gear quality, which needs a new field in the frame.

### Events

Today:

- [live] One public event exists: the gate Quy Mon. It runs ready, calling (15 s, starts only when a living person is within 22 m), fight (240 s limit), rest (240 s). (src/world/zone.ts gateStep)
- [live] The gate has 3 layers. Layer health is 2100 x people within 22 m (1 to 20) and is locked when the layer starts. My in-process bot simulation broke it in 157-164 s alone, 133-142 s with 4, 129-131 s with 8, 123 s with 20. The scaling works. (src/world/zone.ts layerHP; own bot simulation of the live Zone)
- [live] Gate credit is personal, in 10 s beats. 3 beats pay in full (60 XP, 12 ash, imprint, 25% seal roll). 1-2 beats pay 20 XP and 4 ash. The last beat must be within 45 s. (src/world/hits.ts recordBeat, gateRank, participationWindow; src/world/build.ts grant)
- [live] Losing the gate pays nothing, even after two broken layers. The child enemies just vanish. (src/world/zone.ts endGate)
- [missing] Nobody far away is told that the gate is calling or fighting. The strip shows only within 25 m, the state is otherwise only in the map panel, and world sounds play only within 12 m. (src/ui/World.tsx; src/ui/WorldPanels.tsx gateText; src/engine/WorldApp.ts feedback)
- [live] Walking to the gate ring takes 2-26 s: camps 8 and 9 2-3 s, camp 6 14 s, dock 19 s, camp 3 26 s. So only camps 6-9 can arrive inside the 15 s call. (src/world/shore.ts places, camps; PLAYER.speed 6.4 m/s; own distance script)
- [missing] The personal plan lists goals with minutes, but has no entry for gate state, Thach Ve return time or the winter hour. (src/world/agenda.ts agenda, sitting)
- [live] The lake changes between normal and winter every real hour. This is a real timed event but nobody announces it. (server/world/region.ts winter)
- [flag] Two dungeons: Lo chim (2 guardians, 12 min) and Dien Vong Chuong (3 guardians, 30 min), 1-4 people, search queue, checkpoint kept 72 h, helpers get paid, credit counted in 10 s windows. (src/world/runs.ts; server/world/encounter.ts earned; server/world/rooms.ts (flag runs))
- [flag] Guild lantern wars by appointment 5, 15 or 60 minutes ahead. (server/world/lanternWars.ts (flags guild, pvp))
- [missing] There is no event chain in the open world. Winning or losing the gate changes nothing around it. (src/world/zone.ts endGate)
- [pond-only] The single player pond already has a slow gong for the gate opening and closing, and a great bell effect. (src/audio/cues.ts (gate events, gong); src/render/vfx/bell.ts; src/render/world/greatBell.ts)

MMORPG standard:

- Tell the whole map about a public event before it starts, not only the people standing next to it. Test: For every camp and the dock: is the first notice at least as early as the walking time to the ring (26 s for the farthest camp)? Today: no notice at all beyond 25 m. (Diablo IV 1.2.0: warning one hour ahead, a second one 15 minutes ahead, plus an in-game announcement; official; https://news.blizzard.com/en-us/article/24092662/diablo-iv-patch-notes-1-0-1-2)
- Repeating events run at times a player can learn, and the next start can be read in the game. Test: Can a player at the dock read the next start of the gate, Thach Ve and the winter lake in one place within 5 s? yes/no (Guild Wars 2 megaserver: boss events at the same real times every day on every world; official; https://www.guildwars2.com/en/news/the-megaserver-system-world-bosses-and-events/)
- People who really took part get something even when the event fails, but always less than for a win. Test: Lose the gate with 3 beats and one broken layer. Is the pay above 0 and at or below one third of a win? (Final Fantasy XIV 4.0: the Twist of Fate bonus goes to everyone with a rating even if the FATE fails; official; https://na.finalfantasyxiv.com/lodestone/topics/detail/8937c86379b2124393409732025dac57f23839bc)
- Enemy health follows the number of people near the event, not only those already hitting. Test: Fight length with 1, 4, 8 and 20 people stays within 35% of the median. The gate passes today (123-164 s). (Final Fantasy XIV 7.5 (Occult Crescent): players within 180 yalms count towards enemy health; official; https://na.finalfantasyxiv.com/lodestone/topics/detail/07320affa7e0fcd9685afcbe54fbf55405b6d822/)
- Rewards are personal. Another player joining never costs you anything. Test: Two players with the same beats get the same pay, whoever landed the last hit. Passes today; it must stay true. (Guild Wars 2; official; https://www.guildwars2.com/en/the-game/dynamic-events/)
- Success and failure both visibly change the area and lead somewhere. Test: Within 10 s after a win and after a loss, does something different happen near the gate that lasts at least 60 s? yes/no for each result (Guild Wars 2 event chains; official; https://www.guildwars2.com/en/the-game/dynamic-events/)
- A key event signal uses at least two channels (sound plus text or shape) and never colour alone. Test: With sound off and the picture in grey, can a tester name the gate state within 3 s? And with the HUD hidden, by sound only? (Xbox Accessibility Guideline 103; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)
- Do not split a small population over several events at once. Test: With 8 or fewer people in a region, count public events in their fight phase at the same time. Must be at most 1. (Guild Wars 2 uses rotations because running everything hourly would spread players too thin; official; https://www.guildwars2.com/en/news/the-megaserver-system-world-bosses-and-events/)

Video:

- One bar carries the first stage: it fills with kills, and the elite drops in the same second it is full. The player never asks what starts the next stage. (1:57-2:25, 13:12-13:39, 39:45-40:10)
- In the rift the 60 s meter is itself the next reward. When time ends you keep what you earned, so the end of the timer is never a failure. (16:14-16:20, 29:07-29:22; timer end 6:04.0, 30:06.2)
- From the end of the event to a stronger character takes 8.5 s. The reward is felt while the fight is still fresh. (38:26.0-38:34.5)
- New enemies are announced by dust or a burst for 1.3-1.7 s before they can act. (8:36.8-8:38.3, 37:59.0-38:00.5)
- What to avoid: a choice whose label can only be read from a few steps away. (12:08.0, 23:28.7, 38:28.5)
- What to avoid: the important elite gets lost behind blasts. An event target needs a mark that stays above effects. (2:33.0, 25:36.0)

Gaps:

- [5] The gate calls and fights in silence for everyone farther than 25 m. Player: I hunt alone for twenty minutes and never learn that people were fighting together 20 seconds away.
- [4] A lost gate pays nothing, not even for broken layers. Player: Four minutes of real work are gone. Next time I will not help a weak group.
- [4] The gate stands alone. No result changes the camps, the bridge or the boss. Player: The world does not notice what we did.
- [3] Only one kind of public event, always with the same three layers and the same line attack. Player: After the third time I know every second of it.
- [3] The plan panel does not list the gate, Thach Ve or the winter hour. Player: I must open the map and check places by hand to know what is on.
- [3] The 240 s rest has a timer but no suggestion of what to do with it. Player: Everybody runs off without a word, and the group breaks up.
- [3] The first gate win or first dungeon clear has no moment of its own that says what it opened. Player: I got numbers, but did I just finish something?

Identity:

- Colour meaning is strict: cyan only for the hero and souls, vermilion only for danger and enemy eyes. An event signal may use bone white, bronze or ink. (docs/concepts/prompts/common.txt)
- The signal of this world is a bell, a gong, a drum or a lantern. No sirens, no neon pillars, no arcade banners. (src/audio/cues.ts gong; src/render/vfx/bell.ts)
- Ornament comes from Dong Son bronze drums: rings, sawtooth bands, long-billed birds, a many-pointed star. An event badge uses these, never kanji or fake writing. (docs/concepts/prompts/common.txt)
- No gore. A broken gate turns to ink, ash and paper. (docs/concepts/prompts/common.txt)
- No reward for the last blow. Standing still earns nothing; hitting, guarding and helping earn. (docs/mmorpg/plan.md, normal enemy credit; src/world/hits.ts)
- Online play never slows time for others. A win moment is local picture and sound only. (project rule)
- Event names stay short Vietnamese with a poetic object: Quy Mon, Lo chim, Dien Vong Chuong. (src/world/shore.ts, src/world/runs.ts)

Questions:

- For each event: who hears of it, through which two channels, how many seconds before, and from how far away?
- For each event: what do 1, 4, 8 and 20 people see in the fight length? Show simulated numbers, not a guess.
- What does a player with 3 beats get on a loss, and why can nobody farm losses for more per minute than wins?
- What is different in the world 10 s after a win, and 10 s after a loss? How long does it last and what cleans it up after a server restart?
- What can one single player do when nobody else is online?
- Which existing state (gate.phase, bossReady, winter) already holds the data, so that no new server clock is needed?
- How does the change move XP and ash per hour of routes A and B? Give the world-balance numbers before and after.
- What does the event look like in this project's own words, sounds and ornaments, with no copied symbol from another game?

Accept when:

- Everybody in the region learns of a calling or fighting gate within 2 s, with place, distance and seconds left. How: Extend scripts/verify/world-gate.mjs with one bot at the dock and one at camp 3. Assert the notice arrives and names the gate. Take a screenshot at 390 px width: the four action buttons stay free.
- The notice works without sound and without colour. How: Run once muted and once with a grey filter. Five testers name the state within 3 s.
- A lost gate pays participants who broke at least one layer, and losing on purpose is never better per minute than winning. How: Unit test in tests/world/world.test.ts: 3 beats plus 1 layer plus timeout gives the agreed amount, 0 beats gives 0. Table of XP per minute for win, loss and hunting.
- Gate fight length stays 120-180 s for 1, 4, 8 and 20 people. How: Bot run in the style of scripts/verify/world-gate.mjs with fixed seeds, 10 runs each, report the median.
- Routes A and B stay within 10% XP and 15% ash per hour, also in a trip where the gate is lost. How: pnpm verify:world:balance before and after; add a row for the lost or missed gate.
- Next start of gate, Thach Ve and winter is readable in one place. How: tests/world/agenda.test.ts checks three rows with seconds; a new tester finds them in under 5 s.

Proposals:

- **Chuong goi (the calling bell)** (S) You fight at camp 3. A low gong comes from the east, one bone-white ring spreads on the small map and one line says: Quy Mon tap hop, 26 giay di bo. Tapping it starts the existing auto-walk. The gong softens with distance but never disappears. Reuse: gate.phase and gateText data that the client already has, the gong cue in src/audio/cues.ts, auto-walk in src/world/navigation.ts, the map panel. No new model and no longer call needed: the fight lasts about 130 s, so late people still reach 3 beats. Paths: src/engine/WorldApp.ts, src/ui/World.tsx, src/ui/WorldPanels.tsx, src/world/agenda.ts Risk: Too many notices become noise. One gong per call, one line, off switch in settings, silent while the player is in a duel or dungeon.
- **Cong giu lai (credit kept on a loss)** (S) Time runs out. The gate closes with a deep stroke, and a paper slip says: Da pha 2/3 an, nhan 20 tu vi, 4 tro. A second line names what was missing: Khoa cuoi con 1/4. Reuse: The existing late grant of 20 XP and 4 ash, beats and layers already counted. Paths: src/world/zone.ts endGate, src/world/hits.ts gateRank, src/world/build.ts grant, server/world/region.ts texts Risk: Owner decision because it changes the economy. Must need at least 3 beats and 1 layer, and be checked against farming.
- **Du am (aftermath)** (M) Win: the lanterns near camps 8 and 9 light up for 60 s and one camp leader rises there, 2-3 s walk away, so the group stays together. Loss: a few gate children walk to the next camp and must be pushed back. Reuse: Extra mob slots in updateCamps, gate children, lantern lights in src/render/shore.ts, traits from src/game/enemies/traits.ts for the leader. Paths: src/world/zone.ts, src/world/shore.ts, src/render/shore.ts; new flag in src/world/journey.ts features Risk: Adds XP to the gate route. Pay the leader from the same budget and rerun world-balance. State must survive a restart.

Traps:

- Copying the rift of the reference game with its neon ring. It breaks the bell and lantern language of this project.
- Starting a second public event before the first is announced well. With few people online it only splits them.
- Making the call longer for everybody to fix arrival. The fight already lasts long enough; the missing part is the message.
- Paying losses so well that groups fail on purpose.
- Shaking the screen or slowing time for the whole region at a win.
- Showing the event only by a red glow. Red is danger, and it fails for colour-blind players.

### Routes

Today:

- [live] The shore is 308 x 224 m with 9 camps of 4 enemies. That is 36 camp enemies, about 0.5 per 1,000 square metres. (src/world/shore.ts camps; own distance script)
- [live] 8 of 9 camps have the same make-up: three husks and one wisp. Only Bai truc 6 has a brute. (src/world/shore.ts bruteCamp; src/world/zone.ts spawn)
- [live] Each enemy returns after 75 s. With 6 or more active people within 16 m a camp gets 4, later 8 extra enemies. (src/world/zone.ts campRespawn, updateCamps)
- [live] Walking gaps at 6.4 m/s: west camps 5.2-7.7 s apart; camp 7 to 8 5.9 s, 8 to 9 9.3 s, 9 to 6 11.6 s. Dock to shrine 12.2 s, gate 22.9 s, bridge 25.8 s, boss 11.1 s. (src/world/shore.ts places; own distance script)
- [live] Two shortcuts exist: bridge to dock after quest bridge, and the bell road in the lake after quest lake. (src/world/shore.ts bellRoad and bridge shortcut)
- [live] One line always names the next quest step, and the nearest camp that still has enemies can be found. (src/world/route.ts quest, hunt, campStatus)
- [flag] Auto-walk to a goal; it stops in combat or danger. (src/world/navigation.ts routeTo, steer (flag routes))
- [flag] Story journal with six chapters, side jobs, repeat jobs and carvings. (src/world/story.ts journal (flag story))
- [flag] Mount gives 25% more speed on roads only. (src/world/animals.ts onRoad (flag pets))
- [live] Project measurement with bots, 60 trips of 20 min: route A against B solo 936 against 1,020 XP per hour (9% gap), 2 people 6.2%, 4 people 1.5%, 8 people 4.9%. Missing the gate raises the gap to 11.4, 17, 26.3 and 15.7%. (docs/mmorpg/playtest.md; target 10% in docs/mmorpg/plan.md section 8.1)
- [live] My solo bot, 20 min on route A: median fight 3.6 s, median gap 5.3 s, longest gap 42.9 s, a foe near only 24% of the time, all camps of the route empty 22% of the time. East camps only: all empty 69% of the time. (own in-process simulation of src/world/zone.ts Zone; a skilled bot, not a person)
- [pond-only] Named elites or camp leaders with marks do not exist in the open world. The pond has them (aegis, volatile and others). (src/game/enemies/traits.ts, ELITE in src/game/config.ts, src/render/vfx/traits.ts)

MMORPG standard:

- After a peak give a short calm, then build up again. The calm has a planned length and is not an accident. Test: On each route: median gap between fights 5-15 s and no gap above 45 s for a solo player. Today route A longest gap 42.9 s, east only 62.6 s. (Left 4 Dead: relax phase of 30-45 s, or until the team has moved on far enough; talk-or-dev; The AI Systems of Left 4 Dead, Michael Booth, Valve (read in the copy at https://www.readkong.com/page/the-ai-systems-of-left-4-dead-michael-booth-valve-9664541))
- A hunting route must not run dry for the people it is meant for. Test: Share of time with every camp of the route empty: at most 10% for 1 person and 15% for 4. Today 22% solo on A, 13% on B. (Own measurement; numbers are a proposal; judgement; Simulation of the live Zone plus docs/mmorpg/playtest.md)
- Each new camp on the first trip teaches at most one new enemy pattern, and mixes come after both parts are known. Test: List the camps in quest order. Does any camp show two patterns the player has never met? Must be no. Does each route show at least 3 different camp shapes? Must be yes; today no. (Action RPG practice; press-or-community; https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs)
- The next goal is always given in words plus a mark on the map plus a distance, never by colour alone. Test: Stop at 20 random moments in the first hour. Is the next goal readable within 3 s in at least 19? (Xbox Accessibility Guideline 103; official; https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103)
- New players have their own shared activity, because fewer things are open to them. Test: Does a new hero meet one public activity they can earn credit in during the first 15 minutes, less than 30 s walk from the quest line? yes/no (Guild Wars 2 keeps a separate event rotation for level 1-15 zones; official; https://www.guildwars2.com/en/news/the-megaserver-system-world-bosses-and-events/)
- Two routes for the same people pay about the same, also when a timed part is missed. Test: XP per hour within 10% and ash within 15% for 1, 2, 4 and 8 people, in both cases: gate won and gate missed. Today the missed case fails (11.4-26.3%). (Project rule; judgement; docs/mmorpg/plan.md section 8.1; docs/mmorpg/playtest.md)
- A walk with nothing to do, see or choose is short, and a way already walked gets a shortcut. Test: No stretch of a route longer than 12 s without a camp, landmark, gathering point or view. The return to the dock takes 10 s or less after the first full trip. (General MMORPG practice; number is a proposal; judgement; Own distances: longest camp gap today is 74 m or 11.6 s)

Video:

- About two thirds of the way to the first boss is combat (63-71%), with 12-13 fights of 11-16.5 s and calm gaps of 9-10 s. Our fights last 3.6 s. Longer, mixed fights give more density than simply more enemies. (way to the first boss in four runs, for example 1:57-7:30; numbers from verdict E01)
- The walkable path is 1.3-2.4 times brighter than its sides in 9 of 9 frames. Light leads, no arrow needed. (nine frames across all four runs, checked in verdicts.txt)
- A 60 s blessing shrine gives the next minute its own purpose, with a clear countdown in the buff row. (1:40.0, 24:35.0, 42:01.0)
- A rest point stands directly before the boss: child statues refill life at once. (1:40.2, 24:23.4, 44:46.6)
- What to avoid: in darkness the goal light is off the screen and nothing points to it. (10:25-10:31)
- What to avoid: black loading of 1.4-6.2 s before the second boss with no picture and no hint. (before the second boss in each run (verdict E25))

Gaps:

- [5] Fights are over in about 3.6 s and look the same at 8 of 9 camps. Player: I am mowing grass, not reading enemies. Camp 4 is camp 1 again.
- [4] Alone on a route, all camps are empty about a fifth of the time at bot speed. Player: I run past burnt-out places and wait.
- [4] Missing the gate breaks the balance of the two routes by up to 26%. Player: If I am unlucky with time, my route was the wrong one.
- [4] No leader, rare enemy or small landmark event between camps. Player: Nothing on this trip can surprise me.
- [3] The eastern three camps alone cannot carry one player (69% empty time). Player: The bell shore is only worth it with the gate.
- [2] The long stretches camp 8 to 9 (60 m) and 9 to 6 (74 m) have nothing planned on them that a solo player can do. Player: This is just walking.

Identity:

- Bamboo is a shared weapon: a felled stalk warns, falls, hurts and grows back in 45 s. Each new camp shape should have a use for it. (src/world/zone.ts stalks)
- Places keep Vietnamese names tied to land and water: Ben Den, Bai truc, the bell shore. (src/world/shore.ts)
- Stone platforms on a black pond, stone lanterns, petals, mist. Paths are led by lantern light, not by glowing lines on the floor. (docs/concepts/prompts/common.txt)
- Vermilion light marks danger only. A camp leader may have a vermilion mark; a blessing shrine must not.
- No second XP bar. Route progress shows as realm steps, carvings and marks on the stone. (docs/mmorpg/realm-progression.md)
- One main line of guidance at a time, in one short sentence. (src/world/route.ts quest)
- Auto-walk ends the moment there is danger. The player fights with their own hands. (src/world/navigation.ts)

Questions:

- For each camp: what is the one question it asks the player that the previous camp did not?
- What are the median fight, the median gap, the longest gap and the empty share for 1, 2, 4 and 8 people, before and after?
- What does route B pay when the gate was missed, and what small replacement keeps it within 10%?
- Which part of the longer fight comes from new behaviour, and which part only from more health? More health alone is not accepted.
- Where on the first trip does the player learn each enemy, each use of bamboo and the guard? Give a table by minute.
- What does a player see at each 12 s of walking? Name the landmark, sound or choice.
- How does the camp work when 1 person and when 12 people stand in it?
- Which of these changes needs new art? If any, why can existing models, marks and lights not do it?

Accept when:

- Route parity: 10% XP and 15% ash per hour for 1, 2, 4 and 8 people, gate won and gate missed. How: pnpm verify:world:balance, plus a new run in which the gate is never fought; print both tables.
- Solo empty share at most 10%, longest gap at most 45 s, median fight 6-12 s in at least half of the camps. How: Turn the simulation into a script beside scripts/verify/world-balance.mjs with fixed seeds and print the four numbers.
- At least 3 different camp shapes on each route, one leader at a time per route, warned by mark and sound. How: Table from shore.ts data in a unit test; screenshot of each camp from the game camera.
- Five new people without help reach the shrine, the first camp and the root choice. How: Watch the first 15 minutes on a phone and a computer. Note every stop longer than 10 s and why. docs/mmorpg/playtest.md says no real new group was measured yet.
- Draw calls and title payload stay inside scripts/verify/budgets.mjs (147 calls High, 105 Low, 13.75 MB title payload). How: Run the visual and timing profiles that feed budgets.mjs.

Proposals:

- **Thu linh bai (camp leader)** (M) You enter Bai truc 4. One husk is a fifth larger and wears a stone skin that breaks only when it is hit from behind or by falling bamboo. A low growl and one mark over its head say so. The fight takes 10 s instead of 4 and pays for it. Reuse: ELITE and the traits of the pond with their drawing (src/game/enemies/traits.ts, src/render/vfx/traits.ts), same models, same XP budget as the 4 enemies it replaces. Paths: src/world/zone.ts spawn and resolve, src/world/telegraph.ts, src/render/worldActor.ts; new flag in src/world/journey.ts features Risk: Can break route parity. Put the same number of leaders on A and B and rerun world-balance. Only one trait per leader, so it stays readable.
- **Ba dang bai (three camp shapes)** (M) Camp 1: three husks in a row. Camp 3: two wisps behind a bamboo screen, so you cut the screen or walk round. Camp 5: husks that arrive in two groups 3 s apart. Your hands do something different each time. Reuse: Husk, wisp and brute as they are, positions and spawn delays only, the 2 s spawn animation as the warning. Paths: src/world/shore.ts camps, src/world/zone.ts updateCamps, tests/world/hunt.test.ts, tests/world/route.test.ts Risk: Wisps far away frustrate players without flying swords. Keep them in reach of a dash and check each weapon class.
- **Bia phuc (60 s blessing stone)** (S) Between camps 9 and 6 stands an old stone. You touch it, bone-white rings run over it and a 60 s countdown appears: the next three guards on time give a soul back. You run to the next camp to use it. Reuse: The seven stones in shore.ts, the state row of the HUD, bronze drum ring ornament. It fills the 74 m walk. Paths: src/world/shore.ts stones, src/world/zone.ts, src/ui/World.tsx Risk: Must not become a second resource or a must-have. One per route, personal, same strength on both routes.

Traps:

- Adding more health or more enemies and calling it density. The problem is 3.6 s fights of one kind.
- Shorter respawn for everything. It lifts XP per hour for groups and breaks the level curve.
- Tuning only for bots. Bots walk straight and hit without pause; people see fewer empty camps.
- Glowing arrows on the ground. Use lantern light and bright path stones.
- A teleport network. The map is only 308 m wide; one ride home is enough.
- Changing route A without running route B again.

### Bosses

Today:

- [live] Thach Ve, the only open-world boss, always has 4600 HP. It does not scale. Bot simulation with new gear: 64 s alone, 36 s with 2, 17 s with 4, 9 s with 8, 3 s with 20. (src/world/zone.ts summon (ENEMIES.warden.hp); own in-process simulation)
- [live] It has one attack: a sweep of 5 m and 212 degrees, 0.67 s warning, then 65 ticks of rest. One blow every 1.75 s, about 36 times in a solo fight. No second phase. (src/world/zone.ts enemyStep; src/world/telegraph.ts windup, arc)
- [live] The warning is 40 ticks (0.67 s) for a husk claw of 2.65 m, a brute slam of 3.5 m and the boss sweep of 5 m. Only wisp (50) and gate (60) differ. In the pond the warden sweep takes 0.9 s and the brute slam 0.95 s. (src/world/telegraph.ts windup; src/game/enemies/warden.ts)
- [pond-only] warden.glb has 18 clips. The world plays only cleave_windup, cleave, move, idle, spawn and death. Leap, barrage, summon, art, cleave_back, roar and stagger are there and unused. (public/assets/warden.glb; src/world/zone.ts)
- [live] Credit needs at least 1% damage or real defence within 15 s and 24 m. Up to 20 seats. A run with no hit taken earns warden-clean. It returns after 300 s. (src/world/zone.ts resolve, gather, bossReady; src/world/protocol.ts wardenLimit)
- [live] If everybody leaves, Thach Ve stays awake with its current health and blocks a new call. There is no time limit. (src/world/zone.ts summon, enemyStep)
- [flag] Five dungeon guardians have names, their own puzzle (pillar, valves, boat, twin lamps, seals) and a shield that returns at 2/3 and 1/3 health. All hit with the same single blow of brute or warden. HP x (1 + 0.9 per extra person). (server/world/encounter.ts vigour, guards, perils; src/world/runs.ts (flag runs))
- [flag] The hint line of the boss strip always names the current mechanic. After a failed run the player only reads: time up, all fell, or not enough credit. (src/world/runs.ts RunView.hint; server/world/rooms.ts notify)
- [missing] World bosses have no entrance, no phase moment, no defeat scene and no music (music volume is set to 0). The camera does step back within 14 m. (src/engine/WorldApp.ts setVolumes(0, ...); src/render/worldView.ts arenaShots)
- [pond-only] The pond has finished shared boss rules: second phase at half health, an attack is not picked twice in a row, poise and stagger, entrance camera, defeat scene. (src/game/enemies/boss.ts enterSecondPhase, pickAttack; src/render/entrance.ts; src/render/finale.ts)
- [pond-only] Five pond bosses: Thach Dang Ve, Tam Ma, Giao Long, Van Cot, Cuu Vi Ho (4600-6900 HP). Fox has 17 clips and its fights are pounces, tail blows and fires. Dragon and giant have no clips; code moves their bones around one player. (src/game/enemies/warden.ts, rival.ts, dragon.ts, giant.ts, fox.ts)
- [missing] No boss or dungeon has a weekly limit or a first-clear reward beyond marks and medals. (src/world/build.ts grant; src/world/runs.ts medals)

MMORPG standard:

- A boss that everyone may join gets health for the number of people in the fight. Test: Kill time with 1, 4, 8 and 20 people stays between 60 and 180 s. Today 64, 17, 9 and 3 s: fail. (Final Fantasy XIV 7.5 counts people near the fight; Lost Ark guardians scale health and stagger with the number who enter; Diablo IV 1.2.0 raised world boss health; official; https://na.finalfantasyxiv.com/lodestone/topics/detail/07320affa7e0fcd9685afcbe54fbf55405b6d822/ and https://playlostark.com/en-us/game/guide/guardian-raid-guide)
- The bigger the danger area, the longer the warning. Time to see it plus time to walk out. Test: For each blow: warning >= 0.5 s + (radius - 2 m) / 6.4 m/s. Husk 0.60 (has 0.67, pass), brute 0.73 (has 0.67, fail), boss sweep 0.97 (has 0.67, fail). (Formula is a proposal. Simple reactions are about 265 ms and telling two moves apart 400-500 ms; judgement; https://ki.infil.net/reaction.html and https://www.engadget.com/2013-09-11-the-art-of-wushu-the-limits-of-human-reaction-time.html)
- Teach the base pattern first, then change it in a new phase that everybody notices. Test: Before phase two every base attack was shown at least twice. The new phase brings at most 2 new things and starts with a pause of 1.5 s or more in which nobody can be hurt. (Action RPG practice: new behaviour after the first patterns are learned; press-or-community; https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs)
- After a death or a failed run the game says what did it and what would have helped. Test: Within 2 s after each fall: name of the enemy, name of the blow, one way out. After a failed run: which mechanic was missed. Today none of this. (Path of Exile 2 added a death recap for its 1.0 release; press-or-community; https://www.poe-vault.com/poe2/news/path-of-exile-2-1-0-adds-a-death-recap-and-ggg-confirmed-it-after-mark-roberts-died-on-stage)
- Limit the strong reward, not the fight. People may repeat a boss and help friends as often as they like. Test: Kill the boss twice in one week: is the second fight allowed, and does the game say before the start that the special reward is already taken? (World of Warcraft: loot from a world boss once per weekly reset, kills without limit. Lost Ark saves unused daily rewards as rest bonus; official; https://support.blizzard.com/en/article/269958 and https://playlostark.com/en-us/game/guide/guardian-raid-guide)
- Every boss fight has a clear end that is shown before it starts: time limit, revivals, and what happens when all leave. Test: Are the three answers on the start panel? Does an abandoned boss go home and heal within 30 s? (Lost Ark guardian raids: 20 minutes and 3 shared revivals; official; https://playlostark.com/en-us/game/guide/guardian-raid-guide)
- A dungeon boss is short, its blows are easy to recognise, and its puzzle fits in one sentence. Mistakes are forgiven but cannot be ignored. Test: Can the hint be said in one line of 60 characters or less? Does one mistake cost less than 50% health? Does ignoring the puzzle make the kill impossible or at least twice as long? (World of Warcraft: The Burning Crusade, designer post-mortem of a dungeon boss; talk-or-dev; https://gamedesignskills.com/game-design/post-mortem/content-design-dungeon-boss-hungarfen-the-mushroom-dancer/ (read through a search summary only))
- Fight length and phases follow the kind of content. Test: Camp leader 8-15 s, 1 phase. Dungeon guardian 70-120 s, 1-2 phases. Open-world boss 90-180 s, 2 phases. Last dungeon boss 120-180 s, 2-3 phases. Measure the median of 10 runs. (No official numbers found. Based on this project's dungeon runs (70-152 s) and on the video (83-227 s); judgement; docs/mmorpg/expansion-playtest.md; video verdict B01)

Video:

- Bigger moves get longer tells: palm slam 0.7 s, rune blades 0.95-1.15, breath about 1.1, red cross 1.05-1.75, long leap about 1.75 s. (red cross 33:56.4 and 48:26.5; rune lines 34:49.0-34:50.75)
- What to avoid: a tongue with half-screen reach after only 0.4 s. (30:58.10-30:58.50, 46:43.6-46:44.07)
- The deadliest toad hit is a late ring 0.5-0.6 s after the landing, for 48-59% of health. If we use a landing ring, it needs its own visible warning. (18:31.75, 19:01.55, 45:21.3)
- A shield icon beside the boss bar goes out only when the shield is broken, and then the boss is open for 3.3-10.3 s in which health falls 2-3 times faster. Players see the reward for solving it. (9:52.3-9:55.6, 35:43.6-35:48.9, 50:17.7-50:28.0)
- What to avoid: the third darkness comes with no warning, while the first two are tied to health marks. (10:40.5, 21:51.4, 35:48.9, 50:11.7)
- The win has two steps: a ceremony of about 10 s, then a permanent gain that is named. (8:10, 19:20.5, 32:32, 46:55.5)

Gaps:

- [5] Thach Ve melts in a group: 17 s with 4 people, 3 s with 20. Player: I came with friends for the big boss and it was dead before I reached it.
- [5] One blow, the same rhythm, about 36 times. Player: I solved it in ten seconds and then waited for the bar to end.
- [4] The widest blow has the same short warning as a small claw. Player: I saw it and still could not walk out. It feels unfair.
- [4] Five dungeon guardians with five names strike in the same way. Player: New name, same enemy.
- [4] No entrance, no phase moment, no defeat scene, no music in the open world. Player: The boss is just a large enemy with a bar.
- [4] A fall or a failed run does not name the cause. Player: I died and learned nothing. The next try will be the same.
- [3] An abandoned Thach Ve stays awake and blocks the next call. Player: I cannot start my fight because others left theirs.

Identity:

- Thach Ve is a stone lantern guardian. Its lantern turning red is the sign of phase two, not a coloured aura. (src/game/enemies/warden.ts, src/game/enemies/arts.ts)
- Its art belongs to the season: blossoms, woven bamboo, crimson leaf cuts, frost crystal. Every figure leaves room to stand. (src/game/enemies/arts.ts, BOSS_ARTS in src/game/config.ts)
- Boss names are Vietnamese with their own myth: Tam Ma, Giao Long, Van Cot, Cuu Vi Ho. (heads of the files in src/game/enemies)
- Danger on the ground is vermilion brush work and exactly the shape that hits. One geometry feeds both. (src/world/telegraph.ts)
- Defeat is ink, ash and the soul in cyan. No gore. (docs/concepts/prompts/common.txt)
- No boss strikes before the camera is back with the hero. (src/render/entrance.ts)
- The simulation stays deterministic and time is never slowed for others. Hit stop and camera are local. (project rule)
- Dungeon guardians are beaten by using the place: pillar, valve, boat, lamp, bell. Keep this puzzle and make the blows fit it. (server/world/encounter.ts)

Questions:

- For each blow: shape, radius, warning in seconds, time to walk out, damage as share of health, and which answers work (walk, dash, guard on time, bamboo)?
- What does the player learn in the first 30 s, what changes at half health, and what sign announces it without text?
- What are the kill times for 1, 2, 4, 8 and 20 people with new and mid gear? Show the simulation.
- What happens when a person joins late, leaves or loses connection? May health already lost ever come back?
- What does the game tell a player in the 2 s after a fall?
- When all leave, when does the boss go home, and who may call it next?
- Which clips in warden.glb and which rules in src/game/enemies are used? If something new is made, why?
- For a boss from the pond: which parts aim at the one player, and how do they choose among 20 people on the server?

Accept when:

- Thach Ve kill time 60-180 s for 1, 4, 8 and 20 people, new and mid gear. How: Seeded bot simulation of the Zone, 10 runs each, median and range. As an estimate from my runs, HP x (1 + 0.9 x (people - 1)) alone gives about 54-66 s in all sizes; the second phase adds the rest.
- Every blow meets the warning rule 0.5 s + (radius - 2) / 6.4. How: Unit test in tests/world/timing.test.ts that loops over all attack kinds and fails on a short one.
- No attack is used more than twice in a row; each base attack is seen at least twice before phase two. How: Seeded test in tests/world/warden.test.ts, 100 fights.
- What the ground shows is what hits, at 150 ms delay. How: tests/world/prediction.test.ts plus pnpm verify:world:response with a player just inside and just outside of the edge.
- After a fall the screen names enemy, blow and one way out within 2 s; after a failed dungeon the missed mechanic. How: Browser check for each attack kind. Ask 5 testers what killed them: at least 4 answer correctly.
- An abandoned boss goes home within 30 s and can be called again. How: tests/world/warden.test.ts: all leave, 30 s of ticks, summon returns true.
- Dungeon times stay 70-120 s per guardian in story mode, highest XP per hour stays below +10% over the routes. How: pnpm verify:world:dungeons and compare with docs/mmorpg/expansion-playtest.md (+8.6% today).

Proposals:

- **Thach Ve thuc giac (health by people, honest warnings, two phases)** (L) You strike the stone. The guardian rises for 2 s, its lantern glows, one deep roar. The sweep now takes 1 s and shows its edge. Then it crouches: a round shadow 7 m away, 1.25 s, it leaps. At half health the lantern turns red, it plants the sword, and the season draws its figure on the ground. Reuse: 18 clips already loaded, enterSecondPhase and pickAttack from src/game/enemies/boss.ts, figures from arts.ts, the health formula of the dungeons, warden and roar sounds in src/audio/cues.ts. Paths: src/world/zone.ts, src/world/telegraph.ts, src/world/protocol.ts, src/render/worldThreats.ts, src/render/worldActor.ts, tests/world/warden.test.ts; new flag in src/world/journey.ts features Risk: Hit test, prediction and drawing must change together. Ship in steps: first health and warning time (S), then leap, then phase two.
- **Vi sao nga (why you fell)** (S) You fall. While the ink closes, one line stays: Thach Ve · Quet nua vong · 62 mau. Below: Lui 3 buoc hoac do dung luc. After a failed dungeon: Khien con 1 lan, van thu hai chua mo. Reuse: Damage events and mechanic hints that the server already has, the 8 s of the death state. Paths: src/world/zone.ts, server/world/rooms.ts notify, server/world/region.ts, src/ui/World.tsx Risk: Long text on a phone. Two lines at most, no blame, no numbers that a new player does not know.
- **Nam ho phap, nam loi danh (five guardians, five ways to strike)** (M) The boatman pushes in a long line with his pole, the twin lamp keepers strike in turn left and right, the bell master sends rings from the bell. In the first 10 s you see that this is another opponent, before the puzzle starts. Reuse: Line, circle and sector shapes in telegraph.ts, unused warden clips, the present puzzles and hints. Paths: server/world/encounter.ts, src/world/runs.ts, src/world/telegraph.ts (flag runs) Risk: New blows during a puzzle can overload people. One own blow for each guardian, never at the same second as a mark.
- **Cuu Vi Ho qua ben (the fox comes over)** (L) Mist on the lake, a bell rings backwards. The fox trots round the group, crouches 0.74 s and springs at the one it looks at; that person sees the circle, the others see her eyes turn. Reuse: fox.glb with 17 clips (1.2 MB, loaded late), spring, tail and fire numbers from src/game/enemies/fox.ts, src/render/vfx/fox.ts, sounds. Order for later: fox, then Tam Ma (uses the hero body), then dragon and giant, which have no clips and need a server rewrite. Paths: src/world/zone.ts or server/world/encounter.ts, src/render/late.ts, src/render/worldModel.ts Risk: Her mind knows only one player, and the maze needs a new idea for groups. Start as a dungeon guardian for 1-4 people without the maze, after Thach Ve is finished.

Traps:

- Only raising health. A 3 minute fight with one blow is worse than a 1 minute fight.
- Healing the boss or raising its lost health when someone joins late. Lock or add only on top, as the gate layers do.
- Bringing over all five pond bosses at once. Two of them are moved by code around one single player.
- Using total darkness in the open world. Keep it, if at all, for one dungeon guardian with a clear warning each time.
- A weekly lock on the fight itself. It splits friends and empties a small server.
- Putting new boss models into the title download. They must come late, see src/render/late.ts and scripts/verify/budgets.mjs.

Notes:

- Method: all code facts were read in the worktree. Distances, route numbers, gate and Thach Ve kill times come from my own in-process bot simulations of the live Zone class (no server, nothing in the repo changed). The bot is more skilled and steadier than a person, so treat the seconds as an order of size.
- The public deploy does not set WORLD_FEATURES (docs/mmorpg/handoff.md), so everything marked flag is not visible to players today. The gate, camps and Thach Ve are visible, so work on them reaches people first.
- Suggested order by effect for the effort: calling bell (S), Thach Ve health by people and longer sweep warning (S, first step of the L proposal), why you fell (S), then camp leaders and camp shapes (M), then phase two, then new guardian blows, then the fox.
- Owner decisions needed: pay on a lost gate, any weekly limit on a special reward, and whether the gate may hand over to a leader at camps 8 and 9. All three touch the economy.
- Source limits: the Guild Wars 2 wiki, FFXIV wiki and Game Design Skills pages refused direct reading. The dungeon boss rule, the WoW loot rule and the Path of Exile 2 recap were read through search summaries of the linked pages, not in full. No official number for boss fight length or warning length was found, so those are marked judgement.
- The writer of the master prompt should ask for numbers before and after in every plan: world-balance, world-dungeons and a new seeded boss table for 1, 4, 8 and 20 people. Without them a boss or route change cannot be judged.
- Video times follow verdicts.txt where it differs from tarae-research.md. In particular the deadliest toad hit is the late ring after the landing, not the landing itself.
- Vietnamese strings in the proposals are written without accents here and are only samples. The final text needs proper accents and the project's own voice.
