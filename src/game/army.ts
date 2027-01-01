/**
 * Âm Binh Quá Lộ, the soldiers of the night on the march. In the third wave of a zone they come out of the mist on one side of the
 * pond and go straight across it, over the dais, over whoever stands in their way, friend or foe. A gong goes before them. When it
 * sounds everything holds its breath, and all of them turn their heads. Whoever still moves then is one of the living, and their
 * spears are for him; his flying blades they take for birds. Whoever stands like a stone is one of their own, and at the end the
 * one who leads them bows.
 */
import { ARENA, ARMY, foeDamage, foeHealth, PLAYER, stepOf, TICK, zoneOf } from './config';
import { strikeEnemy } from './combat';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { covers, erase, isDue, paint } from './hazards';
import { approach, countDown, EPSILON, length, removeWhere } from './math';
import type { ArmyState, PlayerAction } from './types';
import { strikePlayer } from './vitals';
import { emit, nextId, type Army, type World } from './world';

/** What the dead take for a sign of life, besides walking. */
const LOUD: ReadonlySet<PlayerAction> = new Set<PlayerAction>(['dash', 'ride', 'issen', 'thrust', 'slash', 'parry', 'rush', 'ward_out', 'quake', 'chain_thrust', 'chain_push', 'chain_whirl', 'shift', 'inscribe', 'grand', 'unseal']);
/** For these he is too quick to be trodden on. */
const SWIFT: ReadonlySet<PlayerAction> = new Set<PlayerAction>(['dash', 'ride', 'issen', 'thrust', 'rush', 'shift']);
/** Nobody treads on what is this high in the air, or this deep in the water. */
const OVER_IT = 0.9;
/** At less than this pace nobody is trodden on. */
const TREADS = 0.4;

const { column, gaze, gong, spear, tread } = ARMY;
const SPEARS = column.filter(({ who }) => who === 'spear');
/** The gong hangs in the middle between its two bearers, and the last of them is this far behind the first. */
const GONG = column.find(({ who }) => who === 'gong')!.behind;
const LORD = column.find(({ who }) => who === 'lord')!.behind;
const LENGTH = Math.max(...column.map(({ behind }) => behind));

/** A wave begins: in some of them they are on their way. From which side follows from the seed alone. */
export function callArmy(w: World, visit = zoneOf(w.state.wave.number)): void {
  const { seed, wave } = w.state;
  if (wave.number < ARMY.first || stepOf(wave.number) !== ARMY.step) return;
  const at = -ARENA.radius - ARMY.beyond;
  w.state.army = {
    id: nextId(w),
    heading: (seed + visit) % 2 === 0 ? ARMY.heading : -ARMY.heading,
    wave: wave.number,
    waits: ARMY.waits,
    at,
    pat: at,
    pace: 0,
    lifts: -1,
    gazes: -1,
    held: 0,
    seen: 0,
    roused: -1,
    bows: -1,
    rest: 0,
    throws: 0,
    next: 0,
    thrown: [],
    trodden: [],
  };
}

/** While they look at him nothing else stirs. */
export const isWatched = ({ state: { army, phase } }: World) => phase === 'playing' && army !== null && army.gazes >= 0;

/** Where somebody marches who goes so far behind the first of them, and so far to the left of the middle. */
export function placeOf({ at, heading }: Pick<ArmyState, 'at' | 'heading'>, behind: number, aside: number): { x: number; z: number } {
  const [x, z] = [Math.sin(heading), Math.cos(heading)];
  return { x: x * (at - behind) + z * aside, z: z * (at - behind) - x * aside };
}

/** Which way to get out of their way, 1 to the left and -1 to the right, if one of them treads on this body, or else 0. */
function underfoot({ at, heading }: Army, body: { x: number; z: number }, radius: number): number {
  const [x, z] = [Math.sin(heading), Math.cos(heading)];
  const behind = at - (body.x * x + body.z * z);
  const aside = body.x * z - body.z * x;
  for (const one of column) if (length(behind - one.behind, aside - one.aside) < one.radius + radius) return aside < 0 ? -1 : 1;
  return 0;
}

// --- The gong ---------------------------------------------------------------------

/** He walks, or does something that only the living do. What he began before it sounded, or a moment after, does not count. */
function stirs({ state: { player } }: World, { gazes }: Army): boolean {
  if (LOUD.has(player.action) && gazes - player.actionTime > gaze.grace) return true;
  return gazes > gaze.grace && length(player.vx, player.vz) > gaze.creeps;
}

function lookAway(army: Army): void {
  army.gazes = -1;
  army.rest = gong.every;
}

function pass(w: World, army: Army): void {
  const { x, z } = w.state.player;
  lookAway(army);
  army.held++;
  emit(w, { type: 'gazeHeld', x, z, held: army.held });
}

/** Runs in his time, as nothing else moves. */
function watch(w: World, army: Army): void {
  army.gazes += TICK;
  if (stirs(w, army)) {
    const { x, z } = w.state.player;
    lookAway(army);
    army.seen++;
    army.roused = 0;
    army.throws = spear.count;
    army.next = 0;
    emit(w, { type: 'armyRoused', x, z });
  } else if (army.gazes >= gaze.lasts - EPSILON) pass(w, army);
}

/** Its bearers are on the pond. */
const isHeard = ({ at }: Army) => Math.abs(at - GONG) < gong.within;

function beat(w: World, army: Army): void {
  const { x, z } = placeOf(army, GONG, 0);
  if (army.lifts >= 0) {
    army.lifts = countDown(army.lifts);
    if (army.lifts > 0) return;
    army.lifts = -1;
    army.gazes = 0;
    emit(w, { type: 'gongSound', x, z });
    return;
  }
  army.rest = countDown(army.rest);
  if (army.rest > 0 || army.throws > 0 || army.thrown.length > 0 || !isHeard(army)) return;
  army.lifts = gong.lifts;
  emit(w, { type: 'gongLift', x, z, duration: gong.lifts });
}

// --- Their spears -----------------------------------------------------------------

function hurl(w: World, army: Army): void {
  if (army.throws === 0) return;
  army.next = countDown(army.next);
  if (army.next > 0) return;
  const { x, z } = w.state.player;
  army.throws--;
  army.next = spear.every;
  army.thrown.push(paint(w, army, 'circle', x, z, 0, spear.radius, spear.falls));
  const from = SPEARS[(army.seen * spear.count + army.throws) % SPEARS.length];
  emit(w, { type: 'spearThrow', from: placeOf(army, from.behind, from.aside), x, z, duration: spear.falls });
}

function land(w: World, army: Army): void {
  const { enemies, player, wave } = w.state;
  for (const mark of army.thrown) {
    if (!isDue(mark)) continue;
    const { x, z, radius } = mark;
    if (covers(w, mark)) strikePlayer(w, 'army', spear.harm * foeDamage(wave.number), player.x - x, player.z - z);
    for (const enemy of enemies) {
      const [dirX, dirZ] = [enemy.x - x, enemy.z - z];
      if (length(dirX, dirZ) > radius + enemy.radius) continue;
      strikeEnemy(w, enemy, { damage: spear.damage * foeHealth(wave.number), dirX, dirZ, push: tread.push, stagger: tread.stagger, poise: tread.poise, crit: false, source: 'army' });
    }
    erase(w, mark);
    emit(w, { type: 'spearFall', x, z, radius });
  }
  removeWhere(army.thrown, isDue);
}

/** They have other things to do than to look for the living. */
function forget(w: World, army: Army): void {
  if (army.gazes >= 0) pass(w, army);
  army.lifts = -1;
  army.throws = 0;
  for (const mark of army.thrown) erase(w, mark);
  army.thrown.length = 0;
}

// --- On the march -----------------------------------------------------------------

function paceOf({ lifts, roused }: Army, fights: boolean): number {
  if (!fights) return ARMY.hurries;
  return (lifts >= 0 && lifts < ARMY.halts) || (roused >= 0 && roused < ARMY.glares) ? 0 : ARMY.speed;
}

const hasRisen = ({ left }: { left: number }) => left <= EPSILON;

/** Over whoever is in their way. */
function trample(w: World, army: Army): void {
  const { enemies, player, wave } = w.state;
  const [ownX, ownZ] = [Math.cos(army.heading), -Math.sin(army.heading)];
  for (const one of army.trodden) one.left -= TICK;
  removeWhere(army.trodden, hasRisen);
  if (army.pace < TREADS) return;
  const way = SWIFT.has(player.action) || player.dodgeLeft > 0 ? 0 : underfoot(army, player, PLAYER.radius);
  if (way !== 0) strikePlayer(w, 'army', tread.harm * foeDamage(wave.number), ownX * way, ownZ * way);
  for (const enemy of enemies) {
    if (!isHittable(enemy) || Math.abs(enemy.y) > OVER_IT || army.trodden.some(({ id }) => id === enemy.id)) continue;
    const side = underfoot(army, enemy, enemy.radius);
    if (side === 0) continue;
    army.trodden.push({ id: enemy.id, left: tread.every });
    strikeEnemy(w, enemy, { damage: tread.damage * foeHealth(wave.number), dirX: ownX * side, dirZ: ownZ * side, push: tread.push, stagger: tread.stagger, poise: tread.poise, crit: false, source: 'army' });
  }
}

/** Once the gong is off the pond: to one of their own, who has never stirred. */
function bow(w: World, army: Army): void {
  if (army.bows >= 0) {
    army.bows += TICK;
    return;
  }
  if (army.held === 0 || army.seen > 0 || army.lifts >= 0 || army.at - GONG < gong.within) return;
  army.bows = 0;
  emit(w, { type: 'armyBow', ...placeOf(army, LORD, 0) });
}

/** One tick. They keep to the time of his foes, except while they look at him. */
export function updateArmy(w: World, foesMove: boolean): void {
  const { army, phase, wave } = w.state;
  if (!army) return;
  const fights = phase === 'playing' && wave.number === army.wave;
  if (!fights) forget(w, army);
  else if (army.gazes >= 0) {
    army.pat = army.at;
    watch(w, army);
    return;
  }
  if (!foesMove) return;
  army.pat = army.at;
  if (army.waits > 0) {
    army.waits -= TICK;
    if (army.waits <= 0) emit(w, { type: 'armyCome', ...placeOf(army, 0, 0), heading: army.heading });
    return;
  }
  army.pace = approach(army.pace, paceOf(army, fights), ARMY.accel * TICK);
  army.at += army.pace * TICK;
  if (army.roused >= 0) army.roused += TICK;
  if (fights) {
    trample(w, army);
    hurl(w, army);
    land(w, army);
    beat(w, army);
  }
  if (phase === 'playing') bow(w, army);
  if (army.at - LENGTH < ARENA.radius + ARMY.beyond) return;
  emit(w, { type: 'armyGone', held: army.held, seen: army.seen });
  w.state.army = null;
}
