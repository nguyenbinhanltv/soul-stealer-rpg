import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, type Frame, type Input, type Pose } from '../../src/world/protocol';
import { distance, origin, pt, stones, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { encodeFrame, decodeFrame } from '../../src/world/wire';
import { Zone } from '../../src/world/zone';

// One input every three ticks, a snapshot every four, three ticks each way.
// Keep server and client clocks separate, including when the release is in flight.
function run(preview: boolean, phase: number, start = origin, axes: (i: number) => Point = () => pt(1, 0)) {
  const zone = new Zone('shore', 'stop', preview);
  const p = zone.join('me', freshHero('Lam'), start);
  p.auto = false;
  p.latency = 3;
  const interest = new Interest(), motion = new LocalMotion();
  const commands = new Map<number, { seq: number; input: Input }>();
  const frames = new Map<number, { f: Frame; pose: Pose }>();
  let seq = 0, ack = 0, f = interest.frame(zone, p, 0), pose: Pose = { ...p };
  motion.receive(f, pose, 1000);
  const trail: Point[] = [];
  for (let i = 1; i <= 144; i++) {
    const cmd = commands.get(i);
    if (cmd) {
      p.input = { ...cmd.input };
      p.lastInput = zone.t;
      ack = cmd.seq;
    }
    zone.step();
    if (i % 4 === phase) {
      const bytes = encodeFrame(interest.frame(zone, p, ack));
      if (typeof bytes === 'string') throw Error('Expected a binary frame');
      frames.set(i + 3, { f: decodeFrame(bytes), pose: { ...p } });
    }
    const now = 1000 + (1000 * i) / HZ;
    const arrived = frames.get(i);
    if (arrived) {
      ({ f, pose } = arrived);
      motion.receive(f, pose, now);
    }
    const axis = i >= 12 && i < 72 ? axes(i) : pt(0, 0);
    if (i % 3 === 0) {
      const input = { ...axis, keys: 0 };
      commands.set(i + 3, { seq: ++seq, input });
      motion.press(seq, input, now, f, pose, []);
    }
    motion.advance(1 / HZ, now, axis, f, pose);
    if (i >= 71) trail.push({ ...motion.position });
  }
  const slide = Math.max(...trail.map(pt => distance(pt, trail[0])));
  expect(distance(trail.at(-1)!, p)).toBeLessThan(0.01);
  return { slide, trail, p };
}

it.each([0, 1, 2, 3])('stops before the same lane as the server at 100 ms RTT, frame phase %i', phase => {
  const old = run(false, phase), current = run(true, phase);
  expect(old.slide).toBeGreaterThan(0.15);
  expect(distance(current.p, old.p)).toBe(0);
  expect(current.slide).toBeLessThanOrEqual(0.15);
  const lane: Pose = { ...current.p, kind: 'gate', x: current.p.x + 1.55, z: current.p.z - 2 };
  expect(current.trail.some(at => threatened(lane, at, true))).toBe(false);
});

it('replays a turn and respects the same stone boundary as the region', () => {
  const turn = run(true, 2, origin, i => i < 42 ? pt(1, 0) : pt(0, -1));
  expect(turn.slide).toBeLessThanOrEqual(0.15);
  const rock = stones[0];
  const stop = run(true, 1, pt(rock.x - 6, rock.z));
  expect(stop.trail.every(at => distance(at, rock) >= 2.099)).toBe(true);
  expect(stop.slide).toBeLessThanOrEqual(0.15);
});

it('reports only ticks already consumed on a manual preview walk', () => {
  for (const enabled of [true, false]) {
    const z = new Zone('shore', 'ack', enabled);
    const p = z.join('a', freshHero('An'));
    const frames = new Interest();
    expect(frames.frame(z, p, 0)).not.toHaveProperty('walkAge');
    p.input = { x: 1, z: 0, keys: 0 };
    p.lastInput = z.t;
    for (let n = 1; n <= 4; n++) {
      z.step();
      const f = frames.frame(z, p, 8);
      if (enabled) expect(f.walkAge).toBe(n);
      else expect(f).not.toHaveProperty('walkAge');
    }
    p.input = { x: 0, z: 0, keys: 0 };
    p.lastInput = z.t;
    z.step();
    expect(frames.frame(z, p, 9)).not.toHaveProperty('walkAge');
  }
});


it('uses the local walking position only while a manual step still needs confirmation', () => {
  const z = new Zone('shore', 'steps', true);
  const p = z.join('a', freshHero('An'));
  z.step();
  const f = new Interest().frame(z, p, 0);
  const motion = new LocalMotion();
  const walk = { x: 1, z: 0, keys: 0 };
  motion.receive(f, p, 1000);
  expect(motion.steering).toBe(false);
  motion.press(1, walk, 1010, f, p, []);
  motion.advance(0.01, 1020, walk, f, p);
  expect(motion.steering).toBe(true);
  motion.press(2, { ...walk, x: 0 }, 1030, f, p, []);
  expect(motion.steering).toBe(true);
  motion.receive({ ...f, ack: 2 }, p, 1060);
  expect(motion.steering).toBe(false);
  for (const stopped of [{ riding: true }, { held: true }, { areaPreview: undefined }]) {
    motion.press(3, walk, 1070, f, p, []);
    motion.advance(0.01, 1080, walk, { ...f, ...stopped }, p);
    expect(motion.steering).toBe(false);
  }
});

it('does not reuse a previous walk after losing focus, a scene reset or a rejected send', () => {
  const z = new Zone('shore', 'stale', true);
  const p = z.join('a', freshHero('An'));
  z.step();
  const f = new Interest().frame(z, p, 0);
  const motion = new LocalMotion();
  const dir = { x: 1, z: 0, keys: 0 };
  for (const reason of ['focus', 'scene', 'send', 'stale']) {
    motion.reset();
    motion.receive(f, p, 1000);
    motion.press(1, dir, 1001, f, p, []);
    motion.advance(0.05, 1050, dir, f, p);
    expect(motion.position.x).toBeGreaterThan(p.x);
    if (reason === 'focus') motion.stopWalking();
    if (reason === 'scene') motion.reset();
    if (reason === 'send') motion.press(0, dir, 1060, f, p, []);
    if (reason === 'stale') motion.advance(0.05, 1200, dir, f, p);
    Object.assign(motion.position, { x: p.x, z: p.z });
    motion.receive(f, p, 1210);
    expect(distance(motion.position, p)).toBe(0);
  }
});
