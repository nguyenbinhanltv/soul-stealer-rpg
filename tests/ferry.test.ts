import { describe, expect, it } from 'vitest';
import { ARENA, FERRY, foeDamage, OBSTACLES, PLAYER, TICK } from '../src/game/config';
import { lampAt, lampsLeft } from '../src/game/ferry';
import type { Ferry } from '../src/game/world';
import { Field, only } from './field';

const { course, hull, lamps, pole, souls, thanks, waits } = FERRY;

/** The boat of the given wave, just out of the mist, with nobody else about. */
function sailing(seed = 1, wave: number = FERRY.first): { field: Field; ferry: Ferry } {
  // Exercise the original FERRY.first floor and its exact soul payout in isolation.
  const field = new Field({ seed, pondOnly: true });
  const { state } = field;
  state.blades.length = 0;
  state.player.autoSlash = false;
  field.sim.debug.gotoWave(wave);
  Object.assign(state.wave, { phase: 'intermission', timer: Number.MAX_SAFE_INTEGER });
  field.run(waits + TICK * 2);
  return { field, ferry: state.ferry! };
}

/** Halfway across, and he stands beside the lantern in the middle and looks at it. */
const MIDDLE = 2;
function abreast(gap = 1.3): { field: Field; ferry: Ferry } {
  const { field, ferry } = sailing();
  ferry.way = 0;
  field.tap();
  const { x, z } = lampAt(ferry, MIDDLE);
  Object.assign(field.state.player, { x, z: z + gap, vx: 0, vz: 0, facing: Math.PI, home: false });
  return { field, ferry };
}

describe('the boat of the dead', () => {
  it('comes in the first wave of a zone, but not in the first zone', () => {
    const field = new Field({ waves: true });
    const visits = [11, 21, 31, 41, 46, 56];
    const sides = [];
    for (let wave = 1; wave <= 56; wave++) {
      field.sim.debug.gotoWave(wave);
      const { ferry } = field.state;
      expect(ferry !== null, `wave ${wave}`).toBe(visits.includes(wave));
      if (ferry) {
        expect(ferry.wave).toBe(wave);
        sides.push(ferry.side);
      }
    }
    for (let i = 1; i < sides.length; i++) expect(sides[i]).toBe(-sides[i - 1]);
  });

  it('comes from the other side in the next zone', () => {
    const [here, there] = [6, 11].map((wave) => sailing(4, wave).ferry);
    expect(here.side).toBe(-there.side);
    expect(Math.sign(here.x)).toBe(-here.side);
  });

  it('goes round behind the dais, clear of whatever stands in the pond, and is gone', () => {
    const { field, ferry } = sailing();
    const from = ferry.x;
    let nearest = Infinity;
    let room = Infinity;
    let events: ReturnType<Field['tap']> = [];
    let seconds = 0;
    while (field.state.ferry && seconds < 60) {
      events = field.tap();
      field.state.player.z = 6;
      seconds += TICK;
      nearest = Math.min(nearest, Math.hypot(ferry.x, ferry.z));
      // As if it were a row of circles.
      for (const along of [-1, -0.5, 0, 0.5, 1]) {
        const x = ferry.x + Math.sin(ferry.facing) * hull.length * along;
        const z = ferry.z + Math.cos(ferry.facing) * hull.length * along;
        for (const stone of OBSTACLES) room = Math.min(room, Math.hypot(x - stone.x, z - stone.z) - stone.radius - hull.width);
      }
    }
    expect(only(events, 'ferryGone')).toEqual([{ type: 'ferryGone', left: lamps.length }]);
    expect(Math.sign(ferry.x)).toBe(-Math.sign(from));
    // On open water all the way, with room for him on either side of it.
    expect(nearest).toBeGreaterThan(9.5);
    expect(nearest + hull.width).toBeLessThan(ARENA.radius - PLAYER.radius * 4);
    expect(room).toBeGreaterThan(PLAYER.radius * 2);
    expect(seconds).toBeGreaterThan(24);
    expect(seconds).toBeLessThan(36);
  });

  it('gives up the souls of a lantern that he cuts down', () => {
    const { field, ferry } = abreast();
    const [cut] = only([...field.tap({ slash: true }), ...field.run(0.6)], 'lampCut');
    expect(cut).toMatchObject({ lamp: MIDDLE, left: lamps.length - 1 });
    expect(cut.souls).toBe(Math.floor(souls.first + souls.more));
    expect(ferry.lamps.map((age) => age >= 0)).toEqual([false, false, true, false, false]);
    expect(field.state.orbs.reduce((sum, { value }) => sum + value, 0) + field.state.soul.gauge).toBe(cut.souls);
    // One lantern is cut once.
    expect(only([...field.tap({ slash: true }), ...field.run(0.6)], 'lampCut').map(({ lamp }) => lamp)).not.toContain(MIDDLE);
  });

  it('a slash that is meant for nobody goes for a lantern in reach, even behind him', () => {
    const { field } = abreast(1.6);
    field.state.player.facing = 0;
    expect(only([...field.tap({ slash: true }), ...field.run(0.6)], 'lampCut')).toHaveLength(1);
  });

  it('with the last lantern gone the ferryman bows, and he gets some of his life back', () => {
    const { field, ferry } = abreast(2.6);
    const { player } = field.state;
    ferry.lamps.forEach((_, lamp) => {
      if (lamp !== MIDDLE) ferry.lamps[lamp] = 1;
    });
    player.hp = player.maxHp * 0.4;
    // The pole is up already, and comes down no more.
    ferry.rest = 0;
    expect(only(field.tap(), 'poleLift')).toHaveLength(1);
    expect(field.state.telegraphs).toHaveLength(1);
    const { x, z } = lampAt(ferry, MIDDLE);
    Object.assign(player, { x, z: z + 1.2, facing: Math.PI });
    const events = [...field.tap({ slash: true }), ...field.run(5)];
    expect(only(events, 'lampCut')).toMatchObject([{ left: 0 }]);
    expect(only(events, 'poleStrike')).toHaveLength(0);
    expect(only(events, 'poleLift')).toHaveLength(0);
    expect(player.hp).toBeGreaterThanOrEqual(player.maxHp * (0.4 + thanks) - 1e-6);
    expect(lampsLeft(ferry)).toBe(0);
  });

  it('the pole comes down where he stood when it went up, and that is painted first', () => {
    const { field, ferry } = abreast(2.4);
    const { player } = field.state;
    ferry.rest = 0;
    const [lift] = only(field.tap(), 'poleLift');
    expect(lift.duration).toBe(pole.winds);
    expect(field.state.telegraphs).toMatchObject([{ shape: 'circle', x: player.x, z: player.z, radius: pole.radius }]);
    const before = player.hp;
    const events = field.run(pole.winds + TICK * 2);
    expect(only(events, 'playerHit')).toMatchObject([{ by: 'ferry' }]);
    expect(before - player.hp).toBe(Math.round(pole.harm * foeDamage(FERRY.first)));
    // Two steps aside, and it misses.
    ferry.rest = 0;
    Object.assign(player, { x: ferry.x, z: ferry.z + 3, hurtLeft: 0, invulnerableLeft: 0 });
    field.tap();
    player.x += pole.radius + PLAYER.radius + 0.4;
    expect(only(field.run(pole.winds + TICK * 2), 'playerHit')).toHaveLength(0);
  });

  it('leaves whoever keeps away alone', () => {
    const { field, ferry } = sailing();
    ferry.way = 0;
    Object.assign(field.state.player, { x: 0, z: 2 });
    expect(only(field.run(8), 'poleLift')).toHaveLength(0);
  });

  it('shoves aside whoever stands in its way', () => {
    const { field, ferry } = sailing();
    ferry.way = -0.12 * ferry.side;
    field.tap();
    const { player } = field.state;
    const foe = field.dummy('husk', 0, -course.radius);
    Object.assign(player, { x: ferry.x + ferry.side * 4.4, z: ferry.z, vx: 0, vz: 0 });
    ferry.rest = 1e6;
    for (let i = 0; i < 5 / TICK; i++) {
      field.tap();
      // Whoever was there already needs a moment.
      if (i * TICK < 0.4) continue;
      for (const body of [player, foe]) {
        const dx = body.x - ferry.x;
        const dz = body.z - ferry.z;
        const along = dx * Math.sin(ferry.facing) + dz * Math.cos(ferry.facing);
        const aside = Math.abs(dx * Math.cos(ferry.facing) - dz * Math.sin(ferry.facing));
        if (Math.abs(along) < hull.length) expect(aside).toBeGreaterThan(hull.width);
      }
    }
  });

  it('hurries home once nobody is left to fight, and is the same boat in every run of a seed', () => {
    const { field, ferry } = sailing();
    const { way } = ferry;
    field.state.wave.number++;
    field.run(1);
    expect(Math.abs(ferry.way - way) * course.radius).toBeGreaterThan(FERRY.speed * 1.5);
    const again = sailing().ferry;
    const other = sailing().ferry;
    expect({ ...again, id: 0 }).toEqual({ ...other, id: 0 });
  });

  it('is gone from the pond when a new run begins', () => {
    const { field } = sailing();
    field.sim.startRun({ seed: 3, biome: 'spring' });
    expect(field.state.ferry).toBeNull();
  });
});
