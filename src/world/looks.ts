import type { Hero } from './build';
import { enabled } from './journey';
import { jades, robes, wornRelics } from './relics';
import { hardMedal } from './runs';
import { applied, type Decor } from './workshop';

/** What a fighter has made, earned and set up for others to see, as the bits of one small number. It says nothing of
 * strength, and a page that does not know it draws the plain sword. The two bits from `etch` hold the mould, 0 to 2, and
 * the three from `robe` and from `jade` which of them is worn, counted from 1. */
export const looks = { seat: 1, mold: 2, etch: 4, kiln: 16, bell: 32, kilnHard: 64, bellHard: 128, robe: 256, jade: 2048 } as const;
export const etchOf = (look: number) => (look >> 2) & 3;
const cloths = Object.keys(robes) as (keyof typeof robes)[],
  stones = Object.keys(jades) as (keyof typeof jades)[];
export const robeOf = (look: number) => cloths[((look >> 8) & 7) - 1];
export const jadeOf = (look: number) => stones[((look >> 11) & 7) - 1];

const bench = (h?: Hero) => (h && enabled(h, 'gear') ? h.journey!.bench : undefined);
/** Set up and not put away. */
export const setUp = (h: Hero | undefined, piece: Decor) => bench(h)?.decor?.[piece] === 1;

export function lookOf(h: Hero) {
  let look = 0;
  const b = bench(h);
  if (setUp(h, 'seat')) look |= looks.seat;
  if (setUp(h, 'mold') && applied(h).weapon === 9) look |= looks.mold;
  if (b?.pattern === 1 || b?.pattern === 2) look |= looks.etch * b.pattern;
  const medals = (enabled(h, 'runs') && h.journey!.runs?.medals) || [];
  if (medals.includes('Vân than')) look |= looks.kiln;
  if (medals.includes('Nét chuông')) look |= looks.bell;
  if (medals.includes(hardMedal('kiln'))) look |= looks.kilnHard;
  if (medals.includes(hardMedal('palace'))) look |= looks.bellHard;
  const { robe, jade } = wornRelics(h);
  if (robe) look |= looks.robe * (cloths.indexOf(robe) + 1);
  if (jade) look |= looks.jade * (stones.indexOf(jade) + 1);
  return look;
}
/** Whether the weapon or the charm in use passed the test without a hit, which gives its finishing cut a stroke. */
export function pureWorn(h?: Hero) {
  const b = bench(h);
  if (!b?.pure?.length) return false;
  const worn = b.refs[h!.active],
    level = applied(h!);
  return (['weapon', 'charm'] as const).some((slot) => level[slot] === 9 && b.pure!.includes(worn?.[slot]?.id ?? ''));
}
