import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { ARENA, COUNTER, ENEMIES, LANTERNS, TICK, TOAD, zoneOf } from '../src/game/config';
import { releaseSouls } from '../src/game/orbs';
import { Rng } from '../src/game/rng';
import type { DamageSource } from '../src/game/types';
import { composeWave } from '../src/game/waves';
import type { Enemy, World } from '../src/game/world';
import { Field, only, sum } from './field';

/** Enough of a world for the functions that are called from outside. */
const worldOf = ({ state, sim }: Field) => ({ state, lastId: 9000 + state.tick * 50, events: [], rng: new Rng(3), director: {}, sim }) as unknown as World;

const strike = (field: Field, enemy: Enemy, options: { damage?: number; stagger?: number; family?: 'slash' | 'pierce' | 'crush' } = {}) => {
  const { damage = 1, stagger = 0.1, family } = options;
  const w = worldOf(field);
  strikeEnemy(w, enemy, { damage, dirX: 0, dirZ: 1, push: 0, stagger, poise: 0, crit: false, source: (family ?? 'katana') as DamageSource, family });
  return w.events;
};

/** The ronin far away with his sword at rest, and a toad that cannot leap at him. */
function pond(options: { x?: number; z?: number } = {}): { field: Field; toad: Enemy } {
  const field = new Field();
  field.sheathe();
  field.sim.debug.setInvulnerable(true);
  field.state.blades.length = 1;
  Object.assign(field.state.player, { x: 0, z: 9 });
  const toad = field.enemy('toad', options.x ?? 0, options.z ?? -3);
  Object.assign(toad, { hp: 1e5, maxHp: 1e5 });
  return { field, toad };
}

const drop = (field: Field, x: number, z: number, souls: number) => releaseSouls(worldOf(field), x, 0.8, z, souls);

/** A toad that has already swallowed something. */
function fed(belly = 4) {
  const made = pond();
  Object.assign(made.toad, { belly, digestLeft: TOAD.digests });
  return made;
}

describe('the tongue of a moon toad', () => {
  it('snatches souls out of the air and carries them into its belly', () => {
    const { field, toad } = pond();
    drop(field, 1.5, -6, 3);
    const events = field.until(() => toad.belly > 0, 3);
    const [gulp] = only(events, 'swallow');
    expect(gulp).toMatchObject({ enemyId: toad.id, souls: toad.belly, belly: toad.belly });
    expect(toad.digestLeft).toBeCloseTo(TOAD.digests, 5);
    // Not a soul is lost: whatever he did not get is in there.
    const rest = [...events, ...field.run(3)];
    const devoured = sum(only(rest, 'devour').map(({ value }) => value));
    expect(devoured + toad.belly).toBe(3);
  });

  it('reaches no further than it should, and starts and ends at its mouth', () => {
    const { field, toad } = pond();
    drop(field, 0, -6.5, 2);
    field.until(() => toad.tongue !== null, 3);
    const start = toad.tongue!;
    expect(Math.hypot(start.x - toad.x, start.z - toad.z)).toBeLessThan(1);
    let far = 0;
    let step = 0;
    field.until(() => {
      const { tongue } = toad;
      if (!tongue) return true;
      far = Math.max(far, Math.hypot(tongue.x - toad.x, tongue.z - toad.z));
      step = Math.max(step, Math.hypot(tongue.x - tongue.px, tongue.y - tongue.py, tongue.z - tongue.pz));
      return false;
    }, 3);
    expect(far).toBeGreaterThan(2);
    expect(far).toBeLessThan(TOAD.reach + 1.2);
    expect(step).toBeLessThan(TOAD.out * TICK * 1.01);
  });

  it('is of no use against souls out of reach, or once it is full', () => {
    const { field, toad } = pond();
    toad.speed = 0;
    drop(field, 0, 6, 4);
    expect(only(field.run(3), 'swallow')).toHaveLength(0);
    Object.assign(toad, { belly: TOAD.belly, digestLeft: 1e6 });
    drop(field, 1, -5, 4);
    const events = field.run(3);
    expect(only(events, 'swallow')).toHaveLength(0);
    expect(sum(only(events, 'devour').map(({ value }) => value))).toBe(4);
  });

  it('never takes more than its belly holds', () => {
    const { field, toad } = pond();
    for (let i = 0; i < 12; i++) {
      drop(field, toad.x + 1.5, toad.z - 1.5, 6);
      field.run(0.8);
      expect(toad.belly).toBeLessThanOrEqual(TOAD.belly);
    }
    expect(toad.belly).toBeGreaterThan(TOAD.belly - 3);
  });

  it('lets go when somebody strikes the toad', () => {
    const { field, toad } = pond();
    drop(field, 1.5, -6, 3);
    field.until(() => field.state.orbs.some(({ phase }) => phase === 'caught'), 3);
    strike(field, toad);
    expect(toad).toMatchObject({ anim: 'hurt', tongue: null, belly: 0 });
    const events = field.run(0.1);
    expect(field.state.orbs.every(({ phase, holderId }) => phase !== 'caught' && holderId === 0)).toBe(true);
    toad.steadyLeft = toad.cooldown = 1e6;
    expect(sum(only([...events, ...field.run(4)], 'devour').map(({ value }) => value))).toBe(3);
  });
});

describe('what a toad has swallowed', () => {
  it('comes back with interest once it is felled', () => {
    const { field, toad } = fed(5);
    const events = strike(field, toad, { damage: 1e6 });
    const owed = Math.ceil(5 * (1 + TOAD.interest));
    expect(only(events, 'spill')).toMatchObject([{ enemyId: toad.id, souls: owed }]);
    expect(sum(field.state.orbs.map(({ value }) => value))).toBe(owed + ENEMIES.toad.souls);
    expect(toad.belly).toBe(0);
  });

  it('comes back at once when a moon sabre cuts it open', () => {
    const { field, toad } = fed(4);
    const events = strike(field, toad, { family: 'slash' });
    expect(only(events, 'counter')).toMatchObject([{ family: 'slash', kind: 'toad', climax: true }]);
    expect(only(events, 'spill')).toMatchObject([{ souls: Math.ceil(4 * (1 + TOAD.interest)) }]);
    expect(toad).toMatchObject({ belly: 0, anim: 'stagger', animDuration: COUNTER.daze });
    // The other families do not open it.
    const other = fed(4);
    expect(only(strike(other.field, other.toad, { family: 'crush' }), 'spill')).toHaveLength(0);
    expect(other.toad.belly).toBe(4);
  });

  it('is gone for good when it croaks, which mends it and sends out a ring', () => {
    const { field, toad } = fed(4);
    toad.hp = toad.maxHp / 2;
    const events = field.until(() => toad.belly === 0, TOAD.digests + 5);
    expect(only(events, 'spill')).toHaveLength(0);
    expect(only(events, 'enemyWindup').filter(({ attack }) => attack === 'croak')).toHaveLength(1);
    expect(toad.hp).toBeCloseTo(toad.maxHp * (0.5 + TOAD.mends), 0);
    expect(field.state.shockwaves).toMatchObject([{ hostile: true, maxRadius: TOAD.ring.radius }]);
    expect(field.state.orbs).toHaveLength(0);
  });

  it('is what it runs away with', () => {
    const { field, toad } = fed(3);
    Object.assign(field.state.player, { x: 0, z: 0 });
    const before = Math.hypot(toad.x, toad.z);
    field.run(4);
    expect(Math.hypot(toad.x, toad.z)).toBeGreaterThan(Math.min(before + 2, ARENA.radius - 4));
  });
});

describe('a toad on the move', () => {
  it('goes only while it is off the ground, and never into a lantern', () => {
    const { field, toad } = pond({ x: 6, z: 2 });
    Object.assign(field.state.player, { x: 0, z: 0 });
    toad.cooldown = 1e6;
    let hops = 0;
    for (let i = 0; i < 20 / TICK; i++) {
      const { x, z, anim } = toad;
      field.tap();
      const moved = Math.hypot(toad.x - x, toad.z - z);
      if (anim === 'idle' && toad.anim === 'idle') expect(moved).toBeLessThan(0.05);
      if (anim === 'idle' && toad.anim === 'move') hops++;
      expect(Math.hypot(toad.x, toad.z)).toBeLessThanOrEqual(ARENA.radius);
      for (const lantern of LANTERNS) expect(Math.hypot(toad.x - lantern.x, toad.z - lantern.z)).toBeGreaterThan(lantern.radius + toad.radius - 1e-6);
    }
    expect(hops).toBeGreaterThan(10);
  });

  it('comes down on the painted spot, and hurts only whoever stands in it', () => {
    for (const stays of [true, false]) {
      const field = new Field();
      field.sheathe();
      field.state.blades.length = 1;
      const toad = field.enemy('toad', 0, 4.4);
      const { player } = field.state;
      field.until(() => toad.attack === 'pounce' && toad.anim === 'attack', 6);
      const [spot] = field.state.telegraphs;
      expect(spot).toMatchObject({ shape: 'circle', radius: TOAD.pounce, ownerId: toad.id });
      const hp = player.hp;
      let peak = 0;
      if (!stays) Object.assign(player, { x: spot.x - TOAD.pounce - 0.6, z: spot.z });
      const events = field.until(() => {
        peak = Math.max(peak, toad.y);
        return toad.anim === 'recover';
      }, 2);
      expect(peak).toBeGreaterThan(1.2);
      expect(toad).toMatchObject({ y: 0 });
      // The two of them make room for each other at once.
      expect(Math.hypot(toad.x - spot.x, toad.z - spot.z)).toBeLessThan(stays ? 0.6 : 0.05);
      expect(only(events, 'groundImpact')).toHaveLength(1);
      expect(player.hp < hp).toBe(stays);
    }
  });

  it('falls out of the air when it is staggered there', () => {
    const { field, toad } = pond({ z: 5 });
    field.until(() => toad.attack === 'pounce' && toad.y > 1, 6);
    strike(field, toad, { stagger: 0.6 });
    expect(toad.anim).toBe('stagger');
    field.run(0.4);
    expect(toad.y).toBe(0);
    expect(field.state.telegraphs).toHaveLength(0);
  });
});

describe('the waves', () => {
  it('bring toads from the second zone on, and never more than four', () => {
    for (let number = 1; number <= 60; number++) {
      if (number % 5 === 0) continue;
      const toads = composeWave(number, new Rng(number)).flat().filter(({ kind }) => kind === 'toad').length;
      if (zoneOf(number) === 1) expect(toads).toBe(0);
      else expect(toads).toBeGreaterThan(0);
      expect(toads).toBeLessThanOrEqual(4);
    }
  });
});
