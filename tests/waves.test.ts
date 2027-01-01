import { describe, expect, it } from 'vitest';
import { ASCENT, BIOME_ORDER, BOSS_NAMES, ENEMIES, foeDamage, foeHealth, INTERMISSION, isBossWave, PLAYER, RANK_BONUS, rankFrom, RANKS, stepOf, TEMPER, WAVE_GROWTH, WAVES_PER_ZONE, ZONE_PAUSE, zoneOf } from '../src/game/config';
import { Rng } from '../src/game/rng';
import { createSim } from '../src/game/sim';
import type { GameEvent } from '../src/game/types';
import { composeWave } from '../src/game/waves';
import { IDLE } from './bot';
import { Field, only, sum } from './field';

const count = (groups: ReturnType<typeof composeWave>, kind: string) => sum(groups.map((group) => group.filter((recruit) => recruit.kind === kind).length));
const elites = (groups: ReturnType<typeof composeWave>) => sum(groups.map((group) => group.filter((recruit) => recruit.trait).length));

/** Defeats everything on the field at once. */
function sweep(field: Field): void {
  for (const enemy of field.state.enemies) if (enemy.anim !== 'death') enemy.hp = Math.min(enemy.hp, 0.5);
}

/** Plays a wave to its end by brute force. */
function clearWave(field: Field): GameEvent[] {
  const { number } = field.state.wave;
  field.sim.debug.setInvulnerable(true);
  return field.until(
    () => {
      sweep(field);
      if (field.state.offer) field.enter();
      return field.state.wave.number !== number || field.state.wave.phase === 'cleared';
    },
    150,
    { volley: true },
  );
}

describe('the make-up of a wave', () => {
  it('starts with husks, adds wisps, then brutes and elites', () => {
    const waves = [1, 2, 3, 4].map((number) => composeWave(number, new Rng(1)));
    expect(waves.map((wave) => count(wave, 'wisp') > 0)).toEqual([false, true, true, true]);
    expect(waves.map((wave) => count(wave, 'brute') > 0)).toEqual([false, false, true, true]);
    expect(waves.map((wave) => elites(wave) > 0)).toEqual([false, false, true, true]);
    for (const wave of waves) {
      expect(wave.length).toBeGreaterThan(3);
      expect(wave[0].length).toBeLessThan(wave[wave.length - 1].length);
    }
  });

  it('shows every trait of the elites once in the first zone, and goes on dealing them out in turn', () => {
    const traits = (zone: number) =>
      [3, 4].flatMap((step) => composeWave((zone - 1) * WAVES_PER_ZONE + step, new Rng(zone)).flat()).flatMap(({ trait }) => (trait ? [trait] : []));
    expect(traits(1).sort()).toEqual(['aegis', 'shade', 'volatile']);
    for (let zone = 2; zone <= 4; zone++) expect(new Set(traits(zone)).size).toBe(3);
  });

  it('grows with every zone, up to a limit', () => {
    const size = (number: number) => sum(composeWave(number, new Rng(1)).map((group) => group.length));
    for (let step = 1; step <= 4; step++) {
      expect(size(step + 5)).toBeGreaterThan(size(step));
      expect(size(step + 10)).toBeGreaterThan(size(step + 5));
      expect(size(step + 250)).toBe(size(step + 100));
      expect(size(step + 250)).toBeLessThanOrEqual(80);
    }
  });
});

describe('the course of a run', () => {
  it('begins with a short pause, two blades and the first wave', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    expect(state).toMatchObject({ phase: 'playing', lockId: 0, boss: null });
    expect(state.wave).toMatchObject({ number: 1, phase: 'intermission' });
    expect(state.blades.map((blade) => [blade.archetype, blade.tier])).toEqual([['slash', 1], ['pierce', 1]]);
    const events = field.until(() => state.wave.phase === 'fighting');
    expect(only(events, 'waveStart')).toEqual([{ type: 'waveStart', number: 1, boss: false }]);
  });

  it('counts down everyone still to come', () => {
    const field = new Field({ waves: true });
    field.until(() => field.state.wave.phase === 'fighting');
    const total = field.state.wave.remaining;
    expect(total).toBeGreaterThan(20);
    field.sim.debug.setInvulnerable(true);
    let kills = 0;
    for (let i = 0; i < 60 * 40 && field.state.wave.number === 1; i++) {
      kills += only(field.tap({ volley: true }), 'kill').length;
      if (field.state.wave.number === 1) expect(field.state.wave.remaining).toBe(total - kills);
      expect(field.state.enemies.length).toBeLessThan(total);
    }
    expect(kills).toBe(total);
  });

  it.each([1, 2, 3, 4, 5, 6])('sends everyone up from the water at a distance from him (seed %i)', (seed) => {
    const field = new Field({ waves: true, seed });
    const { player } = field.state;
    for (let i = 0; i < 60 * 30; i++) {
      for (const spawn of only(field.tap({ moveX: Math.sin(i / 90), moveZ: Math.cos(i / 90) }), 'enemySpawn')) {
        expect(Math.hypot(spawn.x - player.x, spawn.z - player.z)).toBeGreaterThan(4);
        expect(Math.hypot(spawn.x, spawn.z)).toBeGreaterThan(8);
      }
      sweep(field);
    }
  });

  it('leads through five waves to the warden and on into the next season', () => {
    const field = new Field({ waves: true, biome: 'autumn' });
    const { state } = field;
    const cleared: number[] = [];
    for (let number = 1; number < WAVES_PER_ZONE; number++) {
      cleared.push(...only(clearWave(field), 'waveClear').map((event) => event.number));
      expect(state.wave).toMatchObject({ number: number + 1, phase: 'intermission' });
      expect(state.wave.timer).toBeCloseTo(INTERMISSION, 1);
    }
    expect(cleared).toEqual([1, 2, 3, 4]);

    const rise = field.until(() => state.wave.phase === 'boss');
    expect(only(rise, 'waveStart')).toEqual([{ type: 'waveStart', number: 5, boss: true }]);
    expect(only(rise, 'bossSpawn')).toMatchObject([BOSS_NAMES.autumn]);
    expect(state.boss).toMatchObject({ ...BOSS_NAMES.autumn, phase: 1, hp: Math.round(ENEMIES.warden.hp * foeHealth(5)) });
    expect(state.wave.remaining).toBe(1);

    field.run(3);
    field.sim.debug.spawn('husk', 3, 3);
    field.sim.debug.setInvulnerable(false);
    state.player.hp = 30;
    field.sim.debug.hurtBoss(1);
    const fall = field.until(() => state.wave.phase === 'cleared', 2);
    expect(only(fall, 'bossDefeated')).toHaveLength(1);
    expect(only(fall, 'waveClear')).toEqual([{ type: 'waveClear', number: 5 }]);
    expect(only(fall, 'kill').map((kill) => kill.kind)).toContain('husk');
    expect(state.wave.remaining).toBe(0);
    expect(state.wave.timer).toBeCloseTo(ZONE_PAUSE, 1);

    // Heaven may have a word with him before he gets his gift.
    const pause = field.until(() => state.wave.number === 6);
    field.sim.debug.setInvulnerable(true);
    pause.push(...field.until(() => state.offer !== null, 30));
    expect(only(pause, 'zoneClear')).toEqual([{ type: 'zoneClear', number: 5, nextBiome: 'winter' }]);
    const [{ x, z }] = only(fall, 'bossDefeated');
    expect(only(pause, 'biome')).toEqual([{ type: 'biome', biome: 'winter', x, z, passage: true, omen: null }]);
    // It has time to cross the pond before the next zone begins.
    const passed = pause.findIndex((event) => event.type === 'biome');
    expect(pause.findIndex((event) => event.type === 'zoneClear')).toBeLessThan(passed);
    expect(passed).toBeLessThan(pause.findIndex((event) => event.type === 'offer'));
    expect(only(pause, 'playerHit')).toHaveLength(0);
    expect(state.player.hp).toBeGreaterThan(30 + state.player.maxHp * 0.3);
    expect(state.boss).toBeNull();
    expect(state.wave).toMatchObject({ number: 6, phase: 'intermission' });

    field.enter();
    // The specialist comes first, followed by the pond reinforcements at the normal spawn interval.
    const start = field.until(() => state.enemies.some((enemy) => enemy.kind === 'husk' && !enemy.workshopRole));
    expect(only(start, 'waveStart')).toMatchObject([{ number: 6, boss: false }]);
    expect(state.workshop?.site).toBeTruthy();
    expect(state.enemies.some((enemy) => enemy.workshopRole)).toBe(true);
    // A specialist can share the husk's combat rig, but has its own health multiplier.
    const husk = state.enemies.find((enemy) => enemy.kind === 'husk' && !enemy.trait && !enemy.workshopRole);
    expect(husk?.maxHp).toBe(Math.round(ENEMIES.husk.hp * WAVE_GROWTH.hp ** 5));
  });

  it('counts five waves to a zone, with a boss in the last', () => {
    const waves = [1, 4, 5, 6, 10, 11, 105];
    expect(waves.map(zoneOf)).toEqual([1, 1, 1, 2, 2, 3, 21]);
    expect(waves.map(stepOf)).toEqual([1, 4, 5, 1, 5, 1, 5]);
    expect(waves.map(isBossWave)).toEqual([false, false, true, false, true, false, true]);
  });

  it('makes every wave harder than the last, without end', () => {
    expect([foeHealth(1), foeDamage(1)]).toEqual([1, 1]);
    for (let number = 1; number < 200; number++) {
      expect(foeHealth(number + 1) / foeHealth(number)).toBeCloseTo(number < WAVE_GROWTH.full ? WAVE_GROWTH.hp : WAVE_GROWTH.late);
      expect(foeDamage(number + 1) / foeDamage(number)).toBeCloseTo(WAVE_GROWTH.damage);
    }
  });

  it('goes on far beyond anything a player will see', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    field.sim.debug.gotoWave(498);
    const events = [...clearWave(field), ...clearWave(field)];
    expect(state.wave.number).toBe(500);
    events.push(...field.until(() => state.boss !== null, 40));
    expect(only(events, 'waveStart').map(({ number, boss }) => [number, boss])).toEqual([[498, false], [499, false], [500, true]]);
    expect(Number.isFinite(state.boss?.hp)).toBe(true);
  });

  it('goes round the seasons for as long as he lives', () => {
    const field = new Field({ waves: true, biome: 'spring' });
    const seasons = [field.state.biome];
    field.sim.debug.setInvulnerable(true);
    for (let zone = 1; zone <= 4; zone++) {
      field.sim.debug.gotoWave(zone * WAVES_PER_ZONE);
      field.run(0.5);
      field.sim.debug.hurtBoss(1);
      field.until(() => zoneOf(field.state.wave.number) === zone + 1);
      seasons.push(field.state.biome);
    }
    expect(seasons).toEqual([...BIOME_ORDER, ...BIOME_ORDER].slice(0, 5));
  });

  it('changes only the scenery when the season is switched by hand', () => {
    const field = new Field({ waves: true });
    field.until(() => field.state.enemies.length > 2);
    const before = { ...field.state.wave, enemies: field.state.enemies.length };
    field.sim.setBiome('winter');
    const { x, z } = field.state.player;
    expect(field.sim.drainEvents()).toEqual([{ type: 'biome', biome: 'winter', x, z, passage: false, omen: null }]);
    field.sim.setBiome('winter');
    expect(field.sim.drainEvents()).toEqual([]);
    expect({ ...field.state.wave, enemies: field.state.enemies.length }).toEqual(before);
    field.sim.debug.gotoWave(WAVES_PER_ZONE);
    expect(field.state.boss?.epithet).toBe(BOSS_NAMES.winter.epithet);
    field.sim.debug.hurtBoss(1);
    field.until(() => field.state.wave.number === 6);
    expect(field.state.biome).toBe('spring');
  });
});

describe('Conquest Rank', () => {
  it('rises with kills and waves, and makes him a little stronger for good', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    const events = [...clearWave(field), ...clearWave(field)];
    const { rank, player } = state;
    expect(rank.index).toBeGreaterThan(0);
    expect(only(events, 'rankUp').map((event) => event.index)).toEqual(Array.from({ length: rank.index }, (_, i) => i + 1));
    expect(rank.tempered).toBe(2);
    expect(player.maxHp).toBe(PLAYER.maxHp + rank.index * RANK_BONUS.hp + 2 * TEMPER.hp);
    expect(rank.points).toBeGreaterThanOrEqual(rank.floor);
    expect(rank.floor).toBe(RANKS[rank.index].points);
    expect(rank.next).toBe(RANKS[rank.index + 1].points);
  });

  it('can climb several steps at once, and has no end', () => {
    const field = new Field();
    const husk = field.dummy('husk', 0, 2, 1);
    husk.points = rankFrom(9);
    const events = field.until(() => husk.anim === 'death');
    expect(only(events, 'rankUp').map((event) => event.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const top = RANKS[RANKS.length - 1].points;
    expect(field.state.rank).toMatchObject({ index: 9, points: top + 4 * ASCENT, floor: top + 4 * ASCENT, next: top + 5 * ASCENT });
  });
});

describe('the title and starting over', () => {
  it('shows the ronin with five blades and nothing else', () => {
    const sim = createSim();
    for (let i = 0; i < 600; i++) sim.step(IDLE);
    const { state } = sim;
    expect(state).toMatchObject({ phase: 'title', enemies: [], orbs: [], projectiles: [], telegraphs: [] });
    expect(state.player).toMatchObject({ x: 0, z: 0, action: 'idle', facing: 0.4 });
    expect(state.blades.map((blade) => `${blade.archetype}${blade.tier}`)).toEqual(['slash3', 'pierce2', 'crush3', 'pierce4', 'slash2']);
    expect(sim.drainEvents()).toEqual([]);
  });

  it('starts every run afresh and keeps the objects views hold on to', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    const { player, blades, enemies, soul, wave, rank, stats } = state;
    field.sim.debug.setInvulnerable(true);
    clearWave(field);
    field.tap({ toggleAuto: true });
    field.sim.startRun({ seed: 99, biome: 'winter' });
    expect(field.sim.state).toBe(state);
    expect([state.player, state.blades, state.enemies, state.soul, state.wave, state.rank, state.stats]).toEqual([player, blades, enemies, soul, wave, rank, stats]);
    expect(state.player).toBe(player);
    expect(state.blades).toBe(blades);
    expect(state).toMatchObject({ seed: 99, biome: 'winter', tick: 0, time: 0, phase: 'playing' });
    expect(player).toMatchObject({ x: 0, z: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp });
    expect(stats).toEqual({ time: 0, kills: 0, bossKills: 0, merges: 0, damageDealt: 0, damageTaken: 0 });
    expect(soul).toMatchObject({ gauge: 0, fervor: 0, devoured: 0 });
    expect(blades).toHaveLength(2);
    expect(field.sim.drainEvents()).toEqual([{ type: 'runStart' }, { type: 'biome', biome: 'winter', x: 0, z: 0, passage: false, omen: null }]);
    field.sim.toTitle();
    expect(state).toMatchObject({ phase: 'title', biome: 'winter' });
    expect(blades).toHaveLength(5);
  });

  it('remembers the choice to slash by hand', () => {
    const field = new Field({ waves: true });
    field.sheathe();
    field.sim.startRun();
    expect(field.state.player.autoSlash).toBe(false);
    field.sim.toTitle();
    field.sim.startRun();
    expect(field.state.player.autoSlash).toBe(false);
    expect(createSim().state.player.autoSlash).toBe(true);
  });

  it('uses another seed for every run unless told which', () => {
    const sim = createSim();
    sim.startRun();
    const first = sim.state.seed;
    sim.startRun();
    expect(sim.state.seed).not.toBe(first);
  });
});

describe('the shortcuts for checks', () => {
  it('jump to any wave and leave a clean field', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    field.sim.debug.setInvulnerable(true);
    field.until(() => state.wave.number === 2 && state.telegraphs.length > 0, 60);
    field.tap({ volley: true });
    field.run(0.4);
    for (const number of [4, 5, 1, 15, 33]) {
      field.sim.debug.gotoWave(number);
      expect(state).toMatchObject({ orbs: [], projectiles: [], telegraphs: [], shockwaves: [] });
      expect(state.volley).toMatchObject({ phase: 'ready', cooldownLeft: 0 });
      expect(state.blades.every((blade) => blade.phase === 'orbit')).toBe(true);
      expect(state.wave).toMatchObject({ number, phase: isBossWave(number) ? 'boss' : 'fighting' });
      expect(state.boss !== null).toBe(isBossWave(number));
      field.run(1.3, { volley: true });
    }
  });

  it('start a run first when there is none', () => {
    const sim = createSim();
    sim.debug.gotoWave(5);
    expect(sim.state).toMatchObject({ phase: 'playing', wave: { number: 5, phase: 'boss' } });
    expect(sim.drainEvents().map((event) => event.type)).toEqual(['runStart', 'waveStart', 'enemySpawn', 'bossSpawn']);
  });

  it('bring the boss down to size', () => {
    const field = new Field({ waves: true });
    field.sim.debug.gotoWave(5);
    field.run(2.2);
    field.sim.debug.hurtBoss(0.55);
    field.run(2);
    expect(field.state.boss?.phase).toBe(2);
    expect(field.state.boss?.hp).toBeLessThanOrEqual((field.state.boss?.maxHp ?? 0) * 0.45);
  });
});
