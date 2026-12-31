import { Color, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whose } from '../../src/render/vfx/pool';
import { WorldActor } from '../../src/render/worldActor';
import { LOOKS } from '../../src/render/worldLayers';
import { WorldEffects } from '../../src/render/worldEffects';
import { freshHero } from '../../src/world/build';
import { moves, type Calling } from '../../src/world/callings';
import { withCuts } from '../../src/world/feel';
import { swung } from '../../src/world/hand';
import { unlock } from '../../src/world/journey';
import { key, type Effect } from '../../src/world/protocol';
import { offset, pt, type Point } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { count, stage, tints, warm } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { show() {} hide() {} dispose() {} } }));
afterEach(() => {
  vi.restoreAllMocks();
  whose.own = true;
});

const callings: Calling[] = ['sword', 'fist', 'seal'];
const named = (calling: Calling) => (calling === 'sword' ? undefined : calling);
const swing = (calling: Calling, to: Point, more: Partial<Effect> = {}): Effect => ({ type: 'swing', amount: 1, x: 0, z: 0, to, by: named(calling), ...more });
const hit = (p: Point, more: Partial<Effect> = {}): Effect => ({ type: 'hit', amount: 15, ...p, ...more });

describe('which cut a hit comes from', () => {
  it('is found by place, whichever of the two the region tells of first', () => {
    const cut = swing('sword', pt(0, 2.8)),
      ahead = hit(pt(0.2, 1.5));
    for (const events of [[cut, ahead], [ahead, cut]]) expect(withCuts(events).find((e) => e.type === 'hit')!.cut).toBe(cut);
  });
  it('is not told of what somebody else did, of one who strikes him, or of a hit out of its way', () => {
    const cut = swing('sword', pt(0, 2.8));
    for (const other of [hit(pt(0, 1.5), { remote: true }), hit(pt(0, 0), { hurt: true }), hit(pt(0, -2)), hit(pt(0, 9)), { ...hit(pt(0, 1.5)), amount: undefined }])
      expect(withCuts([cut, other])[1].cut).toBeUndefined();
    expect(withCuts([{ ...cut, remote: true }, hit(pt(0, 1.5))])[1].cut).toBeUndefined();
  });
  it('is only told of the one whom a stroke of the brush was written on', () => {
    const cut = swing('seal', pt(0, 5));
    expect(withCuts([cut, hit(pt(0, 5)), hit(pt(0, 2))]).map((e) => !!e.cut)).toEqual([false, true, false]);
  });
});

describe('where a stroke of the brush ends before the region says so', () => {
  const her = { anim: 'slash_1', calling: 'seal', face: 0 } as const,
    at = pt(0, 0);
  it('is the nearest of those it reaches', () => {
    expect(swung(her, at, [pt(0, 5), pt(0.1, 1.45), pt(0, -1)]).to).toEqual(pt(0.1, 1.45));
    expect(swung({ ...her, anim: 'slash_3w' }, at, [pt(0, 5)]).to).toEqual(pt(0, 5));
  });
  it('is the end of its reach where nobody stands, and for whoever has no brush', () => {
    const far = offset(at, 0, moves.seal.reach - 0.2);
    expect(swung(her, at).to).toEqual(far);
    expect(swung(her, at, [pt(0, 30), pt(0, -1)]).to).toEqual(far);
    expect(swung({ ...her, calling: 'fist' }, at, [pt(0, 1)]).to).toEqual(offset(at, 0, moves.fist.reach - 0.2));
    expect(swung({ ...her, anim: 'slash_3n' }, at, [pt(0, 1)]).to).toEqual(offset(at, 0, moves.seal.thrust - 0.2));
  });
  it('is where the region has it, too', () => {
    const zone = new Zone('shore', 'test', true),
      hero = freshHero('Lam', 'seal');
    unlock(hero, ['realm', 'classes'], 0);
    const home = { x: 0, z: 78 },
      p = Object.assign(zone.join('a', hero, home), { auto: false, face: 0 });
    zone.mobs.clear();
    for (const far of [4.5, 1.45]) Object.assign(zone.spawn('husk', { x: home.x, z: home.z + far }), { hp: 9999, max: 9999, next: 1e9 });
    let told: Effect | undefined;
    for (let i = 0; i < 90 && !told; i++) {
      p.lastInput = zone.t;
      p.input = { x: 0, z: 0, keys: i < 4 ? key.slash : 0 };
      zone.step();
      told = zone.events.find((e) => e.type === 'swing');
    }
    const drawn = swung({ anim: 'slash_1', calling: 'seal', face: p.attackFace }, p, zone.mobs.values());
    expect(told?.to).toBeDefined();
    expect(drawn.to!.x).toBeCloseTo(told!.to!.x, 1);
    expect(drawn.to!.z).toBeCloseTo(told!.to!.z, 1);
  });
});

type Setting = { level?: string; flash?: number; still?: boolean; layers?: boolean };
/** The first blow of a calling, on so many who stand before him, and what is drawn of it frame by frame from the hit on. */
function blow(calling: Calling, { level, flash = 1, still = false, layers = true, foes = 1, more = {} }: Setting & { foes?: number; more?: Partial<Effect> } = {}) {
  const { ctx, scene } = stage(level),
    fx = new WorldEffects(ctx, { flash }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    lit = vi.fn(),
    // Two runs of the same are the same.
    lots = { n: 77 },
    frame = () => fx.draw(1 / 60, pt(0, 0), [], false, false, still),
    spots = Array.from({ length: foes }, (_, i) => pt(-0.6 + i * 0.3, 1.5)),
    cut = swing(calling, calling === 'seal' ? spots[0] : pt(0, moves[calling].reach - 0.2), more),
    shown: Record<'arcs' | 'glints' | 'marks' | 'sparks', number>[] = [];
  vi.spyOn(Math, 'random').mockImplementation(() => (lots.n = (lots.n * 16807) % 2147483647) / 2147483647);
  fx.field = { ...fx.field, tip: () => new Vector3(-1, 1, 0.5), lit };
  fx.layered = layers;
  frame();
  fx.receive([cut, ...spots.map((p) => hit(p, { cut, ...(more.remote && { remote: true }) }))], pt(0, 0));
  const colours: { name: string; tint: Color }[] = [];
  for (let i = 0; i < 100; i++) {
    frame();
    shown.push({ arcs: count(scene, 'arcs'), glints: count(scene, 'glints'), marks: count(scene, 'marks'), sparks: count(scene, 'sparks') });
    if (i < 20) colours.push(...tints(scene));
  }
  return { colours, lit, shown, most: (name: 'arcs' | 'glints' | 'marks' | 'sparks') => Math.max(...shown.map((s) => s[name])) };
}

/** Dust is pale and brown, and gives hardly any light. */
const earth = (c: Color) => c.getHSL({ h: 0, s: 0, l: 0 }).s < 0.4;

describe.each(callings)('the blows of a %s in layers', (calling) => {
  it('has more to it than one stroke, and is all over within a second and a half', () => {
    const now = blow(calling, { layers: false }),
      deep = blow(calling);
    expect(deep.most('arcs') + deep.most('glints')).toBeGreaterThan(now.most('arcs') + now.most('glints'));
    expect(deep.most('marks')).toBeGreaterThan(now.most('marks'));
    // Light is gone long before what lies on the ground.
    const gone = (name: 'glints' | 'marks') => deep.shown.findLastIndex((s) => s[name] > 0);
    expect(gone('glints')).toBeLessThan(18);
    // What she leaves there is ink of the brush, which is no mark.
    if (calling !== 'seal') expect(gone('marks')).toBeGreaterThan(gone('glints'));
    expect(deep.shown.at(-1)).toMatchObject({ arcs: 0, glints: 0, marks: 0 });
  });
  it('lights the outline of whoever it strikes in the colour of its own', () => {
    const { lit } = blow(calling, { foes: 2 });
    expect(lit.mock.calls).toEqual([-0.6, -0.3].map((x) => [expect.objectContaining({ x }), LOOKS[calling].light]));
  });
  it('is never red, orange or amber, but for the dust of the earth', () => {
    for (const { name, tint } of blow(calling, { foes: 3 }).colours) if (!earth(tint)) expect(warm(tint), `${name} #${tint.getHexString()}`).toBe(false);
  });
  it('leaves room in the pools however many it strikes, and burns in full on the nearest three only', () => {
    const three = blow(calling, { foes: 3 }),
      nine = blow(calling, { foes: 9 });
    expect(nine.most('arcs')).toBeLessThanOrEqual(18);
    expect(nine.most('glints')).toBeLessThan(72);
    // What the others have is less than a third of that.
    expect((nine.most('glints') - three.most('glints')) / 6).toBeLessThan(three.most('glints') / 3);
  });
  it('has no heart without flashes, less on a weak machine, and fewer sparks for eyes that bear no motion', () => {
    const full = blow(calling);
    expect(blow(calling, { flash: 0 }).most('glints')).toBeLessThan(full.most('glints'));
    expect(blow(calling, { level: 'low' }).most('glints')).toBeLessThan(full.most('glints'));
    expect(blow(calling, { still: true }).most('sparks')).toBeLessThan(full.most('sparks'));
  });
  it('is drawn as before for everybody else', () => {
    for (const more of [{ remote: true }, { remote: true, amount: 3 }]) expect(blow(calling, { more }).shown).toEqual(blow(calling, { more, layers: false }).shown);
  });
});

it('lights an outline for a moment and gives way to a warning', () => {
  const body = { setAura: vi.fn(), fx: { flash: { value: 0.5 } } },
    he = Object.assign(Object.create(WorldActor.prototype), { edge: { tint: new Color(), left: 0 }, body }) as WorldActor;
  he.outline(1 / 60, false);
  expect(body.setAura).not.toHaveBeenCalled();
  he.struck(new Color('#5ff0ff'));
  he.outline(1 / 60, false);
  const [, first] = body.setAura.mock.lastCall!;
  expect(first).toBeGreaterThan(1);
  expect(body.fx.flash.value).toBeLessThan(0.1);
  for (let i = 0; i < 20; i++) he.outline(1 / 60, false);
  expect(body.setAura.mock.lastCall![1]).toBe(0);
  he.struck(new Color('#5ff0ff'));
  body.fx.flash.value = 0.5;
  he.outline(1 / 60, true);
  expect(body.setAura.mock.lastCall![1]).toBe(0);
  expect(body.fx.flash.value).toBe(0.5);
});
