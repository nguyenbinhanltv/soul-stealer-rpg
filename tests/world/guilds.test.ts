import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { social, blocked, guildName, helped, projectGoal } from '../../src/world/community';
import { add, lot } from '../../src/world/workshop';
import type { Banner } from '../../src/world/versus';
import { Hall, newHall, type HallRequest } from '../../server/world/hall';
import { Parties } from '../../server/world/party';
import { isolated } from './isolated';
import { origin } from '../../src/world/shore';
function setup(ids = ['a', 'b', 'c', 'd']) {
  const data = newHall(),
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
  const order = (id: string, cmd: string) =>
    new Hall(data, people, { id, key: 'k', cmd, dock: ids, near: ids, version: 0 }, now);
  const act = (id: string, cmd: string) => order(id, cmd).perform();
  /** The words other players receive with a change to their hero. */
  const told = (id: string, cmd: string) => {
    const tx = order(id, cmd);
    tx.perform();
    return Object.fromEntries(tx.words);
  };
  const friends = (id: string) => social(people.get(id)!.hero)!;
  const create = () => {
    act('a', 'guild:create:0:Vân Đài');
    act('a', 'guild:invite:b');
    act('b', 'guild:join:' + data.guilds[0].id);
    return data.guilds[0];
  };
  return {
    people,
    act,
    told,
    friends,
    view: (id: string) => order(id, 'read').view(),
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
it('takes a 24th member and nobody after that', () => {
  const ids = Array.from({ length: 27 }, (_, i) => 'k' + i),
    { act, data } = setup(ids);
  act('k0', 'guild:create:0:Vân Đài');
  const g = data.guilds[0];
  act('k25', 'guild:apply:' + g.id);
  act('k0', 'guild:invite:k26');
  for (const id of ids.slice(1, 24)) {
    act(id, 'guild:apply:' + g.id);
    act('k0', 'guild:accept:' + id);
  }
  expect(g.members).toHaveLength(24);
  expect(() => act('k24', 'guild:apply:' + g.id)).toThrow('đầy');
  expect(() => act('k0', 'guild:accept:k25')).toThrow('24');
  expect(() => act('k26', 'guild:join:' + g.id)).toThrow('24');
  act('k1', 'guild:leave');
  act('k26', 'guild:join:' + g.id);
  expect(g.members).toHaveLength(24);
});
it('refuses every staff order from a panel opened before a demotion', () => {
  const { act, create } = setup(),
    g = create();
  act('a', 'guild:role:b:2');
  act('b', 'guild:notice:1');
  act('d', 'guild:apply:' + g.id);
  act('a', 'guild:role:b:1');
  for (const cmd of ['notice:2', 'invite:c', 'accept:d', 'deny:d', 'expel:a'])
    expect(() => act('b', 'guild:' + cmd), cmd).toThrow();
  expect(g).toMatchObject({ message: 1, invited: [], requests: [{ id: 'd' }] });
});
it('lets a guild work with closed invitations, but not across a block or a restriction', () => {
  const { act, create, friends } = setup(),
    g = create();
  act('a', 'guild:invite:c');
  act('a', 'safe:quiet');
  act('d', 'safe:quiet');
  expect(() => act('a', 'guild:invite:d')).toThrow();
  act('c', 'guild:join:' + g.id);
  act('d', 'guild:apply:' + g.id);
  friends('d').restricted = Infinity;
  expect(() => act('a', 'guild:accept:d')).toThrow('Không thể liên hệ');
  delete friends('d').restricted;
  act('a', 'guild:accept:d');
  expect(g.members).toHaveLength(4);
  act('d', 'guild:leave');
  act('a', 'safe:block:d');
  expect(() => act('d', 'guild:apply:' + g.id)).toThrow('Chưa thể liên hệ');
});
it('keeps who came and went in the history through hundreds of gifts', () => {
  const { act, create, friends, advance } = setup(),
    g = create();
  g.stage = 2;
  act('a', 'guild:invite:c');
  act('c', 'guild:join:' + g.id);
  act('c', 'guild:leave');
  for (const id of ['a', 'b']) friends(id).lamps = 40;
  for (let i = 0; i < 40; i++) for (const id of ['a', 'b']) expect(act(id, 'guild:give:light')).toContain('góp 1 điểm');
  const lines = () => g.log.map((l) => l.slice(13));
  expect(lines().slice(0, 2)).toEqual(['b góp 40 điểm', 'a góp 40 điểm']);
  for (let i = 0; i < 50; i++) {
    advance(1);
    g.points = 0;
    friends('a').lamps = 1;
    act('a', 'guild:give:light');
  }
  expect(g.log).toHaveLength(36);
  expect(g.log[0]).toContain('a góp 1 điểm');
  expect(lines()).toEqual(expect.arrayContaining(['c gia nhập', 'c rời bang', 'a lập bang Vân Đài']));
});
it('lets two members finish all three works and shows each finished one on both heroes', () => {
  const { act, create, friends, people } = setup(),
    g = create(),
    bench = people.get('b')!.hero.journey!.bench!;
  add(bench, 'blank', 5, false);
  expect(() => act('b', 'guild:give:blank')).toThrow('phôi khóa');
  add(bench, 'blank', 30, true);
  friends('a').lamps = 200;
  expect(friends('b').guild).toMatchObject({ crest: 0, stage: 0 });
  for (let stage = 0; stage < 3; stage++) {
    const light = projectGoal(stage) - 30;
    for (let i = 0; i < 10; i++) act('b', 'guild:give:blank');
    for (let i = 0; i < light; i++) act('a', 'guild:give:light');
    // The first work is done by b's ten blanks alone.
    expect(g.stage).toBe(stage + 1);
    for (const id of ['a', 'b']) expect(friends(id).guild).toMatchObject({ id: g.id, crest: 0, stage: stage + 1 });
  }
  expect(lot(bench, 'blank')).toEqual({ free: 5, bound: 0 });
  expect(friends('a').lamps).toBe(200 - 30 - 60);
  expect(friends('b').earned).toEqual(['Nhà đèn', 'Cột cờ', 'Bia lưu danh']);
  expect(friends('a').earned).toEqual(['Cột cờ', 'Bia lưu danh']);
  expect(() => act('a', 'guild:give:light')).toThrow();
  expect(friends('a').lamps).toBe(110);
});
it('rewards only help with the work that was finished, also from old books and after leaving', () => {
  const { act, create, friends } = setup(),
    g = create(),
    [a, b] = g.members;
  for (const id of ['a', 'b', 'c']) friends(id).lamps = 400;
  const give = (id: string, n: number) => {
    while (n--) act(id, 'guild:give:light');
  };
  // Saved before help was counted for each work: a long total, no share in the present work, one gift already given.
  Object.assign(b, { points: 25 });
  Object.assign(g, { stage: 1, points: 0 });
  friends('b').earned = ['Nhà đèn'];
  give('a', 60);
  expect(friends('a').earned).toEqual(['Cột cờ']);
  expect(friends('b').earned).toEqual(['Nhà đèn']);
  expect(a).toMatchObject({ points: 60 });
  expect([a.work, b.work]).toEqual([0, 0]);
  Object.assign(g, { stage: 0, points: 0 });
  give('b', 5);
  act('b', 'guild:leave');
  expect(friends('b').guild).toBeUndefined();
  act('a', 'guild:invite:b');
  act('b', 'guild:join:' + g.id);
  give('a', 25);
  expect(g.stage).toBe(1);
  expect(friends('b').earned).toEqual(['Nhà đèn']);
  expect(friends('b').guild).toMatchObject({ rank: 0, stage: 1 });
  act('a', 'guild:invite:c');
  act('c', 'guild:join:' + g.id);
  expect(friends('c').guild).toMatchObject({ crest: 0, stage: 1 });
  give('b', 1);
  give('a', 59);
  expect(friends('b').earned).toEqual(['Nhà đèn', 'Cột cờ']);
  expect(friends('a').earned).toEqual(['Cột cờ', 'Nhà đèn']);
  expect(friends('c').earned).toEqual([]);
});
it('counts the whole total of an old book as help with its first work', () => {
  const { act, create, friends } = setup(),
    g = create(),
    [a, b] = g.members;
  friends('a').lamps = 10;
  // Saved before help was counted for each work, with twenty of thirty points given.
  Object.assign(g, { points: 20 });
  Object.assign(a, { points: 5 });
  Object.assign(b, { points: 15 });
  act('a', 'guild:give:light');
  expect(a).toMatchObject({ points: 6, work: 6 });
  for (let i = 0; i < 9; i++) act('a', 'guild:give:light');
  expect(g).toMatchObject({ stage: 1, points: 0 });
  expect([friends('a').earned, friends('b').earned]).toEqual([['Nhà đèn'], ['Nhà đèn']]);
  // The same total says nothing about the second work.
  expect([helped(g, a), helped(g, b)]).toEqual([0, 0]);
});
it('keeps a reward that was earned in a later work of an old book', () => {
  const { act, create, friends } = setup(),
    g = create(),
    [a, b] = g.members;
  friends('a').lamps = 70;
  Object.assign(g, { stage: 1, points: 59 });
  Object.assign(b, { points: 59 });
  expect([helped(g, a), helped(g, b)]).toEqual([0, 59]);
  act('a', 'guild:give:light');
  expect([friends('a').earned, friends('b').earned]).toEqual([['Cột cờ'], ['Cột cờ']]);
  // From here on only the present work counts.
  for (let i = 0; i < 60; i++) act('a', 'guild:give:light');
  expect([helped(g, a), helped(g, b)]).toEqual([60, 0]);
});
it('writes two lines for two members of one name', () => {
  const { act, create, friends } = setup(),
    g = create();
  for (const m of g.members) m.name = 'An';
  for (const id of ['a', 'b']) friends(id).lamps = 9;
  for (const id of ['a', 'b', 'a', 'b', 'a']) act(id, 'guild:give:light');
  expect(g.log.filter((l) => l.includes('góp')).map((l) => l.split(' · ')[1])).toEqual(['An góp 3 điểm', 'An góp 2 điểm']);
});
it('counts what the last gift had left over as help with the next work', () => {
  const { act, create, friends, people } = setup(),
    g = create();
  g.points = 29;
  add(people.get('b')!.hero.journey!.bench!, 'blank', 1, true);
  act('b', 'guild:give:blank');
  expect(g).toMatchObject({ stage: 1, points: 2 });
  expect(g.members[1].work).toBe(2);
  g.points = 59;
  friends('a').lamps = 1;
  act('a', 'guild:give:light');
  expect(friends('b').earned).toEqual(['Nhà đèn', 'Cột cờ']);
});
it('tells every member that the guild will close, will not close and has closed, even with every feature off', () => {
  const { act, told, create, friends, people, advance } = setup(),
    g = create();
  expect(told('a', 'guild:close:' + g.id).b).toBe('Bang Vân Đài sẽ giải tán sau 72 giờ');
  expect(friends('b').guild?.closing).toBe(g.closing);
  expect(told('a', 'guild:cancel').b).toBe('Bang Vân Đài không giải tán nữa');
  expect(friends('b').guild?.closing).toBeUndefined();
  act('a', 'guild:close:' + g.id);
  for (const { hero } of people.values()) unlock(hero, [], 0);
  advance(3);
  expect(told('', 'sweep').b).toContain('Bang Vân Đài đã giải tán');
  expect(friends('b').guild).toBeUndefined();
});
it('leaves a line in both guilds when an appointment comes to nothing', () => {
  const { act, told, people, data, advance } = setup();
  act('a', 'guild:create:0:Vân Đài');
  act('b', 'guild:create:1:Bến Cổ');
  const [g, k] = data.guilds;
  const book = (over: Partial<Banner>) => {
    const w: Banner = {
      id: randomUUID(),
      at: 60000,
      guilds: [g.id, k.id],
      names: [g.name, k.name],
      squads: [[], []],
      confirmed: true,
      ...over,
    };
    data.wars = [w];
    for (const id of w.squads.flat()) people.get(id)!.hero.journey!.record!.banner = w;
  };
  const signed: Banner['squads'] = [
    ['a', 'c'],
    ['b', 'd'],
  ];
  const minute = 1 / 1440;
  book({ confirmed: false });
  advance(2 * minute);
  act('', 'sweep');
  for (const x of [g, k]) expect(x.log[0]).toContain('Giữ đèn · Vân Đài – Bến Cổ · Chưa nhận lời · Đã hủy');
  book({ squads: [['a'], ['b']] });
  act('', 'sweep');
  expect(data.wars).toHaveLength(1);
  advance(14 * minute);
  expect(told('', 'sweep')).toEqual({
    a: 'Lịch giữ đèn đã hủy · Không đủ người',
    b: 'Lịch giữ đèn đã hủy · Không đủ người',
  });
  expect(k.log[0]).toContain('Không đủ người · Đã hủy');
  // All four came, but their region stopped before a result.
  book({ squads: signed });
  act('', 'sweep');
  expect(g.log[0]).toContain('Không có kết quả · Đã hủy');
  expect(people.get('d')!.hero.journey!.record!.banner).toBeUndefined();
  for (let i = 0; i < 40; i++) {
    book({ confirmed: false });
    act('', 'sweep');
  }
  expect(k.log).toHaveLength(36);
  expect(k.log.at(-1)).toContain('b lập bang Bến Cổ');
});
it('keeps chiefs and signed members in their guild while a war is booked, and says how to get out', () => {
  const { act, data, friends, people, advance } = setup(['a', 'b', 'c', 'd', 'e']);
  act('a', 'guild:create:0:Vân Đài');
  act('d', 'guild:create:1:Bến Cổ');
  const [g, k] = data.guilds;
  for (const [chief, id] of ['ab', 'ac', 'de']) {
    act(chief, 'guild:invite:' + id);
    act(id, 'guild:join:' + data.guilds.find((x) => x.owner === chief)!.id);
  }
  act('a', 'guild:role:b:2');
  // Handing over began before the war was booked. The answer has to wait as well.
  advance(3);
  act('a', 'guild:offer:b');
  act('a', 'war:invite:' + k.id + ':60');
  const war = data.wars![0];
  act('d', 'war:accept:' + war.id);
  for (const id of ['a', 'b', 'd', 'e']) act(id, 'war:sign:' + war.id);
  const state = () => JSON.stringify([data, [...people.values()].map((p) => p.hero)]);
  const refuse = (orders: string[][], reason: string) => {
    for (const [id, cmd] of orders) {
      const before = state();
      expect(() => act(id, 'guild:' + cmd), id + ' ' + cmd).toThrow(reason);
      expect(state(), id + ' ' + cmd).toBe(before);
    }
  };
  const staying = [
    ['b', 'leave'],
    ['e', 'leave'],
    ['a', 'expel:b'],
    ['b', 'agree'],
    ['d', 'offer:e'],
    ['a', 'close:' + g.id],
    ['d', 'close:' + k.id],
  ];
  refuse(staying, 'Rút hoặc hủy lịch giữ đèn trước');
  // Nobody can withdraw or cancel once the hour has come.
  const minute = 1 / 1440;
  advance(60 * minute);
  expect(() => act('b', 'war:withdraw:' + war.id)).toThrow();
  expect(() => act('a', 'war:cancel:' + war.id)).toThrow();
  refuse(staying, 'Đợi trận giữ đèn khép lại');
  // Who did not sign is free, and so is everybody after the end.
  act('c', 'guild:leave');
  expect(friends('c').guild).toBeUndefined();
  advance(14 * minute);
  act('', 'sweep');
  act('b', 'guild:agree');
  act('a', 'guild:leave');
  expect(g).toMatchObject({ owner: 'b', members: [{ id: 'b' }] });
  act('d', 'guild:close:' + k.id);
  // Before the hour, withdrawing is enough.
  delete k.closing;
  act('b', 'war:invite:' + k.id + ':5');
  act('d', 'war:accept:' + data.wars![0].id);
  act('e', 'war:sign:' + data.wars![0].id);
  refuse([['e', 'leave']], 'Rút hoặc hủy');
  act('e', 'war:withdraw:' + data.wars![0].id);
  act('e', 'guild:leave');
  act('b', 'war:cancel:' + data.wars![0].id);
  act('b', 'guild:close:' + g.id);
});
it('stops the seventh invitation in a minute and the sixth report in an hour', () => {
  const { act, data, advance } = setup(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  act('a', 'guild:create:0:Vân Đài');
  for (const id of ['b', 'c', 'd', 'e', 'f', 'g']) act('a', 'guild:invite:' + id);
  expect(() => act('a', 'guild:invite:h')).toThrow('sáu lời mời');
  for (const id of ['b', 'c', 'd', 'e', 'f']) act('a', 'safe:report:' + id + ':0');
  expect(() => act('a', 'safe:report:g:0')).toThrow('năm phiếu');
  expect(data.cases).toHaveLength(5);
  advance(1 / 1440);
  act('a', 'guild:invite:h');
  expect(() => act('a', 'safe:report:g:0')).toThrow('năm phiếu');
  advance(1 / 24);
  act('a', 'safe:report:g:0');
});
it('hides the signals of a muted party member until they are heard again', () => {
  const { people, act } = setup(),
    heard: string[] = [],
    p = new Parties();
  for (const [id, peer] of people)
    p.add(id, {
      info: () => ({ id, name: id, ...origin, area: 'shore', hp: 120, max: 120, goal: '' }),
      send: (m) => m.op === 'team' && m.ping && heard.push(id + ' ' + m.ping.text),
      safety: () => social(peer.hero),
    });
  p.action('a', 'invite-b');
  p.action('b', 'accept');
  const clock = vi.spyOn(Date, 'now');
  try {
    let t = 1e12;
    const ping = () => {
      clock.mockReturnValue((t += 1000));
      heard.length = 0;
      p.action('a', 'Nguy hiểm');
      return heard;
    };
    expect(ping()).toEqual(['a a · Nguy hiểm', 'b a · Nguy hiểm']);
    act('b', 'safe:mute:a');
    expect(ping()).toEqual(['a a · Nguy hiểm']);
    act('b', 'safe:unmute:a');
    expect(ping()).toHaveLength(2);
  } finally {
    clock.mockRestore();
  }
});
it('keeps a restriction within reach of support and out of the hands of anybody involved', () => {
  const { act, data, friends, view, people, advance } = setup();
  const staff = process.env.WORLD_SUPPORT_IDS;
  process.env.WORLD_SUPPORT_IDS = 'a,b,c';
  try {
    act('b', 'safe:report:a:1:3f2a9c01');
    act('c', 'safe:report:d:0');
    act('b', 'safe:report:d:2');
    const [own, first, second] = data.cases.map((c) => c.id);
    // Neither the one reported nor the one who reported.
    for (const id of ['a', 'b'])
      for (const op of ['resolve', 'restrict', 'restore'])
        expect(() => act(id, 'safe:' + op + ':' + own)).toThrow('người khác');
    expect(view('a').cases!.map((c) => c.id)).toEqual([first, second]);
    const shown = view('c').cases!;
    expect(shown[0]).toMatchObject({ id: own, ref: '3f2a9c01' });
    expect(shown[0].from).toMatch(/^[0-9a-f]{6}$/);
    expect(shown[2].from).toBe(shown[0].from);
    expect(shown[1].from).toBe('c');
    people.get('a')!.recent = false;
    expect(() => act('a', 'safe:restrict:' + first)).toThrow('phiên mới');
    people.get('a')!.recent = true;

    act('a', 'safe:restrict:' + first);
    expect(friends('d').restricted).toBe(86400001);
    expect(() => act('d', 'guild:create:0:Vân Đài')).toThrow('tạm khóa');
    expect(() => act('d', 'market:order')).toThrow();
    expect(data.cases.map((c) => c.held)).toEqual([undefined, 86400001, 86400001]);
    act('a', 'safe:restore:' + first);
    expect(friends('d').restricted).toBeUndefined();
    expect(view('a').cases).toMatchObject([{ id: second }]);
    expect(view('a').cases![0].held).toBeUndefined();
    act('a', 'safe:restrict:' + second);
    act('a', 'safe:resolve:' + second);
    // A new report shows a restriction that outlived its case.
    act('c', 'safe:report:d:0');
    expect(data.cases.at(-1)!.held).toBe(friends('d').restricted);
    advance(2);
    act('d', 'guild:create:0:Vân Đài');
  } finally {
    if (staff === undefined) delete process.env.WORLD_SUPPORT_IDS;
    else process.env.WORLD_SUPPORT_IDS = staff;
  }
});
it.skipIf(!process.env.WORLD_TEST_DB)(
  'serializes two guild approvals, stale permissions and replay across restart',
  () =>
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

it.skipIf(!process.env.WORLD_TEST_DB)(
  'keeps a closed report in the change record, tells the guild in receipts and completes heroes saved before',
  () =>
    isolated(async (current, reopen, admin) => {
      const staff = process.env.WORLD_SUPPORT_IDS;
      try {
        const [a, b, c] = await Promise.all(
          ['Nguyệt', 'Đông', 'Phong'].map(async (name) => {
            const token = await current().create(name),
              { id } = await current().lookup(token),
              device = randomUUID();
            await current().command(id, 'link', 'link', 0, (h) => {
              h.linked = true;
              h.quests.push('lake');
              return '';
            });
            await admin.query("insert into world_identity(issuer,subject,owner) values('test',$1,$2)", [id, id]);
            await admin.query("insert into world_device(id,owner,label,session_hash) values($1,$2,'Fixture',$3)", [
              device,
              id,
              randomUUID(),
            ]);
            const read = async () => (await current().lookup(token)).hero;
            const call = async (cmd: string, near: string[] = []) =>
              current().hall({ id, cmd, version: (await read()).version, key: randomUUID(), dock: [id], near, device });
            return { id, read, call };
          }),
        );
        process.env.WORLD_SUPPORT_IDS = [a.id, c.id].join(',');
        await b.call('safe:report:' + c.id + ':1:3f2a9c01', [c.id]);
        const { id: ticket } = (await a.call('read')).view!.cases![0];
        await expect(c.call('safe:resolve:' + ticket)).rejects.toThrow('người khác');
        const { rows: held } = await a.call('safe:restrict:' + ticket);
        expect(held.find((r) => r.id === c.id)?.message).toContain('tạm khóa 24 giờ');
        expect((await c.read()).journey!.friends!.restricted).toBeGreaterThan(Date.now());
        await reopen();
        await a.call('safe:restore:' + ticket);
        expect((await c.read()).journey!.friends!.restricted).toBeUndefined();
        const log = await admin.query(
          "select actor,op,changes->'closed' closed from world_hall_log where changes?'closed'",
        );
        expect(log.rows).toHaveLength(1);
        expect(log.rows[0]).toMatchObject({
          actor: a.id,
          op: 'safe:restore:' + ticket,
          closed: { id: ticket, from: b.id, target: { id: c.id }, reason: 1, ref: '3f2a9c01' },
        });

        const g = (await a.call('guild:create:2:Miên Sơn')).view!.guild!;
        await b.call('guild:apply:' + g.id);
        await a.call('guild:accept:' + b.id);
        const { rows } = await a.call('guild:close:' + g.id);
        expect(rows.find((r) => r.id === b.id)?.message).toBe('Bang Miên Sơn sẽ giải tán sau 72 giờ');
        for (const field of ['crest', 'stage', 'closing'])
          await admin.query('update world_character set hero=hero#-$1', [['journey', 'friends', 'guild', field]]);
        await admin.query("update world_hall set state=jsonb_set(state,'{guilds,0,stage}','2')");
        const { version } = await b.read();
        await reopen();
        const hero = await b.read();
        expect(hero.version).toBe(version);
        expect(hero.journey!.friends!.guild).toMatchObject({ id: g.id, rank: 0, crest: 2, stage: 2 });
        expect(hero.journey!.friends!.guild!.closing).toBeGreaterThan(Date.now());
        // The version before finishes a work and calls the end off without telling the heroes.
        await admin.query("update world_hall set state=jsonb_set(state,'{guilds,0,stage}','3')#-'{guilds,0,closing}'");
        await reopen();
        const { guild: seen } = (await b.read()).journey!.friends!;
        expect(seen).toMatchObject({ id: g.id, rank: 0, stage: 3 });
        expect(seen).not.toHaveProperty('closing');
        expect((await c.read()).journey!.friends!.guild).toBeUndefined();
      } finally {
        if (staff === undefined) delete process.env.WORLD_SUPPORT_IDS;
        else process.env.WORLD_SUPPORT_IDS = staff;
      }
    }),
);
it('keeps who came and went in the book, however often a notice or a rank changes', () => {
  const { act, create } = setup(),
    g = create();
  const first = [...g.log];
  for (let i = 0; i < 60; i++) {
    act('a', 'guild:notice:' + (1 + (i % 2)));
    act('a', 'guild:role:b:' + (i % 2));
  }
  expect(g.log).toHaveLength(36);
  for (const line of first.filter((l) => /lập bang|gia nhập/.test(l))) expect(g.log).toContain(line);
  expect(() => act('a', 'guild:notice:' + g.message)).toThrow('đang treo');
});
it('shows support the oldest reports first and how many more wait', () => {
  const { act, data, view } = setup();
  const staff = process.env.WORLD_SUPPORT_IDS;
  process.env.WORLD_SUPPORT_IDS = 'c';
  try {
    act('b', 'safe:report:a:1');
    const [first] = data.cases;
    for (let i = 0; i < 50; i++) data.cases.push({ ...structuredClone(first), id: randomUUID() });
    const v = view('c');
    expect([v.cases!.length, v.cases![0].id, v.later]).toEqual([40, first.id, 11]);
    expect([view('b').cases, view('b').later]).toEqual([undefined, undefined]);
  } finally {
    if (staff === undefined) delete process.env.WORLD_SUPPORT_IDS;
    else process.env.WORLD_SUPPORT_IDS = staff;
  }
});
