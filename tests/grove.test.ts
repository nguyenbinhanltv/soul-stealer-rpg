import { describe, expect, it } from 'vitest';
import { ARENA, foeDamage, foeHealth, GATE, GROVE, LANTERNS, PLAYER, SLASH, TICK, TOLL } from '../src/game/config';
import type { BiomeId, PlayerInput } from '../src/game/types';
import type { Stalk } from '../src/game/world';
import { Field, only } from './field';

const { falls, grows, spring, steps, width } = GROVE;
const SETTLED = GROVE.sinks + GROVE.comes + grows + 0.1;

/** A grove of the given run that has come up, with nobody about. */
function grown(seed = 1, wave = 2): Field {
  const field = new Field({ seed });
  field.state.blades.length = 0;
  field.sim.debug.gotoWave(wave);
  field.state.wave.phase = 'intermission';
  field.state.wave.timer = Number.MAX_SAFE_INTEGER;
  field.run(SETTLED);
  field.state.enemies.length = 0;
  field.state.player.autoSlash = false;
  return field;
}

/** One stalk alone in the middle of the pond, and he stands so far south of it and looks at it. */
function alone(gap = 1.4): { field: Field; stalk: Stalk } {
  const field = grown();
  const { player, grove } = field.state;
  grove.stalks.length = 1;
  const [stalk] = grove.stalks;
  Object.assign(stalk, { x: 0, z: 0, height: 6, at: 1 });
  Object.assign(player, { x: 0, z: gap, vx: 0, vz: 0, facing: Math.PI, home: false });
  return { field, stalk };
}

const NORTH: Partial<PlayerInput> = { moveZ: -1 };
const strike = (field: Field) => [...field.tap({ slash: true }), ...field.run(1.2)];

describe('the bamboo grove', () => {
  it('comes up in the second wave of a zone, and no sooner', () => {
    const field = new Field({ waves: true });
    field.sim.debug.gotoWave(1);
    expect(field.state.grove.stalks).toHaveLength(0);
    field.sim.debug.gotoWave(2);
    const { stalks } = field.state.grove;
    expect(stalks).toHaveLength((GROVE.clumps.near + GROVE.clumps.far) * GROVE.stalks);
    expect(stalks.every(({ age }) => age < 0)).toBe(true);
    const events = field.run(SETTLED);
    expect(only(events, 'bambooRise')).toHaveLength(stalks.length);
    expect(stalks.every(({ age }) => age >= grows)).toBe(true);
    for (const wave of [12, 14, 22]) {
      field.sim.debug.gotoWave(wave);
      expect(field.state.grove.stalks, `wave ${wave}`).toHaveLength(15);
    }
    for (const wave of [3, 6, 7, 8, 9, 11, 17, 19]) {
      field.sim.debug.gotoWave(wave);
      expect(field.state.grove.stalks, `wave ${wave}`).toHaveLength(0);
    }
  });

  it('stands clear of everything else in the pond, and never between him and the eye', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const { x, z, height } of grown(seed, seed % 2 ? 2 : 12).state.grove.stalks) {
        expect(Math.hypot(x, z)).toBeLessThan(ARENA.radius - 1);
        expect(z).toBeLessThan(0.2);
        expect(height).toBeGreaterThanOrEqual(GROVE.height[0]);
        for (const stone of [...LANTERNS, TOLL]) expect(Math.hypot(x - stone.x, z - stone.z)).toBeGreaterThan(stone.radius + 0.4);
        for (const angle of GATE.angles) expect(Math.hypot(x - Math.sin(angle) * GATE.distance, z - Math.cos(angle) * GATE.distance)).toBeGreaterThan(2.2);
      }
    }
  }, 120_000);

  it('grows in the same places for the same seed, and in others for another', () => {
    const places = (seed: number) => grown(seed).state.grove.stalks.map(({ x, z, height }) => [x, z, height]);
    expect(places(5)).toEqual(places(5));
    expect(places(5)).not.toEqual(places(6));
  });

  it('leaves the rest of the run as it was', () => {
    const at = (biome: BiomeId) => {
      const field = new Field({ seed: 3, biome });
      field.sim.debug.gotoWave(2);
      return field.state.grove.stalks.map(({ x }) => x);
    };
    expect(at('spring')).toEqual(at('winter'));
  });

  it('comes up again in the fourth wave where it has been cut', () => {
    const field = grown();
    const { stalks } = field.state.grove;
    Object.assign(field.state.player, { x: stalks[0].x, z: stalks[0].z + 1.4, facing: Math.PI, home: false });
    strike(field);
    const cut = stalks.filter((stalk) => stalk.cut >= 0);
    const whole = stalks.filter((stalk) => stalk.cut < 0);
    expect(cut.length).toBeGreaterThan(0);
    expect(whole.length).toBeGreaterThan(0);
    const ages = whole.map(({ age }) => age);
    Object.assign(field.state.wave, { number: steps[1], timer: 0 });
    field.tap();
    expect(field.state.wave.phase).toBe('fighting');
    for (const stalk of cut) expect(stalk).toMatchObject({ cut: -1, stump: stalk.at });
    whole.forEach((stalk, i) => expect(stalk.age).toBeCloseTo(ages[i] + TICK, 6));
    field.run(SETTLED);
    expect(cut.every(({ age }) => age >= grows)).toBe(true);
  });

  it('goes before a lord, away from him, and hurts nobody', () => {
    const field = grown();
    const { grove, wave } = field.state;
    const { hp } = field.state.player;
    Object.assign(wave, { number: 5, timer: 0 });
    const events = field.tap();
    const cuts = only(events, 'bambooCut');
    expect(cuts).toHaveLength(15);
    const lord = field.state.enemies[0];
    for (const { by, heading, x, z } of cuts) {
      expect(by).toBe('lord');
      expect(Math.cos(heading - Math.atan2(x - lord.x, z - lord.z))).toBeGreaterThan(0.99);
    }
    expect(field.state.telegraphs).toHaveLength(0);
    const later = field.run(GROVE.fades + 0.1);
    expect(only(later, 'bambooFall')).toHaveLength(15);
    expect(only(later, 'hit').filter(({ source }) => source === 'bamboo')).toHaveLength(0);
    expect(field.state.player.hp).toBe(hp);
    expect(grove).toEqual({ stalks: [], fades: -1 });
  });

  it('is gone with the run', () => {
    const field = grown();
    field.sim.startRun({ seed: 9 });
    expect(field.state.grove).toEqual({ stalks: [], fades: -1 });
  });
});

describe('Doan Truc, bamboo that he cuts', () => {
  it('falls the way he struck, on whoever stands there', () => {
    const { field, stalk } = alone();
    const under = field.dummy('husk', 0.2, -3.5);
    const beside = field.dummy('husk', 2, -3.5);
    const beyond = field.dummy('husk', 0, -7);
    const events = strike(field);
    expect(only(events, 'bambooCut')).toMatchObject([{ stalkId: stalk.id, by: 'cut', at: 1, length: 5, lands: falls.cut }]);
    expect(only(events, 'bambooFall')).toMatchObject([{ count: 1 }]);
    expect(Math.cos(stalk.heading - Math.PI)).toBeCloseTo(1, 3);
    expect(only(events, 'hit').filter(({ source }) => source === 'bamboo')).toMatchObject([{ enemyId: under.id, damage: Math.round(GROVE.damage * foeHealth(2)) }]);
    expect(under.anim).toBe('stagger');
    expect([beside.hp, beyond.hp]).toEqual([1e6, 1e6]);
  });

  it('opens like a fan when one stroke goes through several', () => {
    const { field } = alone();
    const { grove } = field.state;
    grove.stalks.push(...[-0.7, 0.7].map((x, i) => ({ ...grove.stalks[0], id: 1e6 + i, x })));
    const cuts = only(strike(field), 'bambooCut').sort((a, b) => a.x - b.x);
    expect(cuts).toHaveLength(3);
    const [left, middle, right] = cuts.map(({ heading }) => Math.sin(heading));
    expect(left).toBeLessThan(-0.4);
    expect(middle).toBeCloseTo(0, 3);
    expect(right).toBeGreaterThan(0.4);
  });

  it('takes its time to come down, and nobody is struck before that', () => {
    const { field } = alone();
    field.dummy('husk', 0, -4);
    const cut = field.until(() => field.state.grove.stalks[0].cut >= 0, 2, { slash: true });
    expect(only(cut, 'bambooFall')).toHaveLength(0);
    expect(only(field.run(falls.cut - 3 * TICK), 'bambooFall')).toHaveLength(0);
    expect(only(field.run(4 * TICK), 'bambooFall')).toHaveLength(1);
    // What lies there lies there: it does not fall twice.
    expect(only(field.run(3), 'bambooFall')).toHaveLength(0);
  });

  it('never hurts the one who cut it, and paints no warning', () => {
    const { field } = alone();
    const { player } = field.state;
    field.tap({ slash: true });
    field.until(() => field.state.grove.stalks[0].cut >= 0, 2);
    Object.assign(player, { x: 0, z: -3 });
    expect(field.state.telegraphs).toHaveLength(0);
    field.run(1);
    expect(player.hp).toBe(player.maxHp);
  });

  it('is what a slash is for that is meant for nobody', () => {
    const { field, stalk } = alone();
    Object.assign(field.state.player, { x: 1.5, z: 0.4, facing: Math.PI });
    strike(field);
    expect(stalk.cut).toBeGreaterThan(0);
  });

  it('but not one behind his back', () => {
    const { field, stalk } = alone(SLASH.triggerRange - 0.4);
    field.state.player.facing = 0;
    strike(field);
    expect(stalk.cut).toBe(-1);
  });

  it('is cut by a flying blade, a crescent and One Flash as well', () => {
    const blade = alone(4);
    blade.field.arm(['pierce', 3]);
    Object.assign(blade.field.state.player, { x: 0, z: 4 });
    blade.field.dummy('brute', 0, -4);
    const flown = [...blade.field.tap({ volley: true }), ...blade.field.run(2)];
    expect(only(flown, 'bambooCut')).toMatchObject([{ by: 'cut' }]);

    const moon = alone(4);
    moon.field.state.crescents.push({ id: 1e6, x: 0.8, z: 3, px: 0.8, pz: 3, dirX: 0, dirZ: -1, flown: 0, range: 12, damage: 1, struck: [] });
    const [{ by, heading }] = only(moon.field.run(1), 'bambooCut');
    expect(by).toBe('cut');
    // Along with it, and a little aside: this one stood to the left of its middle.
    expect(Math.cos(heading)).toBeLessThan(-0.9);
    expect(Math.sin(heading)).toBeLessThan(-0.2);

    const flash = alone(3);
    const prey = flash.field.dummy('brute', 0.3, -0.9);
    Object.assign(prey, { anim: 'stagger', animTime: 0, animDuration: 5 });
    const set = flash.field.tap({ ...NORTH, dash: true });
    expect(only(set, 'issen')).toHaveLength(1);
    const events = flash.field.run(1.6);
    const home = events.findIndex(({ type }) => type === 'issenLand');
    // He is past them before anything falls: it only comes down once the sword is home.
    expect(events.findIndex(({ type }) => type === 'bambooCut')).toBeGreaterThanOrEqual(home - 1);
    expect(only(events, 'bambooCut')).toHaveLength(1);
    expect(Math.abs(Math.sin(flash.stalk.heading))).toBeGreaterThan(0.7);
  });

  it('breaks under somebody he has sent flying', () => {
    const { field, stalk } = alone(6);
    const husk = field.dummy('husk', 0, 2);
    Object.assign(husk, { pushX: 0, pushZ: -9, surge: { left: 3, struck: [husk.id] } });
    const [cut] = only(field.run(1), 'bambooCut');
    expect(cut).toMatchObject({ stalkId: stalk.id, by: 'body' });
    expect(Math.cos(cut.heading - Math.PI)).toBeGreaterThan(0.95);
  });
});

describe('bamboo that a foe breaks', () => {
  /** A brute slams the ground north of it. He is out of that blow, further south, and then nobody is about any more. */
  function slammed(): { field: Field; stalk: Stalk } {
    const { field, stalk } = alone(1.6);
    const { player, enemies } = field.state;
    stalk.z = 0.9;
    const brute = field.enemy('brute', 0, -1.5);
    field.until(() => brute.attack === 'slam' && brute.animTime > 0.7, 3);
    Object.assign(player, { x: 0, z: 5, vx: 0, vz: 0 });
    field.until(() => stalk.cut >= 0, 2);
    enemies.length = 0;
    return { field, stalk };
  }

  it('is painted first, and falls away from the blow', () => {
    const { field, stalk } = slammed();
    expect(stalk).toMatchObject({ by: 'foe', lands: falls.foe });
    expect(Math.cos(stalk.heading)).toBeGreaterThan(0.95);
    expect(field.state.telegraphs.filter(({ ownerId }) => ownerId === stalk.id)).toMatchObject([{ shape: 'line', width, duration: falls.foe }]);
  });

  it('strikes the ronin who does not step aside, and whoever else is under it', () => {
    const { field, stalk } = slammed();
    const { player } = field.state;
    expect(player.hp).toBe(player.maxHp);
    const husk = field.dummy('husk', 0.3, 2.5);
    const events = field.until(() => stalk.cut >= stalk.lands, 3);
    expect(only(events, 'playerHit')).toMatchObject([{ by: 'bamboo', damage: Math.round(GROVE.harm * foeDamage(2)) }]);
    expect(only(events, 'hit').filter(({ source }) => source === 'bamboo')).toMatchObject([{ enemyId: husk.id }]);
    expect(field.state.telegraphs.filter(({ ownerId }) => ownerId === stalk.id)).toHaveLength(0);
  });

  it('leaves him alone if he does', () => {
    const { field, stalk } = slammed();
    const { player } = field.state;
    player.x = width / 2 + PLAYER.radius + 0.4;
    field.until(() => stalk.cut >= stalk.lands, 3);
    expect(player.hp).toBe(player.maxHp);
  });
});

describe('Dap Truc, bamboo that throws him on', () => {
  it('lets him dash again at once, once until it has straightened up', () => {
    const { field, stalk } = alone(2);
    const { player } = field.state;
    player.x = 0.6;
    const events = [...field.tap({ ...NORTH, dash: true }), ...field.run(PLAYER.dashDuration, NORTH)];
    expect(only(events, 'bambooSpring')).toMatchObject([{ stalkId: stalk.id, dirZ: -1 }]);
    expect(player.dashCooldownLeft).toBe(0);
    expect(stalk.cut).toBe(-1);
    // Back past the same one: now he has to wait like after any other.
    Object.assign(player, { x: 0.6, z: 2 });
    const again = [...field.tap({ ...NORTH, dash: true }), ...field.run(PLAYER.dashDuration, NORTH)];
    expect(only(again, 'bambooSpring')).toHaveLength(0);
    expect(player.dashCooldownLeft).toBeGreaterThan(0.4);
    field.run(spring.rest);
    Object.assign(player, { x: 0.6, z: 2 });
    expect(only([...field.tap({ ...NORTH, dash: true }), ...field.run(PLAYER.dashDuration, NORTH)], 'bambooSpring')).toHaveLength(1);
  });

  it('does nothing for a dash that goes past too far away, or once it is cut', () => {
    const far = alone(2);
    far.field.state.player.x = spring.reach + 0.3;
    expect(only([...far.field.tap({ ...NORTH, dash: true }), ...far.field.run(0.4, NORTH)], 'bambooSpring')).toHaveLength(0);
    const cut = alone();
    strike(cut.field);
    Object.assign(cut.field.state.player, { x: 0.5, z: 2 });
    expect(only([...cut.field.tap({ ...NORTH, dash: true }), ...cut.field.run(0.4, NORTH)], 'bambooSpring')).toHaveLength(0);
  });
});
