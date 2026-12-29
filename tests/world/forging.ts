import { freshHero, recipes, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { lineOf, slotOf } from '../../src/world/workshop';
import { HZ, key } from '../../src/world/protocol';
import { camps, distance, offset, places } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { Zone, type Mob } from '../../src/world/zone';

type Gear = { level: number; line?: boolean };
type Root = 'focus' | 'pursuit';
function hero(root: Root, sweep: boolean, weapon: 'sun' | 'mist', { level, line }: Gear): Hero {
  const h = freshHero('An');
  h.xp = 33000;
  h.rootKnown = true;
  h.quests.push('warden', 'lake');
  h.owned = Object.keys(recipes) as Hero['owned'];
  Object.assign(h.presets[0], { root, sweep, weapon, charm: weapon === 'sun' ? 'coal' : 'pearl' });
  unlock(h, [...features], 0);
  for (const it of h.journey!.bench!.items)
    Object.assign(it, { level, lines: [line ? lineOf(slotOf(it.model)) : 'plain', 'plain'] });
  return h;
}
/** Seconds to clear what is laid out, by somebody who guards most blows and never tires. */
function clear(h: Hero, seed: number, lay: (z: Zone) => void, at: { x: number; z: number }) {
  const z = new Zone('shore', 'pace');
  z.mobs.clear();
  z.t = 1000;
  const p = z.join('u', h, at);
  Object.assign(p, { session: true, lastActive: z.t });
  lay(z);
  const start = z.t;
  for (; z.t - start < 240 * HZ; ) {
    // The nearest of them, and the nearest whose blow would reach him.
    let prey: Mob | undefined,
      blow: Mob | undefined,
      d = Infinity,
      near = Infinity;
    for (const m of z.mobs.values()) {
      if (m.hp <= 0) continue;
      const far = distance(m, p);
      if (far < d) [prey, d] = [m, far];
      if (m.warn > z.t && far < near && threatened(m, p, m.target === p.id)) [blow, near] = [m, far];
    }
    if (!prey) return (z.t - start) / HZ;
    // Health is not what is compared, so nobody falls.
    p.hp = p.max;
    const lead = blow ? blow.warn - z.t - 1 : -1;
    const read = blow && (blow.warn + seed) % 5 > 0;
    const far = d > 1.8 && !(lead >= 0 && lead < 12);
    p.input = {
      x: far ? (prey.x - p.x) / d : 0,
      z: far ? (prey.z - p.z) / d : 0,
      keys: read && lead === 4 ? key.slash : z.t >= p.cast ? key.cast : 0,
    };
    p.lastInput = p.lastActive = z.t;
    z.step();
  }
  throw Error('never cleared');
}
const middle = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const pack = (z: Zone) =>
  [0, 1, 2].forEach((k) =>
    [0, 1, 2, 3].forEach((j) =>
      z.spawn(j === 3 ? 'wisp' : j === 2 ? 'brute' : 'husk', offset(camps[k], j * 1.57, 2.4)),
    ),
  );
const boss = (z: Zone) => void z.summon('u');
const seeds = Array.from({ length: 21 }, (_, i) => i);
const packs = (h: () => Hero) => middle(seeds.map((s) => clear(h(), s, pack, offset(camps[0], s * 0.3, 5.5))));
const duel = (h: () => Hero) => middle(seeds.map((s) => clear(h(), s, boss, offset(places.boss, s * 0.3, 5.5))));
/** The seconds for three packs and for Thạch Vệ, each the middle one of twenty-one starts: with plain gear, at +9, and at +9
 * engraved. */
export const paces = (root: Root, sweep: boolean, weapon: 'sun' | 'mist') =>
  [{ level: 0 }, { level: 9 }, { level: 9, line: true }].map((gear) => {
    const h = () => hero(root, sweep, weapon, gear);
    return { packs: packs(h), boss: duel(h) };
  });
