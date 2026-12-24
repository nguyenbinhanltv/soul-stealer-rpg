import { describe, expect, it } from 'vitest';
import { IAIDO, ISSEN, SLASH, TICK } from '../src/game/config';
import { isBare } from '../src/game/issen';
import { Field, only } from './field';

/** Seconds in which he takes his sword home if nobody disturbs him, with a little to spare. */
const HOMEWARDS = IAIDO.settles + IAIDO.sheathes + 0.1;

/** He stands in the middle, looks along +Z, and his sword is in its scabbard. */
function ready(): Field {
  const field = new Field();
  field.run(HOMEWARDS);
  expect(field.state.player.home).toBe(true);
  field.state.player.facing = 0;
  return field;
}

describe('the drawn cut', () => {
  it('takes the sword home once he is left alone and stands still', () => {
    const field = new Field();
    const { player } = field.state;
    expect(only(field.run(IAIDO.settles - TICK * 2), 'sheathe')).toHaveLength(0);
    expect(only(field.run(TICK * 4), 'sheathe')).toHaveLength(1);
    expect(player.action).toBe('sheathe');
    const events = field.run(IAIDO.sheathes);
    expect(only(events, 'sheathed')).toHaveLength(1);
    expect(player).toMatchObject({ home: true, action: 'idle' });
    // Once is enough.
    expect(only(field.run(4), 'sheathe')).toHaveLength(0);
  });

  it('never keeps him from moving, dodging or striking', () => {
    for (const input of [{ moveX: 1 }, { dash: true }, { slash: true }]) {
      const field = new Field();
      const { player } = field.state;
      if ('slash' in input) field.sheathe();
      field.until(() => player.action === 'sheathe');
      field.tap(input);
      expect(player.action).toBe('moveX' in input ? 'run' : 'dash' in input ? 'dash' : 'slash');
      expect(player.home).toBe(false);
    }
  });

  it('does not begin with somebody close by, and stops when somebody comes', () => {
    const near = new Field();
    near.dummy('husk', 0, IAIDO.clear);
    expect(only(near.run(HOMEWARDS), 'sheathe')).toHaveLength(0);

    const field = new Field();
    const husk = field.dummy('husk', 0, 12);
    field.until(() => field.state.player.action === 'sheathe');
    husk.z = IAIDO.clear;
    field.run(IAIDO.sheathes);
    expect(field.state.player.home).toBe(false);
  });

  it('keeps the sword there while he runs, dashes and commands his blades, and draws it when he is hurt', () => {
    const field = ready();
    const { player } = field.state;
    field.sheathe();
    field.dummy('brute', 0, 9);
    field.run(0.5, { moveX: 1 });
    field.tap({ dash: true, moveX: 1 });
    field.run(0.4);
    field.tap({ volley: true });
    field.run(0.4);
    expect(player.home).toBe(true);
    const husk = field.enemy('husk', player.x + 1, player.z);
    field.until(() => player.action === 'hurt');
    expect(husk.hp).toBeGreaterThan(0);
    expect(player.home).toBe(false);
  });

  it('reaches further than any slash, hits everybody before him hard, and nobody behind his back', () => {
    const field = ready();
    const usual = SLASH.damage * field.state.player.damageMul;
    const spots = [[0, 3.2], [-3.2, 2], [3.2, 2]] as const;
    const crowd = spots.map(([x, z]) => field.dummy('husk', x, z));
    const behind = field.dummy('husk', 0, -4);
    const events = field.run(0.4);
    const [cut] = only(events, 'slash');
    expect(cut).toMatchObject({ drawn: true, range: IAIDO.range });
    const hits = only(events, 'hit').filter(({ source }) => source === 'katana');
    expect(hits.map(({ enemyId }) => enemyId).sort()).toEqual(crowd.map(({ id }) => id).sort());
    for (const { crit, damage } of hits) {
      expect(crit).toBe(true);
      expect(damage).toBeCloseTo(usual * IAIDO.damage * SLASH.critMul, -1);
    }
    expect(behind.hp).toBe(behind.maxHp);
    for (const husk of crowd) expect(husk.anim).toBe('stagger');
  });

  it('is one cut only, and the sword stays out after it', () => {
    const field = ready();
    field.dummy('brute', 0, 2.6);
    const cuts = only(field.run(1.6), 'slash');
    expect(cuts.length).toBeGreaterThan(1);
    expect(cuts.map(({ drawn }) => drawn)).toEqual(cuts.map((_, i) => i === 0));
    expect(field.state.player.home).toBe(false);
  });

  it('opens whoever survives it to One Flash', () => {
    const field = ready();
    const brute = field.dummy('brute', 0, 3.4);
    field.until(() => brute.hp < brute.maxHp);
    field.until(() => isBare(brute), 0.2);
    field.until(() => field.state.player.actionTime > 0.2, 1);
    const events = field.tap({ dash: true, moveZ: 1 });
    expect(only(events, 'issen')).toMatchObject([{ enemyIds: [brute.id] }]);
    field.run(ISSEN.lands + 0.05);
    expect(brute.severed).toBe(true);
  });

  it('leaves the sword at home after One Flash if it came from there', () => {
    const field = ready();
    const { player } = field.state;
    field.sheathe();
    const brute = field.dummy('brute', 0, 4);
    Object.assign(brute, { anim: 'stagger', animTime: 0, animDuration: 2 });
    const events = field.tap({ dash: true, moveZ: 1 });
    expect(only(events, 'issen')).toHaveLength(1);
    field.run(ISSEN.lasts);
    expect(player.home).toBe(true);
  });
});
