import { describe, expect, it } from 'vitest';
import { ARENA, INTENT, MYRIAD, STILL, TICK } from '../src/game/config';
import { isBare } from '../src/game/issen';
import { gatherIntent } from '../src/game/myriad';
import type { GameEvent } from '../src/game/types';
import type { World } from '../src/game/world';
import { Bot, findViolation } from './bot';
import { Field, only, sum } from './field';

/** The ronin in the middle with his sword at rest, and as much intent as he can hold. */
function called(): Field {
  const field = new Field();
  field.sheathe();
  Object.assign(field.state.player, { x: 0, z: 0, facing: Math.PI });
  Object.assign(field.state.intent, { charge: 1, ready: true });
  return field;
}

const enough = MYRIAD.ends + 0.1;

describe('sword intent', () => {
  const weigh = (...events: GameEvent[]) => {
    const field = new Field();
    gatherIntent({ state: field.state, events: [...events] } as unknown as World, 0);
    return field.state.intent.charge;
  };

  it('grows with every fine stroke, and hardly with a soul', () => {
    const flash = weigh({ type: 'issenLand', x: 0, z: 0, dirX: 0, dirZ: 1, count: 1 });
    const soul = weigh({ type: 'devour', x: 0, y: 0, z: 0, value: 1 });
    expect(flash).toBeCloseTo(INTENT.gains.issen, 6);
    expect(soul).toBeGreaterThan(0);
    expect(soul).toBeLessThan(flash / 20);
    expect(weigh({ type: 'still', x: 0, z: 0, duration: 1 })).toBeCloseTo(INTENT.gains.still, 6);
    expect(weigh({ type: 'freed', enemyId: 1, x: 0, z: 0, torn: false })).toBe(0);
    expect(weigh({ type: 'dash', x: 0, z: 0, dirX: 0, dirZ: 1, duration: 1 })).toBe(0);
  });

  it('counts only what has happened since', () => {
    const field = new Field();
    const land: GameEvent = { type: 'issenLand', x: 0, z: 0, dirX: 0, dirZ: 1, count: 1 };
    const w = { state: field.state, events: [land, land, land] } as unknown as World;
    gatherIntent(w, 2);
    expect(field.state.intent.charge).toBeCloseTo(INTENT.gains.issen, 6);
  });

  it('comes from playing, says once when it is full, and stays full', () => {
    const field = new Field();
    field.state.intent.charge = 0.999;
    // The soul of a single husk is all that is missing.
    field.enemy('husk', field.state.player.x, field.state.player.z + 1.4).hp = 1;
    const events = field.until(() => field.state.intent.ready, 20);
    expect(only(events, 'intentReady')).toHaveLength(1);
    expect(field.state.intent.charge).toBe(1);
    expect(only(field.run(3), 'intentReady')).toHaveLength(0);
    expect(field.state.intent).toEqual({ charge: 1, ready: true });
  });

  it('is gone in a new run', () => {
    const field = called();
    field.sim.startRun({ seed: 3 });
    expect(field.state.intent).toEqual({ charge: 0, ready: false });
  });
});

describe('ten thousand swords', () => {
  it('do not come unless his intent is full', () => {
    const field = called();
    Object.assign(field.state.intent, { charge: 0.98, ready: false });
    const events = field.run(1, { myriad: true });
    expect(only(events, 'myriad')).toHaveLength(0);
    expect(field.state.myriad.active).toBe(false);
  });

  it('answer a key pressed a moment too early', () => {
    const field = called();
    Object.assign(field.state.intent, { charge: 0.98, ready: false });
    field.tap({ myriad: true });
    field.run(INTENT.buffer / 2);
    Object.assign(field.state.intent, { charge: 1, ready: true });
    expect(only(field.run(0.1), 'myriad')).toHaveLength(1);
  });

  it('rise, rain, gather and fall, in that order, and take all of his intent', () => {
    const field = called();
    const husk = field.dummy('brute', 0, -5);
    const events = [...field.tap({ myriad: true }), ...field.run(enough)];
    const order = events.filter(({ type }) => type.startsWith('myriad')).map(({ type }) => type);
    expect(order).toEqual(['myriad', 'myriadRise', 'myriadGather', 'myriadFall']);
    expect(field.state.intent.ready).toBe(false);
    expect(field.state.intent.charge).toBeLessThan(0.1);
    expect(field.state.myriad.active).toBe(false);
    expect(field.state.player.action).toBe('idle');
    const hits = only(events, 'hit').filter(({ source }) => source === 'myriad');
    expect(hits).toHaveLength(MYRIAD.rain.beats / 2 + 1);
    expect(hits.at(-1)!.crit).toBe(true);
    expect(hits.at(-1)!.damage).toBeGreaterThan(sum(hits.slice(0, -1).map(({ damage }) => damage)));
    expect(husk.hp).toBeLessThan(husk.maxHp);
  });

  it('strike as hard as all of his blades together', () => {
    const blow = (...families: ('slash' | 'pierce' | 'crush')[]) => {
      const field = called();
      field.arm(...families.map((family) => [family, 1] as const));
      field.dummy('brute', 0, -5);
      return only([...field.tap({ myriad: true }), ...field.run(enough)], 'hit').filter(({ source }) => source === 'myriad').at(-1)!.damage;
    };
    expect(blow('slash', 'pierce', 'crush') / (blow('slash') + blow('pierce') + blow('crush'))).toBeCloseTo(1, 1);
  });

  it('come down on whoever has the most to lose, and follow him until the place is settled', () => {
    const field = called();
    const brute = field.dummy('brute', 6, 0);
    field.dummy('husk', -6, 0).hp = 40;
    field.tap({ myriad: true });
    field.run(MYRIAD.gathers + 0.1);
    expect(field.state.myriad.preyId).toBe(brute.id);
    brute.x = 4;
    field.tap();
    expect(field.state.myriad.x).toBeCloseTo(4, 1);
    field.run(MYRIAD.settles - MYRIAD.gathers);
    brute.x = -2;
    const [blow] = only(field.run(1), 'myriadFall');
    expect(blow.x).toBeCloseTo(4, 1);
  });

  it('come down in front of him if there is nobody', () => {
    const field = called();
    const [blow] = only([...field.tap({ myriad: true }), ...field.run(enough)], 'myriadFall');
    expect(Math.hypot(blow.x, blow.z)).toBeCloseTo(4, 1);
    expect(blow.z).toBeLessThan(-3);
    Object.assign(field.state.intent, { charge: 1, ready: true });
    Object.assign(field.state.player, { x: 0, z: -ARENA.radius + 1 });
    field.tap({ myriad: true });
    field.run(enough);
    expect(findViolation(field.state)).toBeNull();
  });

  it('are less terrible at the rim of the place than in the middle of it', () => {
    const field = called();
    const brute = field.dummy('brute', 0, -5);
    const far = field.dummy('husk', 4.4, -5, 500);
    const out = field.dummy('husk', 8, -5, 500);
    field.tap({ myriad: true });
    field.run(MYRIAD.settles);
    Object.assign(far, { x: 4.4, z: -5 });
    const hits = only(field.run(0.4), 'hit').filter(({ crit, source }) => crit && source === 'myriad');
    const on = (id: number) => hits.find(({ enemyId }) => enemyId === id);
    expect(on(far.id)!.damage).toBeLessThan(on(brute.id)!.damage * 0.8);
    expect(on(out.id)).toBeUndefined();
  });

  it('throw a boss off its balance if it was shaken before, and leave it open for one flash', () => {
    const field = called();
    field.sim.debug.gotoWave(5);
    field.until(() => field.state.enemies.some(({ kind, anim }) => kind === 'warden' && anim !== 'spawn'), 20);
    const warden = field.state.enemies.find(({ kind }) => kind === 'warden')!;
    Object.assign(warden, { hp: 1e6, maxHp: 1e6 });
    (warden.mind as { poise: number }).poise = 60;
    Object.assign(field.state.intent, { charge: 1, ready: true });
    field.tap({ myriad: true });
    field.until(() => warden.anim === 'stagger', enough);
    expect(isBare(warden)).toBe(true);
  });

  it('drive ghosts out of the water', () => {
    const field = called();
    const ghost = field.enemy('mada', 5, 5);
    Object.assign(ghost, { hp: 1e5, maxHp: 1e5, speed: 0, cooldown: 1e6 });
    const events = [...field.tap({ myriad: true }), ...field.run(MYRIAD.rises + 0.1)];
    expect(only(events, 'dredge')).toHaveLength(1);
    expect(ghost.anim).toBe('stagger');
  });
});

describe('while he calls them', () => {
  it('nothing can touch him, and he stands where he is', () => {
    const field = called();
    for (let i = 0; i < 6; i++) field.enemy('brute', Math.sin(i) * 2, Math.cos(i) * 2);
    const { player } = field.state;
    const { hp, x, z } = player;
    const events = [...field.tap({ myriad: true }), ...field.run(MYRIAD.falls, { moveX: 1, dash: true, volley: true, wheel: true })];
    expect(player.hp).toBe(hp);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(only(events, 'dash')).toHaveLength(0);
    expect(only(events, 'volleyLaunch')).toHaveLength(0);
    expect(player.action).toBe('myriad');
    expect(Math.hypot(player.x - x, player.z - z)).toBeLessThan(0.6);
  });

  it('his enemies stand in awe at first', () => {
    const field = called();
    const { still } = field.state;
    field.tap({ myriad: true });
    field.run(0.1);
    const before = still.clock;
    field.run(0.5);
    expect(still.clock - before).toBeCloseTo(0.5 / STILL.span, 1);
    field.run(0.5);
    expect(still.span).toBe(1);
  });

  it('a dash ends it, once the last blow has fallen', () => {
    const field = called();
    field.tap({ myriad: true });
    field.run(MYRIAD.falls + 0.05);
    expect(only(field.run(0.1, { dash: true, moveX: 1 }), 'dash')).toHaveLength(1);
    expect(field.state.player.action).toBe('dash');
    field.run(1);
    expect(field.state.myriad.active).toBe(false);
  });

  it('it tears him free of a ghost', () => {
    const field = called();
    const ghost = field.enemy('mada', 0, -4);
    Object.assign(ghost, { hp: 1e5, maxHp: 1e5 });
    field.until(() => field.state.player.heldBy !== 0);
    const events = field.tap({ myriad: true });
    expect(only(events, 'freed')).toEqual([expect.objectContaining({ torn: true })]);
    expect(field.state.player.heldBy).toBe(0);
  });

  it('a wheel or a volley goes on by itself, and comes home', () => {
    const field = called();
    field.arm(['slash', 2], ['pierce', 2], ['crush', 2]);
    field.sheathe();
    field.dummy('brute', 0, -5);
    field.tap({ volley: true });
    field.run(0.3);
    field.tap({ myriad: true });
    expect(field.state.player.action).toBe('myriad');
    field.until(() => field.state.volley.phase === 'ready', 12);
    expect(findViolation(field.state)).toBeNull();
  });

  it('is over at once if he falls while he lowers his hand', () => {
    const field = called();
    field.sim.debug.setInvulnerable(false);
    field.tap({ myriad: true });
    field.run(MYRIAD.falls + 0.15);
    expect(field.state.myriad.active).toBe(true);
    field.state.player.hp = 1;
    field.state.player.invulnLeft = 0;
    const bolt = { id: 9e5, ownerId: 0, kind: 'wisp', x: 0, y: 1, z: 1, px: 0, py: 1, pz: 1, vx: 0, vz: -8, radius: 0.3, age: 0, damage: 50, spent: false } as const;
    field.state.projectiles.push(bolt);
    field.until(() => field.state.phase === 'dead', 0.35);
    expect(field.state.myriad.active).toBe(false);
    expect(findViolation(field.state)).toBeNull();
  });

  it('what it fells adds nothing to the next one', () => {
    const field = called();
    for (let i = 0; i < 8; i++) field.enemy('husk', Math.sin(i) * 3, Math.cos(i) * 3).hp = 1;
    field.tap({ myriad: true });
    field.run(MYRIAD.falls);
    expect(field.state.intent.charge).toBe(0);
  });
});

it('keeps every rule in a fight that never lets up', () => {
  for (const seed of [5, 16]) {
    const field = new Field({ seed });
    const bot = new Bot(seed);
    field.sim.debug.gotoWave(12);
    let calls = 0;
    for (let i = 0; i < 90 / TICK; i++) {
      if (i % 600 === 0 && !field.state.myriad.active) Object.assign(field.state.intent, { charge: 1, ready: true });
      field.state.player.hp = field.state.player.maxHp;
      // He calls them whenever he can, not only when he thinks it wise.
      const input = { ...bot.decide(field.state), myriad: field.state.intent.ready };
      calls += only(field.tap(input), 'myriad').length;
      expect(findViolation(field.state)).toBeNull();
    }
    expect(calls).toBeGreaterThan(3);
  }
});
