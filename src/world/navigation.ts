import type { Area } from './build';
import { camps, winterCamps, distance, lakePlaces, marks, offset, stones, toward, trails, type Point } from './shore';
import { HZ } from './protocol';
import { type Saying, say, spot } from './say';

export type Terrain = { area: Area; winter: boolean; iceOpen: boolean };
export type Walk = {
  target: string;
  path: Point[];
  terrain: string;
  attempts: number;
  since: number;
  last: Point;
  /** Somebody on the move: where they stood when the way was looked for, when that was, and when to give up. */
  after?: { at: Point; sought: number; until: number };
};
/** The landmark by which a deed is remembered. */
export function nearestMark(area: Area, p: Point) {
  const all = marks(area);
  return Object.keys(all).reduce((best, id) => (distance(all[id], p) < distance(all[best], p) ? id : best));
}
function clear(a: Point, b: Point, area: Area, pass: number | undefined) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  if (area === 'lake') {
    if (Math.min(a.z, b.z) >= -9 || Math.max(a.z, b.z) <= -21) return true;
    if (pass === undefined) return false;
    // A segment must enter and leave the gorge inside the same open span.
    for (const z of [Math.max(-21, Math.min(a.z, b.z)), Math.min(-9, Math.max(a.z, b.z))]) {
      const x = dz ? a.x + (dx * (z - a.z)) / dz : a.x;
      if (Math.abs(x - pass) > 4.5) return false;
    }
    return true;
  }
  const dd = dx * dx + dz * dz || 1;
  return !stones.some((s) => {
    const t = Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.z - a.z) * dz) / dd));
    return Math.hypot(a.x + dx * t - s.x, a.z + dz * t - s.z) < Math.min(2.55, distance(a, s) - 0.001);
  });
}
/** A pass that is closed this season is reached at its bank, which is as far as its bamboo needs. */
function bank(start: Point, pass: Point): Point {
  const sides = [-9, -21].map((z) => ({ x: pass.x, z })).filter((p) => distance(p, pass) <= 6);
  return sides.find((p) => p.z < -15 === start.z < -15) ?? sides[0];
}
/** A swordsman can stand closer to a rock, or to the edge of a pass, than any road goes. */
function reachable(p: Point, area: Area, pass: number | undefined): Point {
  if (area === 'lake')
    return pass !== undefined && Math.abs(p.z + 15) < 6
      ? { x: Math.max(pass - 4.4, Math.min(pass + 4.4, p.x)), z: p.z }
      : { x: p.x, z: p.z };
  const rock = stones.find((s) => distance(s, p) < 2.6);
  return rock ? offset(rock, toward(rock, p), 2.6) : { x: p.x, z: p.z };
}
export function routeTo(start: Point, target: string | Point, t: Terrain): Point[] {
  const all = marks(t.area);
  const pass = t.winter ? (t.iceOpen ? lakePlaces.ice.x : undefined) : lakePlaces.crossing.x;
  let goal: Point;
  if (typeof target !== 'string') goal = reachable(target, t.area, pass);
  else if (!Object.hasOwn(all, target)) return [];
  else goal = t.area === 'lake' && target === (t.winter ? 'crossing' : 'ice') ? bank(start, all[target]) : all[target];
  const allowed = (a: Point, b: Point) => clear(a, b, t.area, pass);
  const hazards = (t.area === 'shore' ? camps : winterCamps).filter(
    (p) => distance(p, goal) > 13 && distance(p, start) > 13,
  );
  const extra = (a: Point, b: Point) => {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    let fee = 0;
    for (const h of hazards) {
      const u = Math.max(0, Math.min(1, ((h.x - a.x) * dx + (h.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const clearance = Math.hypot(h.x - a.x - u * dx, h.z - a.z - u * dz);
      if (clearance < 14) fee += (14 - clearance) * 4;
    }
    return fee;
  };
  if (allowed(start, goal) && !extra(start, goal)) return [goal];
  const detours =
    t.area === 'shore'
      ? stones.flatMap((s) => Array.from({ length: 8 }, (_, i) => offset(s, (i * Math.PI) / 4, 3.6)))
      : pass === undefined
        ? []
        : [
            { x: pass, z: -8 },
            { x: pass, z: -22 },
          ];
  const edgePoints = hazards
    .flatMap((p) => [0, 1, 2, 3].map((i) => offset(p, (i * Math.PI) / 2, 16)))
    .filter((p) => Math.abs(p.x) < 110 && Math.abs(p.z) < 95 && (t.area === 'shore' || Math.abs(p.z + 15) >= 6));
  const nodes = [start, goal, ...detours, ...edgePoints, ...trails(t.area, t.winter).flat()];
  const g = nodes.map(() => Infinity),
    parent = nodes.map(() => -1),
    closed = new Set<number>();
  g[0] = 0;
  while (closed.size < nodes.length) {
    let current = -1,
      best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (closed.has(i)) continue;
      const estimate = g[i] + distance(nodes[i], goal);
      if (estimate < best) {
        current = i;
        best = estimate;
      }
    }
    if (current < 0) break;
    if (current === 1) {
      const result: Point[] = [];
      for (let i = 1; i > 0; i = parent[i]) result.unshift(nodes[i]);
      return result;
    }
    closed.add(current);
    for (let j = 0; j < nodes.length; j++) {
      if (closed.has(j)) continue;
      const cost = g[current] + distance(nodes[current], nodes[j]) + extra(nodes[current], nodes[j]);
      if (cost < g[j] && allowed(nodes[current], nodes[j])) {
        parent[j] = current;
        g[j] = cost;
      }
    }
  }
  return [];
}
const terrainId = (t: Terrain) => t.area + Number(t.winter) + Number(t.iceOpen);
export function startWalk(point: Point, target: string, t: Terrain, tick: number): Walk | undefined {
  const path = routeTo(point, target, t);
  if (path.length)
    return { target, path, terrain: terrainId(t), attempts: 0, since: tick, last: { x: point.x, z: point.z } };
}
/** Computes a direction only. Movement still goes through normal server collisions. */
export function steer(p: Point, walk: Walk, t: Terrain, tick: number): Point | Saying {
  if (distance(p, walk.last) >= 0.5) {
    walk.last = { x: p.x, z: p.z };
    walk.since = tick;
  }
  const stuck = tick - walk.since >= 3 * HZ;
  if (terrainId(t) !== walk.terrain || stuck) {
    if (stuck && ++walk.attempts > 2) return say('tidings.wayBlocked');
    walk.path = routeTo(p, walk.target, t);
    if (!walk.path.length) return say('tidings.wayShut');
    walk.since = tick;
    walk.terrain = terrainId(t);
  }
  while (walk.path.length && distance(p, walk.path[0]) < 0.45) walk.path.shift();
  const next = walk.path[0];
  if (!next) return say('tidings.reached', { place: spot(t.area, walk.target) });
  const d = distance(p, next);
  return { x: (next.x - p.x) / d, z: (next.z - p.z) / d };
}

/** How near a walk to somebody comes, how often it may look for the way again, and how long it goes after them. */
export const beside = 3,
  seekEvery = HZ / 2,
  seekFor = 90 * HZ;
export function startFollow(point: Point, target: string, friend: Point, t: Terrain, tick: number): Walk | undefined {
  const path = distance(point, friend) <= beside ? [friend] : routeTo(point, friend, t);
  if (path.length)
    return {
      ...{ target, path, terrain: terrainId(t), attempts: 0, since: tick, last: { x: point.x, z: point.z } },
      after: { at: { x: friend.x, z: friend.z }, sought: tick, until: tick + seekFor },
    };
}
/** Like `steer`, for a walk to somebody who may move. Returns why it ended, or nothing on arrival. */
export function follow(p: Point, walk: Walk, friend: Point, t: Terrain, tick: number): Point | Saying | undefined {
  const after = walk.after!;
  if (distance(p, friend) <= beside) return;
  if (tick >= after.until) return say('tidings.mateTooFar');
  if (distance(p, walk.last) >= 0.5) {
    walk.last = { x: p.x, z: p.z };
    walk.since = tick;
  }
  while (walk.path.length && distance(p, walk.path[0]) < 0.45) walk.path.shift();
  const stuck = tick - walk.since >= 3 * HZ,
    changed = terrainId(t) !== walk.terrain;
  if (tick - after.sought >= seekEvery && (stuck || changed || !walk.path.length || distance(friend, after.at) > 1)) {
    if (stuck && ++walk.attempts > 2) return say('tidings.wayBlocked');
    if (stuck) walk.since = tick;
    walk.path = routeTo(p, friend, t);
    walk.terrain = terrainId(t);
    walk.after = { ...after, at: { x: friend.x, z: friend.z }, sought: tick };
    if (!walk.path.length) return say('tidings.wayShut');
  }
  const next = walk.path[0];
  if (!next) return { x: 0, z: 0 };
  const d = distance(p, next);
  return { x: (next.x - p.x) / d, z: (next.z - p.z) / d };
}
