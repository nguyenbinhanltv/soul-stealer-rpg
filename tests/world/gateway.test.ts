import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { runRegion } from '../../server/world/host';
import { WorldGame } from '../../server/world/game';
import { Region } from '../../server/world/region';
import { digest, session } from '../../server/world/accounts';
import { initial, type WorldStore } from '../../server/world/store';
import { freshHero, type Area } from '../../src/world/build';
import { unlock, features } from '../../src/world/journey';
import { heldKeys, key, neutral, slotKeys, type Reply } from '../../src/world/protocol';
import { isolated } from './isolated';

const hero = () => {
  const h = freshHero('An');
  h.linked = true;
  unlock(h, [...features], 0);
  return h;
};
/** A socket the test drives itself. Like the real one, it keeps delivering messages until it is really gone. */
function connect(
  game: WorldGame,
  id: string,
  h = hero(),
  version = 0,
  expires?: number,
  resume = '',
  take = false,
  session?: string,
) {
  const socket = new EventEmitter(),
    replies: Reply[] = [];
  const ws = Object.assign(socket, {
    readyState: WebSocket.OPEN as number,
    bufferedAmount: 0,
    send: (payload: string | Uint8Array) => {
      if (typeof payload === 'string') replies.push(JSON.parse(payload));
    },
    close: vi.fn(() => (ws.readyState = WebSocket.CLOSING)),
    terminate: vi.fn(() => (ws.readyState = WebSocket.CLOSED)),
  });
  const account = { id, hero: h, place: initial(), receipt: '', expires, session };
  game.join(ws as unknown as WebSocket, account, take, resume);
  const { epoch = '' } = (replies.find((r) => r.op === 'welcome') ?? {}) as { epoch?: string };
  let seq = 0;
  return {
    ws,
    replies,
    epoch,
    raw: (value: string) => socket.emit('message', value),
    send: (m: object) => socket.emit('message', JSON.stringify({ epoch, seq: ++seq, ...m })),
    act: (arg: string) =>
      socket.emit('message', JSON.stringify({ epoch, seq: ++seq, op: 'action', version, id: 'k' + seq, arg })),
  };
}
async function open(store: object, fail = vi.fn()) {
  const inputs: unknown[] = [];
  const game = new WorldGame(store as WorldStore, fail, 8, async (boot, emit) => {
    const r = new Region(boot, emit);
    return {
      send: (m) => {
        if (m.op === 'input') inputs.push(m);
        r.handle(m);
      },
      ask: async (q) => r.ask(q),
      dispose: () => {},
    };
  });
  await game.open();
  return { game, fail, inputs };
}
const bad = ['\u0000', '\ud800', '\u001b'];

it('drops text the database cannot store before it reaches the queue', async () => {
  const hall = vi.fn(async () => ({ rows: [], view: undefined, message: '' }));
  const { game, fail } = await open({ restore: async () => null, restoreGate: async () => null, hall });
  const p = connect(game, 'A');
  for (const c of bad) p.act('hall:safe:quiet:' + c);
  expect(hall).not.toHaveBeenCalled();
  p.act('hall:safe:quiet');
  p.act('hall:guild:find:Mưa Thu 🏮');
  expect(hall).toHaveBeenCalledTimes(2);
  expect(fail).not.toHaveBeenCalled();
});

it('takes the four slots and their release only from a page that was told of them', async () => {
  const { game, inputs } = await open({ restore: async () => null, restoreGate: async () => null });
  const former = freshHero('Bình');
  unlock(former, features.filter((f) => f !== 'skills'), 0);
  const said = [
    { ...neutral(), keys: key.cast },
    { ...neutral(), keys: slotKeys.q | slotKeys.f, held: heldKeys.q },
    { ...neutral(), held: heldKeys.q },
    // Let go of.
    neutral(),
    { ...neutral(), keys: 256 },
    { ...neutral(), held: 16 },
    { ...neutral(), held: -1 },
    { ...neutral(), held: '1' },
    { ...neutral(), held: null },
  ];
  const heard = (h: ReturnType<typeof hero>, id: string) => {
    inputs.length = 0;
    const p = connect(game, id, h);
    for (const data of said) p.send({ op: 'input', data });
    return inputs.map((m) => (m as { data: object }).data);
  };
  expect(heard(hero(), 'new')).toEqual(said.slice(0, 4));
  expect(heard(former, 'old')).toEqual([said[0], said[3]]);
});

it('ends a socket that floods it, whatever the messages say, and never reads it again', async () => {
  const { game, inputs } = await open({ restore: async () => null, restoreGate: async () => null });
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const step = { op: 'input', data: neutral() };
    const steady = connect(game, 'steady');
    for (let i = 0; i < 60; i++) steady.send(step);
    expect(steady.ws.terminate).not.toHaveBeenCalled();
    expect(inputs).toHaveLength(60);
    const floods = [
      (p: ReturnType<typeof connect>) => p.raw('{}'),
      (p: ReturnType<typeof connect>) => p.send({ ...step, epoch: 'old' }),
      (p: ReturnType<typeof connect>) => p.send({ ...step, seq: 0 }),
    ];
    for (const [i, flood] of floods.entries()) {
      const p = connect(game, 'flood ' + i);
      for (let n = 0; n < 65; n++) flood(p);
      expect(p.ws.terminate).not.toHaveBeenCalled();
      for (let n = 0; n < 300; n++) flood(p);
      expect(p.ws.terminate).toHaveBeenCalledTimes(1);
      now.mockReturnValue(Date.now() + 1000);
      p.send({ ...step, seq: 1000 });
      expect(inputs).toHaveLength(60);
    }
    const p = connect(game, 'noise');
    p.raw('{');
    p.raw('{');
    expect(p.ws.close).toHaveBeenCalledTimes(1);
  } finally {
    now.mockRestore();
  }
});

it.each([
  ['revoked', 'to the region'],
  ['revoked', 'back from the region'],
  ['expired', 'to the region'],
  ['expired', 'back from the region'],
])('pays and changes nothing for a session %s while the command is on its way %s', async (end, way) => {
  const command = vi.fn(async () => ({ id: 'A', hero: hero(), message: '' }));
  const hall = vi.fn(async () => ({ rows: [], view: undefined, message: '' }));
  const store = { restore: async () => null, restoreGate: async () => null, persist: async () => [], command, hall };
  let held: (() => void)[] = [];
  const game = new WorldGame(store as unknown as WorldStore, vi.fn(), 8, async (boot, emit) => {
    const hold = (here: boolean, go: () => void) => void (here ? held.push(go) : go());
    const r = new Region(boot, (e) => hold(e.op === 'command' && way.startsWith('back'), () => emit(e)));
    return {
      send: (m) => hold(m.op === 'action' && way.startsWith('to'), () => r.handle(m)),
      ask: async (q) => r.ask(q),
      dispose: () => {},
    };
  });
  await game.open();
  const release = () => {
    held.forEach((go) => go());
    held = [];
  };
  const orders = ['path:shop:buy:ore:1', 'preset-1', 'hall:market:take:1'];
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const p = connect(game, 'A', hero(), 0, Date.now() + 60000);
    orders.forEach(p.act);
    expect(held).toHaveLength(orders.length);
    release();
    expect([command.mock.calls.length, hall.mock.calls.length]).toEqual([2, 1]);
    now.mockReturnValue(Date.now() + 2000);
    orders.forEach(p.act);
    expect(held).toHaveLength(orders.length);
    if (end === 'revoked') game.revoke('A');
    else {
      now.mockReturnValue(Date.now() + 60000);
      game.tick();
    }
    expect(p.ws.close).toHaveBeenCalledWith(4004, 'Session ended');
    release();
    orders.forEach(p.act);
    release();
    expect([command.mock.calls.length, hall.mock.calls.length]).toEqual([2, 1]);
  } finally {
    now.mockRestore();
  }
});

it('looks every ten seconds whether the sessions are still there, and puts out only who plays on with one that is not', async () => {
  const asked: { sessions: string[]; answer: (over: { session: string; moved: boolean }[]) => void }[] = [];
  const over = vi.fn((sessions: string[]) => new Promise((answer) => asked.push({ sessions, answer })));
  const command = vi.fn(async (..._: unknown[]) => ({ id: 'A', hero: hero(), message: '' }));
  const store = { restore: async () => null, restoreGate: async () => null, persist: async () => [], over, command };
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  const later = (ms: number) => now.mockReturnValue(Date.now() + ms);
  try {
    const { game, fail } = await open({ ...store, maintain: async () => [] });
    // Nobody is there, so nothing is asked.
    later(20000);
    game.tick();
    expect(over).not.toHaveBeenCalled();
    const enter = (id: string, session: string, take = false) => connect(game, id, hero(), 0, undefined, '', take, session);
    const [a, b, c] = [enter('A', 'a1'), enter('B', 'b1'), enter('C', 'c1')];
    a.act('preset-1');
    expect(command.mock.calls.at(-1)!.at(-1)).toBe('a1');
    later(9900);
    game.tick();
    expect(over).not.toHaveBeenCalled();
    later(100);
    game.tick();
    game.tick();
    expect(asked.map((q) => q.sessions)).toEqual([['a1', 'b1', 'c1']]);
    // B comes back with another session while the database is asked. It counts only for the one that is over.
    const again = enter('B', 'b2', true);
    asked[0].answer([
      { session: 'a1', moved: true },
      { session: 'b1', moved: true },
    ]);
    await vi.waitFor(() => expect(a.ws.close).toHaveBeenCalledWith(4004, 'Account moved'));
    for (const p of [again, c]) expect(p.ws.close).not.toHaveBeenCalled();
    expect(b.ws.close).toHaveBeenCalledWith(4003, 'Another session');
    const before = command.mock.calls.length;
    a.act('preset-1');
    expect(command).toHaveBeenCalledTimes(before);
    // Whoever has gone is not asked for again.
    later(10000);
    game.tick();
    expect(asked[1].sessions).toEqual(['b2', 'c1']);
    asked[1].answer([{ session: 'c1', moved: false }]);
    await vi.waitFor(() => expect(c.ws.close).toHaveBeenCalledWith(4004, 'Session ended'));
    expect(again.ws.close).not.toHaveBeenCalled();
    expect(fail).not.toHaveBeenCalled();
  } finally {
    now.mockRestore();
  }
});

it('lets a page back in whose welcome was lost, again and again, and nobody else', async () => {
  const { game } = await open({ restore: async () => null, restoreGate: async () => null });
  const back = (resume: string, take = false) => connect(game, 'A', hero(), 0, undefined, resume, take);
  const shut = (p: ReturnType<typeof connect>) => {
    expect(p.ws.close).toHaveBeenCalledWith(4001);
    expect([p.epoch, p.replies.map((r) => r.op)]).toEqual(['', ['blocked']]);
  };
  const answer = (p: ReturnType<typeof connect>) => p.send({ op: 'pong', nonce: 0 });
  const first = back('');
  // Not even while the first page has not answered yet.
  shut(back(''));
  answer(first);
  // The net is gone before the welcome arrives, so the page still knows only its old session.
  const lost = [back(first.epoch), back(first.epoch)];
  expect(lost.every((p) => p.epoch)).toBe(true);
  expect(lost[0].ws.close).toHaveBeenCalledWith(4003, 'Another session');
  shut(back(''));
  shut(back('another'));
  const page = back(first.epoch);
  answer(page);
  // Once it has answered, only its new session leads back.
  shut(back(first.epoch));
  shut(back(lost[1].epoch));
  expect(page.ws.close).not.toHaveBeenCalled();
  // It knew the session that begins here, although its answer was lost.
  const heard = back(page.epoch);
  const next = back(heard.epoch);
  expect(next.epoch).toBeTruthy();
  shut(back(page.epoch));
  expect(back(heard.epoch).epoch).toBeTruthy();
});
it('accepts the first of two welcomes on the same socket until the latest epoch is acknowledged', async () => {
  const { game } = await open({ restore: async () => null, restoreGate: async () => null });
  const back = (resume: string, take = false) => connect(game, 'A', hero(), 0, undefined, resume, take);
  const first = back('');
  first.send({ op: 'pong', nonce: 0 });
  const reconnect = back(first.epoch);
  // Region recovery can issue a second welcome before the preceding one is acknowledged.
  const c = game.players.get('A')!;
  c.welcome();
  const lost = c.epoch;
  expect(back('').ws.close).toHaveBeenCalledWith(4001);
  const resumed = back(reconnect.epoch);
  expect(resumed.epoch).toBeTruthy();
  expect(back(lost).ws.close).toHaveBeenCalledWith(4001);
  resumed.send({ op: 'pong', nonce: 0 });
  expect(back(reconnect.epoch).ws.close).toHaveBeenCalledWith(4001);
  const moved = back(resumed.epoch);
  c.welcome();
  const taken = back('', true);
  expect(taken.epoch).toBeTruthy();
  for (const previous of [moved.epoch, resumed.epoch, first.epoch])
    expect(back(previous).ws.close).toHaveBeenCalledWith(4001);
  expect(taken.ws.close).not.toHaveBeenCalled();
});

it.each([false, true])('gives pending writes one poll to settle after a local pause (settles = %s)', async (settles) => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const db = { restore: async () => null, restoreGate: async () => null, oldest: Date.now(), pending: 1 };
    const { game, fail } = await open(db);
    game.tick();
    now.mockReturnValue(Date.now() + 12000);
    game.tick();
    expect(fail).not.toHaveBeenCalled();
    expect(game.ready).toBe(false);
    if (settles) db.pending = 0;
    now.mockReturnValue(Date.now() + 100);
    game.tick();
    expect(fail).toHaveBeenCalledTimes(settles ? 0 : 1);
    expect(game.ready).toBe(settles);
  } finally {
    now.mockRestore();
  }
});
it('keeps a ten-second deadline when a database write itself stalls', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
  try {
    const db = { restore: async () => null, restoreGate: async () => null, oldest: Date.now(), pending: 1 };
    const { game, fail } = await open(db);
    for (let i = 0; i <= 100; i++) {
      now.mockReturnValue(db.oldest + i * 100);
      game.tick();
    }
    expect(fail).not.toHaveBeenCalled();
    now.mockReturnValue(db.oldest + 10100);
    game.tick();
    expect(fail).toHaveBeenCalledWith(Error('Write timeout'));
  } finally {
    now.mockRestore();
  }
});
it('keeps the page out that another tab took over from, also before that tab has answered', async () => {
  const { game } = await open({ restore: async () => null, restoreGate: async () => null });
  const back = (resume: string, take = false) => connect(game, 'A', hero(), 0, undefined, resume, take);
  const old = back('');
  old.send({ op: 'pong', nonce: 0 });
  const tab = back('', true);
  expect(tab.epoch).toBeTruthy();
  expect(back(old.epoch).ws.close).toHaveBeenCalledWith(4001);
  expect(tab.ws.close).not.toHaveBeenCalled();
});
it('lets a page back in that lost the welcome after its region was started again', async () => {
  let lost = () => {};
  const store = { restore: async () => null, restoreGate: async () => null };
  const game = new WorldGame(store as unknown as WorldStore, vi.fn(), 8, async (boot, emit, gone) => {
    const r = new Region(boot, emit);
    if (boot.area === 'shore') lost = gone;
    return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
  });
  await game.open();
  const p = connect(game, 'A');
  p.send({ op: 'pong', nonce: 0 });
  lost();
  await vi.waitFor(() => expect(p.replies.filter((r) => r.op === 'welcome')).toHaveLength(2));
  expect(connect(game, 'A', hero(), 0, undefined, p.epoch).epoch).toBeTruthy();
});

it('saves the region that still answers when the other one cannot, then closes and reports it', async () => {
  const log: string[] = [];
  const store = {
    restore: async () => null,
    restoreGate: async () => null,
    close: async () => void log.push('closed'),
  };
  const game = new WorldGame(store as unknown as WorldStore, vi.fn(), 4, async ({ area }: { area: Area }) => ({
    send: () => {},
    dispose: () => void log.push('end ' + area),
    ask: async (q) => {
      if (q.op !== 'flush') return [];
      if (area === 'shore') throw Error('shore is gone');
      await new Promise((r) => setTimeout(r, 20));
      log.push('answer ' + area);
      return [];
    },
  }));
  await game.open();
  await expect(game.stop()).rejects.toThrow('shore is gone');
  expect(log).toEqual(['answer lake', 'end lake', 'end shore', 'closed']);
});

it('keeps a region worker alive through Ctrl+C, so the gateway can ask it for a last checkpoint', () => {
  const events = ['SIGINT', 'SIGTERM', 'disconnect', 'message'] as const;
  const before = events.map((e) => process.listeners(e as 'SIGINT'));
  runRegion();
  const added = events.map((e, i) => process.listeners(e as 'SIGINT').filter((l) => !before[i].includes(l)));
  events.forEach((e, i) => added[i].forEach((l) => process.removeListener(e, l)));
  expect(added.map((l) => l.length)).toEqual([1, 0, 1, 1]);
});

it.skipIf(!process.env.WORLD_TEST_DB)('keeps the world open for everybody after text PostgreSQL would refuse', () =>
  isolated(async (current, _reopen, admin) => {
    const token = await current().create('An'),
      { id } = await current().lookup(token);
    await admin.query('UPDATE world_character SET hero=$2 WHERE id=$1', [id, hero()]);
    const fail = vi.fn();
    const { game } = await open(current(), fail);
    const a = await current().lookup(token);
    const p = connect(game, id, a.hero, a.hero.version);
    for (const c of bad) p.act('hall:safe:quiet:' + c);
    await vi.waitFor(async () => expect(current().pending).toBe(0));
    p.act('hall:safe:quiet');
    await vi.waitFor(async () => expect((await current().lookup(token)).hero.journey!.friends!.quiet).toBe(true));
    expect(fail).not.toHaveBeenCalled();
  }),
);

it.skipIf(!process.env.WORLD_TEST_DB)('finds the owner of a cookie through an index, for guests and for devices', () =>
  isolated(async (current, _reopen, admin) => {
    const token = await current().create('An');
    const { id } = await current().lookup(token);
    await admin.query(
      `INSERT INTO world_character(id,session_key,hero,place)
       SELECT gen_random_uuid(),'other '||n,hero,place FROM world_character,generate_series(1,400) n`,
    );
    await admin.query('ANALYZE');
    await admin.query('SET enable_seqscan=off');
    const { rows } = await admin.query(`EXPLAIN SELECT k.id FROM ${session} JOIN world_character c ON c.id=k.id`, [
      digest(token),
    ]);
    const plan = rows.map((r) => r['QUERY PLAN']).join('\n');
    expect(plan).toMatch(/Index Cond: \(session_key = /);
    expect(plan).toMatch(/Index Cond: \(session_hash = /);
    expect(plan).not.toContain('Seq Scan');
    expect((await current().lookup(token)).id).toBe(id);
    expect(await current().lookup('nobody')).toBeUndefined();
  }),
);
