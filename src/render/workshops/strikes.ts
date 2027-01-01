/**
 * How the people and animals of the workshops wind up, strike and come back, on top of what motion.ts does with them at all times.
 * The rules say when: a warning of so many ticks, and then the blow. Between the two nothing may look like the blow itself, so the
 * body draws back, holds still, draws back a little more, and is on the other side within three frames.
 */
import { MathUtils, type Bone } from 'three';
import type { EnemyState } from '../../game/types';
import { railPivot } from '../../game/workshops/minds';
import type { Cast, Move, Role, Workshop } from '../../game/workshops/types';
import { TOOLS } from './motion';

const { lerp, smoothstep } = MathUtils;

/** A body at one end of its movement. Radians, and metres at the size it was modelled in. */
interface Shape {
  /** Chest: how far it bends forward, and how far it turns towards the side it strikes to. */
  readonly bend: number;
  readonly turn: number;
  /** The arm that strikes: how far it is lifted, 0 hanging and 3 above the head, and how far it is away from the body. */
  readonly lift: number;
  readonly wide: number;
  /** What the other arm does of the same. */
  readonly other: number;
  /** How far the legs are apart, front to back. The hips sink and go forward with it, and the foot behind stays where it is. */
  readonly step: number;
  /** How far the tool leans over: 0 upright, and half a turn with its head on the floor. Below 0 it hangs over the back. */
  readonly tool: number;
}

interface Blow {
  readonly from: Shape;
  readonly to: Shape;
}

const SWING: Blow = {
  from: { bend: -0.1, turn: -0.95, lift: 1.5, wide: 0.75, other: 0.45, step: 0.12, tool: 0.5 },
  to: { bend: 0.4, turn: 1.05, lift: 0.95, wide: 0.5, other: 0.3, step: 0.46, tool: 2.15 },
};
const SMASH: Blow = {
  from: { bend: -0.34, turn: -0.22, lift: 2.75, wide: 0.22, other: 0.9, step: 0.1, tool: -0.75 },
  to: { bend: 0.62, turn: 0.14, lift: 1.35, wide: 0.05, other: 0.9, step: 0.5, tool: 1.95 },
};
/** Both hands at the strings. What hangs from them is jerked forward by pulling back. */
const PULL: Blow = {
  from: { bend: 0.24, turn: -0.15, lift: 1.9, wide: 0.5, other: 1, step: 0.34, tool: 0 },
  to: { bend: -0.42, turn: 0.1, lift: 2.35, wide: 1.1, other: 1, step: -0.3, tool: 0 },
};
const PUSH: Blow = {
  from: { bend: -0.26, turn: 0, lift: 0.9, wide: 1.15, other: 1, step: 0.1, tool: 0 },
  to: { bend: 0.42, turn: 0, lift: 1.65, wide: 0.1, other: 1, step: 0.42, tool: 0 },
};
const BLOWS: Partial<Record<Move, Blow>> = { ink: SWING, sweep: SWING, flame: SWING, slam: SMASH, peg: SMASH, beat: SMASH, rail: PULL, salvo: PUSH };

/** Shares of the warning: until then it draws back, and from then on it draws back once more. */
const DRAWS = { rests: 0.42, holds: 0.82, far: 0.84, last: 1.16 };
/** Seconds after the blow: past the end, back at it, and from when until when it straightens up. */
const STRIKES = { past: 0.06, rests: 0.17, holds: 0.3, gone: 0.85, over: 1.16 };
/** Hips of the people, as their joints are laid out. */
const HIPS = 0.77;

/** Seconds from one end of the way to the other for those who strike with their whole body, and how high the marten leaps. */
const DASHES: Partial<Record<Role, number>> = { buffalo: 0.13, marten: 0.1 };
const LEAPS = 0.9;

export class Strike {
  /** How much of each end of the movement is in the body now. */
  private back = 0;
  private out = 0;
  private since = Infinity;
  private move: Move | undefined;
  private hand = 1;
  /** A way that was covered in one tick of the rules and takes a moment to the eye. */
  private readonly way = { x: 0, z: 0, age: Infinity };
  readonly at = { x: 0, y: 0, z: 0, facing: 0, dashing: false };

  reset(): void {
    this.back = this.out = 0;
    this.since = this.way.age = Infinity;
    this.move = undefined;
  }

  /** Where it is drawn: where the rules have it, except for the moment in which it dashes there. */
  place(e: EnemyState, x: number, z: number, dt: number): void {
    const { at, way } = this, lasts = DASHES[e.workshopRole!];
    at.x = x;
    at.y = 0;
    at.z = z;
    at.facing = e.facing;
    at.dashing = false;
    if (!lasts) return;
    // The tick on which it got there is drawn in between: whoever is that far from where they were has dashed.
    if (way.age > lasts && Math.hypot(e.x - e.px, e.z - e.pz) > 1.5 && e.thrown <= 0) {
      way.x = e.px;
      way.z = e.pz;
      way.age = 0;
    } else way.age += dt;
    if (way.age >= lasts) return;
    const share = smoothstep(way.age / lasts, -0.35, 1.1), ox = e.workshopRole === 'buffalo';
    // The rails turn in the middle of the stage.
    const first = ox ? Math.hypot(way.x - railPivot.x, way.z - railPivot.z) : 0, whole = first + Math.hypot(e.x - (ox ? railPivot.x : way.x), e.z - (ox ? railPivot.z : way.z));
    const gone = share * whole, late = gone >= first, k = late ? (gone - first) / Math.max(whole - first, 0.01) : gone / first;
    const fx = ox && late ? railPivot.x : way.x, fz = ox && late ? railPivot.z : way.z, tx = late ? e.x : railPivot.x, tz = late ? e.z : railPivot.z;
    at.x = lerp(fx, tx, k);
    at.y = ox ? 0 : LEAPS * 4 * share * (1 - share);
    at.z = lerp(fz, tz, k);
    at.facing = Math.atan2(tx - fx, tz - fz);
    at.dashing = true;
  }

  /** Call once for every frame, after motion.ts has posed the body. */
  pose(b: readonly Bone[], e: EnemyState, shop: Workshop, dt: number, progress: number): void {
    const winding = e.anim === 'windup', striking = e.anim === 'attack', role = e.workshopRole!;
    if (winding) {
      const cast = this.castOf(e, shop);
      if (cast) {
        this.move = cast.move;
        this.hand = cast.id % 2 ? 1 : -1;
      }
      this.since = Infinity;
      this.out = 0;
      const drawn = DRAWS.far * smoothstep(progress, 0, DRAWS.rests) + (DRAWS.last - DRAWS.far) * smoothstep(progress, DRAWS.holds, 1);
      this.back = MathUtils.damp(this.back, drawn, 30, dt);
    } else if (striking || (e.anim === 'recover' && this.since < STRIKES.gone)) {
      if (this.since === Infinity) this.since = 0;
      this.since += dt;
      const t = this.since, k = t < STRIKES.past ? STRIKES.over * smoothstep(t / STRIKES.past, -0.5, 1) : lerp(STRIKES.over, 1, smoothstep(t, STRIKES.past, STRIKES.rests));
      this.back = Math.max(0, DRAWS.last * (1 - k));
      this.out = k * (1 - smoothstep(t, STRIKES.holds, STRIKES.gone));
    } else {
      // Struck, thrown down or done: whatever it was about to do is over.
      this.since = Infinity;
      this.back = MathUtils.damp(this.back, 0, 20, dt);
      this.out = MathUtils.damp(this.out, 0, 16, dt);
    }
    const { back, out } = this;
    if (role === 'buffalo' || role === 'marten') return this.paws(b, role === 'buffalo');
    if (role === 'beetle') return beetle(b, back, out);
    if (role === 'stork') return stork(b, back, out);
    const blow = this.move && BLOWS[this.move];
    if (blow) person(b, role, blow, back, out, this.hand);
  }

  private castOf(e: EnemyState, shop: Workshop): Cast | undefined {
    for (const cast of shop.casts) if (cast.owner === e.id && !cast.calf) return cast;
  }

  /** Down on its forelegs before it runs, stretched out while it does, and sliding when it is there. */
  private paws(b: readonly Bone[], ox: boolean): void {
    const { back, out } = this, runs = this.at.dashing ? 1 : 0;
    const root = b[0], body = b[1], head = b[10];
    root.position.set(0, 0, -0.16 * back * (1 - runs) + 0.1 * out);
    root.rotation.x = 0.1 * back - (runs ? 0.14 : 0) - 0.1 * out;
    for (let i = 2; i < 10; i += 2) {
      const leg = b[i], shin = b[i + 1], fore = i % 4 === 0;
      if (runs) {
        leg.rotation.x = fore ? -1.05 : 0.95;
        shin.rotation.x = 0.12;
      } else {
        leg.rotation.x += fore ? -0.34 * back - 0.5 * out : 0.2 * back - 0.55 * out;
        shin.rotation.x += fore ? 0.5 * back : 0.28 * back + 0.2 * out;
      }
    }
    body.rotation.x += 0.1 * back - 0.14 * out;
    head.rotation.x += (ox ? 0.3 : 0.18) * back + (ox ? 0.12 : -0.3) * out;
  }
}

function person(b: readonly Bone[], role: Role, { from, to }: Blow, back: number, out: number, hand: number): void {
  const root = b[0], chest = b[5], head = b[6], step = from.step * back + to.step * out, bend = from.bend * back + to.bend * out, sunk = HIPS * (1 - Math.cos(step));
  root.position.set(0, 0, HIPS * Math.sin(Math.abs(step)) * Math.sign(step));
  b[1].position.y = b[3].position.y = HIPS - sunk;
  // The leg before it is bent, and the one behind it pushes.
  b[1].rotation.x += -step * 1.35;
  b[2].rotation.x += Math.max(0, step) * 0.7;
  b[3].rotation.x += step;
  b[4].rotation.x += Math.max(0, -step) * 0.7;
  chest.position.y -= sunk;
  const turn = (from.turn * back + to.turn * out) * hand;
  chest.rotation.x += bend;
  chest.rotation.y += turn;
  // Its eyes stay on whoever it is after.
  head.rotation.y -= turn * 0.7;
  head.rotation.x -= bend * 0.55;
  const weight = Math.min(1, back + out), lift = from.lift * back + to.lift * out, wide = from.wide * back + to.wide * out;
  if (role === 'potter') {
    // Six of them, one after the other like the feathers of a wing.
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1, row = (i % 3) - 1, arm = b[7 + i];
      arm.rotation.z += side * (0.5 * wide - 0.16 * lift) * (1 - 0.25 * row);
      arm.rotation.y -= side * (0.5 * lift + 0.25 * row * weight) - turn * 0.4;
    }
    return;
  }
  const first = role === 'painter' ? 9 : role === 'keeper' ? 8 : 7, held = TOOLS.includes(role);
  // The hand makes up for what chest and arm do, so that the head of the tool comes down where the blow does.
  const flick = (from.tool - from.bend + from.lift) * back + (to.tool - to.bend + to.lift) * out;
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, share = i ? 1 : from.other * back + to.other * out, arm = b[first + i * (held ? 2 : 1)];
    if (held) b[first + i * 2 + 1].rotation.x = flick;
    // What the arm did before gives way to the blow as far as that goes.
    arm.rotation.x = lerp(arm.rotation.x, 0, weight) - lift * (i ? 1 : share / Math.max(weight, 0.01));
    arm.rotation.z = lerp(arm.rotation.z, 0, weight) + side * wide * share;
    arm.rotation.y = lerp(arm.rotation.y, 0, weight);
  }
}

/** It opens its shell to the full, and what flies out throws it back. */
function beetle(b: readonly Bone[], back: number, out: number): void {
  b[0].position.set(0, 0.05 * back - 0.06 * out, 0.06 * back - 0.3 * out);
  b[0].rotation.x = -0.1 * back + 0.17 * out;
  b[1].rotation.x += -0.12 * back + 0.1 * out;
  const open = 0.35 * back + 0.5 * out;
  b[5].rotation.z += open;
  b[9].rotation.z -= open;
}

/** On one leg with its wings up, and down with all of its neck. */
function stork(b: readonly Bone[], back: number, out: number): void {
  b[0].position.set(0, 0.1 * back, -0.1 * back + 0.24 * out);
  b[0].rotation.x = -0.24 * back + 0.5 * out;
  b[5].rotation.x += -0.35 * back + 0.35 * out;
  const up = 0.42 * back - 0.5 * out;
  b[2].rotation.z -= up;
  b[4].rotation.z += up;
}
