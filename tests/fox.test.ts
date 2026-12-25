import { describe, expect, it } from 'vitest';
import { ARENA, ENEMIES, FOX, GUARD, isBossWave, PLAYER, TICK } from '../src/game/config';
import { isHittable } from '../src/game/enemies/common';
import { isSitting } from '../src/game/maze';
import { lordOf } from '../src/game/signs';
import type { Den, Enemy, Fox } from '../src/game/world';
import { findViolation } from './bot';
import { Field, only, sum } from './field';

const { lash, maze: MAZE, tails } = FOX;

/** She has just risen, and does nothing until she is told to. */
function meet(seed = 1, x = 0, z = -6): { field: Field; fox: Enemy; shown: Fox } {
  const field = new Field({ seed });
  field.sheathe();
  field.state.blades.length = 0;
  const fox = field.enemy('fox', x, z);
  if (fox.mind?.who !== 'fox') expect.fail('she has the mind of somebody else');
  Object.assign(fox.mind, { rest: 1e6, mazeRest: 1e6, flitRest: 1e6 });
  Object.assign(field.state.player, { x: 0, z: 0, vx: 0, vz: 0, home: false });
  field.tap();
  return { field, fox, shown: field.state.fox! };
}

/** She has gone into the mist, and it has settled. */
function lost(seed = 1, second = false): ReturnType<typeof meet> & { dens: Den[]; own: Den } {
  const met = meet(seed);
  const { field, fox, shown } = met;
  if (fox.mind?.who !== 'fox') expect.fail();
  if (second) fox.mind.phase = 2;
  Object.assign(fox.mind, { rest: 0, mazeRest: 0 });
  field.until(() => shown.maze !== null);
  Object.assign(fox.mind, { rest: 1e6 });
  field.run(MAZE.settles + TICK);
  const { dens } = shown.maze!;
  return { ...met, dens, own: dens.find(({ real }) => real)! };
}

/** He stands before one of them and looks at it. */
function before(field: Field, { x, z }: { x: number; z: number }, gap = 1.7): void {
  const out = Math.hypot(x, z);
  Object.assign(field.state.player, { x: x * (1 - gap / out), z: z * (1 - gap / out), vx: 0, vz: 0, facing: Math.atan2(x, z), home: false });
}

describe('the nine-tailed fox', () => {
  it('is one of five who take turns, in every order there is', () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 24; seed++) {
      const lords = Array.from({ length: 5 }, (_, i) => lordOf(seed, 5 * (i + 1)));
      expect(lords[0]).toBe('warden');
      expect(new Set(lords).size).toBe(5);
      orders.add(lords.join());
      for (let zone = 1; zone < 12; zone++) expect(lordOf(seed, 5 * (zone + 5))).toBe(lordOf(seed, 5 * zone));
    }
    expect(orders.size).toBe(24);
    expect(isBossWave(25)).toBe(true);
    expect(lordOf(0, 25)).toBe('fox');
  });

  it('loses a tail with every ninth of her life, and what hangs on it', () => {
    const { field, fox, shown } = meet();
    expect(shown.tails).toBe(tails);
    const left: number[] = [];
    for (let i = 1; i < tails; i++) {
      fox.hp = Math.floor((fox.maxHp * (tails - i)) / tails);
      const events = field.tap();
      left.push(...only(events, 'tailLost').map((event) => event.left));
      expect(shown.tails).toBe(tails - i);
    }
    expect(left).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    // Several of them may go at once.
    const other = meet();
    other.fox.hp = Math.floor(other.fox.maxHp / 2);
    expect(only(other.field.tap(), 'tailLost')).toHaveLength(4);
  });

  it('brings her tails down one after the other, and only where the ground is painted', () => {
    for (const second of [false, true]) {
      const { field, fox } = meet(3, 0, -4);
      if (fox.mind?.who !== 'fox') expect.fail();
      if (second) fox.mind.phase = 2;
      Object.assign(fox.mind, { rest: 0, waited: [0, 1, 0] });
      field.until(() => fox.attack === 'lash');
      const strips = field.state.telegraphs.filter(({ ownerId }) => ownerId === fox.id);
      expect(strips).toHaveLength(lash.counts[second ? 1 : 0]);
      // The one in the middle runs over him.
      const { hp } = field.state.player;
      const events = field.until(() => fox.anim === 'recover');
      expect(only(events, 'lash')).toHaveLength(strips.length);
      expect(field.state.telegraphs).toHaveLength(0);
      expect(field.state.player.hp).toBeLessThan(hp);
    }
  });

  it('sends out as many fires as she has gathered, and thunder puts them out', () => {
    const { field, fox } = meet(2, 0, -7);
    if (fox.mind?.who !== 'fox') expect.fail();
    Object.assign(fox.mind, { rest: 0, waited: [0, 0, 1] });
    field.until(() => fox.attack === 'fires');
    const seen = new Set<number>();
    field.until(() => {
      for (const { id, kind } of field.state.projectiles) if (kind === 'foxfire') seen.add(id);
      return fox.anim === 'recover';
    });
    expect(seen.size).toBe(5);

    const other = meet(2, 0, -7);
    if (other.fox.mind?.who !== 'fox') expect.fail();
    other.field.arm(['pierce', 3]);
    Object.assign(other.fox, { x: 0, z: -7, anim: 'idle', attack: null });
    Object.assign(other.fox.mind, { rest: 0, waited: [0, 0, 1] });
    other.field.until(() => other.fox.attack === 'fires');
    const events = other.field.tap({ volley: true });
    events.push(...other.field.until(() => other.fox.anim === 'stagger', 2));
    expect(only(events, 'counter')).toContainEqual(expect.objectContaining({ kind: 'fox', family: 'pierce', climax: true }));
  });

  it('does all of this from the first tick on, and never breaks a rule', () => {
    const attacks = new Set<string>();
    for (let seed = 1; seed <= 4; seed++) {
      const field = new Field({ seed });
      field.sim.debug.setInvulnerable(true);
      const id = field.sim.debug.spawn('fox', 0, -6);
      const fox = field.state.enemies.find((enemy) => enemy.id === id)!;
      for (let i = 0; i < 90 / TICK; i++) {
        if (i === Math.round(40 / TICK)) fox.hp = Math.floor(fox.maxHp * 0.49);
        const events = field.tap({ moveX: Math.sin(i / 90), moveZ: Math.cos(i / 130) });
        for (const event of only(events, 'enemyWindup')) if (event.enemyId === id) attacks.add(event.attack);
        const violation = findViolation(field.state);
        if (violation) expect.fail(`seed ${seed}, ${(i * TICK).toFixed(1)} s: ${violation}`);
        fox.hp = Math.max(fox.hp, 500);
      }
    }
    // He never stands still, so her tails do not reach him in every fight.
    expect([...attacks].sort()).toEqual(['fires', 'lash', 'pounce', 'veil']);
  });
});

describe('her maze', () => {
  it('has several of her sit round the dais, apart from each other and from him, and only one is real', () => {
    const reals = new Set<number>();
    for (let seed = 1; seed <= 12; seed++) {
      const { dens, fox, own } = lost(seed, seed % 2 === 0);
      expect(dens).toHaveLength(MAZE.counts[seed % 2 === 0 ? 1 : 0]);
      expect(dens.filter(({ real }) => real)).toHaveLength(1);
      expect(fox).toMatchObject({ x: own.x, z: own.z, attack: 'maze' });
      dens.forEach((den, i) => {
        expect(Math.hypot(den.x, den.z)).toBeCloseTo(MAZE.out);
        for (const other of dens.slice(i + 1)) expect(Math.hypot(den.x - other.x, den.z - other.z)).toBeGreaterThan(5);
      });
      reals.add(dens.indexOf(own));
    }
    expect(reals.size).toBeGreaterThan(2);
  });

  it('gives nothing away: no blade is locked on her, and no blow reaches her by itself', () => {
    const { field, fox } = lost(1);
    expect(isHittable(fox)).toBe(false);
    field.sim.debug.grantBlade('pierce', 3);
    field.run(1);
    expect(field.state.lockId).toBe(0);
    expect(fox.hp).toBe(fox.maxHp);
  });

  it('ends when his katana finds her: she reels, a tail goes out, and nobody leaps', () => {
    const { dens, field, fox, own, shown } = lost(5, true);
    before(field, own);
    const events = field.tap({ slash: true });
    events.push(...field.until(() => fox.anim === 'stagger', 1));
    expect(only(events, 'foxFound')).toMatchObject([{ enemyId: fox.id }]);
    expect(only([...events, ...field.tap()], 'tailLost')).toHaveLength(1);
    expect(shown.tails).toBe(tails - 1);
    expect(dens.every(({ gone, by }) => gone >= 0 && by === 'truth')).toBe(true);
    expect(isHittable(fox)).toBe(true);
    const { hp } = field.state.player;
    const after = field.run(MAZE.reels - 0.2);
    expect(fox.anim).toBe('stagger');
    expect(only(after, 'denLeap')).toHaveLength(0);
    expect(field.state.player.hp).toBe(hp);
    expect(shown.maze).toBeNull();
  });

  it('costs him if he strikes a shadow and stays there', () => {
    for (const stays of [true, false]) {
      const { dens, field, shown } = lost(4);
      const shade = dens.find(({ real }) => !real)!;
      before(field, shade);
      const events = field.tap({ slash: true });
      events.push(...field.until(() => shade.gone >= 0, 1));
      expect(only(events, 'shadeCut')).toMatchObject([{ x: shade.x, z: shade.z, radius: MAZE.burst.radius }]);
      if (!stays) before(field, shade, 5);
      const { hp } = field.state.player;
      const burst = field.run(MAZE.burst.after + 0.1);
      expect(only(burst, 'shadeBurst')).toHaveLength(1);
      expect(field.state.player.hp < hp).toBe(stays);
      // The others are still there.
      expect(dens.filter((den) => isSitting(shown.maze!, den))).toHaveLength(dens.length - 1);
    }
  });

  it('is cut through by flying steel as well', () => {
    const { dens, field, own } = lost(5);
    const goal = dens.find(({ real }) => !real)!;
    field.sim.debug.grantBlade('slash', 3);
    field.run(0.9);
    before(field, goal, 5);
    const events = field.tap({ volley: true });
    events.push(...field.run(1.2));
    expect(only(events, 'shadeCut')).toHaveLength(1);
    expect(own.gone).toBe(-1);
  });

  it('ends with a leap of everyone who is left, one after the other, along a strip through him', () => {
    for (const second of [false, true]) {
      const { dens, field, fox, own, shown } = lost(7, second);
      const events = field.run(MAZE.seeks - MAZE.settles);
      expect(only(events, 'denLeap')).toHaveLength(0);
      const { player } = field.state;
      const { hp } = player;
      const times: number[] = [];
      let time = 0;
      while (shown.maze && time < 6) {
        if (only(field.tap(), 'denLeap').length > 0) times.push(time);
        time += TICK;
      }
      expect(shown.maze).toBeNull();
      expect(times).toHaveLength(dens.length);
      times.slice(1).forEach((at, i) => expect(at - times[i]).toBeCloseTo(MAZE.every));
      expect(dens.every(({ leaps }) => leaps >= MAZE.leap - TICK)).toBe(true);
      expect(player.hp).toBeLessThan(hp);
      expect(Math.hypot(fox.x - own.toX, fox.z - own.toZ)).toBeLessThan(1.5);
      expect(Math.hypot(fox.x, fox.z)).toBeLessThan(ARENA.radius - fox.radius);
    }
  });

  it('can be walked out of', () => {
    const { field, shown } = lost(9, true);
    const { player } = field.state;
    const { hp } = player;
    let guard = 0;
    while (shown.maze && guard++ < 12 / TICK) {
      const strip = field.state.telegraphs.reduce<(typeof field.state.telegraphs)[number] | null>((next, warning) => (!next || warning.duration - warning.time < next.duration - next.time ? warning : next), null);
      let input = {};
      if (strip) {
        const aside = (player.x - strip.x) * Math.cos(strip.facing) - (player.z - strip.z) * Math.sin(strip.facing);
        const side = aside < 0 ? -1 : 1;
        if (Math.abs(aside) < strip.width / 2 + PLAYER.radius + 0.4) input = { moveX: Math.cos(strip.facing) * side, moveZ: -Math.sin(strip.facing) * side };
      }
      field.tap(input);
    }
    expect(player.hp).toBe(hp);
  });

  it('goes on behind her when her turn was early, whatever she does by then', () => {
    let late = 0;
    for (let seed = 1; seed <= 16; seed++) {
      const { dens, field, fox, own, shown } = lost(seed, true);
      if (own.rank > 1) continue;
      late++;
      field.sim.debug.grantBlade('slash', 1);
      field.sim.debug.setInvulnerable(true);
      Object.assign(fox.mind!, { waited: seed % 2 ? [1, 0, 0] : [0, 1, 0] });
      let time = 0;
      while (shown.maze && time < 8) {
        // She does not wait for the others.
        if (own.gone >= 0) Object.assign(fox.mind!, { rest: 0 });
        if (own.gone >= 0 && fox.anim === 'recover') fox.animTime = fox.animDuration;
        field.tap();
        const violation = findViolation(field.state);
        if (violation) expect.fail(`seed ${seed}: ${violation}`);
        time += TICK;
      }
      expect(shown.maze, `seed ${seed}`).toBeNull();
      expect(dens.every(({ leaps }) => leaps >= MAZE.leap - TICK)).toBe(true);
    }
    expect(late).toBeGreaterThan(2);
  });

  it('falls apart when she goes down, and when he does', () => {
    const { dens, field, fox } = lost(3, true);
    field.sim.debug.hurtBoss(1);
    expect(fox.anim).toBe('death');
    field.tap();
    expect(dens.every(({ gone }) => gone >= 0)).toBe(true);
    expect(field.state.telegraphs).toHaveLength(0);
    field.run(3);
    expect(field.state.fox).toBeNull();

    const other = lost(3, true);
    other.field.state.player.hp = 1;
    other.field.until(() => other.field.state.phase === 'dead', 12);
    other.field.run(8);
    expect(other.shown.maze).toBeNull();
    expect(other.shown.still).toBe(0);
  });

  it('leaves nothing behind for the next run', () => {
    const { field } = lost(2, true);
    field.sim.startRun({ seed: 2 });
    expect(field.state.fox).toBeNull();
    expect(field.state.telegraphs).toHaveLength(0);
  });
});

describe('the fox in his service', () => {
  it('sends nine fires after those around him, and none of them twice before everybody has had one', () => {
    const field = new Field();
    field.sheathe();
    field.sim.debug.takeLord('fox');
    const foes = Array.from({ length: 6 }, (_, i) => field.dummy('brute', Math.sin(i) * 3, Math.cos(i) * 3));
    const prey = field.dummy('brute', 0, -2.2);
    Object.assign(prey, { anim: 'stagger', animDuration: 5 });
    field.state.player.facing = Math.PI;
    const events = field.tap({ dash: true, moveZ: -1 });
    events.push(...field.run(GUARD.fox.lasts + 1));
    expect(only(events, 'guardRise')).toMatchObject([{ kind: 'fox' }]);
    expect(only(events, 'guardStrike')).toHaveLength(GUARD.fox.fires);
    const hits = only(events, 'hit').filter(({ source }) => source === 'guard');
    expect(hits).toHaveLength(GUARD.fox.fires);
    const perFoe = foes.map(({ id }) => hits.filter(({ enemyId }) => enemyId === id).length);
    expect(Math.max(...perFoe)).toBeLessThanOrEqual(2);
    expect(Math.min(...perFoe)).toBeGreaterThanOrEqual(1);
    expect(field.state.guard.guardian).toBeNull();
    expect(sum(hits.map(({ damage }) => damage))).toBeGreaterThan(9 * GUARD.fox.blow.damage * 0.9);
  });
});

it('has as much to give as any other lord', () => {
  expect(ENEMIES.fox.souls + (tails - 1) * FOX.souls).toBe(ENEMIES.warden.souls);
});
