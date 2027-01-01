/** Giao Long: which zones it holds, what it does, when it can be touched, and the flood it calls. */
import { describe, expect, it } from 'vitest';
import { ARENA, BIOME_ORDER, DRAGON, ISSEN, PLAYER, TICK } from '../src/game/config';
import { strikeEnemy } from '../src/game/combat';
import type { DragonMind } from '../src/game/enemies/dragon';
import { besideGap, sendBillow } from '../src/game/hazards';
import { isBare } from '../src/game/issen';
import { lordOf } from '../src/game/signs';
import type { AttackId, GameEvent, PlayerInput } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { Bot, findViolation } from './bot';
import { Field, only } from './field';

const { depth, coil, billow } = DRAGON;

interface Meeting {
  field: Field;
  dragon: Enemy;
  mind: DragonMind;
}

/** Face to face with it, for as long as nobody strikes. */
function meet(x = 0, z = -6, seed = 3): Meeting {
  const field = new Field({ seed });
  field.sheathe();
  const dragon = field.enemy('dragon', x, z);
  const { mind } = dragon;
  if (mind?.who !== 'dragon') expect.fail('it has the mind of somebody else');
  Object.assign(dragon, { y: 0, py: 0, facing: 0 });
  mind.rest = 1e9;
  return { field, dragon, mind };
}

/** Lets it choose until it does the one thing asked for. */
function provoke({ field, dragon, mind }: Meeting, attack: AttackId): GameEvent[] {
  for (let i = 0; i < 80; i++) {
    if (attack === 'art') Object.assign(mind, { phase: 2, artRest: 0 });
    else mind.waited = ['bite', 'breach', 'coil', 'jets'].map((choice) => (choice === attack ? 4 : 0));
    mind.rest = 0;
    const events = field.tap();
    if (dragon.anim === 'windup' && dragon.attack === attack) return events;
  }
  expect.fail(`it does not ${attack}`);
}

describe('the lord of a zone', () => {
  it('is the warden first, nobody twice in a row, and everyone in every season', () => {
    const seasons = BIOME_ORDER.length;
    const orders = new Set<string>();
    for (let seed = 0; seed < 24; seed++) {
      const lords = Array.from({ length: 5 * seasons }, (_, i) => lordOf(seed, 5 * (i + 1)));
      expect(lords[0]).toBe('warden');
      lords.forEach((lord, i) => expect(lord).not.toBe(lordOf(seed, 5 * (i + 2))));
      // A season lasts one zone.
      BIOME_ORDER.forEach((_, season) => expect(new Set(lords.filter((_, i) => i % seasons === season)).size).toBe(5));
      expect(new Set(lords.slice(0, 5)).size).toBe(5);
      orders.add(lords.slice(1, 5).join());
    }
    // Whoever plays again does not know who is next.
    expect(orders.size).toBe(24);
  });

  it('comes up out of the deep and takes the head of the wave', () => {
    const field = new Field({ waves: true });
    field.sim.debug.gotoWave(15);
    const [dragon] = field.state.enemies;
    expect(dragon.kind).toBe('dragon');
    expect(dragon.y).toBe(-depth);
    expect(field.state.boss?.name).toBe(DRAGON.name);
    const events = field.until(() => dragon.anim !== 'spawn');
    expect(only(events, 'splash').some(({ up }) => up)).toBe(true);
    expect(dragon.y).toBeCloseTo(0);
  });

  it('leaves nothing behind when it falls', () => {
    const field = new Field({ waves: true });
    field.sim.debug.gotoWave(15);
    field.run(3);
    field.sim.debug.hurtBoss(1);
    field.run(4);
    expect(field.state.enemies.some(({ kind }) => kind === 'dragon')).toBe(false);
    expect(field.state.dragon).toBeNull();
    expect(field.state.telegraphs).toHaveLength(0);
  });
});

describe('the dragon', () => {
  it('swims round the ronin and never stands still', () => {
    const { field, dragon } = meet();
    field.run(2);
    let nearest = Infinity;
    let farthest = 0;
    let slowest = Infinity;
    for (let i = 0; i < 20 / TICK; i++) {
      const { x, z } = dragon;
      field.tap();
      const distance = Math.hypot(dragon.x, dragon.z);
      nearest = Math.min(nearest, distance);
      farthest = Math.max(farthest, distance);
      slowest = Math.min(slowest, Math.hypot(dragon.x - x, dragon.z - z) / TICK);
    }
    // It began right in front of him, and a hair's breadth decides which way round it goes: from 1.3 to 5 metres.
    expect(nearest).toBeGreaterThan(1.2);
    expect(farthest).toBeLessThan(12);
    expect(slowest).toBeGreaterThan(0.4);
  });

  it('cannot be touched under water', () => {
    const { field, dragon } = meet();
    const world = { state: field.state, events: [], rng: { next: () => 0.5 } };
    const hit = () => strikeEnemy(world as never, dragon, { damage: 10, dirX: 0, dirZ: 1, push: 0, stagger: 0, poise: 0, crit: false, source: 'katana' });
    expect(hit()).toBe(true);
    dragon.y = -2;
    expect(hit()).toBe(false);
  });

  it('bites along the strip it has painted, and nowhere else', () => {
    for (const aside of [0, 1.9]) {
      const meeting = meet(0, -5);
      const { field, dragon } = meeting;
      provoke(meeting, 'bite');
      field.until(() => dragon.animTime > dragon.animDuration * 0.7);
      const [strip] = field.state.telegraphs;
      Object.assign(field.state.player, { x: strip.x + Math.sin(strip.facing) * 3 + Math.cos(strip.facing) * aside, z: strip.z + Math.cos(strip.facing) * 3 - Math.sin(strip.facing) * aside });
      const events = field.until(() => dragon.anim === 'recover');
      expect(only(events, 'playerHit')).toHaveLength(aside === 0 ? 1 : 0);
      expect(field.state.telegraphs).toHaveLength(0);
    }
  });

  it('breaches from where it went under to the end of the strip, and sends out a ring', () => {
    const meeting = meet(0, -8);
    const { field, dragon } = meeting;
    provoke(meeting, 'breach');
    field.until(() => dragon.anim === 'attack');
    expect(dragon.y).toBeLessThan(-2);
    const [{ x, z, facing, radius }] = field.state.telegraphs;
    let highest = -Infinity;
    const events: GameEvent[] = [];
    while (dragon.anim === 'attack') {
      events.push(...field.tap());
      highest = Math.max(highest, dragon.y);
    }
    expect(highest).toBeGreaterThan(1.5);
    expect(Math.hypot(dragon.x - x - Math.sin(facing) * radius, dragon.z - z - Math.cos(facing) * radius)).toBeLessThan(0.01);
    expect(Math.hypot(dragon.x, dragon.z)).toBeLessThan(ARENA.radius);
    expect(only(events, 'playerHit')).toHaveLength(1);
    expect(only(events, 'splash').map(({ up }) => up)).toEqual([true, false]);
    expect(field.state.shockwaves.some(({ hostile }) => hostile)).toBe(true);
  });

  it('winds itself round him, and lets go of whoever has left the circle', () => {
    for (const away of [0, coil.radius + 0.6]) {
      const meeting = meet();
      const { field, dragon } = meeting;
      provoke(meeting, 'coil');
      field.until(() => dragon.animTime > dragon.animDuration * 0.95);
      const [{ x, z, radius }] = field.state.telegraphs;
      expect(radius).toBe(coil.radius);
      expect(Math.hypot(x, z)).toBeLessThan(0.01);
      expect(Math.hypot(dragon.x, dragon.z)).toBeCloseTo(coil.ring);
      field.state.player.x = away;
      const events = field.until(() => dragon.anim === 'recover');
      expect(only(events, 'playerHit')).toHaveLength(away === 0 ? 1 : 0);
      expect(field.state.dragon?.grip).toBeCloseTo(1);
      // It has to get its breath back, wide open and within reach.
      expect(dragon.animDuration).toBeGreaterThan(1.2);
      expect(Math.hypot(dragon.x, dragon.z)).toBeLessThan(coil.radius);
      field.run(3);
      expect(field.state.dragon?.grip).toBe(0);
    }
  });

  it('swims along the shore when its way round him would lead out of the pond', () => {
    // From one side of the pond to the other, wherever it goes down and whichever way it turns.
    for (let seed = 1; seed <= 24; seed++) {
      const angle = (seed / 24) * 2 * Math.PI;
      const meeting = meet(Math.sin(angle) * 12, Math.cos(angle) * 12, seed);
      const { field, dragon } = meeting;
      const { player } = field.state;
      Object.assign(player, { x: Math.sin(angle + 2.6) * 9, z: Math.cos(angle + 2.6) * 9 });
      provoke(meeting, 'coil');
      field.until(() => {
        expect(Math.hypot(dragon.x, dragon.z)).toBeLessThanOrEqual(ARENA.radius - dragon.radius + 1e-6);
        return dragon.anim === 'recover';
      });
    }
  });

  it('keeps the coil inside the pond when he stands at the rim', () => {
    const meeting = meet(0, 4);
    const { field, dragon } = meeting;
    Object.assign(field.state.player, { x: 0, z: 14 });
    provoke(meeting, 'coil');
    let farthest = 0;
    while (dragon.anim === 'windup' || dragon.anim === 'attack') {
      field.tap();
      farthest = Math.max(farthest, Math.hypot(dragon.x, dragon.z));
    }
    expect(farthest).toBeLessThan(ARENA.radius);
  });

  it('spits one jet after the other, each along a strip that was there for all to see', () => {
    const meeting = meet();
    const { field, dragon } = meeting;
    provoke(meeting, 'jets');
    field.until(() => field.state.telegraphs.length > 0);
    const strips = field.state.telegraphs.map((strip) => ({ ...strip }));
    expect(strips).toHaveLength(3);
    const seen = strips.map(({ duration }) => duration);
    expect(Math.min(...seen)).toBeGreaterThan(0.6);
    const events = field.until(() => dragon.anim === 'recover');
    expect(only(events, 'jet').map(({ facing }) => facing)).toEqual(strips.map(({ facing }) => facing));
    expect(only(events, 'playerHit').length).toBeGreaterThan(0);
  });

  it('chokes on a thunder sword while it draws breath, and staggers', () => {
    const meeting = meet();
    const { field, dragon } = meeting;
    provoke(meeting, 'jets');
    field.arm(['pierce', 3]);
    // Arming takes a moment, so it has to draw breath once more.
    field.until(() => dragon.anim === 'idle' || dragon.anim === 'move');
    provoke(meeting, 'jets');
    const events = field.until(() => dragon.anim !== 'windup', 3, { volley: true });
    expect(only(events, 'counter')).toMatchObject([{ kind: 'dragon', climax: true }]);
    expect(dragon.anim).toBe('stagger');
    expect(field.state.telegraphs).toHaveLength(0);
    expect(isBare(dragon)).toBe(true);
  });

  it('lies open to One Flash when it reels', () => {
    const { field, dragon } = meet(0, -3.2);
    field.sim.debug.hurtBoss(0.1);
    Object.assign(dragon, { anim: 'stagger', animTime: 0, animDuration: 1.2, vx: 0, vz: 0 });
    const before = dragon.hp;
    field.tap({ dash: true, moveZ: -1 });
    expect(field.state.player.action).toBe('issen');
    field.run(ISSEN.lasts);
    expect(before - dragon.hp).toBeGreaterThanOrEqual(dragon.maxHp * ISSEN.share.boss);
  });
});

describe('the flood', () => {
  const stand = (x: number, z: number) => {
    const field = new Field();
    Object.assign(field.state.player, { x, z });
    return field;
  };

  it('strikes once whoever is not in its gap', () => {
    for (const [x, struck] of [[0, 1], [4, 0], [4 + billow.opening + 0.6, 1]] as const) {
      const field = stand(x, 0);
      sendBillow({ state: field.state, events: [], lastId: 900 } as never, 0, 4, 10);
      const events = field.run(4);
      expect(only(events, 'playerHit')).toHaveLength(struck);
      expect(field.state.billows).toHaveLength(0);
    }
  });

  it('can be dashed through', () => {
    const field = stand(0, 0);
    sendBillow({ state: field.state, events: [], lastId: 900 } as never, 0, 6, 10);
    const [wall] = field.state.billows;
    field.until(() => wall.z > -2);
    const events = field.run(1, {});
    expect(only(events, 'playerHit')).toHaveLength(1);
    sendBillow({ state: field.state, events: [], lastId: 950 } as never, 0, 6, 10);
    const [next] = field.state.billows.slice(-1);
    field.until(() => next.z > field.state.player.z - 1.8);
    const dash: Partial<PlayerInput> = { dash: true, moveZ: -1 };
    expect(only([...field.tap(dash), ...field.run(0.6)], 'dodge')).toHaveLength(1);
  });

  it('falls when the dragon does, and hurts nobody any more', () => {
    const field = new Field({ waves: true });
    field.sim.debug.gotoWave(15);
    field.run(3);
    const [dragon] = field.state.enemies;
    Object.assign(field.state.player, { x: 0, z: 0 });
    sendBillow({ state: field.state, events: [], lastId: 900 } as never, 0, 6, 10);
    const [wall] = field.state.billows;
    field.until(() => wall.z > -3);
    field.sim.debug.hurtBoss(1);
    expect(dragon.anim).toBe('death');
    const events = field.until(() => field.state.billows.length === 0, billow.falls + 0.1);
    expect(only(events, 'playerHit')).toHaveLength(0);
  });

  it('comes as three walls from three sides, each with a gap he can reach', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const meeting = meet(0, -6, seed);
      const { field, dragon, mind } = meeting;
      Object.assign(field.state.player, { x: 5, z: 5 });
      field.sim.debug.setInvulnerable(true);
      provoke(meeting, 'art');
      mind.artRest = 99;
      const gaps: number[] = [];
      const ways: number[] = [];
      field.until(() => {
        for (const wall of field.state.billows) {
          if (ways.includes(Math.atan2(wall.dirX, wall.dirZ))) continue;
          ways.push(Math.atan2(wall.dirX, wall.dirZ));
          const { player } = field.state;
          gaps.push(Math.abs(besideGap(wall, player.x, player.z)));
          expect(Math.abs(wall.gap)).toBeLessThanOrEqual(billow.widest);
        }
        return dragon.anim === 'recover';
      }, 20);
      expect(ways).toHaveLength(billow.count);
      // Never where he stands, and never further than he can run before it is there.
      for (const gap of gaps) expect(gap).toBeGreaterThan(billow.opening);
      for (const gap of gaps) expect(gap / PLAYER.speed).toBeLessThan(1.3);
    }
  });
});

it('keeps every rule for as long as anyone can last with the dragon', () => {
  // One fight in twenty or so ends before every attack has had its turn.
  const seen = new Set<string>();
  // These seeds send it to the end of the second visit to the pond.
  for (const seed of [1, 4, 7]) {
    const field = new Field({ waves: true, seed });
    const bot = new Bot(seed);
    field.sim.debug.gotoWave(15);
    field.sim.debug.setInvulnerable(true);
    for (let i = 0; i < 200 / TICK && field.state.dragon; i++) {
      field.tap(bot.decide(field.state));
      if (i === 30 / TICK) field.sim.debug.hurtBoss(0.45);
      const [dragon] = field.state.enemies;
      if (dragon?.attack) seen.add(dragon.attack);
      expect(findViolation(field.state)).toBeNull();
    }
  }
  expect([...seen].sort()).toEqual(['art', 'bite', 'breach', 'coil', 'jets', 'roar']);
});
