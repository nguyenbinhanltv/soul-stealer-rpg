/**
 * Linh Hạc, the spirit crane. It follows him from the fall of his first boss on, circles above him, and watches his back: whoever
 * winds up a blow where he cannot see it is struck out of the air before the blow falls. While nobody does, it looks for prey of its own.
 */
import { strikeEnemy } from './combat';
import { CRANE, isBoss, TICK } from './config';
import { isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { Math } from './exact';
import { covers } from './hazards';
import { approach, clamp, countDown, EPSILON, length, lerp, share, smoothstep, turnBetween } from './math';
import { powerOf } from './progression';
import type { CraneState } from './types';
import { createCrane, emit, findEnemy, type Enemy, type World } from './world';

/** It aims at a point this many radians further round the circle. */
const LEAD = 0.75;
/** How quickly it reaches its height and its speed, per tick, and how quickly it leans into a turn. */
const CLIMBS = share(1.5);
const GATHERS = 14 * TICK;
/** Metres it stays higher for every metre it is away from its circle. */
const SLOPE = 0.2;
const LEANS = share(5);
/** It carries on past whoever it has struck at this speed, and strikes from this far away. */
const PAST = 4.5;
const BEAK = 0.75;

export const isHere = ({ phase }: Pick<CraneState, 'phase'>): boolean => phase !== 'away';

/** In it comes over the water from the side, low enough to be seen. */
export function callCrane(w: World): void {
  const { crane, player } = w.state;
  if (isHere(crane)) return;
  const { aside, height } = CRANE.comes;
  const x = player.x - aside;
  const { z } = player;
  const heading = Math.PI / 2;
  Object.assign(crane, createCrane(), { phase: 'soars', x, y: height, z, px: x, py: height, pz: z, heading, pheading: heading, speed: CRANE.speed, restLeft: CRANE.rest });
  emit(w, { type: 'craneCome', x, y: height, z });
}

function enter(crane: CraneState, phase: CraneState['phase']): void {
  crane.phase = phase;
  crane.phaseTime = 0;
}

/** Before anything moves: where it was. */
export function rememberCrane(crane: CraneState): void {
  crane.px = crane.x;
  crane.py = crane.y;
  crane.pz = crane.z;
  crane.pheading = crane.heading;
  crane.pbank = crane.bank;
  crane.phaseTime += TICK;
}

export function updateCrane(w: World): void {
  const { crane, duel, stats } = w.state;
  if (!isHere(crane)) {
    // A duel is his alone.
    if (stats.bossKills > 0 && !duel) callCrane(w);
    return;
  }
  crane.restLeft = countDown(crane.restLeft);
  if (crane.phase === 'stoops') {
    stoop(w);
    return;
  }
  if (crane.phase === 'strikes') {
    rise(w);
    return;
  }
  soar(w);
  if (crane.restLeft === 0) seek(w);
  else crane.idleFor = 0;
}

/** Without him it keeps circling over the place where he lies. */
export function mournFor(w: World): void {
  const { crane } = w.state;
  if (!isHere(crane)) return;
  if (crane.phase !== 'soars') enter(crane, 'soars');
  soar(w);
}

/** Round and round above him, and after him if he runs or rides. */
function soar(w: World): void {
  const { crane, player, time } = w.state;
  const { radius, height, bob } = CRANE.circle;
  const dx = crane.x - player.x;
  const dz = crane.z - player.z;
  const away = length(dx, dz);
  const ahead = Math.atan2(dx, dz) + LEAD;
  const toX = player.x + Math.sin(ahead) * radius - crane.x;
  const toZ = player.z + Math.cos(ahead) * radius - crane.z;
  const turn = clamp(turnBetween(crane.heading, Math.atan2(toX, toZ)), -CRANE.turn * TICK, CRANE.turn * TICK);
  crane.heading += turn;
  crane.bank += (turn / (CRANE.turn * TICK) - crane.bank) * LEANS;
  const hurry = clamp((away - radius) * 1.1, 0, CRANE.hurries - CRANE.speed);
  crane.speed = approach(crane.speed, CRANE.speed + hurry, GATHERS);
  crane.x += Math.sin(crane.heading) * crane.speed * TICK;
  crane.z += Math.cos(crane.heading) * crane.speed * TICK;
  crane.y += (height + Math.max(0, away - radius) * SLOPE + bob * Math.sin(time * 0.9) - crane.y) * CLIMBS;
}

/** Seconds it would take to be on somebody. */
const timeTo = ({ x, z }: CraneState, enemy: Enemy) => clamp(length(enemy.x - x, enemy.z - z) / CRANE.stoop.speed, CRANE.stoop.least, CRANE.stoop.most);

/** Whether he has this one at his back, or at least out of the corner of his eye. */
function isBehind(w: World, enemy: Enemy): boolean {
  const { x, z, facing } = w.state.player;
  const dx = enemy.x - x;
  const dz = enemy.z - z;
  return dx * Math.sin(facing) + dz * Math.cos(facing) < CRANE.eye * length(dx, dz);
}

/** Somebody who is about to strike him from behind, and can still be stopped. */
function findMenace(w: World): Enemy | null {
  const { crane, enemies } = w.state;
  let first: Enemy | null = null;
  let least = Infinity;
  for (const enemy of enemies) {
    if (enemy.anim !== 'windup' || enemy.steadyLeft > 0 || isBoss(enemy) || enemy.kind === 'gate' || !isHittable(enemy)) continue;
    const left = enemy.animDuration - enemy.animTime;
    if (left < timeTo(crane, enemy) + CRANE.stoop.spare || left > least || !isBehind(w, enemy)) continue;
    if (enemy.warning && !covers(w, enemy.warning)) continue;
    first = enemy;
    least = left;
  }
  return first;
}

/** Whoever keeps out of his reach, lanterns before all others. */
function findPrey(w: World): Enemy | null {
  const { crane, enemies, player } = w.state;
  let best: Enemy | null = null;
  let most = -Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy) || enemy.anim === 'spawn' || isBarred(enemy) || length(enemy.x - crane.x, enemy.z - crane.z) > CRANE.stoop.range) continue;
    const worth = length(enemy.x - player.x, enemy.z - player.z) + (enemy.kind === 'wisp' ? 20 : 0) - (isBoss(enemy) ? 20 : 0);
    if (worth <= most) continue;
    best = enemy;
    most = worth;
  }
  return best;
}

function seek(w: World): void {
  const { crane } = w.state;
  const menace = findMenace(w);
  crane.idleFor += TICK;
  const target = menace ?? (crane.idleFor >= CRANE.patience ? findPrey(w) : null);
  if (!target) return;
  crane.targetId = target.id;
  crane.guards = menace !== null;
  crane.idleFor = 0;
  Object.assign(crane.from, { x: crane.x, y: crane.y, z: crane.z });
  crane.arrives = timeTo(crane, target);
  enter(crane, 'stoops');
  emit(w, { type: 'craneStoop', enemyId: target.id, guards: crane.guards });
}

/** Wings back, and down on him. It follows whoever it is after to the end. */
function stoop(w: World): void {
  const { crane } = w.state;
  const target = findEnemy(w, crane.targetId);
  if (!target || !isHittable(target)) {
    // Somebody else was quicker.
    crane.targetId = 0;
    enter(crane, 'strikes');
    return;
  }
  const { from } = crane;
  const part = clamp(crane.phaseTime / crane.arrives, 0, 1);
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const way = Math.max(0.01, length(dx, dz));
  const reach = Math.max(0, way - target.radius - BEAK);
  const along = part * part * (0.35 + 0.65 * part);
  crane.x = from.x + (dx / way) * reach * along;
  crane.z = from.z + (dz / way) * reach * along;
  crane.y = lerp(from.y, target.y + target.height * 0.75 + 0.35, smoothstep(part) * part);
  const turn = turnBetween(crane.heading, Math.atan2(dx, dz)) * 0.3;
  crane.heading += turn;
  crane.bank += (0 - crane.bank) * LEANS * 2;
  if (part < 1 - EPSILON) return;
  const { damage, push, stagger, poise } = CRANE.strike;
  const { guards } = crane;
  strikeEnemy(w, target, { damage: damage * powerOf(w), dirX: dx, dirZ: dz, push, stagger, poise, crit: false, source: 'crane' });
  emit(w, { type: 'craneStrike', enemyId: target.id, x: target.x, y: target.y + target.height * 0.7, z: target.z, dirX: dx / way, dirZ: dz / way, guards });
  crane.targetId = 0;
  enter(crane, 'strikes');
}

/** Beats itself up into the air again. */
function rise(w: World): void {
  const { crane } = w.state;
  crane.speed = PAST * smoothstep(crane.phaseTime / CRANE.rises);
  crane.x += Math.sin(crane.heading) * crane.speed * TICK;
  crane.z += Math.cos(crane.heading) * crane.speed * TICK;
  crane.y += (CRANE.circle.height - crane.y) * CLIMBS * 1.6;
  if (crane.phaseTime < CRANE.rises - EPSILON) return;
  crane.restLeft = CRANE.rest;
  enter(crane, 'soars');
}
