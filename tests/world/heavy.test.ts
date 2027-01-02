/** With the flag `fist_real`: dust, stone and breath stand for everything that shone when a fist of the player's own struck, see worldHeavy.ts. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import recipes from '../../scripts/blender/heavy/recipes.json';
import { flags } from '../../src/flags';
import { Carved } from '../../src/render/vfx/array';
import { Broken } from '../../src/render/vfx/broken';
import { BREAKS, Heavy, SHEETS } from '../../src/render/vfx/heavy';
import { whose } from '../../src/render/vfx/pool';
import { Rocks } from '../../src/render/vfx/rocks';
import { Smoke } from '../../src/render/vfx/smoke';
import type { Calling } from '../../src/world/callings';
import type { Effect } from '../../src/world/protocol';
import { pt, type Point } from '../../src/world/shore';
import { shown, stage, warm } from './backdrop';
import { earth, layered, type Setting } from './layered';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
// One that can be changed.
vi.mock('../../src/flags', async (load) => {
  const all = await load<typeof import('../../src/flags')>();
  return { ...all, flags: { ...all.flags } };
});
const real = (on: boolean) => Object.assign(flags, { fist_real: on });
beforeEach(() => real(true));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  whose.own = true;
});

let place = stage();
const HOME = pt(0, 0);
const foe = pt(0, 1.4);
const hit = (more: Partial<Effect> = {}): Effect => ({ type: 'hit', amount: 15, ...foe, ...more });
const act = (skill: string, amount: number, to: Point = pt(0, 3)): Effect => ({ type: 'act', by: 'fist', skill, amount, began: 100, actor: 'me', family: 'crush', ...HOME, to });
const steps = (skill: string, last: number, to?: Point): Record<number, Effect[]> => Object.fromEntries(Array.from({ length: last + 1 }, (_, n) => [n * 6, [act(skill, n, to)]]));
const blow = (amount: number, form?: Effect['form'], by: Calling = 'fist'): Effect => ({ type: 'swing', by, amount, form, ...HOME, to: pt(0, 1.5) });
const strikes = (e: Effect) => ({ 0: [e, hit()] });
const palm = (more: Partial<Effect> = {}): Effect => ({ type: 'palm', skill: 'rush', by: 'fist', amount: 1, family: 'crush', ...HOME, to: foe, ...more });
/** Everything he can strike with, frame by frame. */
const all: Record<string, Record<number, Effect[]>> = {
  'the first blow': strikes(blow(1)),
  'the second blow': strikes(blow(2)),
  'the last blow': strikes(blow(3)),
  'the last blow, all around': strikes(blow(3, 'wide')),
  'the last blow, straight ahead': strikes(blow(3, 'narrow')),
  Q: { 0: [{ type: 'rush', by: 'fist', ...HOME, to: pt(0, 2) }], 12: [palm(), hit()], 18: [palm({ chained: true }), hit()] },
  E: steps('ward_out', 1),
  R: steps('quake', 6, HOME),
  'F, thrust': steps('chain_thrust', 3),
  'F, push': steps('chain_push', 3),
  'F, whirl': steps('chain_whirl', 3),
};
const names = Object.keys(all);

/** One of them, as somebody sees who has the pictures already, and how often each piece was asked for. */
function run(told: Readonly<Record<number, readonly Effect[]>>, { ready = true, ...setting }: Setting & { ready?: boolean } = {}, frames = 160) {
  vi.spyOn(Heavy.prototype, 'ready', 'get').mockReturnValue(ready);
  const [smoke, broken, rocks] = [vi.spyOn(Smoke.prototype, 'add'), vi.spyOn(Broken.prototype, 'add'), vi.spyOn(Rocks.prototype, 'add')];
  const result = { ...layered(told, setting, frames, 40), smoke: smoke.mock.calls, broken: broken.mock.calls, rocks: rocks.mock.calls };
  vi.restoreAllMocks();
  return result;
}
const by = (more: Partial<Effect>) => Object.fromEntries(Object.entries(all['F, thrust']).map(([frame, events]) => [frame, events.map((e) => ({ ...e, ...more }))]));

describe('the pictures', () => {
  it('lie where the game looks for them', () => {
    let row = 0;
    expect(Object.keys(SHEETS)).toEqual(Object.keys(recipes.dust));
    for (const [name, { light }] of Object.entries(recipes.dust)) {
      const sheet = SHEETS[name as keyof typeof SHEETS];
      expect(sheet, name).toMatchObject({ row, across: 2048 / light.width, count: light.frames.length, size: light.shows.slice(0, 2) });
      row += Math.ceil(sheet.count / sheet.across);
    }
    const size = (name: string) => {
      const file = readFileSync(`src/render/vfx/heavy/${name}.webp`);
      expect(file.toString('latin1', 12, 16)).toBe('VP8X');
      return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
    };
    expect(size('smoke')).toEqual([2048, row * 256]);
    expect(size('stone')).toEqual([2048, 2048]);
    expect(Object.keys(BREAKS)).toEqual(Object.keys(recipes.stone));
  });

  const heavy = () => new Heavy(stage().ctx, {});
  const answers = (ok: boolean) => {
    const close = vi.fn(),
      fetched = vi.fn(async () => ({ ok, status: 404, blob: async () => ({}) }));
    vi.stubGlobal('fetch', fetched);
    vi.stubGlobal('createImageBitmap', async () => ({ width: 8, height: 8, close }));
    return { close, fetched };
  };
  const later = () => new Promise((done) => setTimeout(done));
  it('are fetched once, for a fist fighter, and used from then on', async () => {
    const { close, fetched } = answers(true),
      h = heavy();
    h.wear(false);
    expect(fetched).not.toHaveBeenCalled();
    for (let i = 0; i < 3; i++) h.wear(true);
    expect([fetched.mock.calls.length, h.ready]).toEqual([2, false]);
    await later();
    expect(h.ready).toBe(true);
    h.wear(false);
    expect(h.ready).toBe(false);
    h.dispose();
    expect(close).toHaveBeenCalledTimes(2);
  });
  it.each([false, true])('keeps all three impact cells at native resolution and closes each bitmap once, crop failure %s', async (fail) => {
    answers(true);
    const h = heavy();
    const wear = vi.spyOn(h.broken, 'wear');
    const images: { width: number; height: number; close: ReturnType<typeof vi.fn> }[] = [];
    vi.stubGlobal('createImageBitmap', async (_: unknown, _x: unknown, y?: number, width = 2048, height = 2048) => {
      if (fail && y === 1024) throw new Error('crop unavailable');
      const image = { width, height, close: vi.fn() };
      images.push(image);
      return image;
    });
    h.wear(true);
    await later();
    expect(h.ready).toBe(true);
    const [a,b] = wear.mock.calls[0];
    expect(a.image).toMatchObject({width:2048,height:fail ? 2048 : 1024});
    if (fail) expect(b).toBeUndefined();
    else expect(b!.image).toMatchObject({width:1024,height:1024});
    expect(images.filter(i=>i.close.mock.calls.length)).toHaveLength(1);
    h.dispose();
    for (const image of images) expect(image.close).toHaveBeenCalledTimes(1);
  });
  it('releases the loaded half of a pair if its other sheet fails', async () => {
    const { close, fetched } = answers(true), h = heavy();
    fetched.mockRejectedValueOnce(new Error('offline'));
    h.wear(true);
    await later();
    expect(h.ready).toBe(false);
    expect(close).toHaveBeenCalledTimes(1);
    h.dispose();
    expect(close).toHaveBeenCalledTimes(1);
  });
  it('parks only the GPU copies after the last burst, then dresses from the same sheets', async () => {
    const { close, fetched } = answers(true), here = stage(), h = new Heavy(here.ctx, {});
    const wear = vi.spyOn(h.smoke, 'wear');
    h.wear(true);
    await later();
    const texture = wear.mock.calls[0][0];
    const drop = vi.spyOn(texture, 'dispose');
    const version = texture.version;
    h.flush();
    expect(shown(here.scene)).not.toHaveLength(0);
    h.wear(false);
    expect(drop).not.toHaveBeenCalled();
    h.flush();
    h.wear(false);
    h.wear(false);
    expect(drop).toHaveBeenCalledTimes(1);
    expect(texture.version).toBe(version + 1);
    expect(close).not.toHaveBeenCalled();
    h.wear(true);
    expect(h.ready).toBe(true);
    expect(fetched).toHaveBeenCalledTimes(2);
    expect(wear).toHaveBeenCalledTimes(1);
    h.dispose();
    expect(close).toHaveBeenCalledTimes(2);
  });
  it('are asked for again where they did not come, but not on every frame', async () => {
    const { fetched } = answers(false),
      h = heavy(),
      now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    h.wear(true);
    await later();
    expect(h.ready).toBe(false);
    for (let i = 0; i < 60; i++) h.wear(true);
    expect(fetched).toHaveBeenCalledTimes(2);
    now.mockReturnValue(12_000);
    h.wear(true);
    expect(fetched).toHaveBeenCalledTimes(4);
  });
  it('are let go when he leaves before they are there', async () => {
    const { close } = answers(true),
      h = heavy();
    h.wear(true);
    h.dispose();
    await later();
    expect([h.ready, close.mock.calls.length]).toEqual([false, 2]);
  });
});

it.each([['the fists', () => new Heavy(place.ctx, {}), 4], ['the array master', () => new Carved(place.ctx, {}), 7]] as const)('what %s move stands in the scene only for whom it is for', (_, make, many) => {
  const fetched = vi.fn(async () => ({ ok: false }));
  vi.stubGlobal('fetch', fetched);
  place = stage();
  const own = make();
  for (const on of [false, false]) {
    own.wear(on, false);
    own.flush();
  }
  // Whatever stands there costs programs, also when it is never drawn.
  expect(place.scene.children).toEqual([]);
  own.wear(true, false);
  own.flush();
  // One blank of each goes out with the first picture, and nothing is fetched before the title.
  expect(shown(place.scene)).toHaveLength(many);
  expect(fetched).not.toHaveBeenCalled();
  own.flush();
  own.wear(false);
  expect([place.scene.children.length, shown(place.scene).length]).toEqual([many, 0]);
  own.dispose();
  expect(place.scene.children).toEqual([]);
});

describe.each(names)('%s', (name) => {
  // What the flag `shine` adds to it stands in shine.test.ts.
  it.each([true, false])('is dust and stone, and without `shine` (%s) no line and no light in the air', (shine) => {
    const { broken, most, rocks, smoke } = run(all[name], { shine });
    expect(smoke.length).toBeGreaterThan(1);
    expect(broken.length).toBeGreaterThan(0);
    expect(rocks.length).toBeGreaterThan(0);
    if (!shine) expect([most('arcs'), most('glints'), most('inks')]).toEqual([0, 0, 0]);
    // Behind whoever a plain blow strikes there is one splash of ink. What the ward gives back is written on the ground in two, and the wall is a
    // range of peaks over two more. The other skills have none.
    else expect(most('inks')).toBe({ E: 2, 'F, push': 3 }[name] ?? (name.endsWith('blow') || name.includes('blow,') ? 1 : 0));
  });
  it('has the colour of the ground', () => {
    const { colours } = run(all[name]),
      dust = colours.filter((c) => /smoke|rocks|broken/.test(c.name));
    expect(dust.length).toBeGreaterThan(0);
    expect(dust.filter(({ tint }) => warm(tint) || !earth(tint))).toEqual([]);
  });
  it('is drawn as before until the pictures are there', () => {
    const waits = run(all[name], { ready: false });
    real(false);
    expect(waits.shown).toEqual(run(all[name]).shown);
    expect([waits.smoke, waits.broken, waits.rocks]).toEqual([[], [], []]);
  });
  it('grows no larger than there is room for', () => {
    const { broken, smoke } = run(all[name]);
    // Everything that is ever there at once, see the capacities.
    expect(smoke.length).toBeLessThan(72);
    expect(broken.length).toBeLessThan(24);
  });
});

it('is heavier the harder he strikes', () => {
  const large = (name: string) => Math.max(...run(all[name]).smoke.map(([, , , , { size }]) => size));
  const [first, second, last, thrust] = ['the first blow', 'the second blow', 'the last blow', 'F, thrust'].map(large);
  expect(first).toBeLessThan(second);
  expect(last).toBeLessThan(thrust);
  const thrown = (name: string) => run(all[name]).rocks.length;
  expect(thrown('the first blow')).toBeLessThan(thrown('the last blow'));
});

it('is not for a rival, whose blows are a warning, nor for the other callings', () => {
  for (const told of [by({ hostile: true, remote: true }), strikes(blow(3, undefined, 'sword')), strikes(blow(3, undefined, 'seal'))]) {
    const { broken, rocks, shown, smoke } = run(told);
    expect([smoke, broken, rocks]).toEqual([[], [], []]);
    real(false);
    expect(shown).toEqual(run(told).shown);
    real(true);
  }
});

it('breaks nothing over water, and throws up spray', () => {
  vi.spyOn(Heavy.prototype, 'ready', 'get').mockReturnValue(true);
  const [smoke, broken, rocks] = [vi.spyOn(Smoke.prototype, 'add'), vi.spyOn(Broken.prototype, 'add'), vi.spyOn(Rocks.prototype, 'add')];
  const wet = vi.fn(() => true);
  // `wet` belongs to each of them, so it is put there where they are first asked.
  vi.spyOn(Heavy.prototype, 'setTime').mockImplementation(function (this: Heavy) {
    this.wet = wet;
  });
  layered(all.R, {}, 160);
  expect(wet).toHaveBeenCalled();
  expect([broken.mock.calls.length, rocks.mock.calls.length]).toEqual([0, 0]);
  expect(smoke.mock.calls.filter(([sheet, , y]) => sheet !== 'breath' && y < 0.2).every(([, , , , { ink }]) => ink === 0)).toBe(true);
});
