import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { unlock, features } from '../../src/world/journey';
import { player, type Fighter } from '../../src/world/hits';
import { key, neutral, HZ } from '../../src/world/protocol';
import { Practice, Dojo } from '../../server/world/dojo';
import { lessonFor, school, solveLesson, validLesson } from '../../src/world/teaching';
import { places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import { Hall, newHall } from '../../server/world/hall';
import { isolated } from './isolated';
function person(name: string, xp = 0) {
  const h = freshHero(name);
  h.xp = xp;
  h.linked = true;
  unlock(h, [...features], xp);
  return h;
}
function solve(r: Practice) {
  const { z, actor: p, dummy: m } = r;
  while (z.t < r.end) {
    const view = r.view(),
      wait = m.warn - z.t;
    let keys = 0;
    if (view.step === 1) keys = wait === 3 ? key.dash : view.response && p.cast <= z.t ? key.cast : 0;
    else if (view.response) keys = p.until <= z.t + 1 ? key.slash : 0;
    else keys = wait === 4 ? key.slash : 0;
    p.input = { ...neutral(), keys };
    p.lastInput = z.t;
    if (r.step()) return true;
  }
  return false;
}
it.each([0, 1, 2, 3])('finishes loan practice %i with normal controls and no permanent change to gear', (k) => {
  const h = person('Tầm', 120000),
    p = player('a', h),
    before = structuredClone(h);
  const r = new Practice(lessonFor(h, String(k)), p, 14000);
  expect(r.p.hero.xp).toBe(0);
  expect(solve(r), JSON.stringify([r.view(), r.p.x, r.p.z, r.z.events.slice(-6)])).toBe(true);
  expect(h).toEqual(before);
  expect(r.z.settlements).toHaveLength(0);
  expect(r.p.hero.mastery).toEqual(freshHero('Tầm').mastery);
});
it.each([0, 1, 2, 3].flatMap((form) => [0, 1].map((tip) => [form, tip])))(
  'shows lesson %i with hint %i by the same rules, again and again, and leaves nothing behind',
  (form, tip) => {
    const h = person('Tầm', 120000),
      z = new Zone('shore', 'demo'),
      p = z.join('a', h, places.dummy),
      seat: { p: Fighter; parked?: Fighter; interest: Interest } = { p, interest: new Interest() },
      notes: string[] = [];
    p.session = true;
    const before = structuredClone(h);
    const dojo = new Dojo(z, new Map([['a', seat]]), (_, note) => notes.push(note));
    dojo.start('a', 'show:' + form + ':' + tip);
    const r = dojo.active('a')!;
    const seen: string[] = [],
      steps = new Set<number>();
    let shown = 0,
      paused = false;
    while (dojo.active('a')) {
      const now = r['again'] > 0;
      if (now && !paused) shown++;
      paused = now;
      steps.add(r.view().step);
      // Whatever the pupil presses does not reach the lesson, except walking about.
      Object.assign(r.p, { input: { x: Math.sin(r.z.t / 10), z: Math.cos(r.z.t / 10), keys: 7 }, lastInput: r.z.t });
      dojo.step();
      for (const e of r.z.effectsFor(r.p)) if (!e.remote) seen.push(e.type);
      dojo.clearEvents();
      z.t++;
    }
    expect(shown).toBeGreaterThanOrEqual(3);
    expect([...steps]).toEqual(form === 3 ? [0, 1, 2] : [form]);
    expect(seen).toEqual([]);
    expect(r.actor.hp).toBe(r.actor.max);
    expect(z.settlements).toHaveLength(0);
    expect(h).toEqual(before);
    expect(seat.p).toBe(p);
    expect(notes).toEqual(['Thầy Giang đã diễn xong · Tới lượt bạn']);
  },
);
it('hands the sword over in the middle of a demonstration, for the same lesson', () => {
  const h = person('Tầm'),
    z = new Zone('shore', 'demo'),
    p = z.join('a', h, places.dummy),
    seat: { p: Fighter; parked?: Fighter; interest: Interest } = { p, interest: new Interest() };
  p.session = true;
  const dojo = new Dojo(z, new Map([['a', seat]]), () => {});
  expect(() => dojo.take('a')).toThrow('Chưa có bài mẫu');
  expect(() => dojo.start('a', 'show:4:0')).toThrow('Chọn bài luyện');
  expect(() => dojo.start('a', 'show:letter')).toThrow('Chưa nhận bài');
  h.journey!.school!.received = {
    peer: { id: 'b', name: 'Bình' },
    lesson: { v: 1, form: 2, tip: 1, loan: 'base', key: 'k' },
    accepted: true,
  };
  dojo.start('a', 'show:letter');
  expect(dojo.active('a')!.view()).toMatchObject({ demo: true, form: 2 });
  for (let i = 0; i < 100; i++) dojo.step();
  dojo.take('a');
  const r = dojo.active('a')!;
  expect(r.view()).toMatchObject({ form: 2, left: 60 });
  expect(r.view().demo).toBeUndefined();
  expect(r.lesson).toMatchObject({ key: 'k', tip: 1 });
  expect(() => dojo.take('a')).toThrow();
  expect(solve(r)).toBe(true);
  dojo.stop('a');
  dojo.start('a', 'show:letter');
  delete h.journey!.school!.received;
  dojo.step();
  expect(dojo.active('a')).toBeUndefined();
  expect(seat.p).toBe(p);
});
it('lets a pupil opt in and share a time once. Blocking revokes both copies and stops the active drill', () => {
  const h = person('Tầm', 80000),
    learner = person('An');
  const people = new Map([
      ['a', { id: 'a', hero: h }],
      ['b', { id: 'b', hero: learner }],
    ]),
    data = newHall();
  const act = (id: string, cmd: string) =>
    new Hall(
      data,
      people,
      { id, key: randomUUID(), cmd, version: 0, dock: ['a', 'b'], near: ['a', 'b'] },
      Date.now(),
    ).perform();
  expect(() => act('a', 'teach:invite:b:0:1')).toThrow();
  solveLesson(h, { id: 'a', attempt: 'x', lesson: lessonFor(h, '0'), ticks: 320 });
  expect(() => act('a', 'teach:invite:a:0:0')).toThrow();
  act('a', 'teach:invite:b:0:1');
  expect(() => lessonFor(learner, 'letter')).toThrow();
  act('b', 'teach:accept:a');
  const l = lessonFor(learner, 'letter');
  solveLesson(learner, { id: 'b', attempt: 'y', lesson: l, ticks: 340 });
  expect(school(h)?.sent?.solved).toBeUndefined();
  act('b', 'teach:reply:a');
  expect(() => act('b', 'teach:reply:a')).toThrow();
  expect(school(h)?.sent?.solved).toBe(340);
  expect(h.seals).toBe(0);
  const z = new Zone('shore', 'first'),
    p = z.join('b', learner, places.dummy),
    seats = new Map([['b', { p, interest: new Interest() }]]);
  const dojo = new Dojo(z, seats, () => {});
  dojo.start('b', 'letter');
  expect(z.people.size).toBe(0);
  act('b', 'safe:block:a');
  dojo.step();
  expect(z.people.get('b')).toBe(p);
  expect(validLesson(learner, l)).toBe(false);
  expect(school(learner)?.best[0]).toBe(340);
  expect(school(h)?.sent).toBeUndefined();
  expect(() => act('a', 'teach:invite:b:0:1')).toThrow();
  unlock(learner, ['realm'], 0);
  expect(() => lessonFor(learner, '0')).toThrow();
});
it.skipIf(!process.env.WORLD_TEST_DB)('persists the same result once even if a practice worker retries', () =>
  isolated(async (current, reopen, admin) => {
    const token = await current().create('Sơn'),
      { id, hero } = await current().lookup(token);
    const lesson = lessonFor(hero, '3'),
      attempt = randomUUID();
    const stamp = { grants: {}, practice: { id, lesson, attempt, ticks: 15 * HZ } };
    await current().settle(stamp, 2000);
    await reopen();
    await current().settle(stamp, 2100);
    const v = (await current().lookup(token)).hero;
    expect(v.journey?.school?.best[3]).toBe(900);
    expect(v.seals).toBe(0);
    expect((await admin.query("select * from world_receipt where source like 'practice/%'")).rows).toHaveLength(1);
  }),
);
