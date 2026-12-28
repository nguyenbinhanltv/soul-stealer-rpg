import { expect, it } from 'vitest';
import type { Reply } from '../../src/world/protocol';
import { key, unpack } from '../../src/world/protocol';
import { Rehearsal } from '../../src/world/rehearsal';
import { distance, places } from '../../src/world/shore';
import { WorldStore } from '../../server/world/store';
import { isolated } from './isolated';

const listen = () => {
  const told: Reply[] = [];
  return { told, tell: (m: Reply) => void told.push(structuredClone(m)) };
};
const events = (told: Reply[]) => told.flatMap((m) => (m.op === 'frame' ? m.events : []));
const press = (r: Rehearsal, seq: number, keys = 0, x = 0, z = 0) =>
  r.handle({ op: 'input', data: { x, z, keys } } as Parameters<Rehearsal['handle']>[0], seq);

it('shows every calling at work on its own dummy, each back in his place', () => {
  const { told, tell } = listen();
  const r = new Rehearsal(['sword', 'fist'], tell);
  const people = [...r.zone.people.values()],
    homes = people.map(({ x, z }) => ({ x, z })),
    hp = people.map((p) => p.hp);
  for (let i = 0; i < 60 * 14; i++) r.advance(1 / 60);
  const seen = events(told);
  // Both strike, both use what only they have, and both blows are seen although one is not the watcher's own.
  expect(seen.some((e) => e.type === 'palm')).toBe(true);
  expect(new Set(seen.filter((e) => 'by' in e && e.by).map((e) => (e as { by: string }).by))).toContain('fist');
  expect(seen.some((e) => e.remote)).toBe(false);
  // Nobody on the stage has earned or set up anything yet.
  for (const m of told) if (m.op === 'frame') for (const row of m.actors) expect(unpack(row).look).toBeUndefined();
  // Nobody is hurt on the stage.
  expect(people.map((p) => p.hp)).toEqual(hp);
  for (let i = 0; i < 60 * 4; i++) {
    r.advance(1 / 60);
    if (people.every((p, n) => distance(p, homes[n]) < 0.6)) return;
  }
  throw Error('Somebody never came home');
});

it('answers one player as the world would and earns him nothing', () => {
  const { told, tell } = listen();
  const r = new Rehearsal(['fist'], tell);
  expect(told[0]).toMatchObject({ op: 'welcome', me: r.me.id });
  let least = r.me.hp;
  for (let i = 0; i < 60 * 40; i++) {
    if (i % 30 === 0) press(r, i, i % 420 === 0 ? key.cast : key.slash);
    r.advance(1 / 60);
    least = Math.min(least, r.me.hp);
  }
  // The dummy does strike here, and he never falls.
  expect(least).toBeLessThan(r.me.max);
  expect(least).toBeGreaterThan(0);
  const seen = events(told);
  expect(seen.some((e) => e.type === 'palm')).toBe(true);
  expect([r.hero.xp, r.hero.ash, r.hero.quests, r.hero.mastery]).toEqual([0, 0, [], { slash: 0, pierce: 0, crush: 0 }]);
  expect(r.zone.settlements).toEqual([]);
  // Held to the yard, however long he runs.
  for (let i = 0; i < 60 * 12; i++) {
    press(r, 9000 + i, 0, 1, 0);
    r.advance(1 / 60);
  }
  expect(distance(r.me, places.dummy)).toBeLessThan(9.01);
});

it('offers callings only where the flag is on', () => {
  const store = (modes: string) => new WorldStore('postgresql://nobody@127.0.0.1:1/none', () => {}, modes);
  expect(store('').callings).toEqual([]);
  expect(store('realm,story').callings).toEqual([]);
  expect(store('all').callings).toEqual(['sword', 'fist', 'seal']);
});

it.skipIf(!process.env.WORLD_TEST_DB)('saves the calling somebody chose, and nothing for who was never asked', () =>
  isolated(async (current, reopen) => {
    const db = current();
    const sword = await db.create('Kiếm'),
      chosen = await db.create('Kiếm Hai', '', 'sword'),
      fist = await db.create('Quyền', '', 'fist');
    const read = async (token: string) => (await current().lookup(token)).hero!;
    expect(await read(sword)).not.toHaveProperty('calling');
    // He was asked: his next change is no longer the free one of those who came before the choice.
    expect((await read(chosen)).calling).toBe('sword');
    expect(await read(fist)).toMatchObject({ calling: 'fist', worn: 'fist' });
    await reopen();
    expect(await read(fist)).toMatchObject({ calling: 'fist', worn: 'fist' });
  }),
);
