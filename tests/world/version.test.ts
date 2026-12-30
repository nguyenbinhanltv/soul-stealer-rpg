/** Who is spoken to in which version of the protocol, and what a page hears that knows another one. */
import { expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { WorldStore } from '../../server/world/store';
import { freshHero } from '../../src/world/build';
import { features, spokenTo, unlock } from '../../src/world/journey';
import { FORMER, known, VERSION } from '../../src/world/protocol';
import { fighter, type Town } from './household';
import { isolated } from './isolated';
import { town, type Browser } from './browsers';

const url = process.env.WORLD_TEST_DB;

it('speaks the newest version only to those who have the four slots', () => {
  const speaks = (on: (typeof features)[number][]) => {
    const h = freshHero('An');
    unlock(h, on, 0);
    return spokenTo(h);
  };
  expect([spokenTo(freshHero('An')), speaks(['realm', 'classes']), speaks(features.filter((f) => f !== 'skills'))]).toEqual([FORMER, FORMER, FORMER]);
  // Without the realm none of its parts is open.
  expect([speaks(['skills']), speaks(['realm', 'skills']), speaks([...features])]).toEqual([FORMER, VERSION, VERSION]);
  const store = (modes?: string, preview?: string) => new WorldStore('postgres://nobody', () => {}, modes, preview).version;
  expect([store(), store('realm,classes'), store('realm,skills', 'somebody')]).toEqual([FORMER, FORMER, FORMER]);
  expect([store('realm,skills'), store('all')]).toEqual([VERSION, VERSION]);
  expect([2, 3, 1, 4, '3', undefined].map(known)).toEqual([true, true, false, false, false, false]);
});

/** What a page of this version is told first, and how it ends. */
const knock = (t: Town, b: Browser, v: string) =>
  new Promise<{ op?: string; message?: string; said?: unknown; code?: number }>((done) => {
    const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + v, { origin: t.origin, headers: { cookie: b.cookie } });
    let first: { op?: string; message?: string; said?: unknown } = {};
    ws.on('message', (raw) => {
      first = JSON.parse(raw.toString());
      if (first.op === 'welcome') (ws.terminate(), done({ op: 'welcome' }));
    });
    ws.on('close', (code) => done({ op: first.op, message: first.message, said: first.said, code }));
    ws.on('error', () => done({}));
  });
it.skipIf(!url).each([
  ['realm,classes', FORMER, VERSION],
  ['realm,classes,skills', VERSION, FORMER],
])('tells a page of the other version to reload, with %s', (modes, here, other) =>
  isolated(async (current) => {
    const t = await town(current(), { invite: 'lantern' });
    try {
      const b = t.browser();
      expect(await b.read()).toMatchObject({ v: here });
      await b.post(fighter);
      expect(await b.read()).toMatchObject({ name: fighter.name, v: here });
      expect(await knock(t, b, String(other))).toEqual({
        op: 'blocked',
        message: 'Thế giới đã đổi phiên bản. Tải lại để tiếp tục.',
        said: [{ code: 'gate.outdated' }],
        code: 4002,
      });
      expect(await knock(t, b, String(here))).toEqual({ op: 'welcome' });
      // What was never a version gets no answer.
      for (const v of ['1', '4', '3.5', '', 'x']) expect(await knock(t, b, v), v).toEqual({});
    } finally {
      await t.close();
    }
  }, modes),
  30000,
);

it.skipIf(!url)(
  'tells whoever has just come in how they are spoken to, where only some are let into the four slots',
  () =>
    isolated(async (current, _, pg) => {
      const t = await town(current(), { invite: 'lantern' });
      try {
        const [guest, owner, restored, signed, stranger] = Array.from({ length: 5 }, () => t.browser());
        await guest.post(fighter);
        const { code } = await guest.post({ action: 'issue' });
        expect(await owner.signIn('lan', { name: 'Lan', invite: 'lantern', calling: 'fist' })).toMatchObject({ ok: true, v: VERSION });
        const { rows } = await pg.query<{ id: string }>('SELECT id FROM world_character');
        expect(rows).toHaveLength(2);
        const preview: Set<string> = Reflect.get(current(), 'preview');
        for (const { id } of rows) preview.add(id);

        // Nobody knows yet who it will be. After the answer the page goes straight on into the world.
        expect(await restored.read()).toMatchObject({ name: null, v: FORMER });
        expect(await restored.post({ action: 'restore', code })).toMatchObject({ name: fighter.name, v: VERSION });
        expect(await knock(t, restored, String(VERSION))).toEqual({ op: 'welcome' });
        expect(await signed.signIn('lan')).toMatchObject({ ok: true, v: VERSION });
        expect(await knock(t, signed, String(VERSION))).toEqual({ op: 'welcome' });
        // The list of the keys goes by the class, and there is none outside the list of names.
        expect(await signed.read()).toMatchObject({ name: 'Lan', calling: 'fist' });
        expect(await restored.read()).not.toHaveProperty('calling');
        expect(await stranger.post({ name: 'Vân', invite: 'lantern' })).toMatchObject({ name: 'Vân', v: FORMER });
        expect(await knock(t, stranger, String(FORMER))).toEqual({ op: 'welcome' });
        // Their places are written down as they go, and the tables must still be there for it.
        await vi.waitFor(() => expect([...t.game.players.values()].filter((c) => c.ws)).toEqual([]));
      } finally {
        await t.close();
      }
    }, 'realm,classes,skills'),
  30000,
);
