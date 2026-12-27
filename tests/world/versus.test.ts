import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { HZ, key, neutral, type Frame } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';
import type { Fighter } from '../../src/world/hits';
import { battleReceipt, ringCenter, type Banner, type Match } from '../../src/world/versus';
import { Versus } from '../../server/world/versus';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { isolated } from './isolated';
const ids = ['a', 'b', 'c', 'd'];
const hero = (id: string) => {
  const h = freshHero(id);
  h.linked = true;
  unlock(h, [...features], 0);
  return h;
};
const banner = (): Banner => ({
  id: randomUUID(),
  at: Date.now() - 5000,
  confirmed: true,
  names: ['A', 'B'],
  guilds: ['a', 'b'],
  squads: [
    ['a', 'b'],
    ['c', 'd'],
  ],
});
const spar = (w?: Banner) =>
  new Spar(
    randomUUID(),
    ids.slice(0, w ? 4 : 2).map((id) => ({ id, name: id, auto: false, session: true, blade: 'slash' })),
    0,
    w,
  );
const advance = (r: Spar, t: number) => {
  while (r.z.t < t && !r.aborted && !r.result) r.step();
};
const fight = () => {
  const z = new Zone('lake', 'duel');
  const seats = new Map(
    ids.map((id) => {
      const p = z.join(id, hero(id), ringCenter);
      p.session = true;
      return [id, { p, parked: undefined as Fighter | undefined, interest: new Interest(), frozen: '' }];
    }),
  );
  const vs = new Versus(z, seats, () => {});
  const act = (id: string, cmd: string, party: string[] = []) => vs.action(id, 'vs:' + cmd, party);
  const tick = (n = 1) => {
    while (n--) {
      z.t++;
      vs.step();
    }
  };
  return { z, seats, vs, act, tick };
};
it('requires mutual intent, isolates spectators and restores the actual player on cancellation or disable', () => {
  const { z, seats, vs, act, tick } = fight();
  const a = seats.get('a')!.p;
  a.hp = 73;
  expect(() => act('b', 'accept:crush:a')).toThrow();
  expect(() => act('a', 'invite:slash:b', ['a', 'b'])).toThrow();
  act('a', 'invite:slash:b');
  expect(z.people.size).toBe(4);
  act('b', 'accept:crush:a');
  expect(z.people.size).toBe(2);
  expect(z.spectators.size).toBe(2);
  expect(vs.zone('a')!.people.size).toBe(2);
  expect(vs.zone('a')!.people.get('a')!.hp).toBe(300);
  tick(12);
  act('a', 'leave');
  expect(seats.get('a')!.p).toBe(a);
  expect(a.hp).toBe(73);
  expect(z.settlements).toHaveLength(0);
  for (const id of ['a', 'b']) {
    Object.assign(seats.get(id)!.p, ringCenter);
    act(id, 'open:slash');
  }
  tick(5 * HZ);
  const p = seats.get('a')!.p;
  p.lastInput = z.t;
  p.input.keys = key.cast;
  tick(40);
  expect(p.warn).toBe(z.t + 1);
  a.hero.journey!.active = false;
  tick();
  expect(p.hp).toBe(300);
  expect(z.people.size).toBe(4);
  expect(z.spectators.size).toBe(0);
  expect(z.settlements).toHaveLength(0);
});
it('resolves parries, evasion and the boundary before damage, with no PvE grants', () => {
  for (const defend of [key.slash, key.dash, 0, -1]) {
    const r = spar(),
      a = r.z.people.get('a')!,
      b = r.z.people.get('b')!;
    advance(r, r.begins);
    a.input.keys = key.cast;
    a.lastInput = r.z.t;
    r.step();
    const hit = a.warn;
    advance(r, hit - 1);
    b.lastInput = r.z.t;
    b.input = { ...neutral(), keys: Math.max(0, defend) };
    if (defend < 0) b.x = ringCenter.x + 12.01;
    r.step();
    expect(b.hp).toBe(defend === 0 ? 278 : 300);
    expect(r.z.settlements).toHaveLength(0);
    if (defend === -1) expect(r.result?.forfeited).toBe('b');
  }
});
it('allows reconnect, ends a prolonged absence exactly once and issues no medals', () => {
  const { z, seats, act, tick } = fight();
  act('a', 'open:slash');
  act('b', 'open:pierce');
  tick(6 * HZ);
  const p = seats.get('b')!.p;
  p.session = false;
  tick(12 * HZ);
  p.session = true;
  tick();
  expect(z.settlements).toHaveLength(0);
  p.session = false;
  tick(31 * HZ);
  expect(z.settlements).toHaveLength(1);
  const m = z.settlements[0].match!;
  expect(m.forfeited).toBe('b');
  const h = hero('a');
  battleReceipt(h, 'a', m, 123);
  expect(h.journey?.record?.medals).toBe(0);
  expect(h.xp).toBe(0);
});
it('counts uncontested lights once per ten seconds, then uses one central light for a tied match', () => {
  const r = spar(banner());
  advance(r, r.begins);
  const a = r.z.people.get('a')!,
    c = r.z.people.get('c')!;
  Object.assign(a, r.view('a').lights[0]);
  Object.assign(c, r.view('c').lights[1]);
  advance(r, r.begins + 10 * HZ);
  expect(r.score).toEqual([1, 1]);
  Object.assign(c, { x: a.x, z: a.z });
  advance(r, r.end);
  expect(r.extra).toBe(true);
  expect(r.view('a').lights).toHaveLength(1);
  Object.assign(a, r.center);
  advance(r, r.end);
  expect(r.result?.winner).toBe(0);
  expect(r.score).toEqual([7, 1]);
  expect(r.result?.duration).toBe(660);
});
it('gives a conceded war to the side that stayed, and the medal to everyone but the one who left', () => {
  const early = spar(banner());
  early.retire('c');
  expect(early.aborted).toBe(true);
  const r = spar(banner());
  advance(r, r.begins + 60);
  r.score[0] = 40;
  r.score[1] = 10;
  r.retire('c');
  expect(r.aborted).toBe(false);
  expect(r.result).toMatchObject({ winner: 0, forfeited: 'c', score: [40, 10] });
  const medals = ids.map((id) => {
    const h = hero(id);
    const text = battleReceipt(h, id, r.result!, 1000);
    return [h.journey!.record!.medals, h.journey!.record!.count, text.split(' · ')[1]];
  });
  expect(medals).toEqual([
    [1, 1, 'Thắng'],
    [1, 1, 'Thắng'],
    [0, 0, 'Rút lui'],
    [1, 1, 'Thua'],
  ]);
});
it('treats blocking an opponent in the middle of a match as leaving it', () => {
  const { z, seats, act, tick } = fight();
  act('a', 'open:slash');
  act('b', 'open:pierce');
  tick(6 * HZ);
  seats.get('b')!.parked!.hero.journey!.friends!.blocks.push({ id: 'a', name: 'a' });
  tick();
  expect(z.settlements).toHaveLength(1);
  expect(z.settlements[0].match).toMatchObject({ members: [{ id: 'b' }, { id: 'a' }], winner: 1, forfeited: 'b' });
});
it('lands blows on a war fighter who stands at the edge of the field', () => {
  const r = spar(banner()),
    [a, b, c] = ids.map((id) => r.z.people.get(id)!);
  advance(r, r.begins);
  const spots = [];
  for (let k = 0; k < 24; k++) {
    // Walk out in a different direction each time, then stay where the edge holds.
    const angle = (k * Math.PI) / 12;
    for (let n = 0; n < 240; n++) {
      Object.assign(b, {
        hp: 300,
        dead: 0,
        input: { ...neutral(), x: Math.sin(angle), z: Math.cos(angle) },
        lastInput: r.z.t,
      });
      r.step();
    }
    const d = Math.hypot(r.center.x - b.x, r.center.z - b.z);
    Object.assign(a, { x: 2 * r.center.x - b.x, z: 2 * r.center.z - b.z });
    Object.assign(c, { x: b.x + ((r.center.x - b.x) * 2) / d, z: b.z + ((r.center.z - b.z) * 2) / d, cast: 0, until: 0 });
    Object.assign(c, { input: { ...neutral(), keys: key.cast }, lastInput: r.z.t });
    r.step();
    const hit = c.warn;
    expect(hit).toBeGreaterThan(r.z.t);
    advance(r, hit);
    spots.push(b.hp);
  }
  expect(spots).toEqual(Array(24).fill(278));
});
it('counts a clean win over somebody who fought back, and voids one over somebody who never moved', () => {
  for (const active of [true, false]) {
    const r = spar(),
      a = r.z.people.get('a')!,
      b = r.z.people.get('b')!;
    advance(r, r.begins);
    if (active) {
      Object.assign(b, { input: { ...neutral(), keys: key.cast }, lastInput: r.z.t });
      r.step();
      advance(r, b.warn - 5);
      Object.assign(a, { input: { ...neutral(), keys: key.slash }, lastInput: r.z.t });
      advance(r, r.z.t + 30);
      expect(a.hp).toBe(300);
    }
    b.hp = 22;
    Object.assign(a, { input: { ...neutral(), keys: key.cast }, lastInput: r.z.t, until: 0 });
    r.step();
    advance(r, a.warn);
    expect(b.hp).toBe(0);
    expect(r.aborted).toBe(!active);
    expect(r.result?.winner).toBe(active ? 0 : undefined);
  }
});
it('lets somebody who closed invitations still use their own, and drops one after a block', () => {
  for (const flags of [false, true]) {
    const { seats, vs, act } = fight();
    seats.get('a')!.p.hero.journey!.friends!.quiet = true;
    expect(() => act('b', 'invite:slash:a')).toThrow('Không thể giao đấu');
    act('a', flags ? 'open:slash' : 'invite:slash:b');
    act('b', flags ? 'open:pierce' : 'accept:crush:a');
    expect(vs.playing('a') && vs.playing('b')).toBe(true);
  }
  const { seats, vs, act, tick } = fight();
  act('a', 'invite:slash:b');
  seats.get('b')!.p.hero.journey!.friends!.blocks.push({ id: 'a', name: 'a' });
  tick();
  expect(vs.view('b', {} as Frame).challenge?.from).toBeUndefined();
  act('c', 'invite:slash:b');
  expect(vs.view('b', {} as Frame).challenge?.from?.id).toBe('c');
  expect(() => act('c', 'invite:slash:d', ['c', 'd'])).toThrow('Cùng tổ');
});
it('gives a war medal once a day for the same rivals and none when no lamp was held', () => {
  const h = hero('a'),
    day = 86400000;
  const war = (score: [number, number]): Match => ({
    id: randomUUID(),
    war: true,
    members: ids.map((id) => ({ id, name: id })),
    winner: score[0] === score[1] ? null : 0,
    score,
    objectives: score,
    duration: 600,
  });
  const medals = (m: Match, now: number) => {
    battleReceipt(h, 'a', m, now);
    return h.journey!.record!.medals;
  };
  expect(medals(war([0, 0]), day)).toBe(0);
  expect(medals(war([3, 1]), day + 1)).toBe(1);
  expect(medals(war([3, 1]), day + 3600000)).toBe(1);
  expect(h.journey!.record!.count).toBe(3);
  expect(medals(war([3, 1]), 2 * day + 7200000)).toBe(2);
});
it.skipIf(!process.env.WORLD_TEST_DB)(
  'stores one match and grants one cosmetic credit per pair per day across restarts',
  () =>
    isolated(async (current, reopen, admin) => {
      const players = await Promise.all(
        ['Vân', 'Lâm'].map(async (name) => {
          const token = await current().create(name);
          return { token, name, id: (await current().lookup(token)).id };
        }),
      );
      const match: Match = {
        id: randomUUID(),
        members: players.map(({ name, id }) => ({ name, id })),
        winner: 1,
        war: false,
        score: [200, 270],
        objectives: [0, 0],
        duration: 120,
      };
      const settle = () => current().settle({ grants: {}, match }, 1000);
      await settle();
      await reopen();
      await settle();
      expect((await admin.query('SELECT * FROM world_match')).rows).toHaveLength(1);
      match.id = randomUUID();
      await settle();
      for (const p of players) {
        const h = (await current().lookup(p.token)).hero;
        expect(h.journey!.record).toMatchObject({ medals: 1, count: 2 });
        expect(h.xp).toBe(0);
      }
    }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('locks two signed rosters, refuses young members and counts a flag only once', () =>
  isolated(async (current, reopen, admin) => {
    const party = await Promise.all(
      ['Thành', 'Lam', 'Lan', 'Mộc'].map(async (name) => {
        const token = await current().create(name),
          { id } = await current().lookup(token);
        await current().command(id, 'link', 'link', 0, (h) => {
          h.linked = true;
          h.quests.push('lake');
          return '';
        });
        return { token, id, name };
      }),
    );
    async function call(i: number, cmd: string) {
      const p = party[i];
      return current().hall({
        id: p.id,
        cmd,
        dock: [p.id],
        near: [],
        key: randomUUID(),
        version: (await current().lookup(p.token)).hero.version,
      });
    }
    const [a, b] = await Promise.all([call(0, 'guild:create:0:Mưa Thu'), call(2, 'guild:create:1:Mưa Xuân')]);
    const g = a.view!.guild!.id,
      k = b.view!.guild!.id;
    await call(1, 'guild:apply:' + g);
    await call(3, 'guild:apply:' + k);
    await call(0, 'guild:accept:' + party[1].id);
    await call(2, 'guild:accept:' + party[3].id);
    const w = (await call(0, 'war:invite:' + k + ':5')).view!.war!;
    await call(2, 'war:accept:' + w.id);
    await expect(call(0, 'war:sign:' + w.id)).rejects.toThrow();
    const data = (await admin.query('select state from world_hall')).rows[0].state;
    for (const x of data.guilds) for (const member of x.members) member.since -= 86400000 * 4;
    await admin.query('update world_hall set state=$1', [data]);
    for (let i = 0; i < 4; i++) await call(i, 'war:sign:' + w.id);
    await expect(call(0, 'guild:expel:' + party[1].id)).rejects.toThrow();
    for (const p of party)
      expect((await current().lookup(p.token)).hero.journey?.record?.banner?.squads.flat()).toEqual(party.map((a) => a.id));
    const m: Match = {
      id: w.id,
      war: true,
      guilds: w.guilds,
      score: [1, 4],
      objectives: [1, 4],
      members: party.map(({ id, name }) => ({ id, name })),
      winner: 1,
      duration: 600,
    };
    await current().settle({ grants: {}, match: m }, 40000);
    await reopen();
    await current().settle({ grants: {}, match: m }, 40000);
    const state = (await admin.query('select state from world_hall')).rows[0].state;
    expect(state.guilds.find((g: { id: string }) => g.id === k).flags).toBe(1);
    expect(state.wars).toEqual([]);
    for (const p of party) expect((await current().lookup(p.token)).hero.journey?.record?.banner).toBeUndefined();
  }),
);
