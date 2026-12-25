import { describe, expect, it } from 'vitest';
import { ICE, PLAYER, TICK } from '../src/game/config';
import { hasIce, isOnIce, openness } from '../src/game/ice';
import type { BiomeId, EnemyKind } from '../src/game/types';
import { Field, only } from './field';

const { chill, frost, hole } = ICE;
const SHUTS = hole.stays + hole.closes;

/** Nobody about, he on the dais with no blades. */
function pond(biome: BiomeId = 'winter'): Field {
  const field = new Field({ biome });
  field.state.blades.length = 0;
  Object.assign(field.state.player, { x: 0, z: 0, autoSlash: false, home: false });
  return field;
}

/** A hole that somebody has broken, so many seconds ago. */
const broken = (field: Field, x: number, z: number, radius = 2, age = 0) => field.state.holes.push({ id: 1e6 + field.state.holes.length, x, z, radius, age });

describe('the frozen pond', () => {
  it('has ice only in winter, round the dais, and not while the water has risen', () => {
    for (const biome of ['spring', 'summer', 'autumn'] as const) expect(isOnIce(pond(biome).state, 9, 0)).toBe(false);
    const { state } = pond();
    expect(isOnIce(state, 9, 0)).toBe(true);
    expect(isOnIce(state, ICE.inner - 0.1, 0)).toBe(false);
    expect(hasIce({ ...state, dragon: {} as never })).toBe(false);
  });

  it('breaks where a mountain breaker comes down, and the hole freezes over again', () => {
    const field = pond();
    const { state } = field;
    field.sim.debug.grantBlade('crush', 1);
    field.enemy('brute', 9.5, 0).hp = 1e6;
    Object.assign(state.player, { x: 5, z: 0 });
    const events = field.until(() => state.holes.length > 0, 8, { volley: true });
    const [first] = only(events, 'iceBreak');
    expect(first.radius).toBeGreaterThanOrEqual(hole.least);
    expect(first.radius).toBeLessThanOrEqual(hole.widest);
    expect(isOnIce(state, first.x, first.z)).toBe(false);
    field.until(() => state.holes.length === 0, SHUTS + 6);
    expect(isOnIce(state, first.x, first.z)).toBe(true);
  });

  it('stays open for a while and closes from the rim', () => {
    expect(openness({ age: 0 })).toBe(1);
    expect(openness({ age: hole.stays })).toBe(1);
    expect(openness({ age: hole.stays + hole.closes / 2 })).toBeCloseTo(0.5);
    expect(openness({ age: SHUTS })).toBeCloseTo(0);
  });

  it('seals in whoever stands in it, and lets them go again', () => {
    const field = pond();
    const husk = field.enemy('husk', 9, 0);
    husk.speed = 0;
    broken(field, 9, 0);
    const events = field.until(() => husk.iced > 0, SHUTS + 1);
    expect(only(events, 'iceSealed')).toMatchObject([{ caught: 1 }]);
    const { x, z } = husk;
    const meanwhile = field.run(frost.lasts - 0.1);
    expect([husk.x, husk.z]).toEqual([x, z]);
    expect(only(meanwhile, 'enemyWindup')).toHaveLength(0);
    field.run(0.2);
    expect(husk.iced).toBe(0);
    expect(husk.anim).not.toBe('stagger');
  });

  it('is hard to wade through, except for lords and whoever flies', () => {
    const cross = (kind: EnemyKind, wet: boolean) => {
      const field = pond();
      Object.assign(field.state.player, { x: 0, z: 0 });
      const enemy = field.enemy(kind, 11, 0);
      Object.assign(enemy, { cooldown: 1e6 });
      if (wet) broken(field, 11, 0, hole.widest);
      field.run(1);
      return Math.hypot(enemy.x - 11, enemy.z);
    };
    expect(cross('husk', true)).toBeLessThan(cross('husk', false) * 0.4);
    expect(cross('warden', true)).toBeCloseTo(cross('warden', false));
  });

  it('swallows whoever the blow would have sent flying', () => {
    const struck = (biome: BiomeId) => {
      const field = pond(biome);
      const husk = field.enemy('husk', 9, 0);
      Object.assign(husk, { hp: 1e6, maxHp: 1e6, speed: 0, cooldown: 1e6 });
      field.sim.debug.grantBlade('crush', 3);
      Object.assign(field.state.player, { x: 4.5, z: 0, facing: Math.PI / 2 });
      field.until(() => only(field.tap({ volley: true }), 'groundImpact').length > 0, 8);
      field.run(1);
      return Math.hypot(husk.x - 9, husk.z);
    };
    expect(struck('winter')).toBeLessThan(struck('spring') * 0.5);
  });

  it('breaks under whoever comes down after a rising cut', () => {
    const field = pond();
    const husk = field.enemy('husk', 9, 0);
    Object.assign(husk, { hp: 1e6, maxHp: 1e6, speed: 0, cooldown: 1e6, thrown: TICK, anim: 'stagger', animDuration: 3 });
    const events = field.until(() => husk.thrown === 0, 3);
    expect(only(events, 'landed')).toHaveLength(1);
    expect(only(events, 'iceBreak')).toMatchObject([{ radius: hole.least }]);
    field.until(() => husk.iced > 0, SHUTS + 1);
  });

  it('holds a kasa even if a blow throws it out of its spin', () => {
    const field = pond();
    const kasa = field.enemy('kasa', -10, 3);
    Object.assign(kasa, { hp: 1e6, maxHp: 1e6, anim: 'recover', animTime: 0, animDuration: 1.2, iced: frost.lasts });
    field.run(frost.lasts - 0.1);
    expect([kasa.anim, kasa.x, kasa.z]).toEqual(['stagger', -10, 3]);
    field.run(1);
    expect(kasa.iced).toBe(0);
    expect(kasa.anim).not.toBe('stagger');
  });

  it('leaves alone whoever stands beside it, flies, or is a lord', () => {
    const field = pond();
    const beside = field.enemy('husk', 9, 2.6);
    const wisp = field.enemy('wisp', 9.5, 0);
    const warden = field.enemy('warden', 8.5, 0);
    for (const one of [beside, wisp, warden]) Object.assign(one, { speed: 0, cooldown: 1e6 });
    broken(field, 9, 0, 2, SHUTS - TICK);
    field.tap();
    expect([beside.iced, wisp.iced, warden.iced]).toEqual([0, 0, 0]);
  });

  it('makes blows go deeper, and nobody sealed in is pushed', () => {
    const field = pond();
    const [free, sealed] = [field.enemy('husk', 0, 1.6), field.enemy('husk', 0, -1.6)];
    for (const one of [free, sealed]) Object.assign(one, { hp: 1e6, maxHp: 1e6, speed: 0, cooldown: 1e6 });
    Object.assign(sealed, { anim: 'stagger', animDuration: frost.lasts, iced: frost.lasts });
    const { x, z } = sealed;
    /** What a cut does that is not a lucky one. */
    const blow = (facing: number) => {
      for (;;) {
        Object.assign(field.state.player, { x: 0, z: 0, facing, action: 'idle', nextCombo: 0 });
        const plain = only(field.run(0.4, { slash: true }), 'hit').find(({ crit }) => !crit);
        field.run(1);
        if (plain) return plain.damage;
        if (sealed.iced > 0) sealed.iced = frost.lasts;
      }
    };
    const open = blow(0);
    sealed.iced = frost.lasts;
    // Damage comes in whole numbers.
    expect(Math.abs(blow(Math.PI) - open * frost.deeper)).toBeLessThanOrEqual(1);
    expect([sealed.x, sealed.z]).toEqual([x, z]);
    expect(sealed.pushX).toBe(0);
  });

  it('bursts whoever falls while sealed in, over all who stand close, one after the other', () => {
    const field = pond();
    const row = [8, 9.6, 11.2].map((x) => field.enemy('husk', x, 0));
    for (const one of row) Object.assign(one, { hp: 1, speed: 0, anim: 'stagger', animDuration: frost.lasts, iced: frost.lasts });
    const far = field.enemy('husk', -9, 0);
    far.speed = 0;
    Object.assign(field.state.player, { x: 6.3, z: 0, facing: Math.PI / 2 });
    const events = field.until(() => row.every((one) => one.anim === 'death' || !field.state.enemies.includes(one)), 2, { slash: true });
    expect(only(events, 'iceBurst')).toHaveLength(3);
    expect(only(events, 'hit').some(({ source }) => source === 'ice')).toBe(true);
    expect(far.hp).toBe(far.maxHp);
    field.run(frost.gone + 0.1);
    expect(row.some((one) => field.state.enemies.includes(one))).toBe(false);
  });

  it('has him by the feet as well, until he dashes', () => {
    const field = pond();
    const { player } = field.state;
    Object.assign(player, { x: 9, z: 0 });
    broken(field, 9, 0, 2, SHUTS - TICK);
    expect(only(field.tap(), 'chilled')).toHaveLength(1);
    field.run(0.3, { moveZ: 1 });
    expect(player.vz).toBeCloseTo(PLAYER.speed * chill.pace, 1);
    field.tap({ dash: true });
    expect(player.chilled).toBe(0);
  });

  it('does nothing to him if he dashes over it at that moment', () => {
    const field = pond();
    const { player } = field.state;
    Object.assign(player, { x: 9, z: 0 });
    field.tap({ dash: true, moveX: -1 });
    broken(field, player.x, 0, 2.5, SHUTS - TICK);
    expect(only(field.tap({ moveX: -1 }), 'chilled')).toHaveLength(0);
  });

  it('carries on whoever is pushed, and whoever dashes', () => {
    const slide = (biome: BiomeId) => {
      const field = pond(biome);
      const { player } = field.state;
      const husk = field.enemy('husk', 9, 6);
      Object.assign(husk, { speed: 0, cooldown: 1e6, anim: 'stagger', animDuration: 5, pushX: -4 });
      Object.assign(player, { x: 6, z: -9 });
      field.tap({ dash: true, moveX: -1 });
      field.run(1);
      return { husk: 9 - husk.x, player: 6 - player.x };
    };
    const [water, ice] = [slide('spring'), slide('winter')];
    expect(ice.husk).toBeGreaterThan(water.husk * 1.5);
    expect(ice.player).toBeGreaterThan(water.player + 0.3);
    expect(ice.player).toBeLessThan(water.player + 1.5);
  });

  it('breaks under the fist of a brute as well, and one blow more in the same place makes no second hole', () => {
    const field = pond();
    const { player, holes } = field.state;
    broken(field, 9, 0, 1.5, 1);
    Object.assign(player, { x: 9, z: 0.6 });
    const brute = field.enemy('brute', 9, 2.6);
    field.until(() => brute.anim === 'windup' && brute.attack === 'slam', 8);
    field.sim.debug.setInvulnerable(true);
    field.run(brute.animDuration - 0.1);
    holes.length = 0;
    broken(field, brute.warning!.x, brute.warning!.z, 1.5);
    const events = field.until(() => brute.struck, 3);
    expect(only(events, 'groundImpact')).toHaveLength(1);
    expect(only(events, 'iceBreak')).toHaveLength(0);
    expect(holes).toHaveLength(1);
    expect(holes[0].radius).toBeGreaterThan(1.5);
  });

  it('is gone with the season', () => {
    const field = pond();
    const husk = field.enemy('husk', 9, 0);
    Object.assign(husk, { anim: 'stagger', animDuration: 2, iced: 2 });
    broken(field, -9, 0);
    field.sim.setBiome('spring');
    field.tap();
    expect(field.state.holes).toHaveLength(0);
    expect(husk.iced).toBe(0);
  });
});
