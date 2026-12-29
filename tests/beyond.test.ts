import { PerspectiveCamera, Vector2, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { cueFor } from '../src/audio/cues';
import { TICK } from '../src/game/config';
import { LAST_FEW, MOST, reachOf, Sight, spread, threatsOf, waysTo, type Panel } from '../src/render/beyond';
import { CameraRig } from '../src/render/camera';
import type { PlayerAnchors } from '../src/render/contracts';
import { Field } from './field';

const SCREENS = [
  ['desktop', 1600, 900],
  ['phone on its side', 844, 390],
  ['upright phone', 390, 844],
] as const;

/** The picture as it is once the camera has come to rest over the ronin. */
function sightOf(field: Field, width: number, height: number, panels: readonly Panel[] = []): Sight {
  const camera = new PerspectiveCamera(30, width / height, 0.5, 140);
  const rig = new CameraRig(camera);
  const { player } = field.state;
  const root = new Vector3(player.x, 0, player.z);
  for (let i = 0; i < 240; i++) rig.update({ dt: TICK, simDt: TICK, time: 0, alpha: 1, foeAlpha: 1, foeDt: TICK }, field.state, { root } as PlayerAnchors);
  const sight = new Sight();
  sight.look(camera, root, new Vector2(width, height), panels);
  return sight;
}

const everywhere = () => true;
const nowhere = () => false;

describe('the edge of the picture', () => {
  it.each(SCREENS)('runs between those at his side and those far off on a %s', (_, width, height) => {
    const sight = sightOf(new Field(), width, height);
    for (const [x, z] of [[0, 0], [2, 0], [-2, 0], [0, 2.5], [0, -4]]) expect(sight.isBeyond(x, 1, z)).toBe(false);
    // Towards the camera, and behind it.
    for (const [x, z] of [[0, 16], [3, 20], [14, 6]]) expect(sight.isBeyond(x, 1, z)).toBe(true);
  });

  it('lets nobody flicker who stands right on it', () => {
    const sight = sightOf(new Field(), 1600, 900);
    let first = 0;
    while (!sight.isBeyond(first, 1, 0)) first += 0.02;
    expect(sight.isBeyond(first - 0.1, 1, 0)).toBe(false);
    expect(sight.isBeyond(first - 0.1, 1, 0, true)).toBe(true);
    expect(sight.isBeyond(first - 1.5, 1, 0, true)).toBe(false);
  });

  it('counts whoever is under a thumb as out of the picture', () => {
    const sight = sightOf(new Field(), 1600, 900, [{ left: 1000, top: 300, right: 1600, bottom: 600 }]);
    expect(sight.isBeyond(5, 1, 0)).toBe(true);
    expect(sight.isBeyond(-5, 1, 0)).toBe(false);
  });

  it.each(SCREENS)('points the right way on a %s, behind the camera too', (_, width, height) => {
    const sight = sightOf(new Field(), width, height);
    expect(sight.wayTo(12, 1, 0)).toBeCloseTo(Math.PI / 2, 1);
    expect(sight.wayTo(-12, 1, 0)).toBeCloseTo(-Math.PI / 2, 1);
    expect(Math.abs(sight.wayTo(0, 1, -14))).toBeLessThan(0.05);
    // Whoever walks straight away from him never changes the way the arrow points, not even as he passes under the lens.
    const near = sight.wayTo(1, 1, 3);
    for (let far = 1; far <= 6; far += 0.25) expect(sight.wayTo(far, 1, far * 3)).toBeCloseTo(near, 5);
    expect(Math.abs(near)).toBeGreaterThan(Math.PI / 2);
  });
});

describe('the marks on the ring of the floor', () => {
  it('show where the nearest three are whom he cannot see, one for each way', () => {
    const field = new Field();
    const sight = sightOf(field, 1600, 900);
    expect(waysTo(field.state, sight)).toEqual([]);
    field.enemy('husk', 2, 0);
    expect(waysTo(field.state, sight)).toEqual([]);
    const east = field.enemy('husk', 15, 0);
    field.enemy('husk', 16, 0);
    field.enemy('husk', -17, 0);
    field.enemy('husk', 0, -40);
    expect(waysTo(field.state, sight)).toEqual([4, 12]);
    // Nobody who is dead, and not which of the foxes is real.
    east.anim = 'death';
    expect(waysTo(field.state, sight)).toEqual([4, 12, 0]);
    Object.assign(east, { anim: 'attack', attack: 'maze' });
    expect(waysTo(field.state, sight)).toEqual([4, 12, 0]);
  });
});

describe('who is pointed at', () => {
  it('whoever winds up beyond the edge, until the blow has fallen', () => {
    const field = new Field();
    const wisp = field.enemy('wisp', 0, 9);
    field.until(() => wisp.anim === 'windup', 12);
    const seen = () => threatsOf(field.state, 1, everywhere).find(({ id }) => id === wisp.id);
    expect(threatsOf(field.state, 1, nowhere)).toHaveLength(0);
    let last = -1;
    while (wisp.anim === 'windup') {
      const { due, faint } = seen()!;
      expect(faint).toBe(false);
      expect(due).toBeGreaterThan(last);
      last = due;
      field.tap();
    }
    expect(last).toBeGreaterThan(0.9);
    // What it has spat is on its way to him, and goes under the same name.
    field.until(() => field.state.projectiles.length > 0, 2);
    expect(seen()).toMatchObject({ due: 1, left: 0 });
    expect(threatsOf(field.state, 1, everywhere).filter(({ id }) => id === wisp.id)).toHaveLength(1);
  });

  it('no spider that only spins', () => {
    const field = new Field();
    const spider = field.enemy('spider', 0, 9);
    Object.assign(spider, { anim: 'windup', attack: 'spin', animDuration: 1 });
    expect(threatsOf(field.state, 1, everywhere)).toHaveLength(0);
    spider.attack = 'pounce';
    expect(threatsOf(field.state, 1, everywhere)).toHaveLength(1);
  });

  it('the fox, but neither her mist nor which of her is real', () => {
    const field = new Field();
    const fox = field.enemy('fox', 0, 9);
    field.state.wave.phase = 'fighting';
    field.state.wave.remaining = 2;
    const arrows = (anim: 'windup' | 'attack', attack: 'lash' | 'veil' | 'flit' | 'maze') => {
      Object.assign(fox, { anim, attack, animTime: 0, animDuration: 1 });
      return threatsOf(field.state, 1, everywhere).map(({ faint }) => (faint ? 'faint' : 'strikes'));
    };
    expect(arrows('windup', 'lash')).toEqual(['strikes']);
    expect(arrows('windup', 'veil')).toEqual(['faint']);
    expect(arrows('attack', 'flit')).toEqual(['faint']);
    expect(arrows('attack', 'maze')).toEqual([]);
  });

  it('nobody who only walks about, unless a wave is down to its last', () => {
    const field = new Field();
    const crowd = Array.from({ length: LAST_FEW }, (_, i) => field.enemy('husk', i - 1, 11));
    for (const husk of crowd) husk.anim = 'move';
    field.state.wave.phase = 'fighting';
    field.state.wave.remaining = LAST_FEW + 1;
    expect(threatsOf(field.state, 1, everywhere)).toHaveLength(0);
    field.state.wave.remaining = LAST_FEW;
    const left = threatsOf(field.state, 1, everywhere);
    expect(left).toHaveLength(LAST_FEW);
    expect(left.every(({ faint }) => faint)).toBe(true);
    // Not those a gate has let out, who do not count, and nobody who is dead.
    crowd[0].bornOf = 99;
    crowd[1].anim = 'death';
    expect(threatsOf(field.state, 1, everywhere).map(({ id }) => id)).toEqual([crowd[2].id]);
  });

  it('at most five, and those first who strike first', () => {
    const field = new Field();
    const crowd = Array.from({ length: MOST + 3 }, (_, i) => field.enemy('husk', i - 3, 9));
    crowd.forEach((husk, i) => Object.assign(husk, { anim: 'windup', animTime: i * 0.05, animDuration: 0.6 }));
    const seen = threatsOf(field.state, 1, everywhere);
    expect(seen.map(({ id }) => id)).toEqual(crowd.slice(-MOST).reverse().map(({ id }) => id));
  });

  it('no bolt that will miss him by far', () => {
    const field = new Field();
    const wisp = field.enemy('wisp', 0, 9);
    field.until(() => field.state.projectiles.length > 0, 12);
    Object.assign(wisp, { anim: 'idle', attack: null });
    expect(threatsOf(field.state, 1, everywhere)).toHaveLength(1);
    for (const bolt of field.state.projectiles) [bolt.vx, bolt.vz] = [bolt.vz, bolt.vx];
    expect(threatsOf(field.state, 1, everywhere)).toHaveLength(0);
  });
});

describe('where the arrow stands', () => {
  const RADIUS = 40;
  const from = { x: 800, y: 440 };
  const panels: Panel[] = [
    { left: 32, top: 32, right: 296, bottom: 230 },
    { left: 560, top: 780, right: 1040, bottom: 870 },
  ];
  const at = (angle: number, list = panels) => {
    const reach = reachOf(from, Math.sin(angle), -Math.cos(angle), 1600, 900, RADIUS, list);
    return { x: from.x + Math.sin(angle) * reach, y: from.y - Math.cos(angle) * reach };
  };

  it('at the edge, and never under a panel', () => {
    for (let angle = 0; angle < Math.PI * 2; angle += 0.01) {
      const { x, y } = at(angle);
      expect(Math.min(x, 1600 - x, y, 900 - y)).toBeGreaterThanOrEqual(RADIUS - 1e-6);
      for (const { left, top, right, bottom } of panels) expect(x > left - RADIUS + 1e-6 && x < right + RADIUS - 1e-6 && y > top - RADIUS + 1e-6 && y < bottom + RADIUS - 1e-6).toBe(false);
    }
    expect(at(Math.PI / 2).x).toBeCloseTo(1600 - RADIUS);
    expect(at(Math.PI).y).toBeCloseTo(780 - RADIUS);
  });

  it('at the edge all the same if a panel lies over the ronin himself', () => {
    expect(at(Math.PI / 2, [{ left: 700, top: 400, right: 900, bottom: 500 }]).x).toBeCloseTo(1600 - RADIUS);
  });

  it('beside the others', () => {
    const angles = [3, 3.02, 2.98, -3.1, 0.4];
    spread(angles, 80, () => 400);
    const sorted = angles.map((a) => (a + Math.PI * 2) % (Math.PI * 2)).sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThan(0.17);
    expect(angles[4]).toBeCloseTo(0.4);
    const alone = [1];
    spread(alone, 80, () => 400);
    expect(alone).toEqual([1]);
    // Close to him the same room is a wider angle.
    const close = [0, 0.1];
    spread(close, 80, () => 150);
    expect(close[1] - close[0]).toBeCloseTo((80 * 1.15) / 150);
  });
});

describe('what he hears of it', () => {
  const windup = (attack: 'slam' | 'bolt', unseen: boolean) => cueFor({ type: 'enemyWindup', enemyId: 1, attack, x: 3, z: 0, duration: 1 }, unseen);

  it('is louder than what he can see, and light attacks can be heard as well', () => {
    expect(windup('slam', true)!.gain).toBeGreaterThan(windup('slam', false)!.gain ?? 1);
    expect(windup('bolt', false)).toBeNull();
    expect(windup('bolt', true)).toMatchObject({ sound: 'warn', x: 3 });
    expect(windup('bolt', true)!.gain).toBeLessThan(windup('slam', true)!.gain!);
  });
});
