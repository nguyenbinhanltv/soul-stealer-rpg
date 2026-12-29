import { expect, it } from 'vitest';
import { newStable } from '../../src/world/animals';
import { arena, bouts, engraved, grave, heavy, numbers, numbersOf, own, terms, uniform, vigor } from '../../src/world/bouts';
import { freshHero, recipes, resolveHero, strength, type Recipe } from '../../src/world/build';
import { callings, craftsmen, type Calling } from '../../src/world/callings';
import { features, unlock } from '../../src/world/journey';
import { key, neutral } from '../../src/world/protocol';
import { ringCenter } from '../../src/world/versus';
import { syncBench } from '../../src/world/workshop';
import { Spar } from '../../server/world/spar';

const hero = (calling?: Calling) => {
  const h = freshHero('Vân');
  h.linked = true;
  unlock(h, [...features], 0);
  if (calling) h.calling = calling;
  return h;
};
/** Everything there is to earn, with these engravings on the sword. */
const rich = (line: 'plain' | 'wide' = 'plain') => {
  const h = hero();
  Object.assign(h, { xp: 108000, owned: Object.keys(recipes) as Recipe[], rootKnown: true });
  h.journey!.book.passed = 3;
  Object.assign(h.presets[0], { weapon: 'sun', charm: 'pearl' });
  syncBench(h);
  for (const it of h.journey!.bench!.items) Object.assign(it, { level: 9, lines: [it.id === 'sun' ? line : 'plain', 'plain'] });
  return h;
};
/** Two next to each other in the ring, with the numbers they bring. */
function pair(a = numbers('sword'), b = numbers('sword')) {
  const r = new Spar(
    'm',
    [a, b].map((n, i) => ({ id: 'ab'[i], name: 'ab'[i], blade: 'slash', auto: false, session: true, numbers: n })),
    0,
  );
  while (r.z.t < r.begins) r.step();
  const [p, q] = ['a', 'b'].map((id) => r.z.people.get(id)!);
  Object.assign(p, ringCenter);
  Object.assign(q, { x: ringCenter.x + 2, z: ringCenter.z });
  const tick = (mine = 0, theirs = 0) => {
    for (const [x, k] of [[p, mine], [q, theirs]] as const) Object.assign(x, { lastInput: r.z.t, input: { ...neutral(), keys: k } });
    r.step();
  };
  return { r, p, q, tick };
}

it('lets a new fighter of any calling begin with the same health and the plain numbers of the table', () => {
  for (const c of callings) {
    expect(numbersOf(hero(c))).toEqual({ ...arena[c], health: 200, recovery: terms.recovery, refund: 0 });
    // `Cân bằng` takes everybody back to that.
    const strong = rich();
    strong.calling = c;
    expect(numbersOf(strong, true)).toEqual(numbersOf(hero(c)));
    // The lamps and the closed ring count as they always have.
    expect(uniform(c)).toEqual({ ...bouts[c], health: 300, recovery: terms.recovery, refund: 0 });
  }
});
it('takes health, blow and rest from the fighter, and the realm only once', () => {
  const h = rich(),
    { max, power } = resolveHero(h),
    n = numbersOf(h);
  expect(n.health).toBe(Math.round((vigor.arena * max) / craftsmen.sword.health));
  expect(n.power).toBeCloseTo((arena.sword.power * power) / 100, 5);
  expect(heavy(n, 'crush')).toBeCloseTo((grave.crush * arena.sword.force * power) / 100, 5);
  // What both numbers are worth together is the Lực chiến that both are shown.
  expect(Math.round(1000 * (n.health / vigor.arena) * (n.power / arena.sword.power))).toBeCloseTo(strength(h).total, -1);
  // Neither an animal nor a blessing nor anything else of the way comes along.
  const { features: _, ...before } = structuredClone(h.journey!);
  h.journey!.stable = { ...newStable(), owned: ['fox'], pet: 'fox' };
  expect(numbersOf(h)).toEqual(n);
  expect(before.stable).not.toEqual(h.journey!.stable);
});
it('shortens the rest after a blow with speed, and never the warning before it', () => {
  const rest = (tempo: number) => {
    const { r, p, tick } = pair(numbers('sword', { ...own(hero()), tempo }));
    tick(key.slash);
    return { warned: p.warn - r.z.t, rests: p.until - p.warn };
  };
  const [slow, fast] = [rest(100), rest(119)];
  expect(slow.rests).toBe(terms.recovery);
  expect(fast.rests).toBe(16);
  expect(fast.warned).toBe(slow.warned);
  expect(slow.warned).toBeGreaterThanOrEqual(40);
});
it('gives an engraving its own number in a match', () => {
  const plain = numbersOf(rich()),
    wide = numbersOf(rich('wide'));
  expect(own(rich('wide')).wide).toBe(true);
  expect(wide.reach).toBeCloseTo(plain.reach * engraved.wide.reach, 5);
  expect(wide.power).toBeCloseTo(plain.power * engraved.wide.power, 5);
  expect({ ...wide, reach: 0, power: 0 }).toEqual({ ...plain, reach: 0, power: 0 });
  // A light step gives back part of the rest of a dash, but only of one that has led out of a blow.
  const dash = (light: boolean, blow: boolean) => {
    const { r, p, q, tick } = pair(numbers('sword'), numbers('sword', { ...own(hero()), light }));
    if (blow) {
      tick(key.slash);
      while (r.z.t < p.warn - 5) tick();
    }
    tick(0, key.dash);
    const until = q.dash;
    for (let i = 0; i < 10; i++) tick();
    expect(q.hp).toBe(vigor.arena);
    return until - q.dash;
  };
  expect([dash(true, true), dash(true, false), dash(false, true)]).toEqual([engraved.light.refund, 0, 0]);
});
it('feels a twentieth more strength as a twentieth, though everybody is told whole points', () => {
  const { r, p, q, tick } = pair(numbers('sword', { max: 120, power: 105, tempo: 100 }));
  let last = q.hp;
  for (let n = 1; n <= 8; n++) {
    tick(key.slash);
    while (r.z.t <= p.warn || p.until > r.z.t) tick();
    // Nothing is lost by rounding, whatever the page has to show in between.
    expect(q.hp).toBe(Math.ceil(vigor.arena - n * arena.sword.power * 1.05 - 1e-9));
    expect(q.hp).toBeLessThan(last);
    last = q.hp;
  }
  expect(r.score[0]).toBe(Math.floor((100 * 8 * arena.sword.power * 1.05) / vigor.arena));
});
