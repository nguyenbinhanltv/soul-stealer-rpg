/**
 * Hộ Pháp, the guardians. The soul of a lord who has fallen by the last stroke is not devoured: it serves him from then on. One Flash
 * calls one of them, in turn, and he does what he is known for, once. The warden rises at his back and sweeps the pond. His reflection
 * goes through a whole crowd, and all of them are struck as its sword goes home. The dragon leaps over his head and hunts among them. The
 * giant gets up behind him, no more than light this time, and brings his palms together where they stand closest. The fox sits down
 * behind him, and a fire leaves each of her nine tails and finds somebody.
 */
import { freeSpot } from './arena';
import { partOf, strikeEnemy } from './combat';
import { ARENA, GUARD, isBoss, isLord, TICK, TOLL } from './config';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { hasEnded } from './fist';
import { toss, within } from './forms';
import { shatterBolts } from './hazards';
import { countDown, EPSILON, length, lerp, smoothstep, turnBetween, turnTowards } from './math';
import { powerOf } from './progression';
import { hasBurst } from './seal';
import { strikeBell } from './toll';
import type { GuardianState, LordKind } from './types';
import { emit, findEnemy, type Enemy, type World } from './world';

/** A dragon would rather go straight on than turn round: metres that a radian is worth. */
const STUBBORN = 2.2;
/** The reflection goes this much further, in metres, for everybody who stands close to one, up to so many of them. */
const DRAWN = 1.6;
const FEW = 4;
/** From one point of a five-pointed star to the next but one, as seen from its middle. */
const STAR = Math.PI * 0.8;
/** Seconds in which the dragon has risen as high as it goes. */
const LEAPS = 0.36;

/** Another soul in his service. One he has taken before comes back rested, and is next. */
export function takeLord(w: World, kind: LordKind): void {
  const { guard } = w.state;
  if (!guard.lords.includes(kind)) guard.lords.push(kind);
  guard.next = guard.lords.indexOf(kind);
  guard.restLeft = 0;
}

/** Whoever is there goes at once. */
export function dismiss(w: World): void {
  w.state.guard.guardian = null;
}

const canBeStruck = (enemy: Enemy) => isHittable(enemy) && enemy.anim !== 'spawn';

/** Everyone a guardian could go for, from the closest on. */
function preyAround(w: World, x: number, z: number, reach: number): Enemy[] {
  const near: { enemy: Enemy; gap: number }[] = [];
  for (const enemy of w.state.enemies) {
    const gap = length(enemy.x - x, enemy.z - z) - enemy.radius;
    if (canBeStruck(enemy) && gap <= reach) near.push({ enemy, gap });
  }
  return near.sort((a, b) => a.gap - b.gap).map(({ enemy }) => enemy);
}

/** The way to look from there to have as many as possible in a sweep that wide. */
function thickOf(prey: readonly Enemy[], x: number, z: number, reach: number, halfAngle: number): number {
  let best = 0;
  let most = -1;
  for (const mark of prey) {
    const heading = Math.atan2(mark.x - x, mark.z - z);
    let worth = 0;
    for (const enemy of prey) {
      const dx = enemy.x - x;
      const dz = enemy.z - z;
      if (within({ range: reach, halfAngle, halfWidth: 0 }, length(dx, dz), turnBetween(heading, Math.atan2(dx, dz)), enemy.radius)) worth += isBoss(enemy) ? GUARD.lordly : 1;
    }
    if (worth <= most) continue;
    most = worth;
    best = heading;
  }
  return best;
}

/** One Flash has told: whose turn it is comes, if there is anybody to come for. */
function call(w: World): void {
  const { guard, player } = w.state;
  if (guard.lords.length === 0 || guard.restLeft > 0 || guard.guardian) return;
  const kind = guard.lords[guard.next];
  const { sees, halfAngle } = GUARD[kind];
  const prey = preyAround(w, player.x, player.z, sees);
  if (prey.length === 0) return;
  guard.next = (guard.next + 1) % guard.lords.length;
  guard.rest = guard.restLeft = GUARD.rest[guard.lords.length - 1];
  const facing = thickOf(prey, player.x, player.z, sees, halfAngle);
  const behind = kind === 'rival' ? 0 : GUARD[kind].behind;
  const x = player.x - Math.sin(facing) * behind;
  const z = player.z - Math.cos(facing) * behind;
  const y = kind === 'dragon' ? GUARD.dragon.deep : 0;
  guard.guardian = { kind, time: 0, x, y, z, px: x, py: y, pz: z, facing, way: [], done: false };
  w.guarded.length = 0;
  emit(w, { type: 'guardRise', kind, x, z, facing });
}

/** He takes what is left of a lord, and calls for one of them. Both follow from what has happened since the event with this index. */
function listen(w: World, from: number): void {
  let calls = false;
  // Whoever has just been taken will not be there a moment later.
  for (let i = from, end = w.events.length; i < end; i++) {
    const event = w.events[i];
    if (event.type === 'issenLand') calls ||= event.count > 0;
    else if (event.type === 'act') calls ||= hasEnded(event) || hasBurst(event);
    if (event.type !== 'lastStroke' || !isLord(event.kind)) continue;
    const first = !w.state.guard.lords.includes(event.kind);
    takeLord(w, event.kind);
    w.state.guard.rest = w.state.guard.restLeft = GUARD.settles;
    emit(w, { type: 'guardTaken', kind: event.kind, x: event.x, z: event.z, facing: findEnemy(w, event.enemyId)?.facing ?? 0, first });
  }
  if (calls) call(w);
}

function strike(w: World, kind: LordKind, enemy: Enemy, dirX: number, dirZ: number, force = 1): boolean {
  const { blow, share } = GUARD[kind];
  const { push, stagger, poise } = blow;
  const damage = force * Math.max(blow.damage * powerOf(w), enemy.maxHp * partOf(enemy, share));
  return strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise, crit: false, source: 'guard' });
}

/** Whether this one is still there after a blow, and worth another. */
const endures = (kind: 'rival' | 'dragon', enemy: Enemy) => partOf(enemy, GUARD[kind].share) < 1;

/** Once round with a sword as long as he is tall. */
function sweep(w: World, guardian: GuardianState): void {
  const { strikes, reach, halfAngle } = GUARD.warden;
  if (guardian.done || guardian.time < strikes - EPSILON) return;
  guardian.done = true;
  const { x, z, facing } = guardian;
  let count = 0;
  for (const enemy of w.state.enemies) {
    const dx = enemy.x - x;
    const dz = enemy.z - z;
    if (within({ range: reach, halfAngle, halfWidth: 0 }, length(dx, dz), turnBetween(facing, Math.atan2(dx, dz)), enemy.radius) && canBeStruck(enemy) && strike(w, 'warden', enemy, dx, dz)) count++;
  }
  const bellX = TOLL.x - x;
  const bellZ = TOLL.z - z;
  if (within({ range: reach, halfAngle, halfWidth: 0 }, length(bellX, bellZ), turnBetween(facing, Math.atan2(bellX, bellZ)), TOLL.radius)) strikeBell(w, 'blow', bellX, bellZ);
  emit(w, { type: 'guardStrike', kind: 'warden', x, z, facing, count });
}

/** Whom the reflection goes through next: somebody close, and rather one in a crowd than one who stands alone. */
function throughWhom(w: World, { x, z }: GuardianState): Enemy | null {
  const { leap, crowd } = GUARD.rival;
  const left = preyAround(w, x, z, ARENA.radius * 2).filter(({ id }) => !w.guarded.includes(id));
  let best: Enemy | null = null;
  let least = Infinity;
  for (const mark of left) {
    const gap = length(mark.x - x, mark.z - z) - mark.radius;
    // From here on they are all too far.
    if (gap > leap) break;
    const others = left.filter((other) => other !== mark && length(other.x - mark.x, other.z - mark.z) <= crowd).length;
    const cost = gap - DRAWN * Math.min(FEW, others);
    if (cost >= least) continue;
    best = mark;
    least = cost;
  }
  return best;
}

/** With nobody new left: the last of those it has been through who endures it. */
function throughAgain(w: World, { x, z, way }: GuardianState): Enemy | null {
  for (let i = way.length - 1; i >= 0; i--) {
    const enemy = findEnemy(w, way[i].enemyId);
    if (enemy && canBeStruck(enemy) && endures('rival', enemy) && length(enemy.x - x, enemy.z - z) - enemy.radius <= GUARD.rival.leap) return enemy;
  }
  return null;
}

/** From one to the next, past each of them. When the sword is home, all of them feel it. */
function pass(w: World, guardian: GuardianState): void {
  const { starts, every, most, beyond, again, lands } = GUARD.rival;
  const { way } = guardian;
  if (guardian.done) return;
  if (way.length < most && guardian.time >= starts + way.length * every - EPSILON) {
    const fresh = throughWhom(w, guardian);
    const next = fresh ?? throughAgain(w, guardian);
    if (next) {
      const past = next.radius + beyond;
      const out = fresh ? Math.atan2(next.x - guardian.x, next.z - guardian.z) : Math.atan2(guardian.x - next.x, guardian.z - next.z) + STAR;
      const spot = freeSpot(next.x + Math.sin(out) * past, next.z + Math.cos(out) * past, next.radius);
      const heading = Math.atan2(spot.x - guardian.x, spot.z - guardian.z);
      emit(w, { type: 'guardPass', fromX: guardian.x, fromZ: guardian.z, x: spot.x, z: spot.z, facing: heading, count: way.length + 1 });
      guardian.facing += turnBetween(guardian.facing, heading);
      guardian.x = spot.x;
      guardian.z = spot.z;
      way.push({ enemyId: next.id, x: spot.x, z: spot.z });
      if (fresh) w.guarded.push(next.id);
      return;
    }
  }
  if (guardian.time < starts + Math.max(0, way.length - 1) * every + lands - EPSILON) return;
  guardian.done = true;
  let count = 0;
  for (const id of w.guarded) {
    const enemy = findEnemy(w, id);
    if (!enemy || !canBeStruck(enemy)) continue;
    const cuts = way.filter(({ enemyId }) => enemyId === id).length;
    const first = way.findIndex(({ enemyId }) => enemyId === id);
    const from = first > 0 ? way[first - 1] : w.state.player;
    if (strike(w, 'rival', enemy, way[first].x - from.x, way[first].z - from.z, 1 + again * (cuts - 1))) count++;
  }
  emit(w, { type: 'guardStrike', kind: 'rival', x: guardian.x, z: guardian.z, facing: guardian.facing, count });
}

/** Whom the dragon goes for next: somebody close, and not behind it. */
function nextOf(w: World, { x, z, facing }: GuardianState): Enemy | null {
  let best: Enemy | null = null;
  let least = Infinity;
  for (const enemy of w.state.enemies) {
    if (!canBeStruck(enemy) || w.guarded.includes(enemy.id)) continue;
    const dx = enemy.x - x;
    const dz = enemy.z - z;
    const cost = length(dx, dz) + STUBBORN * Math.abs(turnBetween(facing, Math.atan2(dx, dz)));
    if (cost >= least) continue;
    best = enemy;
    least = cost;
  }
  return best;
}

/** How high its head is: out of the water, over the ronin, down among them, and under again. */
function heightAt(time: number): number {
  const { deep, over, hunts, down, dives, lasts } = GUARD.dragon;
  if (time < LEAPS) return lerp(deep, over, Math.sin((time / LEAPS) * (Math.PI / 2)));
  if (time < down) return lerp(over, hunts, smoothstep((time - LEAPS) / (down - LEAPS)));
  return time < dives ? hunts : lerp(hunts, deep, smoothstep((time - dives) / (lasts - dives)));
}

function hunt(w: World, guardian: GuardianState): void {
  const { speed, turn, down, dives, width, returns } = GUARD.dragon;
  const { time } = guardian;
  for (let i = w.guarded.length - 1; i >= 0; i--) {
    const bitten = findEnemy(w, w.guarded[i]);
    if (!bitten || (endures('dragon', bitten) && length(bitten.x - guardian.x, bitten.z - guardian.z) - bitten.radius > returns)) w.guarded.splice(i, 1);
  }
  const prey = time > LEAPS && time < dives ? nextOf(w, guardian) : null;
  if (prey) guardian.facing = turnTowards(guardian.facing, Math.atan2(prey.x - guardian.x, prey.z - guardian.z), 1, turn * TICK);
  guardian.x += Math.sin(guardian.facing) * speed * TICK;
  guardian.z += Math.cos(guardian.facing) * speed * TICK;
  guardian.y = heightAt(time);
  // Beyond the rim there is only reed and stone.
  const out = length(guardian.x, guardian.z) / ARENA.radius;
  if (out > 1) {
    guardian.x /= out;
    guardian.z /= out;
  }
  if (time < down * 0.7 || time >= dives) return;
  shatterBolts(w, guardian.x, guardian.z, width);
  let count = 0;
  for (const enemy of w.state.enemies) {
    if (!canBeStruck(enemy) || w.guarded.includes(enemy.id) || length(enemy.x - guardian.x, enemy.z - guardian.z) - enemy.radius > width) continue;
    w.guarded.push(enemy.id);
    if (!strike(w, 'dragon', enemy, Math.sin(guardian.facing), Math.cos(guardian.facing))) continue;
    toss(w, enemy);
    count++;
  }
  if (count > 0) emit(w, { type: 'guardStrike', kind: 'dragon', x: guardian.x, z: guardian.z, facing: guardian.facing, count });
}

/** Whom his palms would find in the best of company. */
function thickest(w: World, { x, z }: GuardianState): Enemy | null {
  const { sees, behind, radius } = GUARD.giant;
  const prey = preyAround(w, x, z, sees + behind);
  let best: Enemy | null = null;
  let most = 0;
  for (const mark of prey) {
    let worth = 0;
    for (const enemy of prey) if (length(enemy.x - mark.x, enemy.z - mark.z) - enemy.radius <= radius) worth += isBoss(enemy) ? GUARD.lordly : 1;
    if (worth <= most) continue;
    best = mark;
    most = worth;
  }
  return best;
}

/** His hands go to either side of them, and meet. */
function clap(w: World, guardian: GuardianState): void {
  const { aims, strikes, radius, sees } = GUARD.giant;
  const { way, time, x, z, facing } = guardian;
  if (guardian.done) return;
  if (way.length === 0) way.push({ enemyId: 0, x: x + Math.sin(facing) * sees, z: z + Math.cos(facing) * sees });
  const [spot] = way;
  if (time < aims) {
    const held = findEnemy(w, spot.enemyId);
    const mark = held && canBeStruck(held) ? held : thickest(w, guardian);
    if (mark) Object.assign(spot, { enemyId: mark.id, x: mark.x, z: mark.z });
  }
  if (time < strikes - EPSILON) return;
  guardian.done = true;
  let count = 0;
  for (const enemy of w.state.enemies) {
    const dx = spot.x - enemy.x;
    const dz = spot.z - enemy.z;
    if (length(dx, dz) - enemy.radius <= radius && canBeStruck(enemy) && strike(w, 'giant', enemy, dx, dz)) count++;
  }
  const bellX = TOLL.x - spot.x;
  const bellZ = TOLL.z - spot.z;
  if (length(bellX, bellZ) <= radius + TOLL.radius) strikeBell(w, 'blow', bellX, bellZ);
  emit(w, { type: 'guardStrike', kind: 'giant', x: spot.x, z: spot.z, facing, count });
}

/** Whom the next of her fires is for: whoever has had the fewest of them, and of these the closest. */
function forWhom(w: World, { way }: GuardianState): Enemy | null {
  const { player } = w.state;
  let best: Enemy | null = null;
  let fewest = Infinity;
  for (const enemy of preyAround(w, player.x, player.z, GUARD.fox.sees)) {
    // A lord may have more of them than his people.
    const had = way.filter(({ enemyId }) => enemyId === enemy.id).length / (isBoss(enemy) ? GUARD.lordly : 1);
    if (had >= fewest) continue;
    best = enemy;
    fewest = had;
  }
  return best;
}

/** One fire after the other leaves her tails. Each is on its way for a moment, and goes out if there is nobody left where it arrives. */
function kindle(w: World, guardian: GuardianState): void {
  const { every, fires, flies, starts } = GUARD.fox;
  const { facing, time, way, x, z } = guardian;
  if (way.length < fires && time >= starts + way.length * every - EPSILON) {
    const mark = forWhom(w, guardian);
    way.push(mark ? { enemyId: mark.id, x: mark.x, z: mark.z } : { enemyId: 0, x: x + Math.sin(facing) * GUARD.fox.sees, z: z + Math.cos(facing) * GUARD.fox.sees });
  }
  // How many have arrived by now, and by the tick before. There is more than one tick between two of them.
  const arrived = (at: number) => Math.min(way.length, Math.max(0, Math.floor((at - starts - flies) / every + EPSILON) + 1));
  const due = arrived(time) - 1;
  if (due < arrived(time - TICK)) return;
  const spot = way[due];
  const enemy = findEnemy(w, spot.enemyId);
  if (enemy) Object.assign(spot, { x: enemy.x, z: enemy.z });
  const count = enemy && canBeStruck(enemy) && strike(w, 'fox', enemy, spot.x - x, spot.z - z) ? 1 : 0;
  guardian.done = due === fires - 1;
  if (count > 0) emit(w, { type: 'guardStrike', kind: 'fox', x: spot.x, z: spot.z, facing: Math.atan2(spot.x - x, spot.z - z), count });
}

const ACTS: Record<LordKind, (w: World, guardian: GuardianState) => void> = { warden: sweep, rival: pass, dragon: hunt, giant: clap, fox: kindle };

/** Seconds after which he is gone. The reflection stays for as long as it has been busy. */
export const staysFor = ({ kind, way }: GuardianState): number =>
  kind === 'rival' ? GUARD.rival.starts + Math.max(0, way.length - 1) * GUARD.rival.every + GUARD.rival.lands + GUARD.rival.lasts : GUARD[kind].lasts;

export function updateGuard(w: World, from: number): void {
  const { guard, duel } = w.state;
  // A duel is his alone.
  if (duel) return;
  guard.restLeft = countDown(guard.restLeft);
  const { guardian } = guard;
  if (guardian) {
    guardian.px = guardian.x;
    guardian.py = guardian.y;
    guardian.pz = guardian.z;
    guardian.time += TICK;
    ACTS[guardian.kind](w, guardian);
    if (guardian.time >= staysFor(guardian) - EPSILON) guard.guardian = null;
  }
  listen(w, from);
}
