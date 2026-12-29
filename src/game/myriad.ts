/**
 * Vạn Kiếm Quy Tông, ten thousand swords return to one. Every fine stroke adds to
 * his sword intent. Once that is full he raises two fingers, and every sword that ever sank
 * in the pond rises to them, rains down on his enemies, and becomes a single one.
 *
 * It runs on a clock of its own, `MyriadState.time`, and what happens when is
 * written in `MYRIAD`. Nothing can touch him until the last blow has fallen.
 */
import { callingOf } from './callings';
import { damageOf, strikeEnemy } from './combat';
import { ARENA, INTENT, MYRIAD, TICK } from './config';
import { isAlive, isHittable } from './enemies/common';
import { dredge, tearFree } from './enemies/mada';
import { Math } from './exact';
import { clamp, countDown, EPSILON, length } from './math';
import { isThrusting } from './thrust';
import type { GameEvent } from './types';
import { setAction } from './vitals';
import { emit, findEnemy, numberOf, type Enemy, type World } from './world';

/** With nobody about, the great sword comes down this far in front of him. */
const AHEAD = 4;
/** Boss or not, whoever has the most life left within its reach is worth it most. A boss counts for this many times its own. */
const LORDLY = 3;
/** He is safe for this much longer than the tick he is in. */
const COVER = TICK * 2;

type Gains = { readonly [T in GameEvent['type']]?: (event: Extract<GameEvent, { type: T }>) => number };

/** What each deed is worth, as a share of a full intent. */
const GAINS: Gains = {
  issenLand: () => INTENT.gains.issen,
  still: () => INTENT.gains.still,
  bellRing: () => INTENT.gains.bell,
  freed: ({ torn }) => (torn ? INTENT.gains.freed : 0),
  boltTurned: () => INTENT.gains.turned,
  parry: () => INTENT.gains.parry,
  dredge: () => INTENT.gains.undone,
  spill: () => INTENT.gains.undone,
  crash: () => INTENT.gains.undone,
  wardBreak: () => INTENT.gains.undone,
  counter: ({ climax }) => (climax ? INTENT.gains.undone : INTENT.gains.counter),
  crescent: () => INTENT.gains.crescent,
  gazeHeld: () => INTENT.gains.held,
  armyBow: () => INTENT.gains.bow,
  recallCleave: () => INTENT.gains.cleave,
  kill: ({ kind }) => (kind === 'gate' ? INTENT.gains.gate : 0),
  devour: ({ value }) => value * INTENT.gains.soul,
};

const worthOf = <E extends GameEvent>(event: E): number => (GAINS[event.type] as ((e: E) => number) | undefined)?.(event) ?? 0;

/** Weighs everything that has happened since the event with this index. */
export function gatherIntent(w: World, from: number): void {
  const { intent, myriad } = w.state;
  if (intent.ready || myriad.active || !callingOf(w).blades) return;
  let gained = 0;
  for (let i = from; i < w.events.length; i++) gained += worthOf(w.events[i]);
  if (gained === 0) return;
  intent.charge = Math.min(1, intent.charge + gained);
  if (intent.charge < 1 - EPSILON) return;
  intent.charge = 1;
  intent.ready = true;
  emit(w, { type: 'intentReady' });
}

/** From the raised hand to the last blow. */
export const isCalling = (w: World) => w.state.myriad.active && w.state.myriad.time < MYRIAD.falls;

/** While they rise, his enemies can hardly move for awe. */
export const isAwed = (w: World) => w.state.myriad.active && w.state.myriad.time < MYRIAD.rises;

/** Raises his hand, whatever he was doing. Returns false as long as his intent is not full. */
export function tryMyriad(w: World): boolean {
  const { player, intent, myriad } = w.state;
  if (w.state.school && (player.action === 'hurt' || player.action === 'slash')) return false;
  if (!intent.ready || myriad.active || (player.action === 'issen' && !player.issen.landed) || isThrusting(player)) return false;
  tearFree(w);
  intent.charge = 0;
  intent.ready = false;
  myriad.active = true;
  myriad.time = 0;
  myriad.preyId = 0;
  myriad.x = player.x;
  myriad.z = player.z;
  player.pushX = player.pushZ = 0;
  setAction(player, 'myriad', MYRIAD.ends);
  emit(w, { type: 'myriad', x: player.x, z: player.z });
  return true;
}

export function updateMyriad(w: World): void {
  const { player, myriad } = w.state;
  if (!myriad.active) return;
  const before = myriad.time;
  myriad.time += TICK;
  const passes = (at: number) => before < at - EPSILON && myriad.time >= at - EPSILON;
  if (isCalling(w)) player.invulnLeft = Math.max(player.invulnLeft, COVER);
  if (passes(MYRIAD.rises)) {
    // Whatever hides beneath comes up with them.
    dredge(w, player.x, player.z, MYRIAD.rain.reach);
    emit(w, { type: 'myriadRise', x: player.x, z: player.z });
  }
  const { from, beats, every } = MYRIAD.rain;
  for (let beat = 0; beat < beats; beat++) if (passes(from + beat * every)) rain(w, beat);
  if (passes(MYRIAD.gathers)) {
    myriad.preyId = worthiest(w)?.id ?? 0;
    myriad.x = clampToArena(player.x + Math.sin(player.facing) * AHEAD);
    myriad.z = clampToArena(player.z + Math.cos(player.facing) * AHEAD);
    follow(w);
    emit(w, { type: 'myriadGather', x: myriad.x, z: myriad.z, radius: MYRIAD.great.radius });
  }
  if (myriad.time > MYRIAD.gathers && myriad.time < MYRIAD.settles) follow(w);
  if (passes(MYRIAD.falls)) fall(w);
  if (passes(MYRIAD.ends)) myriad.active = false;
}

const clampToArena = (value: number) => clamp(value, -ARENA.radius * 0.7, ARENA.radius * 0.7);

/** The place stays under whom it is meant for, until it is settled. */
function follow(w: World): void {
  const { myriad } = w.state;
  const prey = findEnemy(w, myriad.preyId);
  if (!prey) return;
  myriad.x = prey.x;
  myriad.z = prey.z;
}

/** Everyone is struck on every other beat, so the blows do not all fall at once. */
function rain(w: World, beat: number): void {
  const { player, enemies } = w.state;
  const damage = powerOfAll(w) * MYRIAD.rain.damage;
  const { push, stagger, poise, reach } = MYRIAD.rain;
  for (const enemy of enemies) {
    if ((numberOf(w, enemy.id) + beat) % 2 !== 0) continue;
    const dirX = enemy.x - player.x;
    const dirZ = enemy.z - player.z;
    if (length(dirX, dirZ) - enemy.radius > reach) continue;
    strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise, crit: false, source: 'myriad' });
  }
}

function fall(w: World): void {
  const { x, z } = w.state.myriad;
  const { radius, damage, edge, push, stagger, poise } = MYRIAD.great;
  const whole = powerOfAll(w) * damage;
  // Before the blows, so that whatever draws them knows what they come from.
  emit(w, { type: 'myriadFall', x, z, radius });
  for (const enemy of w.state.enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    const gap = length(dirX, dirZ) - enemy.radius;
    if (gap > radius) continue;
    // All of it in the middle, and less towards the rim.
    const share = 1 - (1 - edge) * clamp(gap / radius, 0, 1);
    strikeEnemy(w, enemy, { damage: whole * share, dirX, dirZ, push, stagger, poise, crit: true, source: 'myriad' });
  }
}

/** Every blade he has lends it its strength. */
function powerOfAll(w: World): number {
  let power = 0;
  for (const blade of w.state.blades) power += damageOf(w, blade);
  return power;
}

/** The one around whom there is most to be felled. */
function worthiest(w: World): Enemy | null {
  const { enemies, boss, player } = w.state;
  let best: Enemy | null = null;
  let most = 0;
  for (const enemy of enemies) {
    if (!isHittable(enemy) || length(enemy.x - player.x, enemy.z - player.z) > MYRIAD.rain.reach) continue;
    let worth = 0;
    for (const other of enemies) {
      if (!isAlive(other) || length(other.x - enemy.x, other.z - enemy.z) > MYRIAD.great.radius) continue;
      worth += other.hp * (other.id === boss?.enemyId ? LORDLY : 1) * (other === enemy ? 1.5 : 1);
    }
    if (worth <= most) continue;
    best = enemy;
    most = worth;
  }
  return best;
}

/** Runs the time down in which a key pressed too early still counts. */
export function heedCall(w: World, pressed: boolean): void {
  const { player } = w.state;
  player.myriadBuffer = pressed ? INTENT.buffer : countDown(player.myriadBuffer);
  if (player.myriadBuffer > 0 && tryMyriad(w)) player.myriadBuffer = 0;
}
