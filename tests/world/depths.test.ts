import { afterEach, describe, expect, it, vi } from 'vitest';
import { whose } from '../../src/render/vfx/pool';
import { GOLD } from '../../src/render/palette';
import { LOOKS } from '../../src/render/worldLayers';
import type { Calling } from '../../src/world/callings';
import { quake, stages as fists } from '../../src/world/crafts/fist';
import { grand, stages as seals } from '../../src/world/crafts/seal';
import { stages as swords, wheel } from '../../src/world/crafts/sword';
import { withCuts } from '../../src/world/feel';
import type { Effect } from '../../src/world/protocol';
import { pt, type Point } from '../../src/world/shore';
import { warm } from './backdrop';
import { earth, layered, type Setting } from './layered';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
afterEach(() => {
  vi.restoreAllMocks();
  whose.own = true;
});

const HOME = pt(0, 0);
const hit = (p: Point, more: Partial<Effect> = {}): Effect => ({ type: 'hit', amount: 15, ...p, ...more });
const act = (by: Calling, skill: string, amount: number, to: Point = HOME, more: Partial<Effect> = {}): Effect => ({
  type: 'act', skill, amount, began: 100, actor: 'me', ...(by !== 'sword' && { by }), ...HOME, to, ...more,
});
/** Who does it, the frame in which it strikes, what the region tells until then, and whoever stands there. */
type Case = { by: Calling; strikes: number; told: Record<number, Effect[]>; foes: Point[] };
const near = [pt(0, 1.4), pt(-0.8, 1.5)];
const steps = (by: Calling, skill: string, amounts: readonly number[], to?: Point, more?: Partial<Effect>): Record<number, Effect[]> => Object.fromEntries(amounts.map((n, i) => [i * 6, [act(by, skill, n, to, more)]]));
const skills: Record<string, Case> = {
  thrust: { by: 'sword', strikes: 12, told: steps('sword', 'thrust', [0, 1, 2, 3], pt(0, 5)), foes: [pt(0, 0.1)] },
  wheel: { by: 'sword', strikes: 12, told: steps('sword', 'wheel', [0, 1, 2]), foes: near },
  myriad: { by: 'sword', strikes: 24, told: steps('sword', 'myriad', [0, 1, 2, 3, 4], pt(0, 3)), foes: near },
  issen: { by: 'sword', strikes: 18, told: steps('sword', 'issen', [0, 1, 2, 3], pt(0, 5)), foes: near },
  rush: {
    by: 'fist', strikes: 18, foes: near.slice(0, 1),
    told: {
      0: [{ type: 'rush', by: 'fist', ...HOME, to: pt(0, 2) }],
      12: [{ type: 'palm', skill: 'rush', by: 'fist', amount: 1, family: 'crush', ...HOME, to: near[0] }],
      18: [{ type: 'palm', skill: 'rush', by: 'fist', amount: 1, family: 'crush', chained: true, ...HOME, to: near[0] }],
    },
  },
  ward_out: { by: 'fist', strikes: 6, told: steps('fist', 'ward_out', [0, 1], pt(0, 3)), foes: near },
  quake: { by: 'fist', strikes: 6, told: steps('fist', 'quake', [0, 1], HOME, { family: 'crush' }), foes: near },
  ...Object.fromEntries((['chain_thrust', 'chain_push', 'chain_whirl'] as const).map((skill) => [skill, { by: 'fist' as const, strikes: 18, told: steps('fist', skill, [0, 1, 2, 3], pt(0, 3), { family: 'crush' }), foes: near }])),
  grand: { by: 'seal', strikes: 30, told: steps('seal', 'grand', [0, 1, 2, 3, 4, 5], HOME, { ring: 7, radius: 3, family: 'slash' }), foes: near },
  unseal: { by: 'seal', strikes: 12, told: steps('seal', 'unseal', [0, 1, 2], HOME, { ring: 7, radius: 3, family: 'slash' }), foes: near },
};
const names = Object.keys(skills);
const run = (name: string, setting: Setting = {}, more: Partial<Effect> = {}, frames = 300) => {
  const { told, strikes, foes } = skills[name],
    all = Object.fromEntries(Object.entries(told).map(([at, events]) => [at, events.map((e) => ({ ...e, ...more }))]));
  all[strikes] = [...all[strikes], ...foes.map((p) => hit(p, more.remote || more.hostile ? { remote: true } : {}))];
  return layered(all, setting, frames, strikes + 25);
};

describe('which skill a hit comes from', () => {
  it.each(names)('is told of %s when it strikes', (name) => {
    const { told, strikes, foes } = skills[name],
      hits = withCuts([...told[strikes], ...foes.map((p) => hit(p))]).filter((e) => e.type === 'hit');
    expect(hits.map((e) => e.cut)).toEqual(foes.map(() => told[strikes][0]));
  });
  it('is not told of whoever stands too far away, or of what a friend did', () => {
    for (const [skill, far] of [['quake', quake.reach], ['grand', grand.radius]] as const) {
      const e = skills[skill].told[skills[skill].strikes][0];
      expect(withCuts([e, hit(pt(0, far + 1.5))])[1].cut).toBeUndefined();
      expect(withCuts([{ ...e, remote: true }, hit(near[0])])[1].cut).toBeUndefined();
    }
  });
});

describe.each(names)('%s in layers', (name) => {
  const { by, foes, strikes } = skills[name];
  it('has more to it than without them, and leaves nothing behind in the end', () => {
    const now = run(name, { layers: false }),
      deep = run(name);
    const all = (x: typeof now) => x.sum('glints') + x.sum('arcs') + x.sum('marks') + x.sum('inks');
    expect(all(deep)).toBeGreaterThan(all(now) * 1.1);
    expect(deep.most('sparks')).toBeGreaterThan(now.most('sparks'));
    expect(deep.shown.at(-1)).toEqual(now.shown.at(-1));
  });
  it('lights the outline of whoever it strikes, once', () => {
    const { lit } = run(name);
    expect(lit.mock.calls.filter(([p]) => foes.some((f) => f.x === p.x && f.z === p.z))).toEqual(foes.map(({ x, z }) => [expect.objectContaining({ x, z }), LOOKS[by].light]));
  });
  it('is out of the way in time', () => {
    // All that stands in the air and shines, against the same without layers.
    const now = run(name, { layers: false }),
      deep = run(name),
      // Three quarters of a second. The threads of a cut that opens late, the pillar of the great sword and the strokes that stand up around
      // the great circle take a little longer.
      late = strikes + ({ grand: 50, issen: 57, myriad: 60 }[name] ?? 45);
    expect(deep.shown[late].glints).toBeLessThanOrEqual(now.shown[late].glints);
  });
  it('is never red, orange or amber, but for the dust of the earth', () => {
    for (const { name: piece, tint } of run(name).colours) if (!earth(tint)) expect(warm(tint), `${piece} #${tint.getHexString()}`).toBe(false);
  });
  it('fits into the pools', () => {
    const deep = run(name);
    expect(deep.most('arcs')).toBeLessThanOrEqual(18);
    expect(deep.most('glints')).toBeLessThan(72);
    // Half of those that his own may take: see vfx/marks.ts.
    expect(deep.most('marks')).toBeLessThan(54);
    expect(deep.most('inks')).toBeLessThan(120);
  });
  it('is drawn as before if a rival does it', () => {
    const rival: Partial<Effect> = { remote: true, hostile: true, actor: 'rival' };
    expect(run(name, {}, rival, 60).shown).toEqual(run(name, { layers: false }, rival, 60).shown);
  });
  it('has the same hand if a friend does it, but much less of it', () => {
    const mate = run(name, {}, { remote: true, actor: 'mate' }),
      own = run(name);
    const all = (x: typeof mate) => (['glints', 'arcs', 'marks', 'inks', 'faces'] as const).reduce((n, piece) => n + x.sum(piece), 0);
    expect(all(mate)).toBeLessThan(0.75 * all(own));
    expect(mate.sum('sparks')).toBeLessThan(own.sum('sparks'));
    // Three friends at once have to fit into what is left to them.
    expect(3 * mate.most('marks')).toBeLessThan(42);
  });
  it('is not drawn anew when the region repeats what his page has shown', () => {
    if (name === 'rush') return;
    const { told } = skills[name],
      // The great sword is only begun by his own page. What comes after that is told once, by the region.
      his = (at: number) => name !== 'myriad' || !at,
      ahead = Object.entries(told).map(([at, events]) => [+at, his(+at) ? events.map((e) => ({ ...e, began: undefined, told: 'ahead' as const })) : events] as const),
      echo = ahead.filter(([at]) => his(at)).map(([at]) => [at + 3, told[at].map((e) => ({ ...e, told: 'echo' as const }))] as const),
      once = layered(Object.fromEntries(ahead), {}, 80),
      twice = layered(Object.fromEntries([...ahead, ...echo]), {}, 80);
    for (const piece of ['glints', 'arcs', 'inks', 'sparks'] as const) expect(twice.sum(piece), piece).toBeLessThanOrEqual(once.sum(piece) * 1.02);
  });
});

it('burns with less light without flashes and for eyes that bear no motion', () => {
  for (const name of ['quake', 'unseal', 'myriad', 'chain_push']) {
    expect(run(name, { flash: 0 }, {}, 60).sum('glints'), name).toBeLessThan(run(name, {}, {}, 60).sum('glints'));
    expect(run(name, { still: true }, {}, 60).most('sparks'), name).toBeLessThan(run(name, {}, {}, 60).most('sparks'));
  }
});

describe('the many small blows of a skill that goes on', () => {
  const turning = (amount: number) => ({ 0: [act('sword', 'wheel', swords.wheel.begins)], 12: [hit(pt(wheel.out / 3, 0), { amount })] });
  it('scratch and light the outline, but never burn', () => {
    const { lit, shown } = layered(turning(7), {}, 30),
      now = layered(turning(7), { layers: false }, 30).shown;
    expect(lit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ x: wheel.out / 3 }), LOOKS.sword.light);
    expect(shown[13].glints - now[13].glints).toBe(1);
  });
  it('have the colour of whoever does it', () => {
    const { lit } = layered({ 0: [act('fist', 'quake', fists.quake.begins)], 12: [hit(pt(1, 0))] }, {}, 20);
    expect(lit.mock.lastCall![1]).toBe(LOOKS.fist.light);
  });
  it('are none of what strikes himself or of what a friend strikes', () => {
    const skill = act('sword', 'wheel', 0);
    for (const more of [{ hurt: true }, { remote: true }]) expect(layered({ 0: [skill], 12: [hit(pt(1, 0), more)] }, {}, 20).lit).not.toHaveBeenCalled();
    // In a duel the other player is told of as hurt, too. He would go white all over with every turn of it.
    expect(layered({ 0: [skill], 12: [hit(pt(1, 0), { hurt: true, remote: true, hostile: true })] }, {}, 20).lit).toHaveBeenCalledTimes(1);
  });
});

describe('the circle of the seal', () => {
  const place = (more: Partial<Effect> = {}): Effect => ({ type: 'cast', by: 'seal', skill: 'inscribe', amount: 1, family: 'slash', ring: 3, radius: 3, ...HOME, to: pt(0, 2), ...more });
  it('has one wreath of feathers, though it is told once for each of its two systems', () => {
    const one = layered({ 0: [place()] }, {}, 60),
      two = layered({ 0: [place(), place({ family: 'pierce', ring: 4 })] }, {}, 60),
      bare = layered({ 0: [place(), place({ family: 'pierce', ring: 4 })] }, { layers: false }, 60);
    expect(one.most('inks')).toBeGreaterThan(8);
    expect(two.most('inks') - bare.most('inks')).toBeLessThanOrEqual(one.most('inks'));
  });
  it('loses them when it goes elsewhere', () => {
    const shift = act('seal', 'shift', seals.shift.begins, pt(0, 2), { ring: 3, radius: 3, family: 'slash' }),
      stays = layered({ 0: [place()] }, {}, 70),
      goes = layered({ 0: [place()], 40: [shift] }, {}, 70);
    expect(stays.shown[60].inks).toBeGreaterThan(8);
    expect(goes.shown[60].inks).toBeLessThan(stays.shown[60].inks - 8);
  });
});

it('has a thread of gold in the last tier only', () => {
  const golden = (amount: number) => {
    const palm: Effect = { type: 'palm', skill: 'rush', by: 'fist', amount, family: 'crush', chained: true, ...HOME, to: near[0] };
    return layered({ 0: [palm] }, {}, 30, 30).colours.filter(({ name, tint }) => name === 'vfx.marks' && tint.getHexString() === GOLD.getHexString()).length;
  };
  expect(golden(2)).toBe(0);
  expect(golden(3)).toBeGreaterThan(0);
});
