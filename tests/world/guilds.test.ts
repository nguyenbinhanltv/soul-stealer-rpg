import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { social, blocked, guildName } from '../../src/world/community';
import { Hall, newHall, type HallRequest } from '../../server/world/hall';
import { Parties } from '../../server/world/party';
import { isolated } from './isolated';
import { origin } from '../../src/world/shore';
function setup() {
  const ids = ['a', 'b', 'c', 'd'],
    data = newHall(),
    people = new Map(
      ids.map((id) => {
        const h = freshHero(id);
        h.linked = true;
        h.quests.push('lake');
        unlock(h, [...features], 0);
        return [id, { id, hero: h, recent: true }];
      }),
    );
  let now = 1;
  const act = (id: string, cmd: string) =>
    new Hall(data, people, { id, key: 'k', cmd, dock: ids, near: ids, version: 0 }, now).perform();
  const create = () => {
    act('a', 'guild:create:0:Vân Đài');
    act('a', 'guild:invite:b');
    act('b', 'guild:join:' + data.guilds[0].id);
    return data.guilds[0];
  };
  return {
    people,
    act,
    data,
    create,
    advance: (days: number) => {
      now += days * 86400000;
    },
  };
}
it('normalizes Vietnamese, gates authority, requires fresh sessions and preserves earned decorations', () => {
  const { people, act, create, advance, data } = setup();
  expect(guildName('  Vân  Đài '.normalize('NFD'))).toBe('Vân Đài');
  const g = create();
  expect(() => act('c', 'guild:create:1:vân đài')).toThrow();
  expect(() => act('b', 'guild:role:b:2')).toThrow();
  act('a', 'guild:role:b:2');
  const b = people.get('b')!;
  social(b.hero)!.lamps = 30;
  for (let i = 0; i < 30; i++) act('b', 'guild:give:light');
  expect(g.stage).toBe(1);
  act('a', 'guild:offer:b');
  b.recent = false;
  expect(() => act('b', 'guild:agree')).toThrow();
  b.recent = true;
  act('b', 'guild:agree');
  expect(g.owner).toBe('b');
  expect(() => act('a', 'guild:expel:b')).toThrow();
  act('b', 'guild:close:' + g.id);
  advance(2);
  act('', 'sweep');
  expect(data.guilds).toHaveLength(1);
  act('b', 'guild:cancel');
  act('b', 'guild:close:' + g.id);
  advance(3);
  act('', 'sweep');
  expect(data.guilds).toHaveLength(0);
  expect(social(b.hero)?.guild).toBeUndefined();
  expect(social(b.hero)?.earned).toEqual(['Nhà đèn']);
});
it('limits unwanted contact, rejects blocked parties and recovers an absent leader via a seven-day vote', () => {
  const { act, people, data, create, advance } = setup(),
    g = create();
  act('a', 'guild:role:b:2');
  act('a', 'guild:invite:c');
  act('c', 'guild:join:' + g.id);
  expect(() => act('b', 'guild:elect:b')).toThrow();
  advance(31);
  act('b', 'guild:elect:b');
  act('b', 'guild:agree');
  act('c', 'guild:agree');
  advance(7);
  act('', 'sweep');
  expect(g.owner).toBe('b');
  act('d', 'safe:report:a:0');
  expect(data.cases).toHaveLength(1);
  expect(() => act('b', 'safe:resolve:' + data.cases[0].id)).toThrow();
  const p = new Parties();
  for (const [id, peer] of people)
    p.add(id, {
      info: () => ({ id, name: id, ...origin, area: 'shore', hp: 120, max: 120, goal: '' }),
      send: () => {},
      safety: () => social(peer.hero),
    });
  p.action('d', 'invite-a');
  act('a', 'safe:block:d');
  expect(blocked(people.get('a')!.hero, 'a', people.get('d')!.hero, 'd')).toBe(true);
  expect(() => p.action('a', 'accept')).toThrow();
  expect(() => p.action('a', 'invite-d')).toThrow();
  expect(() => act('d', 'guild:invite:a')).toThrow();
});
it.skipIf(!process.env.WORLD_TEST_DB)('serializes two guild approvals, stale permissions and replay across restart', () =>
  isolated(async (current, reopen, admin) => {
    const a = async (name: string) => {
      const token = await current().create(name),
        { id } = await current().lookup(token);
      await current().command(id, 'link', 'link', 0, (h) => {
        h.linked = true;
        h.quests.push('lake');
        return '';
      });
      const read = async () => (await current().lookup(token)).hero;
      const call = async (cmd: string, key: string = randomUUID(), version?: number) => {
        const input: HallRequest = { id, cmd, version: version ?? (await read()).version, key, dock: [id], near: [] };
        return current().hall(input);
      };
      return { id, read, call };
    };
    const [x, y, z] = await Promise.all([a('Nguyệt'), a('Đông'), a('Phong')]);
    const gx = await x.call('guild:create:1:Miên Sơn', 'once');
    const gy = await y.call('guild:create:2:Bến Cổ');
    await z.call('guild:apply:' + gx.view!.guild!.id);
    await z.call('guild:apply:' + gy.view!.guild!.id);
    const out = await Promise.allSettled([x.call('guild:accept:' + z.id), y.call('guild:accept:' + z.id)]);
    expect(out.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await reopen();
    await x.call('guild:create:1:Miên Sơn', 'once', 1);
    await expect(x.call('guild:notice:1', 'once', 1)).rejects.toThrow();
    expect((await z.read()).journey?.friends?.guild).toBeDefined();
    expect((await admin.query('select count(*) n from world_hall_log')).rows[0].n).toBe('5');
  }),
);
