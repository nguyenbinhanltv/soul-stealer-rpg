/**
 * Weapons whose parts float beside the steel. Every part hovers, turns, spreads
 * out and closes up by itself. Where it is gets worked out here, and the graphics
 * card moves it, so a weapon stays one draw call however many parts it has.
 */
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3, type IUniform, type Material } from 'three';
import { addAfter, extendShader } from './patch';

/** How one part behaves. All in the space of the weapon, whose point is up. */
export interface Habit {
  pivot: Vector3;
  axis: Vector3;
  /** Radians per second about the axis, at rest and in flight. */
  spin: number;
  rush: number;
  /** Where it goes when the weapon opens, and how far it turns on the way. */
  spread: Vector3;
  swing: number;
  /** Metres it rises and sinks. */
  bob: number;
}

/** Numbers per part in the extras of the model, in the order scripts/blender/lib/forge.py writes them. */
const NUMBERS = 13;

export function habitsOf(numbers: readonly number[] = []): Habit[] {
  return Array.from({ length: numbers.length / NUMBERS }, (_, i) => {
    const [px, py, pz, spin, ax, ay, az, rush, sx, sy, sz, swing, bob] = numbers.slice(i * NUMBERS, (i + 1) * NUMBERS);
    return { pivot: new Vector3(px, py, pz), axis: new Vector3(ax, ay, az), spin, rush, spread: new Vector3(sx, sy, sz), swing, bob };
  });
}

/** The weapon itself and the most parts any of them has. */
const MOST = 10;

export type Places = IUniform<Matrix4[]>;

/** Parts swing out like something on a spring and overshoot a little. */
const STIFFNESS = 95;
const DAMPING = 11;
const LONGEST_STEP = 1 / 60;
/** How fast they take up and lose their whirl, per second. */
const WHIRL = 7;
/** Seconds by which they lag behind the weapon, and the most they do, in metres. */
const LAG = 0.022;
const FARTHEST = 0.075;

const place = new Vector3();
const turn = new Quaternion();
const one = new Vector3(1, 1, 1);

export class Pieces {
  readonly places: Places = { value: Array.from({ length: MOST }, () => new Matrix4()) };
  private habits: readonly Habit[] = [];
  private readonly angles = new Float32Array(MOST);
  private open = 0;
  private speed = 0;
  private whirl = 0;
  private time = 0;
  private readonly trail = new Vector3();

  wear(habits: readonly Habit[]): void {
    this.habits = habits;
    this.angles.fill(0);
    for (const place of this.places.value) place.identity();
  }

  /** From how far apart the parts come together. */
  scatter(open: number): void {
    this.open = open;
    this.speed = 0;
    this.trail.setScalar(0);
  }

  /**
   * `open` is 0 for closed up and 1 for spread wide, `whirl` 0 at rest and 1 in
   * full flight. `speed` is that of the weapon in its own space.
   */
  update(dt: number, open: number, whirl: number, speed: Vector3): void {
    if (dt <= 0) return;
    this.time += dt;
    const steps = Math.ceil(dt / LONGEST_STEP);
    for (let i = 0; i < steps; i++) {
      this.speed += ((open - this.open) * STIFFNESS - this.speed * DAMPING) * (dt / steps);
      this.open += this.speed * (dt / steps);
    }
    this.whirl += (whirl - this.whirl) * (1 - Math.exp(-WHIRL * dt));
    this.trail.lerp(place.copy(speed).multiplyScalar(-LAG).clampLength(0, FARTHEST), 1 - Math.exp(-14 * dt));
    this.habits.forEach((habit, i) => this.move(i, habit, dt));
  }

  private move(i: number, { axis, bob, pivot, rush, spin, spread, swing }: Habit, dt: number): void {
    const { angles, open, places, time, trail, whirl } = this;
    angles[i] += (spin + (rush - spin) * whirl) * dt;
    // What does not turn at rest comes to a stop with a flat side in front.
    if (!spin) angles[i] -= (angles[i] - Math.round(angles[i] / Math.PI) * Math.PI) * (1 - Math.exp(-9 * dt)) * (1 - whirl);
    turn.setFromAxisAngle(axis, angles[i] + swing * open);
    // p' = pivot + where it went + turn (p - pivot)
    place.copy(pivot).negate().applyQuaternion(turn).add(pivot).addScaledVector(spread, open).addScaledVector(trail, 0.6 + 0.4 * Math.sin(i * 2.4));
    place.y += bob * Math.sin(time * 1.35 + i * 2.4) * (1 - 0.8 * whirl);
    places.value[i + 1].compose(place, turn, one);
  }
}

/** A copy of a flat, unlit shape made of parts, with only what its shader reads: `position`, `uv` and `piece`. */
export function flatParts({ attributes, index }: BufferGeometry): BufferGeometry {
  const copy = new BufferGeometry();
  const take = (from: string, to: string, size: number) => {
    const source = attributes[from];
    const values = new Float32Array(source.count * size);
    for (let i = 0; i < values.length; i++) values[i] = source.getComponent(Math.floor(i / size), i % size);
    copy.setAttribute(to, new BufferAttribute(values, size));
  };
  take('position', 'position', 3);
  take('uv', 'uv', 2);
  take('_piece', 'piece', 1);
  copy.setIndex(new BufferAttribute(index!.array.slice(), 1));
  return copy;
}

const PARS = /* glsl */ `attribute float piece;
uniform mat4 uPlaces[${MOST}];`;

/** Lets a material draw a weapon with its parts where they are. Shadows need a material of their own that does the same. */
export const floating = <M extends Material>(material: M, places: Places, lit = true): M =>
  extendShader(material, 'floating', (shader) => {
    shader.uniforms.uPlaces = places;
    addAfter(shader, 'vertexShader', '#include <common>', PARS);
    if (lit) addAfter(shader, 'vertexShader', '#include <beginnormal_vertex>', 'objectNormal = mat3(uPlaces[int(piece + 0.5)]) * objectNormal;');
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'transformed = (uPlaces[int(piece + 0.5)] * vec4(transformed, 1.0)).xyz;');
  });

/** For shaders written from scratch: `placed(position)`. */
export const PLACED = /* glsl */ `${PARS}
vec3 placed(vec3 p) { return (uPlaces[int(piece + 0.5)] * vec4(p, 1.0)).xyz; }`;
