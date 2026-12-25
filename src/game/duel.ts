/**
 * Luận Kiếm, crossing swords. Out of the book he calls one sort of foe to the pond and fights it alone, against the clock:
 * always with the same blades, and always against the same strength, so that one time can be held against another.
 * There are no waves, no ranks and no blessings, and nothing of it counts for the run or the leaderboard.
 */
import { DUEL, GATE, isBoss, TICK } from './config';
import { raise } from './enemies';
import { isAlive } from './enemies/common';
import { Math } from './exact';
import type { EnemyKind } from './types';
import { sweep } from './waves';
import { emit, findEnemy, type World } from './world';

/** Where he begins, and how far from there they rise, in an arc this many radians wide for each of them but the first. */
const GROUND = { z: 3.4, away: 6.4, apart: 0.36 };

/** The field has been cleared, and he has his blades. */
export function callOut(w: World, kind: EnemyKind): void {
  const { state } = w;
  const { player, wave } = state;
  const { count, wave: strength } = DUEL.foes[kind];
  state.duel = { kind, time: 0, won: false };
  Object.assign(wave, { number: strength, phase: isBoss({ kind }) ? 'boss' : 'fighting', remaining: count });
  Object.assign(player, { x: 0, z: GROUND.z, px: 0, pz: GROUND.z, facing: Math.PI });
  if (kind === 'gate') {
    raise(w, kind, 0, -GATE.distance);
    return;
  }
  for (let i = 0; i < count; i++) {
    const angle = Math.PI + (i - (count - 1) / 2) * GROUND.apart;
    raise(w, kind, Math.sin(angle) * GROUND.away, GROUND.z + Math.cos(angle) * GROUND.away);
  }
}

/** Takes the place of the waves. The clock starts when they stand on the water, and stops when the last of them falls, or goes down on his knees. */
export function updateDuel(w: World): void {
  const { boss, duel, enemies, stats, wave } = w.state;
  if (!duel || duel.won) return;
  // Whoever they have called to their side does not count.
  const foes = enemies.filter((enemy) => enemy.kind === duel.kind && enemy.bornOf === 0 && isAlive(enemy));
  wave.remaining = foes.length;
  if (duel.time === 0 && foes.some(({ anim }) => anim === 'spawn')) return;
  if (foes.length === 0 || foes.some(({ kneels }) => kneels === 0)) duel.time += TICK;
  if (foes.length > 0) return;
  duel.won = true;
  const lord = boss && findEnemy(w, boss.enemyId);
  if (lord) emit(w, { type: 'bossDefeated', x: lord.x, z: lord.z });
  // Nothing that is still on its way shall spoil it.
  w.invulnerable = true;
  sweep(w);
  emit(w, { type: 'duelWon', kind: duel.kind, time: duel.time, unscathed: stats.damageTaken === 0 });
}
