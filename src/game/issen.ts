/**
 * Nhất Thiểm, one flash: whoever reels stands wide open, and a dash at them
 * becomes a single cut from the sheath. He is past them before it is seen, and
 * it only tells once the sword is home again.
 */
import { freeSpot } from './arena';
import { partOf, strikeEnemy } from './combat';
import { GIANT, ISSEN, LAST, PLAYER, TICK } from './config';
import { holdOut } from './enemies/boss';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { flashLamps } from './ferry';
import { partStalks } from './grove';
import { clamp, EPSILON, length, lerp, turnBetween } from './math';
import { addFervor } from './progression';
import { callLightning } from './thunder';
import type { EnemyKind, EnemyState, PlayerState } from './types';
import { setAction } from './vitals';
import { flashWebs } from './webs';
import { emit, findEnemy, type Enemy, type Player, type World } from './world';

/** The small ones fall to anything, so only those worth it are marked. */
const WORTHY: ReadonlySet<EnemyKind> = new Set(['brute', 'gate', 'kasa', 'toad', 'spider', 'mada', 'warden', 'rival', 'dragon', 'giant', 'fox']);
/** Ways past somebody with their back to the rim or a lantern, as angles off the straight one. */
const WAYS_PAST = [0, 0.5, -0.5, 1, -1, 1.5, -1.5];
/** Metres that must lie between him and the edge of whoever he has passed. */
const CLEAR = 0.5;
/** The neck of a dragon lies on the water behind its head, and an arm or the neck of the giant behind whatever he has laid down. So far off it, in radians, he has to come to a stand. */
const OFF_THE_NECK = 0.85;
/** Seconds for which their stagger goes on after the cut, at least. */
const LINGERS = 0.25;

/** Whether one flash would cut it down now. */
export const isBare = ({ kind, trait, anim, severed }: Readonly<EnemyState>) =>
  !severed && (trait !== null || WORTHY.has(kind)) && (anim === 'stagger' || (kind === 'kasa' && anim === 'recover'));

/** Metres from the ronin to its edge. */
const gapTo = (player: Readonly<PlayerState>, enemy: Readonly<EnemyState>) => length(enemy.x - player.x, enemy.z - player.z) - enemy.radius;

/** Close enough for a dash to reach it. */
export const isWithinFlash = (player: Readonly<PlayerState>, enemy: Readonly<EnemyState>) => gapTo(player, enemy) <= (enemy.kneels > 0 ? LAST.reach : ISSEN.reach);

/** Whether the sword would find it. Nothing else touches a lord on his knees. */
const isOpen = (enemy: Enemy) => isBare(enemy) && (isHittable(enemy) || enemy.kneels > 0);

/** On his way, and the cut has not told yet: nothing holds him up or hurts him. */
export const isFlashing = (player: Player) => player.action === 'issen' && !player.issen.landed;

/** Right now going through them, faster than an eye can follow. */
export const isPassing = ({ action, actionTime }: Readonly<PlayerState>) => action === 'issen' && actionTime > ISSEN.draw && actionTime <= ISSEN.draw + ISSEN.pass + TICK;

/** Whether a dash now could become a cut. */
export const isCutReady = (player: Readonly<PlayerState>, enemies: readonly Readonly<EnemyState>[]) =>
  player.dashCooldownLeft === 0 && enemies.some((enemy) => isBare(enemy) && isWithinFlash(player, enemy));

/** Whom a dash along this unit vector is meant for: the one closest to its line. */
function preyOf(w: World, dirX: number, dirZ: number, cone: number): Enemy | null {
  const { player, enemies } = w.state;
  const heading = Math.atan2(dirX, dirZ);
  let best: Enemy | null = null;
  let closest = Infinity;
  for (const enemy of enemies) {
    if (!isOpen(enemy) || !isWithinFlash(player, enemy)) continue;
    const off = Math.abs(turnBetween(heading, Math.atan2(enemy.x - player.x, enemy.z - player.z)));
    // Next to him, any direction that is not straight away from it will do.
    if (off > cone && !(gapTo(player, enemy) < 0.6 && off < ISSEN.wide)) continue;
    const score = off * 3 + gapTo(player, enemy);
    if (score >= closest) continue;
    best = enemy;
    closest = score;
  }
  return best;
}

function isOnNeck({ kind, facing, x, z }: Enemy, spot: { x: number; z: number }): boolean {
  if (kind !== 'dragon' && kind !== 'giant') return false;
  const neck = kind === 'dragon' ? facing + Math.PI : Math.atan2(GIANT.home.x - x, GIANT.home.z - z);
  return Math.abs(turnBetween(neck, Math.atan2(spot.x - x, spot.z - z))) < OFF_THE_NECK;
}

/** Where he comes to a stand behind it. */
function wayPast({ x, z }: Player, prey: Enemy): { x: number; z: number } {
  const heading = Math.atan2(prey.x - x, prey.z - z);
  const beyond = prey.radius + ISSEN.beyond;
  let spot = { x, z };
  for (const turn of WAYS_PAST) {
    spot = freeSpot(prey.x + Math.sin(heading + turn) * beyond, prey.z + Math.cos(heading + turn) * beyond, PLAYER.radius);
    if (length(spot.x - prey.x, spot.z - prey.z) >= prey.radius + CLEAR && !isOnNeck(prey, spot)) break;
  }
  return spot;
}

/** Whether a body stands in the way from one point to another, or close enough beside it. */
export function isInTheWay({ x, z, radius }: Enemy, fromX: number, fromZ: number, toX: number, toZ: number, width: number = ISSEN.width): boolean {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const t = clamp(((x - fromX) * dx + (z - fromZ) * dz) / Math.max(EPSILON, dx * dx + dz * dz), 0, 1);
  return length(x - fromX - dx * t, z - fromZ - dz * t) - radius <= width;
}

/** A dash is about to begin. Returns whether it has become a cut instead. */
export function tryIssen(w: World, dirX: number, dirZ: number, aimed: boolean): boolean {
  const prey = preyOf(w, dirX, dirZ, aimed ? ISSEN.cone : ISSEN.wide);
  if (!prey) return false;
  const { player, enemies } = w.state;
  const { issen } = player;
  const to = wayPast(player, prey);
  issen.fromX = player.x;
  issen.fromZ = player.z;
  issen.toX = to.x;
  issen.toZ = to.z;
  issen.landed = false;
  issen.prey.length = 0;
  for (const enemy of enemies) {
    if (enemy !== prey && !(isOpen(enemy) && isInTheWay(enemy, player.x, player.z, to.x, to.z))) continue;
    issen.prey.push(enemy.id);
    enemy.severed = true;
    holdOut(enemy);
    enemy.animDuration = Math.max(enemy.animDuration, enemy.animTime + ISSEN.lands + LINGERS);
  }
  const size = Math.max(EPSILON, length(prey.x - player.x, prey.z - player.z));
  player.dashX = (prey.x - player.x) / size;
  player.dashZ = (prey.z - player.z) / size;
  player.dashStruck.push(...issen.prey);
  player.invulnLeft = Math.max(player.invulnLeft, ISSEN.lasts + ISSEN.cover);
  setAction(player, 'issen', ISSEN.lasts);
  emit(w, { type: 'issen', x: player.x, z: player.z, toX: to.x, toZ: to.z, dirX: player.dashX, dirZ: player.dashZ, enemyIds: [...issen.prey] });
  return true;
}

/** Sets the speed at which he goes through them. */
export function pass(player: Player): void {
  const { fromX, fromZ, toX, toZ } = player.issen;
  const t = clamp((player.actionTime - ISSEN.draw) / ISSEN.pass, 0, 1);
  player.vx = player.vz = 0;
  if (t === 0 || player.actionTime > ISSEN.draw + ISSEN.pass + TICK) return;
  player.vx = (lerp(fromX, toX, t) - player.x) / TICK;
  player.vz = (lerp(fromZ, toZ, t) - player.z) / TICK;
}

/** The sword is home, and the cut tells. */
export function landIssen(w: World): void {
  const { player } = w.state;
  const { issen, dashX, dashZ, x, z } = player;
  if (issen.landed || player.actionTime < ISSEN.lands - EPSILON) return;
  issen.landed = true;
  const struck: Enemy[] = [];
  for (const id of issen.prey) {
    const enemy = findEnemy(w, id);
    if (!enemy) continue;
    const blow = { damage: Math.max(ISSEN.damage * player.damageMul, enemy.maxHp * partOf(enemy, ISSEN.share)), dirX: dashX, dirZ: dashZ, push: ISSEN.push, stagger: 0, poise: 0, crit: true, source: 'issen' } as const;
    if (strikeEnemy(w, enemy, blow)) struck.push(enemy);
    // The blow may stagger it anew, but that is no new opening.
    enemy.severed = true;
  }
  addFervor(w, ISSEN.fervor * struck.length);
  callLightning(w, struck);
  partStalks(w);
  flashLamps(w);
  flashWebs(w);
  // The next one may follow at once.
  player.dashCooldownLeft = 0;
  emit(w, { type: 'issenLand', x, z, dirX: dashX, dirZ: dashZ, count: struck.length });
}
