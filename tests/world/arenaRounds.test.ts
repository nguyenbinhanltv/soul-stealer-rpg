import { expect, it } from 'vitest';
import { Spar } from '../../server/world/spar';
import { arena, numbers, terms } from '../../src/world/bouts';
import { callings, rush, type Calling } from '../../src/world/callings';
import { HZ, key } from '../../src/world/protocol';
import { distance, offset } from '../../src/world/shore';
import { battleReceipt, ringCenter, ringRadius, roundTimes } from '../../src/world/versus';
import { chance, dice, fight, hands, uneven } from './duels';
import { agreed, arenaTest, falls, fighter, fights, warmed } from './gateway';

/** Somebody with three sets, of which the third is the strongest. */
const rich = (id: string) => {
  const h = fighter(id);
  h.xp = 6000;
  h.owned.push('sun', 'mist');
  h.presets[1].pair = ['crush', 'slash'];
  h.presets[2].weapon = 'sun';
  h.presets[2].pair = ['pierce', 'slash'];
  return h;
};

it('is won with two rounds of three, with both whole again and ninety seconds for each', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await w.step(4);
    expect(a.frame!.duel).toMatchObject({ round: 1, wins: [0, 0], count: 5 });
    await warmed(w, a, b);
    expect(a.frame!.duel!.left).toBeGreaterThan(80);
    expect(a.frame!.duel!.left).toBeLessThanOrEqual(roundTimes.round);
    await falls(w, 'b');
    // The fallen lies there for a moment, while the pause already runs.
    expect(a.frame!.duel).toMatchObject({ round: 2, wins: [1, 0], count: 8 });
    expect(w.parts.arena!.match('b')!.fighters.get('b')!.p.hp).toBe(0);
    await w.step(roundTimes.falls * HZ);
    const second = w.parts.arena!.match('b')!;
    for (const f of second.fighters.values()) expect(f.p.hp).toBe(f.p.max);
    expect(a.frame!.duel).toMatchObject({ round: 2, count: 7, left: 90 });
    // Nothing is to be had from a blow in the pause.
    a.hold(0, 0, key.cast);
    await w.step(2 * HZ);
    expect(second.fighters.get('b')!.p.hp).toBe(second.fighters.get('b')!.p.max);
    a.hold(0, 0);
    await falls(w, 'a');
    expect(a.frame!.duel).toMatchObject({ round: 3, wins: [1, 1] });
    await falls(w, 'b');
    expect(w.matches).toEqual([]);
    await w.step(roundTimes.falls * HZ + 8);
    expect(w.matches).toMatchObject([
      { winner: 0, score: [2, 1], arena: true, rounds: [{ winner: 0 }, { winner: 1 }, { winner: 0 }] },
    ]);
    expect(w.matches[0].forfeited).toBeUndefined();
    expect(a.receipts).toEqual(['Võ Đài · Thắng · 2 – 1 · +1 huy hiệu']);
    expect(b.receipts).toEqual(['Võ Đài · Thua · 1 – 2 · +1 huy hiệu']);
    // Both can still read how it went.
    expect(b.view!.last).toMatchObject({ winner: 0, score: [2, 1], sides: [{ id: 'a' }, { id: 'b' }] });
    expect(b.view!.last!.rounds).toHaveLength(3);
    expect(a.frame!.duel).toBeUndefined();
  }));
it('is over after two rounds if one has won both, and after three in any case', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    await falls(w, 'a');
    await falls(w, 'a');
    await w.step(2 * HZ);
    expect(w.matches).toMatchObject([{ winner: 1, score: [0, 2] }]);
    expect(w.matches[0].rounds).toHaveLength(2);
    // One round won and two that ended even are a match won.
    const [c, d] = await agreed(w, '', ['c', 'd']);
    await warmed(w, c, d);
    await falls(w, 'd');
    for (let i = 0; i < 2; i++) {
      (await fights(w, 'c')).end = w.parts.arena!.clock + 1;
      await w.step(4);
    }
    await w.step(2 * HZ);
    expect(w.matches[1]).toMatchObject({ winner: 0, score: [1, 0], rounds: [{ winner: 0 }, { winner: null }, { winner: null }] });
  }));
it('lets both change their set in the pause, and shows it to the other only when the round begins', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('a', rich('a'));
    const [a, b] = await agreed(w);
    await a.act('vs:set:2');
    expect(a.notes.at(-1)).toBe('Chỉ đổi bộ khi nghỉ giữa hiệp');
    await warmed(w, a, b);
    const first = w.parts.arena!.match('a')!.fighters.get('a')!;
    await falls(w, 'b');
    await a.act('vs:set:2');
    await b.act('vs:set:1');
    expect(b.notes.at(-1)).toBe('Chưa mở bộ kiếm này');
    const [{ might }] = b.view!.match!.sides;
    for (let i = 0; i < 7; i++) {
      await w.step(HZ);
      expect(a.view!.match!.set).toBe(2);
      expect(b.view!.match!.sides[0].might).toBe(might);
    }
    const second = (await fights(w, 'a')).fighters.get('a')!;
    await w.step(4);
    expect([first.blade, second.blade]).toEqual(['slash', 'pierce']);
    expect(second.own.power).toBeGreaterThan(first.own.power);
    expect(b.view!.match!.sides[0].might).toBeGreaterThan(might);
    // The first set again brings the blade that was chosen for it.
    await falls(w, 'a');
    await a.act('vs:set:0');
    await falls(w, 'b');
    await w.step(2 * HZ);
    expect(w.matches[0].rounds!.map((r) => [r.sets, r.blades[0]])).toEqual([
      [[0, 0], 'slash'],
      [[2, 0], 'pierce'],
      [[0, 0], 'slash'],
    ]);
    expect(w.matches[0].might).toEqual([might, 1000]);
  }));
it('takes the last choice of the whole pause, also after the fallen have got up', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('a', rich('a'));
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    await falls(w, 'b');
    await a.act('vs:set:2');
    await w.step(4 * HZ);
    await a.act('vs:set:1');
    expect((await fights(w, 'a')).fighters.get('a')!.blade).toBe('crush');
    await a.act('vs:set:0');
    expect(a.notes.at(-1)).toBe('Chỉ đổi bộ khi nghỉ giữa hiệp');
  }));
it.each([
  ['in the first count', 0, undefined],
  ['in a round', 6, 'b'],
  ['while the other lies there', -1, 'b'],
  ['in the pause', -3, 'b'],
] as const)('ends in exactly one way when somebody leaves %s', (_, seconds, forfeited) =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    if (seconds) await warmed(w, a, b);
    if (seconds < 0) {
      await falls(w, 'a');
      await w.step(-(seconds + 1) * HZ);
    }
    await b.act('vs:leave');
    await w.step(8);
    expect(w.parts.arena!.match('a')).toBeUndefined();
    expect(w.matches).toMatchObject(forfeited ? [{ winner: 0, forfeited, score: [0, seconds < 0 ? 1 : 0] }] : []);
    expect(a.receipts).toHaveLength(forfeited ? 1 : 0);
    expect(a.notes.filter((n) => n.includes('Trận đã hủy'))).toHaveLength(forfeited ? 0 : 1);
    // Nothing comes after it.
    await w.step(20 * HZ);
    expect(w.matches).toHaveLength(forfeited ? 1 : 0);
  }),
);
it('waits thirty seconds for somebody lost in the second round, and through the pause as well', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    await falls(w, 'a');
    b.drop();
    await w.step(29 * HZ);
    expect(a.frame!.duel).toMatchObject({ round: 2, count: 0 });
    const again = w.join('b');
    await w.step(8);
    expect(again.frame!.duel).toMatchObject({ round: 2, wins: [0, 1], opponents: ['a'] });
    expect(again.view!.match!.rounds).toHaveLength(1);
    again.drop();
    await w.step(31 * HZ);
    expect(w.matches).toMatchObject([{ winner: 0, forfeited: 'b', score: [0, 1] }]);
    expect(a.receipts).toEqual(['Võ Đài · Thắng · Đối thủ rút lui']);
  }));
it('leaves a match decided when somebody goes or blocks after the last blow', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    await falls(w, 'b');
    await falls(w, 'b');
    await a.act('vs:leave');
    await w.step(8);
    expect(w.matches).toMatchObject([{ winner: 0, score: [2, 0] }]);
    expect(w.matches[0].forfeited).toBeUndefined();
  }));
it('does not call off a later round because somebody only stood there', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await agreed(w);
    await warmed(w, a, b);
    await falls(w, 'b');
    await w.step(2 * HZ);
    // Neither presses anything any more. He is struck down all the same.
    await falls(w, 'b');
    await w.step(2 * HZ);
    expect(w.matches).toMatchObject([{ winner: 0, score: [2, 0] }]);
  }));
it('keeps an older result as it was read before', () => {
  const h = fighter('a');
  const old = { id: 'm', war: false, members: ['a', 'b'].map((id) => ({ id, name: id })), score: [70, 40] as [number, number], winner: 0 as const, duration: 9, objectives: [0, 0] as [number, number], arena: true as const };
  expect(battleReceipt(h, 'a', old, 0)).toContain('Võ Đài · Thắng · 70% – 40%');
});

/** Two in the arena, the count over. */
const bout = ([a, b]: Calling[]) => {
  const r = new Spar(
    'm',
    [a, b].map((calling, i) => ({ id: 'ab'[i], name: 'ab'[i], blade: 'slash' as const, calling, auto: false, session: true, numbers: numbers(calling) })),
    0,
  );
  while (r.z.t < r.begins) r.step();
  return { r, a: r.fighters.get('a')!, b: r.fighters.get('b')! };
};
it('holds everybody back at the edge, wherever a step, a dash or a rush would take them', () => {
  for (const calling of callings)
    for (let way = 0; way < 2 * Math.PI; way += 0.4) {
      const { r, a, b } = bout([calling, 'sword']);
      let farthest = 0;
      for (let i = 0; i < 6 * HZ; i++) {
        Object.assign(a.p, { input: { x: Math.sin(way), z: Math.cos(way), keys: i % 40 ? key.cast : key.dash }, lastInput: r.z.t });
        b.p.lastInput = r.z.t;
        r.step();
        farthest = Math.max(farthest, distance(a.p, ringCenter));
      }
      expect(farthest).toBeLessThanOrEqual(ringRadius + 1e-9);
      expect(farthest).toBeGreaterThan(ringRadius - 0.01);
      expect([r.result, r.aborted]).toEqual([undefined, false]);
    }
});
it('hits whoever is pressed against the edge like anybody else, from every side and with both buttons', () => {
  const taken = (attacker: Calling, button: number, edge: boolean, way: number, side: number, pushes: boolean) => {
    const { r, a, b } = bout([attacker, 'sword']);
    const row = arena[attacker],
      reach = button === key.cast ? row.far - 1.5 : row.reach - 0.3,
      stands = edge ? offset(ringCenter, way, ringRadius) : { ...ringCenter };
    Object.assign(b.p, stands);
    // From the middle, or from either side along the edge.
    const from = offset(b.p, edge ? way + Math.PI + side : side, reach);
    Object.assign(a.p, from);
    for (let i = 0; i < 2 * HZ && !r.result; i++) {
      Object.assign(a.p, { input: { x: 0, z: 0, keys: i ? 0 : button }, lastInput: r.z.t });
      // Whoever leans outwards for all he is worth gets no further than whoever stands still.
      Object.assign(b.p, { input: { x: pushes ? Math.sin(way) : 0, z: pushes ? Math.cos(way) : 0, keys: 0 }, lastInput: r.z.t });
      r.step();
    }
    return b.p.max - b.p.hp;
  };
  for (const attacker of callings)
    for (const button of [key.slash, key.cast]) {
      const open = taken(attacker, button, false, 0, 0, false);
      expect(open, attacker).toBeGreaterThan(0);
      for (let way = 0.1; way < 2 * Math.PI; way += 0.7)
        for (const side of [-1.1, 0, 1.1])
          for (const pushes of [false, true])
            expect(taken(attacker, button, true, way, side, pushes), [attacker, button, way, side, pushes].join()).toBe(open);
    }
});
it('gives no longer moment of safety for a dash into the edge than for any other', () => {
  const { r, a } = bout(['sword', 'sword']);
  Object.assign(a.p, offset(ringCenter, 0, ringRadius));
  Object.assign(a.p, { input: { x: 0, z: 1, keys: key.dash }, lastInput: r.z.t });
  r.step();
  expect(a.p.immune - r.z.t).toBe(terms.dash.immune);
  expect(a.p.dash - r.z.t).toBe(terms.dash.cooldown);
  expect(rush.gap).toBeGreaterThan(0);
});
/** The same player, once as he is and once with his back to the rope whenever he can be, against the same opponent. */
it('makes nobody win more for keeping their back to the edge', () => {
  const games = 60,
    roll = dice(3);
  for (const calling of callings) {
    const against = (hugs: boolean) => {
      let sum = 0,
        squares = 0;
      for (let k = 0; k < games; k++) {
        const hand = { ...hands.used, keeps: 1.7 + Math.floor(3 * roll()) * 3, varies: uneven };
        const side = { calling, hand, numbers: numbers(calling) };
        const { by } = fight([{ ...side, ...(hugs && { hugs }) }, { ...side }], 101 * k + 7);
        sum += by;
        squares += by * by;
      }
      return chance(sum, squares, games);
    };
    expect(against(true), calling).toBeLessThan(0.56);
  }
}, 60000);
