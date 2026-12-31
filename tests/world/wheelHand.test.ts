/** What is seen of the hand that opens a wheel of swords, keeps it up and lets it go, on oneself and on others. */
import { Group, Scene, Vector3 } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Settings } from '../../src/engine/settings';
import { WorldActor, WorldCast } from '../../src/render/worldActor';
import type { Frame, Pose } from '../../src/world/protocol';
import { handOf, skills } from '../../src/world/crafts/sword';
import { assetsOf } from '../figures';

const FPS = 60;
const STEP = 5 / FPS;
const me = { id: 'p', kind: 'ronin', x: 0, z: 0, hp: 100, max: 100, face: 0, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0 } as Pose;

let assets: Awaited<ReturnType<typeof assetsOf>>;
let handed: (a: Pose, frame: Partial<Frame>) => Pose;
beforeAll(async () => {
  vi.stubGlobal('window', new EventTarget());
  assets = await assetsOf('sword-m');
  const { WorldView } = await import('../../src/render/worldView');
  handed = (WorldView as unknown as { prototype: { handed: typeof handed } }).prototype.handed;
});

/** Somebody as he is drawn, and where his hands are, seen from his hips. */
function drawn(own: boolean, footwork: boolean) {
  const cast = Object.assign(new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings), { footwork });
  const actor = new WorldActor(cast, me, own);
  const root = new Group();
  root.add(actor.body.model);
  const at = (name: string) => actor.body.part(name).getWorldPosition(new Vector3());
  return (a: Pose, tick: number, runs = false) => {
    // With a foe near he stands ready before and after, and never sprints.
    actor.pose(a, 1 / FPS, tick, 0, runs ? STEP : 0, 0, 4, { goes: runs, foe: 5 });
    root.updateMatrixWorld(true);
    return { hand: at('hand_L').sub(at('hips')), foot: at('foot_L').sub(at('hips')) };
  };
}

it('tells his own page what his hand does while he stands or runs, and only then', () => {
  const craft = { heat: 0, intent: 0, wheel: 30 };
  const up = { anim: 'wheel', until: 100 - 30 + 420 + 21 };
  for (const anim of ['idle', 'run']) expect(handed({ ...me, anim }, { tick: 100, craft })).toEqual({ ...me, ...up });
  // The same moment in every frame, or he would begin all over again.
  expect(handed(me, { tick: 130, craft: { ...craft, wheel: 60 } })).toEqual({ ...me, ...up });
  expect(handed(me, { tick: 100, craft: { heat: 0, intent: 0, closing: 9 } })).toMatchObject({ anim: 'wheel', until: 109 });
  for (const a of [{ ...me, anim: 'slash_1' }, { ...me, anim: 'dash' }, { ...me, anim: 'death', hp: 0 }]) expect(handed(a, { tick: 100, craft })).toBe(a);
  expect(handed(me, { tick: 100, craft: { heat: 40, intent: 0 } })).toBe(me);
  expect(handed(me, { tick: 100 })).toBe(me);
  expect(handed({ ...me, calling: 'fist' }, { tick: 100, craft })).toMatchObject({ anim: 'idle' });
});

describe.each([
  { who: 'himself', own: true, footwork: false },
  { who: 'himself, on his feet', own: true, footwork: true },
  { who: 'somebody else', own: false, footwork: false },
  { who: 'somebody else, on his feet', own: false, footwork: true },
])('$who', ({ own, footwork }) => {
  const { part, close } = skills.wheel;
  /** Stands, opens the wheel at 100, lets it go at 200, and stands. */
  const film = (runs: boolean) => {
    const show = drawn(own, footwork),
      still = drawn(own, footwork);
    return Array.from({ length: 300 }, (_, tick) => {
      const hand = tick < 100 ? undefined : tick < 200 ? handOf({ wheel: tick - 100 + 1 }, tick) : tick < 200 + close.takes ? handOf({ closing: 200 + close.takes - tick }, tick) : undefined;
      const anim = runs ? 'run' : 'idle',
        a = show({ ...me, anim, ...hand }, tick, runs),
        b = still({ ...me, anim }, tick, runs);
      return { hand: a.hand.distanceTo(b.hand), foot: a.foot.distanceTo(b.foot) };
    });
  };
  // His other hand holds the sword. Afterwards nothing of it is left.
  it('raises his hand when it opens, holds it there and lets go', { timeout: 60000 }, () => {
    for (const runs of own || footwork ? [false, true] : [false]) {
      const seen = film(runs);
      expect(seen[99].hand).toBeLessThan(0.01);
      for (let tick = 100 + part.takes; tick < 200; tick++) expect(seen[tick].hand, 'held up at ' + tick).toBeGreaterThan(0.15);
      expect(Math.max(...seen.slice(200, 200 + close.takes).map(({ hand }) => hand))).toBeGreaterThan(0.3);
      expect(seen[299].hand).toBeLessThan(0.04);
      if (runs) expect(Math.max(...seen.map(({ foot }) => foot)), 'his legs run on').toBeLessThan(0.01);
    }
  });
  it.runIf(!own && !footwork)('lets him run on, because all of him is in one clip', { timeout: 60000 }, () => {
    const show = drawn(own, footwork);
    const feet = Array.from({ length: 90 }, (_, tick) => show({ ...me, anim: 'wheel', until: 441 }, tick, true).foot.z);
    expect(Math.max(...feet.slice(30)) - Math.min(...feet.slice(30))).toBeGreaterThan(0.5);
  });
});
