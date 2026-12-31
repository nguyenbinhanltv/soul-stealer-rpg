/**
 * With the flag `layers`: what the great skills of the player's own do to the whole picture. None of it is light. Before the blow the
 * colours sink and the view comes a little closer, so that the blow itself needs less light to be the brightest thing there is. When it
 * goes off the picture gives way for a few frames, for each calling as its hand draws, see vfx/hands.ts: a blade slits it, a fist dents
 * it, and through that of an array runs a ring.
 *
 * Whatever warns him keeps its colour meanwhile, see `hush` in post.ts, and while something does it gets only half as dark.
 */
import { Vector3, type PerspectiveCamera, type Vector4 } from 'three';
import { HZ } from '../world/protocol';
import type { Point } from '../world/shore';
import type { Feedback, Slip } from './post';
import { stepBack } from './recoil';
import { clamp01, lerp } from './vfx/math';

export type Bend = 'slit' | 'dent' | 'ring';
/** For so many seconds nothing has to happen until it lets go by itself: whatever it was waiting for has been broken off. */
const WAITS = 0.8;
/** It stays dark for so long after the blow, so that this stands out, and how fast it closes and opens again. */
const HOLDS = 3 / HZ;
const RATE = { closes: 13, opens: 7 } as const;
/** The share of it that is left while something warns him, and for eyes that bear no motion. */
const WARNED = 0.5;
const CALM = 0.6;
/** How much closer the view comes, and how long a step back takes. */
const NEAR = 0.045;
const STEP = 0.36;
/** How long each of them takes, how far it reaches in screen heights, and how strong it is: a slit by the share of a screen height by
 * which its sides slip, a dent by how much larger what lies there gets. */
const BENDS = {
  slit: { life: 15 / HZ, reach: 0.55, strong: 0.018 },
  dent: { life: 17 / HZ, reach: 0.21, strong: 0.2 },
  ring: { life: 36 / HZ, reach: 0.8, strong: 0.85 },
} as const satisfies Record<Bend, { life: number; reach: number; strong: number }>;

export class Lens {
  private level = 0;
  private want = 0;
  private until = -Infinity;
  private bend?: { kind: Bend; at: Point; to: Point; strength: number; born: number };
  private step = { born: -Infinity, back: 0 };
  private readonly from = new Vector3();
  private readonly end = new Vector3();

  clear() {
    this.level = this.want = 0;
    this.until = this.step.born = -Infinity;
    this.bend = undefined;
  }
  /** Something great is on its way. */
  hush(deep: number, now: number) {
    this.want = deep;
    this.until = now + WAITS;
  }
  /** It goes off here, and that way. `back`: the share of its distance by which the view steps back from it. */
  gives(kind: Bend, at: Point, to: Point, strength: number, back: number, now: number) {
    this.bend = { kind, at: { x: at.x, z: at.z }, to: { x: to.x, z: to.z }, strength, born: now };
    this.step = { born: now, back };
    this.until = Math.min(this.until, now + HOLDS);
  }
  /** It has been broken off. */
  lets(now: number) {
    this.until = Math.min(this.until, now);
  }

  /** The share by which the view is farther off than usual. `share`: how much of that he wants to see. */
  far(now: number, share: number) {
    return share * -NEAR * this.level + stepBack(now - this.step.born, share, { seconds: STEP, back: this.step.back });
  }
  /** Once a frame, with the camera in its place. `share` as above, `calm`: for eyes that bear no motion. */
  draw(now: number, dt: number, { feedback, slip }: { feedback: Pick<Feedback, 'ink' | 'ring'>; slip: Slip }, camera: PerspectiveCamera, share: number, warned: boolean, calm: boolean) {
    const want = now < this.until ? this.want * (warned ? WARNED : 1) * (calm ? CALM : 1) : 0;
    this.level = lerp(this.level, want, 1 - Math.exp(-dt * (want > this.level ? RATE.closes : RATE.opens)));
    if (!want && this.level < 0.004) this.level = 0;
    feedback.ink = this.level;
    const { bend } = this,
      t = bend ? (now - bend.born) / BENDS[bend.kind].life : 1;
    feedback.ring.w = slip.place.w = 0;
    if (!bend || t >= 1 || t < 0) return;
    const { reach, strong } = BENDS[bend.kind],
      power = strong * bend.strength * share,
      { x, y } = this.seen(this.from, bend.at, camera);
    if (bend.kind === 'ring') return set(feedback.ring, x, y, lerp(0.05, reach, 1 - (1 - t) ** 2), power * (1 - t) ** 1.5);
    // There at once, and gone more slowly.
    set(slip.place, x, y, reach, power * clamp01(t * 6) * (1 - t) ** 2);
    if (bend.kind === 'dent') return void slip.way.set(0, 0, 0);
    const end = this.seen(this.end, bend.to, camera),
      [dx, dy] = [(end.x - x) * camera.aspect, end.y - y],
      long = Math.hypot(dx, dy);
    // What comes straight down is cut from top to bottom.
    slip.way.set(long > 1e-3 ? dx / long : 0, long > 1e-3 ? dy / long : 1, 1);
  }
  private seen(into: Vector3, { x, z }: Point, camera: PerspectiveCamera) {
    into.set(x, 1, z).project(camera);
    return into.set(into.x * 0.5 + 0.5, into.y * 0.5 + 0.5, 0);
  }
}
const set = (v: Vector4, ...at: [number, number, number, number]) => void v.set(...at);
