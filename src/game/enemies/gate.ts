/**
 * Quỷ Môn, the gate to the world below. It rises at the edge of the pond and stays where it is. Behind shut doors hardly a blow
 * reaches it. When they open, a cold wind comes out along a strip in front of it, then the drowned, and as long as they stand
 * open it can be struck. Whoever has come through it owes it his soul: that goes back behind the doors, until the gate falls.
 */
import { GATE, TICK, zoneOf } from '../config';
import { Math } from '../exact';
import { inLine, paint } from '../hazards';
import { EPSILON, length } from '../math';
import type { EnemyState } from '../types';
import type { Enemy, World } from '../world';
import { animDone, finishAttack, hurtPlayer, offspring, release, setAnim, spawnEnemy, strikesNow, windUp } from './common';

/** The wind sets out from its threshold, this far in front of its middle, and strikes this long after the doors have burst open. */
const THRESHOLD = 0.7;
const STRIKES_AT = 0.06;
/** They start this far behind the doors, side by side, and come out at a run. */
const BEHIND = 0.7;
const ASIDE = [-0.55, 0.55, 0] as const;
const RUN = 5.5;
/** Seconds until one of them raises its hand. */
const DAZZLED = 0.9;

/** It looks at the middle of the pond, wherever it stands. */
export function plantGate(gate: Enemy): void {
  gate.facing = Math.atan2(-gate.x, -gate.z);
  gate.cooldown = GATE.first;
}

/** Its doors have been smashed in, and will never shut again. */
export const isBroken = ({ kind, wounds }: Pick<EnemyState, 'kind' | 'wounds'>) => kind === 'gate' && wounds >= GATE.cracks;

/** Behind shut doors. */
export const isBarred = (enemy: Pick<EnemyState, 'kind' | 'wounds' | 'anim'>) =>
  enemy.kind === 'gate' && !isBroken(enemy) && (enemy.anim === 'spawn' || enemy.anim === 'idle' || enemy.anim === 'windup');

export function updateGate(w: World, gate: Enemy): void {
  switch (gate.anim) {
    case 'windup':
      if (animDone(gate)) release(w, gate, 'exhale', GATE.open);
      break;
    case 'attack':
      if (strikesNow(w, gate)) blow(w, gate);
      letOut(w, gate);
      if (animDone(gate)) setAnim(gate, 'recover', GATE.shuts);
      break;
    case 'recover':
      if (animDone(gate)) finishAttack(w, gate, w.rng.range(...GATE.rest));
      break;
    default:
      gate.cooldown -= TICK;
      if (gate.cooldown > 0) return;
      windUp(w, gate, 'exhale', GATE.opens);
      gate.warning = paint(w, gate, 'line', ...thresholdOf(gate), gate.facing, GATE.wind.length, GATE.opens + STRIKES_AT, Math.PI, GATE.wind.width);
  }
}

const thresholdOf = ({ x, z, facing }: Enemy): [number, number] => [x + Math.sin(facing) * THRESHOLD, z + Math.cos(facing) * THRESHOLD];

function blow(w: World, gate: Enemy): void {
  if (inLine(w, ...thresholdOf(gate), gate.facing, GATE.wind.length, GATE.wind.width)) hurtPlayer(w, gate);
}

/** One after the other, more of them in later zones, and never more than it can keep an eye on. */
function letOut(w: World, gate: Enemy): void {
  const count = Math.min(GATE.lets.most, Math.floor(GATE.lets.first + GATE.lets.more * (zoneOf(w.state.wave.number) - 1)));
  for (let i = 0; i < count; i++) {
    const at = GATE.lets.from + i * GATE.lets.every;
    if (gate.animTime < at - EPSILON || gate.animTime - TICK >= at - EPSILON) continue;
    if (offspring(w, gate).length < GATE.lets.about) comeOut(w, gate, ASIDE[i % ASIDE.length]);
  }
}

function comeOut(w: World, gate: Enemy, aside: number): void {
  const aheadX = Math.sin(gate.facing);
  const aheadZ = Math.cos(gate.facing);
  const husk = spawnEnemy(w, 'husk', gate.x - aheadX * BEHIND + aheadZ * aside, gate.z - aheadZ * BEHIND - aheadX * aside);
  husk.bornOf = gate.id;
  // Neither its soul nor any glory: whoever wants those has to break the gate.
  husk.souls = husk.points = 0;
  husk.facing = gate.facing;
  husk.vx = aheadX * RUN;
  husk.vz = aheadZ * RUN;
  husk.cooldown = DAZZLED;
  // It does not rise from the water like the others.
  setAnim(husk, 'move');
}

/** Where one may rise: across the pond from the eye of whoever watches, so that its doors can be seen, and away from the ronin. */
export function siteOf(w: World): { x: number; z: number } {
  const { player } = w.state;
  const sites = GATE.angles.map((angle) => ({ x: Math.sin(angle) * GATE.distance, z: Math.cos(angle) * GATE.distance }));
  return w.rng.pick(sites.filter(({ x, z }) => length(x - player.x, z - player.z) >= GATE.clear));
}
