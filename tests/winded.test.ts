import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { ENEMIES } from '../src/game/config';
import type { EnemyAnim, EnemyKind, GameEvent } from '../src/game/types';
import type { World } from '../src/game/world';
import { isWinded } from '../src/render/vfx/winded';
import { Field } from './field';

/** What one blow of 1000 does to this one in this state, or 0 if it cannot be touched. */
function blow(kind: EnemyKind, anim: EnemyAnim, y = 0) {
  const field = new Field(), events: GameEvent[] = [];
  const world = { state: field.state, lastId: 9000, events, director: {}, rng: { range: () => 0, sign: () => 1 } } as unknown as World;
  const enemy = Object.assign(field.enemy(kind, 0, 4), { hp: 1e6, maxHp: 1e6, anim, animTime: 0.2, animDuration: 1, y });
  const marked = isWinded(enemy);
  strikeEnemy(world, enemy, { damage: 1000, dirX: 0, dirZ: 1, push: 0, stagger: 0, poise: 0, crit: false, source: 'katana' });
  const hit = events.find((e) => e.type === 'hit');
  return { marked, damage: hit?.type === 'hit' ? hit.damage : 0 };
}

describe('the mark of an opening', () => {
  const kinds = (Object.keys(ENEMIES) as EnemyKind[]).filter((kind) => kind !== 'gate');

  it.each(kinds)('is around the %s when a blow does more to it, and at no other time', (kind) => {
    const usual = blow(kind, 'idle').damage || 1000;
    for (const anim of ['idle', 'move', 'windup', 'attack', 'recover', 'stagger', 'hurt', 'death'] as const) {
      const { marked, damage } = blow(kind, anim);
      expect(marked, anim).toBe(damage > usual * 1.3);
    }
  });

  it('is not there for whoever has gone under or out of reach', () => {
    expect(blow('dragon', 'recover').marked).toBe(true);
    expect(blow('dragon', 'recover', -3)).toEqual({ marked: false, damage: 0 });
    expect(blow('giant', 'recover', 9)).toEqual({ marked: false, damage: 0 });
  });
});
