# Flying blades in the manner of wuxia and xianxia

Written on 24 December 2026, and in the game since the same day. The rules of the game stay as they are; what changes is everything one sees of the flying blades.

What came after is in [soul-swords-plan.md](soul-swords-plan.md): another light and a wider fan for all nine, a new *Tử Điện* that writes in ink, and a limit of 40,000 triangles. Where the two differ, that one holds.

## What was wrong with the old ones

- They were flat plates with neon lines on them. From the camera of the game, 14 m away, one saw the lines and not the weapon.
- All of them hung behind the ronin like signs on a rack. Nothing on them moved by itself.
- The signs on them were made up, and looked like writing that is not there.

## The idea

In the old tales a sword that flies is alive. So each weapon has a spirit, and the spirit is what holds it together: parts of it float beside the steel, spread out and turn while it rests, and close up for the blow.

Each family belongs to a creature from the bronze drums and the legends of Vietnam. Its ornament comes from the drums as well: a star of many rays, rings, sawteeth, long-billed birds, the squared spiral of thunder.

| Family | Way to strike | Body | Creature | What floats |
|---|---|---|---|---|
| *Nguyệt Đao*, moon sabre | slash | a crescent | the Lạc bird | the moon |
| *Kinh Lôi*, thunder sword | pierce | a long, straight, two-edged sword | the dragon | small swords, then the drums of thunder |
| *Phá Sơn*, mountain breaker | crush | a broad sword of black iron | the golden turtle | blocks of its own body |

*Kinh Lôi* was *Lôi Thương*, a thunder spear. The straight sword is the flying sword of every tale, and the set had none.

## Nine forms

Tiers I and II wear the first form, III and IV the second, V the third.

![The nine weapons, as the game draws them](concepts/flying-blades.jpg)

| Form | What one sees from afar | Up close |
|---|---|---|
| Nguyệt Đao 1, *Tân Nguyệt*, new moon | a slim crescent, with a thinner one floating at its back | temper line like a cloud, collar with sawteeth |
| Nguyệt Đao 2, *Huyền Nguyệt*, stringed moon | a bow: broad blade, bronze back, strings of light between them, three feathers behind | the bronze back is a heron in flight, its bill runs out into the point |
| Nguyệt Đao 3, *Vọng Nguyệt*, full moon | a great crescent holding a full moon that turns, and a wing of five feathers | the moon is the face of a bronze drum |
| Kinh Lôi 1, *Thất Tinh*, seven stars | a slender sword inside a small ring that circles it | seven stars inlaid along the blade and joined by a line |
| Kinh Lôi 2, *Tử Điện*, purple lightning | three swords in one: a long one and two short ones at its sides | a dragon swallows the root of the blade, spirals of thunder in the steel |
| Kinh Lôi 3, *Thiên Cổ*, drums of heaven | a blade split by lightning, four small swords, a ring of eight drums round the hilt | the thunder god's drums are bronze drums of Đông Sơn |
| Phá Sơn 1, *Trọng Kiếm*, heavy sword | a slab whose broken point still floats in its place | black iron with a grain like rock, a turtle shell for a guard |
| Phá Sơn 2, *Liệt Sơn*, cleft mountain | three blocks, one above the other, with light between them, and rings along the back | bronze frames with birds and rings |
| Phá Sơn 3, *Trấn Nhạc*, weight of the peaks | a floating mountain of five blocks round a column of light, rocks circling it | a golden turtle carries it, as it carries the steles of old |

## What makes them live

1. **Floating pieces.** Each has a place, an axis and a mind of its own: it hovers, turns, spreads and closes. The graphics card moves them, so a blade stays one draw call.
2. **Silk.** Long ribbons at the pommel follow the flight and settle afterwards. They take the colour of the tier.
3. **Sword light.** A thin skin of light burns along the whole outline and reaches beyond the point. Faint in the fan, a flame in flight.
4. **The formation.** Behind the fan stands a bronze drum of light, star, rings and birds. It is hardly seen at rest and flares when blades leave or come home. Under the blade wheel it lies on the ground. Seen from behind it leaves its middle open, because that is where he stands.
5. **Swords of light.** A thrust takes swords of pure light with it, two, four or seven by its form. They circle it, close in and come down round the place it strikes. A swing leaves its own likeness in the air, one every half metre. With a heavy blade falls a giant, more than twice its size.
6. **The seal.** Where Phá Sơn lands, the face of the drum is stamped into the ground. It is drawn beneath the red warnings of the enemies, never over them.

| Moment | Pieces | Silk | Light | Formation |
|---|---|---|---|---|
| In the fan | hover, turn slowly | hangs and drifts | faint | a breath of it |
| Taking aim | spread wide | lifts | rises | flares and turns faster |
| In flight | close up and whirl | streams behind | a flame past the point, swords of light round it | fades |
| Striking | tight | whips round | bursts | |
| Waiting in the field | spread again, slowly | sinks | half | |
| Coming home | open, whirl | streams | bright | flares as each one arrives |
| Two become one | fly apart, then lock | bursts outwards | white | a ring of light |

## Limits

- Damage, speed, reach and the length from grip to point stay as they are, so the simulation and its tests do not notice.
- Names stay: `blade_<family>_<form>` with `base` and `tip`. Pieces are children of these nodes.
- Cold colours are his, hot ones are the enemy's. Tâm Ma carries the same nine forms in ember red.
- One picture of 2048 x 2048 for all nine. At most 18,000 triangles with light and drum; it is 15,500, and 1.1 MB for the whole file.
- At least 50 frames a second at 1600 x 900 on an Apple M1, at most 400 draw calls.
- With reduced motion the flashes stay small.

## How

1. Outlines, measurements and paint in one place: `scripts/blender/models/blades.py` describes every weapon once, and both the mesh and its picture come from that. The picture is painted by code: steel, bronze, jade, iron, ornament. Codex refuses to draw weapons, so the concept sheet is made of the same paintings.
2. The nine models, checked against `scripts/assets/contract.json` and `tests/weapons.test.ts`.
3. In the game: pieces (`living.ts`), silk (`silks.ts`) and sword light (`swordLight.ts`) in `src/render/actors`, icons and names in the HUD.
4. Effects in `src/render/vfx`: `formation.ts`, `multitude.ts` with `phantoms.ts`, `seals.ts`.
5. Each step is looked at from the camera of the game and up close, then `pnpm typecheck`, `test`, `build`, `assets:check` and `verify:web`.
