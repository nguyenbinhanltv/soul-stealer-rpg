import type { TelegraphState } from '../game/types';
import { HZ, type Pose } from './protocol';
import { distance, toward, type Point } from './shore';

export const windup = (kind: Pose['kind']) => (kind === 'gate' ? HZ : kind === 'wisp' ? 50 : 40);
const arc = (kind: Pose['kind']) => (kind === 'warden' ? 1.85 : 1.3);
const gateLength = 8,
  gateWidth = 3;

export function threatened(a: Pose, p: Point, targeted: boolean) {
  if (a.kind === 'wisp') return targeted && distance(a, p) < 13;
  if (a.kind === 'gate') return p.z >= a.z && p.z - a.z < gateLength && Math.abs(a.x - p.x) < gateWidth / 2;
  return distance(a, p) <= a.radius && Math.cos(a.face - toward(a, p)) >= Math.cos(arc(a.kind));
}

/** The same attack geometry feeds the authoritative hit test and the arena's ground shader. */
export function telegraph(a: Pose, p: Point, ticks: number, targeted: boolean): TelegraphState | null {
  if (!a.warn || ticks <= 0 || (a.kind === 'wisp' && !targeted)) return null;
  const gate = a.kind === 'gate',
    bolt = a.kind === 'wisp';
  const id =
      a.kind === 'ronin'
        ? [...a.id].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) & 0x7fffffff, 0)
        : Number(a.id.slice(1)),
    duration = windup(a.kind);
  return {
    id,
    ownerId: id,
    shape: gate ? 'line' : bolt ? 'circle' : 'sector',
    x: bolt ? p.x : a.x,
    z: bolt ? p.z : a.z,
    facing: gate ? 0 : a.face,
    radius: gate ? gateLength : bolt ? 1.25 : a.radius,
    halfAngle: arc(a.kind),
    width: gateWidth,
    time: Math.max(0, duration - ticks) / HZ,
    duration: duration / HZ,
  };
}
