import { describe, expect, it } from 'vitest';
import { ARENA, BLADES, TICK, TIER_SCALE, VOLLEY } from '../src/game/config';
import { Rng } from '../src/game/rng';
import { createSim } from '../src/game/sim';
import type { BladeArchetype, BladePhase } from '../src/game/types';
import { undoes } from '../src/game/wounds';
import { IDLE } from './bot';
import { Field, only } from './field';

const ARCHETYPES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
const SPREAD = (62 * Math.PI) / 180;

describe('the fan', () => {
  it('spreads evenly behind his back, first slot on his left, tips outwards', () => {
    const sim = createSim();
    for (let i = 0; i < 120; i++) sim.step(IDLE);
    const { blades, player } = sim.state;
    const ahead = { x: Math.sin(player.facing), z: Math.cos(player.facing) };
    const left = { x: Math.cos(player.facing), z: -Math.sin(player.facing) };
    blades.forEach((blade, i) => {
      const aside = (blade.x - player.x) * left.x + (blade.z - player.z) * left.z;
      const behind = -((blade.x - player.x) * ahead.x + (blade.z - player.z) * ahead.z);
      const up = blade.y - 1.28;
      const angle = Math.atan2(aside, up);
      expect(blade.slot).toBe(i);
      expect(angle).toBeCloseTo(SPREAD * (1 - (2 * i) / (blades.length - 1)), 0.7);
      expect(Math.hypot(aside, up)).toBeCloseTo(0.38, 0.7);
      expect(behind).toBeCloseTo(0.42, 1);
      // Outwards, and leaning a little away from him.
      expect(blade.dx * left.x + blade.dz * left.z).toBeCloseTo(Math.sin(angle), 0.6);
      expect(blade.dx * ahead.x + blade.dz * ahead.z).toBeLessThan(-0.05);
    });
  });

  it('holds a single blade upright', () => {
    const field = new Field();
    field.arm(['crush', 2]);
    field.run(1);
    const [blade] = field.state.blades;
    expect(blade.dy).toBeGreaterThan(0.96);
    expect(blade.x - field.state.player.x).toBeCloseTo(-Math.sin(field.state.player.facing) * 0.42, 1);
  });

  it('trails behind him when he dashes, then catches up', () => {
    const field = new Field();
    field.arm(['slash', 1], ['pierce', 2]);
    const { player, blades } = field.state;
    const gap = () => Math.hypot(blades[0].x - player.x, blades[0].z - player.z);
    const resting = gap();
    field.tap({ dash: true, moveZ: 1 });
    field.run(0.12, { moveZ: 1 });
    expect(gap()).toBeGreaterThan(resting + 0.25);
    field.run(1.5);
    expect(gap()).toBeCloseTo(resting, 0.8);
  });
});

describe('a volley', () => {
  it.each(ARCHETYPES)('takes a %s blade through every phase and home again', (archetype) => {
    const field = new Field();
    field.arm([archetype, 1]);
    field.sheathe();
    // Someone it does nothing special to.
    const target = field.dummy(undoes(archetype, { kind: 'brute' }) ? 'husk' : 'brute', 0, 7);
    field.tap();
    const [blade] = field.state.blades;
    const seen: BladePhase[] = [blade.phase];
    const note = () => {
      if (blade.phase !== seen[seen.length - 1]) seen.push(blade.phase);
      return field.state.volley.phase === 'ready';
    };
    const events = [...field.tap({ volley: true }), ...field.until(note)];
    expect(seen).toEqual(['orbit', 'aim', 'flight', 'hold', 'recall', 'orbit']);
    expect(only(events, 'volleyLaunch')).toEqual([{ type: 'volleyLaunch', count: 1, targetId: target.id }]);
    for (const type of ['bladeLaunch', 'bladeImpact', 'recallStart', 'bladeReturn'] as const) expect(only(events, type)).toHaveLength(1);

    const hits = only(events, 'hit').filter((hit) => hit.enemyId === target.id);
    expect(hits.map((hit) => hit.source)).toEqual([archetype, 'recall']);
    expect(hits[0].damage).toBe(BLADES[archetype].damage);
    expect(hits[1].damage).toBe(Math.round(BLADES[archetype].damage * VOLLEY.recallMul));
  });

  it('sends the blades off one after another', () => {
    const field = new Field();
    field.arm(['slash', 1], ['pierce', 2], ['crush', 1], ['slash', 3]);
    field.dummy('brute', 0, 8);
    const launches: number[] = [];
    field.tap({ volley: true });
    for (let i = 0; i < 60; i++) launches.push(...only(field.tap(), 'bladeLaunch').map(() => i * TICK));
    expect(launches).toHaveLength(4);
    expect(launches[0]).toBeCloseTo(VOLLEY.aimTime, 1);
    for (let i = 1; i < 4; i++) expect(launches[i] - launches[i - 1]).toBeCloseTo(VOLLEY.stagger, 1);
  });

  it('pierces everyone in line and plants itself behind them', () => {
    const field = new Field();
    field.arm(['pierce', 1]);
    field.sheathe();
    const line = [4.5, 5.7, 6.9].map((z) => field.dummy('husk', 0, z));
    field.tap({ volley: true });
    const events = field.until(() => field.state.blades[0].phase === 'hold');
    expect(only(events, 'hit').map((hit) => hit.enemyId)).toEqual(line.map((husk) => husk.id));
    const [blade] = field.state.blades;
    const tip = BLADES.pierce.length * TIER_SCALE[1];
    expect(blade.dy).toBeLessThan(-0.5);
    expect(blade.y + blade.dy * tip).toBeLessThan(0);
    expect(blade.z + blade.dz * tip).toBeGreaterThan(line[0].z + 3);
  });

  it('crushes and staggers everyone where it lands', () => {
    const field = new Field();
    field.arm(['crush', 1]);
    field.sheathe();
    const target = field.dummy('brute', 0, 8);
    const near = field.dummy('husk', 1.6, 8.5);
    const far = field.dummy('husk', 6, 8);
    let top = 0;
    field.tap({ volley: true });
    const events = field.until(() => {
      top = Math.max(top, field.state.blades[0].y);
      return field.state.blades[0].phase === 'hold';
    });
    expect(top).toBeGreaterThan(4.5);
    expect(top).toBeLessThan(5.5);
    expect(only(events, 'groundImpact')).toMatchObject([{ hostile: false, radius: BLADES.crush.impactRadius }]);
    expect(field.state.shockwaves.every((ring) => !ring.hostile)).toBe(true);
    expect([target.anim, near.anim]).toEqual(['stagger', 'stagger']);
    expect(far.hp).toBe(far.maxHp);
    expect(field.state.blades[0].dy).toBeLessThan(-0.9);
  });

  it('comes back by itself, or as soon as he asks', () => {
    const wait = (input: { volley?: boolean }) => {
      const field = new Field();
      field.arm(['pierce', 1]);
      field.dummy('brute', 0, 6);
      field.tap({ volley: true });
      field.run(0.8);
      field.tap(input);
      const start = field.state.time;
      field.until(() => field.state.volley.phase === 'recalling');
      return field.state.time - start;
    };
    expect(wait({ volley: true })).toBeLessThan(0.1);
    expect(wait({})).toBeCloseTo(VOLLEY.autoRecall - 0.8, 1);
  });

  it('needs three blades for the cleave at the end', () => {
    const cleaves = (count: number) => {
      const field = new Field();
      field.arm(...ARCHETYPES.slice(0, count).map((archetype) => [archetype, 2] as const));
      field.sheathe();
      field.dummy('brute', 0, 7);
      // Too heavy to be sent flying by the blades on their way home.
      const close = field.dummy('brute', 0, -2);
      field.tap({ volley: true });
      const events = field.until(() => field.state.volley.phase === 'cooldown');
      return { cleaves: only(events, 'recallCleave').length, hit: only(events, 'hit').some((hit) => hit.source === 'cleave' && hit.enemyId === close.id) };
    };
    expect(cleaves(2)).toEqual({ cleaves: 0, hit: false });
    expect(cleaves(3)).toEqual({ cleaves: 1, hit: true });
  });

  it('strikes each enemy at most once per blade on each leg', () => {
    const field = new Field();
    field.arm(['slash', 3], ['pierce', 4], ['crush', 2], ['slash', 1], ['pierce', 2]);
    field.sheathe();
    const crowd = Array.from({ length: 10 }, (_, i) => field.dummy('husk', Math.sin(i) * 3, 3 + i * 0.8));
    field.tap({ volley: true });
    const events = field.until(() => field.state.volley.phase === 'cooldown');
    for (const { id } of crowd) {
      const sources = only(events, 'hit').filter((hit) => hit.enemyId === id).map((hit) => hit.source);
      const count = (source: string) => sources.filter((other) => other === source).length;
      expect(count('slash')).toBeLessThanOrEqual(2);
      expect(count('pierce')).toBeLessThanOrEqual(2);
      expect(count('crush')).toBeLessThanOrEqual(1);
      expect(count('recall')).toBeLessThanOrEqual(5);
      expect(count('cleave')).toBeLessThanOrEqual(1);
    }
  });

  it('can be launched with nobody around, straight ahead', () => {
    const field = new Field();
    field.arm(['slash', 1], ['pierce', 1], ['crush', 1]);
    const { player, blades } = field.state;
    const [launch] = only(field.tap({ volley: true }), 'volleyLaunch');
    expect(launch).toMatchObject({ count: 3, targetId: 0 });
    field.until(() => blades.every((blade) => blade.phase === 'hold'));
    for (const blade of blades) {
      const ahead = (blade.x - player.x) * Math.sin(player.facing) + (blade.z - player.z) * Math.cos(player.facing);
      expect(ahead).toBeGreaterThan(4);
    }
  });

  it('turns to another enemy when its target dies on the way', () => {
    const field = new Field();
    field.arm(['crush', 1]);
    field.sheathe();
    const first = field.dummy('husk', 0, 8, 1);
    const second = field.dummy('husk', 3, 9.5);
    field.state.lockId = first.id;
    field.tap({ volley: true });
    field.until(() => field.state.blades[0].phase === 'flight');
    Object.assign(first, { hp: 0, anim: 'death', animDuration: 0.7, animTime: 0 });
    const events = field.until(() => field.state.blades[0].phase === 'hold');
    expect(only(events, 'hit').map((hit) => hit.enemyId)).toContain(second.id);
  });

  it('finishes where the last enemy stood when nobody else is left', () => {
    const field = new Field();
    field.arm(['crush', 1]);
    field.sheathe();
    const husk = field.dummy('husk', 0, 8);
    field.tap({ volley: true });
    field.until(() => field.state.blades[0].phase === 'flight');
    Object.assign(husk, { hp: 0, anim: 'death', animDuration: 0.7, animTime: 0 });
    const events = field.until(() => field.state.blades[0].phase === 'hold');
    const [impact] = only(events, 'bladeImpact');
    expect(Math.hypot(impact.x - husk.x, impact.z - husk.z)).toBeLessThan(0.6);
  });

  it('has to rest before the next one', () => {
    const field = new Field();
    field.arm(['pierce', 1]);
    field.dummy('brute', 0, 6);
    field.tap({ volley: true });
    field.until(() => field.state.volley.phase === 'cooldown');
    expect(field.state.volley.cooldownLeft).toBeCloseTo(VOLLEY.cooldown, 1);
    expect(only(field.run(VOLLEY.cooldown - 0.5, { volley: true }), 'volleyLaunch')).toHaveLength(0);
    expect(only(field.run(0.6, { volley: true }), 'volleyLaunch')).toHaveLength(1);
  });
});

describe('the lock', () => {
  it('takes the closest enemy, moves on when it dies, and announces every change', () => {
    const field = new Field();
    field.sheathe();
    const near = field.dummy('husk', 0, 5);
    const far = field.dummy('husk', 0, -8);
    expect(only(field.tap(), 'lock')).toEqual([{ type: 'lock', enemyId: near.id }]);
    Object.assign(near, { hp: 0, anim: 'death', animDuration: 0.7, animTime: 0 });
    expect(only(field.tap(), 'lock')).toEqual([{ type: 'lock', enemyId: far.id }]);
    far.z = -14.5;
    field.state.player.z = 5;
    field.run(0.1);
    expect(field.state.lockId).toBe(0);
  });

  it('prefers the warden', () => {
    const field = new Field();
    field.sheathe();
    field.dummy('husk', 0, 3);
    const warden = field.dummy('warden', 0, -9);
    field.run(0.1);
    expect(field.state.lockId).toBe(warden.id);
  });

  it('goes round every enemy with the cycle key and keeps the choice', () => {
    const field = new Field();
    field.sheathe();
    const ids = [field.dummy('husk', 0, 5), field.dummy('husk', 6, 0), field.dummy('husk', 0, -7)].map((husk) => husk.id);
    field.tap();
    const seen = [field.state.lockId];
    for (let i = 0; i < 3; i++) {
      field.tap({ cycleTarget: true });
      seen.push(field.state.lockId);
      field.run(0.3);
      expect(field.state.lockId).toBe(seen[seen.length - 1]);
    }
    expect(new Set(seen.slice(0, 3))).toEqual(new Set(ids));
    expect(seen[3]).toBe(seen[0]);
  });
});

describe('the pose of a blade', () => {
  it('never jumps or flips, whatever the ronin does', () => {
    let jump = 0;
    let turn = 0;
    let roll = 0;
    let stretch = 0;
    let far = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const rng = new Rng(seed);
      const field = new Field({ seed, waves: true });
      field.sim.debug.setInvulnerable(true);
      let move = { moveX: 0, moveZ: 0 };
      for (let tick = 0; tick < 60 * 60; tick++) {
        if (rng.chance(0.05)) {
          const angle = rng.range(0, Math.PI * 2);
          const speed = rng.chance(0.8) ? 1 : 0;
          move = { moveX: Math.sin(angle) * speed, moveZ: Math.cos(angle) * speed };
        }
        if (tick % 700 === 0) field.state.soul.fervor = 1;
        if (tick % 500 === 0) field.sim.debug.grantBlade(rng.pick(ARCHETYPES), rng.pick([1, 2, 3, 4, 5]));
        field.tap({ ...move, dash: rng.chance(0.03), volley: rng.chance(0.04), wheel: rng.chance(0.03), cycleTarget: rng.chance(0.02) });
        for (const blade of field.state.blades) {
          jump = Math.max(jump, Math.hypot(blade.x - blade.px, blade.y - blade.py, blade.z - blade.pz));
          turn = Math.max(turn, Math.acos(Math.min(1, blade.dx * blade.pdx + blade.dy * blade.pdy + blade.dz * blade.pdz)));
          roll = Math.max(roll, Math.abs(blade.roll - blade.proll));
          stretch = Math.max(stretch, Math.abs(Math.hypot(blade.dx, blade.dy, blade.dz) - 1));
          far = Math.max(far, Math.hypot(blade.x, blade.z));
        }
      }
    }
    console.log(`Largest change of a blade in one tick: ${jump.toFixed(2)} m, ${turn.toFixed(2)} rad of direction, ${roll.toFixed(2)} rad of roll`);
    expect(jump).toBeLessThan(1.25);
    expect(turn).toBeLessThan(0.41);
    expect(roll).toBeLessThan(0.5);
    expect(stretch).toBeLessThan(1e-9);
    expect(far).toBeLessThan(ARENA.radius + 4);
  });
});
