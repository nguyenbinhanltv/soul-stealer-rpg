/**
 * Thu Phong, the wind of autumn. Every so often it rises over the pond, and the leaves on the stone run ahead of it. While it blows
 * it carries whatever stands loose, the light more than the heavy: with it a blow throws further and a dash goes further, and
 * whoever walks against it hardly gets on. Behind it a whirl of leaves stays on the water. It lifts whoever is light and gets into it, and
 * his steel or his dash sets it off: then it runs that way over the pond, takes everybody along and puts out the fire in the air.
 */
import { freeSpot } from './arena';
import { strikeEnemy } from './combat';
import { ARENA, TICK, WIND, type FormSpec } from './config';
import { interrupt, isAlive, isAloft, isHittable, isSunken } from './enemies/common';
import { Math } from './exact';
import { toss, within } from './forms';
import { shatterBolts } from './hazards';
import { clamp, countDown, EPSILON, length, removeWhere, TAU, turnBetween } from './math';
import { powerOf } from './progression';
import { Rng } from './rng';
import type { EnemyAnim, EnemyKind, SimState, WhirlState, WindState } from './types';
import { emit, nextId, type Enemy, type World } from './world';

type Arc = Pick<FormSpec, 'range' | 'halfAngle' | 'halfWidth'>;

const { whirl: WHIRL, runs: RUNS } = WIND;

/** How far it carries each of them, metres a second. Whoever is not named stands like stone. */
const CARRIES: Partial<Record<EnemyKind, number>> = { husk: 0.8, kasa: 2, wisp: 1.5, toad: 0.45, spider: 0.5, brute: 0.2 };
/** Whoever strikes, or is about to, has a firm stand: what is painted on the ground stays true. */
const LOOSE: ReadonlySet<EnemyAnim> = new Set(['idle', 'move', 'recover', 'hurt', 'stagger']);
/** Nobody in the air has anything to hold on to. */
const AFLOAT = 2;
/** Wandering, a whirl turns this way and that, radians a second, and turns back so far from the middle. */
const WAVERS = 0.9;
const HOME = ARENA.radius - 3.5;
/** One Flash and a ride set it off as well as a dash. */
const RUSHES: ReadonlySet<string> = new Set(['dash', 'issen', 'thrust', 'ride', 'rush', 'shift']);

/** Whether it may blow at all: in autumn, while there is a fight. The flood, the maze and heaven have a weather of their own, and before the soldiers of the night the air stands still. */
export function hasWind({ army, biome, dragon, duel, fox, ordeal, wave }: SimState): boolean {
  if (biome !== 'autumn' || dragon || fox?.maze || ordeal || army) return false;
  return duel !== null || wave.phase === 'fighting' || wave.phase === 'boss';
}

/** 0 calm to 1 at its full strength. While it only rises, it is hardly felt. */
export function forceOf({ phase, age }: Pick<WindState, 'phase' | 'age'>): number {
  if (phase === 'rising') return WIND.breath * clamp(age / WIND.rises, 0, 1);
  if (phase === 'calm') return 0;
  const comes = WIND.breath + (1 - WIND.breath) * clamp(age / WIND.swells, 0, 1);
  return comes * clamp((WIND.blows - age) / WIND.fades, 0, 1);
}

/** How much of it goes along a direction: its force with it, as much below zero against it. */
export function along({ wind }: Pick<SimState, 'wind'>, x: number, z: number): number {
  if (wind.force === 0) return 0;
  const size = length(x, z);
  return size < EPSILON ? 0 : (wind.force * (x * Math.sin(wind.heading) + z * Math.cos(wind.heading))) / size;
}

/** A blow with it throws somebody further, one against it not as far. */
export function gainOf(state: Pick<SimState, 'wind'>, dirX: number, dirZ: number): number {
  const wind = along(state, dirX, dirZ);
  return 1 + wind * (wind > 0 ? WIND.throws.with : WIND.throws.against);
}

/** Share of the pace of whoever walks that way. */
export const paceIn = (state: Pick<SimState, 'wind'>, x: number, z: number) => 1 + WIND.pace * along(state, x, z);

/** His dash goes further with it. It never falls short because of it. */
export const dashIn = (state: Pick<SimState, 'wind'>, x: number, z: number) => 1 + WIND.dash * Math.max(0, along(state, x, z));

/** How fast it carries somebody off, metres a second. */
export function carryOf({ wind }: Pick<SimState, 'wind'>, enemy: Enemy): number {
  if (wind.force === 0 || !LOOSE.has(enemy.anim) || isAloft(enemy) || isSunken(enemy) || enemy.iced > 0) return 0;
  return (CARRIES[enemy.kind] ?? 0) * wind.force * (enemy.thrown > 0 ? AFLOAT : 1);
}

// --- Gusts ------------------------------------------------------------------------

/** What each gust is like follows from the seed and its number alone, with a generator of its own, so that nothing else in the run changes with it. */
function plan(w: World): { rest: number; heading: number; way: number; far: number; sways: number } {
  const { seed, wind } = w.state;
  const rng = new Rng(seed * 6151 + wind.count * 7919 + 17);
  return { rest: rng.range(WIND.rests[0], WIND.rests[1]), heading: rng.range(0, TAU), way: rng.range(0, TAU), far: rng.range(WHIRL.from, WHIRL.to), sways: rng.range(0, TAU) };
}

function turnTo(w: World, phase: WindState['phase']): void {
  const { wind } = w.state;
  wind.phase = phase;
  wind.age = 0;
}

function blow(w: World): void {
  const { wind } = w.state;
  wind.age += TICK;
  if (wind.phase === 'calm') {
    const next = plan(w);
    if (wind.age < next.rest - EPSILON) return;
    turnTo(w, 'rising');
    wind.heading = next.heading;
    emit(w, { type: 'windRise', heading: wind.heading, duration: WIND.rises });
  } else if (wind.phase === 'rising' && wind.age >= WIND.rises - EPSILON) {
    turnTo(w, 'blowing');
    emit(w, { type: 'windBlow', heading: wind.heading, duration: WIND.blows });
  } else if (wind.phase === 'blowing' && wind.age >= WIND.blows - EPSILON) {
    leaveWhirl(w);
    turnTo(w, 'calm');
    wind.count++;
  }
}

/** Whatever there is of it is over. */
function lieDown(w: World): void {
  const { wind } = w.state;
  if (wind.phase === 'calm') return;
  turnTo(w, 'calm');
  wind.count++;
}

/** The season has gone, and nothing of its wind stays behind, even if time stands still for everybody but him. */
export function calmDown(w: World): void {
  const { whirls, wind } = w.state;
  lieDown(w);
  wind.force = 0;
  while (whirls.length > 0) spend(w, whirls[0]);
}

// --- Whirls -----------------------------------------------------------------------

/** What is left of it turns on the spot where the wind let go of it, not right beside him. */
function leaveWhirl(w: World): void {
  const { player, whirls, wind } = w.state;
  const { far, sways, way } = plan(w);
  const x = Math.sin(way) * far;
  const z = Math.cos(way) * far;
  const side = length(x - player.x, z - player.z) < WHIRL.clear ? -1 : 1;
  const spot = freeSpot(x * side, z * side, WHIRL.radius);
  if (whirls.length >= WHIRL.most) spend(w, whirls[0]);
  const whirl: WhirlState = { id: nextId(w), ...spot, px: spot.x, pz: spot.z, heading: wind.heading, sways, age: 0, left: WHIRL.lives, runs: -1, caught: [] };
  whirls.push(whirl);
  emit(w, { type: 'whirl', whirlId: whirl.id, ...spot });
}

function spend(w: World, whirl: WhirlState): void {
  const { id: whirlId, x, z } = whirl;
  whirl.left = 0;
  removeWhere(w.state.whirls, (other) => other === whirl);
  emit(w, { type: 'whirlSpent', whirlId, x, z });
}

/** Off it goes, once. */
function setOff(w: World, whirl: WhirlState, heading: number): void {
  if (whirl.runs >= 0) return;
  whirl.runs = 0;
  whirl.heading = heading;
  whirl.left = RUNS.lasts * (1 + RUNS.further * along(w.state, Math.sin(heading), Math.cos(heading)));
  whirl.caught.length = 0;
  emit(w, { type: 'whirlRuns', whirlId: whirl.id, x: whirl.x, z: whirl.z, heading, duration: whirl.left });
}

/** His katana goes through every whirl in its arc, and sends it the way he cuts. */
export function cutWhirls(w: World, facing: number, arc: Arc): void {
  const { player, whirls } = w.state;
  for (const whirl of whirls) {
    const dx = whirl.x - player.x;
    const dz = whirl.z - player.z;
    if (within(arc, length(dx, dz), turnBetween(facing, Math.atan2(dx, dz)), WHIRL.radius)) setOff(w, whirl, facing);
  }
}

/** The closest one he could cut from where he stands, unless it is behind him: what a slash is for that is meant for nobody. */
export function whirlInReach(w: World, reach: number, heading: number): WhirlState | null {
  const { player, whirls } = w.state;
  let best: WhirlState | null = null;
  let nearest = reach;
  for (const whirl of whirls) {
    const dx = whirl.x - player.x;
    const dz = whirl.z - player.z;
    const gap = length(dx, dz) - WHIRL.radius;
    if (whirl.runs >= 0 || gap > nearest || Math.abs(turnBetween(heading, Math.atan2(dx, dz))) > WHIRL.behind) continue;
    best = whirl;
    nearest = gap;
  }
  return best;
}

/** He goes through it himself, and it goes with him. */
function feelRush(w: World): void {
  const { player, whirls } = w.state;
  if (!RUSHES.has(player.action)) return;
  const heading = player.action === 'dash' ? Math.atan2(player.dashX, player.dashZ) : player.facing;
  for (const whirl of whirls) if (length(whirl.x - player.x, whirl.z - player.z) < WHIRL.radius) setOff(w, whirl, heading);
}

/** On its way it takes everybody along, each of them once. */
function sweep(w: World, whirl: WhirlState): void {
  const { x, z } = whirl;
  const dirX = Math.sin(whirl.heading);
  const dirZ = Math.cos(whirl.heading);
  // Whoever falls may leave something behind, so the list may grow meanwhile.
  for (const enemy of [...w.state.enemies]) {
    if (whirl.caught.includes(enemy.id) || !isAlive(enemy) || !isHittable(enemy) || length(enemy.x - x, enemy.z - z) > RUNS.reach + enemy.radius) continue;
    whirl.caught.push(enemy.id);
    strikeEnemy(w, enemy, { damage: RUNS.damage * powerOf(w), dirX, dirZ, push: RUNS.push, stagger: RUNS.stagger, poise: RUNS.poise, crit: false, source: 'wind' });
    toss(w, enemy);
  }
  shatterBolts(w, x, z, RUNS.reach);
}

/** Left to itself it wanders about, and lifts whoever is light and gets into it. That costs it some of its strength. */
function wander(w: World, whirl: WhirlState): void {
  if (length(whirl.x, whirl.z) > HOME) whirl.heading += turnBetween(whirl.heading, Math.atan2(-whirl.x, -whirl.z)) * 2 * TICK;
  else whirl.heading += Math.sin(whirl.age * WAVERS + whirl.sways) * WAVERS * TICK;
  if (whirl.age < WHIRL.winds) return;
  for (const enemy of w.state.enemies) {
    if (length(enemy.x - whirl.x, enemy.z - whirl.z) > WHIRL.radius || enemy.thrown > 0 || CARRIES[enemy.kind] === undefined) continue;
    toss(w, enemy);
    if (enemy.thrown === 0) continue;
    interrupt(w, enemy, 'stagger', WHIRL.reels);
    whirl.left -= WHIRL.costs;
  }
}

function turnWhirl(w: World, whirl: WhirlState): void {
  const runs = whirl.runs >= 0;
  whirl.age += TICK;
  whirl.left = countDown(whirl.left);
  if (runs) whirl.runs += TICK;
  const speed = runs ? RUNS.speed : WHIRL.wanders;
  whirl.x += Math.sin(whirl.heading) * speed * TICK;
  whirl.z += Math.cos(whirl.heading) * speed * TICK;
  if (runs) sweep(w, whirl);
  else {
    Object.assign(whirl, freeSpot(whirl.x, whirl.z, WHIRL.radius * 0.5));
    wander(w, whirl);
  }
  if (whirl.left <= EPSILON || length(whirl.x, whirl.z) > ARENA.radius) spend(w, whirl);
}

/** Lets time pass for the wind and what it has left behind. */
export function ageWind(w: World, foesMove: boolean): void {
  const { whirls, wind } = w.state;
  for (const whirl of whirls) {
    whirl.px = whirl.x;
    whirl.pz = whirl.z;
  }
  if (!foesMove) return;
  if (hasWind(w.state)) blow(w);
  else lieDown(w);
  wind.force = forceOf(wind);
  for (const whirl of [...whirls]) if (whirls.includes(whirl)) turnWhirl(w, whirl);
}

export function updateWind(w: World, foesMove: boolean): void {
  feelRush(w);
  ageWind(w, foesMove);
}
