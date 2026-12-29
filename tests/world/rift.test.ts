import { expect, it } from 'vitest';
import { directHunt } from '../../server/world/autoHunt';
import { Interest } from '../../server/world/interest';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { freshHero, grant } from '../../src/world/build';
import type { Fighter } from '../../src/world/hits';
import { features, unlock } from '../../src/world/journey';
import { HZ } from '../../src/world/protocol';
import { every, lasts, needed, prizes, reserves, Rift } from '../../src/world/rift';
import { say, spot, textOf } from '../../src/world/say';
import { camps, distance, nearer, offset, places, winterCamps } from '../../src/world/shore';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { Zone, type Mob } from '../../src/world/zone';
import { setup } from './hunters';
import { isolated } from './isolated';

/** A field where a rift is due, with so many people around one of its camps. */
function field(people = 1, camp = 4, area: 'shore' | 'lake' = 'shore', preview = false) {
  const z = new Zone(area, 'rift', preview),
    center = (area === 'shore' ? camps : winterCamps)[camp];
  z.rift = new Rift(0);
  const all = Array.from({ length: people }, (_, i) => z.join('p' + i, freshHero('Mơ ' + i), offset(center, i * 2.4, 3 + (i % 5))));
  return { z, all, center, camp };
}
type Field = ReturnType<typeof field>;
/** One tick in which these fight and nobody can hurt them. */
function tick({ z }: Pick<Field, 'z'>, ...busy: Fighter[]) {
  for (const p of busy) {
    p.lastActive = z.t;
    p.combat = z.t + 5 * HZ;
    p.hp = p.max;
  }
  z.step();
}
const wait = (w: Field, ticks: number, ...busy: Fighter[]) => {
  for (let i = 0; i < ticks; i++) tick(w, ...busy);
};
const open = (w: Field) => {
  wait(w, HZ, ...w.all);
  expect(w.z.rift!.camp).toBe(w.camp);
  return w.z.rift!.now!;
};
const standing = ({ z, camp, center }: Field) =>
  [...z.mobs.values()].filter((m) => z.visible(m) && !m.child && (m.extras ? m.reserveFor === camp : nearer(m.home, center, 8)));
/** One blow of each, all in the same moment. */
function strike({ z }: Pick<Field, 'z'>, m: Mob, power: number, ...by: Fighter[]) {
  for (const p of by) {
    p.lastActive = z.t;
    z.hit(m, p, power);
  }
  z['resolve'](m, z.hits.get(m)!);
  z.hits.delete(m);
}
/** Fells so many foes that the rift has raised, each by all of `by`. */
function fell(w: Field, n: number, ...by: Fighter[]) {
  const { z } = w;
  for (let i = 0; n && i < 60 * HZ; i++) {
    const now = z.rift!.now;
    if (!now || now.over) return;
    const m = standing(w).find((m) => m.born >= now.began);
    if (m) {
      n--;
      for (const p of by) Object.assign(p, offset(m, 0, 1.5));
      strike(w, m, 400, ...by);
    }
    tick(w, ...w.all);
  }
  expect(n).toBe(0);
}
const paid = (z: Zone) => z.settlements.splice(0).flatMap((s) => Object.entries(s.grants));
const won = (z: Zone) => paid(z).filter(([, r]) => r.kind === 'rift');

it('waits for somebody who fights at a camp, and stands up more foes there than the camp has', () => {
  const w = field();
  const [p] = w.all;
  Object.assign(p, places.dummy);
  wait(w, 5 * HZ, p);
  expect(w.z.rift).toMatchObject({ next: 0, now: undefined });
  Object.assign(p, offset(w.center, 0, 3));
  // Standing beside a camp with idle hands is no fight, even if its foes strike him.
  p.lastActive = -16 * HZ;
  for (let i = 0; i < 2 * HZ; i++) w.z.step();
  expect(w.z.rift!.camp).toBeUndefined();
  const now = open(w);
  expect(now).toMatchObject({ camp: 4, step: 0, felled: 0, need: needed(0, 1), got: {} });
  expect(w.z.rift!.next).toBe(now.began + every);
  // They stand up within the time it takes to read the line.
  wait(w, 2 * HZ, p);
  expect(standing(w)).toHaveLength(4 + reserves(1));
});
it('does not open in an empty field, for a hunt that goes on by itself, or beside a gate that is being broken', () => {
  const nobody = field(0);
  wait(nobody, 20 * HZ);
  expect(nobody.z.rift!.now).toBeUndefined();
  const auto = field();
  auto.all[0].trip = { route: [4] } as unknown as Fighter['trip'];
  wait(auto, 3 * HZ, ...auto.all);
  expect(auto.z.rift!.now).toBeUndefined();
  const gate = field();
  Object.assign(gate.z.gate, { phase: 'calling', end: 10 * HZ });
  wait(gate, 3 * HZ, ...gate.all);
  expect(gate.z.rift!.now).toBeUndefined();
});
it('fills the bar with foes felled and pays what it shows, at most five times', () => {
  const w = field(),
    { z } = w,
    [p] = w.all;
  const { began } = open(w);
  for (const [step, prize] of prizes.entries()) {
    const need = needed(step, 1);
    expect(z.rift!.view(z, p)).toMatchObject({ camp: 4, step, felled: 0, need, got: step });
    fell(w, need - 1, p);
    expect(won(z)).toEqual([]);
    expect(z.rift!.view(z, p)).toMatchObject({ step, felled: need - 1 });
    fell(w, 1, p);
    const [[id, r], ...more] = won(z);
    expect([id, more]).toEqual(['p0', []]);
    expect(r).toMatchObject({ kind: 'rift', prize: step, source: 'rift/shore/rift/' + began + '/' + step });
    const h = freshHero('An');
    grant(h, { ...r, family: 'slash' });
    expect([h.xp, h.ash, h.mastery.slash]).toEqual([prize.xp ?? 0, prize.ash ?? 0, prize.xp ?? 0]);
  }
  // Five are all there are. It closes with the last of them, and whatever it raised is gone.
  expect(z.rift!.camp).toBeUndefined();
  expect(z.rift!.view(z, p)).toMatchObject({ left: 0, step: 5, got: 5 });
  expect(standing(w).every((m) => m.born < z.rift!.now!.began)).toBe(true);
  wait(w, 7 * HZ, p);
  expect(z.rift!.view(z, p)).toBeUndefined();
  expect(z.rift).toMatchObject({ next: began + every, now: undefined });
}, 20_000);
it('is over after a minute, whatever the bar has given, and the next one is ten minutes after the last', () => {
  const w = field(),
    { z } = w,
    { began } = open(w);
  fell(w, needed(0, 1), ...w.all);
  expect(won(z)).toHaveLength(1);
  while (z.t < began + lasts) tick(w, ...w.all);
  expect(z.rift!.view(z, w.all[0])).toMatchObject({ left: 0, got: 1 });
  expect(standing(w).some((m) => m.born >= began)).toBe(false);
  expect(won(z)).toEqual([]);
  let opened = 0;
  while (z.t < began + every - 1) {
    tick(w, ...w.all);
    if (z.rift!.camp !== undefined) opened++;
  }
  expect(opened).toBe(0);
  wait(w, HZ + 1, ...w.all);
  expect(z.rift!.now!.began).toBeGreaterThanOrEqual(began + every);
}, 20_000);
it('leaves what stood in the camp before as it was: it pays as ever, and fills the bar too', () => {
  const w = field(),
    { z } = w,
    [p] = w.all,
    now = open(w);
  const old = standing(w).filter((m) => m.born < now.began);
  expect(old).toHaveLength(4);
  strike(w, old[0], 400, p);
  expect(paid(z)).toEqual([['p0', expect.objectContaining({ kind: 'mob' })]]);
  expect(now.felled).toBe(1);
  // The next one in its place is there for the rift alone.
  fell(w, 3, p);
  expect(paid(z)).toEqual([]);
  expect(now.felled).toBe(4);
  // Three that nobody has touched stay when it closes.
  while (!now.over) tick(w, p);
  expect(standing(w).map((m) => m.id)).toEqual(old.slice(1).map((m) => m.id));
});
it('gives to all who had a hand in the bar, on their feet or not, and to nobody else', () => {
  const w = field(5),
    { z } = w,
    [a, b, fallen, gone, idle] = w.all;
  const now = open(w),
    need = now.need;
  expect(need).toBe(needed(0, 5));
  fell(w, 1, a, b, fallen, gone);
  // Somebody whose sword goes out by itself has struck one too.
  const auto = z.join('auto', freshHero('Lan'), offset(w.center, 1, 3)),
    m = standing(w).find((m) => m.born >= now.began)!;
  auto.trip = { run: 'x', start: 0 } as unknown as Fighter['trip'];
  strike(w, m, 1, auto);
  fell(w, need - 2, a);
  Object.assign(fallen, { hp: 0, dead: z.t + 8 * HZ });
  w.all.splice(2, 1);
  z.remove(gone.id);
  fell(w, 1, a);
  const got = won(z);
  expect(got.map(([id]) => id).sort()).toEqual([a.id, b.id, fallen.id].sort());
  expect(new Set(got.map(([, r]) => r.source)).size).toBe(1);
  expect(z.rift!.view(z, idle)).toMatchObject({ got: 0 });
  // A bar is shared by those who filled this one. Only one of them goes on, and what the others have stays theirs.
  fell(w, now.need, a);
  expect(won(z).map(([id]) => id)).toEqual([a.id]);
  expect(z.rift!.view(z, b)).toMatchObject({ got: 1 });
}, 20_000);
it('makes the bar longer for a crowd and stands up no more foes than a crowd finds there anyway', () => {
  const w = field(40),
    { z } = w,
    now = open(w);
  expect(now.need).toBe(needed(0, 40));
  expect(needed(0, 40)).toBe(needed(0, 4));
  let most = 0,
    seen = 0;
  const page = new Interest();
  for (let i = 0; i < 10 * HZ; i++) {
    for (const m of standing(w).slice(0, 3)) strike(w, m, 30, w.all[i % 40]);
    tick(w, ...w.all);
    most = Math.max(most, standing(w).length);
    if (i % 4) continue;
    const frame = page.frame(z, w.all[0], 0);
    if (frame.full) seen = Math.max(seen, frame.actors.filter((a) => a[1] !== 'ronin').length);
    z.events.length = 0;
  }
  expect(most).toBeLessThanOrEqual(12);
  // Everybody who struck anything has a part in it, and they stand up although there is no free spot.
  fell(w, now.need, ...w.all);
  expect(won(z).length).toBeGreaterThanOrEqual(40);
  // The camps beside it are as ever.
  expect(seen).toBeLessThanOrEqual(12 + 3 * 4 + 1);
}, 30_000);
it('goes on after a restart and never pays the same bar twice', () => {
  const w = field(1, 7, 'shore', true),
    { z } = w,
    [p] = w.all;
  open(w);
  fell(w, needed(0, 1) - 1, p);
  const before = structuredClone(z.snapshot()),
    t = z.t;
  fell(w, 1, p);
  const [[, first]] = won(z);
  // The process stopped before that was written, so its last foe has to be felled once more.
  const again = Zone.resume(JSON.parse(JSON.stringify(before)), t, true);
  again.rift = Rift.from(t, before.rift);
  const body = again.join('p0', freshHero('Mơ'), offset(w.center, 0, 3));
  const next = { ...w, z: again, all: [body] };
  expect(again.rift.view(again, body)).toMatchObject({ camp: 7, step: 0, felled: needed(0, 1) - 1 });
  fell(next, 1, body);
  expect(won(again)).toEqual([['p0', expect.objectContaining({ source: first.source })]]);
  // A release from before it knows nothing of it, and whatever was raised is out of sight as soon as it is left alone.
  const older = Zone.resume(JSON.parse(JSON.stringify({ ...before, rift: undefined })), t);
  for (let i = 0; i < 10 * HZ; i++) older.step();
  expect(standing({ ...w, z: older }).length).toBeLessThanOrEqual(4);
  expect(older.snapshot()).not.toHaveProperty('rift');
  // The first one after it is another one, so what it brings has a name that nobody has been paid for.
  older.rift = new Rift(older.t);
  const later = { ...w, z: older, all: [older.join('p0', freshHero('Mơ'), offset(w.center, 0, 3))] };
  fell(later, open(later).need, ...later.all);
  expect(won(older)).toEqual([['p0', expect.objectContaining({ prize: 0, source: expect.not.stringContaining(first.source) })]]);
}, 20_000);
it('sends a hunt that goes on by itself out of it, and pays it nothing', () => {
  const { z, p, h } = setup(),
    hand = z.join('hand', freshHero('Mơ'), offset(camps[1], 0, 2));
  z.rift = new Rift(0);
  Object.assign(p, offset(camps[1], 1, 3));
  p.trip = {
    ...{ run: 'x', start: 0, index: 0, end: 20 * 60 * HZ, target: '', why: '', empty: 0, retry: 0, waits: 0, passed: 0 },
    ...{ route: [1, 0], minutes: 20, retreat: 40, radius: 12, cast: true, loop: true, gatherAt: Infinity, stall: 0, nearest: Infinity },
  } as unknown as Fighter['trip'];
  let near = 0;
  const w = { z };
  for (let i = 0; i < 20 * HZ; i++) {
    p.lastInput = z.t;
    directHunt(z, p);
    p.hp = p.max;
    tick(w, hand);
    if (i > 8 * HZ) near = Math.max(near, distance(p, camps[1]) < 15 ? 1 : 0);
  }
  expect(z.rift.camp).toBe(1);
  expect([near, h.xp]).toEqual([0, 0]);
  expect(paid(z).filter(([id, r]) => id === p.id && r.kind === 'rift')).toEqual([]);
  // One that has no other camp waits beside it for longer than an empty camp may take, and is not sent home.
  Object.assign(p.trip!, { route: [1], index: 0, empty: 0, target: '' });
  for (let i = 0; i < 38 * HZ; i++) {
    p.lastInput = z.t;
    directHunt(z, p);
    p.hp = p.max;
    tick(w, hand);
  }
  expect(z.rift.camp).toBe(1);
  expect(p.trip).toMatchObject({ why: '', target: '' });
});
it('opens on the ice lake too', () => {
  const w = field(1, 2, 'lake');
  open(w);
  wait(w, 2 * HZ, ...w.all);
  expect(standing(w)).toHaveLength(4 + reserves(1));
});

/** A region with one fighter at a camp. */
function region(on: boolean) {
  const events: RegionEvent[] = [];
  const r = new Region({ area: 'shore', limit: 4, saved: null, ...(on && { rift: true as const }) }, (e) => events.push(e));
  const hero = freshHero('An');
  unlock(hero, [...features], 0);
  r.handle({ op: 'join', seats: [{ id: 'a', hero, receipt: '', place: { ...initial(), ...offset(camps[4], 0, 2) }, epoch: '1', connected: true }] });
  r.handle({ op: 'join', seats: [{ id: 'far', hero, receipt: '', place: { ...initial(), ...places.dummy }, epoch: '1', connected: true }] });
  const p = r.zone.people.get('a')!;
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      tick({ z: { step: () => r.step(), get t() { return r.zone.t; } } as Zone }, p);
      if (events.some((e) => e.op === 'persist' && e.blocking)) r.handle({ op: 'settled' });
    }
  };
  return { r, p, events, run };
}
it('is told to everybody in the field in one line, and shown on the page of whoever is near and of whoever is not', () => {
  const { r, events, run } = region(true);
  expect(r.zone.rift!.next).toBe(every);
  // Nothing is saved before one opens, so a release may be started and taken back without a trace.
  expect(r.zone.snapshot()).not.toHaveProperty('rift');
  r.zone.rift!.next = 0;
  run(2 * HZ);
  const line = textOf(say('rift.opens', { place: spot('shore', 'camp4') }));
  const told = events.filter((e) => e.op === 'notice' && e.message === line);
  expect(told.map((e) => e.op === 'notice' && e.id)).toEqual(['a', 'far']);
  const frames = events.findLast((e) => e.op === 'frames')!;
  const seen = Object.fromEntries(
    (frames.op === 'frames' ? frames.updates : []).map((u) => [u.id, u.payload && decodeFrame(u.payload as Uint8Array).rift]),
  );
  expect(seen.a).toMatchObject({ camp: 4, left: 59, step: 0, need: needed(0, 1), got: 0 });
  expect(seen.far).toEqual({ camp: 4, left: 59 });
  expect(r.zone.snapshot().rift).toMatchObject({ camp: 4, step: 0 });
});
it('leaves no trace while it is off', () => {
  const { r, p, events, run } = region(false);
  run(3 * HZ);
  expect(r.zone.rift).toBeUndefined();
  const frame = new Interest().frame(r.zone, p, 0);
  expect(frame).not.toHaveProperty('rift');
  expect(encodeFrame(frame)).toBeTruthy();
  for (const e of events) if (e.op === 'persist') expect(e.state).not.toHaveProperty('rift');
});
it.skipIf(!process.env.WORLD_TEST_DB)('is written once, however often it comes, and the books agree', () =>
  isolated(async (current, reopen) => {
    const token = await current().create('An'),
      { id } = await current().lookup(token);
    expect(current().rifts).toBe(true);
    await current().reconcile();
    for (const step of prizes.keys())
      for (let n = 0; n < 2; n++) {
        await current().persist([{ grants: { [id]: { kind: 'rift', prize: step, source: 'e/shore/rift/1/' + step, family: 'slash' } } }], 1, []);
        if (!n) await reopen();
      }
    const sum = (what: 'xp' | 'ash') => prizes.reduce((all, p) => all + (p[what] ?? 0), 0);
    const { hero, said } = await current().lookup(token);
    expect([hero.xp, hero.ash]).toEqual([sum('xp'), sum('ash')]);
    expect(said?.[0]).toEqual({ code: 'rift.prize', params: { n: 5, all: 5 } });
    await current().reconcile();
    expect(current().books.report).toMatchObject({ ok: true, wrongReceipts: 0, ash: { gained: sum('ash'), difference: 0 } });
    await reopen('realm');
    expect(current().rifts).toBe(false);
  }),
);
