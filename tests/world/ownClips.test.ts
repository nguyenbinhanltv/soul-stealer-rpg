/** The nine clips that Võ phu and Trận sư have for themselves, as they ship, and the switch that shows them. */
import { AnimationMixer, Group, Line3, Ray, Scene, Sphere, Triangle, Vector3, type AnimationClip, type SkinnedMesh } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Settings } from '../../src/engine/settings';
import { flags } from '../../src/flags';
import { CALM } from '../../src/render/actors/bearing';
import { feetOf, strideOf } from '../../src/render/actors/stride';
import { BORROWED, WorldActor, WorldCast } from '../../src/render/worldActor';
import { greetingClip, greetingTicks, type Pose } from '../../src/world/protocol';
import { assetsOf, FIGHTERS, rigOf, Slides, solesOf, type Rig } from '../figures';

// These are about the three who were there first. The six who took their places have everything from the start.
vi.mock('../../src/flags', async (original) => {
  const all = await original<typeof import('../../src/flags')>();
  return { ...all, flags: { ...all.flags, figures: false } };
});

const TWO = ['vophu', 'transu'] as const;
const LOOPS = ['prowl', 'title'];
const FPS = 60;
const DEGREES = 180 / Math.PI;

/** Shows every frame of a clip, a loop twice over. */
function played({ clips, model }: Rig, name: string, look: (frame: number) => void) {
  const clip = clips.find((one) => one.name === name)!;
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).play();
  const last = Math.round(clip.duration * FPS);
  for (let frame = 0; frame <= (LOOPS.includes(name) ? 2 * last : last); frame++) {
    action.time = frame > last ? (frame - last) / FPS : Math.min(clip.duration, frame / FPS);
    mixer.update(0);
    model.updateMatrixWorld(true);
    look(frame);
  }
  return { clip, last };
}
const placeOf = ({ part }: Rig, bone: string) => part(bone).getWorldPosition(new Vector3());

/** Which points of her body are the trousers, and which faces the outside of her robe behind her, told from how she stands at rest. */
function dressOf(mesh: SkinnedMesh) {
  const { index, attributes } = mesh.geometry;
  const { position, skinIndex, skinWeight } = attributes;
  const { bones, boneInverses } = mesh.skeleton;
  const kinds = bones.map(({ name }) => (/^(thigh|shin)_/.test(name) ? 'leg' : /^hem_/.test(name) ? 'hem' : ''));
  const share = (i: number, kind: string) => [0, 1, 2, 3].reduce((sum, k) => sum + (kinds[skinIndex.getComponent(i, k)] === kind ? skinWeight.getComponent(i, k) : 0), 0);
  const joint = (name: string) => new Vector3().setFromMatrixPosition(boneInverses[bones.findIndex((bone) => bone.name === name)].clone().invert());
  const at = (i: number) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
  const hips = joint('hips');
  // The front of the robe goes with her legs as well, but further away from them.
  const legs = ['L', 'R'].flatMap((side) => [new Line3(joint('thigh_' + side), joint('shin_' + side)), new Line3(joint('shin_' + side), joint('foot_' + side))]);
  const near = (p: Vector3) => Math.min(...legs.map((leg) => leg.closestPointToPoint(p, true, new Vector3()).distanceTo(p)));
  const trousers: number[] = [];
  for (let i = 0; i < position.count; i += 7) if (share(i, 'leg') > 0.95 && at(i).z < hips.z + 0.02 && near(at(i)) < 0.13) trousers.push(i);
  const faces: number[][] = [];
  for (let k = 0; k < index!.count; k += 3) {
    const face = [0, 1, 2].map((j) => index!.getX(k + j));
    if (!face.every((i) => share(i, 'hem') > 0.3)) continue;
    const [a, b, c] = face.map(at);
    const out = new Vector3().add(a).add(b).add(c).divideScalar(3).sub(hips).setY(0);
    // Its lining looks at her legs.
    if (out.z < -0.03 && new Triangle(a, b, c).getNormal(new Vector3()).dot(out) > 0) faces.push(face);
  }
  return { trousers, faces };
}

/** How much of her trousers can be seen through the back of her robe, as a share: from behind on the level, or down from where the game looks. */
function shownBehind(mesh: SkinnedMesh, { trousers, faces }: ReturnType<typeof dressOf>) {
  const place = (i: number) => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld);
  const cloth = faces.map((face) => new Triangle(...(face.map(place) as [Vector3, Vector3, Vector3])));
  const balls = cloth.map(({ a, b, c }) => new Sphere().setFromPoints([a, b, c]));
  const points = trousers.map(place);
  const hit = new Vector3();
  const through = (p: Vector3, look: Vector3) => {
    const ray = new Ray(p, look);
    return cloth.some(({ a, b, c }, k) => ray.intersectsSphere(balls[k]) && ray.intersectTriangle(a, b, c, true, hit) && hit.distanceTo(p) < 0.2);
  };
  return Math.max(...[0.1, 0.82].map((down) => points.filter((p) => through(p, new Vector3(0, -Math.sin(down), Math.cos(down)))).length)) / points.length;
}

describe.each(TWO)('%s', (id) => {
  it('stands on the ground, and where he stands he does not slide', async () => {
    for (const name of BORROWED) {
      const rig = await rigOf(id);
      const soles = solesOf(rig.model);
      const slides = new Slides(soles);
      let low = Infinity;
      played(rig, name, () => {
        slides.look();
        for (const spot of soles.flat()) low = Math.min(low, spot.reduce((sum, { at, bone, weight }) => sum + weight * at.clone().applyMatrix4(bone.matrixWorld).y, 0));
      });
      expect(low, name + ' sinks').toBeGreaterThan(-0.01);
      // A dash is under way from its first frame, and a walk goes back under him as fast as he gets on.
      if (!['dash', 'prowl'].includes(name)) expect(Math.max(0, ...slides.all), name + ' slides').toBeLessThan(0.015);
    }
  });

  it('goes round without a jump, in place and in speed', async () => {
    for (const name of LOOPS) {
      const rig = await rigOf(id);
      const seen: Vector3[][] = [];
      const { last } = played(rig, name, () => seen.push(['head', 'hand_L', 'hand_R', 'foot_L', 'foot_R'].map((bone) => placeOf(rig, bone))));
      const way = (frame: number) => Math.max(...seen[frame].map((p, i) => p.distanceTo(seen[frame - 1][i])));
      seen[0].forEach((p, i) => expect(p.distanceTo(seen[last][i]), name).toBeLessThan(1e-3));
      expect(Math.abs(way(last + 1) - way(last)), name + ' changes its pace').toBeLessThan(0.012);
    }
  });

  it('bends no joint further than it goes', async () => {
    const rig = await rigOf(id);
    const line = (a: string, b: string) => placeOf(rig, b).sub(placeOf(rig, a));
    for (const name of BORROWED)
      played(rig, name, (frame) => {
        for (const side of ['L', 'R']) {
          const [thigh, shin, foot, upper, lower, hand] = ['thigh_', 'shin_', 'foot_', 'upper_arm_', 'lower_arm_', 'hand_'].map((bone) => bone + side);
          // Whoever sits on his heels bends his knees as far as they go.
          expect(line(thigh, shin).angleTo(line(shin, foot)) * DEGREES, `${name} ${frame}, knee ${side}`).toBeLessThan(155);
          expect(line(upper, lower).angleTo(line(lower, hand)) * DEGREES, `${name} ${frame}, elbow ${side}`).toBeLessThan(140);
        }
      });
  });

  it('is behind his guard from the frame in which the blow lands', async () => {
    const rig = await rigOf(id);
    const seen: Vector3[][] = [];
    played(rig, 'guard', () => seen.push(['hand_L', 'hand_R'].map((bone) => placeOf(rig, bone))));
    for (const frame of [3, 6, 12]) seen[frame].forEach((p, i) => expect(p.distanceTo(seen.at(-1)![i]), 'frame ' + frame).toBeLessThan(0.05));
    expect(Math.max(...seen[0].map((p, i) => p.distanceTo(seen.at(-1)![i])))).toBeGreaterThan(0.08);
  });

  it('does none of it as the ronin does', async () => {
    const [rig, ronin] = [await rigOf(id), await rigOf('ronin')];
    for (const name of BORROWED) {
      const film = (one: Rig) => {
        const seen: Vector3[][] = [];
        played(one, name, () => seen.push(['head', 'hand_L', 'hand_R', 'foot_L', 'foot_R'].map((bone) => placeOf(one, bone))));
        return seen;
      };
      const [his, other] = [film(rig), film(ronin)];
      expect(his, name).toHaveLength(other.length);
      expect(Math.max(...his.flatMap((row, f) => row.map((p, i) => p.distanceTo(other[f][i])))), name).toBeGreaterThan(0.25);
    }
  });
});

it('has one of them low and wide and the other tall and narrow, wherever they are on their feet', async () => {
  const [fist, seal] = [await rigOf('vophu'), await rigOf('transu')];
  const film = (rig: Rig, name: string) => {
    const seen: { hips: number; wide: number }[] = [];
    played(rig, name, () => seen.push({ hips: placeOf(rig, 'hips').y, wide: Math.abs(placeOf(rig, 'foot_L').x - placeOf(rig, 'foot_R').x) }));
    return seen;
  };
  for (const name of BORROWED.filter((clip) => !['death', 'title'].includes(clip))) {
    const [his, hers] = [film(fist, name), film(seal, name)];
    const mean = (all: { hips: number; wide: number }[], what: 'hips' | 'wide') => all.reduce((sum, one) => sum + one[what], 0) / all.length;
    expect(mean(hers, 'hips') - mean(his, 'hips'), name + ' hips').toBeGreaterThan(0.03);
    expect(mean(his, 'wide') - mean(hers, 'wide'), name + ' feet').toBeGreaterThan(0.03);
  }
  // She takes the smaller steps.
  const [far, near] = [fist, seal].map(({ clips, model }) => strideOf(model, clips.find(({ name }) => name === 'prowl')!, feetOf(model))!);
  expect(near).toBeLessThan(0.75 * far);
});

describe('the switch', () => {
  let assets: Awaited<ReturnType<typeof assetsOf>>;
  beforeAll(async () => {
    vi.stubGlobal('window', new EventTarget());
    assets = await assetsOf(...FIGHTERS);
  });
  const castOf = (ownClips: boolean, footwork = false) => {
    const cast = new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings);
    return Object.assign(cast, { ownClips, footwork });
  };
  const named = (clips: readonly AnimationClip[], name: string) => clips.find((clip) => clip.name === name);

  it('while it is shut has both do these nine as the ronin does', () => {
    // Putting a cast together takes far longer than asking it.
    const [lent, theirs] = [new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings), castOf(true)];
    expect(lent.ownClips).toBe(flags.clips);
    lent.ownClips = false;
    for (const id of TWO) {
      const [old, own] = [lent.clips(id), theirs.clips(id)];
      // How they stand and go between their moves goes by the same switch, and nobody else does it in their place.
      const both = own.filter(({ name }) => !CALM.includes(name));
      expect(own.length - both.length, id).toBe(CALM.length);
      expect(old.map(({ name }) => name).sort(), id).toEqual(both.map(({ name }) => name).sort());
      for (const { name } of both) {
        expect(named(own, name), `${id} ${name}`).toBe(named(assets.clips(id), name));
        expect(named(old, name), `${id} ${name}`).toBe(named(assets.clips(BORROWED.includes(name) ? 'ronin' : id), name));
      }
      // Whatever the ronin moves in them, they have too.
      const played = lent.moving(id, lent.pattern(id).shape.bones().model);
      for (const name of BORROWED) expect(named(played, name)!.tracks.length, `${id} ${name}`).toBeGreaterThan(20);
    }
    expect(theirs.clips('ronin')).toEqual(assets.clips('ronin'));
  });

  const poseOf = (calling: 'fist' | 'seal', more: Partial<Pose> = {}) =>
    ({ id: 'p', kind: 'ronin', calling, x: 0, z: 0, hp: 100, max: 100, face: 0, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0, ...more }) as Pose;
  const ways = [true, false].flatMap((own) => [true, false].map((footwork) => ({ own, footwork })));

  it.each(ways)('gives her the brush back after her fall (oneself $own, footwork $footwork)', ({ own, footwork }) => {
    const actor = new WorldActor(castOf(true, footwork), poseOf('seal'), own);
    const root = new Group();
    root.add(actor.body.model);
    const brush = actor.body.model.getObjectByName('brush')!;
    const show = (a: Pose, ticks: number, from: number) => {
      for (let i = 0; i < ticks; i++) actor.pose(a, 1 / FPS, from + i, 0, 0, 0, 4);
      root.updateMatrixWorld(true);
      return brush.getWorldPosition(new Vector3()).distanceTo(actor.body.part('hand_R').getWorldPosition(new Vector3()));
    };
    expect(show(poseOf('seal'), 20, 1)).toBeLessThan(1e-3);
    expect(show(poseOf('seal', { anim: 'death', hp: 0, until: 21 + 84 }), 90, 21)).toBeGreaterThan(0.1);
    expect(show(poseOf('seal'), 30, 120)).toBeLessThan(1e-3);
  });

  it.each(ways)('lets nobody fall slower because he lies there for long (oneself $own, footwork $footwork)', ({ own, footwork }) => {
    for (const calling of ['fist', 'seal'] as const) {
      const actor = new WorldActor(castOf(true, footwork), poseOf(calling), own);
      const root = new Group();
      root.add(actor.body.model);
      for (let tick = 1; tick <= 20; tick++) actor.pose(poseOf(calling), 1 / FPS, tick, 0, 0, 0, 4);
      const chest = () => {
        root.updateMatrixWorld(true);
        return actor.body.part('chest').getWorldPosition(new Vector3()).y;
      };
      const stood = chest();
      for (let i = 0; i < 84; i++) actor.pose(poseOf(calling, { anim: 'death', hp: 0, until: 21 + 480 }), 1 / FPS, 21 + i, 0, 0, 0, 4);
      const lies = chest();
      expect(lies, calling).toBeLessThan(0.45 * stood);
      for (let i = 84; i < 300; i++) actor.pose(poseOf(calling, { anim: 'death', hp: 0, until: 21 + 480 }), 1 / FPS, 21 + i, 0, 0, 0, 4);
      expect(Math.abs(chest() - lies), calling).toBeLessThan(0.02);
    }
  });

  it('keeps her legs in her robe when she falls', () => {
    const actor = new WorldActor(castOf(true), poseOf('seal'), false);
    const root = new Group();
    root.add(actor.body.model);
    const mesh = actor.body.mesh as SkinnedMesh;
    const dress = dressOf(mesh);
    expect(Math.min(dress.trousers.length, dress.faces.length)).toBeGreaterThan(300);
    for (let tick = 1; tick <= 20; tick++) actor.pose(poseOf('seal'), 1 / FPS, tick, 0, 0, 0, 4);
    const shown: number[] = [];
    for (let i = 0; i <= 84; i++) {
      actor.pose(poseOf('seal', { anim: 'death', hp: 0, until: 21 + 480 }), 1 / FPS, 21 + i, 0, 0, 0, 4);
      if (i % 4) continue;
      root.updateMatrixWorld(true);
      shown.push(shownBehind(mesh, dress));
    }
    // In the fall of the ronin it is a thirtieth of them.
    expect(Math.max(...shown)).toBeLessThan(0.02);
  });

  it.each(ways)('lets a greeting begin with itself and take its time (oneself $own, footwork $footwork)', ({ own, footwork }) => {
    const actor = new WorldActor(castOf(true, footwork), poseOf('fist'), own);
    const root = new Group();
    root.add(actor.body.model);
    const apart = () => {
      root.updateMatrixWorld(true);
      return actor.body.part('hand_L').getWorldPosition(new Vector3()).distanceTo(actor.body.part('hand_R').getWorldPosition(new Vector3()));
    };
    // However long he has stood there.
    for (let tick = 1; tick <= 137; tick++) actor.pose(poseOf('fist'), 1 / FPS, tick, 0, 0, 0, 4);
    const greeting = poseOf('fist', { anim: greetingClip, until: 138 + greetingTicks });
    const ways: number[] = [];
    for (let i = 0; i < greetingTicks; i++) {
      actor.pose(greeting, 1 / FPS, 138 + i, 0, 0, 0, 4);
      ways.push(apart());
    }
    // Fist in palm, wrist by wrist, and at the end of the bow they have let go.
    for (const frame of [40, 60, 72]) expect(ways[frame], 'frame ' + frame).toBeLessThan(0.15);
    expect(ways[greetingTicks - 1]).toBeGreaterThan(0.3);
  });
});

it('drops the brush before she falls herself, flat on the ground', async () => {
  const rig = await rigOf('transu');
  const seen: { hair: number; end: number; hips: number }[] = [];
  const brush = rig.part('brush');
  const [base, tip] = [rig.part('socket_blade_base').position, rig.part('socket_blade_tip').position];
  // Both sockets stay with the hand. Seen from there the shaft goes on in the other direction.
  const ends = [tip.clone(), base.clone().addScaledVector(tip.clone().sub(base).normalize(), -0.8)];
  played(rig, 'death', () => {
    const [hair, end] = ends.map((p) => brush.localToWorld(p.clone()).y);
    seen.push({ hair, end, hips: placeOf(rig, 'hips').y });
  });
  const lies = seen.findIndex(({ hair, end }) => hair < 0.12 && end < 0.12);
  expect(lies).toBeGreaterThan(7);
  expect(lies).toBeLessThan(seen.findIndex(({ hips }) => hips < 0.55));
  const { hair, end } = seen.at(-1)!;
  for (const y of [hair, end]) expect(Math.abs(y - 0.03)).toBeLessThan(0.03);
});
