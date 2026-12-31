import { randomUUID } from 'node:crypto';
import {
  budget,
  journal,
  nodeFor,
  packed,
  parseHunt,
  type Halt,
  type HuntEvent,
  type HuntView,
  type Trip,
} from '../../src/world/expedition';
import { moves } from '../../src/world/callings';
import { thunder } from '../../src/world/crafts/fist';
import type { Fighter } from '../../src/world/hits';
import { requireRule } from '../../src/world/rules';
import { startWalk, steer } from '../../src/world/navigation';
import { HZ, key, neutral } from '../../src/world/protocol';
import { edge } from '../../src/world/rift';
import { camps, distance, nearer, places, within, type Point } from '../../src/world/shore';
import type { Mob, Zone } from '../../src/world/zone';

export function beginHunt(z: Zone, p: Fighter, arg: string) {
  requireRule(
    z.area === 'shore' &&
      p.session &&
      p.hp > 0 &&
      !p.dead &&
      z.t >= p.combat &&
      p.train <= z.t &&
      p.until <= z.t &&
      z.t >= p.endDash &&
      distance(p, places.gate) > 23 &&
      distance(p, places.boss) > 22,
    'refusals.leaveSpecial',
  );
  const options = parseHunt(p.hero, arg, Date.now());
  p.trip = {
    ...options,
    run: randomUUID(),
    start: z.t,
    index: 0,
    end: z.t + options.minutes * 60 * HZ,
    target: '',
    why: '',
    empty: 0,
    retry: 0,
    waits: 0,
    passed: 0,
    gatherAt: z.t + 300 * HZ,
    stall: z.t,
    nearest: Infinity,
  };
  p.mounted = false;
  p.walk = undefined;
  p.input = neutral();
  p.lastInput = z.t;
  p.slashUntil = p.castUntil = -1;
  p.hitAt = 0;
  p.riposteId = '';
}
/** The same quarter of a second after which held keys are let go. */
const silent = (z: Zone, p: Fighter) => z.t - p.lastInput > 15;
/** The browser says nothing for a moment. The fighter stands still and every clock of the trip stands with it, so the
 * wait brings no reward nearer and costs no time either. */
function rest(p: Fighter, q: Trip) {
  q.start++;
  q.end++;
  q.gatherAt++;
  if (q.empty) q.empty++;
  q.target = '';
  q.path = undefined;
  p.hitAt = 0;
  p.slashUntil = p.castUntil = -1;
}
export function huntView(z: Zone, p: Fighter): HuntView | undefined {
  const q = p.trip;
  if (q)
    return {
      camp: q.route[q.index],
      seconds: Math.max(0, Math.ceil((q.end - z.t) / HZ)),
      state: q.why ? 'về bến' : q.empty || silent(z, p) ? 'chờ' : q.target ? 'đánh' : 'tới bãi',
    };
}
function event(z: Zone, p: Fighter, q: Trip): HuntEvent {
  return {
    id: p.id,
    run: q.run,
    seconds: Math.floor((z.t - q.start) / HZ),
    waits: Math.floor(q.waits / HZ),
    passed: q.passed,
  };
}
export function stopHunt(z: Zone, p: Fighter, reason: Halt) {
  const q = p.trip;
  if (!q) return;
  z.settlements.push({ grants: {}, hunt: { ...event(z, p, q), reason } });
  p.trip = undefined;
  p.input = neutral();
  p.hitAt = 0;
  p.slashUntil = p.castUntil = -1;
}
function home(q: Trip, why: Halt) {
  if (!q.why) q.path = undefined;
  q.target = '';
  q.why = why;
  q.empty = 0;
}
function towards(p: Fighter, m: Point, back = false) {
  const d = Math.max(0.001, distance(p, m)) * (back ? -1 : 1);
  p.input.x = (m.x - p.x) / d;
  p.input.z = (m.z - p.z) / d;
}
function travel(z: Zone, p: Fighter, q: Trip, id: string) {
  const terrain = { area: z.area, winter: z.winter, iceOpen: z.iceOpen };
  q.path ??= startWalk(p, id, terrain, z.t);
  const step = q.path && steer(p, q.path, terrain, z.t);
  if (!step || 'code' in step) return stopHunt(z, p, 'tidings.haltBlocked');
  p.input = { ...step, keys: 0 };
}
/** Enemies come back 75 seconds after they fall, `campRespawn` in src/world/zone.ts. Whoever goes round three camps by
 * hand is back a little later than that, so what they felled stays theirs for as long again. */
const round = 75 * HZ;
/** Enemies stand there, and all of them are somebody else's. */
const yielded = 'tidings.haltYield';
/** Who felled an enemy by hand, and until when it is left to them. The region keeps this and not a trip, or every new
 * trip would begin by taking what somebody has only just left. */
const felled = new WeakMap<Mob, { by: string[]; until: number }>();
/** Once a second is enough, for the fallen lie longer than that. */
export function watchHands(z: Zone) {
  for (const m of z.mobs.values()) {
    if (m.hp > 0) continue;
    const by = Object.keys(m.credit).filter((id) => !m.credit[id].automatic && m.credit[id].damage * 10 >= m.max);
    if (by.length) felled.set(m, { by, until: z.t + round });
  }
}
/** Whether an enemy still belongs to somebody else, who has felled it by hand. */
function kept(m: Mob, p: Fighter, t: number) {
  const f = felled.get(m);
  return !!f && t < f.until && f.by.some((id) => id !== p.id);
}
/** Whether somebody else stands beside it, or is on a trip and after it. */
function claimed(z: Zone, m: Mob, p: Fighter) {
  for (const other of z.people.values())
    if (other !== p && other.session && !other.dead && (other.trip ? other.trip.target === m.id : nearer(m, other, 10))) return true;
  return false;
}
export function directHunt(z: Zone, p: Fighter) {
  const q = p.trip;
  if (!q) return;
  const log = journal(p.hero),
    t = z.t;
  p.input = neutral();
  if (!p.session || t - p.lastInput > 5 * HZ || !p.hero.linked || !log) return stopHunt(z, p, 'tidings.haltLost');
  if (p.dead || p.hp <= 0) return stopHunt(z, p, 'tidings.haltFell');
  if (silent(z, p)) return rest(p, q);
  if (z.area !== 'shore' || distance(p, places.gate) < 22 || distance(p, places.boss) < 21)
    return stopHunt(z, p, 'tidings.haltSpecial');
  if (t >= q.end) home(q, 'tidings.haltTime');
  else if (packed(p.hero)) home(q, 'tidings.haltBag');
  else if (t % HZ === 0 && budget(log, Date.now()).day <= 0) home(q, 'tidings.haltDay');
  else if (!q.why && p.hp * 100 <= q.retreat * p.max) home(q, 'tidings.haltHurt');
  if (!q.why && q.gather) {
    const n = log.reports.find((r) => r.run === q.run)?.amount ?? 0;
    if (q.limit && n >= q.limit) home(q, 'tidings.haltGoods');
    else if (t >= q.gatherAt && q.route.some((i) => nodeFor(q.gather!, i) && distance(p, camps[i]) <= 6)) {
      z.settlements.push({ grants: {}, hunt: { ...event(z, p, q), gather: q.gather } });
      q.gatherAt = t + 300 * HZ;
    }
  }
  if (q.why) {
    if (distance(p, places.dock) > 3) return travel(z, p, q, 'dock');
    if (!q.loop || !['tidings.haltHurt', 'tidings.haltEmpty', yielded].includes(q.why)) return stopHunt(z, p, q.why);
    if (p.hp < p.max || p.combat > t) return;
    q.why = '';
    q.path = undefined;
    q.index = 0;
    q.retry = 0;
  }
  // Only visible windups. Automatic input never queues a guard, parry or dash.
  for (const m of z.mobs.values())
    if (m.warn > t && z.visible(m) && distance(p, m) < m.radius + 0.65) {
      towards(p, m, true);
      return;
    }
  // A rift pays it nothing, so its camp is left out. It steps back from one that opens around it and waits.
  const rift = z.rift?.camp;
  if (q.retry > t) {
    q.waits++;
    if (rift !== undefined && nearer(p, camps[rift], edge + 6)) towards(p, camps[rift], true);
    return;
  }
  let changed = false,
    left = false;
  for (let j = 0; j < q.route.length; j++) {
    const i = q.route[q.index],
      center = camps[i];
    let target: (Point & { id: string }) | undefined;
    let best = Infinity;
    // Somebody who goes round these camps by hand finds them as full as without this hunter. Who felled a single enemy
    // in passing keeps that one, and closes no camp.
    let theirs = 0;
    for (const m of z.mobs.values()) if (within(m.home, center, 8) && kept(m, p, t)) theirs++;
    for (const m of z.mobs.values()) {
      if (
        i === rift ||
        !within(m.home, center, 8) ||
        !z.visible(m) ||
        m.child ||
        m.circle ||
        (m.kind !== 'husk' && m.kind !== 'wisp') ||
        !within(m, center, q.radius)
      )
        continue;
      if (!m.credit[p.id] && (theirs > 1 || kept(m, p, t) || Object.keys(m.credit).length || claimed(z, m, p))) {
        left = true;
        continue;
      }
      const d = m.id === q.target ? -1 : distance(p, m);
      if (d < best) {
        best = d;
        target = m;
      }
    }
    if (target) {
      q.empty = 0;
      if (distance(p, center) > q.radius + 1) {
        q.target = '';
        return travel(z, p, q, 'camp' + i);
      }
      q.path = undefined;
      const d = distance(p, target);
      const { hold } = moves[p.calling],
        // One that keeps his feet where they are is of no use from further away than it goes.
        far = p.calling === 'fist' && p.craft?.still ? thunder.reach : moves[p.calling].far;
      if (target.id !== q.target || d < q.nearest - 0.3 || d < Math.max(2.4, hold + 0.3)) {
        q.stall = t;
        q.nearest = d;
      } else if (t - q.stall > HZ * 6) return stopHunt(z, p, 'tidings.haltBlocked');
      q.target = target.id;
      p.lastActive = t;
      if (d > hold) towards(p, target);
      if (q.cast && d < far && t >= p.cast && t >= p.until) p.input.keys = key.cast;
      return;
    }
    q.target = '';
    q.path = undefined;
    q.index = (q.index + 1) % q.route.length;
    if (!q.empty) changed = true;
  }
  if (changed) q.passed += q.route.length;
  // Nobody is sent home for a minute of it.
  if (rift !== undefined && q.route.includes(rift)) q.empty = 0;
  q.empty ||= t + 1;
  q.retry = t + HZ / 2;
  if (t + 1 - q.empty >= 30 * HZ) home(q, left ? yielded : 'tidings.haltEmpty');
}
