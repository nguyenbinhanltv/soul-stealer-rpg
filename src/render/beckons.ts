/**
 * What on the pond is worth going to while he cannot see it: the great bell, once it has its voice back and there is a crowd to hear it, and
 * the boat of the dead for as long as one of its lanterns hangs. Nothing here is a danger. For those see beyond.ts.
 */
import { FERRY, TOLL } from '../game/config';
import { lampAt } from '../game/ferry';
import type { SimState } from '../game/types';
import type { Point } from './beyond';

/** With so many foes about, the bell is worth the way. */
export const CROWD = 5;
/** And as long as so many are left a sign that stands already stays, so it does not come and go with every one who falls. */
export const REST = 3;
/** Metres above the water at which the bronze of the bell has its middle. */
const HEART = 1.25;

export type BeckonId = 'bell' | 'boat';
export interface Beckon {
  id: BeckonId;
  x: number;
  y: number;
  z: number;
}

/** Whether now is the time to strike the bell. He is told so once in words as well. */
export const callsBell = ({ boss, duel, enemies, toll }: Pick<Readonly<SimState>, 'boss' | 'duel' | 'enemies' | 'toll'>, crowd = CROWD): boolean => toll.charge >= 1 && enemies.length >= crowd && !boss && !duel;

/** All of it that lies beyond the edge of the picture. `beyond` says what does, and `called` whether the sign for the bell stands already. */
export function beckonsOf(sim: Readonly<SimState>, beyond: (x: number, y: number, z: number, id: BeckonId) => boolean, called = false, found: Beckon[] = []): Beckon[] {
  const { ferry, phase, player } = sim;
  found.length = 0;
  if (phase !== 'playing') return found;
  if (callsBell(sim, called ? REST : CROWD) && beyond(TOLL.x, HEART, TOLL.z, 'bell')) found.push({ id: 'bell', x: TOLL.x, y: HEART, z: TOLL.z });
  if (!ferry || ferry.waits > 0) return found;
  // If he can see one of its lanterns he can see the boat. Otherwise the closest is where he has to go.
  let nearest: Beckon | null = null;
  let closest = Infinity;
  for (let lamp = 0; lamp < ferry.lamps.length; lamp++) {
    if (ferry.lamps[lamp]! >= 0) continue;
    const { x, z } = lampAt(ferry, lamp);
    if (!beyond(x, FERRY.height, z, 'boat')) return found;
    const far = Math.hypot(x - player.x, z - player.z);
    if (far >= closest) continue;
    closest = far;
    nearest = { id: 'boat', x, y: FERRY.height, z };
  }
  if (nearest) found.push(nearest);
  return found;
}

/** How much further in, in sizes of a sign, one stands that an arrow points past. */
const LANE = 2.7;

/** How many pixels from him a sign stands that lies this way: at the edge, or a lane further in where one of the arrows is. */
export function laneOf(angle: number, reach: number, size: number, arrows: readonly number[]): number {
  const gap = (size * 2.4) / Math.max(1, reach);
  const crowded = arrows.some((arrow) => Math.abs(Math.atan2(Math.sin(arrow - angle), Math.cos(arrow - angle))) < gap);
  return crowded ? Math.max(0, reach - size * LANE) : reach;
}

/** Where that is in the picture, in pixels from its upper left corner. */
export const placeOf = (from: Readonly<Point>, angle: number, reach: number): Point => ({ x: from.x + Math.sin(angle) * reach, y: from.y - Math.cos(angle) * reach });
