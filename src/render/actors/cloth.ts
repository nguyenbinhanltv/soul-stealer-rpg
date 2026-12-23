/**
 * A strip of cloth hanging from one end, simulated in world space with Verlet
 * integration: many small steps, and distances restored after each one.
 */
import { Vector3 } from 'three';

/** Rows of points below the held one, and points in each row. */
export const SEGMENTS = 14;
export const ACROSS = 3;
const POINTS = (SEGMENTS + 1) * ACROSS;

const GRAVITY = 4.8;
/** How strongly air carries the cloth with it, per second, and how much more it does where it meets the flat side. */
const DRAG = 1.9;
const PRESSURE = 1.3;
/** Metres per second at which the drag has doubled: a sprint streams, a dash cannot fling the cloth past him. */
const HEAVY_AIR = 7;
/** Size in metres of the waves that run down the strip in a strong flow, sideways and up. */
const SNAKE = 0.2;
const BILLOW = 0.1;
/** Furthest the loose end turns about the strip's own length, in radians, so that light plays over both sides. */
const TWIST = 1.1;
/** How firmly cloth that rises above its hold is pressed down again. */
const CEILING = 12;
/** Cloth that overtakes the body after a sudden stop loses its lead at this rate, so it settles on his back instead of his face. */
const OVERTAKING = 18;
/** Beyond the brim the cloth may rise this many metres per metre. */
const ROOF_SLOPE = 1.1;
/** How fast every row turns to the angle it should have, per second. */
const UNTWIST = 6;
const TOP_SPEED = 32;
const GROUND = 0.012;
/** Metres above the ground up to which the air is slower, so that the scarf of a fallen man comes to rest. */
const CALM = 0.45;

export interface Capsule {
  a: Vector3;
  b: Vector3;
  radius: number;
}

/** The underside of the hat. */
export interface Roof {
  center: Vector3;
  up: Vector3;
  radius: number;
}

export interface Air {
  /** Metres per second. */
  wind: Vector3;
  /** Phase of the waves in the cloth, its rate, and their size from 0 to 1. The last two rise with the speed of the air. */
  phase: number;
  rate: number;
  swell: number;
  /** Level direction across the flow, in which the strip snakes. */
  aside: Vector3;
  /** Velocity of the body, and the direction it faces. */
  carry: Vector3;
  ahead: Vector3;
}

export interface StripShape {
  length: number;
  width: (along: number) => number;
  /** Tells strips apart so they never move in step. */
  seed: number;
  /** Sideways push that keeps two strips from lying on top of each other, in metres per second squared. */
  spread: number;
}

export class ClothStrip {
  readonly points = new Float32Array(POINTS * 3);
  private readonly before = new Float32Array(POINTS * 3);
  private readonly velocity = new Float32Array(POINTS * 3);
  private readonly spacing: number;
  /** Pairs of points, the one nearer the held end first. */
  private readonly pairs: Uint16Array;
  private readonly lengths: Float32Array;
  private readonly stiffness: Float32Array;
  /** Share of a correction taken by the first point of the pair: none if it is held, else half, so momentum is kept. */
  private readonly share: Float32Array;
  /** Pairs from here on only keep points apart, which rounds off folds. */
  private readonly bends: number;
  private readonly half: Float32Array;

  constructor(private readonly shape: StripShape) {
    this.spacing = shape.length / SEGMENTS;
    this.half = Float32Array.from({ length: SEGMENTS + 1 }, (_, row) => shape.width(row / SEGMENTS) / 2);
    const links: { a: number; b: number; length: number; stiffness: number; share: number }[] = [];
    const bends: typeof links = [];
    const { spacing, half } = this;
    for (let row = 1; row <= SEGMENTS; row++) {
      const share = row === 1 ? 0 : 0.5;
      for (let c = 0; c < ACROSS; c++) {
        const here = row * ACROSS + c;
        const taper = (half[row] - half[row - 1]) * (c - 1);
        links.push({ a: here - ACROSS, b: here, length: Math.hypot(spacing, taper), stiffness: 1, share });
        // Distances over two and four rows keep curves wide instead of letting the cloth crumple.
        if (row > 1) bends.push({ a: here - 2 * ACROSS, b: here, length: spacing * 1.92, stiffness: 0.4, share: row === 2 ? 0 : 0.5 });
        if (row > 3) bends.push({ a: here - 4 * ACROSS, b: here, length: spacing * 3.4, stiffness: 0.12, share: row === 4 ? 0 : 0.5 });
      }
      for (let c = 0; c < ACROSS - 1; c++) {
        const here = row * ACROSS + c;
        links.push({ a: here, b: here + 1, length: half[row], stiffness: 0.9, share: 0.5 });
        const slant = Math.hypot(spacing, (half[row] + half[row - 1]) / 2);
        links.push({ a: here - ACROSS, b: here + 1, length: slant, stiffness: 0.35, share });
        links.push({ a: here - ACROSS + 1, b: here, length: slant, stiffness: 0.35, share });
      }
      bends.push({ a: row * ACROSS, b: row * ACROSS + 2, length: half[row] * 1.9, stiffness: 0.5, share: 0.5 });
    }
    const all = [...links, ...bends];
    this.pairs = Uint16Array.from(all.flatMap(({ a, b }) => [a, b]));
    this.lengths = Float32Array.from(all, (l) => l.length);
    this.stiffness = Float32Array.from(all, (l) => l.stiffness);
    this.share = Float32Array.from(all, (l) => l.share);
    this.bends = links.length;
  }

  /** Lays the strip out at rest from `hold`, slanting down behind the body so that it touches nothing. */
  reset(hold: Vector3, side: Vector3, ahead: Vector3): void {
    for (let row = 0; row <= SEGMENTS; row++) {
      const back = row * this.spacing * 0.6;
      const down = row * this.spacing * 0.8;
      for (let c = 0; c < ACROSS; c++) {
        const i = (row * ACROSS + c) * 3;
        const out = this.half[row] * (c - 1);
        this.points[i] = hold.x + side.x * out - ahead.x * back;
        this.points[i + 1] = Math.max(GROUND, hold.y - down);
        this.points[i + 2] = hold.z + side.z * out - ahead.z * back;
      }
    }
    this.velocity.fill(0);
  }

  /** Moves the whole strip without disturbing its shape or motion. */
  shift(x: number, y: number, z: number): void {
    const { points } = this;
    for (let i = 0; i < points.length; i += 3) {
      points[i] += x;
      points[i + 1] += y;
      points[i + 2] += z;
    }
  }

  step(h: number, hold: Vector3, side: Vector3, air: Air, body: readonly Capsule[], roof: Roof): void {
    this.before.set(this.points);
    this.drift(h, air);
    this.twist(h, side, air.phase);
    this.grip(hold, side);
    this.restore();
    this.reach();
    this.avoid(body, hold);
    this.duck(roof);
    this.settle(h);
  }

  /** Applies gravity, air and waves, then moves every free point by its velocity. */
  private drift(h: number, air: Air): void {
    const { points: p, velocity: v } = this;
    const { wind, phase, rate, swell, aside, carry, ahead } = air;
    const { seed, spread } = this.shape;
    const top = p[ACROSS * 3 - 2];
    const force = rate * rate * swell;
    const brake = Math.min(1, OVERTAKING * h);
    for (let row = 1; row <= SEGMENTS; row++) {
      const first = row * ACROSS * 3;
      const last = first + (ACROSS - 1) * 3;
      const above = first - ACROSS * 3 + 3;
      const below = row < SEGMENTS ? first + ACROSS * 3 + 3 : first + 3;
      // The flat of the cloth faces along (down the strip) x (across it).
      const ax = p[below] - p[above];
      const ay = p[below + 1] - p[above + 1];
      const az = p[below + 2] - p[above + 2];
      const bx = p[last] - p[first];
      const by = p[last + 1] - p[first + 1];
      const bz = p[last + 2] - p[first + 2];
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= size;
      ny /= size;
      nz /= size;
      // The waves grow towards the loose end.
      const s = row / SEGMENTS;
      const flow = Math.min(1, p[first + 4] / CALM);
      const snake = Math.sin(phase - s * 5.2 + seed) * s * SNAKE * force * flow + spread * s;
      const billow = Math.sin(phase * 0.71 - s * 3.9 + seed * 2.3) * s * BILLOW * force * flow;
      for (let i = first; i <= last; i += 3) {
        const rx = wind.x * flow - v[i];
        const ry = wind.y * flow - v[i + 1];
        const rz = wind.z * flow - v[i + 2];
        const thick = 1 + Math.sqrt(rx * rx + ry * ry + rz * rz) / HEAVY_AIR;
        const drag = DRAG * thick;
        const push = (rx * nx + ry * ny + rz * nz) * PRESSURE * thick;
        const press = Math.max(0, p[i + 1] - top) * CEILING;
        v[i] += (nx * push + rx * drag + aside.x * snake) * h;
        v[i + 1] += (ny * push + ry * drag + billow - GRAVITY - press) * h;
        v[i + 2] += (nz * push + rz * drag + aside.z * snake) * h;
        const lead = ((v[i] - carry.x) * ahead.x + (v[i + 2] - carry.z) * ahead.z) * brake;
        if (lead > 0) {
          v[i] -= ahead.x * lead;
          v[i + 2] -= ahead.z * lead;
        }
        p[i] += v[i] * h;
        p[i + 1] += v[i + 1] * h;
        p[i + 2] += v[i + 2] * h;
      }
    }
  }

  /** Eases every row towards lying level, but for a slow twist that travels down the strip. */
  private twist(h: number, side: Vector3, phase: number): void {
    const { points: p, half } = this;
    const { seed } = this.shape;
    for (let row = 1; row <= SEGMENTS; row++) {
      const first = row * ACROSS * 3;
      const last = first + (ACROSS - 1) * 3;
      const s = row / SEGMENTS;
      const angle = TWIST * s * Math.sin(phase * 0.42 - s * 2.6 + seed * 1.7);
      // Across the strip is `side`; at right angles to that and to the strip's length lies its normal.
      const dx = p[first + 3] - p[first + 3 - ACROSS * 3];
      const dy = p[first + 4] - p[first + 4 - ACROSS * 3];
      const dz = p[first + 5] - p[first + 5 - ACROSS * 3];
      const nx = side.y * dz - side.z * dy;
      const ny = side.z * dx - side.x * dz;
      const nz = side.x * dy - side.y * dx;
      const width = half[row] * 2;
      const flat = Math.cos(angle) * width;
      const up = (Math.sin(angle) * width) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      const x = (side.x * flat + nx * up - p[last] + p[first]) * UNTWIST * h * 0.5;
      const y = (side.y * flat + ny * up - p[last + 1] + p[first + 1]) * UNTWIST * h * 0.5;
      const z = (side.z * flat + nz * up - p[last + 2] + p[first + 2]) * UNTWIST * h * 0.5;
      p[last] += x;
      p[last + 1] += y;
      p[last + 2] += z;
      p[first] -= x;
      p[first + 1] -= y;
      p[first + 2] -= z;
    }
  }

  private grip(hold: Vector3, side: Vector3): void {
    for (let c = 0; c < ACROSS; c++) {
      const out = this.half[0] * (c - 1);
      this.points[c * 3] = hold.x + side.x * out;
      this.points[c * 3 + 1] = hold.y + side.y * out;
      this.points[c * 3 + 2] = hold.z + side.z * out;
    }
  }

  private restore(): void {
    const { points: p, pairs, lengths, stiffness, share, bends } = this;
    for (let l = 0; l < lengths.length; l++) {
      const a = pairs[l * 2] * 3;
      const b = pairs[l * 2 + 1] * 3;
      const dx = p[b] - p[a];
      const dy = p[b + 1] - p[a + 1];
      const dz = p[b + 2] - p[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      if (l >= bends && d >= lengths[l]) continue;
      const pull = ((d - lengths[l]) / d) * stiffness[l];
      const near = pull * share[l];
      const far = pull - near;
      p[a] += dx * near;
      p[a + 1] += dy * near;
      p[a + 2] += dz * near;
      p[b] -= dx * far;
      p[b + 1] -= dy * far;
      p[b + 2] -= dz * far;
    }
  }

  /** No point may be further from the hold than the cloth between them is long, so a dash cannot stretch it. */
  private reach(): void {
    const { points: p, spacing } = this;
    for (let row = 1; row <= SEGMENTS; row++) {
      const limit = row * spacing * 1.015 + this.half[row] * 0.1;
      for (let c = 0; c < ACROSS; c++) {
        const i = (row * ACROSS + c) * 3;
        const top = c * 3;
        const dx = p[i] - p[top];
        const dy = p[i + 1] - p[top + 1];
        const dz = p[i + 2] - p[top + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d <= limit) continue;
        const k = limit / d;
        p[i] = p[top] + dx * k;
        p[i + 1] = p[top + 1] + dy * k;
        p[i + 2] = p[top + 2] + dz * k;
      }
    }
  }

  private avoid(body: readonly Capsule[], hold: Vector3): void {
    const { points: p, spacing } = this;
    for (const { a, b, radius } of body) {
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const ez = b.z - a.z;
      const length2 = ex * ex + ey * ey + ez * ez || 1e-6;
      const along = (x: number, y: number, z: number) => Math.min(1, Math.max(0, ((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / length2));
      const h = along(hold.x, hold.y, hold.z);
      const start = Math.hypot(hold.x - a.x - ex * h, hold.y - a.y - ey * h, hold.z - a.z - ez * h);
      for (let row = 1; row <= SEGMENTS; row++) {
        // The knot may lie inside the capsule, so the first rows are eased out of it.
        const clear = Math.min(radius, start + row * spacing * 0.9);
        for (let c = 0; c < ACROSS; c++) {
          const i = (row * ACROSS + c) * 3;
          const t = along(p[i], p[i + 1], p[i + 2]);
          const dx = p[i] - a.x - ex * t;
          const dy = p[i + 1] - a.y - ey * t;
          const dz = p[i + 2] - a.z - ez * t;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= clear * clear || d2 < 1e-10) continue;
          const k = clear / Math.sqrt(d2) - 1;
          p[i] += dx * k;
          p[i + 1] += dy * k;
          p[i + 2] += dz * k;
        }
      }
    }
  }

  /** Keeps the cloth below the brim of the hat, and out of the air right above it. */
  private duck({ center, up, radius }: Roof): void {
    const { points: p } = this;
    for (let i = ACROSS * 3; i < p.length; i += 3) {
      const x = p[i] - center.x;
      const y = p[i + 1] - center.y;
      const z = p[i + 2] - center.z;
      const height = x * up.x + y * up.y + z * up.z;
      if (height <= 0) continue;
      const out = Math.sqrt(Math.max(0, x * x + y * y + z * z - height * height));
      const over = height - Math.max(0, out - radius) * ROOF_SLOPE;
      if (over <= 0) continue;
      p[i] -= up.x * over;
      p[i + 1] -= up.y * over;
      p[i + 2] -= up.z * over;
    }
  }

  /** Keeps the cloth above the ground and turns the distance moved into the velocity for the next step. */
  private settle(h: number): void {
    const { points: p, before, velocity: v } = this;
    for (let i = ACROSS * 3; i < p.length; i += 3) {
      let grip = 1;
      if (p[i + 1] < GROUND) {
        p[i + 1] = GROUND;
        grip = 0.92;
      }
      let vx = ((p[i] - before[i]) / h) * grip;
      let vy = (p[i + 1] - before[i + 1]) / h;
      let vz = ((p[i + 2] - before[i + 2]) / h) * grip;
      const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
      if (speed > TOP_SPEED) {
        const k = TOP_SPEED / speed;
        vx *= k;
        vy *= k;
        vz *= k;
      }
      v[i] = vx;
      v[i + 1] = vy;
      v[i + 2] = vz;
    }
  }
}
