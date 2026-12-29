import { PLAYER } from '../game/config';
import { gaitOf } from './crafts/craft';
import { HZ, type Frame, type Input, type Pose } from './protocol';
import { move, type Point } from './shore';

type Walk = Point & { seq: number; ticks: number };

// A manual direction expires on the region after 15 ticks. Never extrapolate
// farther than that, even when an acknowledgement is delayed or lost.
const horizon = 15;

export function onFoot(f: Frame) {
  return f.areaPreview && !f.dead && !f.held && !f.duel && !f.run && !f.practice && !f.walking && !f.trip && !f.riding;
}

/** Reconcile ordinary steering only. No action, combat clock or target is replayed. */
export class WalkReplay {
  private readonly steps: Walk[] = [];
  private active?: Walk;

  get pending() {
    return this.steps.length > 0;
  }

  reset() {
    this.steps.length = 0;
    this.active = undefined;
  }

  sent(seq: number, input: Input) {
    if (!seq || input.keys) return this.reset();
    const last = this.steps.at(-1);
    if (last && (seq <= last.seq || this.steps.length >= horizon)) this.reset();
    this.active = undefined;
    if (input.x || input.z) {
      this.active = { seq, x: input.x, z: input.z, ticks: 0 };
      this.steps.push(this.active);
    }
  }

  // Accumulate actual drawn time. Only the last input is still held.
  advance(dt: number) {
    if (!this.active) return;
    this.active.ticks += dt * HZ;
    if (this.active.ticks > horizon) this.reset();
  }

  target(f: Frame, self: Pose): Point {
    if (!this.steps.length) return self;
    if (!onFoot(f) || (self.anim !== 'run' && self.anim !== 'idle')) {
      this.reset();
      return self;
    }
    while (this.steps.length && this.steps[0].seq < f.ack) this.steps.shift();
    if (!this.steps.length) {
      this.reset();
      return self;
    }
    const at = { x: self.x, z: self.z },
      speed = (PLAYER.speed / HZ) * gaitOf(self.calling ?? 'sword', f.craft);
    let remaining = horizon;
    for (const step of this.steps) {
      // The region can send a snapshot between any two repeats of a held key.
      // Its latest acknowledged direction may cover only part of the local walk.
      const used = step.seq === f.ack ? f.walkAge ?? step.ticks : 0;
      let ticks = Math.max(0, step.ticks - used);
      remaining -= ticks;
      if (remaining < -1e-6) {
        this.reset();
        return self;
      }
      // Use the same tick lengths and constraints as heroStep, including at a stone or ice edge.
      while (ticks > 0) {
        move(at, step.x, step.z, speed * Math.min(ticks, 1), f.area, f.winter, f.iceOpen);
        ticks--;
      }
    }
    return at;
  }
}
