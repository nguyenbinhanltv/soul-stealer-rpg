/** Everybody in the open world, as a page draws him: its own fighter at once, all others from what the region says of them. */
import { Bone, Group, Quaternion, Scene, Vector3, type AnimationClip } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { boneOf } from '../../src/render/actors/clips';
import { Glide } from '../../src/render/glide';
import type { Settings } from '../../src/engine/settings';
import { clipOf, figures, WorldActor, WorldCast } from '../../src/render/worldActor';
import { callings, type Calling } from '../../src/world/callings';
import { frameData } from '../../src/world/moves';
import type { Pose } from '../../src/world/protocol';
import { assetsOf, FIGHTERS, Slides, solesOf } from '../figures';

function castOf(footwork: boolean, assets: Awaited<ReturnType<typeof assetsOf>>, ownClips = false) {
  const cast = new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings);
  cast.footwork = footwork;
  cast.ownClips = ownClips;
  return cast;
}
let [now, before, theirs]: WorldCast[] = [];
let assets: Awaited<ReturnType<typeof assetsOf>>;
beforeAll(async () => {
  vi.stubGlobal('window', new EventTarget());
  assets = await assetsOf(...FIGHTERS, 'bearing');
  now = castOf(true, assets);
  before = castOf(false, assets);
  theirs = castOf(true, assets, true);
});
const poseOf = (calling: Calling, more: Partial<Pose> = {}) =>
  ({ id: 'p', kind: 'ronin', calling, x: 0, z: 0, hp: 100, max: 100, face: 0, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0, ...more }) as Pose;

/** Somebody who stands in the world. */
function placed(cast: WorldCast, calling: Calling, own = false) {
  const actor = new WorldActor(cast, poseOf(calling), own);
  const root = new Group();
  root.add(actor.body.model);
  return { actor, root };
}

/** What he does from which second on: the way he goes, how fast, and what is seen of him. */
type Leg = { from: number; heading: number; speed: number; anim: string; ticks?: number };
/** How many ticks pass between two words of the region, and until one arrives. */
const WORD = 4;
const LATE = 9;

/** Draws somebody for as long as that takes, and says how far his feet slid. */
function follow(cast: WorldCast, calling: Calling, own: boolean, fps: number, legs: readonly Leg[], seconds: number, look?: (actor: WorldActor, second: number) => void) {
  const a = poseOf(calling);
  const { actor, root } = placed(cast, calling, own);
  const slides = new Slides(solesOf(actor.body.model));
  const glide = new Glide();
  const region = { x: 0, z: 0, anim: 'idle', until: 0, face: 0 };
  const words: { at: number; pose: typeof region }[] = [];
  let heard = 0;
  let tick = 0;
  for (let picture = 0; picture < seconds * fps; picture++) {
    for (const end = tick + 60 / fps; tick < end; tick++) {
      const leg = legs.findLast(({ from }) => from <= tick / 60);
      if (leg) {
        region.x += (leg.speed / 60) * Math.sin(leg.heading);
        region.z += (leg.speed / 60) * Math.cos(leg.heading);
        region.face = leg.heading;
        if (leg.anim !== region.anim || (leg.ticks && tick >= region.until)) Object.assign(region, { anim: leg.anim, until: tick + (leg.ticks ?? 0) });
      }
      if (own || tick % WORD === 0) words.push({ at: own ? tick : tick + LATE, pose: { ...region } });
    }
    while (words.length && words[0].at < tick) {
      const { at, pose } = words.shift()!;
      Object.assign(a, pose);
      heard = at / 60;
    }
    const share = own ? 1 : glide.share(1 / fps, heard);
    const [dx, dz] = [(a.x - root.position.x) * share, (a.z - root.position.z) * share];
    root.position.x += dx;
    root.position.z += dz;
    actor.pose(a, 1 / fps, own ? tick : tick - LATE, dx, dz, 0, 4);
    root.updateMatrixWorld(true);
    slides.look();
    look?.(actor, tick / 60);
  }
  return { slides: slides.all, actor };
}

const ways: Record<string, readonly Leg[]> = {
  walking: [{ from: 0.2, heading: 0.3, speed: 3, anim: 'run' }],
  running: [{ from: 0.2, heading: 0.3, speed: 6.4, anim: 'run' }],
  'striking on the run': [
    { from: 0.2, heading: 0, speed: 6.4, anim: 'run' },
    { from: 0.8, heading: 0, speed: 4.2, anim: 'slash_1', ticks: 24 },
    { from: 1.2, heading: 0, speed: 4.2, anim: 'slash_2', ticks: 24 },
    { from: 1.6, heading: 0.5, speed: 6.4, anim: 'run' },
  ],
};

describe('feet on the ground', () => {
  for (const calling of callings)
    for (const own of [true, false])
      it(`stay where they are when ${own ? 'one' : 'another'} of the ${calling} is walking, running and striking`, () => {
        for (const fps of [60, 30])
          for (const [way, legs] of Object.entries(ways)) {
            const { slides } = follow(now, calling, own, fps, legs, 2.6);
            expect(slides.length, way).toBeGreaterThan(3);
            expect(Math.max(...slides), `${way} at ${fps} pictures a second`).toBeLessThan(0.02);
          }
      });

  it('stay there too while somebody who stands is hit, guards and calls in a way of his own', () => {
    for (const calling of ['fist', 'seal'] as const)
      for (const fps of [144, 60, 30])
        for (const [anim, ticks] of Object.entries({ hurt: 18, guard: 15, parry_1: 24, parry_2: 24, cast: 27, title: 120 })) {
          const legs = [0.4, 1.1, 1.3].flatMap((from): Leg[] => [
            { from, heading: 0, speed: 0, anim, ticks },
            { from: from + ticks / 60, heading: 0, speed: 0, anim: 'idle' },
          ]);
          const { slides } = follow(theirs, calling, false, fps, legs.sort((a, b) => a.from - b.from), 3.6);
          expect(Math.max(0, ...slides), `${anim} of the ${calling} at ${fps} pictures a second`).toBeLessThan(0.02);
        }
  });

  it('stay there too at a walk, at a sprint and in a turn on the spot', () => {
    const bearing: Record<string, readonly Leg[]> = {
      'a slow walk': [{ from: 0.2, heading: 0.3, speed: 1.3, anim: 'run' }],
      'a quick walk': [{ from: 0.2, heading: 0.3, speed: 2.6, anim: 'run' }],
      'a sprint': [{ from: 0.2, heading: 0.3, speed: 6.4, anim: 'run' }],
      turns: [1.4, -1.6, 3, 0.4].map((heading, i): Leg => ({ from: 0.5 + 0.8 * i, heading, speed: 0, anim: 'idle' })),
      'a stop after a sprint, and a turn': [
        { from: 0.2, heading: 0, speed: 6.4, anim: 'run' },
        { from: 2.4, heading: 0, speed: 0, anim: 'idle' },
        { from: 3, heading: 2.4, speed: 0, anim: 'idle' },
      ],
    };
    for (const calling of callings)
      for (const own of [true, false])
        for (const [way, legs] of Object.entries(bearing)) {
          const { slides } = follow(theirs, calling, own, 60, legs, 4);
          expect(Math.max(0, ...slides), `${way} of the ${calling}, ${own ? 'oneself' : 'another'}`).toBeLessThan(0.02);
        }
    // On a fast screen a first step out of the stance leaves the other foot far behind.
    for (const calling of callings)
      for (const speed of [1, 1.6]) {
        const { slides } = follow(theirs, calling, true, 144, [{ from: 0.2, heading: 0, speed, anim: 'run' }], 1.6);
        expect(Math.max(0, ...slides), `${calling} at ${speed} m/s`).toBeLessThan(0.02);
      }
  }, 30_000);

  it('slide as they always did while the flag is off', () => {
    const { slides } = follow(before, 'fist', false, 60, ways['striking on the run'], 2.6);
    expect(Math.max(...slides)).toBeGreaterThan(0.1);
  });
});

it('faces where he should after twenty dashes and cuts, and holds himself straight', () => {
  const legs = Array.from({ length: 22 }, (_, i): Leg => ({ from: 0.2 + i * 0.3, heading: i * 2.1, speed: i % 2 ? 4 : 12, anim: i % 2 ? 'slash_' + (1 + (i % 3)) : 'dash', ticks: i % 2 ? 24 : 12 }));
  const { heading } = legs.at(-1)!;
  legs.push({ from: 6.9, heading, speed: 0, anim: 'idle' });
  const between = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const headingOf = (q: Quaternion) => {
    const { x, z } = new Vector3(0, 0, 1).applyQuaternion(q);
    return Math.atan2(x, z);
  };
  /** How far hips and chest are turned from where he faces, over one breath: they sway a little with it. */
  const BREATH = 2.4;
  const heldBy = (cast: WorldCast, calling: Calling, all: readonly Leg[], seconds: number) => {
    const sum = { hips: 0, chest: 0 };
    let pictures = 0;
    const { actor } = follow(cast, calling, false, 60, all, seconds, ({ body }, second) => {
      if (second <= seconds - BREATH + 1e-6) return;
      pictures++;
      for (const part of ['hips', 'chest'] as const) sum[part] += between(headingOf(body.model.quaternion), headingOf(body.part(part).getWorldQuaternion(new Quaternion())));
    });
    return { facing: actor.body.model.rotation.y, hips: sum.hips / pictures, chest: sum.chest / pictures };
  };
  const TWO_DEGREES = 0.035;
  for (const [cast, calling] of [now, theirs].flatMap((cast) => callings.map((calling) => [cast, calling] as const))) {
    const calm = heldBy(cast, calling, [], 3);
    // For three seconds after the last blow he stands ready, if he has the clip for that, and then as he always does.
    const spent = heldBy(cast, calling, legs, 13.5);
    expect(Math.abs(between(heading, spent.facing)), calling).toBeLessThan(0.01);
    expect(Math.abs(spent.hips - calm.hips), 'hips of the ' + calling).toBeLessThan(TWO_DEGREES);
    expect(Math.abs(spent.chest - calm.chest), 'chest of the ' + calling).toBeLessThan(TWO_DEGREES);
  }
});

it('goes as evenly between two words of the region as the region itself', () => {
  for (const fps of [144, 60, 30]) {
    const glide = new Glide();
    const paces: number[] = [];
    let at = 0;
    let goal = 0;
    let heard = 0;
    for (let t = 1 / fps; t < 3; t += 1 / fps) {
      while (heard + 1 / 15 <= t + 1e-6) goal = 6.4 * (heard += 1 / 15);
      const step = (goal - at) * glide.share(1 / fps, heard);
      at += step;
      if (t > 1) paces.push(step * fps);
    }
    expect(Math.min(...paces), `at ${fps} pictures a second`).toBeGreaterThan(6.4 * 0.9);
    expect(Math.max(...paces), `at ${fps} pictures a second`).toBeLessThan(6.4 * 1.1);
  }
});

it('comes to rest where he was seen last when no more words come', () => {
  const glide = new Glide();
  let at = 0;
  for (let i = 0; i < 12; i++) at += (1 - at) * glide.share(1 / 60, 0);
  expect(at).toBe(1);
});

it('takes his feet with him when he rides off, and when he is put somewhere else', () => {
  for (const [how, riding, step] of [['on an animal', true, 0.2], ['at once', false, 24]] as const) {
    const { actor, root } = placed(now, 'fist');
    const go = (pictures: number, way: number, mounted: boolean) => {
      for (let i = 0; i < pictures; i++) {
        root.position.x += way;
        actor.pose(poseOf('fist'), 1 / 60, 1, way, 0, 0, 4, { riding: mounted });
      }
      root.updateMatrixWorld(true);
    };
    go(30, 0, false);
    go(24 / step, step, riding);
    go(1, 0, false);
    for (const foot of ['foot_L', 'foot_R']) expect(actor.body.part(foot).getWorldPosition(new Vector3()).distanceTo(root.position), `${foot}, ${how}`).toBeLessThan(0.6);
  }
});

it('keeps the legs of a rush in it until the first blow lands, in a match too', () => {
  const { marks: { hits: [lands] }, total } = frameData.fist.rush;
  const START = 100;
  for (const match of [false, true]) {
    const { actor, root } = placed(now, 'fist');
    // In a match he sets off so many ticks before the blow that was announced.
    const a = poseOf('fist', { anim: 'rush', until: START + total, warn: match ? START + lands : 0 });
    const legs: string[] = [];
    for (let i = -20; i < total; i++) {
      const way = i >= 0 && i < lands ? 4.5 / lands : 0;
      root.position.z += way;
      actor.pose(i < 0 ? poseOf('fist') : a, 1 / 60, START + i, 0, way, 0, 4);
      if (i >= 0) legs.push((actor as unknown as { figure: { legs: string } }).figure.legs);
    }
    expect(new Set(legs), `match ${match}`).toEqual(new Set(['rush']));
  }
});

describe('the marks of a move', () => {
  const hand = (cast: WorldCast, a: Pose, ticks: number) => {
    const { actor, root } = placed(cast, a.calling!);
    const ways: number[] = [];
    for (let tick = 80; tick < 100; tick++) actor.pose(poseOf(a.calling!), 1 / 60, tick, 0, 0, 0, 4);
    for (let i = 0; i < ticks; i++) {
      actor.pose(a, 1 / 60, 100 + i, 0, 0, 0, 4);
      root.updateMatrixWorld(true);
      ways.push(actor.body.part('hand_L').getWorldPosition(new Vector3()).distanceTo(actor.body.part('upper_arm_L').getWorldPosition(new Vector3())));
    }
    return ways;
  };

  it('has the hand of Phi Kiếm stretched out in the first frame of its part', () => {
    const { part, total } = frameData.sword.cast;
    const whole = hand(before, poseOf('sword', { anim: 'cast', until: 100 + 27 }), 27);
    const most = Math.max(...whole);
    expect(whole[part.from]).toBeGreaterThan(most - 0.01);
    // The blades leave at once, so the hand is there as soon as a pose can change at all, and again back down at the end.
    const shown = hand(now, poseOf('sword', { anim: 'cast', until: 100 + total }), total);
    expect(shown.findIndex((way) => way > most - 0.02)).toBeLessThan(6);
    expect(shown.at(-1)).toBeLessThan(most - 0.05);
  });
});

it('turns no joint further in one picture than their clips do when somebody is thrown down, shaken, or gets away', () => {
  // What he does, for how many ticks, how fast he goes meanwhile, and how long it was to last.
  const chain: (readonly [anim: string, ticks: number, speed?: number, lasts?: number])[] = [
    ...([['idle', 40], ['run', 30, 6.4], ['slash_1', 10, 2, 20], ['fall', 32], ['get_up', 40], ['run', 20, 6.4], ['stagger', 36]] as const),
    ...([['idle', 10], ['fall', 32], ['get_up', 24], ['dash', 12, 17], ['run', 10, 6.4], ['hurt', 18, 3], ['fall', 32], ['get_up', 40]] as const),
    ...([['idle', 30], ['stagger', 36], ['slash_2', 12, 0, 20], ['stagger', 36], ['run', 120, 6.4], ['fall', 32], ['get_up', 40], ['idle', 40]] as const),
  ];
  for (const footwork of [true, false])
    for (const calling of callings)
      for (const own of [true, false]) {
        const { actor, root } = placed(castOf(footwork, assets, true), calling, own);
        const joints: Bone[] = [];
        // Hair and cloth hang, and go as fast as they like.
        actor.body.model.traverse((o) => o instanceof Bone && !/lock|tail|tassel|scarf|sash|hem|skirt|coat|sleeve/.test(o.name) && joints.push(o));
        const last = joints.map(() => new Quaternion());
        const a = poseOf(calling);
        let tick = 0;
        for (const [anim, ticks, speed = 0, lasts = ticks] of chain) {
          Object.assign(a, { anim, until: ticks === lasts && ['idle', 'run'].includes(anim) ? 0 : tick + lasts });
          for (let k = 0; k < ticks; k++, tick++) {
            root.position.z = a.z += speed / 60;
            actor.pose(a, 1 / 60, tick, 0, speed / 60, 0, 4, { foe: 5 });
            const turned = joints.map((bone, i) => (bone.quaternion.angleTo(last[i]) * 180) / Math.PI);
            const most = Math.max(...turned);
            // From here to the older poses it goes as it always did.
            if (tick > 40 && ['fall', 'get_up', 'stagger', 'idle'].includes(anim)) expect(most, `${joints[turned.indexOf(most)].name} of the ${calling} in frame ${k} of ${anim}`).toBeLessThan(68);
            joints.forEach((bone, i) => last[i].copy(bone.quaternion));
          }
        }
      }
}, 30_000);

it('lets a class that has left take its weapons along, those in the light of a jade too', async () => {
  const cast = castOf(true, await assetsOf(...FIGHTERS)),
    gone: string[] = [];
  const drawn = (['reed', 'sun'] as const).flatMap((weapon) =>
    ([undefined, 'drop', 'bell'] as const).map((jade) => ({ weapon, jade, ...cast.weapon('vophu', weapon, jade) })));
  // Whoever wears the same draws with the same, and nobody else does.
  expect(new Set(drawn.map(({ material }) => material)).size).toBe(6);
  for (const { weapon, jade, material } of drawn) expect(cast.weapon('vophu', weapon, jade).material).toBe(material);
  const stays = cast.weapon('transu', 'reed', 'drop').material;
  stays.addEventListener('dispose', () => gone.push('transu'));
  for (const { weapon, jade, material } of drawn) material.addEventListener('dispose', () => gone.push(weapon + (jade ?? '')));
  cast.forget('vophu');
  expect(gone.sort()).toEqual(['reed', 'reedbell', 'reeddrop', 'sun', 'sunbell', 'sundrop']);
  // What is made for the next one of them does not hold on to the pictures of the model that went.
  for (const { weapon, jade, material } of drawn) expect(cast.weapon('vophu', weapon, jade).material).not.toBe(material);
  expect(cast.weapon('transu', 'reed', 'drop').material).toBe(stays);
  cast.dispose();
  expect(gone).toContain('transu');
});
it('gives everybody without a model of his own the way of the ronin', async () => {
  const cast = castOf(true, await assetsOf('ronin'));
  for (const calling of callings) {
    expect(figures[calling]).toBeDefined();
    const { actor } = placed(cast, calling);
    for (const anim of ['rush', 'inscribe', 'stance', 'sprint', 'stagger', 'something new']) expect(() => actor.pose(poseOf(calling, { anim, until: 20 }), 1 / 60, 1, 0, 0, 0, 4)).not.toThrow();
  }
});

it('teaches the ronin to fall as soon as his last clips have come, whatever else he is to show', () => {
  let come = false;
  const cast = castOf(true, { ...assets, has: (name) => assets.has(name) && (come || name !== 'bearing') });
  const known = () => cast.clips('ronin').map(({ name }) => name);
  expect(clipOf({ calling: 'sword', anim: 'fall' }, (clip) => known().includes(clip))).toBe('hurt');
  expect(cast.learned()).toBe(false);
  come = true;
  expect(cast.learned()).toBe(true);
  expect(cast.learned()).toBe(false);
  expect(known()).toEqual(expect.arrayContaining(['fall', 'get_up', 'stagger']));
  expect(known()).not.toContain('stance');
  expect(clipOf({ calling: 'sword', anim: 'fall' }, (clip) => known().includes(clip))).toBe('fall');
});

it('lets whoever is there already learn them, in the body he has', () => {
  for (const footwork of [true, false])
    for (const own of [true, false]) {
      let come = false,
        gone = 0;
      const cast = castOf(footwork, { ...assets, has: (name) => assets.has(name) && (come || name !== 'bearing') });
      const { actor, root } = placed(cast, 'sword', own),
        { geometry, material } = actor.body.mesh,
        label = `footwork ${footwork}, own ${own}`;
      geometry.addEventListener('dispose', () => gone++);
      const lies = (from: number) => {
        for (let tick = from; tick < from + 20; tick++) actor.pose(poseOf('sword'), 1 / 60, tick, 0, 0, 0, 4);
        for (let tick = from + 20; tick <= from + 52; tick++) actor.pose(poseOf('sword', { anim: 'fall', until: from + 52 }), 1 / 60, tick, 0, 0, 0, 4);
        root.updateMatrixWorld(true);
        return actor.body.part('hips').getWorldPosition(new Vector3()).y < 0.45;
      };
      expect(lies(0), label).toBe(false);
      come = true;
      cast.learned();
      actor.learn();
      expect(lies(100), label).toBe(true);
      expect(actor.body.mesh.geometry).toBe(geometry);
      expect(actor.body.mesh.material).toBe(material);
      // Whoever comes later is drawn with the same body, and it leaves with the page.
      expect(placed(cast, 'sword').actor.body.mesh.geometry).toBe(geometry);
      expect(gone).toBe(0);
      actor.dispose();
      cast.dispose();
      expect(gone, label).toBe(1);
    }
});
it('has clips to learn that move only what was moved before, or a joint would stay where they left it', () => {
  const known = castOf(true, { ...assets, has: (name) => assets.has(name) && name !== 'bearing' });
  const bonesOf = (clips: readonly AnimationClip[]) => new Set(clips.flatMap(({ tracks }) => tracks.map(boneOf)));
  for (const all of [castOf(true, assets), castOf(true, assets, true)]) {
    const before = bonesOf(known.pattern('ronin').clips);
    expect([...bonesOf(all.pattern('ronin').clips)].filter((bone) => !before.has(bone))).toEqual([]);
    all.kit('ronin').layers.forEach((layer, i) => {
      const had = bonesOf(known.kit('ronin').layers[i]);
      expect([...bonesOf(layer)].filter((bone) => !had.has(bone))).toEqual([]);
    });
  }
});
