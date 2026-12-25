import { describe, expect, it } from 'vitest';
import { ARENA, GUARD, ISSEN, LAST, TICK, TOLL } from '../src/game/config';
import type { LordKind } from '../src/game/types';
import { Field, only } from './field';

const LORDS = ['warden', 'rival', 'dragon', 'giant', 'fox'] as const;
const FORWARD = { dash: true, moveZ: 1 };

/** An empty pond, the ronin in the middle of it, and lords who serve him. */
function pond(...lords: LordKind[]) {
  const field = new Field();
  field.sheathe();
  field.sim.debug.setInvulnerable(true);
  for (const lord of lords) field.sim.debug.takeLord(lord);
  field.state.guard.next = 0;
  field.state.toll.charge = 0;
  const { player, guard } = field.state;
  /** One Flash through a giant who reels three metres ahead of him, until it has told. */
  const flash = () => {
    const giant = Object.assign(field.dummy('brute', player.x, player.z + 3), { anim: 'stagger', animDuration: 1 });
    const events = field.tap(FORWARD);
    expect(only(events, 'issen')).toMatchObject([{ enemyIds: [giant.id] }]);
    events.push(...field.run(ISSEN.lands));
    return { giant, events };
  };
  /** Until whoever has come is gone again. */
  const whole = () => field.until(() => guard.guardian === null, 6);
  const blows = (events: ReturnType<Field['run']>) => only(events, 'hit').filter(({ source }) => source === 'guard').map(({ enemyId }) => enemyId);
  return { field, player, guard, flash, whole, blows };
}

/** Where he comes to a stand after `flash`. */
const STANDS = 5.6;

describe('Hộ Pháp', () => {
  it('begins with the last stroke: a lord who falls by himself serves nobody', () => {
    for (const kind of LORDS) {
      for (const stroke of [true, false]) {
        const { field, player, guard } = pond();
        const lord = field.dummy(kind, 0, 3, 1);
        Object.assign(player, { x: lord.x, z: lord.z - lord.radius - 1.2, facing: 0 });
        field.until(() => lord.kneels > 0, 4, { slash: true });
        field.until(() => player.action === 'idle');
        // The giant has a place of his own, and lays down his head in front of it.
        if (kind === 'giant') Object.assign(player, { x: lord.x, z: lord.z + 3, vx: 0, vz: 0 });
        const events = stroke ? field.tap({ dash: true, moveZ: Math.sign(lord.z - player.z) }) : [];
        events.push(...field.run(LAST.waits + 1));
        expect(only(events, 'kill')).toMatchObject([{ kind }]);
        expect(only(events, 'guardTaken')).toMatchObject(stroke ? [{ kind, first: true }] : []);
        expect(guard.lords).toEqual(stroke ? [kind] : []);
        // The stroke that has taken him does not call him.
        expect(only(events, 'guardRise')).toHaveLength(0);
      }
    }
  });

  it('answers One Flash, one lord after the other, and then lets him wait', () => {
    const { field, player, guard, flash } = pond(...LORDS);
    const seen: LordKind[] = [];
    for (let i = 0; i < 6; i++) {
      field.state.enemies.length = 0;
      Object.assign(player, { x: 0, z: -4 });
      seen.push(...only(flash().events, 'guardRise').map(({ kind }) => kind));
      expect(guard.restLeft).toBeGreaterThan(GUARD.rest[4] - 0.2);
      field.run(3);
      Object.assign(player, { x: 0, z: -4 });
      expect(only(flash().events, 'guardRise')).toHaveLength(0);
      guard.restLeft = 0;
    }
    expect(seen).toEqual(['warden', 'rival', 'dragon', 'giant', 'fox', 'warden']);
  });

  it('is sooner ready the more of them there are', () => {
    const rests = [1, 2, 3, 4, 5].map((count) => {
      const { guard, flash } = pond(...LORDS.slice(0, count));
      flash();
      return guard.rest;
    });
    expect(rests).toEqual([...GUARD.rest]);
    expect(rests[4]).toBeLessThan(rests[0]);
  });

  it('is not wasted on an empty pond', () => {
    const { field, guard } = pond('warden');
    Object.assign(field.dummy('brute', 0, 3, 1), { anim: 'stagger', animDuration: 1 });
    const events = field.tap(FORWARD);
    events.push(...field.run(1));
    expect(only(events, 'kill')).toHaveLength(1);
    expect(only(events, 'guardRise')).toHaveLength(0);
    expect(guard.restLeft).toBe(0);
  });

  it('is kept for later if nobody is in reach of the one whose turn it is', () => {
    const { field, player, guard } = pond('warden', 'dragon');
    const once = () => {
      field.state.enemies.length = 0;
      Object.assign(player, { x: 0, z: -9 });
      const giant = Object.assign(field.dummy('brute', 0, -6, 1), { anim: 'stagger', animDuration: 1 });
      field.dummy('husk', 0, -9 + STANDS + GUARD.warden.sees + 2);
      const events = field.tap(FORWARD);
      events.push(...field.run(ISSEN.lands));
      expect(giant.anim).toBe('death');
      return only(events, 'guardRise').map(({ kind }) => kind);
    };
    expect(once()).toEqual([]);
    expect(guard).toMatchObject({ next: 0, restLeft: 0 });
    guard.next = 1;
    field.run(1);
    expect(once()).toEqual(['dragon']);
  });

  it('fells the lesser however strong they are, and takes a part of all that the others have', () => {
    for (const kind of LORDS) {
      const { field, player, flash, whole, blows } = pond(kind);
      Object.assign(player, { x: 0, z: -6 });
      const husks = [-1.2, 1.2].map((x) => field.dummy('husk', x, STANDS - 2, 1e6));
      const brute = field.dummy('brute', 0, STANDS - 0.5, 1e6);
      flash();
      const events = whole();
      expect(blows(events), kind).toEqual(expect.arrayContaining([...husks, brute].map(({ id }) => id)));
      for (const husk of husks) expect(husk.anim, kind).toBe('death');
      expect(brute.hp, kind).toBeGreaterThan(0);
      expect(brute.hp, kind).toBeLessThanOrEqual(brute.maxHp * (1 - GUARD[kind].share.brute));
    }
  });

  it('ends with the run, and has no place in a duel', () => {
    const { field, guard, flash } = pond('warden');
    field.dummy('husk', 3, STANDS);
    flash();
    expect(guard.guardian).not.toBeNull();
    field.sim.startDuel('husk', 3);
    expect(field.state.guard).toMatchObject({ lords: [], next: 0, restLeft: 0, guardian: null });
  });
});

describe('The warden in his service', () => {
  it('rises at his back, looks to where most of them are, and sweeps them all away with one blow', () => {
    const { field, player, flash, whole, blows } = pond('warden');
    const crowd = [-1.6, 0, 1.6].map((x) => field.dummy('husk', x + 0.5, STANDS + 5));
    const lone = field.dummy('husk', -5, STANDS - 1.5);
    const { events } = flash();
    const [rise] = only(events, 'guardRise');
    expect(Math.hypot(rise.x - player.x, rise.z - player.z)).toBeCloseTo(GUARD.warden.behind);
    expect(rise.z).toBeLessThan(player.z);
    const early = field.run(GUARD.warden.strikes - TICK * 3);
    expect(blows(early)).toHaveLength(0);
    const later = whole();
    expect(blows(later).sort()).toEqual(crowd.map(({ id }) => id).sort());
    expect(only(later, 'guardStrike')).toMatchObject([{ kind: 'warden', count: crowd.length }]);
    expect(lone.hp).toBe(lone.maxHp);
    for (const { z } of crowd) expect(z).toBeGreaterThan(STANDS + 5.5);
  });

  it('makes the great bell sound if it hangs in the way', () => {
    const { field, player, flash, whole } = pond('warden');
    field.state.toll.charge = 1;
    Object.assign(player, { x: TOLL.x - 4.5, z: TOLL.z - STANDS });
    field.dummy('husk', TOLL.x - 1.4, TOLL.z + 1.4);
    flash();
    expect(only(whole(), 'toll')).toMatchObject([{ by: 'blow', full: true }]);
  });
});

describe('His reflection in his service', () => {
  it('goes through six of them at the most, and all of them are struck in the same moment', () => {
    const { field, flash, blows } = pond('rival');
    for (let i = 0; i < 8; i++) field.dummy('husk', Math.sin(i * 0.8) * 3.4, STANDS + Math.cos(i * 0.8) * 3.4);
    const { events } = flash();
    expect(only(events, 'guardRise')).toHaveLength(1);
    const { starts, every, most, lands } = GUARD.rival;
    const passing = field.run(starts + (most - 1) * every + lands - TICK * 3);
    expect(only(passing, 'guardPass').map(({ count }) => count)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(blows(passing)).toHaveLength(0);
    const struck = field.run(TICK * 5);
    expect(new Set(blows(struck)).size).toBe(most);
    expect(only(struck, 'guardStrike')).toMatchObject([{ kind: 'rival', count: most }]);
  });

  it('would rather go into a crowd than for the one he has just cut open', () => {
    const { field, flash, whole, blows } = pond('rival');
    const crowd = [-1.5, 0, 1.5].map((x) => field.dummy('husk', x, STANDS + 4.5));
    const { giant } = flash();
    const events = whole();
    expect(only(events, 'guardPass')[0].z).toBeGreaterThan(STANDS + 4.5);
    expect(blows(events)).toHaveLength(crowd.length);
    expect(blows(events)).not.toContain(giant.id);
  });

  it('is gone soon if there is only one, and he falls', () => {
    const { field, flash, whole, blows } = pond('rival');
    const husk = field.dummy('husk', 0, STANDS + 3);
    const { giant } = flash();
    giant.anim = 'death';
    const before = field.state.time;
    const events = whole();
    expect(only(events, 'guardPass')).toHaveLength(1);
    expect(blows(events)).toEqual([husk.id]);
    expect(field.state.time - before).toBeLessThan(1.3);
  });

  it('draws a star through a giant who is left alone, and every point of it counts', () => {
    const { flash, whole } = pond('rival');
    const { giant } = flash();
    Object.assign(giant, { hp: 1e6, maxHp: 1e6 });
    const { x, z } = giant;
    const events = whole();
    const passes = only(events, 'guardPass');
    const { most, share, again } = GUARD.rival;
    expect(passes).toHaveLength(most);
    const points = passes.map((pass) => Math.atan2(pass.x - x, pass.z - z));
    // Five points about as far apart as those of a star, and the last closes it where the first has begun. He still sways a little.
    const spread = points.slice(0, -1).map((point) => ((point - points[0]) * (180 / Math.PI) + 730) % 360).sort((a, b) => a - b);
    spread.forEach((point, i) => expect(Math.abs(point - 10 - 72 * i)).toBeLessThan(9));
    expect(Math.cos(points[most - 1] - points[0])).toBeCloseTo(1, 1);
    const hits = only(events, 'hit').filter(({ source }) => source === 'guard');
    expect(hits).toMatchObject([{ enemyId: giant.id }]);
    expect(hits[0].damage / 1e6).toBeGreaterThanOrEqual(share.brute * (1 + again * (most - 1)));
  });

  it('never leaves the pond', () => {
    const { field, player, flash, whole } = pond('rival');
    Object.assign(player, { x: 0, z: ARENA.radius - 6 });
    for (let i = 0; i < 6; i++) field.dummy('husk', i - 2.5, ARENA.radius - 1.2);
    flash();
    for (const { x, z } of only(whole(), 'guardPass')) expect(Math.hypot(x, z)).toBeLessThanOrEqual(ARENA.radius);
  });
});

describe('The dragon in his service', () => {
  it('leaps out of the water behind him and over his head, and hunts one after the other', () => {
    const { field, player, guard, flash, blows } = pond('dragon');
    Object.assign(player, { x: 0, z: -9 });
    const middle = -9 + STANDS;
    const crowd = [[0, 5], [2.5, 7], [-1, 9], [-4, 10]].map(([x, z]) => field.dummy('husk', x, middle + z));
    const { events } = flash();
    expect(only(events, 'guardRise')).toMatchObject([{ kind: 'dragon' }]);
    expect(guard.guardian!.y).toBeLessThan(-2);
    let over = 0;
    while (guard.guardian) {
      events.push(...field.tap());
      const { x, y, z } = guard.guardian ?? { x: 99, y: 0, z: 99 };
      if (Math.hypot(x - player.x, z - player.z) < 1.2) over = Math.max(over, y);
    }
    expect(over).toBeGreaterThan(2.4);
    expect(blows(events).filter((id) => crowd.some((husk) => husk.id === id))).toHaveLength(crowd.length);
    expect(new Set(blows(events)).size).toBe(blows(events).length);
    expect(only(events, 'kill').length).toBeGreaterThanOrEqual(crowd.length);
  });

  it('turns round for one who endures it if there is nobody else', () => {
    const { flash, whole, blows } = pond('dragon');
    const { giant } = flash();
    Object.assign(giant, { hp: 1e6, maxHp: 1e6 });
    expect(blows(whole())).toEqual([giant.id, giant.id]);
  });

  it('puts out the fire it meets', () => {
    const { field, guard, flash } = pond('dragon');
    field.dummy('husk', 0, STANDS + 8);
    flash();
    field.run(0.8);
    const { x, z, facing } = guard.guardian!;
    field.state.projectiles.push({ id: 1e6, kind: 'bolt', x: x + Math.sin(facing) * 2, y: 1, z: z + Math.cos(facing) * 2, px: x, py: 1, pz: z, vx: 0, vz: 0, radius: 0.25, life: 9 } as never);
    expect(only(field.run(0.3), 'projectileEnd')).toHaveLength(1);
  });
});
