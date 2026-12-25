import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { BLADES, COUNTER, COUNTERS, ENEMIES, GATE, GIANT, RUSH, UNDOING } from '../src/game/config';
import type { BladeArchetype, DamageSource, EnemyKind, GameEvent } from '../src/game/types';
import { answerTo } from '../src/game/wounds';
import type { Enemy, World } from '../src/game/world';
import { Field, only } from './field';

const FAMILIES = Object.keys(COUNTERS) as BladeArchetype[];
const KINDS = Object.keys(ENEMIES) as EnemyKind[];

/** What is left of a blow of 1000. A gate stands there with its doors shut, and the giant with his ribs before his heart. */
const plain = (kind: EnemyKind) => 1000 * (kind === 'gate' ? GATE.through : kind === 'giant' ? GIANT.through : 1);

/** A world in which nothing moves, for single blows. */
class Bench {
  readonly field = new Field();
  readonly world = { state: this.field.state, lastId: 9000, events: [] as GameEvent[], director: {}, rng: { range: () => 0, sign: () => 1 } } as unknown as World;

  enemy(kind: EnemyKind, hp = 1e6): Enemy {
    // A ghost can only be struck while it is up.
    return Object.assign(this.field.enemy(kind, 0, 4), { hp, maxHp: hp }, kind === 'mada' && { anim: 'recover', animDuration: 1 });
  }

  /** Lands one blow and returns what it did. `family` makes it one of a flying blade. */
  strike(enemy: Enemy, family?: BladeArchetype, damage = 1000, source: DamageSource = family ?? 'katana') {
    const { events } = this.world;
    events.length = 0;
    const stagger = family ? Math.min(BLADES[family].stagger, 0.3) : 0;
    strikeEnemy(this.world, enemy, { damage, dirX: 0, dirZ: 1, push: 0, stagger, poise: 0, crit: false, source, family });
    const [hit] = only(events, 'hit');
    return { damage: hit.damage, strong: hit.strong, counters: only(events, 'counter'), events: [...events] };
  }
}

describe('what undoes what', () => {
  it('has a family for every enemy but his own reflection', () => {
    expect(KINDS.filter((kind) => UNDOING[kind].by === null)).toEqual(['rival']);
    for (const family of FAMILIES) expect(KINDS.some((kind) => UNDOING[kind].by === family), family).toBe(true);
  });

  it.each(KINDS)('lets only that family cut deeper into a %s and wound it', (kind) => {
    for (const family of FAMILIES) {
      const bench = new Bench();
      const enemy = bench.enemy(kind);
      const undone = UNDOING[kind].by === family;
      const { damage, strong, counters } = bench.strike(enemy, family);
      expect({ damage, strong, counters: counters.length, wounds: enemy.wounds }, family).toEqual(
        undone ? { damage: plain(kind) * COUNTER.edge, strong: true, counters: 1, wounds: 1 } : { damage: plain(kind), strong: false, counters: 0, wounds: 0 },
      );
    }
  });

  it('takes a flying blade: the katana and everything else leave no wound', () => {
    const bench = new Bench();
    for (const kind of KINDS) {
      const enemy = bench.enemy(kind);
      expect(bench.strike(enemy)).toMatchObject({ damage: plain(kind), strong: false, counters: [] });
      expect(enemy.wounds).toBe(0);
    }
  });
});

describe('sabres and the drowned', () => {
  const soulsOf = (wounded: boolean) => {
    const field = new Field();
    const husk = field.enemy('husk', 0, 4);
    if (wounded) husk.wounds = 1;
    husk.hp = 1;
    field.until(() => husk.anim === 'death');
    return field.state.orbs.reduce((sum, { value }) => sum + value, 0);
  };

  it('loosen one more soul, whoever fells the husk in the end', () => {
    expect(soulsOf(false)).toBe(ENEMIES.husk.souls);
    expect(soulsOf(true)).toBe(ENEMIES.husk.souls + COUNTER.souls);
  });

  it('do so even with the first cut, if that is also the last', () => {
    const field = new Field();
    field.sheathe();
    const husk = field.enemy('husk', 0, 5);
    Object.assign(husk, { hp: 1, speed: 0, cooldown: 1e6 });
    field.arm(['slash', 1]);
    const events = [...field.tap({ volley: true }), ...field.until(() => husk.anim === 'death')];
    expect(only(events, 'counter')).toMatchObject([{ family: 'slash', kind: 'husk', depth: 1, climax: false }]);
    expect(field.state.orbs).toHaveLength(ENEMIES.husk.souls + COUNTER.souls);
  });
});

describe('thunder and paper', () => {
  /** An umbrella on its way towards him, which a blow of this family meets. */
  const met = (family: BladeArchetype, anim: 'windup' | 'attack') => {
    const field = new Field();
    field.sheathe();
    const kasa = field.enemy('kasa', 0, 6);
    kasa.hp = kasa.maxHp = 1e6;
    field.until(() => kasa.anim === anim);
    const world = { state: field.state, lastId: 9000, events: [], director: {} } as unknown as World;
    strikeEnemy(world, kasa, { damage: 10, dirX: 0, dirZ: 1, push: 0, stagger: 0.2, poise: 0, crit: false, source: family, family });
    return { field, kasa, events: world.events };
  };

  it.each(['windup', 'attack'] as const)('tear an umbrella out of its rush (%s): the strip is gone, and it reels as if it had run into stone', (anim) => {
    const { field, kasa, events } = met('pierce', anim);
    expect(only(events, 'counter')).toMatchObject([{ family: 'pierce', kind: 'kasa', climax: true }]);
    expect(kasa).toMatchObject({ anim: 'recover', animDuration: RUSH.crash, attack: null, warning: null });
    expect(field.state.telegraphs).toHaveLength(0);
    const { z } = kasa;
    const seen = field.run(RUSH.crash - 0.1);
    expect(kasa.anim).toBe('recover');
    expect(kasa.z).toBeGreaterThan(z);
    expect(only(seen, 'playerHit')).toHaveLength(0);
    field.run(0.2);
    expect(kasa.anim).not.toBe('recover');
  });

  it('no other blade stops a rush that light', () => {
    const { field, kasa, events } = met('slash', 'attack');
    expect(only(events, 'counter')).toHaveLength(0);
    expect(kasa.anim).toBe('attack');
    expect(only(field.until(() => kasa.anim === 'recover'), 'playerHit')).toHaveLength(1);
  });

  it('make one that only hops about lose its balance for a shorter time, and do not add to it', () => {
    const bench = new Bench();
    const kasa = bench.enemy('kasa');
    expect(bench.strike(kasa, 'pierce').counters).toMatchObject([{ climax: false }]);
    expect(kasa).toMatchObject({ anim: 'recover', animDuration: RUSH.reel });
    kasa.animTime = 1;
    bench.strike(kasa, 'pierce');
    expect(kasa).toMatchObject({ anim: 'recover', animTime: 1, wounds: 2 });
  });

  it('put out a wisp that is about to spit, even one that has just been struck, and it takes a while to find its flame', () => {
    const field = new Field();
    field.sheathe();
    const wisp = field.enemy('wisp', 0, 6);
    wisp.hp = wisp.maxHp = 1e6;
    field.until(() => wisp.anim === 'windup');
    wisp.steadyLeft = 5;
    const world = { state: field.state, lastId: 9000, events: [], director: {} } as unknown as World;
    strikeEnemy(world, wisp, { damage: 10, dirX: 0, dirZ: 1, push: 0, stagger: 0.2, poise: 0, crit: false, source: 'pierce', family: 'pierce' });
    expect(wisp.anim).toBe('stagger');
    expect(only(field.run(COUNTER.daze + COUNTER.hush - 0.1), 'enemyWindup')).toHaveLength(0);
    expect(only(field.run(1), 'enemyWindup')).toHaveLength(1);
  });

  it('leave three holes at most, but catch it every time', () => {
    const bench = new Bench();
    const wisp = bench.enemy('wisp');
    const seen = Array.from({ length: 5 }, () => {
      Object.assign(wisp, { anim: 'windup', attack: 'bolt' });
      return bench.strike(wisp, 'pierce').counters[0];
    });
    expect(seen.map(({ depth }) => Math.round(depth * 3))).toEqual([1, 2, 3, 3, 3]);
    expect(seen.every(({ climax }) => climax)).toBe(true);
    Object.assign(wisp, { anim: 'idle', attack: null });
    expect(bench.strike(wisp, 'pierce').counters).toHaveLength(0);
  });
});

describe('the breaker and stone', () => {
  it('cracks a brute a little further each time, and every blow goes deeper', () => {
    const bench = new Bench();
    const brute = bench.enemy('brute');
    const { most } = UNDOING.brute;
    for (let cracks = 1; cracks <= most + 1; cracks++) {
      const { counters } = bench.strike(brute, 'crush');
      const depth = Math.min(1, cracks / most);
      expect(counters).toHaveLength(cracks <= most ? 1 : 0);
      if (cracks <= most) expect(counters[0].depth).toBeCloseTo(depth, 9);
      expect(bench.strike(brute).damage).toBe(Math.round(1000 * (1 + COUNTER.crack * depth)));
    }
  });

  it('makes its stone give way with the last crack, however steady it stands', () => {
    const bench = new Bench();
    const brute = bench.enemy('brute');
    for (let cracks = 1; cracks <= UNDOING.brute.most; cracks++) {
      Object.assign(brute, { anim: 'windup', attack: 'slam', animTime: 0.1, steadyLeft: 5 });
      const last = cracks === UNDOING.brute.most;
      expect(bench.strike(brute, 'crush').counters).toMatchObject([{ climax: last }]);
      expect(brute.anim).toBe(last ? 'stagger' : 'windup');
    }
    expect(brute.animDuration).toBe(COUNTER.collapse);
  });

  it('works on the warden too, who can bear many more', () => {
    const bench = new Bench();
    const id = bench.field.sim.debug.spawn('warden', 0, 4);
    const warden = bench.field.state.enemies.find((enemy) => enemy.id === id)!;
    Object.assign(warden, { anim: 'idle', hp: 1e6, maxHp: 1e6 });
    for (let cracks = 1; cracks < UNDOING.warden.most; cracks++) expect(bench.strike(warden, 'crush').counters).toMatchObject([{ climax: false }]);
    expect(warden.anim).toBe('idle');
    expect(bench.strike(warden, 'crush').counters).toMatchObject([{ depth: 1, climax: true }]);
    expect(warden.anim).toBe('stagger');
  });
});

describe('the enemy in sight', () => {
  it('calls the family that undoes it, and none if there is nobody or only his own reflection', () => {
    const bench = new Bench();
    const answer = (lockId: number) => answerTo({ enemies: bench.field.state.enemies, lockId });
    expect(answer(0)).toBeNull();
    for (const kind of KINDS) expect(answer(bench.enemy(kind).id), kind).toBe(UNDOING[kind].by);
    // Gone a moment before he looks elsewhere.
    expect(answer(12345)).toBeNull();
  });
});

describe('blades that hunt for themselves', () => {
  it('pick what they undo, if it is not much further round', () => {
    const field = new Field();
    field.sheathe();
    // Each stands closest to a blade that does nothing special to it.
    field.arm(['slash', 1], ['pierce', 1], ['crush', 1]);
    const husk = field.dummy('husk', -4, 6);
    const wisp = field.dummy('wisp', 0, 7);
    const brute = field.dummy('brute', 4, 6);
    field.tap({ formation: true });
    field.run(2);
    field.tap({ volley: true });
    const prey = Object.fromEntries(field.state.blades.map(({ archetype, targetId }) => [archetype, targetId]));
    expect(prey).toEqual({ slash: husk.id, pierce: wisp.id, crush: brute.id });
  });
});
