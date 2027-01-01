/** Before each match with equal numbers somebody chooses as whom they fight it, and everything that tells of the match says so. */
import { describe, expect, it } from 'vitest';
import { callings, type Calling } from '../../src/world/callings';
import { features, type Feature } from '../../src/world/journey';
import { HZ, key } from '../../src/world/protocol';
import { arenaTest, falls, fighter, fights, warmed, type World } from './gateway';

/** As it is before the switch, or after it was closed again. */
const before = features.filter((f) => f !== 'arena_even');
const fist = (id: string, flags: readonly Feature[] = features) => Object.assign(fighter(id, flags), { calling: 'fist' });
/** Two who look for a match with equal numbers and find each other. */
async function found(w: World, mine: string, theirs = '') {
  const [a, b] = ['a', 'b'].map((id) => w.join(id, { arena: true }));
  await w.step(4);
  await a.act('vs:open:slash:even' + mine);
  await b.act('vs:open:crush:even' + theirs);
  for (let i = 0; i < 20 * HZ && !a.view?.match; i++) await w.step();
  return [a, b] as const;
}

describe('with the switch', () => {
  it.each(callings)('fights as a %s, before, during and after the match', (calling) =>
    arenaTest({}, async (w) => {
      w.heroes.set('a', fist('a'));
      w.heroes.set('b', fist('b'));
      const [a, b] = await found(w, ':' + calling, ':seal');
      const side = a.view!.match!.sides[0].id === 'a' ? 0 : 1,
        both = (mine: Calling, theirs: Calling) => (side ? [theirs, mine] : [mine, theirs]);
      expect(a.view!.match!.sides.map((s) => s.calling)).toEqual(both(calling, 'seal'));
      await warmed(w, a, b);
      // Not every class strikes with the same key, and a round counts only when both have done something in it.
      for (const c of [a, b]) c.hold(0, 0.2, key.dash);
      await w.step(4);
      for (const c of [a, b]) c.hold(0, 0);
      const { people } = (await fights(w, 'a')).z;
      expect([people.get('a')!.calling, people.get('b')!.calling]).toEqual([calling, 'seal']);
      for (let i = 0; i < 2; i++) await falls(w, 'b');
      await w.step(3 * HZ);
      expect(a.view!.last!.sides.map((s) => s.calling)).toEqual(both(calling, 'seal'));
      expect(w.matches[0].callings).toEqual(both(calling, 'seal'));
      // In the list of matches the own class stands first, for either of them.
      expect(w.heroes.get('a')!.journey!.record!.last[0].callings).toEqual([calling, 'seal']);
      expect(w.heroes.get('b')!.journey!.record!.last[0].callings).toEqual(['seal', calling]);
      // What they are at home has not changed.
      expect(w.heroes.get('a')!.calling).toBe('fist');
    }));
  it('fights as what they are if they ask for nothing else', () =>
    arenaTest({}, async (w) => {
      w.heroes.set('a', fist('a'));
      const [a] = await found(w, '');
      expect(a.view!.match!.sides.find((s) => s.id === 'a')!.calling).toBe('fist');
    }));
  it('shows in a search as whom it is', () =>
    arenaTest({}, async (w) => {
      const a = w.join('a', { arena: true });
      await w.step(4);
      await a.act('vs:open:slash:even:seal');
      await w.step(HZ);
      expect(a.view!.search).toMatchObject({ even: true, calling: 'seal' });
      await a.act('vs:open:slash');
      await w.step(HZ);
      expect(a.view!.search).not.toHaveProperty('calling');
    }));
  it('shows an invitation with the class of whoever has asked, and lets the answer name its own', () =>
    arenaTest({}, async (w) => {
      const [a, b] = ['a', 'b'].map((id) => w.join(id, { arena: true }));
      await w.step(4);
      await a.act('vs:invite:slash:b:even:seal');
      await w.step(4);
      expect(b.view!.from).toMatchObject({ id: 'a', even: true, calling: 'seal' });
      await b.act('vs:accept:crush:a:even:fist:touch');
      await w.step(4);
      expect(a.view!.match!.sides.map((s) => s.calling)).toEqual(['seal', 'fist']);
    }));
  it('takes the class along when a friend is asked from afar', () =>
    arenaTest({}, async (w) => {
      const [a, b] = ['a', 'b'].map((id) => w.join(id));
      await w.step(4);
      await a.act('team:invite-b');
      await b.act('team:accept');
      await w.step(4);
      await a.act('arena:ask:slash:b:even:seal:desk');
      w.clock.mockReturnValue(Date.now() + 1000);
      w.game.tick();
      await w.step(4);
      expect(b.friends!.from).toMatchObject({ even: true, calling: 'seal' });
      await b.act('arena:yes:crush:a:even:fist');
      await w.step(8);
      expect(a.view!.match!.sides.map((s) => s.calling)).toEqual(['seal', 'fist']);
    }));
  it('fights a machine as that class, too', () =>
    arenaTest({}, async (w) => {
      const a = w.join('a', { arena: true });
      await w.step(4);
      await a.act('vs:machine:slash:even:seal:touch');
      await w.step(4);
      expect(a.view!.match!.sides[0].calling).toBe('seal');
    }));
  it('offers no other class where the own strength counts', () =>
    arenaTest({}, async (w) => {
      const a = w.join('a', { arena: true });
      await w.step(4);
      for (const order of ['vs:open:slash:seal', 'vs:open:slash:ranked:seal', 'vs:machine:slash:seal']) {
        await a.act(order);
        await w.step(4);
        expect(a.notes.at(-1), order).toBe('Chọn họ kiếm');
        expect(a.view!.search, order).toBeUndefined();
      }
    }));
});
it('leaves everybody what they are without the switch', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, fist(id, before));
    const [a, b] = await found(w, ':seal', ':sword');
    expect(a.view!.match!.sides.map((s) => s.calling)).toEqual(['fist', 'fist']);
    await warmed(w, a, b);
    for (let i = 0; i < 2; i++) await falls(w, 'b');
    await w.step(3 * HZ);
    expect(w.heroes.get('a')!.journey!.record!.last[0]).not.toHaveProperty('callings');
  }));
