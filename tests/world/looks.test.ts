import { expect, it } from 'vitest';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock, type Feature } from '../../src/world/journey';
import { etchOf, lookOf, looks, pureWorn, setUp } from '../../src/world/looks';
import { pack, unpack, type Compact, type Frame } from '../../src/world/protocol';
import { hardMedal } from '../../src/world/runs';
import { slotOf } from '../../src/world/workshop';
import { offset, origin } from '../../src/world/shore';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { equip, Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';

/** Everything there is to see, with a weapon and a charm of this level in use. */
function decked(level = 9, off?: Feature) {
  const h = freshHero('Lam');
  unlock(h, [...features], 108000);
  const b = h.journey!.bench!;
  Object.assign(h.presets[h.active], { weapon: 'sun', charm: 'pearl' });
  for (const [i, model] of (['sun', 'pearl'] as const).entries()) {
    const id = 'x' + i;
    b.items.push({ id, model, level, revision: 1, guarded: false, lines: ['plain'], bound: true });
    (b.refs[h.active] ??= {})[slotOf(model)] = { id, line: 0 };
  }
  b.decor = { seat: 1, chime: 1, frame: 1, mold: 1 };
  b.pattern = 2;
  h.journey!.runs!.medals = ['Vân than', 'Nét chuông', hardMedal('kiln'), hardMedal('palace')];
  h.journey!.features = features.filter((f) => f !== off);
  return h;
}
const all = 255 - looks.etch;

it('tells others what is worn, earned and set up, each by a bit of its own', () => {
  const h = decked(),
    b = h.journey!.bench!,
    { medals } = h.journey!.runs!;
  expect(lookOf(h)).toBe(all);
  expect(etchOf(all)).toBe(2);
  expect(lookOf(freshHero('An'))).toBe(0);
  b.decor!.seat = 0;
  expect(lookOf(h)).toBe(all - looks.seat);
  delete b.decor!.seat;
  expect(lookOf(h)).toBe(all - looks.seat);
  b.pattern = 1;
  expect(etchOf(lookOf(h))).toBe(1);
  b.pattern = 0;
  expect(etchOf(lookOf(h))).toBe(0);
  for (const bit of [looks.bellHard, looks.kilnHard, looks.bell, looks.kiln]) {
    expect(lookOf(h) & bit).toBe(bit);
    medals.pop();
    expect(lookOf(h) & bit).toBe(0);
  }
  expect(lookOf(h)).toBe(looks.mold);
});
it('shows the Huyền mould on a weapon of +9 only, and takes it off with the weapon', () => {
  const mold = (h: Hero) => !!(lookOf(h) & looks.mold);
  expect([mold(decked(8)), mold(decked(9))]).toEqual([false, true]);
  const h = decked();
  delete h.journey!.bench!.refs[h.active]!.weapon;
  expect(mold(h)).toBe(false);
  // The two moulds of chapter V need no level.
  expect(etchOf(lookOf(decked(0)))).toBe(2);
});
it('shows nothing of a part that is switched off, and nothing at all without the journey', () => {
  const medals = looks.kiln | looks.bell | looks.kilnHard | looks.bellHard;
  expect(lookOf(decked(9, 'runs'))).toBe(all & ~medals);
  const h = decked(9, 'gear');
  expect(lookOf(h)).toBe(medals);
  expect([setUp(h, 'chime'), setUp(h, 'frame'), pureWorn(h)]).toEqual([false, false, false]);
  const asleep = decked();
  asleep.journey!.active = false;
  expect(lookOf(asleep)).toBe(0);
  expect(setUp(asleep, 'chime')).toBe(false);
  expect(setUp(undefined, 'chime')).toBe(false);
});
it('gives the stroke of ink to a piece in use that passed the test, not to one in the chest', () => {
  const h = decked(),
    b = h.journey!.bench!;
  expect(pureWorn(h)).toBe(false);
  b.pure = ['other'];
  expect(pureWorn(h)).toBe(false);
  for (const id of ['x0', 'x1']) {
    b.pure = [id];
    expect(pureWorn(h), id).toBe(true);
  }
  b.refs[h.active] = {};
  expect(pureWorn(h)).toBe(false);
});

const crowd = (n: number, hero: () => Hero) => {
  const z = new Zone('shore', 'looks');
  z.mobs.clear();
  for (let i = 0; i < n; i++) z.join('fighter-' + i, hero(), offset(origin, i, 1 + (i % 8)));
  z.step();
  return z;
};
it('sends a look with the name and again only when it changes', () => {
  const z = crowd(2, () => decked()),
    [p, q] = [...z.people.values()],
    interest = new Interest(),
    next = () => interest.frame(z, p, 1);
  const seen = (f: Frame) => f.actors.map((row) => [row[0], unpack(row).look]);
  expect(seen(next())).toEqual([[p.id, all], [q.id, all]]);
  q.x += 0.5;
  const moved = next();
  expect([moved.actors.length, moved.motion!.length]).toEqual([0, 1]);
  const bare = structuredClone(q.hero);
  bare.journey!.bench!.decor!.mold = 0;
  bare.version++;
  equip(q, bare);
  expect(seen(next())).toEqual([[q.id, all - looks.mold]]);
  // Down to nothing at all, which is a shorter row.
  equip(q, { ...freshHero('Lam'), version: bare.version + 1 });
  expect(seen(next())).toEqual([[q.id, undefined]]);
  expect(next().actors).toEqual([]);
});
it('sends what somebody is and what he wears in one row, without a hole, and tells when any of it is put away', () => {
  const owner = decked();
  owner.owned.push('sun', 'mist', 'pearl');
  const z = crowd(2, () => structuredClone(owner)),
    [p, q] = [...z.people.values()],
    interest = new Interest(),
    next = () => interest.frame(z, p, 1).actors.filter((row) => row[0] === q.id);
  const wear = (change: (h: Hero) => void) => {
    const h = structuredClone(q.hero);
    change(h);
    unlock(h, h.journey!.features as Feature[], 108000);
    equip(q, h);
    return next();
  };
  const off = (h: Hero) => {
    Object.assign(h.journey!.bench!, { decor: {}, pattern: 0 });
    h.journey!.runs!.medals = [];
  };
  const kept = structuredClone(q.hero.journey!);
  // Only the look has its place at the end. The two in front of it stand for what a missing one means.
  expect(next()[0].slice(13)).toEqual(['sword', 'reed', all]);
  expect(wear((h) => (h.calling = 'fist'))[0].slice(13)).toEqual(['fist', 'sun', all]);
  expect(wear((h) => (h.presets[h.active].weapon = 'reed'))[0].slice(13, 15)).toEqual(['fist', 'reed']);
  expect(wear(off)[0].slice(13)).toEqual(['fist']);
  expect(wear((h) => (h.presets[h.active].weapon = 'mist'))[0].slice(13)).toEqual(['fist', 'mist']);
  expect(wear((h) => (h.presets[h.active].weapon = 'reed'))[0].slice(13)).toEqual(['fist']);
  // On its own, without the life that goes with it.
  q.calling = 'seal';
  expect(next()[0]?.slice(13)).toEqual(['seal']);
  expect(wear((h) => (h.calling = 'sword'))[0]).toHaveLength(13);
  const proud = wear((h) => (h.journey!.runs!.medals = kept.runs!.medals))[0];
  expect(proud.slice(13, 15)).toEqual(['sword', 'reed']);
  // The page that is open now fills in both by itself.
  expect(JSON.stringify(proud)).not.toContain('null');
  const { look, ...pose } = unpack(proud);
  expect(look).toBeTruthy();
  expect({ ...pose, look: undefined }).toEqual(unpack(pack(q)));
});
it('reads the same without the number, so that an older page and an older region lose nothing', () => {
  const z = crowd(1, () => decked()),
    [p] = z.people.values(),
    row = pack(p, 200),
    plain = pack(p);
  expect(plain).toHaveLength(13);
  expect(row.slice(0, 13)).toEqual(plain);
  expect(unpack(row)).toEqual({ ...unpack(plain), look: 200 });
  expect(unpack(plain).look).toBeUndefined();
  expect(unpack(row.slice(0, 13) as Compact)).toEqual(unpack(plain));
});
/** With the calling and the weapon in front of it, because a hole there would be read as a calling of its own. */
it('costs nineteen bytes a fighter in a whole frame, none in the others, and none with the journey off', () => {
  const people = 30,
    size = (hero: () => Hero) => {
      const z = crowd(people, hero),
        [p] = z.people.values(),
        interest = new Interest(),
        bytes: number[] = [];
      for (let i = 0; i < 30; i++) {
        for (const q of z.people.values()) q.x += 0.01;
        const packed = encodeFrame(interest.frame(z, p, 1)) as Uint8Array;
        expect(decodeFrame(packed).actors.length).toBe(i ? 0 : people);
        bytes.push(packed.length);
      }
      return bytes;
    };
  const plain = () => {
    const h = decked();
    Object.assign(h.journey!.bench!, { decor: {}, pattern: 0 });
    h.journey!.runs!.medals = [];
    return h;
  };
  const before = size(plain),
    [full, ...rest] = size(() => decked()).map((n, i) => n - before[i]);
  expect(full).toBeLessThanOrEqual(19 * people);
  expect(full).toBeGreaterThan(17 * people);
  expect(rest.every((n) => n === 0)).toBe(true);
  // Without the journey nobody has a look at all.
  const z = crowd(3, () => freshHero('An'));
  for (const row of new Interest().frame(z, z.people.values().next().value!, 1).actors) expect(row).toHaveLength(13);
});
