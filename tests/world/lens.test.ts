import { PerspectiveCamera, Vector2, Vector3, Vector4 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whose } from '../../src/render/vfx/pool';
import { Lens, type Bend } from '../../src/render/worldLens';
import type { Calling } from '../../src/world/callings';
import { stages as fists } from '../../src/world/crafts/fist';
import { stages as seals } from '../../src/world/crafts/seal';
import { stages as swords } from '../../src/world/crafts/sword';
import type { Effect } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { WorldEffects } from '../../src/render/worldEffects';
import { stage } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
afterEach(() => {
  vi.restoreAllMocks();
  whose.own = true;
});

const camera = new PerspectiveCamera(30, 1.5);
camera.position.set(0, 14, 14);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
const DT = 1 / 60;

/** What it does to the picture, frame by frame. */
const seen = (lens: Lens, frames: number, { share = 1, warned = false, calm = false, from = 0 } = {}) => {
  const picture = { feedback: { ink: 0, ring: new Vector4() }, slip: { place: new Vector4(), way: new Vector3() } };
  return Array.from({ length: frames }, (_, i) => {
    const now = from + i * DT;
    lens.draw(now, DT, picture, camera, share, warned, calm);
    return { dark: picture.feedback.ink, ring: picture.feedback.ring.w, slip: picture.slip.place.w, cut: picture.slip.way.z, way: new Vector2(picture.slip.way.x, picture.slip.way.y), far: lens.far(now, share) };
  });
};

describe('the picture before a great blow', () => {
  const hushed = (more = {}) => {
    const lens = new Lens();
    lens.hush(0.8, 0);
    return { lens, frames: seen(lens, 24, more) };
  };
  it('gets dark and comes closer, not at once', () => {
    const { frames } = hushed();
    expect(frames[0].dark).toBeLessThan(0.25);
    expect(frames[23].dark).toBeGreaterThan(0.7);
    expect(frames[23].dark).toBeLessThanOrEqual(0.8);
    expect(frames[23].far).toBeLessThan(-0.03);
  });
  it('gets less dark while something warns him, and for eyes that bear no motion', () => {
    const plain = hushed().frames[23].dark;
    expect(hushed({ warned: true }).frames[23].dark).toBeCloseTo(plain / 2, 2);
    expect(hushed({ calm: true }).frames[23].dark).toBeCloseTo(plain * 0.6, 2);
  });
  it('stays where it is for whoever wants no shaking', () => {
    for (const f of hushed({ share: 0 }).frames) expect(f.far).toBeCloseTo(0, 10);
  });
  it('is as it was soon after the blow', () => {
    const { lens } = hushed();
    lens.gives('dent', pt(0, 0), pt(0, 0), 1, 0, 24 * DT);
    const after = seen(lens, 60, { from: 24 * DT });
    expect(after[2].dark).toBeGreaterThan(0.7);
    expect(after[30].dark).toBeLessThan(0.05);
    expect(after[59].dark).toBe(0);
  });
  it('lets go when the skill is broken off, and also if nobody tells it', () => {
    const told = hushed().lens,
      untold = hushed().lens;
    told.lets(24 * DT);
    expect(seen(told, 60, { from: 24 * DT })[59].dark).toBe(0);
    expect(seen(untold, 110, { from: 24 * DT })[109].dark).toBe(0);
  });
});

describe('the picture under a great blow', () => {
  const given = (kind: Bend, to = pt(0, 5), share = 1) => {
    const lens = new Lens();
    lens.gives(kind, pt(0, 0), to, 1, 0.05, 0);
    return seen(lens, 50, { share });
  };
  it('is slit along the blade, and for a dent or a ring it is not', () => {
    const slit = given('slit', pt(5, 0));
    expect(slit[3].slip).toBeGreaterThan(0);
    expect(slit[3].cut).toBe(1);
    expect(Math.abs(slit[3].way.x)).toBeGreaterThan(0.99);
    expect(given('dent')[3]).toMatchObject({ cut: 0, ring: 0 });
    expect(given('ring')[3]).toMatchObject({ slip: 0 });
    expect(given('ring')[3].ring).toBeGreaterThan(0);
  });
  it('is cut from top to bottom by what comes straight down', () => {
    expect(given('slit', pt(0, 0))[3].way.toArray()).toEqual([0, 1]);
  });
  it('is whole again within a second, and the view back in its place', () => {
    for (const kind of ['slit', 'dent', 'ring'] as const) {
      const frames = given(kind);
      expect(Math.max(...frames.map((f) => f.far)), kind).toBeGreaterThan(0.02);
      expect(frames[49], kind).toMatchObject({ slip: 0, ring: 0 });
      expect(frames[49].far, kind).toBeCloseTo(0, 5);
    }
  });
  it('does not give way for whoever wants no shaking', () => {
    for (const kind of ['slit', 'dent', 'ring'] as const) for (const f of given(kind, pt(0, 5), 0)) expect(f.slip + f.ring + Math.abs(f.far), kind).toBeCloseTo(0, 10);
  });
});

/** Every great skill, with all of its stages. */
const SKILLS: Record<string, { by: Calling; stages: Record<string, number>; bend?: Bend; more?: Partial<Effect> }> = {
  issen: { by: 'sword', stages: swords.issen, bend: 'slit' },
  myriad: { by: 'sword', stages: swords.myriad, bend: 'slit' },
  quake: { by: 'fist', stages: fists.quake, bend: 'dent' },
  chain_thrust: { by: 'fist', stages: fists.chain_thrust, bend: 'dent' },
  chain_push: { by: 'fist', stages: fists.chain_push, bend: 'dent' },
  chain_whirl: { by: 'fist', stages: fists.chain_whirl, bend: 'dent' },
  grand: { by: 'seal', stages: seals.grand, bend: 'ring', more: { ring: 7, radius: 3, family: 'slash' } },
  unseal: { by: 'seal', stages: seals.unseal, bend: 'ring', more: { ring: 7, radius: 3, family: 'slash' } },
};
const tell = (skill: string, layers: boolean, who: Partial<Effect> = {}, broken = false) => {
  const { by, stages, more } = SKILLS[skill],
    { ctx } = stage(),
    fx = new WorldEffects(ctx, { flash: 1 }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    hush = vi.fn(),
    gives = vi.fn();
  fx.field = { ...fx.field, hush, gives };
  fx.layered = layers;
  const last = Math.max(...Object.values(stages));
  for (let amount = 0; amount <= (broken ? 0 : last); amount++) {
    fx.receive([{ type: 'act', skill, amount, began: 100, actor: 'me', ...(by !== 'sword' && { by }), x: 0, z: 0, to: pt(0, 4), ...more, ...who }], pt(0, 0));
    for (let i = 0; i < 6; i++) fx.draw(DT, pt(0, 0), [], false, false, false);
  }
  if (broken) fx.receive([{ type: 'broken', skill, actor: 'me', x: 0, z: 0, ...who }], pt(0, 0));
  return { hush, gives };
};

describe.each(Object.keys(SKILLS))('%s', (skill) => {
  it('hushes the picture, and bends it in the manner of its calling only', () => {
    const { hush, gives } = tell(skill, true);
    expect(hush).toHaveBeenCalled();
    for (const [deep] of hush.mock.calls) expect(deep).toBeLessThanOrEqual(0.85);
    expect(new Set(gives.mock.calls.map(([kind]) => kind))).toEqual(new Set([SKILLS[skill].bend]));
  });
  it('leaves the picture alone without the flag, and if a friend or a rival does it', () => {
    for (const { hush, gives } of [tell(skill, false), tell(skill, true, { remote: true, actor: 'mate' }), tell(skill, true, { remote: true, hostile: true, actor: 'rival' })]) {
      expect(hush).not.toHaveBeenCalled();
      expect(gives).not.toHaveBeenCalled();
    }
  });
  it('gives the light back when it is broken off', () => {
    expect(tell(skill, true, {}, true).hush).toHaveBeenLastCalledWith(0);
  });
});
