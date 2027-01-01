/** What a blow has done to an attack that was being wound up. The rules for it are in src/game/combat.ts. */
import { isBoss } from '../game/config';
import type { EnemyState, GameEvent } from '../game/types';

/** Broken off, or on its way all the same: whoever has just been struck stands firm for a moment, and stone does not flinch. */
export type Foil = 'foiled' | 'stands';

/** An attack that something else broke off a while ago is no longer that of this blow. */
const JUST_NOW = 0.1;

/** Listens to all that happens, and tells of every blow that has met a wind-up. A kill speaks for itself, and the balance of a lord has a line of its own.
 * It has to `look` once the events of a frame are over, because much else breaks an attack off as well. */
export class Foils {
  private readonly winding = new Set<number>();

  look(enemies: readonly Readonly<EnemyState>[]): void {
    this.winding.clear();
    for (const { id, anim } of enemies) if (anim === 'windup') this.winding.add(id);
  }

  read(event: GameEvent, enemies: readonly Readonly<EnemyState>[]): Foil | null {
    if (event.type === 'enemyWindup') this.winding.add(event.enemyId);
    else if (event.type === 'enemyAttack') this.winding.delete(event.enemyId);
    if (event.type !== 'hit' || !this.winding.has(event.enemyId)) return null;
    const enemy = enemies.find(({ id }) => id === event.enemyId);
    if (enemy?.anim === 'windup') return isBoss(enemy) || enemy.kind === 'gate' ? null : 'stands';
    this.winding.delete(event.enemyId);
    return (enemy?.anim === 'hurt' || enemy?.anim === 'stagger') && enemy.animTime < JUST_NOW ? 'foiled' : null;
  }
}
