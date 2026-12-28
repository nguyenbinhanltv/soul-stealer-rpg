import { expect, it } from 'vitest';
import { freshHero, recipes, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { lineOf, slotOf } from '../../src/world/workshop';
import { HZ, key } from '../../src/world/protocol';
import { camps, distance, offset, places } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { Zone } from '../../src/world/zone';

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
    const left = [...z.mobs.values()].filter((m) => m.hp > 0);
    if (!left.length) return (z.t - start) / HZ;
    // Health is not what is compared, so nobody falls.
    p.hp = p.max;
    const prey = left.sort((a, b) => distance(a, p) - distance(b, p))[0],
      d = distance(p, prey),
      blow = left.find((m) => m.warn > z.t && threatened(m, p, m.target === p.id)),
      lead = blow ? blow.warn - z.t - 1 : -1;
    const read = blow && (blow.warn + seed) % 5 > 0;
    const far = d > 1.8 && !(lead >= 0 && lead < 12);
    p.input = {
      ...{ x: far ? (prey.x - p.x) / d : 0, z: far ? (prey.z - p.z) / d : 0 },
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

const enough = { timeout: 30000 };
it('shortens three packs by at most 12% and Thạch Vệ by at most 10% from +0 to +9, engraved or not', enough, () => {
  for (const [root, sweep] of [
    ['focus', false],
    ['focus', true],
    ['pursuit', false],
    ['pursuit', true],
  ] as const)
    for (const weapon of ['sun', 'mist'] as const) {
      const at = (gear: Gear) => () => hero(root, sweep, weapon, gear);
      const [old, best, carved] = [{ level: 0 }, { level: 9 }, { level: 9, line: true }].map((g) => ({
        packs: packs(at(g)),
        boss: duel(at(g)),
      }));
      const name = root + ' ' + weapon + (sweep ? ' with the sweep' : '');
      for (const gear of [best, carved]) {
        expect(1 - gear.packs / old.packs, name + ', packs').toBeLessThanOrEqual(0.12);
        expect(1 - gear.boss / old.boss, name + ', boss').toBeLessThanOrEqual(0.1);
      }
      // The scene does feel the level. Against one enemy the wider blade has nothing to win back what it gives up.
      expect(best.boss, name).toBeLessThan(old.boss);
      expect(carved.boss, name).toBeGreaterThanOrEqual(best.boss);
    }
});
