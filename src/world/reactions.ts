import type { Area } from './build';
import type { Hit } from './hits';
import { constrain, distance, offset, safe, toward, type Point } from './shore';
import type { Kind } from './protocol';
import type { Mob } from './zone';

/** Ticks for which a third cut takes somebody along. For any longer it drives those at the edge of a wide sweep out of the reach of the
 * next one, and whoever sweeps wide has to walk after them: see docs/mmorpg/expansion-balance.md. */
const SHOVE = 2;
const STAGGER = 14;

type Reply = { anim: 'hurt' | 'stagger'; until: number; free: number; angle: number; step: number };
export const movable = (m: Mob) => m.hp > 0 && !m.warn && (m.kind === 'husk' || m.kind === 'wisp' || m.kind === 'brute');

/** One clock per incarnation. No contribution, checkpoint, target selection or player state lives here. */
export class Reactions {
  private readonly states = new WeakMap<Mob, Reply>();

  contact(m: Mob, hits: Hit[], t: number) {
    if (!movable(m)) return;
    const previous = this.states.get(m);
    let heavy: Hit | undefined;
    for (const h of hits)
      if (h.heavy && (!heavy || h.power > heavy.power || (h.power === heavy.power && h.from.id < heavy.from.id))) heavy = h;
    // A light flinch must not make the third cut of the same chain useless.
    if (previous && t < previous.free && (!heavy || previous.anim === 'stagger')) return;
    const reply: Reply = heavy
      ? { anim: 'stagger', until: t + STAGGER, free: t + 92, angle: toward(heavy.from, m), step: m.kind === 'brute' ? 0.03 : 0.06 }
      : { anim: 'hurt', until: t + 10, free: t + 70, angle: 0, step: 0 };
    this.states.set(m, reply);
    return reply;
  }

  at(m: Mob, t: number) {
    const r = this.states.get(m);
    if (r && r.until > t && movable(m)) return r;
  }

  /** Light hits affect only the displayed pose. Never displace an advertised attack. */
  stunned(m: Mob, t: number, area: Area, winter: boolean, iceOpen: boolean) {
    const r = this.at(m, t);
    if (r?.anim !== 'stagger') return false;
    if (r.until - t >= STAGGER - SHOVE) displace(m, r.angle, r.step, area, winter, iceOpen);
    return true;
  }
}

function displace(m: Mob, angle: number, step: number, area: Area, winter: boolean, iceOpen: boolean) {
  const next = offset(m, angle, step);
  constrain(next, area, winter, iceOpen);
  if (distance(m, next) <= step + 1e-6 && (area !== 'shore' || !safe(next))) Object.assign(m, next);
}

/** Takes one of the light ones so many metres towards a point, but nobody who is about to strike. */
export function drawIn(m: Mob, to: Point, step: number, area: Area, winter: boolean, iceOpen: boolean) {
  if (movable(m) && m.kind !== 'brute' && m.anim !== 'spawn') displace(m, toward(m, to), step, area, winter, iceOpen);
}

/** And drives them away from it. */
export function driveOff(m: Mob, from: Point, step: number, area: Area, winter: boolean, iceOpen: boolean) {
  if (movable(m) && m.kind !== 'brute' && m.anim !== 'spawn') displace(m, toward(from, m), step, area, winter, iceOpen);
}

/** Only engaged ordinary enemies move. Players, telegraphs and bosses are anchors. */
export function separate(mobs: Mob[], people: Point[], area: Area, winter: boolean, iceOpen: boolean) {
  const order = mobs.filter(m => m.hp && (m.target || m.kind === 'warden')).sort((a, b) => a.id.localeCompare(b.id));
  for (const m of order) {
    if (!movable(m)) continue;
    let x = 0, z = 0;
    const avoid = (p: Point, gap: number, sign: number) => {
      if (Math.abs(p.x - m.x) >= gap || Math.abs(p.z - m.z) >= gap) return;
      const d = distance(p, m);
      if (d >= gap) return;
      const correction = (gap - d) * 0.5;
      x += (d > 1e-6 ? (m.x - p.x) / d : sign) * correction;
      if (d > 1e-6) z += ((m.z - p.z) / d) * correction;
    };
    for (const other of order) if (m !== other) avoid(other, other.kind === 'warden' ? 1.15 : 0.74, m.id < other.id ? -1 : 1);
    for (const p of people) avoid(p, 0.65, 1);
    if (x || z) displace(m, Math.atan2(x, z), Math.min(0.07, Math.hypot(x, z)), area, winter, iceOpen);
  }
}

/** Seconds for which whoever was felled is still seen. The heavy ones take longer to go down. A small one that stayed for longer would be
 * struck once more by whoever takes it for a foe. */
const FALLS: Partial<Record<Kind, number>> = { brute: 0.9, warden: 1.8 };
export const fallTime = (kind: Kind, calm: boolean) => (calm ? 0.24 : (FALLS[kind] ?? 0.65));
/** How far he has burnt away by then, or nothing once he is gone. */
export function fallen(seconds: number, kind: Kind, calm: boolean) {
  const t = seconds / fallTime(kind, calm);
  if (t >= 1) return;
  return { dissolve: Math.max(0, (t - 0.36) / 0.64) };
}
