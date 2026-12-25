import { describe, expect, it } from 'vitest';
import { TICK } from '../src/game/config';
import type { DamageSource, EnemyKind, GameEvent } from '../src/game/types';
import { Severed, type Cut } from '../src/render/severed';
import { Bot } from './bot';
import { Field, only } from './field';

const hit = (enemyId: number, source: DamageSource, dirX = 0, dirZ = 1): GameEvent => ({ type: 'hit', enemyId, x: 0, y: 1, z: 0, dirX, dirZ, damage: 9, crit: false, warded: false, strong: false, source });
const kill = (enemyId: number, kind: EnemyKind = 'husk'): GameEvent => ({ type: 'kill', enemyId, kind, x: 1, y: 0.8, z: 2, trait: null });
const read = (...events: GameEvent[]): Cut[] => {
  const severed = new Severed();
  return events.map((event) => severed.read(event)).filter((cut) => cut !== null);
};

describe('one stroke, two halves', () => {
  it('only the edge of a blade cuts a body in two', () => {
    for (const source of ['katana', 'issen', 'parry', 'crescent', 'slash'] as const) expect(read(hit(1, source), kill(1)), source).toHaveLength(1);
    for (const source of ['pierce', 'crush', 'wheel', 'thunder', 'bell', 'core', 'turned'] as const) expect(read(hit(1, source), kill(1)), source).toHaveLength(0);
  });

  it('it is the last blow that counts, and only for the one it struck', () => {
    expect(read(hit(1, 'katana'), hit(1, 'crush'), kill(1))).toHaveLength(0);
    expect(read(hit(1, 'crush'), hit(1, 'katana'), kill(1))).toHaveLength(1);
    expect(read(hit(1, 'katana'), hit(2, 'katana'), kill(2), kill(1))).toMatchObject([{ enemyId: 2 }]);
  });

  it('lords, gates and the drowned woman have an end of their own', () => {
    for (const kind of ['mada', 'warden', 'rival', 'dragon', 'gate'] as const) expect(read(hit(1, 'katana'), kill(1, kind))).toHaveLength(0);
  });

  it('goes the way of the blow, and as steep as the cut that dealt it', () => {
    const swing = (combo: 0 | 1 | 2, drawn = false): GameEvent => ({ type: 'slash', x: 0, z: 0, facing: 0, combo, form: 'fall', range: 3, halfAngle: 1, duration: 0.3, burst: false, drawn });
    const roll = (...swings: GameEvent[]) => read(...swings, hit(1, 'katana', 1, 0), kill(1))[0];
    expect(roll(swing(0)).front).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(roll(swing(0)).roll)).toBeLessThan(0.5);
    expect(Math.abs(roll(swing(0), swing(1), swing(2)).roll)).toBeGreaterThan(1);
    expect(Math.abs(roll(swing(2), swing(0, true)).roll)).toBeLessThan(0.3);
  });

  it('happens often enough in a real fight to be seen, and not to everybody', () => {
    const field = new Field({ seed: 3, waves: true });
    const bot = new Bot(3);
    const severed = new Severed();
    let [cuts, kills] = [0, 0];
    field.sim.debug.gotoWave(6);
    for (let i = 0; i < 100 / TICK; i++) {
      field.state.player.hp = field.state.player.maxHp;
      const events = field.tap(bot.decide(field.state));
      kills += only(events, 'kill').length;
      for (const event of events) if (severed.read(event)) cuts++;
    }
    expect(kills).toBeGreaterThan(20);
    expect(cuts / kills).toBeGreaterThan(0.1);
    expect(cuts / kills).toBeLessThan(0.8);
  });
});
