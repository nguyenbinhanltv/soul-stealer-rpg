/**
 * Where the blades of one fan are shown. The simulation keeps them close to his back, and from there every volley starts. While they
 * are at home they are drawn further apart, larger, and turned to the camera, so that each of them can be seen from any side.
 * As soon as one takes aim it slips back to where it really is. Everything that draws a blade or something at it asks here.
 */
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { BladePhase, BladeState, FormationId } from '../game/types';

const DEGREE = Math.PI / 180;

/** The peacock: how much wider the fan opens, how far the hilts move out, how high its middle is, how far behind him it stands. */
const FAN = { wider: 75 / 62, out: 0.24, height: 1.28, behind: 0.42 };
/** Radians the fan leans back in the simulation, and as it is shown: always away from the camera, or it would be foreshortened. */
const LEAN = { real: 0.2, faced: 0.42, averted: -0.32 };
/** It never stands more edge-on to the camera than this. He may waver by `stays` before it swings round to his other side. */
const EDGE_ON = { most: 40 * DEGREE, stays: 9 * DEGREE };
/** The geese: how much further apart the feathers are, about which heading, and how far their roots move out. */
const WINGS = { wider: 0.5, middle: 1.62, out: 0.26, behind: 0.22 };
/** The bell is all around him, so it hardly grows. */
const RING = { out: 0.12 };
/** How much larger a blade is drawn at home. */
const SIZE: Record<FormationId, number> = { peacock: 1.2, bell: 1.1, geese: 1.2 };

/** The heading of the fan in the simulation, which is not told: the same spring as in game/fan.ts. */
const YAW = { stiffness: 170, damping: 19 };
const LONGEST_STEP = 1 / 60;
/** Per second: how fast it swings round, and how fast one formation turns into another. */
const SWING = 9;
const REGROUP = 8;
/** Seconds in which a blade slips out of its shown place, and into it. */
const LEAVES = 0.2;
const COMES = 0.45;

/** A blade that hides whoever must be seen is let through to this share, this close to its middle line in metres. */
export const THIN = 0.67;
const HIDES = 0.24;
const THINS = 14;
const RETURNS = 3.5;

/** Whoever must not be hidden by a blade at rest or one that takes aim. */
export interface Body {
  x: number;
  y: number;
  z: number;
  height: number;
  radius: number;
}

export interface Bearer {
  x: number;
  z: number;
  facing: number;
}

/** Where a blade is shown, how much larger than it is, and how much of it is taken away so that one can see through. */
export interface Shown {
  readonly at: Vector3;
  readonly direction: Vector3;
  size: number;
  thin: number;
}

interface Entry {
  id: number;
  /** 1 in its shown place, 0 where it really is. */
  share: number;
  thin: number;
  seen: boolean;
}

const FORMATIONS: readonly FormationId[] = ['peacock', 'bell', 'geese'];
const isHome = (phase: BladePhase) => phase === 'orbit';
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A blade in the frame of whoever carries the fan: its hilt, then its direction, each to his left, up, and ahead. */
const moved = { a: 0, u: 0, b: 0, da: 0, du: 0, db: 0 };

const right = new Vector3();
const up = new Vector3();
const towards = new Vector3();
const spot = new Vector3();

export class Stage {
  /** Heading of the fan as it is shown, and radians it leans back. */
  yaw = 0;
  lean = LEAN.faced;
  /** How much of each formation there is. They add up to 1. */
  readonly mix: Record<FormationId, number> = { peacock: 1, bell: 0, geese: 0 };
  /** How much of the most transparent blade is taken away. */
  thinned = 0;
  readonly shown: Shown = { at: new Vector3(), direction: new Vector3(0, 1, 0), size: 1, thin: 0 };
  private readonly entries: Entry[] = [];
  private x = 0;
  private z = 0;
  /** Heading of the fan in the simulation, and how far the shown one is turned from it. */
  private heading = 0;
  private speed = 0;
  private turned = 0;
  /** He faces the camera, more or less. */
  private faced = true;
  private awake = false;

  /** `leaves`: seconds in which a blade slips out of its shown place. */
  constructor(private readonly leaves = LEAVES) {}

  /** Once a frame, before anything asks. `clear` are those whom no blade may hide before it leaves. */
  update(dt: number, alpha: number, bearer: Bearer, formation: FormationId, blades: readonly BladeState[], camera: PerspectiveCamera, clear: readonly Body[]): void {
    this.x = bearer.x;
    this.z = bearer.z;
    if (!this.awake) {
      this.awake = true;
      this.heading = bearer.facing;
      for (const id of FORMATIONS) this.mix[id] = id === formation ? 1 : 0;
    }
    const steps = Math.min(8, Math.ceil(dt / LONGEST_STEP));
    for (let i = 0; i < steps; i++) {
      this.speed += (YAW.stiffness * turnTo(this.heading, bearer.facing) - YAW.damping * this.speed) * (dt / steps);
      this.heading += this.speed * (dt / steps);
    }
    for (const id of FORMATIONS) this.mix[id] += ((id === formation ? 1 : 0) - this.mix[id]) * (1 - Math.exp(-REGROUP * dt));
    this.turn(dt, Math.atan2(camera.position.x - bearer.x, camera.position.z - bearer.z));
    this.look(dt, alpha, blades, camera, clear);
  }

  /** Where this blade is shown. The answer is overwritten by the next question. */
  show(blade: BladeState, alpha: number): Shown {
    const { shown } = this;
    const entry = this.entries.find(({ id }) => id === blade.id);
    this.put(blade, alpha, entry ? smooth(entry.share) : 0);
    shown.thin = entry?.thin ?? 0;
    return shown;
  }

  private turn(dt: number, camera: number): void {
    const off = turnTo(camera, this.heading);
    if (Math.abs(off) > Math.PI / 2 + EDGE_ON.stays) this.faced = false;
    else if (Math.abs(off) < Math.PI / 2 - EDGE_ON.stays) this.faced = true;
    const straight = this.faced ? 0 : Math.PI;
    const wanted = straight + MathUtils.clamp(turnTo(straight, off), -EDGE_ON.most, EDGE_ON.most);
    this.turned += (turnTo(off, wanted) - this.turned) * (1 - Math.exp(-SWING * dt));
    this.yaw = this.heading + this.turned * this.mix.peacock;
    // From behind it leans over him, from the front behind him.
    this.lean = MathUtils.lerp(LEAN.averted, LEAN.faced, 0.5 + 0.5 * Math.cos(off + this.turned));
  }

  /** Lets every blade slip into its place or out of it, and thins those that hide somebody. */
  private look(dt: number, alpha: number, blades: readonly BladeState[], camera: PerspectiveCamera, clear: readonly Body[]): void {
    const { entries, shown } = this;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    towards.setFromMatrixColumn(camera.matrixWorld, 2);
    for (const entry of entries) entry.seen = false;
    for (const blade of blades) {
      let entry = entries.find(({ id }) => id === blade.id);
      const home = isHome(blade.phase);
      if (!entry) {
        entry = entries.find(({ id }) => id === 0);
        if (!entry) entries.push((entry = { id: 0, share: 0, thin: 0, seen: false }));
        Object.assign(entry, { id: blade.id, share: home ? 1 : 0, thin: 0 });
      }
      entry.seen = true;
      entry.share = MathUtils.clamp(entry.share + (home ? dt / COMES : -dt / this.leaves), 0, 1);
      // One that takes aim hangs over them for up to three seconds, and hides as much.
      const mayHide = home || blade.phase === 'aim';
      let hides = false;
      if (mayHide && clear.length > 0) {
        this.put(blade, alpha, smooth(entry.share));
        for (const body of clear) hides ||= this.covers(shown, body);
      }
      // On its way it is solid at once: there it is the blow itself that one has to see.
      entry.thin += ((hides ? THIN : 0) - entry.thin) * (1 - Math.exp(-(hides || !mayHide ? THINS : RETURNS) * dt));
      if (entry.thin < 0.004) entry.thin = 0;
    }
    this.thinned = 0;
    for (const entry of entries) {
      if (!entry.seen) entry.id = 0;
      else this.thinned = Math.max(this.thinned, entry.thin);
    }
  }

  /** Whether a blade lies in front of a body, seen from the camera. From this far away it is enough to look along one line. */
  private covers({ at, direction, size }: Shown, { height, radius, x, y, z }: Body): boolean {
    spot.set(x, y + height / 2, z).sub(at);
    if (spot.dot(towards) > 0) return false;
    // Both as lines on the picture: the body from its feet to its head, the blade from its grip to its point.
    const long = 1.5 * size;
    const dx = direction.dot(right) * long;
    const dy = direction.dot(up) * long;
    const cx = spot.dot(right);
    const cy = spot.dot(up);
    const half = (height / 2) * up.y;
    let nearest = Infinity;
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      nearest = Math.min(nearest, Math.hypot(cx - dx * t, Math.max(0, Math.abs(cy - dy * t) - half)));
    }
    return nearest < HIDES * size + radius * 0.6;
  }

  /** `share` of the way from where the blade is to its place in the shown formation. */
  private put(blade: BladeState, alpha: number, share: number): void {
    const { at, direction } = this.shown;
    at.set(MathUtils.lerp(blade.px, blade.x, alpha), MathUtils.lerp(blade.py, blade.y, alpha), MathUtils.lerp(blade.pz, blade.z, alpha));
    direction.set(MathUtils.lerp(blade.pdx, blade.dx, alpha), MathUtils.lerp(blade.pdy, blade.dy, alpha), MathUtils.lerp(blade.pdz, blade.dz, alpha)).normalize();
    this.shown.size = 1;
    if (share <= 0) return;
    const { heading, mix } = this;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const x = at.x - this.x;
    const z = at.z - this.z;
    const a = x * cos - z * sin;
    const b = x * sin + z * cos;
    const u = at.y;
    const da = direction.x * cos - direction.z * sin;
    const db = direction.x * sin + direction.z * cos;
    const du = direction.y;
    let size = 0;
    at.multiplyScalar(1 - share);
    direction.multiplyScalar(1 - share);
    for (const id of FORMATIONS) {
      const part = mix[id];
      if (part < 1e-3) continue;
      moved.a = a;
      moved.u = u;
      moved.b = b;
      moved.da = da;
      moved.du = du;
      moved.db = db;
      let yaw = heading;
      if (id === 'peacock') {
        this.open();
        yaw += this.turned;
      } else if (id === 'geese') spread();
      else draw();
      const s = Math.sin(yaw);
      const c = Math.cos(yaw);
      at.x += (this.x + moved.a * c + moved.b * s) * part * share;
      at.y += moved.u * part * share;
      at.z += (this.z - moved.a * s + moved.b * c) * part * share;
      direction.x += (moved.da * c + moved.db * s) * part * share;
      direction.y += moved.du * part * share;
      direction.z += (moved.db * c - moved.da * s) * part * share;
      size += SIZE[id] * part;
    }
    direction.normalize();
    this.shown.size = MathUtils.lerp(1, size, share);
  }

  /** The peacock opens wider, its hilts leave his back, and it leans away from the camera. */
  private open(): void {
    const { a, b, da, db, du } = moved;
    const u = moved.u - FAN.height;
    const radius = Math.hypot(a, u);
    const angle = Math.atan2(a, u);
    // A blade on its way home may come from below; there is nothing to open there.
    const more = (FAN.wider - 1) * angle * (1 - MathUtils.smoothstep(Math.abs(angle), 1.3, 2.6));
    const far = radius + FAN.out * Math.min(1, radius / 0.2);
    const top = Math.cos(angle + more) * far;
    const s = Math.sin(more);
    const c = Math.cos(more);
    const rise = du * c - da * s;
    const back = this.lean - LEAN.real;
    const sinB = Math.sin(back);
    const cosB = Math.cos(back);
    moved.a = Math.sin(angle + more) * far;
    moved.u = FAN.height + top * cosB + (b + FAN.behind) * sinB;
    moved.b = -FAN.behind + (b + FAN.behind) * cosB - top * sinB;
    moved.da = da * c + du * s;
    moved.du = rise * cosB + db * sinB;
    moved.db = db * cosB - rise * sinB;
  }
}

/** The feathers of the wings move apart, those in front forwards and those behind backwards. */
function spread(): void {
  const { a, da, db } = moved;
  const b = moved.b + WINGS.behind;
  const angle = Math.atan2(da, db);
  const wide = Math.abs(angle);
  const t = (wide - WINGS.middle) / (Math.PI - WINGS.middle);
  // Straight back lies the tail, and it stays there.
  const more = Math.sign(angle) * WINGS.wider * (t < 0 ? Math.max(t, -1) * (Math.PI - WINGS.middle) : t * (1 - t) * (Math.PI - WINGS.middle));
  const s = Math.sin(more);
  const c = Math.cos(more);
  const level = Math.hypot(da, db) || 1;
  moved.da = da * c + db * s;
  moved.db = db * c - da * s;
  moved.a = a * c + b * s + (moved.da / level) * WINGS.out;
  moved.b = b * c - a * s + (moved.db / level) * WINGS.out - WINGS.behind;
}

function draw(): void {
  const { a, b } = moved;
  const radius = Math.hypot(a, b) || 1;
  moved.a += (a / radius) * RING.out;
  moved.b += (b / radius) * RING.out;
}
