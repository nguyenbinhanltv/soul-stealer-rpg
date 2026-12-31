/** With the flag `seal_real`: the circles of the player's own array master are cut into the ground, and what she throws is ink, see
 * worldArrays.ts and vfx/array. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import recipes from '../../scripts/blender/array/recipes.json';
import { flags } from '../../src/flags';
import { Carved, SHEETS } from '../../src/render/vfx/array';
import { Plates, type Plate } from '../../src/render/vfx/plates';
import { whose } from '../../src/render/vfx/pool';
import { Rocks } from '../../src/render/vfx/rocks';
import { Smoke } from '../../src/render/vfx/smoke';
import { Stones, type Stone } from '../../src/render/vfx/stones';
import { Thunder } from '../../src/render/vfx/thunder';
import type { Family } from '../../src/world/build';
import { array, type Calling } from '../../src/world/callings';
import { grand } from '../../src/world/crafts/seal';
import type { Effect } from '../../src/world/protocol';
import { distance, pt } from '../../src/world/shore';
import { warm } from './backdrop';
import { layered, type Setting } from './layered';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
// One that can be changed.
vi.mock('../../src/flags', async (load) => {
  const all = await load<typeof import('../../src/flags')>();
  return { ...all, flags: { ...all.flags } };
});
const real = (on: boolean) => Object.assign(flags, { seal_real: on });
beforeEach(() => real(true));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  whose.own = true;
});

const HOME = pt(0, 0);
const THERE = pt(0, 3.4);
const RING = 7;
const hit = (more: Partial<Effect> = {}): Effect => ({ type: 'hit', amount: 15, ...pt(0, 1.4), ...more });
const blow = (amount: number, form?: Effect['form'], by: Calling = 'seal'): Effect => ({ type: 'swing', by, amount, form, ...HOME, to: pt(0, 1.8) });
const strikes = (e: Effect) => ({ 0: [e, hit()] });
const cast = (family: Family = 'slash', more: Partial<Effect> = {}): Effect => ({ type: 'cast', by: 'seal', family, amount: 1, ring: RING, radius: array.radius, ...HOME, to: THERE, ...more });
const pulse = (left: number, family: Family = 'slash', more: Partial<Effect> = {}): Effect => ({ type: 'pulse', by: 'seal', family, amount: left, ring: RING, radius: array.radius, ...THERE, ...(left === array.beats - 1 && { chained: true }), ...more });
const act = (skill: string, amount: number, family: Family = 'slash', more: Partial<Effect> = {}): Effect => ({ type: 'act', by: 'seal', skill, amount, began: 100, actor: 'me', family, ring: RING, radius: array.radius, ...(skill === 'shift' ? { ...HOME, to: THERE } : { ...THERE, to: HOME }), ...more });
/** One that has burnt for a while, and then a skill, whose stages come one after the other. */
const burning = (skill?: string, last = 0, family: Family = 'slash'): Record<number, Effect[]> => ({
  0: [cast(family)],
  24: [pulse(array.beats - 1, family)],
  84: [pulse(array.beats - 2, family)],
  ...(skill && Object.fromEntries(Array.from({ length: last + 1 }, (_, n) => [90 + n * 6, [act(skill, n, family)]]))),
});
const all: Record<string, Record<number, Effect[]>> = {
  'the first blow': strikes(blow(1)),
  'the second blow': strikes(blow(2)),
  'the last blow': strikes(blow(3)),
  'the last blow, all around': strikes(blow(3, 'wide')),
  'the last blow, straight ahead': strikes(blow(3, 'narrow')),
  E: burning(),
  'E of lightning': burning(undefined, 0, 'pierce'),
  'E of stone': burning(undefined, 0, 'crush'),
  Q: burning('shift', 2),
  R: burning('grand', 5),
  F: burning('unseal', 2),
  'F of lightning': burning('unseal', 2, 'pierce'),
  'F of stone': burning('unseal', 2, 'crush'),
};
const names = Object.keys(all);

/** One of them, as somebody sees who has the pictures already, and how often each piece was asked for. */
function run(told: Readonly<Record<number, readonly Effect[]>>, { ready = true, ...setting }: Setting & { ready?: boolean } = {}, frames = 170) {
  vi.spyOn(Carved.prototype, 'ready', 'get').mockReturnValue(ready);
  const [smoke, rocks, strike, leap] = [vi.spyOn(Smoke.prototype, 'add'), vi.spyOn(Rocks.prototype, 'add'), vi.spyOn(Thunder.prototype, 'strike'), vi.spyOn(Thunder.prototype, 'leap')];
  const plates: Plate[][] = [[]],
    stones: Stone[][] = [[]];
  vi.spyOn(Plates.prototype, 'draw').mockImplementation((p) => void plates.at(-1)!.push({ ...p, turns: p.turns.clone(), tint: p.tint.clone() }));
  vi.spyOn(Stones.prototype, 'draw').mockImplementation((s) => void stones.at(-1)!.push({ ...s }));
  const flush = Carved.prototype.flush;
  vi.spyOn(Carved.prototype, 'flush').mockImplementation(function (this: Carved) {
    flush.call(this);
    plates.push([]);
    stones.push([]);
  });
  const result = { ...layered(told, setting, frames, frames), plates, stones, smoke: smoke.mock.calls, rocks: rocks.mock.calls, bolts: [...strike.mock.calls, ...leap.mock.calls] };
  vi.restoreAllMocks();
  return result;
}

it('looks for its pictures where they lie', () => {
  let row = 0;
  expect(Object.keys(SHEETS)).toEqual(Object.keys(recipes));
  for (const [name, { light }] of Object.entries(recipes)) {
    const { tall = 1, ...sheet } = SHEETS[name as keyof typeof SHEETS] as (typeof SHEETS)[keyof typeof SHEETS] & { tall?: number };
    expect({ ...sheet, tall }, name).toMatchObject({ row, across: 2048 / light.width, count: light.frames.length, size: light.shows.slice(0, 2), tall: ('height' in light ? light.height : 256) / 256 });
    row += Math.ceil(sheet.count / sheet.across) * tall;
  }
  const size = (name: string) => {
    const file = readFileSync(`src/render/vfx/array/${name}.webp`);
    expect(file.toString('latin1', 12, 16)).toBe('VP8X');
    return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
  };
  expect(size('ink')).toEqual([2048, row * 256]);
  expect(size('carved')).toEqual([512, 2048]);
});

describe.each(names)('%s', (name) => {
  it('is ink, mist and stone, and never red, orange or amber', () => {
    const { colours, smoke } = run(all[name]);
    expect(smoke.length).toBeGreaterThan(1);
    const seen = colours.filter((c) => /plates|stones|smoke|rocks|thunder/.test(c.name));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter(({ tint }) => warm(tint) && tint.getHSL({ h: 0, s: 0, l: 0 }).s > 0.3)).toEqual([]);
  });
  it('is drawn as before until the pictures are there', () => {
    const waits = run(all[name], { ready: false });
    real(false);
    expect(waits.shown).toEqual(run(all[name]).shown);
    expect([waits.smoke, waits.rocks, waits.bolts, waits.plates.flat(), waits.stones.flat()]).toEqual([[], [], [], [], []]);
  });
  it('grows no larger than there is room for', () => {
    const { plates, stones } = run(all[name]);
    // See the capacities.
    expect(Math.max(...plates.map((p) => p.length))).toBeLessThanOrEqual(12);
    expect(Math.max(...stones.map((s) => s.length))).toBeLessThanOrEqual(96);
  });
});

describe('a circle', () => {
  const told = run.bind(null, burning());
  it('has ink in it before there is light, and stones on its rim behind that', () => {
    const { plates, stones } = told(),
      at = (frame: number) => plates[frame][0];
    expect(at(6).ink).toBeGreaterThan(at(6).lit);
    expect(at(6).lit).toBeLessThan(at(16).lit);
    expect(stones[8].length).toBeLessThan(stones[30].length);
    expect(at(30)).toMatchObject({ ink: 1, lit: 1, x: THERE.x, z: THERE.z });
    // They stand on its rim, and not inside of it.
    for (const s of stones[30]) expect(distance(s, THERE)).toBeGreaterThan(array.radius);
  });
  it('turns on by a figure with every beat, and tells what is left of it', () => {
    const { plates, stones } = told();
    expect(plates[22][0].turns.x).toBe(0);
    expect(plates[82][0].turns.x).toBeCloseTo(0.5, 2);
    expect(plates[110][0].turns.x).toBeCloseTo(1, 2);
    expect(plates[110][0].left).toBeLessThan(plates[30][0].left);
    expect(stones[160].length).toBeLessThan(stones[30].length);
  });
  it('stands still for eyes that bear no motion', () => {
    const { plates } = told({ still: true });
    expect(new Set(plates.flat().map(({ turns }) => turns.x))).toEqual(new Set([0]));
  });
});

it('Q: opens again where she stood', () => {
  const { plates } = run(all.Q);
  expect(plates[88][0]).toMatchObject({ x: THERE.x, z: THERE.z });
  expect(plates[140][0]).toMatchObject({ x: HOME.x, z: HOME.z });
});
it('R: twelve tall stones stand up with the drum, and are gone with the blow', () => {
  const { plates, stones } = run(all.R),
    tall = (frame: number) => stones[frame].filter((s) => s.kind === 'tall' && s.out > 0.1);
  expect(tall(88)).toEqual([]);
  const most = stones.map((_, frame) => tall(frame)).sort((a, b) => b.length - a.length)[0];
  expect(most).toHaveLength(12);
  for (const s of most) expect(distance(s, THERE)).toBeLessThan(grand.radius);
  expect(tall(150)).toEqual([]);
  expect(plates[150][0].to).toBeGreaterThan(grand.radius);
});
it('F: its light goes back to the middle, and the ground jumps from there to the rim', () => {
  const { plates, stones, smoke } = run(all.F),
    cores = plates.slice(92, 104).map((p) => p[0]?.core ?? 0);
  expect(Math.min(...cores)).toBeLessThan(0.5);
  expect(plates.slice(92, 104).every((p) => p[0].to > array.radius)).toBe(true);
  expect(smoke.filter(([sheet]) => sheet === 'column')).toHaveLength(1);
  expect(stones[112].length).toBeGreaterThan(8);
  // Nothing of it is left after two seconds.
  expect(run(all.F, {}, 260).plates[258]).toEqual([]);
});
it('lightning is only in a circle of lightning', () => {
  expect(run(all['F of lightning']).bolts.length).toBeGreaterThan(5);
  for (const family of ['F', 'F of stone']) expect(run(all[family]).bolts).toEqual([]);
});

it('is not for a rival, whose ground is a warning, nor for somebody else, nor for the other callings', () => {
  const by = (more: Partial<Effect>) => Object.fromEntries(Object.entries(all.R).map(([frame, events]) => [frame, events.map((e) => ({ ...e, ...more }))]));
  for (const told of [by({ hostile: true, remote: true }), by({ remote: true, actor: 'other' }), strikes(blow(3, undefined, 'sword')), strikes(blow(3, undefined, 'fist'))]) {
    const { shown, plates, stones, bolts } = run(told);
    expect([plates.flat(), stones.flat(), bolts]).toEqual([[], [], []]);
    real(false);
    expect(shown).toEqual(run(told).shown);
    real(true);
  }
});
