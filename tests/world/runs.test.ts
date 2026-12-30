import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { speakers } from '../../src/i18n';
import * as net from '../../src/net/world';
import { reader } from '../../src/ui/words';
import { WorldRuns } from '../../src/ui/WorldRuns';
import { freshHero, recipes, type Family, type Hero } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import {
  court,
  covers,
  expeditions,
  fightAt,
  omens,
  passage,
  again,
  spoils,
  ticketFor,
  vowed,
  type Dungeon,
  type Ground,
  type Passage,
  type RunView,
  type Ticket,
} from '../../src/world/runs';
import { readSaid, say, textOf } from '../../src/world/say';
import { distance, offset, origin, toward, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { lordKinds } from '../../src/world/lords';
import { HZ, key, type Frame, type Input } from '../../src/world/protocol';
import type { Fighter } from '../../src/world/hits';
import { Encounter } from '../../server/world/encounter';
import { Parties } from '../../server/world/party';
import { mutation, Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { isolated } from './isolated';
import { shown, spoken } from './spoken';

// A first try gets a seed of its own. Here it is always the one of `spec`, so the same hands need the same ticks.
vi.mock('node:crypto', async (load) => ({ ...(await load<typeof import('node:crypto')>()), randomInt: () => 4 }));
function hero() {
  const h = freshHero('An');
  unlock(h, [...features], 0);
  h.quests.push('warden', 'lake', 'kiln');
  return h;
}
/** Somebody after a year of play: everything learnt and the best of each piece. */
function mature() {
  const h = hero();
  Object.assign(h, { xp: 108000, rootKnown: true, owned: Object.keys(recipes) });
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal' });
  unlock(h, [...features], 0);
  for (const item of h.journey!.bench!.items) item.level = 9;
  return h;
}
const spec = (stage: number, members = ['a'], hard = false): Ticket => ({
  id: randomUUID(),
  seed: 4,
  v: 1,
  kind: stage < 2 ? 'kiln' : 'palace',
  step: stage < 2 ? stage : stage - 2,
  hard,
  members,
  expires: Date.now() + 86400000,
});
const turns = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI];
/** Where to stand beside the goal, clear of the signs of the bell and of its fire. Nothing while the place is good. */
function footing(ground: Ground[], p: Point, goal: Point, beside: number, t: number) {
  const hot = (q: Point) => ground.some((g) => g.blow && (t < g.lands || g.kind === 'fire') && covers(g, q, 0.3)),
    way = toward(goal, p),
    far = distance(p, goal) > beside + 0.1;
  if (!hot(p) && (!far || !hot(offset(goal, way, beside)))) return far ? goal : undefined;
  const spots = turns.map((turn) => offset(goal, way + turn, beside));
  return spots.find((q) => !hot(q)) ?? (hot(p) ? offset(p, way, 3) : undefined);
}
/** What a careful player presses on this tick: solve the marks, guard every blow, then strike the open core. */
function hands(r: Encounter, p: Fighter, i: number): Input {
  const v = r.view(),
    { fight } = r,
    { t } = r.zone;
  const boss = r.enemies.find((e) => e.hp > 0 && v.hint.includes(e.name)) ?? r.enemies.find((e) => e.hp > 0)!;
  let source: Point = boss;
  if (v.shield) {
    const next = v.marks.filter((m) => !m.done);
    if (next.length) source = next[fight === 'shade' || fight === 'twins' ? i % next.length : 0];
    if (v.choice) r.choose(p, 'boat');
  }
  const way = footing(v.ground ?? [], p, source, source === boss ? 1.7 : 0.35, t) ?? p,
    d = distance(p, way),
    running = d > 0.1;
  const guard = r.enemies.some((m) => m.warn > t && m.warn - t <= 6);
  const slash = fight === 'ferryman' && v.shield && v.hint.startsWith('Chuông sáng') && !running;
  return {
    x: running ? (way.x - p.x) / d : 0,
    z: running ? (way.z - p.z) / d : 0,
    keys: guard || slash ? key.slash : !v.shield && t >= p.cast ? key.cast : 0,
  };
}
type Way = {
  hard?: boolean;
  pair?: [Family, Family];
  heroes?: Hero[];
  idle?: (r: Encounter, p: Fighter) => boolean;
  look?: (v: RunView, r: Encounter) => void;
};
/** `idle` says when the last of the party lets go of the keys. */
function play(stage: number, count = 1, { hard, pair, heroes, idle, look }: Way = {}) {
  const ids = Array.from({ length: count }, (_, i) => String(i));
  const r = new Encounter(spec(stage, ids, hard), 0),
    z = r.zone;
  const people = ids.map((id, i) => {
    const h = heroes?.[i] ?? hero();
    if (pair) h.presets[0].pair = pair;
    return z.join(id, h, { x: i - 1, z: 33 });
  });
  let shields = 0,
    shielded = false;
  for (let t = 0; t < 240 * HZ && !r.won && people.some((p) => !p.dead); t++) {
    const v = r.view();
    look?.(v, r);
    if (v.shield && !shielded) shields++;
    shielded = v.shield;
    for (const [i, p] of people.entries()) {
      if (p.dead) continue;
      p.lastInput = z.t;
      p.input = i === count - 1 && idle?.(r, p) ? { x: 0, z: 0, keys: 0 } : hands(r, p, i);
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
    // No guardian alone may pay faster than the best hunting route plus ten percent.
    expect((spoils(r.ticket.kind, r.ticket.step, false).xp * 3600) / (z.t / HZ + 8)).toBeLessThan(1122);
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
it('says what to do, what stands on the floor and who is fought in codes, with the old sentences beside them', () => {
  const read = reader(speakers.en, hero()),
    seen = new Map<string, string>();
  for (let stage = 0; stage < 5; stage++)
    for (const [count, hard] of [[1, false], [2, false], [1, true], [2, true]] as const)
      play(stage, count, {
        hard,
        look({ hint, marks, said }, { enemies }) {
          const { hint: asked, foes } = said!;
          for (const [text, code] of [[hint, asked], ...marks.map((m) => [m.label, [m.said]]), ...enemies.map((m) => [m.name, [foes[m.id]]])] as const) {
            if (seen.has(text as string)) continue;
            const known = readSaid(code);
            expect(known, text as string).toBeDefined();
            expect(textOf(known!)).toBe(text);
            seen.set(text as string, read(known!));
          }
        },
      });
  // Two guards by name, four of each kind of mark and what is asked for beside them.
  expect(seen.size).toBeGreaterThan(40);
  expect(seen.get('Đánh Hộ đăng đông')).toBe('Strike the East Lantern Guard');
  for (const [text, english] of seen) expect(english, text).toMatch(/^[\x20-\x7e·]+$/);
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
});
it('asks for two windows with a solved mechanic, or three in ten without one', () => {
  const r = new Encounter(spec(1, ['a']), 0),
    p = r.zone.join('a', hero(), court);
  const paid = (seconds: number, windows: number[], solved: boolean, last = seconds) => {
    r.zone.t = seconds * HZ;
    r.credit.set('a', { beats: new Set(windows), last: last * HZ, solved });
    return r.earned().length > 0;
  };
  // One touch is not enough for a long fight, however late it comes.
  expect(paid(80, [7], true)).toBe(false);
  expect(paid(80, [0, 7], true)).toBe(true);
  // Eleven windows ask for four. Two blows side by side used to be enough.
  expect(paid(100, [9, 10], false)).toBe(false);
  expect(paid(100, [1, 9, 10], false)).toBe(false);
  expect(paid(100, [1, 5, 9, 10], false)).toBe(true);
  expect(paid(100, [1, 2, 3, 4], false, 54)).toBe(false);
  expect(paid(9, [0], false)).toBe(true);
  expect(paid(12, [1], false)).toBe(false);
  // Falling after 35 seconds leaves four windows to be measured by.
  p.dead = 35 * HZ + 8 * HZ;
  expect(paid(100, [1, 3], false, 34)).toBe(true);
  expect(paid(100, [3], true, 34)).toBe(false);
});
it('pays a newcomer beside three mature heroes and nobody who touches one mark and waits', () => {
  for (let stage = 0; stage < 5; stage++) {
    const heroes = [mature(), mature(), mature(), hero()];
    const { r } = play(stage, 4, { heroes });
    expect(r.won).toBe(true);
    expect(r.earned(), 'stage ' + stage).toEqual(['0', '1', '2', '3']);
    // The same newcomer solves something first and then only stands there.
    const lazy = play(stage, 4, {
      heroes: [mature(), mature(), mature(), hero()],
      idle: (e, p) => !!e.credit.get(p.id),
    });
    expect(lazy.r.won).toBe(true);
    expect(lazy.r.earned(), 'idle at ' + stage).toEqual(['0', '1', '2']);
  }
});
it('is won without the crush family, alone and by four', () => {
  for (const count of [1, 4])
    for (let stage = 0; stage < 5; stage++) {
      const { r } = play(stage, count, { pair: ['slash', 'pierce'] });
      expect(r.won, count + ' at ' + stage).toBe(true);
      expect(r.earned()).toHaveLength(count);
    }
});
it('leaves the last valve of a party to a blow of the guardian, and none to it for whoever is alone', () => {
  const duo = (hard = false) => {
    const r = new Encounter(spec(1, ['a', 'b'], hard), 0),
      [a, b] = ['a', 'b'].map((id) => r.zone.join(id, hero(), { x: 0, z: 37 }));
    const at = (p: Fighter, label: string) => {
      p.lastActive = r.zone.t;
      Object.assign(
        p,
        r.view().marks.find((m) => m.label === label),
      );
      r.step(r.zone);
      Object.assign(p, { x: 0, z: 37 });
    };
    // The guardian turns to whoever stands behind that valve and cuts.
    const lure = (p: Fighter, label: string) => {
      const m = r.enemies[0],
        mark = r.view().marks.find((v) => v.label === label)!;
      p.lastActive = r.zone.t;
      Object.assign(m, { x: mark.x, z: mark.z - 3, target: p.id, face: 0, radius: 5 });
      r.strike(m);
    };
    return { r, a, b, at, lure, done: () => r.view().marks.filter((m) => m.done).length };
  };
  const one = duo();
  expect(one.r.view().hint).toBe('Chạm một van · Dụ đòn trúng van còn lại');
  one.at(one.a, 'Van tây');
  expect(one.r.view().hint).toBe('Dụ đòn trúng Van đông');
  one.at(one.b, 'Van đông');
  expect(one.r.view().shield).toBe(true);
  one.lure(one.b, 'Van đông');
  expect(one.r.view().shield).toBe(false);
  expect([...one.r.credit].map(([id, w]) => [id, w.solved])).toEqual([
    ['a', true],
    ['b', true],
  ]);
  // The blow may also come first, and then a hand closes the other one.
  const other = duo();
  other.lure(other.b, 'Van tây');
  expect([other.done(), other.r.view().hint]).toEqual([1, 'Chạm Van đông']);
  other.lure(other.b, 'Van đông');
  expect(other.done()).toBe(1);
  other.at(other.a, 'Van đông');
  expect(other.r.view().shield).toBe(false);
  // Whoever is left when the companion falls closes both by hand again.
  const last = duo();
  last.at(last.a, 'Van tây');
  Object.assign(last.b, { hp: 0, dead: 1 });
  expect(last.r.view().hint).toBe('Chạm hai van trước khi tắt');
  last.at(last.a, 'Van đông');
  expect(last.r.view().shield).toBe(false);
  const three = duo(true);
  expect(three.r.view().marks).toHaveLength(3);
  three.at(three.a, 'Van tây');
  three.at(three.a, 'Van bắc');
  three.at(three.a, 'Van đông');
  expect(three.done()).toBe(2);
  three.lure(three.b, 'Van đông');
  expect(three.r.view().shield).toBe(false);
});
it('gives each guardian of the hard difficulty a rule of its own that one player can still answer', () => {
  for (let stage = 0; stage < 5; stage++) {
    const { r, z, shields } = play(stage, 1, { hard: true });
    expect(r.won, 'hard ' + stage).toBe(true);
    expect(r.earned()).toEqual(['0']);
    expect(shields).toBe([3, 3, 3, 2, 2][stage]);
    expect(r.view().marks).toHaveLength([2, 3, 2, 2, 3][stage]);
    expect((spoils(r.ticket.kind, r.ticket.step, true).xp * 3600) / (z.t / HZ + 8)).toBeLessThan(1122);
  }
  const boat = (hard: boolean) => {
    const r = new Encounter(spec(2, ['a'], hard), 0);
    r.zone.step();
    const from = { ...r.view().marks[0] };
    for (let i = 0; i < 4 * HZ; i++) r.zone.step();
    return distance(from, r.view().marks[0]);
  };
  expect(boat(false)).toBe(0);
  expect(boat(true)).toBeGreaterThan(3);
  const trades = (hard: boolean) => {
    const seen: number[] = [];
    let name = '';
    play(3, 1, {
      hard,
      idle: (r) => {
        const { hint, shield } = r.view();
        if (!shield && hint !== name && r.enemies.every((m) => m.hp > 0)) seen.push(r.zone.t);
        name = hint;
        return false;
      },
    });
    return Math.min(...seen.slice(2).map((t, i) => t - seen[i + 1]));
  };
  expect(trades(false)).toBe(10 * HZ);
  expect(trades(true)).toBe(6 * HZ);
  const lit: string[] = [];
  play(4, 1, {
    hard: true,
    idle: (r) => {
      const { marks, shield } = r.view();
      const done = marks.filter((m) => m.done);
      if (shield && done.length && lit.at(-1) !== done.at(-1)!.label) lit.push(done.at(-1)!.label);
      return false;
    },
  });
  // The second shield begins where the first one ended.
  expect(lit).toEqual(['Nước', 'Lửa', 'Băng', 'Lửa']);
});
function room(ids = ['a', 'b', 'c']) {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: ids.length + 1, saved: null }, (e) => events.push(e));
  const seats = ids.map((id) => ({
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
const notices = (events: RegionEvent[], id: string) =>
  events.flatMap((e) => (e.op === 'notice' && e.id === id ? [e.message] : []));
type World = ReturnType<typeof room>;
const lobby = ({ region }: World, id: string) => region.rooms.view(id, {} as Frame).lobby;
const inRun = ({ region }: World, id: string) => region.rooms.view(id, {} as Frame).run;
const heroOf = ({ region }: World, id: string) =>
  (region.zone.people.get(id) ?? region.rooms.zone(id).people.get(id))!.hero;
/** Everybody in a room plays on for so many ticks, with the database answering at once. */
function go(w: World, ticks: number, seq = 1) {
  for (let n = 0; n < ticks; n++) {
    for (const [i, id] of ['a', 'b', 'c'].entries()) {
      const r = w.region.rooms.zone(id).challenge as Encounter | undefined,
        p = r?.zone.people.get(id);
      if (r && p?.session && !p.dead) w.region.handle({ op: 'input', id, seq: seq + n, data: hands(r, p, i) });
    }
    w.region.step();
    w.region.handle({ op: 'settled' });
  }
}
const won = (w: World) => passages(w.events).filter((p) => p.won);
function enter(stage: number, ids: string[]) {
  const w = room(),
    saved = spec(stage, ids);
  // One ticket with a fixed seed: the same hands need the same number of ticks every time.
  for (const id of ids) heroOf(w, id).journey!.runs!.tickets[saved.kind] = { ...saved };
  w.doAt(ids[0], 'run:' + saved.kind + ':0:' + (ids.length > 1 ? 'party' : 'solo') + ':lead:vi', ids);
  if (ids.length > 1) for (const id of ids) w.doAt(id, 'run:ready');
  w.region.step();
  w.region.handle({ op: 'settled' });
  return w;
}
/** The same fight again, stopped one tick before it is won. */
function brink(stage: number, ids: string[]) {
  const probe = enter(stage, ids);
  let ticks = 0;
  while (!won(probe).length && ticks++ < 300 * HZ) go(probe, 1);
  const w = enter(stage, ids);
  go(w, ticks - 1);
  expect(won(w)).toHaveLength(0);
  return w;
}
it('keeps a lone seeker waiting until somebody comes and tells how long it has been', () => {
  const w = room(),
    { region, doAt, events } = w;
  doAt('a', 'run:kiln:0:seek:lead:vi');
  for (let i = 0; i < 61 * HZ; i++) region.step();
  expect(lobby(w, 'a')).toMatchObject({ search: true, waited: 61 });
  expect(notices(events, 'a')).toEqual([]);
  doAt('b', 'run:kiln:0:seek:blade:vi');
  expect(lobby(w, 'a')).toMatchObject({ names: ['An', 'An'], search: true, left: 30, waited: undefined });
  for (let i = 0; i < 30 * HZ; i++) region.step();
  expect(lobby(w, 'b')).toMatchObject({ search: false, left: 30 });
  for (const id of ['a', 'b']) expect(notices(events, id)).toEqual(['Lò chìm · Mở Đồng hành để xác nhận']);
  // Whoever confirmed goes on searching, and the other one is told.
  doAt('a', 'run:ready');
  for (let i = 0; i < 31 * HZ; i++) region.step();
  expect(lobby(w, 'b')).toBeUndefined();
  expect(notices(events, 'b').at(-1)).toBe('Hết thời gian chờ nhóm');
  expect(lobby(w, 'a')).toMatchObject({ names: ['An'], search: true });
  doAt('a', 'run:leave');
  expect(lobby(w, 'a')).toBeUndefined();
});
it('never opens a party that was called together to strangers when somebody does not confirm', () => {
  const w = room(),
    { region, doAt, events } = w;
  doAt('a', 'run:kiln:0:party:lead:vi', ['a', 'b']);
  doAt('a', 'run:ready');
  for (let i = 0; i < 31 * HZ; i++) region.step();
  expect(lobby(w, 'b')).toBeUndefined();
  expect(lobby(w, 'a')).toMatchObject({ names: ['An'], search: false, ready: [false] });
  expect(notices(events, 'a').at(-1)).toBe('An chưa sẵn sàng · Mở Đồng hành để xác nhận lại');
  doAt('c', 'run:kiln:0:seek:blade:vi');
  expect([lobby(w, 'a')!.names.length, lobby(w, 'c')!.names.length]).toEqual([1, 1]);
});
it('says why somebody who wanders off is no longer in the queue', () => {
  const w = room(),
    { region, doAt, events } = w;
  doAt('a', 'run:kiln:0:seek:lead:vi');
  doAt('b', 'run:kiln:0:seek:blade:vi');
  Object.assign(region.zone.people.get('a')!, { x: origin.x + 19, z: origin.z });
  region.step();
  expect(lobby(w, 'a')).toBeUndefined();
  expect(notices(events, 'a')).toEqual(['Đã rời hàng chờ · Hãy đợi ở Bến Đèn, ngoài giao tranh']);
  expect(lobby(w, 'b')!.names).toHaveLength(1);
});
it('lets two parties wait, vote and enter at the same door without mixing them', () => {
  const w = room(['a', 'b', 'c', 'd']),
    { region, doAt } = w;
  doAt('a', 'run:kiln:0:party:lead:vi', ['a', 'b']);
  doAt('c', 'run:kiln:0:party:lead:vi', ['c', 'd']);
  for (const id of ['a', 'c', 'b', 'd']) doAt(id, 'run:ready');
  expect(['a', 'b', 'c', 'd'].map((id) => region.rooms.mates(id))).toEqual([['b'], ['a'], ['d'], ['c']]);
  expect(region.rooms.zone('a')).not.toBe(region.rooms.zone('c'));
});
it('goes on for the last player who comes back within half a minute and pays once', () => {
  const w = enter(0, ['a']),
    { region, events } = w;
  go(w, 20 * HZ);
  const fight = region.rooms.zone('a').challenge as Encounter,
    left = fight.enemies[0].hp;
  region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
  // Nobody is there to guard. The guardian holds back here so that only the wait is measured.
  for (const m of fight.enemies) Object.assign(m, { warn: 0, next: Infinity });
  for (let i = 0; i < 29 * HZ; i++) region.step();
  region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: true });
  for (const m of fight.enemies) m.next = fight.zone.t + HZ;
  region.step();
  expect(inRun(w, 'a')).toBeTruthy();
  expect(fight.enemies[0].hp).toBeLessThanOrEqual(left);
  for (let n = 0; !won(w).length && n < 200 * HZ; n++) go(w, 1, 1 + n);
  expect(won(w).map((p) => p.earned)).toEqual([['a']]);
  expect(region.zone.people.has('a')).toBe(true);
  expect(events.filter((e) => e.op === 'notice')).toEqual([]);
});
it('settles a killing blow whose player drops in the same moment, and none from somebody already gone', () => {
  const after = brink(0, ['a']);
  const { region } = after,
    r = region.rooms.zone('a').challenge as Encounter,
    p = r.zone.people.get('a')!;
  region.handle({ op: 'input', id: 'a', seq: 1, data: hands(r, p, 0) });
  region.step();
  // The answer of the database has not come yet.
  region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
  region.handle({ op: 'settled' });
  for (let i = 0; i < 40 * HZ; i++) region.step();
  expect(won(after).map((e) => e.earned)).toEqual([['a']]);
  expect(region.zone.people.has('a')).toBe(true);

  const before = brink(0, ['a']);
  before.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
  go(before, 2);
  expect(won(before)).toHaveLength(0);
  before.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: true });
  for (let n = 0; !won(before).length && n < 30 * HZ; n++) go(before, 1, 1 + n);
  expect(won(before).map((e) => e.earned)).toEqual([['a']]);
});
it('pays by who is in the room when it is won, so leaving the run forfeits it and leaving the team does not', () => {
  const quit = brink(0, ['a', 'b']);
  quit.doAt('b', 'run:leave');
  for (let n = 0; !won(quit).length && n < 30 * HZ; n++) go(quit, 1, 1 + n);
  expect(won(quit).map((e) => e.earned)).toEqual([['a']]);

  const team = brink(0, ['a', 'b']),
    parties = new Parties();
  for (const id of ['a', 'b'])
    parties.add(id, {
      info: () => ({ id, name: id, ...origin, area: 'shore', hp: 120, max: 120, goal: '' }),
      send: () => {},
    });
  parties.action('a', 'invite-b');
  parties.action('b', 'accept');
  parties.action('b', 'leave');
  expect(parties.ids('b')).toEqual(['b']);
  go(team, 1);
  expect(won(team).map((e) => e.earned)).toEqual([['a', 'b']]);
  // The door has closed behind both of them. Leaving now takes nothing back.
  team.doAt('b', 'run:leave');
  expect(won(team)).toHaveLength(1);
});
it('goes on when the leader leaves, pays whoever wins and lets them open the next stage', () => {
  const w = enter(0, ['a', 'b']);
  go(w, 20 * HZ);
  w.doAt('a', 'run:leave');
  for (let n = 0; !won(w).length && n < 300 * HZ; n++) go(w, 1, 1 + n);
  const [win] = won(w);
  expect(win.earned).toEqual(['b']);
  const h = heroOf(w, 'b');
  passage(h, 'b', win);
  expect([h.xp, ticketFor(h, 'kiln', Date.now())?.step]).toEqual([20, 1]);
  w.doAt('b', 'run:kiln:0:solo:lead:vi');
  expect(inRun(w, 'b')).toMatchObject({ boss: 'Bóng lò', step: 1 });
  expect(w.region.rooms.mates('b')).toEqual([]);
});
it('takes a newcomer in at the next stage and not into a fight that is on', () => {
  const w = enter(3, ['a', 'b']),
    c = heroOf(w, 'c');
  c.journey!.runs!.tickets.palace = spec(4, ['c']);
  w.doAt('c', 'run:palace:0:seek:cover:vi');
  go(w, HZ);
  expect(w.region.rooms.zone('a').people.size).toBe(2);
  expect(lobby(w, 'c')!.names).toHaveLength(1);
  for (let n = 0; !won(w).length && n < 300 * HZ; n++) go(w, 1, 1 + n);
  const [win] = won(w);
  for (const id of ['a', 'b']) passage(heroOf(w, id), id, win);
  // The two come back from the second guardian and find somebody who wants the third.
  for (const id of ['a', 'b']) w.doAt(id, 'run:palace:0:seek:lead:vi');
  expect(lobby(w, 'c')).toMatchObject({ step: 2, names: ['An', 'An', 'An'] });
  w.doAt('c', 'run:seal');
  for (const id of ['a', 'b', 'c']) w.doAt(id, 'run:ready');
  expect(inRun(w, 'c')).toMatchObject({ boss: 'Chủ chuông', step: 2 });
  expect(w.region.rooms.zone('c').people.size).toBe(3);
});
it('keeps the stages won before when everybody falls and starts the lost one again from full health', () => {
  const w = enter(1, ['a', 'b']),
    { region, events } = w;
  const xp = heroOf(room(), 'a').xp;
  const full = (region.rooms.zone('a').challenge as Encounter).enemies[0].max;
  go(w, 30 * HZ);
  expect((region.rooms.zone('a').challenge as Encounter).enemies[0].hp).toBeLessThan(full);
  for (let i = 0; i < 90 * HZ && inRun(w, 'a'); i++) region.step();
  expect(won(w)).toHaveLength(0);
  for (const id of ['a', 'b']) {
    expect(notices(events, id).at(-1)).toBe('Cả đội đã gục · Thử lại từ điểm lưu');
    expect(region.zone.people.get(id)).toMatchObject({ dead: 0 });
    expect(heroOf(w, id).xp).toBe(xp);
    expect(ticketFor(heroOf(w, id), 'kiln', Date.now())?.step).toBe(1);
  }
  w.doAt('b', 'run:kiln:0:solo:lead:vi');
  const again = region.rooms.zone('b').challenge as Encounter;
  expect(again.enemies[0].hp).toBe(again.enemies[0].max);
  expect(again.ticket.step).toBe(1);
});
it('lets somebody block or report a companion inside the dungeon while the fight goes on', () => {
  const w = enter(0, ['a', 'b']),
    { region, doAt, events } = w;
  const command = () => events.filter((e) => e.op === 'command').at(-1);
  doAt('a', 'hall:safe:report:b:0');
  expect(command()).toMatchObject({ request: { arg: 'hall:safe:report:b:0' }, hall: { near: ['b'], close: [] } });
  doAt('a', 'hall:read');
  expect(command()).toMatchObject({ request: { arg: 'hall:read' }, hall: { near: ['b'] } });
  const sent = events.filter((e) => e.op === 'command').length;
  doAt('a', 'hall:guild:invite:b');
  expect(events.filter((e) => e.op === 'command')).toHaveLength(sent);
  expect(notices(events, 'a').at(-1)).toBe('Trở về bến sau khi rời trận');
  const h = structuredClone(region.rooms.zone('a').people.get('a')!.hero);
  h.version++;
  h.journey!.friends!.blocks.push({ id: 'b', name: 'An' });
  region.handle({ op: 'update', id: 'a', hero: h });
  go(w, HZ);
  expect([...region.rooms.zone('a').people.keys()]).toEqual(['a', 'b']);
  // Somebody who has left can still be named by those who stayed.
  doAt('b', 'run:leave');
  doAt('a', 'hall:read');
  expect(command()).toMatchObject({ hall: { near: ['b'] } });
  doAt('a', 'run:leave');
  doAt('a', 'run:kiln:0:party:lead:vi', ['a', 'b']);
  expect(notices(events, 'a').at(-1)).toBe('Không thể ghép nhóm này');
});
it('leaves only the door behind when the worker stops in the middle of a fight', () => {
  const w = enter(0, ['a']);
  go(w, 20 * HZ);
  w.region.handle({ op: 'presence', id: 'a', epoch: 'a', connected: false });
  const last = w.events.filter((e) => e.op === 'persist').at(-1)!;
  if (last.op !== 'persist') throw Error('nothing saved');
  const h = structuredClone(w.region.rooms.zone('a').people.get('a')!.hero);
  for (const e of passages(w.events)) passage(h, 'a', e);
  const [, place] = last.positions.find(([id]) => id === 'a')!;
  const events: RegionEvent[] = [];
  const saved = { t: last.tick, state: last.state };
  const region = new Region({ area: 'shore', limit: 4, saved }, (e) => events.push(e));
  region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place, epoch: 'a', connected: true }] });
  region.step();
  expect(region.rooms.view('a', {} as Frame).run).toBeUndefined();
  expect(region.zone.people.get('a')).toMatchObject({ dead: 0, hp: 120 });
  expect(distance(region.zone.people.get('a')!, origin)).toBeLessThan(6);
  expect([...region.zone.mobs.values()].some((m) => m.name === 'Thợ giữ than')).toBe(false);
  expect([h.xp, h.journey!.runs!.tickets.kiln?.step]).toEqual([0, 0]);
  region.handle({ op: 'settled' });
  const arg = 'run:kiln:0:solo:lead:vi';
  region.handle({ op: 'action', id: 'a', request: { op: 'action', epoch: 'a', seq: 1, version: 0, id: 'again', arg } });
  expect(region.rooms.view('a', {} as Frame).run).toMatchObject({ boss: 'Thợ giữ than', step: 0 });
});
it('gives the companion on the way one trip for each stage won, and remembers the vow for the story', () => {
  const h = hero(),
    barn = h.journey!.stable!;
  const win = (step: number, more = {}) =>
    passage(h, 'a', { ticket: { ...spec(2), step }, won: true, earned: ['a'], ...more });
  win(0);
  expect(barn.trips).toEqual({ bird: 0, fox: 0 });
  barn.owned.push('fox');
  barn.pet = 'fox';
  expect(spoken(win(1))).toContain('Cáo trúc +1 chuyến');
  passage(h, 'a', { ticket: spec(4), won: false, earned: [] });
  passage(h, 'a', { ticket: spec(4), won: true, earned: ['b'] });
  expect(barn.trips).toEqual({ bird: 0, fox: 1 });
  expect(vowed(h)).toBeUndefined();
  win(2, { ending: 'boat' });
  expect(shown(vowed(h))).toBe('Trong Điện Vọng Chuông, con đã giữ thuyền.');
  win(2, { ending: 'bell' });
  expect(shown(vowed(h))).toContain('cũng từng phá chuông');
});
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
  const w = room(),
    { region, doAt } = w;
  doAt('a', 'run:kiln:0:seek:lead:vi');
  doAt('b', 'run:kiln:0:seek:lead:vi');
  expect(lobby(w, 'b')).toMatchObject({
    names: ['An', 'An'],
    roles: ['lead', 'lead'],
    mine: 1,
  });
  doAt('b', 'run:role:cover');
  doAt('c', 'run:kiln:0:seek:blade:vi');
  expect(lobby(w, 'c')?.roles).toEqual(['lead', 'cover', 'blade']);
  doAt('b', 'run:leave');
  expect(lobby(w, 'c')?.roles).toEqual(['lead', 'blade']);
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
/** What the database does with the doors and wins of this region so far. */
function book(w: World, ids = ['a', 'b', 'c']) {
  const news = passages(w.events);
  for (const e of news)
    for (const id of e.won ? e.earned : e.ticket.members) if (ids.includes(id)) passage(heroOf(w, id), id, e);
  w.events.length = 0;
  return news;
}
it('binds nobody to a difficulty before the first guardian has fallen', () => {
  for (const [first, then] of [
    [1, 0],
    [0, 1],
  ]) {
    const w = room(),
      { region, doAt } = w;
    const tried = (id: string, hard: number) => {
      doAt(id, 'run:kiln:' + hard + ':solo:lead:vi');
      region.step();
      region.handle({ op: 'settled' });
      const { ticket } = passages(w.events).at(-1)!;
      doAt(id, 'run:leave');
      book(w);
      return ticket;
    };
    const old = tried('a', first);
    expect(heroOf(w, 'a').journey!.runs!.tickets.kiln).toMatchObject({ step: 0, hard: !!first });
    const next = tried('a', then);
    expect(next).toMatchObject({ step: 0, hard: !!then });
    expect(next.id).not.toBe(old.id);
    // With a friend who tried the other one, whoever of them asks.
    tried('b', first);
    for (const [lead, friend] of [
      ['a', 'b'],
      ['b', 'a'],
    ]) {
      doAt(lead, 'run:kiln:' + then + ':party:lead:vi', [lead, friend]);
      for (const id of [lead, friend]) doAt(id, 'run:ready');
      region.step();
      region.handle({ op: 'settled' });
      expect(book(w)).toMatchObject([{ guests: [], ticket: { step: 0, hard: !!then, members: [lead, friend] } }]);
      for (const id of [lead, friend]) doAt(id, 'run:leave');
    }
    // Among strangers too.
    doAt('a', 'run:kiln:' + first + ':seek:lead:vi');
    doAt('b', 'run:kiln:' + first + ':seek:lead:vi');
    expect(lobby(w, 'a')!.names).toHaveLength(2);
    // A stage that has been won does bind.
    heroOf(w, 'c').journey!.runs!.tickets.kiln = { ...spec(1, ['c'], !!first) };
    doAt('c', 'run:kiln:' + then + ':solo:lead:vi');
    expect(notices(w.events, 'c')).toEqual(['Điểm lưu ở độ khó khác']);
  }
});
it('gives a checkpoint up on purpose, only at the dock with nothing going on', () => {
  const w = room(),
    { region, doAt, events } = w;
  const h = heroOf(w, 'a'),
    sent = () => events.filter((e) => e.op === 'command').length;
  Object.assign(h, { xp: 24, ash: 5 });
  h.journey!.runs!.tickets.kiln = spec(1, ['a'], true);
  const refused = (why: string) => {
    doAt('a', 'run:drop:kiln');
    expect([sent(), notices(events, 'a').at(-1)], why).toEqual([0, 'Hãy đứng ở Bến Đèn, ngoài hàng chờ và giao tranh']);
  };
  doAt('a', 'run:kiln:1:seek:lead:vi');
  refused('in a queue');
  doAt('a', 'run:leave');
  const p = region.zone.people.get('a')!;
  Object.assign(p, offset(origin, 0, 25));
  refused('far away');
  Object.assign(p, { ...origin, combat: region.zone.t + 60 });
  refused('fighting');
  p.combat = 0;
  doAt('a', 'run:kiln:1:solo:lead:vi');
  doAt('a', 'run:drop:kiln');
  expect(sent()).toBe(0);
  expect(inRun(w, 'a')).toMatchObject({ step: 1 });
  doAt('a', 'run:leave');
  doAt('a', 'run:drop:kiln');
  const [command] = events.filter((e) => e.op === 'command');
  expect(command).toMatchObject({ id: 'a', request: { arg: 'run:drop:kiln' } });
  expect(command.op === 'command' && command.quest).toBeUndefined();
  const drop = mutation('run:drop:kiln');
  expect(spoken(drop(h))).toBe('Lò chìm · Đã bỏ điểm lưu');
  expect([h.xp, h.ash, h.journey!.runs!.tickets.kiln]).toEqual([24, 5, undefined]);
  expect(() => drop(h)).toThrow('Không còn điểm lưu');
  events.length = 0;
  doAt('a', 'run:kiln:0:solo:lead:vi');
  expect(inRun(w, 'a')).toMatchObject({ step: 0, boss: 'Thợ giữ than' });
});
it('says on the page what a checkpoint binds to, who only helps and who else is searching', () => {
  const h = hero();
  // Before the first dungeon is through, the page opens on it.
  h.quests = h.quests.filter((q) => q !== 'kiln');
  const page = (lobby?: object, ahead = 0) => {
    const clock = vi.spyOn(net, 'serverNow').mockReturnValue(Date.now() + ahead);
    const props = { hero: h, self: { ...origin, id: 'a' }, frame: { area: 'shore', lobby }, send() {}, track() {} };
    const html = renderToStaticMarkup(createElement(WorldRuns, props as never));
    clock.mockRestore();
    return html;
  };
  h.journey!.runs!.tickets.kiln = spec(0, ['a'], true);
  expect(page()).toContain('aria-label="Độ khó"');
  expect(page()).not.toContain('Bỏ điểm lưu');
  h.journey!.runs!.tickets.kiln = spec(1, ['a'], true);
  expect(page()).toContain('Điểm lưu bản Hiểm · còn 24 giờ');
  expect(page()).toContain('Bỏ điểm lưu');
  expect(page()).not.toContain('aria-label="Độ khó"');
  // The hours that are left count by the clock of the server, not of a phone that is a day off.
  expect(page(undefined, 5 * 3600000)).toContain('còn 19 giờ');
  expect(page(undefined, 25 * 3600000)).toContain('aria-label="Độ khó"');
  const alone = { names: ['An'], roles: ['blade'], ready: [false], mine: 0 };
  const seek = { kind: 'kiln', step: 1, hard: true, search: true, waited: 5, left: 0, language: 'vi', ...alone };
  expect(page(seek)).not.toContain('Bạn vào giúp');
  expect(page({ ...seek, step: 0 })).toContain('Bạn vào giúp');
  expect(page(seek)).not.toContain('cũng có người tìm ải này');
  expect(page({ ...seek, apart: true })).toContain('Bên Tín hiệu cũng có người tìm ải này');
  expect(page({ ...seek, apart: true, language: 'sign' })).toContain('Bên Tiếng Việt cũng có người tìm ải này');
});
it('lets a friend help at any stage for the ordinary pay, without touching the checkpoint of the friend', () => {
  const day = 24 * hour;
  const own = {
    none: undefined,
    behind: { ...spec(2), step: 1, expires: Date.now() + day * 2.9 },
    harder: { ...spec(4, ['b'], true), expires: Date.now() + day * 2.9 },
  };
  for (const [name, theirs] of Object.entries(own)) {
    const w = room(),
      { region, doAt } = w;
    const mine = { ...spec(4, ['a']), expires: Date.now() + day };
    // The very same ticket at an earlier stage is still another checkpoint.
    if (name === 'behind') theirs!.id = mine.id;
    heroOf(w, 'a').journey!.runs!.tickets.palace = { ...mine };
    if (theirs) heroOf(w, 'b').journey!.runs!.tickets.palace = structuredClone(theirs);
    doAt('a', 'run:palace:0:party:lead:vi', ['a', 'b']);
    for (const id of ['a', 'b']) doAt(id, 'run:ready');
    region.step();
    region.handle({ op: 'settled' });
    const [entry] = book(w);
    expect(entry, name).toMatchObject({ guests: ['b'], ticket: { step: 2, hard: false, expires: mine.expires } });
    // The helper may have been paid at this door before, so the receipts need another ticket.
    expect(entry.ticket.id).not.toBe(mine.id);
    expect(heroOf(w, 'b').journey!.runs!.tickets.palace, name).toEqual(theirs);
    const fight = region.rooms.zone('a').challenge as Encounter;
    fight.ending = 'boat';
    for (const m of fight.enemies) m.hp = 0;
    for (const id of ['a', 'b'])
      fight.credit.set(id, { beats: new Set([0, 1, 2, 3]), last: fight.zone.t, solved: true });
    region.step();
    const [win] = passages(w.events);
    expect(win).toMatchObject({ won: true, earned: ['a', 'b'], guests: ['b'] });
    region.handle({ op: 'settled' });
    book(w);
    const [a, b] = ['a', 'b'].map((id) => heroOf(w, id));
    expect([a.xp, a.ash, b.xp, b.ash]).toEqual([26, 5, 26, 5]);
    expect([a.quests.includes('palace'), a.quests.includes('run-boat'), a.journey!.runs]).toMatchObject([
      true,
      true,
      { clears: { palace: 1 }, medals: ['Nét chuông'], tickets: {} },
    ]);
    expect([b.quests.includes('palace'), b.quests.includes('run-boat')]).toEqual([false, false]);
    expect(b.journey!.runs).toEqual({
      clears: { kiln: 0, palace: 0 },
      medals: [],
      tickets: theirs ? { palace: theirs } : {},
    });
  }
});
it('pays a helper who wins after the owner of the checkpoint has left', () => {
  const w = room(),
    { region, doAt } = w;
  heroOf(w, 'a').journey!.runs!.tickets.kiln = spec(1, ['a']);
  doAt('a', 'run:kiln:0:party:lead:vi', ['a', 'b']);
  for (const id of ['a', 'b']) doAt(id, 'run:ready');
  region.step();
  region.handle({ op: 'settled' });
  doAt('a', 'run:leave');
  for (let n = 0; !won(w).length && n < 300 * HZ; n++) go(w, 1, 1 + n);
  expect(won(w)).toMatchObject([{ earned: ['b'], guests: ['b'] }]);
  book(w);
  const { xp, journey } = heroOf(w, 'b');
  expect([xp, journey!.runs!.tickets.kiln, journey!.runs!.clears.kiln]).toEqual([28, undefined, 0]);
  expect(ticketFor(heroOf(w, 'a'), 'kiln', Date.now())?.step).toBe(1);
});
it('gives a helper who also stands before this stage the next checkpoint, and nobody a skipped one', () => {
  const w = room(),
    { region, doAt } = w;
  const at = (id: string, stage: number) => (heroOf(w, id).journey!.runs!.tickets.palace = spec(stage, [id]));
  const [a, b] = [at('a', 3), at('b', 3)];
  at('c', 4);
  doAt('a', 'run:palace:0:party:lead:vi', ['a', 'b', 'c']);
  for (const id of ['a', 'b', 'c']) doAt(id, 'run:ready');
  region.step();
  const [entry] = passages(w.events);
  expect(entry.guests).toEqual(['c']);
  for (const id of ['a', 'b', 'c']) doAt(id, 'run:leave');
  book(w);
  const step = (id: string) => ticketFor(heroOf(w, id), 'palace', Date.now())?.step;
  expect(['a', 'b', 'c'].map(step)).toEqual([1, 1, 2]);
  const win: Passage = { ...entry, won: true, earned: ['a', 'b', 'c'] };
  for (const id of ['a', 'b', 'c']) passage(heroOf(w, id), id, win);
  expect(['a', 'b', 'c'].map(step)).toEqual([2, 2, 2]);
  expect([a.id, b.id]).not.toContain(ticketFor(heroOf(w, 'a'), 'palace', Date.now())!.id);
  // The first valve of the helper's own visit to the kiln is not replaced by the one turned for a friend.
  const h = heroOf(w, 'c'),
    kiln = (h.journey!.heritage!.kiln = { id: 'mine', gear: 'x' });
  const proof = { c: { ticks: 1, hits: 0, solved: true, defended: true } };
  const help: Passage = { ticket: spec(0, ['a', 'c']), won: true, earned: ['c'], guests: ['c'], proof };
  expect(spoken(passage(h, 'c', help))).toBe(
    'Thợ giữ than · +20 tu vi · +5 tro · Đã giúp đồng đội · Nhận Áo Giữ Than và Hồn Thợ giữ than',
  );
  expect(h.journey!.heritage!.kiln).toBe(kiln);
  passage(h, 'c', { ...help, guests: [] });
  expect(h.journey!.heritage!.kiln.id).toBe(help.ticket.id);
});
it('lets the owner of the checkpoint answer the last question, and a helper only when no owner stands', () => {
  const vow = (fallen: boolean) => {
    const r = new Encounter(spec(4, ['a', 'b']), 0, ['b']);
    const [a, b] = ['a', 'b'].map((id, i) => r.zone.join(id, freshHero(id), { x: i, z: 30 }));
    Object.assign(r, { lights: 3 });
    if (fallen) Object.assign(a, { hp: 0, dead: 1 });
    Object.assign(r, { state: say('dungeons.question') });
    const seen = ['a', 'b'].map((id) => r.view(id).choice);
    // Nobody is told to choose without the buttons for it.
    expect(['a', 'b'].map((id) => r.view(id).hint.startsWith('Chọn'))).toEqual(seen.map(Boolean));
    r.choose(b, 'bell');
    r.choose(a, 'boat');
    return [seen, r.ending];
  };
  expect(vow(false)).toEqual([[true, undefined], 'boat']);
  expect(vow(true)).toEqual([[true, true], 'bell']);
});
it('promises a checkpoint only to somebody who has won one', () => {
  const h = freshHero('a');
  unlock(h, [...features], 0);
  h.quests.push('warden');
  const enter = { ticket: spec(0), won: false, earned: [] };
  expect(spoken(passage(h, 'a', enter))).toBe('Lò chìm · Thợ giữ than');
  expect([again(spec(0)), again(spec(1)), again(spec(1), true)].map(spoken)).toEqual([
    'Thử lại từ đầu',
    'Thử lại từ điểm lưu',
    'Tiến độ của bạn giữ nguyên',
  ]);
});
it('breaks up a waiting party when nobody in it has reached the stage any more', () => {
  const w = room(),
    { region, doAt, events } = w;
  heroOf(w, 'a').journey!.runs!.tickets.palace = spec(4, ['a']);
  doAt('a', 'run:palace:0:party:lead:vi', ['a', 'b', 'c']);
  doAt('a', 'run:leave');
  region.step();
  for (const id of ['b', 'c']) {
    expect(lobby(w, id)).toBeUndefined();
    expect(notices(events, id).at(-1)).toBe('Người giữ điểm lưu đã rời · Đã giải tán nhóm chờ');
  }
  expect(region.zone.people.size).toBe(3);
});
it('closes a run whose time is over, pays nothing and keeps the checkpoint', () => {
  for (const falling of [false, true]) {
    const w = enter(1, ['a', 'b']),
      { region, events } = w;
    const fight = region.rooms.zone('a').challenge as Encounter;
    expect(fight.deadline - fight.start).toBe(6 * 60 * HZ);
    while (region.zone.t < fight.deadline - 1) {
      for (const p of fight.zone.people.values()) p.hp = p.max;
      region.step();
      region.handle({ op: 'settled' });
    }
    expect(inRun(w, 'a')).toMatchObject({ seconds: 1, alive: 2 });
    if (falling) {
      // The guardian falls on the very tick on which the time is up.
      for (const m of fight.enemies) m.hp = 0;
      for (const id of ['a', 'b'])
        fight.credit.set(id, { beats: new Set(Array(36).keys()), last: fight.zone.t, solved: true });
    }
    region.step();
    expect(won(w)).toHaveLength(0);
    for (const id of ['a', 'b']) {
      expect(notices(events, id).at(-1)).toBe('Hết giờ · Thử lại từ điểm lưu');
      expect(inRun(w, id)).toBeUndefined();
      expect(distance(region.zone.people.get(id)!, origin)).toBeLessThan(6);
      expect(heroOf(w, id).xp).toBe(0);
      expect(ticketFor(heroOf(w, id), 'kiln', Date.now())?.step).toBe(1);
    }
    w.doAt('b', 'run:kiln:0:solo:lead:vi');
    expect(inRun(w, 'b')).toMatchObject({ step: 1 });
  }
});
it('keeps seekers with words and with signals apart, and tells each of them about the other', () => {
  const w = room(),
    { doAt } = w;
  const seek = (id: string, lang: string, hard = 0) => doAt(id, 'run:kiln:' + hard + ':seek:lead:' + lang);
  seek('a', 'vi');
  expect(lobby(w, 'a')!.apart).toBeUndefined();
  seek('b', 'sign');
  expect(['a', 'b'].map((id) => [lobby(w, id)!.names.length, lobby(w, id)!.language, lobby(w, id)!.apart])).toEqual([
    [1, 'vi', true],
    [1, 'sign', true],
  ]);
  doAt('b', 'run:leave');
  expect(lobby(w, 'a')!.apart).toBeUndefined();
  // Another difficulty is another stage.
  seek('b', 'sign', 1);
  expect(lobby(w, 'a')!.apart).toBeUndefined();
  doAt('b', 'run:leave');
  seek('b', 'sign');
  seek('c', 'sign');
  expect(lobby(w, 'c')).toMatchObject({ names: ['An', 'An'], apart: true });
  doAt('b', 'run:seal');
  // Whoever has closed the group is no longer looking for anybody.
  expect([lobby(w, 'a')!.apart, lobby(w, 'b')!.apart]).toEqual([undefined, undefined]);
  doAt('c', 'run:leave');
  doAt('b', 'run:leave');
  seek('b', 'sign');
  heroOf(w, 'a').journey!.friends!.blocks.push({ id: 'b', name: 'An' });
  expect([lobby(w, 'a')!.apart, lobby(w, 'b')!.apart]).toEqual([undefined, undefined]);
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
    expect(h.xp).toBe(20);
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
it.skipIf(!process.env.WORLD_TEST_DB)('pays every stage of every dungeon once, however often its receipt comes', () =>
  isolated(async (current, reopen) => {
    const token = await current().create('An'),
      { id } = await current().lookup(token);
    await current().command(id, 'seed', 'seed', 0, (h) => {
      h.quests.push('warden');
      Object.assign(h.journey!.stable!, { owned: ['fox'], pet: 'fox' });
      return '';
    });
    const read = async () => (await current().lookup(token)).hero;
    let stages = 0,
      xp = 0;
    for (const kind of Object.keys(expeditions) as Dungeon[]) {
      const ticket = { ...spec(0, [id]), kind },
        { fights } = expeditions[kind];
      for (const step of fights.keys()) {
        const send = (won: boolean) => {
          const passage = { ticket: { ...ticket, step }, won, earned: won ? [id] : [] };
          return current().persist([{ grants: {}, passage }], 1, []);
        };
        await send(false);
        await reopen();
        await send(false);
        expect((await read()).xp).toBe(xp);
        await send(true);
        await send(true);
        await reopen();
        await send(true);
        stages++;
        xp += spoils(kind, step, false).xp;
        // A door that was entered late must not take the player back either.
        await send(false);
        const h = await read(),
          last = step === fights.length - 1;
        expect([h.xp, h.ash, h.journey!.stable!.trips.fox]).toEqual([xp, 5 * stages, stages]);
        expect(ticketFor(h, kind, Date.now())?.step).toBe(last ? undefined : step + 1);
        expect(h.journey!.runs!.clears[kind]).toBe(Number(last));
      }
    }
    // The kiln, the palace and the three lords of the Tower.
    expect([stages, xp]).toEqual([5 + 3, 48 + 72 + 3 * 26]);
    expect((await read()).journey!.runs!.medals).toEqual(['Vân than', 'Nét chuông', ...lordKinds.map((kind) => expeditions[kind].badge)]);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('pays a helper once for each win, and starts a dropped dungeon afresh', () =>
  isolated(async (current, reopen) => {
    const tokens = [await current().create('An'), await current().create('Bình')];
    const ids: string[] = [];
    for (const token of tokens) {
      const { id } = await current().lookup(token);
      ids.push(id);
      await current().command(id, 'seed', 'seed', 0, (h) => {
        h.quests.push('warden');
        return '';
      });
    }
    const [a, b] = ids;
    const read = async (i: number) => (await current().lookup(tokens[i])).hero;
    const send = async (ticket: Ticket, won: boolean, earned: string[], guests: string[] = []) => {
      for (let n = 0; n < 2; n++) {
        await current().persist([{ grants: {}, passage: { ticket, won, earned: won ? earned : [], guests } }], 1, []);
        await reopen();
      }
    };
    const first = spec(0, [a]);
    await send(first, false, []);
    await send(first, true, [a]);
    // The first try at the second guardian pays the helper only. The next one has a ticket of its own.
    for (const earned of [[b], [a, b]]) {
      const help = spec(1, [a, b]);
      await send(help, false, [], [b]);
      expect(ticketFor(await read(0), 'kiln', Date.now())).toMatchObject({ id: help.id, step: 1 });
      await send(help, true, earned, [b]);
    }
    const [an, binh] = [await read(0), await read(1)];
    expect([an.xp, an.quests.includes('kiln'), an.journey!.runs!.clears.kiln]).toEqual([48, true, 1]);
    expect([binh.xp, binh.ash, binh.quests.includes('kiln')]).toEqual([56, 10, false]);
    expect(binh.journey!.runs).toEqual({ tickets: {}, clears: { kiln: 0, palace: 0 }, medals: [] });

    // Two stages of their own are still paid in full, and a checkpoint given up in between is not.
    const lost = spec(0, [b], true),
      again = spec(0, [b]);
    await send(lost, false, []);
    await send(lost, true, [b]);
    const { version } = await read(1);
    const drop = () => current().command(b, 'tap', 'run:drop:kiln', version, mutation('run:drop:kiln'));
    expect((await drop()).message).toBe('Lò chìm · Đã bỏ điểm lưu');
    await reopen();
    await drop();
    expect((await read(1)).journey!.runs!.tickets.kiln).toBeUndefined();
    expect((await read(1)).xp).toBe(56 + 32);
    await send(again, false, []);
    await send(again, true, [b]);
    await send({ ...again, step: 1 }, false, []);
    await send({ ...again, step: 1 }, true, [b]);
    const end = await read(1);
    expect([end.xp, end.quests.includes('kiln')]).toEqual([56 + 32 + 48, true]);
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
it('answers what others ask for while a win or an entry is being written', () => {
  const w = room(),
    { region, doAt } = w;
  doAt('a', 'run:kiln:0:solo:lead:vi');
  region.step();
  // The region now waits for the database. What b presses in this moment must not be lost.
  region.handle({ op: 'input', id: 'b', seq: 1, data: { x: 0, z: 0, keys: key.slash } });
  expect(region.zone.people.get('b')!.input.keys).toBe(key.slash);
  doAt('b', 'run:kiln:0:solo:lead:vi');
  doAt('c', 'run:nowhere');
  expect([inRun(w, 'b'), notices(w.events, 'c')]).toEqual([undefined, []]);
  region.handle({ op: 'settled' });
  expect(inRun(w, 'b')).toBeTruthy();
  expect(notices(w.events, 'c')).toHaveLength(1);
});
it('parts two who no longer want to meet instead of asking them to be ready for ever', () => {
  for (const mode of ['party', 'seek']) {
    const w = room(),
      { region, doAt } = w;
    doAt('a', 'run:kiln:0:' + mode + ':lead:vi', ['a', 'b']);
    if (mode === 'seek') {
      doAt('b', 'run:kiln:0:seek:lead:vi');
      doAt('a', 'run:seal');
    }
    expect(lobby(w, 'b')!.names, mode).toHaveLength(2);
    heroOf(w, 'a').journey!.friends!.blocks.push({ id: 'b', name: 'An' });
    region.step();
    expect([lobby(w, 'a')!.names.length, lobby(w, 'b')], mode).toEqual([1, undefined]);
    expect(notices(w.events, 'b').at(-1), mode).toContain('Đã rời hàng chờ');
    for (let i = 0; i < 31 * HZ; i++) region.step();
    for (const id of ['a', 'b'])
      expect(
        notices(w.events, id).filter((n) => n.startsWith(' ')),
        mode,
      ).toEqual([]);
  }
});
const floorOf = (r: Encounter) => r.view().ground ?? [];
/** A room of the palace whose keeper does nothing by itself. */
function still(stage: number, ids = ['a'], hard = false, seed = 4) {
  const r = new Encounter({ ...spec(stage, ids, hard), seed }, 0),
    [m] = r.enemies,
    people = ids.map((id) => r.zone.join(id, hero(), { x: court.x, z: court.z + 6 }));
  for (const p of people) p.auto = false;
  const hold = () => Object.assign(m, { next: Infinity, until: Infinity, warn: 0 });
  hold();
  const put = (p: Fighter, at: Point) => Object.assign(p, { x: at.x, z: at.z });
  /** So many ticks with these keys held by the first one. */
  const go = (ticks: number, input: Partial<Input> = {}) => {
    for (let i = 0; i < ticks; i++) {
      for (const p of people) Object.assign(p, { lastInput: r.zone.t, lastActive: r.zone.t });
      people[0].input = { x: 0, z: 0, keys: 0, ...input };
      r.zone.step();
    }
  };
  /** One blow of the keeper at somebody, answered or not. */
  const blow = (at: Fighter, from: Point, answered = false) => {
    Object.assign(m, { ...from, target: at.id, face: toward(from, at), radius: 5 });
    if (answered) Object.assign(at, { anim: 'parry_1', until: r.zone.t + 20, guard: r.zone.t - 5 });
    r.strike(m);
  };
  return { r, z: r.zone, m, people, hold, put, go, blow };
}
it('draws two lanes between the boat and the anchor, shown before they run, one each way', () => {
  for (const [seed, hard] of [
    [4, false],
    [5, false],
    [4, true],
  ] as const) {
    const { r, z, people, put, go } = still(2, ['a'], hard, seed);
    const [a] = people;
    go(1);
    const lanes = floorOf(r),
      [boat, anchor] = r.view().marks,
      berth = hard ? undefined : boat;
    expect(lanes.map((g) => [g.kind, g.blow])).toEqual([
      ['water', undefined],
      ['water', undefined],
    ]);
    for (const g of lanes) expect([g.lands - z.t, g.ends - g.lands]).toEqual([1.5 * HZ, 8 * HZ]);
    // The first one leads to the anchor and the other one back.
    if (berth) expect(Math.cos(lanes[0].face - toward(berth, anchor))).toBeGreaterThan(0.999);
    expect(Math.cos(lanes[0].face - lanes[1].face)).toBeLessThan(-0.999);
    for (const [i, g] of lanes.entries()) {
      const middle = offset(g, g.face, g.reach / 2);
      expect(covers(lanes[1 - i], middle, 0.2)).toBe(false);
      expect(distance(g, court)).toBeLessThan(12);
    }
    const drift = (g: Ground, ticks: number) => {
      const from = offset(g, g.face, 3);
      put(a, from);
      go(ticks);
      const way = distance(a, from);
      if (way > 0.01) expect(Math.cos(toward(from, a) - g.face)).toBeGreaterThan(0.99);
      return way;
    };
    expect(drift(lanes[0], HZ)).toBe(0);
    go(HZ);
    // 1.2 metres a second, against 6.4 of whoever walks.
    for (const g of lanes) expect(drift(g, HZ)).toBeCloseTo(1.2, 1);
    put(a, offset(lanes[0], lanes[0].face, 3));
    const before = { x: a.x, z: a.z },
      back = lanes[0].face + Math.PI;
    go(30, { x: Math.sin(back), z: Math.cos(back) });
    expect(distance(a, before)).toBeGreaterThan(2.5);
    // When their time is over the next pair is shown first as well, and the two have traded places.
    go(lanes[0].ends - z.t + 1);
    const next = floorOf(r);
    expect(next[0].lands - z.t).toBeGreaterThan(HZ);
    expect(covers(next[1], offset(lanes[0], lanes[0].face, 5))).toBe(true);
    expect(covers(next[0], offset(lanes[0], lanes[0].face, 5))).toBe(false);
  }
});
it('lets the boat follow whoever unties it and lights the bell only beside the anchor', () => {
  const { r, z, people, put, go } = still(2, ['a', 'b']);
  const [a, b] = people,
    { marks } = r.view(),
    [boat, anchor] = marks,
    berth = { ...boat };
  expect(boat.label).toBe('Thuyền');
  // Nobody has touched it, so it lies there and a cut at the anchor does nothing.
  const cut = (p: Fighter) => {
    put(p, anchor);
    Object.assign(p, { handCut: true, hitAt: z.t });
    r.step(z);
  };
  cut(b);
  expect([boat.x, boat.z, r.view().shield]).toEqual([berth.x, berth.z, true]);
  put(a, boat);
  go(1);
  expect(boat.done).toBe(true);
  put(a, anchor);
  put(b, offset(court, 0, -9));
  go(20);
  // It is on its way and slower than the feet of whoever leads it.
  const way = distance(boat, berth);
  expect(way).toBeGreaterThan(1);
  expect(way).toBeLessThan((20 * 6.4) / 60);
  expect(r.view().hint).toBe('Dẫn thuyền tới neo, tránh cú nện');
  cut(a);
  expect(r.view().shield).toBe(true);
  // The one who led it falls. It waits for the next hand.
  Object.assign(a, { hp: 0, dead: z.t + 999 });
  const left = { ...boat };
  go(30);
  expect(distance(boat, left)).toBeLessThan(0.7);
  put(b, boat);
  go(1);
  for (let i = 0; i < 4 * HZ && !r.view().hint.startsWith('Chuông sáng'); i++) {
    const to = toward(b, anchor);
    if (distance(b, anchor) > 0.5) put(b, offset(b, to, 6.4 / HZ));
    go(1);
  }
  expect(distance(boat, anchor)).toBeLessThan(3.4);
  cut(b);
  expect(r.view()).toMatchObject({ shield: false, hint: 'Lõi đã lộ · Tấn công' });
  // The water rests now, and comes back while the core is still open.
  expect(floorOf(r)).toEqual([]);
  go(4 * HZ);
  expect(floorOf(r)).toEqual([]);
  go(2 * HZ);
  expect(floorOf(r)).toHaveLength(2);
});
it('throws the boat back to its place when a slam reaches it, unless somebody turns the slam', () => {
  const led = () => {
    const w = still(2);
    const [a] = w.people,
      [boat, anchor] = w.r.view().marks,
      berth = { x: boat.x, z: boat.z };
    w.put(a, boat);
    w.go(1);
    w.put(a, court);
    w.go(40);
    expect(distance(boat, berth)).toBeGreaterThan(2);
    return { ...w, a, boat, anchor, berth };
  };
  const hit = led();
  hit.blow(hit.a, offset(hit.a, 0, -2));
  expect(hit.boat).toMatchObject({ ...hit.berth, done: false });
  expect(hit.r.view().hint).toBe('Thuyền bị đánh bật · Chạm lại, đỡ cú nện hoặc dẫn vòng');
  // It can be taken at once, as often as needed.
  hit.put(hit.a, hit.boat);
  hit.go(1);
  expect(hit.boat.done).toBe(true);
  const turned = led();
  turned.blow(turned.a, offset(turned.a, 0, -2), true);
  expect(turned.boat.done).toBe(true);
  const past = led();
  // Behind the back of the ferryman, and out of his reach.
  past.blow(past.a, offset(past.boat, toward(past.boat, past.a), 1));
  expect(past.boat.done).toBe(true);
  past.blow(past.a, offset(past.boat, toward(past.boat, past.a), 5.5));
  expect(past.boat.done).toBe(true);
});
it('never carries anybody into a blow that is announced, nor nearer to one, nor into fire', () => {
  const { r, z, m, people, put } = still(2);
  const [a] = people;
  for (let i = 0; i < 2 * HZ; i++) z.step();
  const lanes = floorOf(r);
  for (const g of lanes) g.ends = Infinity;
  let held = 0,
    carried = 0;
  for (const g of lanes)
    for (let along = 0.5; along < g.reach; along += 0.4)
      for (let turn = 0; turn < 6.2; turn += 0.7) {
        const at = offset(g, g.face, along);
        put(a, at);
        Object.assign(m, { ...court, warn: z.t + 30, radius: 5, face: turn, next: Infinity });
        const before = threatened(m, a, true),
          far = distance(a, m);
        z.step();
        const moved = distance(a, at) > 0;
        if (moved) carried++;
        else held++;
        if (!before) expect(threatened(m, a, true)).toBe(false);
        else expect(distance(a, m)).toBeGreaterThanOrEqual(far);
        // Out of a blow the water may take somebody. It never holds him back.
        if (moved) expect(Math.cos(toward(at, a) - g.face)).toBeGreaterThan(0.99);
      }
  // Both happened, or this would show nothing.
  expect(Math.min(held, carried)).toBeGreaterThan(30);
  const bell = still(4);
  const [b] = bell.people;
  const [x, zz] = [court.x, court.z];
  const lying = { x, z: zz, face: 0, lands: 0, ends: 999, blow: true as const };
  Object.assign(bell.r, {
    ground: [
      { ...lying, kind: 'fire', reach: 1.8 },
      { ...lying, kind: 'water', x: x - 5, face: Math.PI / 2, reach: 9, width: 3 },
    ],
  });
  bell.put(b, { x: x - 4, z: zz });
  bell.go(2 * HZ);
  expect(b.x).toBeGreaterThan(x - 2.5);
  expect(distance(b, court)).toBeGreaterThan(1.8);
  expect(b.hp).toBe(b.max);
  // Nor over the edge, not even for the length of one frame.
  const [flood] = floorOf(bell.r).filter((g) => g.kind === 'water');
  Object.assign(bell.r, { ground: [flood] });
  bell.put(b, offset(court, Math.PI / 2, 11.5));
  Object.assign(flood, { x: x + 9 });
  for (let i = 0; i < HZ; i++) {
    bell.go(1);
    expect(distance(b, court)).toBeLessThanOrEqual(12.000001);
  }
  expect(b.x).toBeGreaterThan(x + 11.8);
});
it('answers every second blow of its keeper with water, fire and ice in turn, one after the other when alone', () => {
  const rounds = (ids: string[], hard = false, phase = 0) => {
    const w = still(4, ids, hard),
      { r, z, people, put, blow, go } = w;
    Object.assign(r, { phase });
    const seen: string[][] = [];
    for (let i = 0; i < 12; i++) {
      people.forEach((p, k) => put(p, offset(court, k * 1.5, 3)));
      blow(people[0], court);
      const news = floorOf(r).filter((g) => g.lands === z.t + HZ);
      expect(news.length > 0, 'blow ' + i).toBe(i % 2 === 1);
      if (news.length) {
        seen.push(news.map((g) => g.kind));
        // Each lies under another one, and is far shorter than the second it takes to land.
        news.forEach((g, k) => expect(covers(g, people[k ? people.length - 1 : 0])).toBe(true));
        for (const g of news) expect(g.kind === 'water' ? g.width! / 2 : g.reach).toBeLessThan(6.4 / 2);
      }
      go(105);
      expect(floorOf(r).length).toBeLessThanOrEqual(6);
    }
    return seen.map((s) => s.join('+'));
  };
  const alone = ['water', 'fire', 'ice', 'water', 'fire', 'ice'];
  expect(rounds(['a'])).toEqual(alone);
  expect(rounds(['a', 'b', 'c'])).toEqual([
    'water+fire',
    'fire+ice',
    'ice+water',
    'water+fire',
    'fire+ice',
    'ice+water',
  ]);
  // The bell of the hard second half calls them back the other way.
  expect(rounds(['a'], true, 1)).toEqual([...alone].reverse());
});
it('lands a sign before the keeper announces the next blow, and calls nothing while the question stands', () => {
  const r = new Encounter(spec(4), 0),
    { zone: z } = r,
    p = z.join('0', hero(), { x: 0, z: 33 }),
    [m] = r.enemies;
  Object.assign(r.ticket, { members: ['0'] });
  let signs = 0,
    asked = 0;
  while (z.t < 60 * HZ) {
    p.lastInput = p.lastActive = z.t;
    p.hp = p.max;
    const v = r.view();
    const next = v.marks.find((g) => !g.done),
      to = !next ? m : next;
    const d = distance(p, to);
    p.input = { x: d > 1 ? (to.x - p.x) / d : 0, z: d > 1 ? (to.z - p.z) / d : 0, keys: 0 };
    // The answer is only given after twenty seconds.
    if (v.choice && z.t > 20 * HZ) r.choose(p, 'boat');
    const count = floorOf(r).length;
    z.step();
    const coming = floorOf(r).filter((g) => g.lands > z.t);
    if (coming.some((g) => g.lands === z.t + HZ)) signs++;
    if (v.choice && !r.ending) {
      asked++;
      // What each answer is worth stands beside the two buttons.
      expect(v.hint).toBe('Chọn: giữ thuyền vững chân, phá chuông lửa mau tắt');
      expect(floorOf(r).length).toBeLessThanOrEqual(count);
    }
    if (m.warn > z.t) expect(coming).toEqual([]);
  }
  expect(asked).toBeGreaterThan(10 * HZ);
  expect(signs).toBeGreaterThan(8);
});
it('pushes with water, burns with fire and slides on ice, and only whoever is still there', () => {
  /** The keeper calls this element under somebody three metres away. */
  const called = (kind: Ground['kind'], ending = '') => {
    const w = still(4);
    Object.assign(w.r, { ending: ending || undefined, tolls: ['water', 'fire', 'ice'].indexOf(kind), blows: 1 });
    const [a] = w.people;
    w.put(a, offset(court, 0, 3));
    w.blow(a, court);
    w.hold();
    const [g] = floorOf(w.r);
    expect(g.kind).toBe(kind);
    return { ...w, a, g };
  };
  const push = (ending = '') => {
    const { a, go } = called('water', ending);
    go(HZ - 1);
    expect(distance(a, court)).toBe(3);
    go(HZ);
    expect(a.hp).toBe(a.max);
    return distance(a, court) - 3;
  };
  expect(push()).toBeCloseTo(3, 0);
  expect(push('bell')).toBeCloseTo(3, 0);
  // Whoever holds the boat stands twice as firm.
  expect(push('boat')).toBeCloseTo(1.5, 0);

  const burn = (ending = '', low = 0) => {
    const { r, z, a, g, go } = called('fire', ending);
    if (low) a.hp = low;
    const full = a.hp;
    go(HZ - 1);
    expect(a.hp).toBe(full);
    go(1);
    // It neither breaks a guard nor gives the second of safety that a blow does.
    expect([a.immune > z.t, a.anim]).toEqual([false, 'idle']);
    go(5 * HZ);
    expect(floorOf(r)).toEqual([]);
    expect(g.ends - g.lands).toBe((ending === 'bell' ? 1.25 : 2.5) * HZ);
    return full - a.hp;
  };
  expect(burn()).toBe(16);
  expect(burn('boat')).toBe(16);
  expect(burn('bell')).toBe(8);
  // Fire alone never fells anybody.
  expect(burn('', 7)).toBe(6);
  // A dash goes through it, as it goes through every other blow.
  const dashed = called('fire');
  Object.assign(dashed.a, { immune: Infinity });
  dashed.go(4 * HZ);
  expect(dashed.a.hp).toBe(dashed.a.max);
  const safe = called('fire');
  safe.put(safe.a, offset(safe.g, 1, safe.g.reach + 0.1));
  safe.go(4 * HZ);
  expect(safe.a.hp).toBe(safe.a.max);

  const slide = (icy: boolean, ending = '') => {
    const { r, a, g, go, put } = called('ice', ending);
    go(HZ);
    if (!icy) Object.assign(r, { ground: [] });
    put(a, offset(g, -Math.PI / 2, 2));
    go(1);
    go(18, { x: 1 });
    const { x } = a;
    go(HZ);
    return a.x - x;
  };
  expect(slide(false)).toBe(0);
  expect(slide(true)).toBeGreaterThan(0.4);
  expect(slide(true)).toBeLessThan(1.2);
  expect(slide(true, 'boat')).toBeLessThan(slide(true));
});
it('leaves everybody the time to step out of a sign, also on ice and with a contrary lane underfoot', () => {
  for (const kind of ['water', 'fire', 'ice'] as const)
    for (const under of ['stone', 'ice'] as const)
      for (let way = 0; way < 6.2; way += 0.5) {
        const w = still(4),
          { r, z, people, put, blow, hold, go } = w,
          [a] = people;
        Object.assign(r, { tolls: ['water', 'fire', 'ice'].indexOf(kind), blows: 1 });
        put(a, offset(court, way, 1.8));
        blow(a, court);
        hold();
        const [g] = floorOf(r);
        if (under === 'ice') {
          const old = { kind: 'ice', x: a.x, z: a.z, face: 0, reach: 2.4, lands: 0, ends: z.t + 999, blow: true };
          (r as unknown as { ground: unknown[] }).ground.push(old);
        }
        // Nobody reacts before four tenths of a second. Across the water, straight out of the others.
        go(24);
        const out = kind === 'water' ? g.face + Math.PI / 2 : toward(court, a);
        while (z.t < g.lands - 1) go(1, { x: Math.sin(out), z: Math.cos(out) });
        expect(covers(g, a), [kind, under, way].join(' ')).toBe(false);
        go(1);
        expect(a.hp).toBe(a.max);
      }
});
it('tells on the page what the floor does, what is missing, and locks the doors while a command is on its way', () => {
  const h = hero();
  const page = (frame: object, busy = false, at: object = origin) => {
    const self = { ...at, id: 'a' },
      props = { hero: h, self, frame: { area: 'shore', ...frame }, busy, send() {}, track() {} };
    return renderToStaticMarkup(createElement(WorldRuns, props as never));
  };
  const buttons = (html: string) =>
    [...html.matchAll(/<button[^>]*class="button[^>]*>/g)].map(([tag]) => tag.includes('disabled'));
  expect(Object.keys(omens)).toEqual(['ferryman', 'bell', ...lordKinds]);
  for (let stage = 0; stage < 5; stage++) {
    const { kind, step } = spec(stage),
      text = omens[fightAt(kind, step)],
      run = new Encounter(spec(stage), 0).view(),
      html = page({ run });
    if (text) expect(html).toContain(shown(say(text)));
    expect(html).toContain('Rời ải');
    expect(new Set(buttons(page({ run }, true)))).toEqual(new Set([true]));
  }
  const queue = { kind: 'palace', step: 0, hard: false, language: 'vi', names: ['An'], roles: ['lead'], left: 9 };
  for (const search of [true, false]) {
    const lobby = { ...queue, ready: [false], mine: 0, search };
    expect(page({ lobby })).toContain(shown(say(omens.ferryman!)));
    expect(buttons(page({ lobby }))).toEqual([false, false]);
    expect(buttons(page({ lobby }, true))).toEqual([true, true]);
  }
  h.journey!.runs!.tickets = { palace: spec(4) };
  // Three doors and the checkpoint. A fight shuts them as the server would, and says why.
  expect(page({})).toContain(shown(say(omens.bell!)));
  expect(buttons(page({}))).toEqual([false, false, false, false]);
  expect(buttons(page({}, true))).toEqual([true, true, true, true]);
  expect(buttons(page({ combat: true }))).toEqual([true, true, true, true]);
  expect(page({ combat: true })).toContain('<p class="world-unmet">Đang giao tranh</p>');
  expect(page({})).not.toContain('world-unmet');
  expect(page({}, false, { x: 90, z: 90 })).toContain('<p class="world-unmet">Tập hợp tại Bến Đèn.</p>');
  h.quests = [];
  expect(page({})).toMatch(/<p class="world-unmet">[^<]+ để mở cửa\.<\/p>/);
});
it('names a shape for every ground, the same for the rules and for the eye', () => {
  const g = { x: 0, z: 0, lands: 0, ends: 9 };
  const lane: Ground = { ...g, kind: 'water', face: Math.PI / 2, reach: 6, width: 3 };
  // It begins at its point and runs where it faces.
  expect([0.1, 5.9, 6.1, -0.1].map((x) => covers(lane, { x, z: 0 }))).toEqual([true, true, false, false]);
  expect([1.4, 1.6, -1.4, -1.6].map((z) => covers(lane, { x: 3, z }))).toEqual([true, false, true, false]);
  const round: Ground = { ...g, kind: 'fire', face: 0, reach: 2 };
  expect([1.9, 2.1].map((z) => covers(round, { x: 0, z }))).toEqual([true, false]);
  expect(covers(round, { x: 0, z: 2.1 }, 0.2)).toBe(true);
  // A room without anything on its floor sends nothing about it.
  expect(new Encounter(spec(0), 0).view().ground).toBeUndefined();
  expect(JSON.stringify(new Encounter(spec(0), 0).view())).not.toContain('ground');
});
