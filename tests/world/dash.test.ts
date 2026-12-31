import { Color, Group, Vector3 } from 'three';
import { beforeAll, expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { PLAYER } from '../../src/game/config';
import { WorldEffects } from '../../src/render/worldEffects';
import { Glide } from '../../src/render/glide';
import { WorldFists } from '../../src/render/worldFists';
import type { WorldView } from '../../src/render/worldView';
import { terms } from '../../src/world/bouts';
import type { Fighter } from '../../src/world/hits';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, type Frame, type Pose } from '../../src/world/protocol';
import { camps, distance, lakePlaces, offset, pt, type Point } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { fighter } from './arena';

let View: { prototype: WorldView };
beforeAll(async () => {
  View = (await import('../../src/render/worldView')).WorldView as unknown as typeof View;
});

type Cloud = Point & { at: number };
type Gust = { at: number; back: Point; power: number };
/** The page of somebody who sees a fist fighter, without a picture: where dust rises, and wind is set off. */
function page(own: boolean, rival = false, { allyFx = 'full', footwork = false } = {}) {
  const clouds: Cloud[] = [],
    lines: { at: number; to: Vector3; power: number }[] = [],
    motion = new LocalMotion(),
    kit = {
      now: 0,
      lights: {
        add: () => {
          const line = { at: kit.now, to: new Vector3(), tint: new Color(), power: 1 };
          lines.push(line);
          return line;
        },
      },
      sparks: { burst: (_: unknown, _count: number, x: number, _y: number, z: number) => void clouds.push({ x, z, at: kit.now }) },
    },
    fists = new WorldFists(kit as unknown as ConstructorParameters<typeof WorldFists>[0], { flash: 1 }),
    view = Object.assign(Object.create(View.prototype), {
      ...{ motion, predicted: motion.position, stamp: 0, settings: { allyFx } },
      effects: Object.assign(Object.create(WorldEffects.prototype), { kit, fists }),
    }) as unknown as { stamp: number; play(v: object, a: Pose, dt: number, own: boolean, link: object, time: number, stick: Point): void },
    v = { root: new Group(), actor: { pose() {}, outline() {}, body: {}, progress: 0 }, target: undefined as Pose | undefined, glide: footwork && !own ? new Glide() : undefined };
  let tick = -1;
  motion.turnsAtOnce = footwork && own;
  return {
    motion,
    clouds,
    root: v.root.position,
    see(a: Pose, target: Pose, frame: Frame, now: number, stick = pt(0, 0)) {
      kit.now = now / 1000;
      if (frame.tick !== tick) [tick, view.stamp] = [frame.tick, now];
      if (!v.target) v.root.position.set(a.x, 0, a.z);
      // Whoever only looks on stands there.
      if (!v.target && !own) Object.assign(motion.position, pt(a.x, a.z));
      v.target = target;
      const duel = rival ? { opponents: [a.id] } : frame.duel;
      view.play(v, a, 1 / HZ, own, { frame: { ...frame, duel }, staged: true }, now / 1000, stick);
    },
    /** Two lines each, which reach back from both of his shoulders. */
    get gusts(): Gust[] {
      return lines.filter((_, i) => i % 2).map(({ at, to: { x, z }, power }) => ({ at, back: { x, z }, power }));
    },
  };
}
const copy = (p: Fighter) => {
  const { id, kind, x, z, hp, max, name, face, anim, until, style, warn, radius, calling } = p;
  // As the wire rounds it.
  return { ...{ id, kind, hp, max, name, anim, until, style, warn, radius, calling }, x: +x.toFixed(2), z: +z.toFixed(2), face: +face.toFixed(2) } as Pose;
};

type Plan = { z: Zone; p: Fighter; step(): void; duel?: () => Frame['duel']; late: number; go: Point; dashes: number[]; ready?: number; footwork: boolean };
/** Region and page side by side, with a frame every four ticks that is `late` ticks on its way, like every command. */
function play({ z, p, step, duel, late, go, dashes, ready, footwork }: Plan) {
  const his = page(true, false, { footwork }),
    other = page(false, true, { footwork }),
    interest = new Interest(),
    up: { at: number; input: Fighter['input']; seq: number }[] = [],
    down: { at: number; frame: Frame; self: Pose }[] = [];
  let seq = 0,
    ack = 0,
    seen: (typeof down)[number] | undefined;
  for (let i = 0; i < 130; i++) {
    const now = 1000 + (i * 1000) / HZ,
      got = down.find((d) => d.at === i);
    if (got) his.motion.receive((seen = got).frame, got.self, now);
    const keys = dashes.includes(i) ? key.dash : 0,
      steer = i >= dashes[0] && i < dashes[0] + 40 ? go : pt(0, 0),
      input = { ...neutral(), ...steer, keys };
    if (seen) {
      const { frame, self } = seen;
      if (keys) his.motion.press(++seq, input, now, frame, self, []);
      up.push({ at: i + late, input, seq });
      his.see(his.motion.advance(1 / HZ, now, steer, frame, self), self, frame, now, steer);
      other.see(self, self, frame, now);
    }
    p.input = neutral();
    p.lastInput = z.t;
    for (const u of up) if (u.at === i) [p.input, ack] = [{ ...u.input }, u.seq];
    if (ready === i) p.dash = z.t;
    step();
    if (i % 4) continue;
    const frame = structuredClone({ ...interest.frame(z, p, ack), pets: undefined, duel: duel?.() }) as Frame;
    down.push({ at: i + late, frame, self: copy(p) });
    z.events.length = 0;
  }
  return { his, other };
}
const open = (area: 'shore' | 'lake' = 'shore', at: Point = camps[0], preview = false) => {
  const z = new Zone(area, 'dash', preview);
  z.mobs.clear();
  const p = z.join('me', fighter('fist'), pt(at.x, at.z));
  p.auto = false;
  return { z, p, step: () => z.step() };
};
/** With the one way of moving for everybody and without it. */
const both = it.each([['', false], [' with footwork', true]] as const);
const apart = (clouds: Cloud[]) => Math.min(...clouds.flatMap((a, i) => clouds.slice(i + 1).map((b) => distance(a, b))));

both('counts a dash of bare feet once, however late the region answers%s', (_, footwork) => {
  for (const late of [1, 2, 3, 4, 5, 6, 7, 8, 10, 12])
    for (const press of [40, 41, 42, 43]) {
      const { his, other } = play({ ...open(), late, go: pt(0, -1), dashes: [press], footwork }),
        about = `${late} ticks late, pressed at ${press}`;
      expect([his.gusts.length, other.gusts.length], about).toEqual([1, 1]);
      // He is put back and seen to go twice, but no two clouds rise from one place.
      expect(apart(his.clouds), about).toBeGreaterThan(0.6);
      for (const { clouds, gusts } of [his, other]) {
        expect(clouds.length, about).toBeGreaterThanOrEqual(4);
        expect(clouds.length, about).toBeLessThanOrEqual(8);
        // Wind and dust are behind him, who goes north.
        expect(gusts[0].back.z).toBeGreaterThan(2);
        for (const c of clouds) expect(c.z).toBeLessThan(camps[0].z + 0.01);
      }
    }
});

both('gives the second of two dashes its own wind and dust, though his pose never changes between them%s', (_, footwork) => {
  for (const late of [1, 2])
    for (const go of [pt(0, -1), pt(1, 0)]) {
      const { his } = play({ ...open('shore', camps[0], true), late, go, dashes: [40, 48 + 2 * late], ready: 45 + late, footwork }),
        way = (PLAYER.dashSpeed * PLAYER.dashDuration) / 0.8;
      expect(his.gusts.length).toBe(2);
      expect(his.clouds.length).toBeGreaterThan(1.6 * way);
      expect(apart(his.clouds)).toBeGreaterThan(0.6);
    }
});

both('raises no dust where something stops him%s', (_, footwork) => {
  for (const [area, at, go] of [['lake', lakePlaces.ice, pt(0, -1)], ['shore', pt(154, 0), pt(1, 0)]] as const) {
    const { his, other } = play({ ...open(area, at), late: 2, go, dashes: [40], footwork });
    for (const { clouds, gusts, root } of [his, other]) {
      expect(distance(root, at)).toBeLessThan(0.5);
      expect([clouds.length, gusts.length]).toEqual([0, 0]);
    }
  }
});

both('leaves the dust of a dash in a match the way he goes, not the way he looked%s', (_, footwork) => {
  for (const late of [1, 3, 6])
    for (const go of [pt(-1, 0), pt(0, 1), pt(0, -1), pt(1, 0)]) {
      const r = new Spar('m', ['a', 'b'].map((id) => ({ id, name: id, blade: 'slash', calling: 'fist', auto: false, session: true })), 0);
      while (r.z.t < r.begins) r.step();
      const [p, foe] = ['a', 'b'].map((id) => r.z.people.get(id)!),
        from = pt(p.x, p.z),
        about = `${late} ticks late, to ${go.x}, ${go.z}`;
      // Before each other, eye to eye.
      Object.assign(foe, offset(p, p.face, 2.2));
      const { his, other } = play({ z: r.z, p, step: () => r.step(), duel: () => r.view('a'), late, go, dashes: [40], footwork });
      const along = (c: Point) => c.x * go.x + c.z * go.z;
      expect(Math.cos(p.face - Math.atan2(go.x, go.z)), about).toBeCloseTo(1);
      for (const { clouds, gusts } of [his, other]) {
        expect(gusts.length, about).toBe(1);
        expect(along(gusts[0].back), about).toBeLessThan(-2);
        expect(clouds.length, about).toBeGreaterThanOrEqual(2);
        for (const c of clouds) {
          const d = { x: c.x - from.x, z: c.z - from.z };
          expect(along(d), about).toBeGreaterThan(-0.05);
          expect(along(d), about).toBeLessThan(terms.dash.total * 0.32 + 2);
          expect(Math.abs(d.x * go.z - d.z * go.x), about).toBeLessThan(0.3);
        }
      }
    }
});

it('shows a rival whole, whatever is chosen for the effects of friends', () => {
  const run = (rival: boolean, allyFx: string) => {
    const seen = page(false, rival, { allyFx }),
      { p } = open();
    for (let i = 0; i < 20; i++) {
      const a = { ...copy(p), z: p.z - 0.4 * i, face: Math.PI, anim: 'dash' };
      seen.see(a, a, { tick: i, areaPreview: true } as Frame, i * 16);
    }
    return seen.gusts[0]?.power;
  };
  expect(['full', 'soft', 'off'].map((fx) => run(true, fx))).toEqual([1.2, 1.2, 1.2]);
  expect(['full', 'soft', 'off'].map((fx) => run(false, fx))).toEqual([expect.closeTo(0.384), expect.closeTo(0.192), undefined]);
});
