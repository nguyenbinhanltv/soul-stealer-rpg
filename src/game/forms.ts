/**
 * Tam Thức, three forms: his step decides what becomes of the third cut. On the
 * way in he runs them through, on the way out he sweeps the circle clear, and to
 * the side the blade comes up from below and throws them into the air. Standing
 * still he cuts straight down, as ever.
 */
import { FORMS, TICK, TOSS, type FormSpec } from './config';
import { interrupt, isAlive, isAloft } from './enemies/common';
import { Math } from './exact';
import { length, turnBetween } from './math';
import type { CutForm, EnemyKind, PlayerInput } from './types';
import { emit, findEnemy, type Enemy, type Player, type World } from './world';

/** Radians off the line to his mark within which a step counts as towards it, and beyond which as away. */
const TOWARDS = 0.9;
const AWAY = 2.2;
/** Metres to the edge of his mark at which a thrust has gone far enough. */
const CLOSE = 0.35;
/** Everyone else is too heavy, or never on the ground to begin with. */
const LIGHT: ReadonlySet<EnemyKind> = new Set(['husk', 'kasa', 'toad', 'spider']);

export function formOf({ moveX, moveZ }: PlayerInput, facing: number): CutForm {
  if (length(moveX, moveZ) <= 0.1) return 'fall';
  const off = Math.abs(turnBetween(facing, Math.atan2(moveX, moveZ)));
  return off < TOWARDS ? 'thrust' : off > AWAY ? 'whirl' : 'rise';
}

/** The numbers of the cut he is in, or null if it is not a third one. */
export const formIn = ({ action, combo, drawn, form }: Player) => (action === 'slash' && combo === 2 && !drawn ? FORMS[form] : null);

/** Whether a cut goes through somebody, `aside` being the angle off its line. */
export function within({ range, halfAngle, halfWidth }: Pick<FormSpec, 'range' | 'halfAngle' | 'halfWidth'>, distance: number, aside: number, radius: number): boolean {
  if (distance - radius > range) return false;
  if (halfWidth > 0) return Math.abs(aside) < Math.PI / 2 && Math.abs(Math.sin(aside)) * distance - radius <= halfWidth;
  // Wide bodies count as soon as the arc touches their side.
  const slack = distance > radius ? Math.asin(radius / distance) : Math.PI;
  return Math.abs(aside) <= halfAngle + slack;
}

/** Metres per second along the cut with which he goes with it until it lands. 0: his own steps carry him. */
export function strideIn(w: World): number {
  const { player } = w.state;
  const stride = player.slashLanded ? 0 : (formIn(player)?.stride ?? 0);
  if (stride <= 0) return stride;
  const mark = findEnemy(w, player.slashTarget);
  return mark && length(mark.x - player.x, mark.z - player.z) - mark.radius < CLOSE ? 0 : stride;
}

/** Who has only flinched is thrown all the same, but nobody is kept in the air. */
const mayFly = (enemy: Enemy) =>
  LIGHT.has(enemy.kind) && enemy.trait === null && enemy.wardedBy === 0 && enemy.groundedLeft === 0 && enemy.y === 0 && enemy.anim !== 'spawn' && isAlive(enemy) && !isAloft(enemy);

/** Up goes whoever the rising cut has struck, if it can. */
export function toss(w: World, enemy: Enemy): void {
  if (!mayFly(enemy)) return;
  interrupt(w, enemy, 'stagger', TOSS.reels);
  enemy.thrown = TICK;
  enemy.groundedLeft = TOSS.rest;
  emit(w, { type: 'tossed', enemyId: enemy.id, x: enemy.x, z: enemy.z });
}

/** Through the air and down again, alive or not. */
export function soar(w: World, enemy: Enemy): void {
  if (enemy.thrown === 0) return;
  enemy.thrown += TICK;
  const share = enemy.thrown / TOSS.lasts;
  if (share < 1) {
    enemy.y = TOSS.height * 4 * share * (1 - share);
    return;
  }
  enemy.thrown = 0;
  enemy.y = 0;
  emit(w, { type: 'landed', enemyId: enemy.id, x: enemy.x, z: enemy.z, radius: enemy.radius, alive: isAlive(enemy) });
}
