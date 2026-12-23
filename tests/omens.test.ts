/** The omens: when one comes, which rule it changes, and that nothing of it stays behind. */
import { describe, expect, it } from 'vitest';
import { ARENA, BLOOD, ECLIPSE, ENEMIES, foeDamage, foeHealth, GIFTS, LANTERNS, OMEN_ORDER, OMENS_FROM, SOUL, STILL, STORM, WAVES_PER_ZONE } from '../src/game/config';
import { omenOf } from '../src/game/signs';
import type { OmenId } from '../src/game/types';
import { Environment } from '../src/render/environment';
import { paletteOf, type BiomePalette } from '../src/render/palette';
import { Field, only, sum } from './field';

/** A fight under an omen with nobody in it but one husk, too far away to matter, for whom the wave goes on. */
function under(id: OmenId | null, number = 11) {
  const field = new Field();
  const { state } = field;
  field.sheathe();
  field.dummy('husk', 0, -13);
  state.wave.number = number;
  state.wave.phase = 'fighting';
  field.sim.debug.omen(id);
  field.sim.drainEvents();
  return { field, state, player: state.player };
}

const firstWave = (zone: number) => (zone - 1) * WAVES_PER_ZONE + 1;

describe('an omen', () => {
  it('comes with the third zone, lasts all of it, and gives way to another', () => {
    for (let seed = 0; seed < 40; seed++) {
      for (let wave = 1; wave < firstWave(OMENS_FROM); wave++) expect(omenOf(seed, wave)).toBeNull();
      const round = [];
      for (let zone = OMENS_FROM; zone < OMENS_FROM + 9; zone++) {
        const during = Array.from({ length: WAVES_PER_ZONE }, (_, step) => omenOf(seed, firstWave(zone) + step));
        expect(new Set(during).size).toBe(1);
        round.push(during[0]);
      }
      for (let i = 0; i + 2 < round.length; i++) expect(new Set(round.slice(i, i + 3)).size).toBe(3);
    }
    const firsts = Array.from({ length: 600 }, (_, seed) => omenOf(seed, 11));
    for (const id of OMEN_ORDER) expect(firsts.filter((first) => first === id)).toHaveLength(200);
  });

  it('comes in with the front of its season and stays through the pause and the waves', () => {
    const field = new Field({ waves: true, seed: 7 });
    const { state } = field;
    field.sim.debug.setInvulnerable(true);
    field.sim.debug.gotoWave(10);
    expect(state.omen).toBeNull();
    field.run(0.5);
    field.sim.debug.hurtBoss(1);
    const events = field.until(() => state.wave.number === 11);
    const id = omenOf(7, 11);
    expect(only(events, 'biome')).toMatchObject([{ passage: true, omen: id }]);
    expect(state.omen?.id).toBe(id);
    field.sim.setBiome('autumn');
    expect(state.omen?.id).toBe(id);
    field.sim.debug.gotoWave(16);
    expect(state.omen?.id).toBe(omenOf(7, 16));
    expect(state.omen?.id).not.toBe(id);
    field.sim.startRun({ seed: 7 });
    expect(state.omen).toBeNull();
  });

  it('is gone on the title screen', () => {
    const { field, state } = under('storm');
    field.until(() => state.telegraphs.length > 0);
    field.sim.toTitle();
    expect(state).toMatchObject({ phase: 'title', omen: null, telegraphs: [] });
  });
});

describe('thunder rain', () => {
  it('marks where he is going well before it strikes, and strikes only there', () => {
    const { field, state, player } = under('storm');
    for (let bolt = 1; bolt <= 6; bolt++) {
      player.hp = player.maxHp;
      field.until(() => state.telegraphs.length > 0);
      expect(state.telegraphs).toHaveLength(bolt % 3 === 0 ? 2 : 1);
      const [mark, astray] = state.telegraphs.map((warning) => ({ ...warning }));
      expect(mark).toMatchObject({ shape: 'circle', radius: STORM.radius, duration: STORM.notice });
      expect(Math.hypot(mark.x - player.x, mark.z - player.z)).toBeLessThan(0.1);
      if (astray) expect(Math.hypot(astray.x - mark.x, astray.z - mark.z)).toBeGreaterThan(STORM.radius);
      const early = field.run(STORM.notice - 0.05);
      expect(only(early, 'skyfall')).toEqual([]);
      const late = field.run(0.1);
      expect(only(late, 'skyfall')).toContainEqual({ type: 'skyfall', x: mark.x, z: mark.z, radius: STORM.radius });
      expect(only(late, 'playerHit')).toHaveLength(1);
      expect(state.telegraphs).toEqual([]);
    }
  });

  it('is walked out of, and its harm grows like that of the enemies', () => {
    const harm = (number: number) => {
      const { field, state } = under('storm', number);
      return only(field.until(() => state.stats.damageTaken > 0), 'playerHit')[0].damage;
    };
    for (const number of [11, 14, 17]) expect(harm(number)).toBe(Math.round(STORM.harm * foeDamage(number)));
    const { field, state } = under('storm');
    field.until(() => state.telegraphs.length > 0);
    const events = field.run(STORM.notice + 0.1, { moveX: 1 });
    expect(only(events, 'skyfall')).toHaveLength(1);
    expect(only(events, 'playerHit')).toEqual([]);
  });

  it('strikes enemies he leads under it, also when it kills several who were about to strike', () => {
    const { field, state } = under('storm');
    field.sim.debug.setInvulnerable(true);
    const near = field.dummy('brute', 0.8, 0.8);
    const far = field.dummy('brute', 8, 0);
    field.until(() => state.telegraphs.some(({ ownerId }) => ownerId === state.omen?.ownerId));
    for (const [x, z] of [[0.5, -1], [-0.7, -0.9], [-1, 0.6]]) Object.assign(field.enemy('husk', x, z), { hp: 1, cooldown: 0 });
    const events = field.until(() => state.stats.kills >= 3, STORM.notice + 0.1);
    expect(only(events, 'skyfall')).toHaveLength(1);
    const hits = only(events, 'hit').filter(({ source }) => source === 'sky');
    expect(hits).toHaveLength(4);
    expect(near.maxHp - near.hp).toBeCloseTo(STORM.damage * foeHealth(11), 0);
    expect(far.hp).toBe(far.maxHp);
    expect(state.telegraphs).toEqual([]);
  });

  it('holds its breath between the waves, and stays inside the pond', () => {
    const { field, state, player } = under('storm');
    field.sim.debug.setInvulnerable(true);
    Object.assign(player, { x: 0, z: ARENA.radius - 0.4 });
    const events = field.until(() => state.telegraphs.length > 0);
    expect(only(events, 'skyfall')).toEqual([]);
    for (const { x, z } of state.telegraphs) expect(Math.hypot(x, z)).toBeLessThanOrEqual(ARENA.radius);
    state.wave.phase = 'intermission';
    field.run(STORM.notice + 0.2);
    expect(only(field.run(12), 'skyfall')).toEqual([]);
  });

  it('is held back by still water like the enemies are', () => {
    const { field, state } = under('storm');
    field.until(() => state.telegraphs.length > 0);
    state.still.left = 1.2;
    const [mark] = state.telegraphs;
    const from = mark.time;
    field.run(1);
    expect(mark.time - from).toBeLessThan(1 / STILL.span + 0.05);
  });
});

describe('a blood moon', () => {
  it('drives the enemies on', () => {
    const calm = under(null).field.enemy('husk', 0, 6);
    const driven = under('blood').field.enemy('husk', 0, 6);
    expect(calm.speed).toBe(ENEMIES.husk.speed);
    expect(driven.speed / calm.speed).toBeCloseTo(BLOOD.speed, 5);
    expect(driven.damage).toBe(calm.damage);
    const strikes = (id: OmenId | null) => {
      const { field } = under(id);
      field.sim.debug.setInvulnerable(true);
      field.enemy('husk', 0, 1.6);
      return only(field.run(20), 'enemyAttack').length;
    };
    expect(strikes('blood')).toBeGreaterThan(strikes(null));
  });

  it('makes every soul mend more, with the lotus as well', () => {
    const mended = (id: OmenId | null, lotus: boolean) => {
      const { field, player } = under(id);
      if (lotus) field.sim.debug.bless('lotus');
      field.dummy('husk', 0, 2, 1);
      player.hp = 10;
      field.tap({ toggleAuto: true });
      const events = field.run(4);
      return { gain: player.hp - 10, souls: sum(only(events, 'devour').map(({ value }) => value)) };
    };
    for (const lotus of [false, true]) {
      const each = SOUL.healPerSoul + (lotus ? GIFTS.lotus.heal : 0);
      const calm = mended(null, lotus);
      const moon = mended('blood', lotus);
      expect(calm.gain / calm.souls).toBeCloseTo(each, 5);
      expect(moon.gain / moon.souls).toBeCloseTo(each * BLOOD.heal, 5);
    }
  });
});

describe('an eclipse', () => {
  it('leaves one lantern burning, and moves its flame on, but never far', () => {
    const { field, state } = under('eclipse');
    field.sim.debug.setInvulnerable(true);
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const from = state.omen!.lantern;
      expect(from).toBeGreaterThanOrEqual(0);
      seen.add(from);
      const [move, ...others] = only(field.until(() => state.omen!.lantern !== from, ECLIPSE.stays + 1), 'lightMoves');
      expect(others).toEqual([]);
      expect(move).toEqual({ type: 'lightMoves', from, to: state.omen!.lantern });
      const apart = Math.abs(move.to - from);
      expect(Math.min(apart, LANTERNS.length - apart)).toBeOneOf([2, 3]);
    }
    expect(seen.size).toBe(LANTERNS.length);
  });

  it('makes his blows strong in its light and weak in the dark', () => {
    const blow = (id: OmenId | null, near: boolean) => {
      const { field, state, player } = under(id);
      const { x, z } = LANTERNS[state.omen?.lantern ?? 0];
      const way = near ? 1 - 3 / Math.hypot(x, z) : -1;
      Object.assign(player, { x: x * way, z: z * way });
      field.tap();
      expect(state.omen?.lit ?? false).toBe(id !== null && near);
      field.dummy('brute', player.x, player.z + 1.5);
      field.tap({ toggleAuto: true });
      const [hit] = only(field.until(() => state.stats.damageDealt > 0), 'hit');
      return hit.damage / (hit.crit ? 2 : 1);
    };
    const plain = blow(null, true);
    // Damage is told in whole numbers.
    expect(blow('eclipse', true) / plain).toBeCloseTo(ECLIPSE.lit, 1);
    expect(blow('eclipse', false) / plain).toBeCloseTo(ECLIPSE.dark, 1);
  });

  it('keeps the flame where it is between the waves', () => {
    const { field, state } = under('eclipse');
    const { lantern } = state.omen!;
    state.wave.phase = 'intermission';
    field.run(ECLIPSE.stays * 2);
    expect(state.omen?.lantern).toBe(lantern);
    state.wave.phase = 'fighting';
    field.run(0.1);
    expect(state.omen?.lantern).not.toBe(lantern);
  });
});

describe('the light of an omen', () => {
  /** Rounded, since a blend may miss the last digit. */
  const told = (palette: BiomePalette) => JSON.stringify(palette, (_, value) => (typeof value === 'number' ? Number(value.toFixed(9)) : value));
  const settle = (env: Environment) => {
    for (let i = 0; i < 600; i++) env.update(1 / 60);
  };

  it('changes with it, while leaves and flowers stay as they are', () => {
    const env = new Environment('autumn');
    env.setBiome('autumn', 0, 0, false, 'storm');
    env.update(1 / 60);
    expect(env.blend).toBeLessThan(1);
    expect(env.turning).toBe(false);
    settle(env);
    expect(told(env.palette)).toBe(told(paletteOf('autumn', 'storm')));
    expect(env.uniforms.uRain.value.y).toBe(1);
    env.setBiome('winter', 0, 0, true, 'eclipse');
    env.update(1 / 60);
    expect(env.turning).toBe(true);
    settle(env);
    expect(told(env.palette)).toBe(told(paletteOf('winter', 'eclipse')));
    env.setBiome('winter');
    settle(env);
    expect(told(env.palette)).toBe(told(paletteOf('winter', null)));
    expect(env.uniforms.uRain.value.y).toBe(0);
  });

  it('flashes with lightning for a moment, and not at all for those who prefer less motion', () => {
    const env = new Environment('spring');
    env.glare(1);
    expect(env.uniforms.uGlare.value).toBe(1);
    for (let i = 0; i < 60; i++) env.update(1 / 60);
    expect(env.uniforms.uGlare.value).toBeLessThan(0.01);
    env.glareScale = 0;
    env.glare(1);
    expect(env.uniforms.uGlare.value).toBeLessThan(0.01);
  });
});
