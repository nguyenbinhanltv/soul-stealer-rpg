/** Who hurts whom: every blow has a name, and the ledger adds them up. */
import { describe, expect, it } from 'vitest';
import { Ledger, Recent, windupsOf } from '../src/engine/ledger';
import { TICK } from '../src/game/config';
import { fireBolt, sendBillow } from '../src/game/hazards';
import { strikePlayer } from '../src/game/vitals';
import type { Bane, EnemyKind, GameEvent } from '../src/game/types';
import type { World } from '../src/game/world';
import { Bot } from './bot';
import { Field, only, sum } from './field';

const world = (field: Field) => ({ state: field.state, events: [], lastId: 1e6 }) as unknown as World;

/** Who strikes him first, if he stands and lets it come. */
function culprit(field: Field, limit = 20): Bane | undefined {
  if (field.state.player.autoSlash) field.tap({ toggleAuto: true });
  for (let t = 0; t < limit / TICK; t++) {
    const [blow] = field.tap().filter((event) => event.type === 'playerHit' || event.type === 'drain');
    if (blow && 'by' in blow) return blow.by;
  }
}

describe('a blow that reaches him', () => {
  it.each<EnemyKind>(['husk', 'wisp', 'kasa', 'brute', 'mada'])('names the %s that dealt it', (kind) => {
    const field = new Field();
    field.enemy(kind, 0, field.state.player.z - 5);
    expect(culprit(field)).toBe(kind);
  });

  it('names the warden for its lanterns, the giant for its skulls, the fox for her fires, and the dragon for its walls of water', () => {
    for (const [bolt, owner] of [['lantern', 'warden'], ['skull', 'giant'], ['foxfire', 'fox']] as const) {
      const barrage = new Field();
      const { x, z } = barrage.state.player;
      fireBolt(world(barrage), { id: 0 }, bolt, x, 1, z - 3, 0, 6, 0.3, 10);
      expect(culprit(barrage, 2)).toBe(owner);
    }
    const flood = new Field();
    sendBillow(world(flood), 0, 40, 10);
    expect(culprit(flood, 12)).toBe('dragon');
  });

  it('names the ring of a brute that has long since stepped back', () => {
    const field = new Field();
    field.tap({ toggleAuto: true });
    const { player, shockwaves, wave } = field.state;
    // In the first waves its blow sends no ring out.
    wave.number = 10;
    const brute = Object.assign(field.enemy('brute', 0, player.z - 2.6), { hp: 1e6, maxHp: 1e6 });
    field.until(() => brute.anim === 'windup');
    // Out of reach of the blow itself.
    player.z += 4;
    field.until(() => shockwaves.some(({ hostile }) => hostile));
    Object.assign(brute, { x: 0, z: -8, cooldown: 1e6 });
    expect(culprit(field, 3)).toBe('brute');
  });

  it('names a core that bursts, and lightning', () => {
    const field = new Field();
    const { x, z } = field.state.player;
    const husk = field.enemy('husk', x, z - 1, 'volatile');
    husk.hp = 1;
    field.until(() => field.state.cores.length > 0);
    Object.assign(field.state.player, { x: field.state.cores[0].x, z: field.state.cores[0].z });
    expect(culprit(field, 4)).toBe('core');
    const storm = new Field();
    storm.sim.debug.omen('storm');
    storm.state.wave.phase = 'fighting';
    storm.dummy('husk', 0, -9);
    expect(culprit(storm)).toBe('sky');
  });
});

describe('the ledger', () => {
  const hurt = (by: Bane, damage: number): GameEvent => ({ type: 'playerHit', by, damage, dirX: 0, dirZ: 1 });

  it('knows whose blow was the last, and who hurt him most', () => {
    const ledger = new Ledger();
    expect(ledger.downfall).toBeNull();
    for (const event of [hurt('husk', 10), hurt('brute', 50), hurt('husk', 20), hurt('wisp', 20)]) ledger.onEvent(event);
    expect(ledger.downfall).toEqual({ by: 'wisp', worst: 'brute', share: 0.5 });
    expect(ledger.suffered).toEqual([['brute', 50], ['husk', 30], ['wisp', 20]]);
    ledger.onEvent({ type: 'runStart' });
    expect(ledger.downfall).toBeNull();
  });

  it('counts only what gets through his mail of petals', () => {
    const field = new Field();
    const ledger = new Ledger();
    const { player, stats } = field.state;
    const w = world(field);
    player.mail = 6;
    strikePlayer(w, 'husk', 5, 0, 1);
    player.invulnLeft = 0;
    strikePlayer(w, 'brute', 10, 0, 1);
    w.events.forEach((event) => ledger.onEvent(event));
    expect(ledger.suffered).toEqual([['brute', 9]]);
    expect(stats.damageTaken).toBe(9);
  });

  it('accounts for all he loses in a whole run', () => {
    const field = new Field({ seed: 6, waves: true });
    const ledger = new Ledger();
    const bot = new Bot(6);
    let dealt = 0;
    for (let t = 0; t < 240 / TICK && field.state.phase === 'playing'; t++) {
      field.sim.step(bot.decide(field.state));
      const events = field.sim.drainEvents();
      ledger.advance(TICK);
      events.forEach((event) => ledger.onEvent(event));
      dealt += sum(only(events, 'hit').map(({ damage }) => damage));
    }
    expect(field.state.stats.damageTaken).toBeGreaterThan(0);
    expect(sum(ledger.suffered.map(([, damage]) => damage))).toBe(field.state.stats.damageTaken);
    expect(dealt).toBeGreaterThan(0);
    expect(ledger.rates.every(([, rate]) => Number.isFinite(rate) && rate > 0)).toBe(true);
  });
});

describe('the last few seconds', () => {
  const steady = (seconds: number, perSecond: number, recent = new Recent<string>()) => {
    for (let t = 0; t < seconds * 60; t++) {
      recent.advance(1 / 60);
      recent.add('x', perSecond / 60);
    }
    return recent;
  };

  it('give the true rate, soon and later', () => {
    for (const seconds of [1, 3, 5, 20, 61.3]) expect(steady(seconds, 90).rates()[0][1], `${seconds} s`).toBeCloseTo(90, -1);
  });

  it('forget what is older than that, after a long gap too', () => {
    const recent = steady(3, 90);
    recent.advance(2.4);
    expect(recent.rates()[0][1]).toBeLessThan(70);
    recent.advance(3);
    expect(recent.rates()).toEqual([]);
    steady(1, 30, recent);
    recent.advance(500);
    expect(recent.rates()).toEqual([]);
  });

  it('put the most first', () => {
    const recent = new Recent<string>();
    recent.advance(1);
    recent.add('little', 1);
    recent.add('much', 9);
    expect(recent.rates()).toEqual([['much', 9], ['little', 1]]);
  });
});

it('lists the attacks that are coming, the next one first', () => {
  const field = new Field();
  const [late, soon, idler] = [field.dummy('brute', 3, 0), field.dummy('husk', -3, 0), field.dummy('husk', 0, 4)];
  Object.assign(late, { anim: 'windup', attack: 'slam', animTime: 0.1, animDuration: 1.1 });
  Object.assign(soon, { anim: 'windup', attack: 'claw', animTime: 0.3, animDuration: 0.5 });
  const list = windupsOf(field.state);
  expect(list.map(({ id }) => id)).toEqual([soon.id, late.id]);
  expect(list[1]).toMatchObject({ kind: 'brute', attack: 'slam', left: 1 });
  expect(list.some(({ id }) => id === idler.id)).toBe(false);
});
