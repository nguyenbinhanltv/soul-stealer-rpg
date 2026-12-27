import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { court, passage, spoils, ticketFor, type Ticket } from '../../src/world/runs';
import { distance, origin, type Point } from '../../src/world/shore';
import { HZ, key, type Frame } from '../../src/world/protocol';
import { Encounter } from '../../server/world/encounter';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { isolated } from './isolated';

function hero() {
  const h = freshHero('An');
  unlock(h, [...features], 0);
  h.quests.push('warden', 'lake', 'kiln');
  return h;
}
const spec = (stage: number, members = ['a']): Ticket => ({
  id: randomUUID(),
  seed: 4,
  v: 1,
  kind: stage < 2 ? 'kiln' : 'palace',
  step: stage < 2 ? stage : stage - 2,
  hard: false,
  members,
  expires: Date.now() + 86400000,
});
function play(stage: number, count = 1) {
  const ids = Array.from({ length: count }, (_, i) => String(i));
  const r = new Encounter(spec(stage, ids), 0),
    z = r.zone;
  const people = ids.map((id, i) => z.join(id, hero(), { x: i - 1, z: 33 }));
  let shields = 0,
    shielded = false;
  for (let t = 0; t < 240 * HZ && !r.won && people.some((p) => !p.dead); t++) {
    const v = r.view();
    if (v.shield && !shielded) shields++;
    shielded = v.shield;
    for (const [i, p] of people.entries()) {
      if (p.dead) continue;
      p.lastInput = z.t;
      const boss = r.enemies.find((e) => e.hp > 0 && v.hint.includes(e.name)) ?? r.enemies.find((e) => e.hp > 0)!;
      let source: Point = boss;
      if (v.shield) {
        const next = v.marks.filter((m) => !m.done);
        if (stage === 0 && next.length) source = next[0];
        else if (next.length) source = next[stage === 1 || stage === 3 ? i % next.length : 0];
        if (v.choice) r.choose(p, 'boat');
      }
      const d = distance(p, source),
        running = d > (source === boss ? 1.8 : 0.45);
      const guard = r.enemies.some((m) => m.warn > z.t && m.warn - z.t <= 6);
      const slash = stage === 2 && v.shield && v.marks[0].done && !running;
      p.input = {
        x: running ? (source.x - p.x) / d : 0,
        z: running ? (source.z - p.z) / d : 0,
        keys: guard || slash ? key.slash : !v.shield && z.t >= p.cast ? key.cast : 0,
      };
    }
    z.step();
  }
  return { r, z, people, shields };
}
for (let i = 0; i < 5; i++)
  it('clears encounter ' + i + ' with starter equipment and real input', () => {
    const { r, z, people, shields } = play(i);
    expect(r.won, JSON.stringify([r.view(), r.enemies.map((m) => m.hp), people.map((p) => [p.x, p.z, p.hp]), z.t])).toBe(
      true,
    );
    expect(r.earned()).toEqual(['0']);
    expect(r.proof()['0'].ticks).toBe(z.t);
    expect(shields).toBe([3, 3, 3, 2, 2][i]);
    // Twenty-four tu vi may not come faster than the best hunting route plus ten percent.
    expect((spoils(false).xp * 3600) / (z.t / HZ + 8)).toBeLessThan(1122);
    if (i <= 1) expect(r.proof()['0'].solved).toBe(true);
    if (i === 4) expect(r.proof()['0'].defended).toBe(true);
    expect(z.settlements).toHaveLength(0);
  });
for (let i = 0; i < 5; i++)
  it('four active players coordinate at ' + i, () => {
    const { r, people } = play(i, 4);
    expect(r.won, JSON.stringify([r.view(), r.enemies.map((m) => m.hp), people.map((p) => p.hp)])).toBe(true);
    expect(r.earned().length).toBe(4);
  });
it('keeps the first vow when the last guardian raises its shield again', () => {
  const { r } = play(4);
  expect(r.ending).toBe('boat');
  const again = new Encounter(spec(4), 0);
  const p = again.zone.join('a', hero(), { x: 0, z: 33 });
  again.choose(p, 'bell');
  expect(again.ending).toBeUndefined();
  r.choose(p, 'bell');
  expect(r.ending).toBe('boat');
});
it('locks scaling and gives personal credit for active participants', () => {
  for (let n = 2; n <= 4; n++) {
    const { r } = play(1, n);
    expect(r.won).toBe(true);
    expect(r.earned().length).toBe(n);
  }
  const r = new Encounter(spec(1, ['a', 'b']), 0);
  const p = r.zone.join('a', hero(), { x: -5, z: 29 });
  r.zone.join('b', hero(), origin);
  r.zone.step();
  p.dead = 1;
  r.zone.t += 50 * HZ;
  expect(r.earned()).toEqual(['a']);
});
function room() {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: 4, saved: null }, (e) => events.push(e));
  const seats = ['a', 'b', 'c'].map((id) => ({
    id,
    hero: hero(),
    receipt: '',
    place: initial(),
    epoch: id,
    connected: true,
  }));
  region.handle({ op: 'join', seats });
  const doAt = (id: string, arg: string, party?: string[]) =>
    region.handle({ op: 'action', id, party, request: { op: 'action', epoch: id, seq: 1, version: 0, id: 'request', arg } });
  return { region, events, doAt };
}
it('isolates two groups, preserves a single return position and requires a ready vote', () => {
  const { region, events, doAt } = room();
  doAt('a', 'run:kiln:0:party:lead:vi', ['a', 'b']);
  doAt('a', 'run:ready');
  expect(region.zone.people.size).toBe(3);
  doAt('b', 'run:ready');
  doAt('c', 'run:kiln:0:solo:lead:vi');
  expect(region.zone.people.size).toBe(0);
  expect(region.rooms.zone('a').people.size).toBe(2);
  expect(region.rooms.zone('c').people.size).toBe(1);
  region.step();
  const db = events.find((e) => e.op === 'persist')!;
  expect(db.op === 'persist' && db.blocking && db.positions.every(([, p]) => distance(p, origin) < 6)).toBe(true);
  region.handle({ op: 'settled' });
  doAt('a', 'path:story:pin:off');
  expect(events.some((e) => e.op === 'command')).toBe(false);
  doAt('a', 'run:leave');
  expect(region.zone.people.size).toBe(1);
  expect(region.rooms.zone('b').people.size).toBe(1);
  region.handle({ op: 'presence', id: 'b', epoch: 'b', connected: false });
  for (let i = 0; i < 31 * HZ; i++) region.step();
  expect(region.zone.people.has('b')).toBe(true);
});
const hour = 3600000;
const passages = (events: RegionEvent[]) =>
  events.flatMap((e) => (e.op === 'persist' ? e.events.flatMap((s) => (s.passage ? [s.passage] : [])) : []));
it('never shortens a companion’s checkpoint to the one of the leader', () => {
  const { region, events, doAt } = room();
  const [a, b] = ['a', 'b'].map((id) => region.zone.people.get(id)!.hero),
    now = Date.now();
  const saved = (left: number): Ticket => ({ ...spec(4), expires: now + left });
  a.journey!.runs!.tickets.palace = saved(hour / 12);
  b.journey!.runs!.tickets.palace = saved(70 * hour);
  doAt('a', 'run:palace:0:party:lead:vi', ['a', 'b']);
  doAt('a', 'run:ready');
  doAt('b', 'run:ready');
  region.step();
  const [entry] = passages(events);
  expect(entry).toMatchObject({ won: false, ticket: { step: 2, expires: now + 70 * hour } });
  passage(b, 'b', entry);
  expect(ticketFor(b, 'palace', now + hour / 10)?.step).toBe(2);
});
it('shows each member their own role, fills a missing one first and refuses nobody over it', () => {
  const { region, doAt } = room();
  const lobby = (id: string) => region.rooms.view(id, {} as Frame).lobby;
  doAt('a', 'run:kiln:0:seek:lead:vi');
  doAt('b', 'run:kiln:0:seek:lead:vi');
  expect(lobby('b')).toMatchObject({
    names: ['An', 'An'],
    roles: ['lead', 'lead'],
    mine: 1,
  });
  doAt('b', 'run:role:cover');
  doAt('c', 'run:kiln:0:seek:blade:vi');
  expect(lobby('c')?.roles).toEqual(['lead', 'cover', 'blade']);
  doAt('b', 'run:leave');
  expect(lobby('c')?.roles).toEqual(['lead', 'blade']);
  doAt('a', 'run:seal');
  doAt('a', 'run:ready');
  doAt('c', 'run:ready');
  expect(region.rooms.view('a', {} as Frame).run?.role).toBe('lead');
  expect(region.rooms.view('c', {} as Frame).run?.role).toBe('blade');
  for (const id of ['a', 'c']) doAt(id, 'run:leave');
  doAt('a', 'run:kiln:0:solo:lead:vi');
  expect(region.rooms.view('a', {} as Frame).run?.role).toBeUndefined();
});
it('goes on with a ticket only when the whole party holds it, so a helper is paid for a stage won before', () => {
  for (const same of [true, false]) {
    const { region, events, doAt } = room();
    const [a, b] = ['a', 'b'].map((id) => region.zone.people.get(id)!.hero);
    const old = spec(4);
    a.journey!.runs!.tickets.palace = { ...old };
    // This one has won the third stage on the old ticket and started the palace again since.
    b.journey!.runs!.tickets.palace = same ? { ...old } : { ...old, id: randomUUID() };
    doAt('a', 'run:palace:0:party:lead:vi', ['a', 'b']);
    doAt('a', 'run:ready');
    doAt('b', 'run:ready');
    region.step();
    const [entry] = passages(events);
    expect(entry.ticket.id === old.id).toBe(same);
    expect(entry.ticket).toMatchObject({ step: 2, seed: old.seed });
  }
});
it('keeps a room open past the hour of its checkpoint and gives the win three new days', () => {
  const { region, events, doAt } = room();
  const h = region.zone.people.get('a')!.hero,
    now = Date.now();
  h.journey!.runs!.tickets.kiln = { ...spec(0), expires: now + hour };
  doAt('a', 'run:kiln:0:solo:lead:vi');
  region.step();
  region.handle({ op: 'settled' });
  const fight = region.rooms.zone('a').challenge as Encounter;
  fight.ticket.expires = now - 1;
  region.step();
  expect(region.zone.people.has('a')).toBe(false);
  for (const m of fight.enemies) m.hp = 0;
  fight.credit.set('a', { beats: new Set([0, 1, 2, 3, 4, 5]), last: fight.zone.t, solved: true });
  for (let i = 0; i < 5 * HZ && !region.zone.people.has('a'); i++) region.step();
  region.step();
  const win = passages(events).find((p) => p.won)!;
  expect(win.earned).toEqual(['a']);
  passage(h, 'a', win);
  expect(ticketFor(h, 'kiln', now + 71 * hour)?.step).toBe(1);
  expect(ticketFor(h, 'kiln', now + 73 * hour)).toBeUndefined();
});
it('carries an eligible stage, including the story flag, without reusing an expired checkpoint', () => {
  const h = hero();
  h.quests = [];
  const t = spec(0);
  passage(h, 'a', { ticket: t, won: true, earned: ['a'] });
  expect(h.xp).toBe(0);
  h.quests.push('warden');
  passage(h, 'a', { ticket: t, won: true, earned: ['a'] });
  expect(ticketFor(h, 'kiln', Date.now())?.step).toBe(1);
  expect(ticketFor(h, 'kiln', t.expires)).toBeUndefined();
  passage(h, 'a', { ticket: { ...t, step: 1 }, won: true, earned: ['a'] });
  expect(h.quests).toContain('kiln');
  expect(h.xp).toBe(48);
});
it.skipIf(!process.env.WORLD_TEST_DB)('resumes after restart with one personal payment per boss', () =>
  isolated(async (current, reopen) => {
    const token = await current().create('An'),
      id = (await current().lookup(token)).id;
    await current().command(id, 'seed', 'seed', 0, (h) => {
      h.quests.push('warden');
      return '';
    });
    const t = spec(0, [id]);
    const send = (step: number, won: boolean) =>
      current().persist([{ grants: {}, passage: { ticket: { ...t, step }, won, earned: [id] } }], 1, []);
    await send(0, false);
    await reopen();
    await send(0, true);
    await reopen();
    await send(0, true);
    const h = (await current().lookup(token)).hero;
    expect(h.xp).toBe(24);
    expect(ticketFor(h, 'kiln', Date.now())?.step).toBe(1);
    await send(1, false);
    await send(1, true);
    await send(1, true);
    await reopen();
    const end = (await current().lookup(token)).hero;
    expect(end.xp).toBe(48);
    expect(end.ash).toBe(10);
    expect(end.journey?.runs?.tickets.kiln).toBeUndefined();
    expect(end.quests).toContain('kiln');
  }),
);
it('never lets both twins strike on one beat, alone or in a party, and lets neither of them stand idle', () => {
  for (const members of [['a'], ['a', 'b']]) {
    const gap = members.length === 1 ? 75 : 40;
    const room = new Encounter(
      { id: 'twins', v: 1, kind: 'palace', step: 1, hard: false, seed: 1, members, expires: Infinity },
      0,
    );
    const z = room.zone,
      people = members.map((id) => z.join(id, freshHero(id), court));
    const blows: { t: number; who: string }[] = [];
    while (z.t < 60 * HZ) {
      for (const p of people) {
        // Sway a little within reach of both, so that they keep turning and stepping.
        p.hp = p.max;
        p.input = { x: Math.sin(z.t / 9) / 2, z: Math.cos(z.t / 7) / 2, keys: 0 };
        p.lastInput = z.t;
      }
      const due = room.enemies.filter((m) => m.warn === z.t + 1);
      for (const m of due) blows.push({ t: m.warn, who: m.name });
      z.step();
    }
    const gaps = blows.slice(1).map((b, i) => b.t - blows[i].t);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(gap);
    for (const m of room.enemies) expect(blows.filter((b) => b.who === m.name).length).toBeGreaterThan(blows.length / 3);
  }
});
