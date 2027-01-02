/** The swords of Phi Kiếm in a match: they set off ahead of the word of the region, so that they are there when it says so. */
import { describe, expect, it } from 'vitest';
import { worldCue, silent } from '../../src/audio/worldCues';
import { Thrown } from '../../src/render/worldThrown';
import { flightOf } from '../../src/render/worldFlights';
import { HZ, type Effect, type Frame, type Pose } from '../../src/world/protocol';

const somebody = (id: string, x: number, more: Partial<Pose> = {}) =>
  ({ id, kind: 'ronin', x, z: 0, hp: 100, max: 100, face: Math.PI / 2, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0, ...more }) as Pose;
const LANDS = 50;
/** A match in which `thrower` lets go at somebody six metres away, and the blow lands on tick 50. */
function match(thrower: 'me' | 'him', family: 'slash' | 'crush' = 'slash') {
  const told: { e: Effect; seconds: number; tick: number }[] = [],
    failed: Effect[] = [],
    thrown = new Thrown({ throws: (e, seconds) => void told.push({ e, seconds, tick }), fails: (e) => void failed.push(e) }),
    duel = { blade: family, opponents: ['him'] } as unknown as Frame['duel'],
    people = [somebody('me', 0), somebody('him', 6, { face: -Math.PI / 2 })],
    who = people[thrower === 'me' ? 0 : 1],
    foe = people[thrower === 'me' ? 1 : 0],
    frame = (events: Effect[] = []) => ({ duel, events }) as unknown as Frame;
  let tick = 0;
  return {
    ...{ told, failed, thrown, who, foe, people, frame },
    /** One picture, and how he is shown in it. */
    see: (at: number) => ((tick = at), people.map((a) => thrown.follow(a, 'me', frame(), at, people, (b) => b))[people.indexOf(who)]),
    winds: () => Object.assign(who, { anim: 'cast', warn: LANDS, until: LANDS + 18 }),
    word: (e: Partial<Effect> = {}): Effect => ({ type: 'cast', x: who.x, z: who.z, to: { x: foe.x, z: foe.z }, amount: 1, family, ...(thrower === 'him' && { remote: true, hostile: true }), ...e }),
  };
}
const last = <T>(list: readonly T[]) => list[list.length - 1];

describe('a sword that is thrown in a match', () => {
  it.each(['me', 'him'] as const)('is there in the tick in which the region strikes, thrown by %s', (by) => {
    const m = match(by);
    m.winds();
    for (let t = 1; t < LANDS; t++) m.see(t);
    expect(m.told).toHaveLength(1);
    const [{ e, seconds, tick }] = m.told;
    expect(tick + seconds * HZ).toBeCloseTo(LANDS);
    expect(seconds).toBeLessThanOrEqual(flightOf('slash', 6));
    expect(seconds).toBeGreaterThan(flightOf('slash', 6) - 1.01 / HZ);
    expect(e).toMatchObject({ type: 'cast', told: 'ahead', x: m.who.x, to: { x: m.foe.x }, family: 'slash' });
    expect([!!e.remote, !!e.hostile]).toEqual([by === 'him', by === 'him']);
    // It is heard as it leaves, and the word of the region makes no sound a second time. Of everything else it goes on as it is.
    expect([silent(e), worldCue(e).sound]).toEqual([false, 'volley']);
    const hit: Effect = { type: 'hit', x: 6, z: 0, amount: 9 },
      [echo, same] = m.thrown.receive(m.frame([m.word(), hit]), 'me', m.people);
    expect(echo).toEqual({ ...m.word(), told: 'echo' });
    expect(same).toBe(hit);
    expect(silent(echo)).toBe(true);
    Object.assign(m.who, { warn: 0 });
    m.see(LANDS);
    expect([m.told.length, m.failed.length]).toEqual([1, 0]);
  });

  it('is let go of by its master as it leaves, and the blow is announced for as long as before', () => {
    const m = match('me', 'crush');
    m.winds();
    const leaves = LANDS - flightOf('crush', 6) * HZ;
    expect(m.see(10).warn).toBeCloseTo(leaves);
    for (let t = 11; t < LANDS; t++) expect(Math.abs(m.see(t).warn - leaves)).toBeLessThan(1);
    expect(m.who.warn).toBe(LANDS);
  });

  it('follows whoever it was thrown at, but not through a dash', () => {
    const m = match('me');
    m.winds();
    let t = 1;
    while (!m.told.length) m.see(t++);
    const { to } = m.told[0].e;
    m.foe.z = 1;
    m.see(t++);
    expect(to).toEqual({ x: 6, z: 1 });
    Object.assign(m.foe, { z: 3, anim: 'dash' });
    m.see(t++);
    expect(to).toEqual({ x: 6, z: 1 });
  });

  it('falls with its master, and a blow broken off before that never sends one', () => {
    const early = match('him');
    early.winds();
    early.see(5);
    Object.assign(early.who, { anim: 'hurt', warn: 0 });
    for (let t = 6; t < LANDS + 9; t++) early.see(t);
    expect([early.told, early.failed]).toEqual([[], []]);
    const late = match('him');
    late.winds();
    let t = 1;
    while (!late.told.length) late.see(t++);
    Object.assign(late.who, { anim: 'hurt', warn: 0 });
    late.see(t);
    expect(late.failed).toEqual([late.told[0].e]);
    // A later word, if there is one, is about another sword.
    const e = late.word();
    expect(late.thrown.receive(late.frame([e]), 'me', late.people)[0]).toBe(e);
  });

  it('comes with the word of the region if he is seen too late, and has the shape of his own sword from then on', () => {
    const m = match('him', 'crush');
    m.winds();
    m.see(LANDS - 2);
    expect(m.told).toEqual([]);
    const e = m.word();
    expect(m.thrown.receive(m.frame([e]), 'me', m.people)[0]).toBe(e);
    Object.assign(m.who, { warn: 200, until: 218 });
    for (let t = 120; t < 199; t++) m.see(t);
    expect(last(m.told).e.family).toBe('crush');
  });

  it('has no part in the circles of an array master, in a rush, or outside a match', () => {
    for (const calling of ['fist', 'seal'] as const) {
      const m = match('him');
      m.winds();
      m.who.calling = calling;
      for (let t = 1; t < LANDS; t++) expect(m.see(t)).toBe(m.who);
      expect(m.told).toEqual([]);
      const e = m.word({ by: calling });
      expect(m.thrown.receive(m.frame([e]), 'me', m.people)[0]).toBe(e);
    }
    const events = [match('me').word()];
    expect(match('me').thrown.receive({ events } as Frame, 'me', [])).toBe(events);
  });
});
