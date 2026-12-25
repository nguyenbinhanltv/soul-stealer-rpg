import { describe, expect, it } from 'vitest';
import { ARENA, ENEMIES, LAST, MAX_BLADES, MAX_TIER, SOUL, TICK, TIER_DAMAGE } from '../src/game/config';
import { Rng } from '../src/game/rng';
import type { BladeArchetype, BladeTier } from '../src/game/types';
import { Field, only, sum } from './field';

const TRIO: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];

/** Defeats an enemy with the next slash. */
function slay(field: Field, kind: 'husk' | 'brute' | 'warden' = 'husk') {
  const enemy = field.dummy(kind, 0, 2.2, 1);
  const events = field.until(() => enemy.anim === 'death' || enemy.kneels > 0);
  // Nobody comes for a lord on his knees.
  enemy.kneels = Math.min(enemy.kneels, TICK);
  events.push(...field.until(() => enemy.anim === 'death'));
  return { enemy, events };
}

/** Fills the gauge without a fight. */
function fillGauge(field: Field) {
  const { soul, player } = field.state;
  const need = soul.need - soul.gauge;
  field.state.orbs.push({
    id: 0, phase: 'homing', age: 0, value: need, x: player.x, y: 1, z: player.z, px: player.x, py: 1, pz: player.z,
    vx: 0, vy: 0, vz: 0, hoverFor: 0, homeFor: 0, phaseAge: 0, bend: 0, holderId: 0,
  });
}

describe('soul orbs', () => {
  it('carry exactly the souls of the fallen, in at most 14 orbs', () => {
    for (const kind of ['husk', 'brute', 'warden'] as const) {
      const field = new Field();
      slay(field, kind);
      const { orbs } = field.state;
      expect(sum(orbs.map((orb) => orb.value))).toBe(ENEMIES[kind].souls);
      expect(orbs.length).toBe(Math.min(14, ENEMIES[kind].souls));
    }
  });

  it('burst upwards, hang for a moment, then curve into the sheath', () => {
    const field = new Field();
    slay(field);
    const [orb] = field.state.orbs;
    const start = { x: orb.x, y: orb.y, z: orb.z };
    const phases = new Set<string>();
    let top = 0;
    let bend = 0;
    let speed = 0;
    let last = { x: orb.x, y: orb.y, z: orb.z };
    const events = field.until(() => {
      phases.add(orb.phase);
      top = Math.max(top, orb.y);
      const { player } = field.state;
      // Distance from the straight line between the kill and the ronin.
      const dx = player.x - start.x;
      const dz = player.z - start.z;
      bend = Math.max(bend, Math.abs((orb.x - start.x) * dz - (orb.z - start.z) * dx) / Math.hypot(dx, dz));
      if (field.state.orbs.length > 0) {
        speed = Math.hypot(orb.x - orb.px, orb.z - orb.pz) * 60;
        last = { x: orb.x, y: orb.y, z: orb.z };
      }
      return field.state.orbs.length === 0;
    }, 4);
    expect([...phases]).toEqual(['burst', 'hover', 'homing']);
    expect(top).toBeGreaterThan(start.y + 0.5);
    expect(bend).toBeGreaterThan(0.3);
    expect(speed).toBeGreaterThan(3);
    expect(last.y).toBeCloseTo(0.95, 0);
    expect(only(events, 'devour')).toMatchObject([{ value: 1 }]);
  });

  it('always arrive, wherever they are freed and however he runs', () => {
    const field = new Field();
    const rng = new Rng(9);
    field.sim.debug.setInvulnerable(true);
    // The great bell would loosen more of them.
    field.state.toll.charge = 0;
    let released = 0;
    let devoured = 0;
    let oldest = 0;
    let angle = 0;
    const live = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) {
        if (rng.chance(0.04)) angle = rng.range(0, Math.PI * 2);
        const events = field.tap({ moveX: Math.sin(angle), moveZ: Math.cos(angle), dash: rng.chance(0.03) });
        released += sum(only(events, 'kill').map((kill) => ENEMIES[kill.kind].souls)) + only(events, 'lastStroke').length * LAST.souls;
        devoured += sum(only(events, 'devour').map((orb) => orb.value));
        for (const orb of field.state.orbs) oldest = Math.max(oldest, orb.age);
      }
    };
    for (let i = 0; i < 60; i++) {
      const spot = rng.range(0, Math.PI * 2);
      const enemy = field.dummy(rng.pick(['husk', 'wisp', 'brute', 'warden']), Math.sin(spot) * ARENA.radius, Math.cos(spot) * ARENA.radius);
      enemy.hp = 0.001;
      field.state.blades.length = 0;
      field.sim.debug.grantBlade('pierce', 1);
      // Defeated by a blade from across the pond.
      const before = field.state.stats.kills;
      Object.assign(field.state.player, { x: enemy.x * 0.8, z: enemy.z * 0.8 });
      while (field.state.stats.kills === before) live(1 / 60);
      live(0.4);
    }
    // Whoever is still up could free another soul at the very end.
    field.state.enemies.length = 0;
    live(3);
    expect(field.state.orbs).toHaveLength(0);
    expect(released).toBeGreaterThan(200);
    expect(devoured).toBe(released);
    expect(oldest).toBeLessThan(3.2);
  });

  it('rise and vanish when there is nobody left to devour them', () => {
    const field = new Field();
    slay(field, 'warden');
    field.state.player.hp = 1;
    const husk = field.enemy('husk', 0, 1.3);
    husk.hp = husk.maxHp = 1e6;
    field.sheathe();
    field.until(() => field.state.phase === 'dead', 3);
    field.run(6);
    expect(field.state.orbs).toHaveLength(0);
    expect(field.state.player.hp).toBe(0);
  });
});

describe('fervor', () => {
  it('rises with souls, speeds him up, and drains away', () => {
    const field = new Field();
    const { soul, player } = field.state;
    slay(field, 'brute');
    field.until(() => field.state.orbs.length === 0);
    expect(soul.fervor).toBeGreaterThan(ENEMIES.brute.souls * SOUL.fervorPerSoul * 0.7);
    expect(player.attackSpeed).toBeCloseTo(1 + soul.fervor * SOUL.attackSpeed, 5);
    let last = soul.fervor;
    for (let i = 0; i < 20; i++) {
      field.run(1);
      expect(soul.fervor).toBeLessThanOrEqual(last);
      last = soul.fervor;
    }
    expect(last).toBe(0);
    expect(player.attackSpeed).toBe(1);
  });

  it('never exceeds its maximum', () => {
    const field = new Field();
    for (let i = 0; i < 4; i++) slay(field, 'warden');
    field.run(1.2);
    expect(field.state.soul.fervor).toBeLessThanOrEqual(1);
    expect(field.state.soul.fervor).toBeGreaterThan(0.9);
  });

  it('comes with a little healing', () => {
    const field = new Field();
    const { player } = field.state;
    player.hp = 50;
    slay(field, 'brute');
    field.until(() => field.state.orbs.length === 0);
    expect(player.hp).toBeCloseTo(50 + ENEMIES.brute.souls * SOUL.healPerSoul);
  });
});

describe('the soul gauge', () => {
  it('manifests a third kind of blade first, then a twin that merges', () => {
    const field = new Field();
    fillGauge(field);
    const first = field.run(3);
    expect(only(first, 'gaugeFull')).toHaveLength(1);
    expect(only(first, 'bladeGained')).toMatchObject([{ archetype: 'crush', tier: 1 }]);
    expect(only(first, 'bladeMerged')).toHaveLength(0);
    fillGauge(field);
    const second = field.run(3);
    expect(only(second, 'bladeGained')).toHaveLength(1);
    expect(only(second, 'bladeMerged')).toMatchObject([{ tier: 2 }]);
    expect(field.state.blades).toHaveLength(3);
  });

  it('starts over with a higher price and keeps what was left over', () => {
    const field = new Field();
    const { soul } = field.state;
    expect(soul.need).toBe(SOUL.baseNeed);
    fillGauge(field);
    field.tap();
    slay(field, 'brute');
    field.until(() => field.state.orbs.length === 0);
    field.run(1);
    expect(soul.need).toBe(SOUL.baseNeed + SOUL.needGrowth);
    expect(soul.gauge).toBe(ENEMIES.brute.souls);
    expect(soul.devoured).toBe(SOUL.baseNeed + ENEMIES.brute.souls);
  });

  it('never leads into a dead end, however long it is fed', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const field = new Field({ seed });
      let gifts = 0;
      for (let i = 0; i < 90; i++) {
        fillGauge(field);
        const events = field.run(1.6, { volley: i % 3 === 0 });
        gifts += only(events, 'bladeGained').length + only(events, 'bladeMerged').length;
        expect(field.state.blades.length).toBeLessThanOrEqual(MAX_BLADES);
        expect(field.state.soul.gauge).toBeLessThanOrEqual(field.state.soul.need);
      }
      field.run(4);
      expect(gifts).toBeGreaterThan(20);
      expect(field.state.blades.map((blade) => blade.tier)).toEqual(Array(MAX_BLADES).fill(MAX_TIER));
      // Everything is perfect: a full gauge now heals and rouses him instead.
      field.state.player.hp = 40;
      field.state.soul.fervor = 0;
      fillGauge(field);
      const events = field.run(0.5);
      expect(only(events, 'playerHeal')).toHaveLength(1);
      expect(field.state.player.hp).toBeGreaterThan(60);
      expect(field.state.soul.fervor).toBeGreaterThan(0.9);
      expect(field.state.soul.gauge).toBe(0);
    }
  });
});

describe('merging', () => {
  it('turns two equal blades into one of the next tier', () => {
    const field = new Field();
    field.arm(['pierce', 1]);
    const [kept] = field.state.blades;
    field.sim.debug.grantBlade('pierce', 1);
    const other = field.state.blades[1];
    const events = field.until(() => field.state.blades.length === 1, 3);
    expect(only(events, 'bladeMerged')).toEqual([{ type: 'bladeMerged', bladeId: kept.id, consumedId: other.id, archetype: 'pierce', tier: 2 }]);
    expect(kept).toMatchObject({ tier: 2, slot: 0 });
    expect(kept.evolveLeft).toBeCloseTo(1, 1);
    expect(field.state.stats.merges).toBe(1);
    field.run(1.1);
    expect(kept.evolveLeft).toBe(0);
  });

  it('brings the two together before they become one', () => {
    const field = new Field();
    field.arm(['slash', 2], ['pierce', 1], ['crush', 1], ['pierce', 3]);
    field.sim.debug.grantBlade('slash', 2);
    const a = field.state.blades[0];
    const b = field.state.blades[4];
    let gap = Infinity;
    field.until(() => {
      gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
      return field.state.blades.length === 4;
    }, 3);
    expect(gap).toBeLessThan(0.15);
    expect(field.state.blades.map((blade) => blade.slot)).toEqual([0, 1, 2, 3]);
  });

  it('goes on in a chain', () => {
    const field = new Field();
    field.arm(['crush', 3], ['crush', 2], ['crush', 1]);
    field.sim.debug.grantBlade('crush', 1);
    const events = field.run(6);
    expect(only(events, 'bladeMerged').map((merge) => merge.tier)).toEqual([2, 3, 4]);
    expect(field.state.blades).toMatchObject([{ archetype: 'crush', tier: 4 }]);
  });

  it('leaves different kinds, different tiers and finished blades alone', () => {
    const field = new Field();
    field.arm(['slash', 1], ['pierce', 1], ['slash', 2], ['crush', 5], ['crush', 5]);
    expect(only(field.run(4), 'bladeMerged')).toHaveLength(0);
    expect(field.state.blades).toHaveLength(5);
  });

  it('waits until both are back in the fan', () => {
    const field = new Field();
    field.arm(['slash', 1], ['pierce', 1]);
    field.dummy('brute', 0, 7);
    field.tap({ volley: true });
    field.run(0.5);
    field.sim.debug.grantBlade('slash', 1);
    const away = field.until(() => field.state.volley.phase === 'cooldown');
    expect(only(away, 'bladeMerged')).toHaveLength(0);
    expect(only(field.run(3), 'bladeMerged')).toHaveLength(1);
  });

  it('never makes the fan weaker', () => {
    for (let tier = 1; tier < MAX_TIER; tier++) expect(TIER_DAMAGE[tier + 1]).toBeGreaterThanOrEqual(TIER_DAMAGE[tier] * 2);
  });

  it('evolves the weakest blade when six blades hold no pair', () => {
    const field = new Field();
    const fan: readonly (readonly [BladeArchetype, BladeTier])[] = [['slash', 2], ['pierce', 2], ['crush', 1], ['slash', 4], ['pierce', 5], ['crush', 4]];
    field.arm(...fan);
    const weakest = field.state.blades[2];
    fillGauge(field);
    const events = field.run(1);
    expect(only(events, 'bladeGained')).toHaveLength(0);
    expect(only(events, 'bladeMerged')).toEqual([{ type: 'bladeMerged', bladeId: weakest.id, consumedId: weakest.id, archetype: 'crush', tier: 2 }]);
    expect(field.state.blades).toHaveLength(MAX_BLADES);
  });

  it('makes room for a gift in a full fan by dropping the weakest', () => {
    const field = new Field();
    field.arm(['slash', 2], ['pierce', 2], ['crush', 1], ['slash', 4], ['pierce', 5], ['crush', 4]);
    field.sim.debug.grantBlade('crush', 3);
    expect(field.state.blades.map((blade) => `${blade.archetype}${blade.tier}`)).toEqual(['slash2', 'pierce2', 'slash4', 'pierce5', 'crush4', 'crush3']);
    expect(TRIO.every((archetype) => field.state.blades.some((blade) => blade.archetype === archetype))).toBe(true);
  });
});
