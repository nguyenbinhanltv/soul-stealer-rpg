import type { Color } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOSTILE_COLOR } from '../../src/render/palette';
import { Carved } from '../../src/render/vfx/array';
import { Glints } from '../../src/render/vfx/glints';
import { BUNDLES } from '../../src/render/vfx/hands';
import { Heavy } from '../../src/render/vfx/heavy';
import { whose } from '../../src/render/vfx/pool';
import { Marks } from '../../src/render/vfx/marks';
import { Walls } from '../../src/render/vfx/walls';
import { Layers } from '../../src/render/worldLayers';
import { DEFAULTS } from '../../src/flags';
import type { Family } from '../../src/world/build';
import { moves } from '../../src/world/callings';
import { chain, out, stages as fists, type Chain } from '../../src/world/crafts/fist';
import { led, stages as seals } from '../../src/world/crafts/seal';
import type { Effect } from '../../src/world/protocol';
import { offset, pt, type Point } from '../../src/world/shore';
import { layered, type Setting } from './layered';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
const flag = vi.hoisted(() => ({ on: true }));
vi.mock('../../src/flags', async (original) => {
  const all = await original<typeof import('../../src/flags')>();
  return { ...all, flags: { ...all.flags, get shine() { return flag.on; } } };
});
const RED = HOSTILE_COLOR.clone();
afterEach(() => {
  vi.restoreAllMocks();
  whose.own = flag.on = true;
  HOSTILE_COLOR.copy(RED);
});

const HOME = pt(0, 0);
type By = 'fist' | 'seal';
const hit = (p: Point, more: Partial<Effect> = {}): Effect => ({ type: 'hit', amount: 15, ...p, ...more });
/** A blow and whoever it strikes, `foes` of them. */
const blow = (by: By, amount: number, foes: number, more: Partial<Effect> = {}): Record<number, Effect[]> => {
  const spots = Array.from({ length: foes }, (_, i) => pt(-0.6 + i * 0.3, 1.5)),
    cut: Effect = { type: 'swing', amount, ...HOME, by, to: by === 'seal' ? spots[0] : pt(0, moves.fist.reach - 0.2), ...more };
  return { 0: [cut, ...spots.map((p) => hit(p, { cut, ...(more.remote && { remote: true }) }))] };
};
const skill = (by: By, name: string, amounts: readonly number[], more: Partial<Effect> = {}): Record<number, Effect[]> =>
  Object.fromEntries(amounts.map((amount, i) => [i * 10, [{ type: 'act', skill: name, amount, began: 100, actor: 'me', by, ...HOME, to: HOME, ...more }]]));
const unseal = (family: Family) => skill('seal', 'unseal', Object.values(seals.unseal), { ring: 7, radius: 3, family });
/** Her circle closes, and then she strikes the drum over it, in the frames of the skill. */
const great = (family: Family, foes: readonly Point[] = [], more: Partial<Effect> = {}): Record<number, Effect[]> => ({
  0: [{ type: 'pulse', by: 'seal', ...HOME, ring: 7, radius: 3, family, amount: 7, chained: true, ...more }],
  ...Object.fromEntries(led('grand')!.map(([stage, frame]) => {
    const cut: Effect = { type: 'act', skill: 'grand', amount: stage, began: 100, actor: 'me', by: 'seal', ring: 7, radius: 3, family, ...HOME, to: pt(0, -4), ...more };
    return [40 + frame, [cut, ...(stage === seals.grand.strikes ? foes.map((p) => hit(p, { cut, ...(more.remote && { remote: true }) })) : [])]];
  })),
});
/** Told of by the region, in those frames. */
const acts = (name: string, at: Readonly<Record<number, number>>, foes: readonly Point[], more: Partial<Effect> = {}): Record<number, Effect[]> =>
  Object.fromEntries(Object.entries(at).map(([frame, amount]) => {
    const cut: Effect = { type: 'act', skill: name, amount, began: 100, actor: 'me', by: 'fist', family: 'pierce', ...HOME, to: pt(0, 4), ...more },
      strikes = name === 'ward_out' ? amount === fists.ward_out.opens : name.startsWith('chain') && amount > 0;
    return [frame, [cut, ...(strikes ? foes.map((p) => hit(p, { cut, ...(more.remote && { remote: true }) })) : [])]];
  }));
const two = [pt(-0.3, 1.5), pt(0.4, 2)];
const around = (many: number) => Array.from({ length: many }, (_, i) => offset(HOME, (i - (many - 1) / 2) * 0.12, 1.4 + 0.1 * (i % 4)));
/** He stands behind it, takes so many blows and lets go of it. */
const guard = (blows: number, more: Partial<Effect> = {}) => acts('ward', { 0: fists.ward.begins, 8: fists.ward.stands, ...Object.fromEntries(Array.from({ length: blows }, (_, i) => [20 + 14 * i, fists.ward.first + i])) }, [], more);
const lets = (notches: number, foes: readonly Point[] = two, more: Partial<Effect> = {}) => acts('ward_out', { 0: fists.ward_out.begins, 8: fists.ward_out.opens }, foes, { to: pt(0, out.reach[notches]), ...more });
const links = (name: Chain, foes: readonly Point[] = two, more: Partial<Effect> = {}) => acts(name, { 0: 0, 10: 1, 18: 2, 26: 3 }, foes, more);
const chains = ['chain_thrust', 'chain_push', 'chain_whirl'] as const;
const all: [string, Record<number, Effect[]>][] = [
  ...([1, 2, 3] as const).flatMap((n): [string, Record<number, Effect[]>][] => [[`blow ${n} of a fist`, blow('fist', n, 2)], [`blow ${n} of a brush`, blow('seal', n, 2)]]),
  ['a narrow blow', blow('fist', 3, 2, { form: 'narrow' })],
  ['a wide blow', blow('fist', 3, 2, { form: 'wide' })],
  ['Hộ Thể that takes three blows', { ...guard(3), ...Object.fromEntries(Object.entries(acts('ward', { 90: fists.ward.gone }, []))) }],
  ...[0, 1, 2, 3].map((n): [string, Record<number, Effect[]>] => [`Phát Kình after ${n} blows`, lets(n)]),
  ...chains.map((name): [string, Record<number, Effect[]>] => [name, links(name)]),
  ['Địa Chấn', skill('fist', 'quake', Object.values(fists.quake), { family: 'crush' })],
  ...(['slash', 'pierce', 'crush'] as const).flatMap((family): [string, Record<number, Effect[]>][] => [[`Khai Trận of ${family}`, unseal(family)], [`Đại Trận of ${family}`, great(family, two)]]),
];
/** As somebody sees it who has the pictures already. */
function run(told: Record<number, Effect[]>, setting: Setting = {}, frames = 420) {
  for (const own of [Heavy, Carved]) vi.spyOn(own.prototype, 'ready', 'get').mockReturnValue(true);
  return layered(told, setting, frames, 260);
}
/** Bronze, which is close to what warns. Ivory is not, and dust is darker. */
const bronze = ({ r, g, b }: Color) => r > 0.9 && r > g && g > b && (r - b) / r > 0.35;

it('is open to everybody', () => {
  expect(DEFAULTS.shine).toBe(true);
});

describe.each(all)('%s with light', (_, told) => {
  it('has more to it than without, and leaves nothing behind in the end', () => {
    const lit = run(told);
    flag.on = false;
    const plain = run(told);
    expect(lit.sum('glints')).toBeGreaterThan(plain.sum('glints'));
    expect(lit.shown.at(-1)).toMatchObject({ glints: 0, arcs: 0, marks: plain.shown.at(-1)!.marks });
  });
  it('never has bronze on the ground, and none at all where a yellow warns', () => {
    for (const { name, tint } of run(told).colours) if (name !== 'vfx.glints' && name !== 'vfx.arcs') expect(bronze(tint), `${name} #${tint.getHexString()}`).toBe(false);
    HOSTILE_COLOR.set('#ffd400');
    for (const { name, tint } of run(told).colours) expect(bronze(tint), `${name} #${tint.getHexString()}`).toBe(false);
  });
  it('is bronze for six frames at the most', () => {
    const [added, bows] = [vi.spyOn(Glints.prototype, 'add'), vi.spyOn(Layers.prototype as unknown as { arc: () => { tint: Color } }, 'arc')];
    run(told);
    for (const { value } of added.mock.results as { value: ReturnType<Glints['add']> & { life: number } }[])
      // A flower is ash after two fifths of its life.
      if (bronze(value.tint)) expect(value.life * (value.kind === BUNDLES.flower ? 0.4 : 1)).toBeLessThanOrEqual(6.01 / 60);
    for (const { value } of bows.mock.results) expect(bronze((value as { tint: Color }).tint)).toBe(false);
  });
  it('is less on a weak machine', () => {
    expect(run(told, { level: 'low' }).sum('glints')).toBeLessThanOrEqual(run(told).sum('glints'));
  });
});

describe.each(['fist', 'seal'] as const)('the blows of a %s with light', (by) => {
  it('leave room in the pools however many they strike', () => {
    expect(run(blow(by, 3, 9)).most('glints')).toBeLessThan(110);
  });
  it('are drawn as before if a rival does them', () => {
    const told = blow(by, 3, 2, { remote: true, hostile: true }),
      lit = run(told);
    flag.on = false;
    expect(lit.shown).toEqual(run(told).shown);
  });
});

describe('Hộ Thể and Liên Hoàn with light', () => {
  /** What was drawn of one kind, and how many of them. */
  const made = (kind: number, told: Record<number, Effect[]>, setting?: Setting) => {
    const added = vi.spyOn(Glints.prototype, 'add');
    added.mockClear();
    run(told, setting);
    return added.mock.results.filter(({ value }) => (value as { kind: number }).kind === kind).length;
  };
  it('has a plate of the bell for every blow that it has stopped, and it is there for nobody but him', () => {
    const drawn = vi.spyOn(Walls.prototype, 'draw'),
      lit = () => [...new Set(drawn.mock.calls.filter(([kind]) => kind === 'bell').map((call) => call[5]))];
    run(guard(3), {}, 120);
    expect(lit()).toEqual([0, 1, 2, 3]);
    // A weak machine has the rim of it, and the plates that are lit.
    drawn.mockClear();
    run(guard(1), { level: 'low' }, 120);
    expect(lit()).toEqual([0.5, 1.5]);
    for (const more of [{ hostile: true, remote: true, actor: 'you' }, { remote: true, actor: 'you' }] satisfies Partial<Effect>[]) {
      drawn.mockClear();
      run(guard(2, more), {}, 120);
      expect(lit()).toEqual([]);
    }
  });
  it('reaches with the light just as far as the blow does', () => {
    const rolls = vi.spyOn(Walls.prototype, 'add');
    for (const [told, far, half] of [...[0, 1, 2, 3].map((n) => [lets(n), out.reach[n], out.half[n]] as const), [links('chain_push'), chain.push.reach, chain.push.half] as const]) {
      rolls.mockClear();
      run(told);
      const fronts = rolls.mock.results.map(({ value }) => value as { kind: number; to: number; width: number }).filter((_, i) => rolls.mock.calls[i][0] === 'front');
      expect(Math.max(...fronts.map((f) => f.to))).toBeCloseTo(far, 9);
      expect(Math.max(...fronts.map((f) => f.width))).toBeCloseTo(half, 9);
    }
  });
  it.each(chains)('%s opens a flower on everybody it strikes, and none for a miss', (name) => {
    const [none, one, more] = [[], two.slice(0, 1), two].map((foes) => made(BUNDLES.flower, links(name, foes)));
    expect(one).toBeGreaterThan(none);
    // All but what opens at his own fist comes from them.
    expect(more - none).toBe(2 * (one - none));
    expect(none).toBeLessThanOrEqual(1);
  });
  it.each(chains)('%s is over when it is broken off', (name) => {
    const told = links(name),
      { 0: begins, 10: first } = told,
      broken: Effect = { type: 'broken', ...HOME, by: 'fist', actor: 'me', skill: name },
      { shown } = run({ 0: begins, 10: first, 14: [broken] }, { seen: true }, 60);
    // Without the last blow there is none of its light either, and what was on his fists goes out at once.
    expect(shown[12].glints).toBeGreaterThan(0);
    expect(shown[40].glints).toBe(0);
  });
  it('leaves room in the pools with nine foes around', () => {
    for (const told of [lets(3, around(9)), ...chains.map((name) => links(name, around(9)))]) {
      const lights = vi.spyOn(Glints.prototype, 'add'),
        walls = vi.spyOn(Walls.prototype, 'add');
      lights.mockClear();
      walls.mockClear();
      expect(run(told, { seen: true }).most('glints')).toBeLessThan(140);
      expect(walls.mock.calls.length).toBeLessThan(18);
    }
  });
  it('draws what the first two have left back into his fist, if they have met anybody', () => {
    const before = (foes: readonly Point[]) => {
      const told = links('chain_push', foes);
      delete told[26];
      return made(BUNDLES.dart, told, { seen: true });
    };
    // Only the bands out of his shoulders.
    expect(before([])).toBe(2);
    expect(before(two)).toBeGreaterThan(2);
  });
  it('goes out of the ground when he has fallen', () => {
    const strikes = Object.fromEntries([[0, fists.quake.begins], [24, fists.quake.strikes], [48, fists.quake.first]].map(([at, stage]) => [at, skill('fist', 'quake', [stage], { family: 'crush' })[0]])),
      cracks = (told: Record<number, Effect[]>) => {
        const seen = vi.spyOn(Marks.prototype, 'cracks');
        seen.mockClear();
        run(told, {}, 130);
        return seen.mock.calls.length;
      };
    expect(cracks({ ...strikes, 60: skill('fist', 'quake', [fists.quake.gone], { family: 'crush' })[0] })).toBeLessThan(cracks(strikes) - 30);
  });
  it('is drawn as before if a rival does it', () => {
    const rival: Partial<Effect> = { remote: true, hostile: true, actor: 'you' };
    for (const told of [guard(2, rival), lets(3, two, rival), ...chains.map((name) => links(name, two, rival))]) {
      flag.on = true;
      const lit = run(told);
      flag.on = false;
      expect(lit.shown).toEqual(run(told).shown);
    }
  });
});

describe('Đại Trận with light', () => {
  const strikes = 40 + led('grand')!.find(([stage]) => stage === seals.grand.strikes)![1];
  it('grows with the drum, and throws its light on the ground only with the blow', () => {
    const told = great('slash', two),
      drum = Object.fromEntries(Object.entries(told).filter(([at]) => Number(at) < strikes)),
      { lit, shown } = run(told),
      most = (from: number, to: number) => Math.max(...shown.slice(from, to).map((s) => s.glints));
    expect(most(strikes - 12, strikes - 6)).toBeGreaterThan(most(41, strikes - 22));
    expect(lit).toHaveBeenCalled();
    expect(run(drum).lit).not.toHaveBeenCalled();
  });
  it('leaves room in the pools with nine foes around', () => {
    for (const family of ['slash', 'pierce', 'crush'] as const) expect(run(great(family, around(9)), { seen: true }).most('glints')).toBeLessThan(140);
  });
  it('does not come down when it is broken off', () => {
    const told = great('pierce'),
      early = Object.fromEntries(Object.entries(told).filter(([at]) => Number(at) < strikes - 10)),
      { shown } = run({ ...early, [strikes - 9]: [{ type: 'broken', ...HOME, by: 'seal', actor: 'me', skill: 'grand' }] }, {}, strikes + 40);
    expect(shown[strikes - 11].glints).toBeGreaterThan(0);
    expect(shown[strikes + 20].glints).toBe(0);
  });
  it('is drawn as before if a rival does it', () => {
    const told = great('slash', two, { remote: true, hostile: true, actor: 'you' }),
      lit = run(told);
    flag.on = false;
    expect(lit.shown).toEqual(run(told).shown);
  });
});
