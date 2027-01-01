import { afterAll, beforeAll, expect, it, onTestFinished, vi } from 'vitest';
import { distances, hands, Mind, uneven } from '../../server/world/shadow';
import { WorldLink } from '../../src/net/world';
import { bouts } from '../../src/world/bouts';
import type { Calling } from '../../src/world/callings';
import { features } from '../../src/world/journey';
import type { Effect, Reply } from '../../src/world/protocol';
import { Tally, thrown, type Blows } from '../../src/world/tally';
import { decodeFrame } from '../../src/world/wire';
import { dice } from './duels';
import { arenaTest, fighter, type World } from './gateway';

beforeAll(() => void vi.stubGlobal('window', new EventTarget()));
afterAll(() => void vi.unstubAllGlobals());

/** Somebody whose page counts along, from the very bytes it would be sent. */
function page(w: World, id: string, calling: Calling, arts: boolean) {
  const hero = fighter(id, arts ? features : features.filter((f) => f !== 'arena_skills'));
  hero.calling = calling;
  const tally = new Tally(),
    foe = id === 'a' ? 'b' : 'a',
    link: WorldLink = new WorldLink(
      (m) => {
        if (m.op === 'welcome') tally.miss();
        if (m.op === 'frame') tally.take(m, link.actors.get(id), link.actors.get(foe));
      },
      () => {},
    ),
    at = w.join(id, { hero, arena: true }),
    { send } = at.ws;
  onTestFinished(() => link.dispose());
  let lost = 0;
  const hear = (m: string | Uint8Array) => {
    (send as (m: string | Uint8Array) => void)(m);
    if (typeof m === 'string') link.take(JSON.parse(m) as Reply);
    else if (lost) lost--;
    else link.take(decodeFrame(m));
  };
  Object.assign(at.ws, { send: hear });
  return { act: at.act, tally, lose: (frames: number) => void (lost = frames) };
}
const fresh = (): Blows => ({
  plain: { hit: 0, parried: 0, dodged: 0, damage: 0 },
  second: { hit: 0, parried: 0, dodged: 0, damage: 0 },
});
/** A whole match between two who play as people do, counted by whoever sees every tick of it. */
async function played(w: World, callings: [Calling, Calling], seed: number, disturb?: (tick: number, a: ReturnType<typeof page>) => void, arts = false) {
  const a = page(w, 'a', callings[0], arts),
    b = page(w, 'b', callings[1], arts),
    roll = dice(seed),
    truth = { a: fresh(), b: fresh() },
    lost = { a: 0, b: 0 },
    arena = w.parts.arena!;
  await w.step(4);
  await a.act('vs:invite:slash:b');
  await b.act('vs:accept:crush:a');
  await w.step(1);
  const id = arena.match('a')!.id;
  let bout = arena.match('a')!,
    minds: Mind[] = [];
  const lay = () => {
    const [p, q] = ['a', 'b'].map((x) => bout.z.people.get(x)!);
    minds = [
      [p, q],
      [q, p],
    ].map(([own, foe], i) => new Mind(own, foe, bouts[callings[i]], { ...hands.used, keeps: distances[i], varies: uneven }, roll));
  };
  lay();
  for (let n = 0; n < 20000 && arena.match('a'); n++) {
    if (arena.match('a') !== bout) {
      bout = arena.match('a')!;
      lay();
    }
    const on = !bout.result && bout.z.t + 1 > bout.begins,
      coming = ['a', 'b'].map((x) => {
        const { warn, anim } = bout.z.people.get(x)!;
        return warn === bout.z.t + 1 ? (anim === 'slash_1' ? 'plain' : 'second') : undefined;
      }),
      seen = new Set<Effect>(bout.z.events);
    if (on) for (const mind of minds) mind.act(bout);
    const keys = ['a', 'b'].map((x) => bout.z.people.get(x)!);
    // What a page is told at the end of this very tick is gone from the list by then.
    const told: Effect[] = [],
      { emit } = bout.z;
    bout.z.emit = function (...of: Parameters<typeof emit>) {
      const e = emit.apply(this, of);
      told.push(e);
      return e;
    };
    disturb?.(n, a);
    const had = keys.map((p) => p.hp);
    await w.step(1);
    delete (bout.z as Partial<typeof bout.z>).emit;
    if (!on) continue;
    for (const [i, x] of (['a', 'b'] as const).entries()) lost[x] += had[i] - keys[i].hp;
    for (const [i, x] of (['a', 'b'] as const).entries()) {
      const kind = coming[i],
        by = keys[i],
        foe = keys[1 - i];
      // A guard or a dash of his own takes a blow back in the tick in which it would land.
      if (!kind || told.some((e) => e.type === 'dash' && e.x === by.x && e.z === by.z) || (by.anim === 'guard' && by.until === bout.z.t + 15)) continue;
      const count = truth[x][kind],
        at = told.filter((e) => !seen.has(e) && Math.hypot(e.x - foe.x, e.z - foe.z) < 0.01),
        hit = at.find((e) => e.type === 'hit');
      if (hit) {
        count.hit++;
        count.damage += hit.amount!;
      } else if (at.some((e) => e.type === 'parry')) count.parried++;
      else if (!by.dead || by.hp) count.dodged++;
    }
  }
  const { rounds } = w.matches[0];
  return { a, b, over: { id, rounds: rounds! }, truth, lost };
}

it.each([
  ['sword', 'fist', 5],
  ['seal', 'sword', 6],
  ['fist', 'seal', 7],
] as const)('counts the blows of a match between %s and %s as they fell', (x, y, seed) =>
  arenaTest({}, async (w) => {
    const { a, b, over, truth } = await played(w, [x, y], seed);
    expect(w.matches).toHaveLength(1);
    expect(a.tally.of(over)).toEqual({ id: over.id, mine: truth.a, theirs: truth.b });
    expect(b.tally.of(over)).toEqual({ id: over.id, mine: truth.b, theirs: truth.a });
    const all = [truth.a, truth.b].flatMap((o) => [o.plain, o.second]);
    // Of everything there was something to count.
    expect(all.reduce((sum, o) => sum + thrown(o), 0)).toBeGreaterThan(20);
    for (const what of ['hit', 'parried', 'dodged'] as const) expect(all.reduce((sum, o) => sum + o[what], 0)).toBeGreaterThan(0);
  }),
);
it.each([
  ['sword', 'fist', 5],
  ['seal', 'sword', 6],
  ['fist', 'seal', 7],
  // In these somebody is met at the end of a thrust, and turns a beat of a circle just when a plain blow lands.
  ['sword', 'fist', 1],
  ['sword', 'sword', 5],
  ['fist', 'seal', 4],
] as const)('counts every hit of a skill between %s and %s, however late it lands', (x, y, seed) =>
  arenaTest({}, async (w) => {
    const { a, b, over, lost } = await played(w, [x, y], seed, undefined, true),
      { mine, theirs } = a.tally.of(over)!;
    // Nobody is healed in a match, so what the blows took is what was lost.
    expect(mine.plain.damage + mine.second.damage).toBe(lost.b);
    expect(theirs.plain.damage + theirs.second.damage).toBe(lost.a);
    expect(b.tally.of(over)).toEqual({ id: over.id, mine: theirs, theirs: mine });
    expect(mine.plain.hit + theirs.plain.hit).toBeGreaterThan(0);
    for (const { second } of [mine, theirs]) {
      expect(second.hit).toBeGreaterThan(0);
      expect(second.dodged + second.parried).toBeGreaterThan(0);
    }
  }),
);
it('says nothing about a match of which it has missed a part', () =>
  arenaTest({}, async (w) => {
    const { a, b, over } = await played(w, ['sword', 'fist'], 5, (n, a) => {
      if (n === 700) a.lose(2);
    });
    expect(a.tally.of(over)).toBeUndefined();
    expect(b.tally.of(over)).toBeDefined();
    expect(b.tally.of({ ...over, id: 'another' })).toBeUndefined();
    // Once it is over nothing can be missed of it any more, and who is taken home gets another connection.
    b.tally.miss();
    b.tally.take({ tick: 1e6, events: [] }, undefined, undefined);
    b.tally.miss();
    expect(b.tally.of(over)).toBeDefined();
    // A round that went by while the page was away was not counted.
    expect(b.tally.of({ ...over, rounds: [...over.rounds, over.rounds[0]] })).toBeUndefined();
  }));
