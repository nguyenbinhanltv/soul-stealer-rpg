import type { TelegraphState } from '../game/types';
import { HZ, type Pose } from './protocol';
import { attacks, quake } from './warden';
import { lane, palm } from './bouts';
import { isLord, type Plate } from './lords';
import { array } from './callings';
import { moveOf, notice, second, warning } from './moves';
import { distance, offset, toward, type Point } from './shore';

/** Ticks for which an enemy shows a blow before it lands. */
export const windup = (kind: Pose['kind']) => (kind === 'gate' ? HZ : kind === 'wisp' ? 50 : 40);
/** The same for a fighter in a match. Before a rush sets off or a circle lies there, he is only seen to begin. */
const shown = (a: Pose) => warning(moveOf(a) ?? second[a.calling ?? 'sword']) || notice;
const arc = (kind: Pose['kind']) => (kind === 'warden' ? 1.85 : 1.3);
const gateLength = 8,
  gateWidth = 3;

/** The second button of a fighter in a match, by what he is seen doing. A swordsman's opens ahead of him like a blow. */
const rushes = (a: Pose) => a.calling === 'fist' && (a.anim === 'cast' || a.anim === 'rush');
const draws = (a: Pose) => a.calling === 'seal' && (a.anim === 'cast' || a.anim === 'inscribe');
/** Where a circle lies: as far ahead as its radius tells. */
export const drawnAt = (a: Pose) => offset(a, a.face, a.radius);

/** So many metres behind him somebody he already stands against is hit by a rush as well. */
const close = 0.6;
/** What `threatened` says of a blow or of the second button of a fighter in a match, as pieces of the floor. */
export function plates(a: Pose): Plate[] {
  const { face, radius } = a;
  if (draws(a)) return [{ shape: 'fan', ...drawnAt(a), face, reach: array.radius }];
  if (!rushes(a)) return [{ shape: 'fan', x: a.x, z: a.z, face, reach: radius, half: arc(a.kind) }];
  return [
    { shape: 'lane', ...offset(a, face, -close), face, reach: radius + close, width: 2 * lane },
    // Where he comes to a stop and strikes.
    { shape: 'fan', ...offset(a, face, radius - palm / 2), face, reach: palm / 2 },
  ];
}

export function threatened(a: Pose, p: Point, targeted: boolean) {
  // Their blows are told apart from them, see lords.ts.
  if (isLord(a.kind)) return false;
  if (quake(a)) return distance(a, p) <= a.radius;
  if (draws(a)) return distance(drawnAt(a), p) <= array.radius;
  if (rushes(a)) {
    const d = distance(a, p),
      off = toward(a, p) - a.face,
      along = d * Math.cos(off);
    // Somebody he already stands against is hit as well.
    return along > -close && along < a.radius && Math.abs(d * Math.sin(off)) < lane;
  }
  if (a.kind === 'wisp') return targeted && distance(a, p) < 13;
  if (a.kind === 'gate') return p.z >= a.z && p.z - a.z < gateLength && Math.abs(a.x - p.x) < gateWidth / 2;
  return distance(a, p) <= a.radius && Math.cos(a.face - toward(a, p)) >= Math.cos(arc(a.kind));
}

/** The same attack geometry feeds the authoritative hit test and the arena's ground shader. */
export function telegraph(a: Pose, p: Point, ticks: number, targeted: boolean): TelegraphState | null {
  if (!a.warn || ticks <= 0 || (a.kind === 'wisp' && !targeted)) return null;
  const gate = a.kind === 'gate',
    bolt = a.kind === 'wisp',
    lunge = rushes(a),
    ring = draws(a),
    at = bolt ? p : ring ? drawnAt(a) : a;
  const id =
      a.kind === 'ronin'
        ? [...a.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) & 0x7fffffff, 0)
        : Number(a.id.slice(1)),
    duration = quake(a) ? attacks.ring.ticks :
      a.kind === 'warden' && a.anim === attacks.fan.anim ? attacks.fan.ticks : a.kind === 'ronin' ? shown(a) : windup(a.kind);
  return {
    id,
    ownerId: id,
    shape: gate || lunge ? 'line' : bolt || ring || quake(a) ? 'circle' : 'sector',
    x: at.x,
    z: at.z,
    facing: gate ? 0 : a.face,
    radius: gate ? gateLength : bolt ? 1.25 : ring ? array.radius : a.radius,
    halfAngle: arc(a.kind),
    width: lunge ? 2 * lane : gateWidth,
    time: Math.max(0, duration - ticks) / HZ,
    duration: duration / HZ,
  };
}
