import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero } from '../../src/world/build';
import { unlock, features } from '../../src/world/journey';
import { player } from '../../src/world/hits';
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
  const { z, p, dummy: m } = r;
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
