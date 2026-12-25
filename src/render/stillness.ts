/**
 * What still water does to the picture: a ring runs through it, the colours sink,
 * and the air holds its breath. One Flash goes further, and for as long as it
 * takes to put a sword away the pond is ink. So it is while the ten thousand
 * swords rise, and while they become one; under their rain the colours come back.
 * On a page of the record that is still to be written, everything is ink.
 */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { ISSEN, MYRIAD } from '../game/config';
import type { SimState } from '../game/types';
import type { Feedback } from './post';

/** Seconds in which it closes in and lets go again. */
const CLOSES = 0.09;
const OPENS = 0.32;
/** The same for the ink. */
const FALLS = 0.05;
const LIFTS = 0.24;
/** How deep it is on a page of somebody he has never met, and how quickly it dries, per second. */
const HEARSAY = 1;
const DRIES = 5;
/** How deep the ink is as the ten thousand swords rise, as they rain, and as they gather, and how fast it changes. */
const CALL = { rising: 0.85, raining: 0.4, gathering: 0.9, rate: 4.5 };
/** The ring in the picture: how long it runs, and how far in screen heights. */
const RING = { life: 0.75, from: 0.03, reach: 1.25 };
/** Pace left to petals, snow, wind and water. */
const HUSH = 0.1;

export class Stillness {
  /** 0 as usual, 1 while the pond is still. */
  private depth = 0;
  /** 1 while the sword is out. */
  private ink = 0;
  /** Seconds for which the ink stays after a last stroke. */
  private wet = 0;
  /** The same for the ten thousand. */
  private call = 0;
  /** The page that is open tells of somebody he has never met. */
  hearsay = false;
  private rumour = 0;
  private age: number = RING.life;
  private force = 1;
  private readonly from = new Vector3();
  private readonly seen = new Vector3();

  /** How fast the season moves. */
  get pace(): number {
    return MathUtils.lerp(1, HUSH, Math.max(this.depth, this.ink, this.call));
  }

  /** Sends a ring through the picture, from a place on the pond. */
  begin(x: number, z: number, strength = 1): void {
    this.from.set(x, 1, z);
    this.age = 0;
    this.force = strength;
  }

  /** Lets the ink stay for so many seconds of the game. */
  soak(seconds: number): void {
    this.wet = seconds;
  }

  /** The ring runs on simulated time, so it waits during a pause. */
  update(dt: number, simDt: number, sim: Readonly<SimState>): void {
    const goal = sim.still.left > 0 ? 1 : 0;
    this.depth = MathUtils.clamp(this.depth + (goal ? dt / CLOSES : -dt / OPENS), 0, 1);
    this.wet = Math.max(0, this.wet - simDt);
    const drawn = this.wet > 0 || (sim.player.action === 'issen' && sim.player.actionTime < ISSEN.lands);
    this.ink = MathUtils.clamp(this.ink + (drawn ? dt / FALLS : -dt / LIFTS), 0, 1);
    const { active, time } = sim.myriad;
    const called = !active || time >= MYRIAD.falls ? 0 : time < MYRIAD.rain.from ? CALL.rising : time < MYRIAD.gathers ? CALL.raining : CALL.gathering;
    this.call = MathUtils.damp(this.call, called, time >= MYRIAD.falls ? 3 * CALL.rate : CALL.rate, simDt);
    this.rumour = MathUtils.damp(this.rumour, sim.phase === 'gallery' && this.hearsay ? HEARSAY : 0, DRIES, dt);
    this.age = Math.min(RING.life, this.age + simDt);
  }

  /** Runs once the camera is in place. `strength` 0 leaves the picture unbent, and the day as bright as it was. */
  show(feedback: Feedback, camera: PerspectiveCamera, strength: number): void {
    feedback.still = MathUtils.smoothstep(this.depth, 0, 1);
    // Nothing moves on such a page, so it is ink for everybody.
    feedback.ink = Math.max(Math.max(MathUtils.smoothstep(this.ink, 0, 1), this.call) * strength, this.rumour);
    const t = this.age / RING.life;
    const { ring } = feedback;
    if (t >= 1) {
      ring.w = 0;
      return;
    }
    this.seen.copy(this.from).project(camera);
    const run = 1 - (1 - t) ** 2;
    ring.set(this.seen.x * 0.5 + 0.5, this.seen.y * 0.5 + 0.5, MathUtils.lerp(RING.from, RING.reach, run), (1 - t) ** 1.5 * strength * this.force);
  }
}
