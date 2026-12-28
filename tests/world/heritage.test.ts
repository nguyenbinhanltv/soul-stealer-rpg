import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { freshHero, resolveHero } from '../../src/world/build';
import { applyField, unlock, features, journeyCommand } from '../../src/world/journey';
import {
  afloat,
  lampLimit,
  display,
  scene,
  trophies,
  echoLoot,
  echoRun,
  heritage,
  wick,
} from '../../src/world/heritage';
import { places } from '../../src/world/shore';
import { passage, type Passage } from '../../src/world/runs';
import { Hall, newHall } from '../../server/world/hall';
import { isolated } from './isolated';
const dock = { ...places.dock, area: 'shore' as const },
  dummy = { ...places.dummy, area: 'shore' as const };
const setup = (name = 'Tâm') => {
  const h = freshHero(name);
  h.linked = true;
  h.xp = 108000;
  h.quests.push('lake');
  unlock(h, [...features], 108000);
  const j = h.journey!,
    b = heritage(h)!;
  j.story.choices = [0, 0, 0, 0, 0, 1];
  j.story.lamp = 2;
  const command = (cmd: string, p = dock) => journeyCommand(h, p, 'memory:' + cmd, Date.now());
  return { h, j, b, command };
};
const run = (stage: number): Passage => ({
  ticket: {
    kind: stage < 2 ? 'kiln' : 'palace',
    step: stage < 2 ? stage : 2,
    hard: false,
    v: 1,
    id: 'f',
    members: ['a'],
    seed: 7,
    expires: 1,
  },
  won: true,
  earned: ['a'],
  proof: { a: { solved: true, defended: true, ticks: 1200, hits: 1 } },
});
it('tracks individual methods, both presets and a second accessible crossing with no expiry', () => {
  const { h, b, command } = setup();
  for (const kind of ['lure', 'cut', 'guard'] as const) applyField(h, { kind, id: 'a', source: kind, place: 'camp5' });
  echoLoot(h, { kind: 'mob', camp: 5, source: 'm' });
  h.active = 2;
  echoLoot(h, { kind: 'mob', camp: 5, source: 'a', automatic: { run: 'x', seconds: 6 } });
  expect(b.keeps).toEqual([]);
  echoLoot(h, { kind: 'mob', camp: 5, source: 'b' });
  expect(b.keeps).toEqual([0]);
  expect(() => command('route:bridge:0:0', dummy)).toThrow();
  applyField(h, { kind: 'light', winter: true, id: 'a', source: 'x' });
  expect(() => command('route:bridge:0:0')).toThrow();
  command('route:bridge:0:1', dummy);
  expect(b.waters.study).toBe(0);
  command('route:bridge:0:0', dummy);
  command('route:bridge:1:1', dummy);
  expect(b.keeps).toEqual([0, 1]);
  expect(() => command('route:bridge:1:1', dummy)).toThrow();
});
it('rejects changing the kiln setup, passenger credit, missed timing and duplicate lanterns', () => {
  const { h, b, command } = setup();
  echoRun(h, 'a', run(0), 500);
  h.active = 1;
  echoRun(h, 'a', run(1), 600);
  expect(b.fire).toBe(false);
  h.active = 0;
  const second = run(1);
  second.proof!.a.solved = false;
  echoRun(h, 'a', second, 650);
  expect(b.fire).toBe(false);
  echoRun(h, 'a', run(1), 700);
  expect(b.fire).toBe(true);
  const last = run(4);
  last.proof!.a.defended = false;
  echoRun(h, 'a', last, 800);
  expect(() => command('light')).toThrow();
  echoRun(h, 'a', run(4), Date.UTC(2026, 5, 30));
  command('light');
  expect(() => command('light')).toThrow();
  const copy = structuredClone(b.volumes['2026-06']);
  last.ticket.hard = true;
  last.proof!.a.defended = true;
  echoRun(h, 'a', last, Date.UTC(2026, 6, 1));
  command('light');
  last.ticket.members.push('b');
  echoRun(h, 'a', last, Date.UTC(2026, 6, 1));
  command('light');
  expect(b.volumes['2026-06']).toEqual(copy);
  expect(Object.keys(b.volumes['2026-07'])).toEqual(['hard', 'hardParty']);
  expect(b.keeps).toEqual([2, 3]);
});
it('keeps the first valve of this visit when a mixed party goes on with a fresh ticket', () => {
  const walk = (again: number) => {
    const { h, b } = setup();
    h.quests.push('warden');
    const at = (step: number, id: string, won: boolean): Passage => {
      const e = run(step);
      Object.assign(e.ticket, { id, expires: Date.now() + 3600000 });
      return won ? e : { ...e, won, earned: [], proof: undefined };
    };
    passage(h, 'a', at(0, 'mine', false));
    passage(h, 'a', at(0, 'mine', true));
    passage(h, 'a', at(again, 'ours', false));
    if (!again) {
      // A second visit has to turn its own first valve.
      const late = at(0, 'ours', true);
      late.proof!.a.solved = false;
      passage(h, 'a', late);
    }
    passage(h, 'a', at(1, 'ours', true));
    return b.fire;
  };
  expect(walk(1)).toBe(true);
  expect(walk(0)).toBe(false);
});
it('decouples personal story, feature gates, keepsakes and a copy shown at the guild', () => {
  const { h, j, b, command } = setup(),
    other = setup('Lam').h;
  other.journey!.story.lamp = 4;
  const data = newHall(),
    people = new Map([
      ['a', { id: 'a', hero: h }],
      ['b', { id: 'b', hero: other }],
    ]);
  const act = (id: string, cmd: string) =>
    new Hall(
      data,
      people,
      { id, key: randomUUID(), cmd, version: 0, dock: ['a', 'b'], near: ['a', 'b'] },
      Date.now(),
    ).perform();
  act('b', 'guild:create:1:Đông Sơn');
  act('b', 'guild:invite:a');
  act('a', 'guild:join:' + data.guilds[0].id);
  expect(() => command('show:4')).toThrow();
  command('show:5');
  act('a', 'guild:exhibit');
  expect(data.guilds[0].members[1].display).toBe('Hoa thuyền');
  expect(display(other)).toBeUndefined();
  expect(scene(other)).toBe(4);
  act('a', 'guild:leave');
  expect(display(h)).toBe(5);
  b.keeps = [0, 1, 2, 3];
  j.school!.best[3] = 780;
  unlock(h, ['realm', 'story'], 0);
  expect(display(h)).toBeUndefined();
  expect(scene(h)).toBe(2);
  expect(trophies(h)).toContain(5);
  expect(() => command('pass')).toThrow();
  unlock(h, [...features], 0);
  command('pass');
  expect(() => command('pass')).toThrow();
  expect(b.keeps).toEqual([0, 1, 2, 3, 4]);
  expect(h.xp).toBe(108000);
});
it('closes the new route alone when the echoes are switched off, and leaves the first four memories open', () => {
  const { h, j, b, command } = setup(),
    now = Date.now();
  b.keeps = [0, 1, 2];
  j.school!.best[3] = 780;
  h.ash = 240;
  command('show:5');
  const shown = () => [display(h), scene(h), wick(h), afloat(h), trophies(h)];
  const before = shown();
  unlock(h, features.filter((f) => f !== 'echoes'), 0);
  // The dock looks as it did, and what stands there can still be changed.
  expect(shown()).toEqual(before);
  command('hide');
  expect(display(h)).toBeUndefined();
  command('show:0');
  command('lamp:0');
  expect([display(h), afloat(h)]).toEqual([0, 1]);
  // The last of the four is still to be had.
  echoRun(h, 'a', run(2), now);
  command('light');
  expect(b.keeps).toEqual([0, 1, 2, 3]);
  const kept = structuredClone(b),
    told = structuredClone(j.story);
  expect(() => command('pass')).toThrow('Hoàn tất bốn hồi');
  expect(b).toEqual(kept);
  expect(j.story).toEqual(told);
  // Nothing else was missing for the route.
  unlock(h, [...features], 0);
  command('pass');
  expect(b.keeps).toEqual([0, 1, 2, 3, 4]);
});
it('shows where the wick went from the first answer on, only to the one who gave it', () => {
  const { h, j } = setup();
  j.story.lamp = 0;
  j.story.choices = [];
  expect(wick(h)).toBeUndefined();
  for (const answer of [0, 1]) {
    j.story.choices = [answer];
    // Long before the ending has anything to show.
    expect([wick(h), scene(h)]).toEqual([answer, 0]);
  }
  unlock(h, features.filter((f) => f !== 'story'), 0);
  expect(wick(h)).toBeUndefined();
  for (const nobody of [undefined, freshHero('Mới')]) expect(wick(nobody)).toBeUndefined();
});
it.skipIf(!process.env.WORLD_TEST_DB)(
  'records the winning encounter, ending and monthly best once after database recovery',
  () =>
    isolated(async (current, reopen) => {
      const token = await current().create('Võ'),
        { id } = await current().lookup(token);
      await current().command(id, 'seed', 'seed', 0, (h) => {
        h.quests.push('kiln');
        return '';
      });
      const e = run(4);
      e.ending = 'bell';
      e.ticket.id = randomUUID();
      e.ticket.members = e.earned = [id];
      e.proof = { [id]: e.proof!.a };
      const win = () => current().settle({ grants: {}, passage: e }, 1250);
      await win();
      await reopen();
      await win();
      const prior = (await current().lookup(token)).hero;
      expect(prior.quests).toContain('run-bell');
      await current().command(id, 'light', 'light', prior.version, (h) =>
        journeyCommand(h, dock, 'memory:light', Date.now()),
      );
      await reopen();
      const h = (await current().lookup(token)).hero;
      expect(heritage(h)?.keeps).toEqual([3]);
      expect(h.journey!.runs!.clears.palace).toBe(1);
    }),
);
it('sells twelve lights for ash alone, one price each, and hides them without losing any', () => {
  const { h, b, command } = setup();
  const strength = JSON.stringify(resolveHero(h));
  h.ash = 239;
  expect(() => command('lamp:0')).toThrow(/Thiếu 1 tro/);
  h.ash = 20000;
  h.xp = 32999;
  expect(() => command('lamp:0')).toThrow(/33\.000/);
  h.xp = 108000;
  expect(() => command('lamp:0', { ...places.shrine, area: 'shore' })).toThrow(/Bến Đèn/);
  for (let i = 0; i < lampLimit; i++) {
    command('lamp:' + i);
    // A repeated tap names a light that already floats.
    expect(() => command('lamp:' + i)).toThrow();
  }
  expect(h.ash).toBe(20000 - (240 * lampLimit * (lampLimit + 1)) / 2);
  expect(() => command('lamp:12')).toThrow(/mười hai/);
  command('lamps');
  expect(afloat(h)).toBe(0);
  expect(b.lamps).toBe(lampLimit);
  command('lamps');
  expect(afloat(h)).toBe(lampLimit);
  unlock(h, ['realm', 'story', 'stature'], 0);
  expect(afloat(h)).toBe(0);
  expect(JSON.stringify(resolveHero(h))).toBe(strength);
});
