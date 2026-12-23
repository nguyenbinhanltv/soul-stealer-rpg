/** The recent path of a moving edge, and its smooth redrawing as a ribbon. */
import type { Vector3 } from 'three';
import { smooth } from './math';
import { RUNG, type Ribbons, type RungLook } from './ribbons';

/** time, then the two ends of the edge, as in a rung */
const FLOATS = 7;
/** Samples closer together than this in time add nothing a smooth curve would show. */
const SPACING = 1 / 100;
/** Metres a path needs to come to its full width. */
const RUN_IN = 1;
/** Half a facing ribbon is never wider than the way it covers in this many seconds, or it would fold like a fan in tight turns. */
const STEADY = 0.045;
/** Metres an edge must move ahead for every metre it is moved aside after a tight turn. */
const EASE_OUT = 1.6;

export interface TrailLook extends RungLook {
  /** Seconds a point of the path stays visible. */
  life: number;
  /** Half width in metres of a ribbon that faces the eye; 0 keeps the real edge all along. */
  facing: number;
  /** Share of its life in which a facing ribbon grows out of the real edge, or out of a point if there is none. */
  opens: number;
  /** Curve points drawn between two samples. */
  steps: number;
}

/**
 * The point being drawn. Everything about it travels in this one array: numbers
 * handed from function to function would each be boxed, thousands of times a frame.
 */
const p = new Float64Array(RUNG.floats + 3);
const { age: AGE, along: ALONG } = RUNG;
/** Share of its full width the ribbon may have here. */
const WIDTH = RUNG.floats;
/** Position between two samples, 0 to 1. */
const PART = RUNG.floats + 1;
/** Metres per second. */
const PACE = RUNG.floats + 2;
/** Direction of the path, from new to old. */
const way = new Float64Array(3);
/** The two edge points drawn before this one. */
const before = new Float64Array(6);
/** The side a facing ribbon opened to there. */
const side = new Float64Array(3);

export class Trail {
  private readonly samples: Float64Array;
  private head = 0;
  private count = 0;
  /** Distance travelled by the middle of the edge, so the grain of the ribbon stays put on the path. */
  private travelled = 0;
  private readonly distance: Float64Array;

  constructor(private readonly capacity: number) {
    this.samples = new Float64Array(capacity * FLOATS);
    this.distance = new Float64Array(capacity);
  }

  get empty(): boolean {
    return this.count === 0;
  }

  clear(): void {
    this.count = 0;
  }

  /**
   * Records where the edge is now. The newest sample always sits on the edge
   * itself; it turns into a fixed one once it is far enough from the last.
   */
  record(now: number, a: Vector3, b: Vector3): void {
    const { samples } = this;
    let fresh = true;
    if (this.count) {
      const last = this.at(0);
      const jump = Math.hypot(
        (a.x + b.x - samples[last + 1] - samples[last + 4]) / 2,
        (a.y + b.y - samples[last + 2] - samples[last + 5]) / 2,
        (a.z + b.z - samples[last + 3] - samples[last + 6]) / 2,
      );
      // Nothing in the game moves this far in a frame: it was put somewhere else.
      if (jump > 5) this.count = 0;
      else this.travelled += jump;
      const from = this.count > 1 ? samples[this.at(1)] : -Infinity;
      fresh = this.count === 0 || (now > samples[last] && now - from >= SPACING);
    }
    if (fresh) {
      this.head = (this.head + 1) % this.capacity;
      this.count = Math.min(this.capacity, this.count + 1);
    }
    this.distance[this.head] = this.travelled;
    this.write(this.head * FLOATS, now, a, b);
  }

  /** Drops samples that have faded, so an idle trail costs nothing. */
  expire(now: number, life: number): void {
    while (this.count && now - this.samples[this.at(this.count - 1)] > life * 1.5) this.count--;
  }

  /** Redraws the path from its newest point backwards. */
  draw(ribbons: Ribbons, now: number, eye: Vector3, look: TrailLook): void {
    const { life, steps } = look;
    if (this.count < 2 || !ribbons.fits(this.count * steps + 4)) return;
    const { distance } = this;
    const segments = this.count - 1;
    const beginning = distance[this.slot(segments)];
    // A ribbon leaves the blade on the side its point is on, and stays on that side all along.
    for (let k = 0; k < 3; k++) side[k] = this.samples[this.at(0) + 4 + k] - this.samples[this.at(0) + 1 + k];
    let open = false;
    for (let i = 0; i < segments; i++) {
      if (now - this.samples[this.at(i)] >= life) break;
      const last = i === segments - 1;
      const near = distance[this.slot(i)];
      const far = distance[this.slot(i + 1)];
      for (let s = 0; s < steps + (last ? 1 : 0); s++) {
        p[PART] = s / steps;
        this.curve(i);
        p[AGE] = Math.min(1, (now - p[0]) / life);
        p[ALONG] = near + (far - near) * p[PART];
        // Pointed where the path began, too, or a fresh trail would end in a straight cut.
        p[WIDTH] = smooth(0, RUN_IN, p[ALONG] - beginning);
        p[PACE] = this.pace(i) * (1 - p[PART]) + this.pace(i + 1) * p[PART];
        this.heading(i);
        this.taper(eye, look);
        if (open) this.unfold();
        else {
          ribbons.pinch(p);
          open = true;
        }
        for (let k = 0; k < 6; k++) before[k] = p[k + 1];
        ribbons.rung(p, look);
        if (p[AGE] >= 1) break;
      }
    }
    if (open) ribbons.pinch(p);
  }

  /** Slot of the i-th newest sample. */
  private slot(i: number): number {
    return (this.head - i + this.capacity * 2) % this.capacity;
  }

  private at(i: number): number {
    return this.slot(i) * FLOATS;
  }

  private write(at: number, now: number, a: Vector3, b: Vector3): void {
    const { samples } = this;
    samples[at] = now;
    samples[at + 1] = a.x;
    samples[at + 2] = a.y;
    samples[at + 3] = a.z;
    samples[at + 4] = b.x;
    samples[at + 5] = b.y;
    samples[at + 6] = b.z;
  }

  /**
   * Catmull-Rom between samples i and i + 1. Tangents account for the time
   * between samples, because frames are never evenly spaced.
   */
  private curve(i: number): void {
    const { samples } = this;
    const t = p[PART];
    const p1 = this.at(i);
    const p2 = this.at(i + 1);
    const p0 = i > 0 ? this.at(i - 1) : p1;
    const p3 = i + 2 < this.count ? this.at(i + 2) : p2;
    const span = samples[p2] - samples[p1];
    const in_ = span / (samples[p2] - samples[p0] || 1);
    const out = span / (samples[p3] - samples[p1] || 1);
    const t2 = t * t;
    const t3 = t2 * t;
    const h1 = 2 * t3 - 3 * t2 + 1;
    const h2 = -2 * t3 + 3 * t2;
    const m1 = (t3 - 2 * t2 + t) * in_;
    const m2 = (t3 - t2) * out;
    p[0] = samples[p1] + span * t;
    for (let k = 1; k < FLOATS; k++) {
      p[k] = h1 * samples[p1 + k] + h2 * samples[p2 + k] + m1 * (samples[p2 + k] - samples[p0 + k]) + m2 * (samples[p3 + k] - samples[p1 + k]);
    }
  }

  /**
   * Narrows the edge in `p` as it ages. A real edge draws together at its tip,
   * where a brush would lift off; a facing ribbon turns square to the path and to
   * the line of sight, and thins evenly.
   */
  private taper(eye: Vector3, { facing, opens }: TrailLook): void {
    const age = p[AGE];
    if (facing === 0) {
      const lost = 1 - p[WIDTH] * (1 - 0.85 * age);
      for (let k = 1; k < 4; k++) p[k] += (p[k + 3] - p[k]) * lost;
      return;
    }
    const mx = (p[1] + p[4]) / 2;
    const my = (p[2] + p[5]) / 2;
    const mz = (p[3] + p[6]) / 2;
    const ex = p[4] - mx;
    const ey = p[5] - my;
    const ez = p[6] - mz;
    const vx = eye.x - mx;
    const vy = eye.y - my;
    const vz = eye.z - mz;
    let sx = way[1] * vz - way[2] * vy;
    let sy = way[2] * vx - way[0] * vz;
    let sz = way[0] * vy - way[1] * vx;
    const turned = opens > 0 ? Math.min(1, age / opens) : 1;
    const keep = 1 - turned * turned * (3 - 2 * turned);
    const left = p[WIDTH] * (1 - age) ** 0.75;
    const unit = (side[0] * sx + side[1] * sy + side[2] * sz < 0 ? -1 : 1) / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1);
    side[0] = sx * unit;
    side[1] = sy * unit;
    side[2] = sz * unit;
    const width = facing * (1 - keep);
    sx = ex * keep + side[0] * width;
    sy = ey * keep + side[1] * width;
    sz = ez * keep + side[2] * width;
    const fit = left * Math.min(1, (p[PACE] * STEADY) / (Math.sqrt(sx * sx + sy * sy + sz * sz) || 1));
    sx *= fit;
    sy *= fit;
    sz *= fit;
    p[1] = mx - sx;
    p[2] = my - sy;
    p[3] = mz - sz;
    p[4] = mx + sx;
    p[5] = my + sy;
    p[6] = mz + sz;
  }

  /**
   * In a tight turn the inner end of the edge swings backwards, and the ribbon would
   * lie on itself in bright pleats. So an end waits where it is until the path has
   * come round, and then moves aside only gradually.
   */
  private unfold(): void {
    const size = Math.sqrt(way[0] * way[0] + way[1] * way[1] + way[2] * way[2]) || 1;
    const wx = way[0] / size;
    const wy = way[1] / size;
    const wz = way[2] / size;
    for (let k = 0; k < 6; k += 3) {
      let dx = p[k + 1] - before[k];
      let dy = p[k + 2] - before[k + 1];
      let dz = p[k + 3] - before[k + 2];
      const ahead = Math.max(0, dx * wx + dy * wy + dz * wz);
      dx -= wx * ahead;
      dy -= wy * ahead;
      dz -= wz * ahead;
      const part = ahead / (ahead + EASE_OUT * Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      p[k + 1] = before[k] + wx * ahead + dx * part;
      p[k + 2] = before[k + 1] + wy * ahead + dy * part;
      p[k + 3] = before[k + 2] + wz * ahead + dz * part;
    }
  }

  /** How fast the edge was moving around the i-th newest sample. */
  private pace(i: number): number {
    const later = Math.max(0, i - 1);
    const earlier = Math.min(this.count - 1, i + 1);
    const seconds = this.samples[this.at(later)] - this.samples[this.at(earlier)];
    return seconds > 0 ? (this.distance[this.slot(later)] - this.distance[this.slot(earlier)]) / seconds : 0;
  }

  /** Leaves in `way` the direction of the path, blended from both ends of the segment. */
  private heading(i: number): void {
    const s = this.samples;
    const a = this.at(i);
    const b = this.at(i + 1);
    const c = i + 2 < this.count ? this.at(i + 2) : b;
    const z = i > 0 ? this.at(i - 1) : a;
    way.fill(0);
    for (let end = 0; end < 2; end++) {
      const from = end ? a : z;
      const to = end ? c : b;
      const x = s[to + 1] + s[to + 4] - s[from + 1] - s[from + 4];
      const y = s[to + 2] + s[to + 5] - s[from + 2] - s[from + 5];
      const d = s[to + 3] + s[to + 6] - s[from + 3] - s[from + 6];
      const weight = (end ? p[PART] : 1 - p[PART]) / (Math.sqrt(x * x + y * y + d * d) || 1);
      way[0] += x * weight;
      way[1] += y * weight;
      way[2] += d * weight;
    }
  }
}
