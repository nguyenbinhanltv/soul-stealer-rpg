/**
 * Huyền Nguyệt, the dark moon: one cut that opens far from him, across the way he looks, and hangs there. With the same key he shuts it
 * whenever he likes, wherever he is by then, and its horns meet around whoever stands between them. Nothing of it moves him: for that
 * he has the dash.
 */
import { inArc, strike } from './blows';
import { HUYEN_NGUYET as MOON, TICK } from './config';
import { isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { Math } from './exact';
import { force } from './force';
import { EPSILON, length, turnBetween } from './math';
import { sweepPlace } from './sweep';
import type { HungState, PlayerInput, PlayerState } from './types';
import { setAction } from './vitals';
import { emit, findEnemy, type Enemy, type Player, type World } from './world';

const CUT = force('halfmoon', MOON.cut.damage, MOON.cut.push, MOON.cut.stagger, MOON.cut.poise);
const CLOSE = force('halfmoon', MOON.close.damage, MOON.close.push, MOON.close.stagger, MOON.close.poise);

/** Neither a dash nor the ten thousand swords cut it short before this. */
export const isCutting = ({ action, actionTime }: Readonly<PlayerState>) => action === 'moon' && actionTime < MOON.frees * TICK - EPSILON;
/** The key would shut it. */
export const canShut = ({ hung }: Readonly<PlayerState>) => !!hung && hung.called < 0;

/** With his hands free, or with a cut behind him that has landed. */
const isFree = ({ action, slashLanded }: Player) => action === 'idle' || action === 'run' || action === 'sheathe' || action === 'recall' || (action === 'slash' && slashLanded);
const steers = ({ moveX, moveZ }: PlayerInput) => length(moveX, moveZ) > 0.1;

/** Tells the page how far it has come: where it hangs, and which way he looked when he cut it. */
function tell(w: World, { x, z, facing }: HungState, stage: number, count = 0): void {
  emit(w, { type: 'act', skill: 'moon', stage, x, z, toX: x + Math.sin(facing), toZ: z + Math.cos(facing), facing, family: 'slash', count });
}

/** The one he has picked, or else the nearest within reach, but nobody he steers away from. Doors come last. */
function preyOf(w: World, input: PlayerInput): Enemy | null {
  const { player, enemies, lockId } = w.state;
  const heading = Math.atan2(input.moveX, input.moveZ);
  let best: Enemy | null = null;
  let closest = Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy)) continue;
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const gap = length(dx, dz) - enemy.radius;
    if (gap > MOON.far || (steers(input) && gap > EPSILON && Math.abs(turnBetween(heading, Math.atan2(dx, dz))) > MOON.cone)) continue;
    const score = gap + (isBarred(enemy) ? MOON.far : 0) - (w.volley.manualLock && enemy.id === lockId ? MOON.picked : 0);
    if (score >= closest) continue;
    best = enemy;
    closest = score;
  }
  return best;
}

/** Until it opens it is where that one is, across the way to him. */
function follow({ player }: World['state'], moon: HungState, prey: Enemy): void {
  const dx = prey.x - player.x;
  const dz = prey.z - player.z;
  moon.x = prey.x;
  moon.z = prey.z;
  if (length(dx, dz) > 0.3) moon.facing = Math.atan2(dx, dz);
}

/** The key is down, or was a moment ago. Asked on every tick, whatever he does, so its clocks run on here. */
export function tryMoon(w: World, input: PlayerInput): void {
  const { player, phase } = w.state;
  const { hung } = player;
  if (hung) {
    hung.age++;
    if (hung.called >= 0) hung.called++;
    hung.over ||= !!input.thrust;
    player.thrustBuffer = 0;
    if (hung.age < MOON.opens) {
      const prey = findEnemy(w, hung.foe);
      if (prey && isHittable(prey) && length(prey.x - player.x, prey.z - player.z) - prey.radius <= MOON.far + 1) follow(w.state, hung, prey);
    } else if (hung.over && hung.called < 0 && hung.age > MOON.opens) call(w, hung);
    return;
  }
  if (player.thrustBuffer <= 0 || player.moonLeft > 0 || player.heldBy !== 0 || phase !== 'playing' || !isFree(player)) return;
  const prey = preyOf(w, input);
  const facing = steers(input) ? Math.atan2(input.moveX, input.moveZ) : player.facing;
  const moon: HungState = { x: player.x + Math.sin(facing) * MOON.ahead, z: player.z + Math.cos(facing) * MOON.ahead, facing, age: 0, called: -1, foe: prey?.id ?? 0, over: false };
  if (prey) follow(w.state, moon, prey);
  player.hung = moon;
  player.thrustBuffer = 0;
  player.moonLeft = MOON.rests * TICK;
  setAction(player, 'moon', MOON.lasts * TICK);
  emit(w, { type: 'act', skill: 'moon', stage: MOON.stages.begins, x: player.x, z: player.z, toX: moon.x, toZ: moon.z, facing: moon.facing, family: 'slash', count: 0 });
}

/** He beckons, if he has a hand free, and nothing takes it back. */
function call(w: World, moon: HungState): void {
  const { player } = w.state;
  const { action } = player;
  moon.called = 0;
  if (action === 'idle' || action === 'run' || action === 'sheathe' || action === 'recall') setAction(player, 'cast', MOON.shut.lasts * TICK);
  tell(w, moon, MOON.stages.called);
}

/** It opens across the way he looks, and everybody between its horns is cut. */
export function openMoon(w: World): void {
  const { hung, x, z } = w.state.player;
  if (!hung || hung.age !== MOON.opens) return;
  const { wide, deep } = MOON;
  const side = hung.facing + Math.PI / 2;
  const horn = { x: hung.x - Math.sin(side) * wide, z: hung.z - Math.cos(side) * wide };
  const line = { range: 2 * wide, halfAngle: 0, halfWidth: deep };
  const count = strike(w, inArc(w, horn.x, horn.z, side, line), CUT, x, z);
  sweepPlace(w, side, line, horn);
  tell(w, hung, MOON.stages.opens, count);
}

/** Everybody else has moved. It shuts around those who stand in it, or fades. */
export function hangMoon(w: World): void {
  const { player } = w.state;
  const { hung } = player;
  if (!hung) return;
  // Struck, or gone after something else, before it was there: that is none, and cost him only half.
  if (hung.age < MOON.opens) {
    if (player.action !== 'moon') breakMoon(w);
    return;
  }
  const { closes, radius } = MOON.shut;
  if (hung.called === closes) {
    const all = { range: radius, halfAngle: Math.PI, halfWidth: 0 };
    const count = strike(w, inArc(w, hung.x, hung.z, 0, all), CLOSE, hung.x, hung.z);
    sweepPlace(w, hung.facing, all, hung);
    tell(w, hung, MOON.stages.shuts, count);
    player.hung = null;
  } else if (hung.called < 0 && (hung.age >= MOON.opens + MOON.hangs || length(hung.x - player.x, hung.z - player.z) > MOON.holds)) loseMoon(w);
}

/** A blow has thrown him out of it. One that hangs already stays. */
export function breakMoon(w: World): void {
  const { player } = w.state;
  if (!player.hung || player.hung.age >= MOON.opens) return;
  player.moonLeft = Math.min(player.moonLeft, (MOON.rests * TICK) / 2);
  loseMoon(w);
}
export function loseMoon(w: World): void {
  const { player } = w.state;
  const { hung } = player;
  if (!hung) return;
  player.hung = null;
  tell(w, hung, MOON.stages.fades);
}
