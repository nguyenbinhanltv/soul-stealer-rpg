/** What still water does to the picture: a ring runs through it, the colours sink, and the air holds its breath. */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { SimState } from '../game/types';
import type { Feedback } from './post';

/** Seconds in which it closes in and lets go again. */
const CLOSES = 0.09;
const OPENS = 0.32;
/** The ring in the picture: how long it runs, and how far in screen heights. */
const RING = { life: 0.75, from: 0.03, reach: 1.25 };
/** Pace left to petals, snow, wind and water. */
const HUSH = 0.1;

export class Stillness {
  /** 0 as usual, 1 while the pond is still. */
  private depth = 0;
  private age: number = RING.life;
  private readonly from = new Vector3();
  private readonly seen = new Vector3();

  /** How fast the season moves. */
  get pace(): number {
    return MathUtils.lerp(1, HUSH, this.depth);
  }

  begin(x: number, z: number): void {
    this.from.set(x, 1, z);
    this.age = 0;
  }

  /** The ring runs on simulated time, so it waits during a pause. */
  update(dt: number, simDt: number, sim: Readonly<SimState>): void {
    const goal = sim.still.left > 0 ? 1 : 0;
    this.depth = MathUtils.clamp(this.depth + (goal ? dt / CLOSES : -dt / OPENS), 0, 1);
    this.age = Math.min(RING.life, this.age + simDt);
  }

  /** Runs once the camera is in place. `strength` 0 leaves the picture unbent. */
  show(feedback: Feedback, camera: PerspectiveCamera, strength: number): void {
    feedback.still = MathUtils.smoothstep(this.depth, 0, 1);
    const t = this.age / RING.life;
    const { ring } = feedback;
    if (t >= 1) {
      ring.w = 0;
      return;
    }
    this.seen.copy(this.from).project(camera);
    const run = 1 - (1 - t) ** 2;
    ring.set(this.seen.x * 0.5 + 0.5, this.seen.y * 0.5 + 0.5, MathUtils.lerp(RING.from, RING.reach, run), (1 - t) ** 1.5 * strength);
  }
}
