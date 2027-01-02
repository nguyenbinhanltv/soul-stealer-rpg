import type { Color } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOSTILE_COLOR } from '../../src/render/palette';
import { Carved } from '../../src/render/vfx/array';
import { Arcs, type Arc } from '../../src/render/vfx/arcs';
import { Glints } from '../../src/render/vfx/glints';
import { BUNDLES, HAND } from '../../src/render/vfx/hands';
import { Heavy } from '../../src/render/vfx/heavy';
import { whose } from '../../src/render/vfx/pool';
import { Marks } from '../../src/render/vfx/marks';
import { Walls } from '../../src/render/vfx/walls';
import { SYSTEMS, THUNDER } from '../../src/render/worldGlow';
import { Layers } from '../../src/render/worldLayers';
import { DEFAULTS } from '../../src/flags';
import type { Family } from '../../src/world/build';
import { moves } from '../../src/world/callings';
import { chain, out, stages as fists, type Chain } from '../../src/world/crafts/fist';
import { led, shines, skills as brushes, stages as seals, star } from '../../src/world/crafts/seal';
import { stages as swords } from '../../src/world/crafts/sword';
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
/** Every Q there is: those of the open world, and the former ones, which the arena and the Tower have. */
const thunder = (foes: readonly Point[] = two, more: Partial<Effect> = {}): Record<number, Effect[]> => {
  const way = (amount: number): Effect => ({ type: 'act', skill: 'thunder', amount, began: 100, actor: 'me', by: 'fist', family: amount === fists.thunder.answers ? 'crush' : 'pierce', ...HOME, to: pt(0, 4), ...more }),
    at = foes[0] ?? pt(0, 4),
    [strikes, answers] = [{ ...way(fists.thunder.strikes), to: at }, { ...way(fists.thunder.answers), ...at, to: undefined }],
    met = (cut: Effect) => foes.map((p) => hit(p, { cut, ...(more.remote && { remote: true }) }));
  return { 0: [way(fists.thunder.begins)], 12: [strikes, ...met(strikes)], 42: [answers, ...met(answers)] };
};
const rush = (foes: readonly Point[] = two, more: Partial<Effect> = {}): Record<number, Effect[]> => {
  const palm = (chained?: true): Effect => ({ type: 'palm', by: 'fist', family: chained ? 'crush' : 'pierce', ...pt(0, 1), to: pt(0, 2), ...(chained && { chained }), ...more }),
    told = (cut: Effect) => [cut, ...foes.map((p) => hit(p, { cut, ...(more.remote && { remote: true }) }))];
  return { 0: [{ type: 'rush', by: 'fist', ...HOME, to: pt(0, 1), ...more }], 12: told(palm()), 22: told(palm(true)) };
};
const FALLS = brushes.star.startup;
const falling = (family: Family, foes: readonly Point[] = two, more: Partial<Effect> = {}): Record<number, Effect[]> => {
  const way = (amount: number): Effect => ({ type: 'act', skill: 'star', amount, began: 100, actor: 'me', by: 'seal', family, ...HOME, to: pt(0, 5), ...more }),
    falls = way(shines.falls);
  return {
    0: [way(shines.begins)],
    [FALLS]: [falls, ...foes.map((p) => hit(p, { cut: falls, ...(more.remote && { remote: true }) }))],
    60: [{ ...way(shines.beats), ...pt(3, 2), ring: 7 }],
    150: [{ ...way(shines.fades), ...pt(0, 5), to: undefined }],
  };
};
const shift = (family: Family, more: Partial<Effect> = {}) => {
  const way = (amount: number): Effect => ({ type: 'act', skill: 'shift', amount, began: 100, actor: 'me', by: 'seal', family, ring: 7, radius: 3, ...HOME, to: pt(0, 5), ...more });
  return { 0: [way(seals.shift.begins)], 8: [way(seals.shift.leaves)], 16: [way(seals.shift.arrives)] };
};
const moon = (shuts: boolean, more: Partial<Effect> = {}): Record<number, Effect[]> => {
  const way = (name: string, amount: number): Effect => ({ type: 'act', skill: name, amount, began: 100, actor: 'me', family: 'slash', ...pt(0, 3), to: pt(0, 4), ...more });
  return { 0: [{ ...way('moon', swords.moon.begins), ...HOME, to: pt(0, 3) }], 20: [way('moon', swords.moon.opens)], 120: [way('moon', shuts ? swords.moon.shuts : swords.moon.fades)] };
};
const systems = ['slash', 'pierce', 'crush'] as const;
const all: [string, Record<number, Effect[]>][] = [
  ['Thốn Lôi', thunder()],
  ['Thốn Lôi that meets nobody', thunder([])],
  ['Song Kình', rush()],
  ...systems.flatMap((family): [string, Record<number, Effect[]>][] => [[`Điểm Tinh of ${family}`, falling(family)], [`Di Trận of ${family}`, shift(family)]]),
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

describe('the Q of every calling with light', () => {
  /** What was lit in the whole of it, as colours. */
  const lights = (told: Record<number, Effect[]>, setting?: Setting) => {
    const added = vi.spyOn(Glints.prototype, 'add');
    added.mockClear();
    run(told, setting, 200);
    return added.mock.results.map(({ value }) => value as ReturnType<Glints['add']>);
  };
  const near = (a: Color, b: Color) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.02;
  const flowers = (told: Record<number, Effect[]>) => lights(told).filter(({ kind }) => kind === BUNDLES.flower).length;

  it.each(systems)('has the colour of its system for a brush, %s, and of no other', (family) => {
    for (const told of [falling(family, []), shift(family)]) {
      const drawn = lights(told);
      for (const other of systems) expect(drawn.some(({ tint }) => near(tint, SYSTEMS[other])), other).toBe(other === family);
    }
  });
  it('goes in as bronze and comes out as thunder for a fist, in both of his', () => {
    for (const [told, turns] of [[thunder(), 42], [rush(), 22]] as const) {
      const early = lights(Object.fromEntries(Object.entries(told).filter(([at]) => Number(at) < turns))).filter(({ kind }) => kind === BUNDLES.flower),
        whole = lights(told).filter(({ kind }) => kind === BUNDLES.flower);
      expect(early.length).toBeGreaterThan(0);
      expect(early.every(({ tint }) => bronze(tint))).toBe(true);
      expect(whole.some(({ tint }) => near(tint, THUNDER))).toBe(true);
    }
  });
  it('opens a flower on everybody it strikes, and none for a miss', () => {
    // The one at his own fist comes out of him.
    expect(flowers(thunder([]))).toBe(1);
    expect(flowers(rush([]))).toBe(0);
    for (const make of [thunder, rush]) expect(flowers(make(two)) - flowers(make(two.slice(0, 1)))).toBe(flowers(make(two.slice(0, 1))) - flowers(make([])));
  });
  it('opens on a rival in a duel as it does on an enemy', () => {
    const [foe] = two,
      circle: Record<number, Effect[]> = { 0: [{ type: 'pulse', by: 'seal', ...HOME, ring: 7, radius: 3, family: 'pierce', amount: 7, chained: true }, hit(foe)] },
      rival = (told: Record<number, Effect[]>): Record<number, Effect[]> =>
        Object.fromEntries(Object.entries(told).map(([at, events]) => [at, events.map((e): Effect => (e.type === 'hit' ? { ...e, cut: undefined, hurt: true, remote: true, hostile: true } : e))])),
      kinds = (told: Record<number, Effect[]>) => lights(told).map(({ kind }) => kind);
    for (const told of [rush([foe]), thunder([foe]), falling('crush', [foe]), circle]) {
      const as = kinds(rival(told));
      expect(as).toEqual(kinds(told));
      expect(as.length).toBeGreaterThan(0);
    }
  });
  it('shows faster and faster how soon it will thunder', () => {
    const { shown } = run(thunder(), { seen: true }, 70),
      most = (from: number, to: number) => Math.max(...shown.slice(from, to).map((s) => s.glints));
    // Something is always there, and there is more of it in the end than when the blow itself has gone out.
    for (let i = 13; i < 42; i++) expect(shown[i].glints, `${i}`).toBeGreaterThan(0);
    expect(most(36, 42)).toBeGreaterThan(most(32, 35));
    expect(most(42, 50)).toBeGreaterThan(most(36, 42));
  });
  it('throws no star if she is struck before it falls', () => {
    const { 0: begins } = falling('pierce'),
      { shown } = run({ 0: begins, 8: [{ type: 'broken', ...HOME, by: 'seal', actor: 'me', skill: 'star' }] }, { seen: true }, 90);
    expect(shown[7].glints).toBeGreaterThan(0);
    expect(shown[45].glints).toBe(0);
  });
  it('lies there as long as the star does, and is gone with it', () => {
    const { shown } = run(falling('crush'), { seen: true }, 240);
    expect(star.lasts).toBeGreaterThan(150);
    for (let i = FALLS; i < 150; i++) expect(shown[i].marks, `${i}`).toBeGreaterThan(0);
    expect(shown[200]).toMatchObject({ glints: 0 });
  });
  it('is a stroke of ink under threads for a sword, and hangs there until it is shut or fades', () => {
    const hands = (told: Record<number, Effect[]>) => {
      const seen = vi.spyOn(Arcs.prototype, 'add');
      seen.mockClear();
      const { shown } = run(told, {}, 240);
      return { shown, kinds: new Set(seen.mock.results.map(({ value }) => (value as Arc).hand)) };
    };
    for (const shuts of [true, false]) {
      const { kinds, shown } = hands(moon(shuts));
      expect([...kinds].sort()).toEqual([HAND.threads, HAND.dry]);
      for (let i = 22; i < 120; i++) expect(shown[i].arcs, `${i}`).toBeGreaterThan(0);
      expect(shown[235]).toMatchObject({ arcs: 0, glints: 0 });
    }
    const rival = hands(moon(true, { hostile: true, remote: true, actor: 'you' })).kinds;
    for (const mine of [HAND.threads, HAND.dry]) expect(rival).not.toContain(mine);
  });
  it('is drawn as before if a rival does it', () => {
    const rival: Partial<Effect> = { remote: true, hostile: true, actor: 'you' };
    for (const [i, told] of [thunder(two, rival), rush(two, rival), falling('pierce', two, rival), shift('crush', rival), moon(true, rival)].entries()) {
      flag.on = true;
      const lit = run(told);
      flag.on = false;
      expect(lit.shown, `${i}`).toEqual(run(told).shown);
    }
  });
  it('is drawn as before if somebody else does it who is no rival', () => {
    const friend: Partial<Effect> = { remote: true, actor: 'you' };
    for (const [i, told] of [thunder(two, friend), rush(two, friend), falling('pierce', two, friend), shift('crush', friend)].entries()) {
      flag.on = true;
      const lit = run(told);
      flag.on = false;
      expect(lit.shown, `${i}`).toEqual(run(told).shown);
    }
  });
  it('leaves room in the pools with nine foes around', () => {
    for (const told of [thunder(around(9)), rush(around(9)), falling('pierce', around(9)), falling('slash', around(9))]) expect(run(told, { seen: true }).most('glints')).toBeLessThan(140);
  });
});
