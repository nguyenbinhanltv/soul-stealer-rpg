/** How the three of them stand, walk, sprint, turn, fall and get up: the clips as they ship, and what chooses among them. */
import { AnimationMixer, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
// @ts-expect-error The scripts that make the clips are plain JavaScript.
import { TURN } from '../scripts/ronin/bearing.mjs';
import { Bearing, CALM, ROUND, type Scene } from '../src/render/actors/bearing';
import { BEARING } from '../src/render/actors/manners';
import { feetOf, strideOf } from '../src/render/actors/stride';
import { downs } from '../src/world/moves';
import { FIGHTERS, FIGURES, learnedRigOf, Slides, solesOf, type Fighter, type Rig } from './figures';

const FPS = 60;
const DEGREES = 180 / Math.PI;
/** Frames of each, as the plan has them (docs/plan-tong.md 5.7). */
const FRAMES = { stance: 96, walk: 60, sprint: 30, turn_l: 20, turn_r: 20, fall: downs.fall.total, get_up: downs.get_up.total, stagger: downs.stagger.total } as const;
const LOOPS = ['stance', 'walk', 'sprint'];
/** The six have their arms led round their own bodies clip by clip, which may set a hand down a little elsewhere. The game goes from one clip to the next in a tenth of a second. */
const meets = (id: Fighter, exact: number, led: number) => ((FIGHTERS as readonly string[]).includes(id) ? exact : led);
const JOINTS = ['head', 'hips', 'hand_L', 'hand_R', 'foot_L', 'foot_R'];

/** Where a spot of a sole is. */
const spotOf = (spot: ReturnType<typeof solesOf>[number][number]) => spot.reduce((sum, { at, bone, weight }) => sum.addScaledVector(at.clone().applyMatrix4(bone.matrixWorld), weight), new Vector3());
const placeOf = ({ part }: Rig, bone: string) => part(bone).getWorldPosition(new Vector3());
const placesOf = (rig: Rig) => JOINTS.map((bone) => placeOf(rig, bone));

/** Shows every frame of a clip, a loop twice over, turned round as the game turns him. */
function played({ clips, model }: Rig, name: string, look: (frame: number) => void) {
  const clip = clips.find((one) => one.name === name)!;
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(clip).play();
  const last = Math.round(clip.duration * FPS);
  const way = name === 'turn_l' ? 1 : name === 'turn_r' ? -1 : 0;
  for (let frame = 0; frame <= (LOOPS.includes(name) ? 2 * last : last); frame++) {
    action.time = frame > last ? (frame - last) / FPS : Math.min(clip.duration, frame / FPS);
    mixer.update(0);
    const t = Math.min(1, Math.max(0, (frame / FPS / ROUND.seconds - ROUND.from) / (ROUND.to - ROUND.from)));
    model.rotation.y = (way * Math.PI * t * t * (3 - 2 * t)) / 2;
    model.updateMatrixWorld(true);
    look(frame);
  }
  mixer.stopAllAction();
  model.rotation.y = 0;
  return last;
}
async function frameOf(id: Fighter, name: string, at: number) {
  const rig = await learnedRigOf(id);
  let found: Vector3[] = [];
  const last = played(rig, name, (frame) => frame === at && (found = placesOf(rig)));
  if (at < 0) played(rig, name, (frame) => frame === last && (found = placesOf(rig)));
  return found;
}
const apart = (a: Vector3[], b: Vector3[]) => Math.max(...a.map((p, i) => p.distanceTo(b[i])));

describe.each([...FIGHTERS, ...FIGURES])('%s', (id) => {
  it('has all eight, as long as the rules take them to be', async () => {
    const { clips } = await learnedRigOf(id);
    for (const name of BEARING) expect(clips.find((clip) => clip.name === name)!.duration * FPS, name).toBeCloseTo(FRAMES[name], 1);
  });

  it('stands on the ground, and where he stands he does not slide', async () => {
    for (const name of BEARING) {
      const rig = await learnedRigOf(id);
      const soles = solesOf(rig.model);
      const slides = new Slides(soles);
      const heights: number[] = [];
      played(rig, name, () => {
        slides.look();
        heights.push(Math.min(...soles.flat().map((spot) => spotOf(spot).y)));
      });
      expect(Math.min(...heights), name + ' sinks').toBeGreaterThan(-0.01);
      if (['stance', 'walk', 'turn_l', 'turn_r', 'stagger'].includes(name)) expect(Math.max(...heights), name + ' floats').toBeLessThan(0.01);
      // A pace goes back under him as fast as he gets on, who falls does not stand, and a turn has its own test.
      if (['stance', 'stagger'].includes(name)) expect(Math.max(0, ...slides.all), name + ' slides').toBeLessThan(0.015);
    }
  });

  it('turns on the balls of his feet, and they stay where they are', async () => {
    for (const name of ['turn_l', 'turn_r']) {
      const rig = await learnedRigOf(id);
      const soles = solesOf(rig.model);
      const stood: (Vector3 | null)[] = [null, null];
      let most = 0;
      played(rig, name, () =>
        ['toes_L', 'toes_R'].forEach((ball, side) => {
          if (Math.min(...soles[side].map((spot) => spotOf(spot).y)) > 0.004) return void (stood[side] = null);
          const now = placeOf(rig, ball);
          const since = (stood[side] ??= now);
          most = Math.max(most, Math.hypot(now.x - since.x, now.z - since.z));
        }),
      );
      expect(most, name).toBeLessThan(0.02);
    }
  });

  it('goes round without a jump, in place and in speed', async () => {
    for (const name of LOOPS) {
      const rig = await learnedRigOf(id);
      const seen: Vector3[][] = [];
      const last = played(rig, name, () => seen.push(placesOf(rig)));
      expect(apart(seen[0], seen[last]), name).toBeLessThan(1e-3);
      // Where it begins again he changes his speed no more than he does on the way, but for a hair's breadth.
      const change = (frame: number) => Math.max(...JOINTS.map((_, i) => seen[frame + 1][i].clone().add(seen[frame - 1][i]).addScaledVector(seen[frame][i], -2).length()));
      const within = Array.from({ length: last - 2 }, (_, i) => change(i + 1));
      expect(change(last), name + ' changes its pace').toBeLessThan(Math.max(...within) + 1e-3);
    }
  });

  it('bends no joint further than it goes', async () => {
    const rig = await learnedRigOf(id);
    const line = (a: string, b: string) => placeOf(rig, b).sub(placeOf(rig, a));
    for (const name of BEARING)
      played(rig, name, (frame) => {
        for (const side of ['L', 'R']) {
          const [thigh, shin, foot, upper, lower, hand] = ['thigh_', 'shin_', 'foot_', 'upper_arm_', 'lower_arm_', 'hand_'].map((bone) => bone + side);
          expect(line(thigh, shin).angleTo(line(shin, foot)) * DEGREES, `${name} ${frame}, knee ${side}`).toBeLessThan(155);
          expect(line(upper, lower).angleTo(line(lower, hand)) * DEGREES, `${name} ${frame}, elbow ${side}`).toBeLessThan(140);
        }
      });
  });

  it('comes from where he stands, and gets back there', async () => {
    const rig = await learnedRigOf(id);
    const breath: Vector3[][] = [];
    played(rig, 'idle', () => breath.push(placesOf(rig)));
    // He breathes meanwhile, and nobody waits for that.
    const off = (places: Vector3[]) => Math.min(...breath.map((stands) => apart(places, stands)));
    for (const name of ['fall', 'stagger', 'turn_l', 'turn_r']) expect(off(await frameOf(id, name, 0)), name + ' begins').toBeLessThan(0.03);
    for (const name of ['get_up', 'stagger'] as const) expect(off(await frameOf(id, name, FRAMES[name])), name + ' ends').toBeLessThan(meets(id, 0.03, 0.04));
    // He gets up from exactly where he lies.
    expect(apart(await frameOf(id, 'get_up', 0), await frameOf(id, 'fall', FRAMES.fall))).toBeLessThan(meets(id, 0.01, 0.06));
  });

  it('is down when the rules say so, and up again when he may dash', async () => {
    const hips = async (name: string, frame: number) => (await frameOf(id, name, frame))[1].y;
    const stands = await hips('idle', 0);
    expect(await hips('fall', 8)).toBeGreaterThan(0.72 * stands);
    for (const frame of [downs.fall.touches, 25, downs.fall.total]) expect(await hips('fall', frame), 'frame ' + frame).toBeLessThan(0.56 * stands);
    for (const frame of [10, 16, 22]) expect(await hips('stagger', frame), 'frame ' + frame).toBeLessThan(0.75 * stands);
    expect(await hips('get_up', 36)).toBeGreaterThan(0.9 * stands);
  });
});

it('covers the ground at the pace of the clip', async () => {
  const strides = async (name: string) =>
    Promise.all(
      FIGHTERS.map(async (id) => {
        const { clips, model } = await learnedRigOf(id);
        return strideOf(model, clips.find((clip) => clip.name === name)!, feetOf(model));
      }),
    );
  const [walk, run, sprint] = [await strides('walk'), await strides('run'), await strides('sprint')];
  // At the speed of everybody, 6.4 metres a second, a sprint goes round in its half second.
  for (const way of sprint) expect(way).toBeGreaterThan(2.7);
  sprint.forEach((way, i) => expect(way, FIGHTERS[i]).toBeLessThan(1.15 * run[i]));
  for (const way of walk) expect(way).toBeGreaterThan(0.9);
  for (const way of walk) expect(way).toBeLessThan(1.6);
  // She takes the smaller steps.
  expect(walk[2]).toBeLessThan(0.85 * walk[0]);
});

it('leans into a sprint, and she less than the other two', async () => {
  const lean = async (id: Fighter, name: string) => {
    const rig = await learnedRigOf(id);
    const all: number[] = [];
    played(rig, name, () => {
      const trunk = placeOf(rig, 'neck').sub(placeOf(rig, 'hips'));
      all.push(Math.atan2(trunk.z, trunk.y) * DEGREES);
    });
    return all.reduce((sum, one) => sum + one, 0) / all.length;
  };
  const [ronin, vophu, transu] = await Promise.all(FIGHTERS.map((id) => lean(id, 'sprint')));
  for (const angle of [ronin, vophu]) expect(Math.abs(angle - 30)).toBeLessThan(2);
  expect(Math.abs(transu - 17)).toBeLessThan(2);
  expect(ronin).toBeGreaterThan(await lean('ronin', 'run'));
});

it('has none of them do it like another', async () => {
  const film = async (id: Fighter, name: string) => {
    const rig = await learnedRigOf(id);
    const seen: Vector3[][] = [];
    played(rig, name, () => seen.push(placesOf(rig)));
    return seen;
  };
  for (const name of BEARING) {
    const [a, b, c] = await Promise.all(FIGHTERS.map((id) => film(id, name)));
    const most = (one: Vector3[][], other: Vector3[][]) => Math.max(...one.map((row, i) => apart(row, other[i])));
    expect(Math.min(most(a, b), most(a, c)), name).toBeGreaterThan(0.2);
    // The other two both hold their hands before them while they turn: there it is the height and the feet that tell them apart.
    expect(most(b, c), name).toBeGreaterThan(name.startsWith('turn') ? 0.15 : 0.25);
  }
});

describe('what he shows between his moves', () => {
  const calm: Scene = { busy: false, fights: false, foe: Infinity, speed: 0 };
  const dt = 1 / FPS;
  const make = () => new Bearing({ turns: true, sprints: true });
  const go = (bearing: Bearing, seconds: number, scene: Partial<Scene>) => {
    for (let t = 0; t < seconds - 1e-6; t += dt) bearing.update(dt, { ...calm, ...scene });
    return bearing;
  };

  it('stands ready while somebody is near, and for three seconds after a blow, but not where nobody can harm him', () => {
    expect(go(make(), 1, {}).clip).toBe('idle');
    expect(go(make(), 1, { foe: 11 }).clip).toBe('stance');
    expect(go(make(), 1, { foe: 13 }).clip).toBe('idle');
    expect(go(make(), 1, { foe: 3, safe: true }).clip).toBe('idle');
    const struck = go(make(), 0.4, { busy: true, fights: true });
    expect(go(struck, 2.9, {}).clip).toBe('stance');
    expect(go(struck, 0.2, {}).clip).toBe('idle');
    // A dash alone is no fight.
    expect(go(go(make(), 0.3, { busy: true }), 0.1, {}).clip).toBe('idle');
  });

  it('walks when he is slow, and not in the moment in which he starts or stops', () => {
    expect(go(make(), 0.1, { speed: 2 }).gait).toBe('run');
    expect(go(make(), 0.3, { speed: 2 }).gait).toBe('walk');
    // His own stick is known at once.
    expect(go(make(), 0.05, { speed: 2, stick: 0.3 }).gait).toBe('walk');
    expect(go(make(), 0.1, { speed: 2, stick: 1 }).gait).toBe('run');
    const bearing = go(make(), 0.3, { speed: 2 });
    // Between the two speeds he goes on as he was.
    expect(go(bearing, 0.3, { speed: 3.2 }).gait).toBe('walk');
    expect(go(bearing, 0.12, { speed: 6.4 }).gait).toBe('run');
    expect(go(bearing, 0.3, { speed: 3.2 }).gait).toBe('run');
    expect(go(go(make(), 0.3, { speed: 2, stick: 0.3 }), dt, { speed: 6.4, stick: 1 }).gait).toBe('run');
  });

  it('sprints after a second and a half without a break, far from any foe', () => {
    const bearing = go(make(), 1.4, { speed: 6.4 });
    expect(bearing.gait).toBe('run');
    expect(go(bearing, 0.2, { speed: 6.4 }).gait).toBe('sprint');
    expect(go(bearing, dt, { speed: 6.4, foe: 9 }).gait).toBe('run');
    expect(go(make(), 4, { speed: 6.4, safe: true }).gait).toBe('run');
    expect(go(make(), 4, { speed: 6.4, foe: 9 }).gait).toBe('run');
    // Nor with the stick half way, however long.
    expect(go(make(), 4, { speed: 3.8, stick: 0.6 }).gait).toBe('run');
    const stopped = go(go(make(), 2, { speed: 6.4 }), 0.15, {});
    expect(go(stopped, 1, { speed: 6.4 }).gait).toBe('run');
    const tower = new Bearing({ turns: true, sprints: false });
    expect(go(tower, 4, { speed: 6.4 }).gait).toBe('run');
  });

  it('does not mind that a word of the region holds or shoves him for a picture', () => {
    const jolted = (jolt: number, scene: Partial<Scene>, seconds = 3) => {
      const bearing = make();
      const seen: string[] = [];
      for (let i = 0; i < seconds * FPS; i++) {
        // What he is held back by he makes up for in the next picture, and the other way round.
        const speed = scene.speed ?? 0;
        bearing.update(dt, { ...calm, ...scene, speed: i % 4 === 2 ? jolt : i % 4 === 3 ? Math.max(0, 2 * speed - jolt) : speed });
        if (bearing.gait !== seen.at(-1)) seen.push(bearing.gait);
      }
      return { bearing, seen };
    };
    for (const jolt of [0, 6]) {
      expect(jolted(jolt, { speed: 1, stick: 0.16 }).seen).toEqual(['walk']);
      expect(jolted(jolt, { speed: 2 }).seen.slice(-1)).toEqual(['walk']);
    }
    for (const stick of [1, undefined]) expect(jolted(0, { speed: 6.4, stick }).seen).toEqual(['run', 'sprint']);
    // Nor does he break off a turn for it when he has let go of the stick.
    const { bearing } = jolted(2, { stick: 0 }, 1);
    let facing = 0;
    for (let i = 0; i < 20; i++) {
      bearing.update(dt, { ...calm, stick: 0, speed: i % 4 ? 0 : 2 });
      facing = bearing.face(dt, facing, 2);
      if (i < 19) expect(bearing.clip, 'picture ' + i).toBe('turn_l');
    }
    expect(facing).toBeCloseTo(2, 3);
  });

  it('turns on the spot beyond sixty degrees, in twenty frames, and is there at the end', () => {
    for (const wanted of [1.2, -1.2, 3]) {
      const bearing = make();
      const ways: number[] = [];
      let facing = 0;
      const clips = new Set<string>();
      for (let i = 0; i < 22; i++) {
        bearing.update(dt, calm);
        facing = bearing.face(dt, facing, wanted);
        ways.push(facing);
        clips.add(bearing.clip);
        expect(bearing.begins, 'picture ' + i).toBe(i === 0);
      }
      expect([...clips].sort()).toEqual(wanted > 0 ? ['idle', 'turn_l'] : ['idle', 'turn_r']);
      // His head goes first: his body has hardly moved in three frames.
      expect(Math.abs(ways[2])).toBeLessThan(0.01);
      expect(ways[19]).toBeCloseTo(wanted, 3);
    }
    const bearing = make();
    bearing.update(dt, calm);
    const small = bearing.face(dt, 0, 0.9);
    expect(bearing.clip).toBe('idle');
    expect(small).toBeCloseTo(0.9 * (1 - Math.exp(-24 * dt)), 6);
  });

  it('gives up a turn as soon as there is something else to do', () => {
    const bearing = make();
    bearing.update(dt, calm);
    const facing = bearing.face(dt, 0, 2);
    bearing.update(dt, { ...calm, busy: true, fights: true });
    expect(bearing.face(dt, facing, 2) - facing).toBeCloseTo((2 - facing) * (1 - Math.exp(-24 * dt)), 6);
    expect(bearing.clip).toBe('stance');
    bearing.update(dt, { ...calm, speed: 6.4 });
    expect(bearing.gait).toBe('run');
  });
});

it('turns him in the game as the clip expects it', () => {
  expect(ROUND.seconds * FPS).toBeCloseTo(TURN.frames);
  expect([ROUND.from, ROUND.to].map((share) => share * TURN.frames)).toEqual(TURN.hips);
  expect(CALM).toHaveLength(5);
});
