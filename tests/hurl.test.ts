import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { HURL, LANTERNS } from '../src/game/config';
import { Rng } from '../src/game/rng';
import type { Enemy, World } from '../src/game/world';
import { Field, only } from './field';

/** Nobody near him, and he keeps his sword to himself. */
function quiet(): Field {
  const field = new Field();
  field.sheathe();
  field.state.blades.length = 0;
  Object.assign(field.state.player, { x: 0, z: -6 });
  return field;
}

/** A blow that pushes a foe this hard towards +Z, or another way. */
function shove(field: Field, enemy: Enemy, push: number, { damage = 1, dirX = 0, dirZ = 1 } = {}): void {
  strikeEnemy({ state: field.state, events: [], rng: new Rng(1) } as unknown as World, enemy, { damage, dirX, dirZ, push, stagger: 0, poise: 0, crit: false, source: 'katana' });
}

/** Husks in a row, close enough for each to reach the next. */
const row = (field: Field, count: number) => Array.from({ length: count }, (_, i) => field.dummy('husk', 0, i * 1.25));

describe('foes knocked into foes', () => {
  it('a light push only moves them', () => {
    const field = quiet();
    const [first] = row(field, 2);
    shove(field, first, HURL.from - 0.1);
    expect(first.surge).toBeNull();
    expect(only(field.run(1), 'collide')).toHaveLength(0);
  });

  it('a hard one sends them into the next, and both are hurt and reel', () => {
    const field = quiet();
    const [first, second] = row(field, 2);
    shove(field, first, 6);
    const before = { first: first.hp, second: second.hp };
    const events = field.until(() => second.hp < before.second, 1);
    expect(only(events, 'collide')).toMatchObject([{ enemyId: first.id, otherId: second.id, count: 1, dirX: 0, dirZ: 1 }]);
    expect(second.anim).toBe('stagger');
    expect(before.second - second.hp).toBeCloseTo(2 * (before.first - first.hp), 0);
    const z = second.z;
    field.run(0.6);
    expect(second.z).toBeGreaterThan(z + 0.3);
  });

  it('a wave strikes three at most, and nobody twice', () => {
    const field = quiet();
    const husks = row(field, 7);
    shove(field, husks[0], 14);
    const crashes = only(field.run(2), 'collide');
    expect(crashes.map(({ count }) => count)).toEqual([1, 2, 3]);
    expect(new Set(crashes.map(({ otherId }) => otherId)).size).toBe(3);
    expect(husks.every(({ surge }) => surge === null)).toBe(true);
  });

  it('the dead fly on and still knock others over', () => {
    const field = quiet();
    const [first, second] = row(field, 2);
    shove(field, first, 6, { damage: 1e7 });
    expect(first.anim).toBe('death');
    expect(only(field.run(0.5), 'collide')).toMatchObject([{ otherId: second.id }]);
    expect(second.hp).toBeLessThan(second.maxHp);
  });

  it('whoever stands beside the way is left alone', () => {
    const field = quiet();
    const flying = field.dummy('husk', 0, 0);
    const beside = field.dummy('husk', 1.05, 0.05);
    shove(field, flying, 7);
    expect(only(field.run(1), 'collide')).toHaveLength(0);
    expect(beside.hp).toBe(beside.maxHp);
  });

  it('a rock takes the blow and stays where it is', () => {
    const field = quiet();
    const husk = field.dummy('husk', 0, 0);
    const brute = field.dummy('brute', 0, 1.9);
    shove(field, husk, 7);
    expect(only(field.run(1), 'collide')).toHaveLength(1);
    expect(brute.hp).toBeLessThan(brute.maxHp);
    expect(brute.surge).toBeNull();
    expect(brute.z).toBeLessThan(2.4);
  });

  it('a stone lantern stops them, and hurts more', () => {
    const field = quiet();
    const { x, z, radius } = LANTERNS[0];
    const husk = field.dummy('husk', x, z - radius - 1);
    shove(field, husk, 7);
    const { hp } = husk;
    const events = field.until(() => husk.hp < hp, 1);
    expect(only(events, 'collide')).toMatchObject([{ enemyId: husk.id, otherId: 0 }]);
    expect(husk.anim).toBe('stagger');
    expect(husk.surge).toBeNull();
    expect(hp - husk.hp).toBeGreaterThan(HURL.damage * 1.3);
  });

  it('a breaker nails down whoever is right under it and sends the others flying', () => {
    const field = quiet();
    field.arm(['crush', 1]);
    const under = field.dummy('husk', 0, 1);
    const beside = field.dummy('husk', 0, 2.3);
    const seen = new Set<number>();
    field.tap({ volley: true });
    field.until(() => {
      for (const { id, surge } of field.state.enemies) if (surge) seen.add(id);
      return field.state.volley.phase === 'ready';
    });
    expect(seen.has(under.id)).toBe(false);
    expect(seen.has(beside.id)).toBe(true);
  });

  it('his third cut is hard enough', () => {
    const field = quiet();
    const { player } = field.state;
    Object.assign(player, { x: 0, z: 0, facing: 0, home: false, nextCombo: 2, comboLeft: 9 });
    const [, second] = [field.dummy('husk', 0, 1.4), field.dummy('husk', 0, 3.2)];
    const events = [...field.tap({ slash: true }), ...field.run(0.7)];
    expect(only(events, 'collide').some(({ otherId }) => otherId === second.id)).toBe(true);
  });
});
