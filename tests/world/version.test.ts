/** Who is spoken to in which version of the protocol, and what a page hears that knows another one. */
import { expect, it } from 'vitest';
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
  new Promise<{ op?: string; message?: string; code?: number }>((done) => {
    const ws = new WebSocket(t.api.replace('http', 'ws') + '/world/live?v=' + v, { origin: t.origin, headers: { cookie: b.cookie } });
    let first: { op?: string; message?: string } = {};
    ws.on('message', (raw) => {
      first = JSON.parse(raw.toString());
      if (first.op === 'welcome') (ws.terminate(), done({ op: 'welcome' }));
    });
    ws.on('close', (code) => done({ op: first.op, message: first.message, code }));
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
        code: 4002,
      });
      expect(await knock(t, b, String(here))).toEqual({ op: 'welcome' });
      // What was never a version gets no answer.
      for (const v of ['1', '4', '3.5', '', 'x']) expect(await knock(t, b, v), v).toEqual({});
    } finally {
      await t.close();
    }
  }, modes),
);
