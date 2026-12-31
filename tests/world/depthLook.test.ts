import type { InterleavedBufferAttribute, Mesh, Scene, ShaderMaterial } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whose } from '../../src/render/vfx/pool';
import { STAR, WARNS } from '../../src/render/vfx/seals';
import { WorldEffects } from '../../src/render/worldEffects';
import { frames, Glare } from '../../src/render/worldLayers';
import { MYRIAD } from '../../src/game/config';
import { array } from '../../src/world/callings';
import { quake, stages as fists } from '../../src/world/crafts/fist';
import { stages as swords } from '../../src/world/crafts/sword';
import type { Effect } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { stage } from './backdrop';

vi.mock('../../src/render/actors/greatSword', () => ({ GreatSword: class { raise() { return false; } show() {} hide() {} dispose() {} } }));
afterEach(() => {
  vi.restoreAllMocks();
  whose.own = true;
});

const HOME = pt(0, 0);
const TEETH = 4, LINKS = 5, DABS = 6, WAKE = 3;
const seen = (scene: Scene, name: string) => scene.children.find((o) => o.name === 'vfx.' + name) as Mesh;
/** Every mark on the ground of the last frame. */
const marks = (scene: Scene) => {
  const { geometry, visible } = seen(scene, 'marks'),
    of = (key: string) => geometry.getAttribute(key) as InterleavedBufferAttribute,
    [place, size, phase] = [of('aPlace'), of('aSize'), of('aPhase')],
    many = visible ? (geometry as unknown as { instanceCount: number }).instanceCount : 0;
  return Array.from({ length: many }, (_, i) => ({ kind: place.getW(i), x: place.getX(i), z: place.getY(i), line: size.getZ(i), left: phase.getX(i), power: phase.getY(i), radius: phase.getZ(i) }));
};
const faces = (scene: Scene) => {
  const { geometry, visible } = seen(scene, 'seals');
  return visible ? (geometry as unknown as { instanceCount: number }).instanceCount : 0;
};
function play(told: Record<number, Effect[]>, layers: boolean, frames: number, each: (scene: Scene, frame: number) => void, still = false) {
  const { ctx, scene } = stage(),
    fx = new WorldEffects(ctx, { flash: 1 }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]);
  fx.layered = layers;
  for (let i = 0; i < frames; i++) {
    if (told[i]) fx.receive([...told[i]], HOME);
    fx.draw(1 / 60, HOME, [], false, false, still);
    each(scene, i);
  }
  return { fx, scene };
}
const circle: Effect = { type: 'cast', by: 'seal', skill: 'inscribe', amount: 1, family: 'slash', ring: 3, radius: 3, ...HOME, to: pt(0, 2) };

describe('without the flag', () => {
  it('nothing of the new look is even compiled', () => {
    const { fx, scene } = play({}, false, 1, () => {}),
      // The second is the mark on whoever stands open to Nhất Thiểm: a ring as it was, two threads with the flag.
      defines = ['seals', 'issen'].map((name) => (seen(scene, name) as Mesh<Mesh['geometry'], ShaderMaterial>).material.defines);
    for (const on of [false, true, false]) {
      fx.layered = on;
      for (const d of defines) expect('DEEP' in d).toBe(on);
    }
  });
  it('a circle keeps its teeth', () => {
    const kinds = new Set<number>();
    play({ 0: [circle] }, false, 40, (scene) => marks(scene).forEach(({ kind }) => kinds.add(kind)));
    expect(kinds).toContain(TEETH);
    expect(kinds).not.toContain(LINKS);
  });
});

describe('the rim of a circle', () => {
  it('is a thin band of the drum instead of teeth', () => {
    const kinds = new Set<number>();
    play({ 0: [circle] }, true, 40, (scene) => marks(scene).forEach(({ kind }) => kinds.add(kind)));
    expect(kinds).toContain(LINKS);
    expect(kinds).not.toContain(TEETH);
  });
  it('is written in ink first, and the jade closes in the frame in which the circle does', () => {
    const done = Math.round(array.first * 60),
      jade: number[] = [],
      ink: number[] = [];
    play({ 0: [circle] }, true, done + 4, (scene) => {
      const all = marks(scene);
      jade.push(all.find(({ kind }) => kind === LINKS)?.left ?? 0);
      // The ink of the rim itself, and not that of the stroke that runs round with the brush. How much of it is painted stands in its
      // progress, five times as slowly.
      ink.push(Math.max(0, ...all.filter(({ kind, line, power }) => kind === 0 && !power && Math.abs(line - 0.26) < 1e-3).map(({ left }) => left * 5)));
    });
    for (let i = 4; i < done - 4; i++) expect(ink[i], 'frame ' + i).toBeGreaterThan(jade[i]);
    expect(jade[done - 5]).toBeLessThan(1);
    expect(ink[done - 2]).toBeCloseTo(1);
    expect(Math.max(...jade.slice(done - 2))).toBeGreaterThan(0.95);
  });
});

it('the ground that answers has short strokes round it that go out until it does', () => {
  const act = (amount: number): Effect => ({ type: 'act', by: 'fist', skill: 'quake', amount, began: 100, actor: 'me', family: 'crush', ...HOME, to: HOME }),
    left: number[] = [];
  play({ 0: [act(fists.quake.begins)], 24: [act(fists.quake.strikes)] }, true, 100, (scene) => {
    const all = marks(scene);
    expect(all.some(({ kind }) => kind === TEETH)).toBe(false);
    // All of them are one mark: with one for each, the fists of four players would take all the room there is.
    const [dabs, ...more] = all.filter(({ kind }) => kind === DABS);
    expect(more).toEqual([]);
    if (dabs) left.push(dabs.left), expect(dabs.radius).toBeCloseTo(quake.again);
  });
  expect(left.length).toBeGreaterThan(40);
  for (let i = 1; i < left.length; i++) expect(left[i]).toBeLessThanOrEqual(left[i - 1]);
});

describe('what a rival does', () => {
  /** All that is on the ground in every frame. */
  const all = (told: Record<number, Effect[]>, layers: boolean, frames: number) => {
    // Some of it is thrown about.
    let seed = 7;
    vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const seen_: string[] = [];
    play(told, layers, frames, (scene) => {
      const dangers = scene.children.filter((o) => o.name === 'vfx.marks')[1] as Mesh;
      const { geometry, visible } = dangers,
        many = visible ? (geometry as unknown as { instanceCount: number }).instanceCount : 0,
        rows = ['aPlace', 'aSize', 'aPhase', 'aTint'].map((key) => geometry.getAttribute(key) as InterleavedBufferAttribute);
      seen_.push(Array.from({ length: many }, (_, i) => rows.map((r) => [r.getX(i), r.getY(i), r.getZ(i), r.getW(i)].map((v) => v.toFixed(3)).join()).join()).join('|') + ' ' + faces(scene));
    });
    return seen_;
  };
  const rival = { remote: true, hostile: true, actor: 'foe', who: 3 } as unknown as Partial<Effect>;
  it.each<[string, Record<number, Effect[]>, number]>([
    ['a circle', { 0: [{ ...circle, ...rival }] }, 60],
    ['Vạn Kiếm', { 0: [{ type: 'act', skill: 'myriad', amount: 0, began: 100, ...HOME, to: pt(0, 3), ...rival }] }, 230],
  ])('looks the same with %s: a warning is neither late nor thin', (_, told, frames) => {
    const [now, layers] = [all(told, false, frames), all(told, true, frames)];
    expect(now.some((frame) => frame.length > 20 || !frame.endsWith(' 0'))).toBe(true);
    expect(layers).toEqual(now);
  });
  it('is not of dark bronze either', () => {
    const from = (more: Partial<Effect>) => {
      const all = new Set<number>();
      play({ 0: [{ type: 'act', skill: 'myriad', amount: 0, began: 100, ...HOME, to: pt(0, 3), ...more }] }, true, 230, (scene, frame) => {
        // The first picture has a blank one, so that it is compiled in time.
        if (!frame && !more.hostile) return;
        const { geometry } = seen(scene, 'seals');
        for (let i = 0; i < faces(scene); i++) all.add((geometry.getAttribute('aFrom') as InterleavedBufferAttribute).getX(i));
      });
      return [...all];
    };
    expect(from(rival)).toEqual([WARNS]);
    expect(from({ actor: 'me' })).toEqual([STAR]);
  });
});

describe('Vạn Kiếm', () => {
  const act = (amount: number): Effect => ({ type: 'act', skill: 'myriad', amount, began: 100, actor: 'me', ...HOME, to: pt(0, 3) }),
    at = (seconds: number) => Math.round(seconds * 60),
    told = { 0: [act(0)], [at(MYRIAD.rises)]: [act(1)], [at(MYRIAD.gathers)]: [act(2)], [at(MYRIAD.settles)]: [act(3)] };
  /** How far from the middle its rays are, the farthest first. */
  const rays = (scene: Scene) => marks(scene).filter(({ kind, power }) => kind === WAKE && power > 0).map(({ x, z }) => Math.hypot(x, z - 3)).sort((a, b) => b - a);
  it('never lies on two drums at a time', () => {
    const many = (layers: boolean) => {
      let most = 0;
      play(told, layers, at(MYRIAD.falls) - 2, (scene) => (most = Math.max(most, faces(scene))));
      return most;
    };
    expect(many(true)).toBe(1);
    expect(many(false)).toBe(2);
  });
  it('has the rays that run together for himself only, or four of them at once would be a tangle', () => {
    const most = (more: Partial<Effect>) => {
      let n = 0;
      play({ 0: [{ ...act(0), ...more }] }, true, at(MYRIAD.falls) - 2, (scene) => (n = Math.max(n, marks(scene).filter(({ kind }) => kind === 3).length)));
      return n;
    };
    expect(most({})).toBeGreaterThanOrEqual(16);
    expect(most({ remote: true, actor: 'mate' })).toBe(0);
  });
  it('runs together where it comes down, for much longer than the four frames that a warning takes', () => {
    const far: number[] = [];
    play(told, true, at(MYRIAD.falls) - 2, (scene, i) => {
      if (i > at(MYRIAD.gathers) + 2) far.push(...rays(scene).slice(0, 1));
    });
    expect(far.length).toBeGreaterThan(20);
    for (let i = 1; i < far.length; i++) expect(far[i]).toBeLessThan(far[i - 1] + 0.02);
    expect(far.at(-1)).toBeLessThan(far[0] / 2);
  });
  it('stands still for eyes that bear no motion', () => {
    // Nothing runs anywhere, and the star that says where it comes down does not turn.
    const turns = new Set<string>();
    play(told, true, at(MYRIAD.falls) - 2, (scene, i) => {
      if (i <= at(MYRIAD.gathers) + 2) return;
      expect(rays(scene)).toEqual([]);
      turns.add((seen(scene, 'seals').geometry.getAttribute('aFacing') as InterleavedBufferAttribute).getZ(0).toFixed(3));
    }, true);
    expect(turns.size).toBe(1);
  });
  it('has no ring that closes, which is what an array master does', () => {
    play(told, true, at(MYRIAD.falls) - 2, (scene, i) => i > at(MYRIAD.gathers) + 2 && expect(marks(scene).filter(({ kind, power, line, z }) => kind === 0 && power > 0 && line < 0.08 && Math.abs(z - 3) < 0.5 )).toEqual([]));
  });
  it('is over as the region says', () => expect(swords.myriad.falls).toBe(4));
});

describe('great flashes', () => {
  it('are three in any second at the most, whoever asks for them', () => {
    const glare = new Glare(),
      shown = Array.from({ length: 240 }, (_, i) => i / 60).filter((_, i) => i % 8 === 0).filter((at) => glare.may(at));
    for (const at of shown) expect(shown.filter((x) => x >= at && x < at + 1).length).toBeLessThanOrEqual(Glare.most);
    expect(shown.length).toBeGreaterThan(6);
  });
  it('are one for all whom one blow strikes', () => {
    const glare = new Glare();
    for (let n = 0; n < 3; n++) for (let foe = 0; foe < 4; foe++) expect(glare.may(n * 0.3 + frames(foe % 3))).toBe(true);
    expect(glare.may(0.95)).toBe(false);
    expect(glare.may(1.5)).toBe(true);
  });
});
