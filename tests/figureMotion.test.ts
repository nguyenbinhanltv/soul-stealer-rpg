/** How the skeletons of all fighters are moved: the ronin of the tower as ever, and everybody else by the same means. */
import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { boneOf } from '../src/render/actors/clips';
import { FigureMotion, kitOf, type Act } from '../src/render/actors/figureMotion';
import { BEARING, CORE, manners, tower, type Manner, type State } from '../src/render/actors/manners';
import { Motion } from '../src/render/actors/motion';
import { RoninMotion } from '../src/render/actors/roninMotion';
import { FIGHTERS, learnedRigOf, poses, rigOf, type Rig } from './figures';

const contract = JSON.parse(readFileSync('scripts/assets/contract.json', 'utf8'));
const still: Act = { clip: 'idle', legs: null, progress: 0, duration: 0.4, steady: true, again: false, vx: 0, vz: 0, gait: 'run', gaze: 0 };
const moved = ({ clips, model, part }: Rig, manner: Manner) => new FigureMotion({ model, part }, kitOf(model, clips, manner));

/** The widest angle between two poses of an arm, in radians. */
const ARM = ['upper_arm_R', 'lower_arm_R', 'hand_R'];
const arm = ({ part }: Rig) => ARM.map((name) => part(name).quaternion.clone());
const apart = (a: Quaternion[], b: Quaternion[]) => Math.max(...a.map((q, i) => q.angleTo(b[i])));

it('moves the ronin of the tower as it always did', async () => {
  // Recorded from RoninMotion before anybody else was moved like him.
  const recorded: number[][] = JSON.parse(readFileSync('tests/fixtures/ronin-poses.json', 'utf8'));
  const rig = await rigOf('ronin');
  const now = poses(new RoninMotion(rig, rig.clips), rig);
  expect(now).toHaveLength(recorded.length);
  const off = now.map((row, i) => Math.max(...row.map((n, k) => Math.abs(n - recorded[i][k]))));
  // In tenths of a millimetre, of which rounding may be one.
  expect(Math.max(...off)).toBeLessThanOrEqual(1);
});

/** What one of them has besides, and the other two do not. */
const OWN: Partial<Record<(typeof FIGHTERS)[number], string[]>> = { transu: ['brush'] };

describe('the bones that all fighters share', () => {
  it('belong to the legs or to the torso, each of them once', () => {
    for (const id of FIGHTERS) expect([...CORE.legs, ...CORE.torso, ...(OWN[id] ?? [])].sort(), id).toEqual([...contract[id].bones].sort());
  });

  it('are moved by one layer, with whatever hangs on them', async () => {
    for (const id of FIGHTERS) {
      const { clips, model } = await rigOf(id);
      const { layers, waist } = kitOf(model, clips, manners[id], clips);
      const [legs, torso] = layers.map((layer) => new Set(layer.flatMap(({ tracks }) => tracks.map(boneOf))));
      expect([...legs].filter((bone) => torso.has(bone)), id).toEqual([]);
      expect(new Set([...legs, ...torso]), id).toEqual(new Set(clips.flatMap(({ tracks }) => tracks.map(boneOf))));
      expect(waist).toBe('spine');
      // Hems and hakama go with the legs, fingers with the hand.
      expect(CORE.torso.some((bone) => legs.has(bone)), id).toBe(false);
      expect(CORE.legs.some((bone) => torso.has(bone)), id).toBe(false);
      // The brush goes with the hand that holds it.
      expect(OWN[id]?.filter((bone) => legs.has(bone) || !torso.has(bone)) ?? [], id).toEqual([]);
    }
  });
});

it('shows something else for these until their clips have come', async () => {
  const borrowed: Record<string, string[]> = {};
  for (const id of FIGHTERS) {
    const figure = moved(await rigOf(id), manners[id]);
    const states = Object.keys(manners[id].states) as State[];
    expect(states, id).toEqual(expect.arrayContaining([...BEARING]));
    for (const state of states) expect(figure.has(figure.shown(state)), id + ' ' + state).toBe(true);
    borrowed[id] = states.filter((state) => !figure.has(state)).map((state) => state + ' as ' + figure.shown(state));
    // What nobody has heard of does no harm.
    expect(figure.shown('somersault')).toBe('idle');
  }
  const coming = ['stance as idle', 'walk as run', 'sprint as run', 'turn_l as idle', 'turn_r as idle', 'fall as hurt', 'get_up as idle', 'stagger as hurt'];
  const fists = ['ward as guard', 'ward_hold as guard', 'ward_out as thrust', 'quake as slash_3', 'chain_thrust as thrust', 'chain_push as thrust', 'chain_whirl as whirl'];
  const seals = ['shift as dash', 'grand as cast', 'unseal as cast'];
  expect(borrowed).toEqual({ ronin: [...coming, 'rush as thrust', 'inscribe as cast', ...fists, ...seals], vophu: [], transu: [] });
  const learned = moved(await learnedRigOf('ronin'), manners.ronin);
  for (const state of BEARING) expect(learned.shown(state)).toBe(state);
});

it('learns more clips while he is moving, and nothing of it is seen until he shows one of them', async () => {
  const [plain, late, learned] = [await rigOf('ronin'), await rigOf('ronin'), await learnedRigOf('ronin')];
  const [one, other] = [moved(plain, tower), moved(late, tower)];
  const run: Act = { ...still, clip: 'run', vz: 6.4 };
  for (let i = 0; i < 60; i++) {
    if (i === 30) other.learn(kitOf(learned.model, learned.clips, tower));
    for (const figure of [one, other]) figure.update(1 / 60, run, 0, 6.4 / 60);
    if (i !== 30) expect(apart(arm(plain), arm(late)), 'picture ' + i).toBeLessThan(1e-4);
  }
  for (let i = 0; i < 40; i++) other.update(1 / 60, { ...still, clip: 'stance' }, 0, 0);
  for (let i = 0; i < 40; i++) one.update(1 / 60, still, 0, 0);
  expect(apart(arm(plain), arm(late))).toBeGreaterThan(0.3);
});

it('takes as long over a change as the pair of states asks for', async () => {
  const rush: Manner = { ...tower, states: { ...tower.states, idle: { fade: 0.1, after: { run: 0.6 }, by: 'time' } } };
  const settled = async (manner: Manner, from: State) => {
    const [rig, goal] = [await rigOf('ronin'), await rigOf('ronin')];
    const [figure, idle] = [moved(rig, manner), moved(goal, manner)];
    for (let i = 0; i < 30; i++) figure.update(1 / 60, { ...still, clip: from, progress: i / 30 }, 0, 0);
    for (let i = 0; i < 30; i++) idle.update(1 / 60, still, 0, 0);
    for (let i = 0; i < 15; i++) for (const one of [figure, idle]) one.update(1 / 60, still, 0, 0);
    return apart(arm(rig), arm(goal));
  };
  expect(await settled(rush, 'cast')).toBeLessThan(1e-3);
  expect(await settled(rush, 'run')).toBeGreaterThan(0.1);
});

it('never changes a pose in fewer pictures than it should', async () => {
  const change = async (pictures: number) => {
    const rig = await rigOf('ronin');
    const figure = moved(rig, { ...tower, pictures });
    for (let i = 0; i < 20; i++) figure.update(1 / 15, { ...still, clip: 'run' }, 0, 0);
    const before = arm(rig);
    figure.update(1 / 15, { ...still, clip: 'slash_1', progress: 0.3 }, 0, 0);
    return apart(before, arm(rig));
  };
  expect(await change(3)).toBeLessThan(0.6 * (await change(0)));
});

describe('somebody who falls', () => {
  /** He stands for a moment and then falls dead, and somebody by his side does something else. */
  const falls = async (id: 'ronin' | 'vophu' | 'transu', grounded: boolean, clip: State, look: (a: Rig, b: Rig) => void) => {
    const [a, b] = [await rigOf(id), await rigOf(id)];
    const [one, other] = [new FigureMotion(a, kitOf(a.model, a.clips, manners[id]), true), new FigureMotion(b, kitOf(b.model, b.clips, manners[id]), grounded)];
    const ground = new Vector3();
    const seconds = one.secondsOf('death');
    const both = (first: Act, second: Act) => {
      one.update(1 / 60, first, 0, 0, ground);
      other.update(1 / 60, second, 0, 0, ground);
    };
    for (let i = 0; i < 30; i++) both(still, still);
    for (let i = 0; i < seconds * 60 + 20; i++) {
      const death: Act = { ...still, clip: 'death', progress: Math.min(1, i / 60 / seconds), duration: seconds };
      both(death, { ...death, clip });
      if (clip === 'death') look(a, b);
    }
    if (clip === 'death') return;
    both(still, still);
    look(a, b);
  };
  const off = (a: Rig, b: Rig, bone: string) => {
    for (const { model } of [a, b]) model.updateMatrixWorld(true);
    return a.part(bone).getWorldPosition(new Vector3()).distanceTo(b.part(bone).getWorldPosition(new Vector3()));
  };

  it('is let go by the ground, and does not step out of his fall', async () => {
    for (const id of FIGHTERS) {
      let most = 0;
      await falls(id, false, 'death', (a, b) => (most = Math.max(most, ...['foot_L', 'foot_R', 'toes_L', 'toes_R'].map((bone) => off(a, b, bone)))));
      expect(most, id).toBeLessThan(0.03);
    }
  });

  it('is back on his feet in the first picture of his new life', async () => {
    for (const id of FIGHTERS) await falls(id, true, 'idle', (a, b) => ['head', 'hand_R', 'foot_L', 'foot_R'].forEach((bone) => expect(off(a, b, bone), `${bone} of ${id}`).toBeLessThan(0.02)));
  });
});

describe('a part of a clip', () => {
  const at = async (progress: number, part?: readonly [number, number]) => {
    const rig = await rigOf('ronin');
    const figure = moved(rig, manners.ronin);
    figure.update(1 / 60, { ...still, clip: 'cast', progress, part }, 0, 0);
    return arm(rig);
  };

  it('begins with its first frame and ends with its last', async () => {
    const { clips } = await rigOf('ronin');
    const frames = clips.find(({ name }) => name === 'cast')!.duration * 60;
    for (const [u, frame] of [[0, 10], [0.5, 15], [1, 20]]) expect(apart(await at(u, [10, 20]), await at(frame / frames)), 'at ' + u).toBeLessThan(1e-3);
  });

  it('shows nothing of the rest, whatever the clock says', async () => {
    const rig = await rigOf('ronin');
    const motion = new Motion(rig.model, [rig.clips]);
    const pose = (time: number) => {
      motion.play('cast', 0, 0, 1, { from: 0.1, to: 0.2 });
      motion.seek(time);
      motion.update(1 / 60);
      return arm(rig);
    };
    expect(apart(pose(0), pose(0.1))).toBeLessThan(1e-6);
    expect(apart(pose(0.4), pose(0.2))).toBeLessThan(1e-6);
    expect(apart(pose(0.1), pose(0.2))).toBeGreaterThan(0.1);
  });

  it('is not left behind while the pose before it gives way', async () => {
    // The hand goes straight to where it is stretched out, and never draws back first as the whole clip does.
    const rig = await rigOf('ronin');
    const figure = moved(rig, manners.ronin);
    const goal = await at(1, [10, 10.001]);
    for (let i = 0; i < 20; i++) figure.update(1 / 60, still, 0, 0);
    let before = apart(arm(rig), goal);
    for (let i = 0; i < 5; i++) {
      figure.update(1 / 60, { ...still, clip: 'cast', part: [10, 10.001], progress: i / 18, duration: 0.3 }, 0, 0);
      const now = apart(arm(rig), goal);
      expect(now).toBeLessThanOrEqual(before + 1e-6);
      before = now;
    }
    expect(before).toBeLessThan(0.02);
  });
});

it('lets the legs run under what only the torso does, and turns them where he goes', async () => {
  const rig = await rigOf('vophu');
  const figure = moved(rig, manners.vophu);
  const thigh = rig.part('thigh_L');
  const swings = (act: Partial<Act>) => {
    const seen: number[] = [];
    const [vx, vz] = [act.vx ?? 0, act.vz ?? 0];
    for (let i = 0; i < 60; i++) {
      figure.update(1 / 60, { ...still, ...act, progress: (i % 24) / 24, again: i % 24 === 0 }, 0, Math.hypot(vx, vz) / 60);
      if (i > 20) seen.push(thigh.quaternion.angleTo(rest));
    }
    return Math.max(...seen) - Math.min(...seen);
  };
  const rest = thigh.quaternion.clone();
  expect(swings({ clip: 'slash_1', vz: 5 })).toBeGreaterThan(0.5);
  // Someone who hangs in the air swings a sword with his legs still.
  expect(swings({ clip: 'slash_1', aloft: true })).toBeLessThan(0.1);
  const hips = () => {
    const [x, , z] = [rig.part('thigh_L').getWorldPosition(rig.model.position.clone()), 0, rig.part('thigh_R').getWorldPosition(rig.model.position.clone())];
    return Math.atan2(z.z - x.z, x.x - z.x);
  };
  swings({ clip: 'slash_1', vx: 3, vz: 3 });
  rig.model.updateMatrixWorld(true);
  const aside = hips();
  swings({ clip: 'slash_1', vz: 4 });
  rig.model.updateMatrixWorld(true);
  expect(Math.abs(aside - hips())).toBeGreaterThan(0.4);
});
