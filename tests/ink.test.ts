/** What the brush writes must not get in the way of the fight: whom it leaves in the clear, and how it sums up many blows. */
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PLAYER, RIDE, TICK } from '../src/game/config';
import type { EnemyState, GameEvent, PlayerInput, SimState, TelegraphState } from '../src/game/types';
import type { AssetLibrary } from '../src/render/contracts';
import { Stage } from '../src/render/stage';
import { Bites, jawsTo, next, POINT, type Flying } from '../src/render/vfx/bites';
import { BladePoses, hasDragon } from '../src/render/vfx/blades';
import { Clear, threatens } from '../src/render/vfx/clear';
import { JAW, newPrint, type Inks, type Print } from '../src/render/vfx/inks';
import { RUNG, type Ribbons } from '../src/render/vfx/ribbons';
import { handOf, Trail, type TrailLook } from '../src/render/vfx/trail';
import { Field, only } from './field';

type Hit = Extract<GameEvent, { type: 'hit' }>;

const field = (shape: TelegraphState['shape'], more: Partial<TelegraphState> = {}) =>
  ({ shape, x: 0, z: 0, facing: 0, radius: 3, halfAngle: Math.PI, width: 1, ...more }) as TelegraphState;
const blow = (more: Partial<Hit> = {}) => ({ type: 'hit', source: 'pierce', enemyId: 7, x: 5, y: 1, z: 0, dirX: 1, dirZ: 0, warded: false, ...more }) as Hit;
/** Blows are told of this share of the radius before the middle of a body, see combat.ts. */
const SHORT = 0.6;

describe('A red field', () => {
  it('threatens whoever stands in it or right beside it', () => {
    const circle = field('circle');
    expect(threatens(circle, { x: 2, z: 2 })).toBe(true);
    expect(threatens(circle, { x: 3.4, z: 0 })).toBe(true);
    expect(threatens(circle, { x: 3.6, z: 0 })).toBe(false);
  });

  it('reaches only as far to the sides as it is drawn', () => {
    const line = field('line', { radius: 8, width: 1 });
    expect(threatens(line, { x: 0.9, z: 7 })).toBe(true);
    expect(threatens(line, { x: 1.1, z: 7 })).toBe(false);
    expect(threatens(line, { x: 0, z: -1 })).toBe(false);
    const sector = field('sector', { halfAngle: Math.PI / 4 });
    expect(threatens(sector, { x: 0, z: 2 })).toBe(true);
    expect(threatens(sector, { x: 1.6, z: 1.4 })).toBe(true);
    expect(threatens(sector, { x: 2.5, z: 0.5 })).toBe(false);
    expect(threatens(sector, { x: 0, z: -1 })).toBe(false);
  });

  it('turns with the one who strikes', () => {
    const line = field('line', { radius: 8, width: 1, facing: Math.PI / 2 });
    expect(threatens(line, { x: 7, z: 0.9 })).toBe(true);
    expect(threatens(line, { x: 0, z: 7 })).toBe(false);
  });
});

describe('The clearing', () => {
  const eye = new PerspectiveCamera();
  eye.position.set(0, 14, 12);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  const foe = (more: Partial<EnemyState> = {}) => ({ id: 7, anim: 'windup', hp: 1, radius: 0.45, height: 1.6, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, ...more }) as EnemyState;
  const state = (enemies: EnemyState[], telegraphs: TelegraphState[] = []) => ({ enemies, telegraphs, player: { threatId: 0, x: 0, z: 9 } }) as unknown as SimState;
  const root = new Vector3(0, 0, 9);
  /** What is left of the ink at a place, on the way from a body to the eye. */
  const left = (clear: Clear, body: Vector3, towards: number, aside = 0) => {
    const rung = new Float64Array(RUNG.floats);
    rung[RUNG.ink] = 1;
    const at = body.clone().add(new Vector3(0, 0.8, 0)).lerp(eye.position, towards).add(new Vector3(aside, 0, 0));
    at.toArray(rung, 1);
    at.toArray(rung, 4);
    clear.veil(rung, 1);
    return rung[RUNG.ink];
  };
  const here = new Vector3();

  it('takes ink away before whoever winds up, but not behind or beside him', () => {
    const clear = new Clear();
    clear.update(1, 1, state([foe()]), eye, root);
    expect(left(clear, here, 0.1)).toBeLessThan(0.37);
    expect(left(clear, here, -0.1)).toBe(1);
    expect(left(clear, here, 0.1, 2)).toBe(1);
    clear.update(1, 1, state([foe({ anim: 'idle' })]), eye, root);
    expect(left(clear, here, 0.1)).toBeGreaterThan(0.99);
  });

  it('takes less of it away before large ones, for of them a stroke hides next to nothing', () => {
    const clear = new Clear();
    clear.update(1, 1, state([foe({ radius: 1.35, height: 4.2 })]), eye, root);
    expect(left(clear, here, 0.3)).toBeGreaterThan(0.6);
    expect(left(clear, here, 0.3)).toBeLessThan(0.75);
  });

  it('goes with one who leaps or runs until his blow has fallen', () => {
    const clear = new Clear();
    const there = new Vector3(-6, 0, 0);
    const away = foe({ anim: 'attack', x: -6, px: -6 });
    clear.update(1, 1, state([foe()]), eye, root);
    clear.update(1, 1, state([away], [{ ...field('circle', { x: 0, z: 8, radius: 1 }), ownerId: 7, duration: 9, time: 0 }]), eye, root);
    expect(left(clear, there, 0.1)).toBeLessThan(0.37);
    expect(left(clear, here, 0.1)).toBe(1);
    clear.update(1, 1, state([away]), eye, root);
    expect(left(clear, there, 0.1)).toBeGreaterThan(0.99);
  });

  it('lets nothing outshine a field that is about to strike him', () => {
    const clear = new Clear();
    const under = { ...field('circle', { z: 9 }), ownerId: 7, duration: 1 };
    clear.update(1, 1, state([], [{ ...under, time: 0 }]), eye, root);
    expect(clear.calm).toBeGreaterThan(0.9);
    clear.update(1, 1, state([], [{ ...under, time: 0.8 }]), eye, root);
    expect(clear.calm).toBeLessThan(0.01);
    const bolt = Object.assign(newPrint('vein'), { fill: 3, seams: 2 });
    clear.dim(bolt, 1);
    expect(Math.max(bolt.fill, bolt.seams)).toBeCloseTo(1, 1);
  });
});

describe('A stroke', () => {
  const along = new Vector3(1, 0, 0);
  const drawn = (trail: Trail, now: number) => {
    const xs: number[] = [];
    const strip = { fits: () => true, pinch: () => {}, rung: (rung: Float64Array) => void xs.push((rung[1] + rung[4]) / 2) } as unknown as Ribbons;
    trail.draw(strip, now, new Vector3(0, 10, 5), { life: 1, facing: 0.2, opens: 0, steps: 4 } as TrailLook);
    return xs;
  };

  it('can be cut where somebody was bitten, and does not turn back on itself', () => {
    const trail = new Trail(48);
    const at = new Vector3();
    for (let i = 0; i < 10; i++) trail.record(i / 60, at.set(i * 0.6, 1, 0), at);
    trail.cut(at.set(4, 1, 0), along);
    trail.record(9 / 60, at, at);
    const xs = drawn(trail, 9 / 60);
    expect(xs[0]).toBeCloseTo(4);
    for (const [i, x] of xs.entries()) if (i > 0) expect(x).toBeLessThanOrEqual(xs[i - 1] + 1e-6);
    // There is nothing to cut if it goes on.
    trail.cut(at.set(5, 1, 0), along);
    expect(drawn(trail, 9 / 60)[0]).toBeCloseTo(4);
  });

  it('bends like a neck to where its end is held, and stays where it is behind that', () => {
    const trail = new Trail(48);
    const at = new Vector3();
    for (let i = 0; i < 10; i++) trail.record(i / 60, at.set(i * 0.4, 2, 0), at);
    trail.bend(at.set(3.7, 1, 0), along, 1.4);
    trail.record(9 / 60, at, at);
    const points: [number, number][] = [];
    const strip = { fits: () => true, pinch: () => {}, rung: (rung: Float64Array) => void points.push([(rung[1] + rung[4]) / 2, (rung[2] + rung[5]) / 2]) } as unknown as Ribbons;
    trail.draw(strip, 9 / 60, new Vector3(0, 10, 5), { life: 1, facing: 0.2, opens: 0, steps: 4 } as TrailLook);
    expect(points[0][1]).toBeCloseTo(1, 5);
    for (const [i, [x, y]] of points.entries()) {
      if (x < 2.1) expect(y).toBeCloseTo(2, 2);
      // It never goes down more steeply than this.
      if (i > 0 && points[i - 1][0] - x > 1e-3) expect((y - points[i - 1][1]) / (points[i - 1][0] - x)).toBeLessThan(1.3);
    }
  });

  it('has its crest on top, and on the right if it runs up or down the picture', () => {
    const eye = new Vector3(0, 14, 12);
    const at = new Vector3();
    const crest = (x: number, z: number) => {
      const way = new Vector3(x, 0, z).normalize();
      return way.clone().cross(eye.clone().sub(at)).multiplyScalar(handOf(way, at, eye)).normalize();
    };
    for (const [x, z] of [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) expect(crest(x, z).y).toBeGreaterThan(0.2);
    for (const z of [1, -1]) expect(crest(0, z).x).toBeGreaterThan(0.99);
  });
});

describe('A bite', () => {
  const east = new Vector3(1, 0, 0);
  /** Where the ronin stands. */
  const root = new Vector3();
  const foe = (more: Partial<EnemyState> = {}) =>
    ({ id: 7, kind: 'husk', x: 5, y: 0, z: 0, px: 5, py: 0, pz: 0, radius: 0.45, height: 1.6, anim: 'move', animTime: 1, animDuration: 0, attack: null, wardedBy: 0, kneels: 0, ...more }) as EnemyState;
  /** A head of 1.3 m that has left long ago. */
  const flying = (more: Partial<Flying> = {}): Flying => ({ way: east, hand: 1, head: 1.3, born: -1, stoop: new Vector3(), out: new Trail(48), ...more });
  /** It comes to somebody, from a sword whose point is at chest height. */
  const open = (bites: Bites, now: number, prey: EnemyState, more?: Partial<Flying>, height = 1.1) => bites.open(prey, 1, now, new Vector3(4.3, height, 0), flying(more));
  /** All that is drawn in one frame. */
  const shown = (bites: Bites, now: number, prey: readonly EnemyState[] = [foe()]) => {
    const prints: Print[] = [];
    bites.follow(prey, 1, now);
    bites.draw({ draw: (print: Print) => void (print.worn < 1 && prints.push({ ...print, at: print.at.clone(), way: print.way.clone() })) } as unknown as Inks, { dim: () => {} } as unknown as Clear, new PerspectiveCamera(), now);
    return prints;
  };
  const marks = (prints: readonly Print[]) => new Set(prints.map(({ mark }) => mark));
  const heads = (prints: readonly Print[]) => prints.filter(({ mark }) => mark === 'head');

  it('comes to the first one in its way, and passes whoever stands beside it', () => {
    const point = new Vector3(4.4, 1.1, 0);
    const near = foe();
    const far = foe({ id: 8, x: 5.2, px: 5.2 });
    expect(next(point, east, 1.3, 0.6, [far, near], 1, [])).toBe(near);
    expect(next(point, east, 1.3, 0.6, [foe({ x: 9, px: 9 })], 1, [])).toBeUndefined();
    expect(next(point, east, 1.3, 0.6, [foe({ x: 3, px: 3 })], 1, [])).toBeUndefined();
    expect(next(point, east, 1.3, 0.6, [foe({ z: 0.7, pz: 0.7 })], 1, [])).toBeUndefined();
    expect(next(point, east, 1.3, 0.6, [foe({ anim: 'death' })], 1, [])).toBeUndefined();
    // Whom it has struck already it goes past.
    expect(next(point, east, 1.3, 0.6, [far, near], 1, [near.id])).toBe(far);
  });

  it('stoops to whoever is next, further and further, and comes to him without a jerk', () => {
    const bites = new Bites(root);
    const down = (rest: number, prey = foe()) => bites.stoop(new Vector3(), prey, 1, 1, new Vector3(4.3 - rest, 2.2, 0.2), flying(), rest);
    // From above his head, and a little from the side.
    const depths = [3, 2, 1, 0].map((rest) => down(rest));
    expect(depths[0].length()).toBe(0);
    for (let i = 1; i < 4; i++) expect(depths[i].y).toBeLessThan(depths[i - 1].y - 0.1);
    expect(depths[3].y).toBeCloseTo(1.6 * 0.75 - 2.2, 5);
    expect(depths[3].x).toBeCloseTo(0, 5);
    expect(depths[3].z).toBeCloseTo(-0.4 * 0.2, 5);
    expect(down(0, foe({ wardedBy: 3 })).length()).toBe(0);
    // Halfway there as it comes to him, it is a little above his skin in the next picture, and at it soon.
    open(bites, 1, foe(), { stoop: new Vector3(0, -0.5, 0) }, 2.2);
    const heights = [1, 1.0167, 1.05, 1.1].map((now) => heads(shown(bites, now))[0].at.y);
    expect(heights[0]).toBeCloseTo(2.2 - 0.5, 5);
    for (let i = 1; i < 4; i++) expect(heights[i]).toBeLessThan(heights[i - 1]);
    expect(heights[3]).toBeCloseTo(1.2, 1);
    // One that is born at its prey is there at once.
    const born = new Bites(root);
    open(born, 1, foe(), { born: 1 }, 2.2);
    expect(heads(shown(born, 1))[0].at.y).toBeCloseTo(1.2, 5);
  });

  it('has the corner of its mouth in the skin of its prey, and its snout at a shield or at the shut doors of a gate', () => {
    const point = new Vector3(2, 1.1, 0);
    const gate = { kind: 'gate', radius: 1.5, wounds: 0 } as const;
    for (const [more, part, at] of [[{}, JAW[0], 5 - 0.225], [{ wardedBy: 3 }, 1, 5 - 0.45], [{ ...gate, anim: 'idle' }, 1, 5 - 0.8], [{ ...gate, anim: 'attack' }, JAW[0], 5 - 0.75]] as const) {
      const prey = foe(more);
      const neck = 2 - POINT * 1.3 + jawsTo(point, east, 1.3, prey, 1);
      expect(neck + part * 1.3).toBeCloseTo(at, 5);
      expect(open(new Bites(root), 1, prey) === undefined).toBe(part === 1);
    }
  });

  it('waits before its prey with its jaws open, and shuts them with the blow', () => {
    const bites = new Bites(root);
    open(bites, 1, foe());
    const [waiting] = heads(shown(bites, 1.03));
    expect(waiting.at.x).toBeLessThan(5);
    expect(waiting.shut).toBeLessThan(0);
    expect(bites.strike(blow(), 1.03, 1.1, foe())).toBe(true);
    expect(heads(shown(bites, 1.05))[0].shut).toBeLessThan(0);
    expect(heads(shown(bites, 1.11))[0].shut).toBe(1);
  });

  it('lets go if no blow comes', () => {
    const bites = new Bites(root);
    open(bites, 1, foe());
    expect(heads(shown(bites, 1.12))).toHaveLength(1);
    expect(shown(bites, 1.25)).toHaveLength(0);
  });

  it('takes blows that follow each other closely for one, with one head that holds on', () => {
    const bites = new Bites(root);
    open(bites, 1, foe());
    expect(bites.strike(blow(), 1, 1.1, foe())).toBe(true);
    shown(bites, 1.02);
    expect(bites.strike(blow(), 1.1, 1.1, foe())).toBe(false);
    shown(bites, 1.12);
    expect(bites.strike(blow(), 1.2, 1.1, foe())).toBe(false);
    const last = shown(bites, 1.22);
    expect(heads(last)).toHaveLength(1);
    expect(heads(last)[0].worn).toBe(0);
    expect(last.filter(({ mark }) => mark === 'spray')).toHaveLength(1);
  });

  it('never bites anybody twice at once, nor a shield', () => {
    const bites = new Bites(root);
    expect(open(bites, 1, foe())).toBeDefined();
    expect(open(bites, 1.02, foe())).toBeUndefined();
    expect(open(bites, 1.02, foe({ id: 9, wardedBy: 3 }))).toBeUndefined();
    expect(open(bites, 1.5, foe())).toBeDefined();
  });

  it('snaps at whoever winds up and is gone at once, but holds on to him if the blow has broken that', () => {
    for (const [anim, holds] of [['windup', false], ['stagger', true]] as const) {
      const bites = new Bites(root);
      open(bites, 1, foe({ anim: 'windup' }));
      expect(heads(shown(bites, 1.03, [foe({ anim: 'windup' })]))).toHaveLength(1);
      const prey = foe({ anim });
      expect(bites.strike(blow(), 1.03, 1.1, prey)).toBe(holds);
      shown(bites, 1.05, [prey]);
      const [head] = heads(shown(bites, 1.1, [prey]));
      expect(head.shut).toBe(1);
      expect(head.worn > 0).toBe(!holds);
      expect(heads(shown(bites, 1.16, [prey]))).toHaveLength(holds ? 1 : 0);
    }
  });

  it('does not come back once its head has let go', () => {
    const bites = new Bites(root);
    const prey = foe({ anim: 'windup' });
    open(bites, 1, prey);
    bites.strike(blow(), 1.02, 1.1, prey);
    expect(heads(shown(bites, 1.03, [prey]))).toHaveLength(1);
    const [going] = heads(shown(bites, 1.09, [prey]));
    expect(going.worn).toBeGreaterThan(0.4);
    bites.strike(blow(), 1.1, 1.1, prey);
    for (const { worn } of heads(shown(bites, 1.11, [prey]))) expect(worn).toBeGreaterThan(going.worn);
    expect(heads(shown(bites, 1.15, [prey]))).toHaveLength(0);
    expect(marks(shown(bites, 1.15, [prey]))).toEqual(new Set(['vein']));
  });

  it('stays at its prey, however far beside him the point of a sword is that has only just left', () => {
    const bites = new Bites(root);
    bites.open(foe(), 1, 1, new Vector3(4.3, 1.1, 3), flying({ born: 1 }));
    expect(Math.abs(heads(shown(bites, 1))[0].at.z)).toBeLessThan(0.45);
  });

  it('has only lightning for a shield and for whoever winds up, and none of it is white', () => {
    for (const [prey, warded] of [[foe({ wardedBy: 3 }), true], [foe({ anim: 'windup' }), false]] as const) {
      const bites = new Bites(root);
      expect(bites.strike(blow({ warded }), 1, 1.1, prey)).toBe(false);
      expect(marks(shown(bites, 1.02, [prey]))).toEqual(new Set(['vein']));
    }
  });

  it('ends the body before its prey, where the point of the sword was in flight', () => {
    const body = new Trail(48);
    const bites = new Bites(root);
    body.record(0.98, new Vector3(2, 1.1, 0), new Vector3(2, 1.1, 0));
    open(bites, 1, foe(), { out: body });
    const end = (now: number) => {
      const at: number[] = [];
      body.draw({ fits: () => true, pinch: () => {}, rung: (rung: Float64Array) => void at.push((rung[1] + rung[4]) / 2) } as unknown as Ribbons, now, new Vector3(0, 10, 10), { life: 1, facing: 0.2, opens: 0, steps: 4 } as TrailLook);
      return Math.max(...at);
    };
    shown(bites, 1.02);
    expect(end(1.02)).toBeCloseTo(5 - 0.225 - 0.38 * 1.3, 2);
    // Nobody is struck, so the head goes on, and its body with it.
    const [head] = heads(shown(bites, 1.18));
    expect(head.at.x).toBeGreaterThan(5);
    expect(end(1.18)).toBeCloseTo(head.at.x - 0.38 * 1.3, 2);
  });

  it('has its jaws in one that is too large to go through, and its neck before him', () => {
    for (const radius of [1.35, 1.5]) {
      const bites = new Bites(root);
      const boss = foe({ radius, height: 4.2 });
      open(bites, 1, boss);
      const [head] = heads(shown(bites, 1.05, [boss]));
      const neck = head.at.x - head.root * head.size;
      expect(neck).toBeLessThan(5 - radius);
      expect(neck + head.size).toBeGreaterThan(5 - radius + 0.3);
      expect(neck + head.size).toBeLessThan(5.1);
    }
  });

  it('does not hide the ronin when its prey is close to him', () => {
    for (const x of [1.25, 1.6, 2]) {
      const bites = new Bites(root);
      const prey = foe({ x, px: x });
      open(bites, 1, prey);
      const [head] = heads(shown(bites, 1.05, [prey]));
      expect(head.at.x - head.root * head.size).toBeGreaterThan(0.3);
    }
  });

  it('is as high as whoever has been thrown up', () => {
    const height = (y: number) => {
      const bites = new Bites(root);
      const thrown = foe({ y, py: y });
      open(bites, 1, thrown, { born: 1 });
      return heads(shown(bites, 1.02, [thrown]))[0].at.y;
    };
    expect(height(0)).toBeCloseTo(1.1, 5);
    expect(height(0.3)).toBeCloseTo(1.1, 5);
    expect(height(1.3)).toBeGreaterThan(1.6);
    expect(height(1.3)).toBeLessThan(2.9);
  });

  it('is over soon, and leaves nothing at a place where nobody was struck', () => {
    const bites = new Bites(root);
    expect(shown(bites, 0)).toHaveLength(0);
    bites.strike(blow(), 1, 1.1, foe());
    expect(marks(shown(bites, 1.02))).toEqual(new Set(['vein', 'spray', 'blot']));
    expect(shown(bites, 1.4)).toHaveLength(0);
  });

  it('is white at one place at a time', () => {
    const bites = new Bites(root);
    expect(bites.strike(blow(), 1, 1.1, foe())).toBe(true);
    expect(bites.strike(blow({ enemyId: 8 }), 1.1, 1.1, foe({ id: 8 }))).toBe(false);
    expect(bites.strike(blow({ enemyId: 9 }), 1.4, 1.1, foe({ id: 9 }))).toBe(true);
  });

  it('does not flicker for eyes that cannot bear it', () => {
    const bites = new Bites(root);
    bites.still = true;
    expect(bites.strike(blow(), 1, 1.1, foe())).toBe(false);
    const bolts = (now: number) => shown(bites, now).filter(({ mark }) => mark === 'vein').map(({ way, size }) => [...way.toArray(), size]);
    const first = bolts(1.02);
    expect(first.length).toBeGreaterThan(0);
    expect(bolts(1.1)).toEqual(first);
  });
});

describe('Whoever struck', () => {
  const assets = { node: () => ({ userData: { base: 0.4, tip: 1.5 } }) } as unknown as AssetLibrary;

  /**
   * Plays a fight in frames of so many ticks and asks after every blow whose it was, as the effects do: once the frame has
   * been played, and before the swords are drawn in their new places. `dealt` is whose they were.
   */
  function watch(field: Field, frames: number, ticks: number, input: (frame: number) => Partial<PlayerInput> = () => ({})) {
    const { state } = field;
    const poses = new BladePoses(assets, new Stage(), 8);
    const told: number[] = [];
    const dealt: number[] = [];
    poses.update(state.blades, 1);
    for (let frame = 0; frame < frames; frame++) {
      const events: GameEvent[] = [];
      const ids: number[] = [];
      for (let tick = 0; tick < ticks; tick++) {
        const before = new Map(state.blades.map(({ id, phase, struck }) => [id, { phase, struck: [...struck] }]));
        const happened = field.tap({ ...input(frame), ...(tick > 0 && { volley: false, dash: false }) });
        for (const e of only(happened, 'hit')) {
          const { radius, x, z } = state.enemies.find(({ id }) => id === e.enemyId)!;
          // The body has been pushed a little since.
          if (e.source === 'pierce') expect(Math.hypot(e.x + e.dirX * SHORT * radius - x, e.z + e.dirZ * SHORT * radius - z)).toBeLessThan(0.15);
          // He rams them aside, and the sword goes straight on without him.
          if (e.source === 'ride' && e.dirZ > 0.999) ids.push(state.blades.find(({ id, phase }) => phase === 'dart' || before.get(id)!.phase === 'dart')!.id);
        }
        const thrusts = only(happened, 'hit').filter(({ source }) => source === 'pierce').map(({ enemyId }) => enemyId);
        for (const { archetype, id, struck } of state.blades) {
          if (archetype === 'pierce') ids.push(...struck.filter((enemy) => thrusts.includes(enemy) && !before.get(id)!.struck.includes(enemy)).map(() => id));
        }
        events.push(...happened);
      }
      const answers = only(events, 'hit').map((e) => {
        poses.credit(e, state.blades);
        return poses.striker?.id ?? 0;
      });
      told.push(...answers.filter((id) => id !== 0).sort());
      dealt.push(...ids.sort());
      poses.update(state.blades, 1);
    }
    return { told, dealt };
  }

  it.each([1, 2, 3, 4])('is known for certain when several thunder swords fly at once, %i ticks a frame', (ticks) => {
    for (const formation of ['peacock', 'bell', 'geese'] as const) {
      for (const away of [1.2, 1.6, 4, 7]) {
        const field = new Field();
        field.sheathe();
        field.arm(['pierce', 3], ['pierce', 1], ['slash', 2], ['pierce', 4], ['pierce', 5]);
        while (field.state.formation.id !== formation) field.tap({ formation: true });
        field.run(2);
        for (const [aside, back] of [[0, 0], [0.3, 1.2], [-1.4, 0.6]]) field.dummy('husk', aside, away + back);
        // Out, back, and out again.
        const { told, dealt } = watch(field, 360 / ticks, ticks, (frame) => ({ volley: frame % Math.ceil(60 / ticks) === 2 }));
        expect(new Set(dealt).size, `${formation} at ${away} m`).toBeGreaterThan(2);
        expect(dealt.length, `${formation} at ${away} m`).toBeGreaterThan(4);
        expect(told, `${formation} at ${away} m`).toEqual(dealt);
      }
    }
  });

  it.each([1, 2, 3, 4])('is known for one that he leaps off in the midst of them, but not while he rides it, %i ticks a frame', (ticks) => {
    let rammed = 0;
    let bitten = 0;
    for (const off of [2, 7, 12, 17]) {
      const field = new Field();
      field.sheathe();
      field.arm(['pierce', 3], ['crush', 1]);
      const { player } = field.state;
      Object.assign(player, { x: 0, z: -11, vx: 0, vz: 0, facing: 0 });
      field.run(0.6);
      field.tap({ dash: true, dashHeld: true, moveZ: 1 });
      field.run(PLAYER.dashDuration + TICK * 2, { dashHeld: true, moveZ: 1 });
      expect(player.action).toBe('ride');
      for (let i = 1; i < 16; i++) field.dummy('husk', 0.2, player.z + i);
      // The sword is let go in the middle of a frame as well.
      const { told, dealt } = watch(field, 90 / ticks, ticks, (frame) => (frame * ticks < off ? { dashHeld: true, moveZ: 1 } : {}));
      expect(told, `after ${off} ticks`).toEqual(dealt);
      bitten += told.length;
      rammed += field.state.enemies.filter(({ hp, maxHp }) => hp < maxHp).length;
    }
    expect(bitten).toBeGreaterThan(20);
    expect(rammed).toBeGreaterThan(20);
    expect(RIDE.dart.range / RIDE.dart.speed / TICK).toBeGreaterThan(ticks);
  });

  it('has a dragon at its point only if it is a thunder sword, from its second shape on', () => {
    const tiers = [1, 2, 3, 4, 5] as const;
    expect(tiers.filter((tier) => hasDragon({ archetype: 'pierce', tier }))).toEqual([3, 4, 5]);
    expect(tiers.filter((tier) => hasDragon({ archetype: 'slash', tier }) || hasDragon({ archetype: 'crush', tier }))).toEqual([]);
  });
});

/** What a model says about its nodes. */
const extrasOf = (model: string) => {
  const file = readFileSync(`public/assets/${model}.glb`);
  const { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name: string; extras?: Record<string, number[]> }[] };
  return new Map(nodes.flatMap(({ name, extras }) => (extras ? [[name, extras] as const] : [])));
};

/** Of the picture, in pixels. */
const SIZE = [1024, 2048];

describe('The picture of the brush', () => {
  it('keeps its marks apart, for small copies of it mix what lies close together', () => {
    const marks = Object.entries(extrasOf('brush').get('brush')!).map(([name, place]) => ({ name, place: place.map((v, axis) => Math.round(v * SIZE[axis % 2])) }));
    expect(marks.length).toBeGreaterThan(10);
    for (const [i, a] of marks.entries()) {
      for (const b of marks.slice(i + 1)) {
        const aside = Math.max(a.place[0] - b.place[2], b.place[0] - a.place[2]);
        const above = Math.max(a.place[1] - b.place[3], b.place[1] - a.place[3]);
        expect(Math.max(aside, above), `${a.name} and ${b.name}`).toBeGreaterThanOrEqual(12);
      }
    }
  });
});

describe('The split steel', () => {
  it('says where its cleft is, and only the thunder sword has one, from its second shape on', () => {
    const split = [...extrasOf('blades')].filter(([, { cleft }]) => cleft);
    expect(split.map(([name]) => name)).toEqual(['blade_pierce_2', 'blade_pierce_3']);
    for (const [name, extras] of split) {
      const { base, tip } = extras as unknown as { base: number; tip: number };
      // Half its width, and between which heights it closes.
      const [half, from, to] = extras.cleft;
      expect(half, name).toBeGreaterThan(0.005);
      expect(from, name).toBeGreaterThan(base);
      expect(to, name).toBeGreaterThan(from);
      expect(to, name).toBeLessThan(tip);
    }
  });
});
