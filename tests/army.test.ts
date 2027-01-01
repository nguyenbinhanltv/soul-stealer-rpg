import { describe, expect, it } from 'vitest';
import { placeOf } from '../src/game/army';
import { ARENA, ARMY, foeDamage, foeHealth, INTENT, OBSTACLES, TICK } from '../src/game/config';
import type { Army } from '../src/game/world';
import { Field, only } from './field';

const { column, gaze, gong, spear, tread, waits } = ARMY;
const LAST = Math.max(...column.map(({ behind }) => behind));

/** The soldiers of the given wave, just out of the mist, with nobody else about and him well out of their way. */
function marching(seed = 1, wave: number = ARMY.first): { field: Field; army: Army } {
  // The isolated attack tests below use the original ARMY.first floor and damage scale.
  const field = new Field({ seed, pondOnly: true });
  const { state } = field;
  state.blades.length = 0;
  state.player.autoSlash = false;
  field.sim.debug.gotoWave(wave);
  Object.assign(state.wave, { phase: 'intermission', timer: Number.MAX_SAFE_INTEGER });
  const army = state.army!;
  const { x, z } = placeOf({ at: 0, heading: army.heading }, 0, 7);
  Object.assign(state.player, { x, z, vx: 0, vz: 0, home: false });
  field.run(waits + TICK * 2);
  return { field, army };
}

/** They are looking at him now. */
function watched(): { field: Field; army: Army } {
  const { field, army } = marching();
  field.until(() => army.gazes >= 0);
  return { field, army };
}

/** Well onto the pond, with a long time until the next gong. */
function between(at = 6): { field: Field; army: Army } {
  const { field, army } = marching();
  Object.assign(army, { at, pat: at, pace: ARMY.speed, lifts: -1, rest: 1e6 });
  return { field, army };
}

describe('the soldiers of the night', () => {
  it('come in the third wave of a zone, but not in the first zone', () => {
    const field = new Field({ waves: true });
    const visits = [13, 23, 33, 43, 48, 58];
    const headings = [];
    for (let wave = 1; wave <= 58; wave++) {
      field.sim.debug.gotoWave(wave);
      const { army } = field.state;
      expect(army !== null, `wave ${wave}`).toBe(visits.includes(wave));
      if (army) {
        expect(army.wave).toBe(wave);
        headings.push(army.heading);
      }
    }
    for (let i = 1; i < headings.length; i++) expect(headings[i]).toBe(-headings[i - 1]);
  });

  it('come from the other side in the next zone, and always from behind the dais', () => {
    const [here, there] = [8, 13].map((wave) => marching(4, wave).army);
    expect(here.heading).toBe(-there.heading);
    for (const army of [here, there]) expect(placeOf(army, 0, 0).z).toBeLessThan(-8);
  });

  it('go straight across, clear of whatever stands in the pond, and are gone', () => {
    const { field, army } = marching();
    let seconds = 0;
    let room = Infinity;
    let events: ReturnType<Field['tap']> = [];
    while (field.state.army && seconds < 60) {
      events = field.tap();
      seconds += TICK;
      for (const { behind, aside, radius } of column) {
        const { x, z } = placeOf(army, behind, aside);
        for (const stone of OBSTACLES) room = Math.min(room, Math.hypot(x - stone.x, z - stone.z) - stone.radius - radius);
      }
    }
    expect(only(events, 'armyGone')).toEqual([{ type: 'armyGone', held: army.held, seen: 0 }]);
    expect(room).toBeGreaterThan(0.5);
    expect(army.at - LAST).toBeGreaterThan(ARENA.radius);
    expect(army.held).toBeGreaterThanOrEqual(3);
    expect(army.held).toBeLessThanOrEqual(5);
    expect(seconds).toBeGreaterThan(18);
    expect(seconds).toBeLessThan(34);
  });

  it('sound their gong only after a fair warning', () => {
    const { field, army } = marching();
    const [lift] = only(field.until(() => army.lifts >= 0), 'gongLift');
    expect(lift.duration).toBe(gong.lifts);
    const events = field.run(gong.lifts - TICK * 2);
    expect(only(events, 'gongSound')).toHaveLength(0);
    expect(army.pace).toBe(0);
    expect(only(field.run(TICK * 3), 'gongSound')).toHaveLength(1);
    expect(army.gazes).toBeGreaterThanOrEqual(0);
  });

  it('look away from somebody who stands still, and his sword intent grows', () => {
    const { field, army } = watched();
    const { charge } = field.state.intent;
    const events = field.run(gaze.lasts + TICK * 2);
    expect(only(events, 'gazeHeld')).toMatchObject([{ held: 1 }]);
    expect(only(events, 'armyRoused')).toHaveLength(0);
    expect(field.state.intent.charge - charge).toBeCloseTo(INTENT.gains.held);
    expect(army).toMatchObject({ gazes: -1, held: 1, seen: 0 });
  });

  it.each([
    ['walks', { moveX: 1 }],
    ['strikes', { slash: true }],
    ['dashes', { dash: true }],
  ])('are after somebody who %s', (_, input) => {
    const { field, army } = watched();
    field.run(gaze.grace + 0.1);
    const events = field.run(0.4, input);
    expect(only(events, 'armyRoused')).toHaveLength(1);
    expect(army).toMatchObject({ gazes: -1, held: 0, seen: 1 });
  });

  it('take no notice of what he had begun before the gong', () => {
    const { field, army } = marching();
    field.until(() => army.lifts >= 0 && army.lifts < 0.1);
    field.tap({ slash: true });
    field.until(() => army.gazes >= 0);
    field.run(0.1, { moveX: 1 });
    expect(only(field.run(gaze.lasts), 'armyRoused')).toHaveLength(0);
    expect(army.held).toBe(1);
  });

  it('throw three spears, one after the other, each to where he stands at that moment', () => {
    const { field } = watched();
    field.run(gaze.grace + 0.1);
    const events = [...field.run(0.3, { moveX: 1 }), ...field.run(3, { moveZ: 1 })];
    const thrown = only(events, 'spearThrow');
    expect(thrown).toHaveLength(spear.count);
    expect(new Set(thrown.map(({ z }) => z.toFixed(1))).size).toBe(spear.count);
    // He was never where they came down.
    expect(only(events, 'spearFall')).toHaveLength(spear.count);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(field.state.telegraphs).toHaveLength(0);
  });

  it('strike him with a spear if he stays where he is, and whoever stands beside him', () => {
    const { field } = watched();
    const { player } = field.state;
    const beside = field.dummy('husk', player.x + 1, player.z);
    field.run(gaze.grace + 0.1);
    const events = [...field.run(0.1, { slash: true }), ...field.run(1.6)];
    expect(only(events, 'playerHit')[0]).toMatchObject({ by: 'army', damage: Math.round(spear.harm * foeDamage(ARMY.first)) });
    expect(only(events, 'hit').filter(({ source }) => source === 'army')[0]).toMatchObject({ enemyId: beside.id });
  });

  it('fell him for good: no soul brings him back, and his blades come to stand round him', () => {
    const { field } = watched();
    const { state } = field;
    const { orbs, player } = state;
    for (const archetype of ['slash', 'pierce'] as const) field.sim.debug.grantBlade(archetype, 2);
    player.hp = 1;
    field.run(gaze.grace + 0.1);
    field.tap({ slash: true });
    for (let i = 0; i < 2 / TICK && state.phase !== 'dead'; i++) {
      // In every tick a soul reaches him, also in his last one.
      const { x, z } = player;
      orbs.push({ id: 9e5 + i, phase: 'homing', age: 0, value: 1, x, y: 1, z, px: x, py: 1, pz: z, vx: 0, vy: 0, vz: 0, hoverFor: 0, homeFor: 0, phaseAge: 0, bend: 0, holderId: 0 });
      player.hp = 1;
      field.tap();
    }
    expect(state).toMatchObject({ phase: 'dead', player: { hp: 0 } });
    expect(state.blades.length).toBeGreaterThan(0);
    expect(state.blades.every(({ phase }) => phase === 'hold')).toBe(true);
    field.run(1);
    expect(player.hp).toBe(0);
  });

  it('make everything hold its breath while they look, but not his blades', () => {
    const { field, army } = marching();
    field.arm(['slash', 1]);
    const { player } = field.state;
    const foe = field.dummy('husk', player.x + 6, player.z);
    foe.speed = 4;
    field.until(() => army.gazes >= 0);
    Object.assign(foe, { x: player.x + 6, z: player.z, px: player.x + 6, pz: player.z });
    const { x, z } = foe;
    const events = field.run(gaze.lasts - 0.1, { volley: true });
    expect([foe.x, foe.z]).toEqual([x, z]);
    expect(only(events, 'volleyLaunch')).toHaveLength(1);
    expect(only(events, 'hit').length).toBeGreaterThan(0);
    expect(only(events, 'armyRoused')).toHaveLength(0);
    field.run(0.6);
    expect(Math.hypot(foe.x - x, foe.z - z)).toBeGreaterThan(0.1);
  });

  it('do not make his hand go off by itself', () => {
    const { field, army } = marching();
    const { player } = field.state;
    player.autoSlash = true;
    field.until(() => army.gazes >= 0);
    field.dummy('husk', player.x + 1.5, player.z);
    const events = field.run(gaze.lasts - 0.1);
    expect(only(events, 'slash')).toHaveLength(0);
    expect(only(field.run(0.5), 'slash').length).toBeGreaterThan(0);
  });

  it('tread on whoever is in their way, friend or foe, and throw him to the side', () => {
    const { field, army } = between();
    const { player } = field.state;
    Object.assign(player, placeOf(army, -1.5, 0.6));
    const foe = field.dummy('husk', 0, 0);
    Object.assign(foe, placeOf(army, -1.5, -0.6));
    const events = field.run(1.2);
    expect(only(events, 'playerHit')[0]).toMatchObject({ by: 'army', damage: Math.round(tread.harm * foeDamage(ARMY.first)) });
    const [hit] = only(events, 'hit');
    expect(hit).toMatchObject({ enemyId: foe.id, source: 'army', damage: Math.round(tread.damage * foeHealth(ARMY.first)) });
    const asideOf = ({ x, z }: { x: number; z: number }) => x * Math.cos(army.heading) - z * Math.sin(army.heading);
    expect(asideOf(player)).toBeGreaterThan(0.8);
    expect(asideOf(foe)).toBeLessThan(-0.8);
  });

  it('let him dash through between them', () => {
    const { field, army } = between();
    const { player } = field.state;
    const { x, z } = placeOf(army, 6, 2.2);
    Object.assign(player, { x, z });
    const [moveX, moveZ] = [-Math.cos(army.heading), Math.sin(army.heading)];
    const events = field.run(0.25, { dash: true, moveX, moveZ });
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(only(events, 'still')).toHaveLength(0);
  });

  it('bow to somebody who has never stirred, and only to him', () => {
    const still = marching();
    const bows = only(still.field.until(() => !still.field.state.army, 60), 'armyBow');
    expect(bows).toHaveLength(1);
    expect(Math.hypot(bows[0].x, bows[0].z)).toBeLessThan(ARENA.radius);
    const loud = watched();
    loud.field.run(gaze.grace + 0.1);
    loud.field.run(0.2, { moveX: 1 });
    loud.field.state.player.invulnLeft = 1e6;
    expect(only(loud.field.until(() => !loud.field.state.army, 60), 'armyBow')).toHaveLength(0);
  });

  it('hurry on once the wave is won, and hurt nobody any more', () => {
    const { field, army } = watched();
    field.run(gaze.grace + 0.1);
    field.run(0.4, { moveX: 1 });
    expect(field.state.telegraphs.length).toBeGreaterThan(0);
    field.state.wave.number++;
    field.tap();
    expect(field.state.telegraphs).toHaveLength(0);
    Object.assign(field.state.player, placeOf(army, 0, 0));
    const events = field.until(() => !field.state.army, 20);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(only(events, 'gongLift')).toHaveLength(0);
  });

  it('let go of the pond when he falls under their eyes', () => {
    const { field, army } = watched();
    field.state.phase = 'dead';
    field.run(0.5);
    expect(army.gazes).toBe(-1);
    expect(army.pace).toBeGreaterThan(0);
  });

  it('are forgotten when a new run begins', () => {
    const { field } = watched();
    field.sim.startRun({ seed: 2, biome: 'spring' });
    expect(field.state.army).toBeNull();
  });
});
