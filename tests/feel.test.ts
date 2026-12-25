import { describe, expect, it } from 'vitest';
import { ALWAYS, Feeling, LAST_OF_WAVE, REAPED, type Feel } from '../src/engine/feel';
import { TICK } from '../src/game/config';
import type { EnemyKind, GameEvent } from '../src/game/types';
import { Field } from './field';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const hit = (enemyId: number, about: Partial<Event<'hit'>> = {}): Event<'hit'> => ({ type: 'hit', enemyId, x: 0, y: 1, z: 0, dirX: 1, dirZ: 0, damage: 9, crit: false, warded: false, strong: false, source: 'katana', ...about });
const kill = (enemyId: number, kind: EnemyKind = 'husk', about: Partial<Event<'kill'>> = {}): Event<'kill'> => ({ type: 'kill', enemyId, kind, x: 3, y: 0, z: -2, trait: null, ...about });
/** How somebody falls who was struck like that. */
const end = (kind: EnemyKind, about: Partial<Event<'hit'>> = {}, trait: Event<'kill'>['trait'] = null): Feel => {
  const feeling = new Feeling();
  feeling.of(hit(1, about));
  return feeling.of(kill(1, kind, { trait })) ?? {};
};

describe('what a blow feels like', () => {
  it('whoever falls by his hand is felt more than whoever falls to his blades', () => {
    const byHand = end('husk');
    const byBlade = end('husk', { source: 'slash' });
    expect(byHand.stop).toBeGreaterThan(0.04);
    expect(byBlade.stop).toBeUndefined();
    expect(byHand.shake).toBeGreaterThan(byBlade.shake!);
    // Pushed the way the blow went.
    expect(byHand.kick!.slice(0, 2)).toEqual([1, 0]);
  });

  it('the heavier they are, the harder they fall', () => {
    const [light, plain, elite, heavy] = [end('wisp'), end('husk'), end('husk', {}, 'aegis'), end('brute')];
    for (const [less, more] of [[light, plain], [plain, elite], [elite, heavy]]) {
      expect(more.stop).toBeGreaterThan(less.stop!);
      expect(more.shake).toBeGreaterThan(less.shake!);
      expect(more.kick![2]).toBeGreaterThan(less.kick![2]);
    }
    // But never as long as a moment that counts.
    expect(heavy.stop).toBeLessThan(0.1);
    // A stone brute is felt even when a blade fells it.
    expect(end('brute', { source: 'crush' }).stop).toBeGreaterThan(0);
  });

  it('several at once are one great blow, and then the count begins anew', () => {
    const feeling = new Feeling();
    const fall = (id: number) => {
      feeling.of(hit(id, { source: 'wheel' }));
      return feeling.of(kill(id))!;
    };
    expect(fall(1).stop).toBeUndefined();
    feeling.advance(REAPED.within / 3);
    expect(fall(2).stop).toBeUndefined();
    feeling.advance(REAPED.within / 3);
    expect(fall(3)).toMatchObject({ shake: 0.36, stop: 0.095 });
    expect(fall(4).stop).toBeUndefined();
    // Too far apart, they are only one after another.
    for (let id = 5; id < 9; id++) {
      feeling.advance(REAPED.within * 0.6);
      expect(fall(id).stop).toBeUndefined();
    }
  });

  it('a kill outweighs the crit that brought it, and nothing outweighs a parry', () => {
    const feeling = new Feeling();
    const crit = feeling.of(hit(1, { crit: true }))!;
    const fall = feeling.of(kill(1))!;
    expect(fall.weight).toBeGreaterThan(crit.weight ?? 0);
    expect(feeling.of({ type: 'parry', enemyId: 1, x: 0, z: 0, facing: 0 } as unknown as GameEvent)!.weight).toBe(ALWAYS);
  });

  it('lords leave the last word to their own end', () => {
    for (const lord of ['warden', 'rival', 'dragon', 'giant', 'fox'] as const) expect(new Feeling().of(kill(1, lord))).toBeNull();
    expect(new Feeling().of({ type: 'bossDefeated', x: 0, z: 0 })!.crawl).toBeGreaterThan(LAST_OF_WAVE);
  });

  it('every number is one the camera and the clock can take', () => {
    const feeling = new Feeling();
    const field = new Field({ waves: true });
    const { sim, state } = field;
    sim.debug.setInvulnerable(true);
    for (const [archetype, tier] of [['crush', 3], ['slash', 4], ['pierce', 2]] as const) sim.debug.grantBlade(archetype, tier);
    let stops = 0;
    for (let i = 0; i < 40 / TICK; i++) {
      for (const event of field.tap({ volley: i % 90 === 0, dash: i % 200 === 0 })) {
        const feel = feeling.of(event);
        if (!feel) continue;
        const { crawl = 0, kick = [0, 0, 0], shake = 0, stop = 0 } = feel;
        expect(shake, event.type).toBeLessThanOrEqual(1);
        expect(Math.hypot(kick[0], kick[1]), event.type).toBeLessThan(1.01);
        expect(Math.abs(kick[2]), event.type).toBeLessThan(0.31);
        expect(stop, event.type).toBeLessThan(0.26);
        expect(crawl, event.type).toBeLessThan(1.6);
        stops += stop > 0 ? 1 : 0;
      }
      feeling.advance(TICK);
    }
    expect(state.stats.kills).toBeGreaterThan(3);
    expect(stops).toBeGreaterThan(0);
  });
});

describe('the last of a wave', () => {
  it('has only just fallen when the wave is won, so the view knows where to go', () => {
    const field = new Field({ waves: true });
    const { sim, state } = field;
    const feeling = new Feeling();
    let won: Readonly<{ x: number; z: number }> | null | undefined;
    let fell: Event<'kill'> | undefined;
    sim.debug.setInvulnerable(true);
    for (let i = 0; i < 90 / TICK && won === undefined; i++) {
      // Whoever comes is as good as dead.
      for (const enemy of state.enemies) if (enemy.hp > 1) enemy.hp = 1;
      for (const event of field.tap({ volley: i % 60 === 0 })) {
        feeling.of(event);
        if (event.type === 'kill') fell = event;
        if (event.type === 'waveClear') won = feeling.grave && { ...feeling.grave };
      }
      feeling.advance(TICK);
    }
    expect(won).toMatchObject({ x: fell!.x, z: fell!.z });
    // A moment later it is over.
    feeling.advance(0.2);
    expect(feeling.grave).toBeNull();
  });
});
