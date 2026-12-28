import { EventEmitter } from 'node:events';
import { createElement } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { WorldGame } from '../../server/world/game';
import { Region } from '../../server/world/region';
import { initial, type WorldStore } from '../../server/world/store';
import { isSaved } from '../../src/ui/pending';
import { recall, remember } from '../../src/ui/remember';
import { carry, heldLength, heldTask, pinOf, settle } from '../../src/ui/road';
import { begin, visitHunt } from '../../src/ui/visit';
import { WorldPlan } from '../../src/ui/WorldPlan';
import { agenda, huntTarget, sitting } from '../../src/world/agenda';
import { freshHero, type Hero } from '../../src/world/build';
import { finished } from '../../src/world/deeds';
import { features, unlock } from '../../src/world/journey';
import type { Frame, Pose, Reply } from '../../src/world/protocol';
import { later, lengths, parseRoad, roadLine, type Road } from '../../src/world/road';
import { marks, places } from '../../src/world/shore';
import { voiceOf } from '../../src/world/voice';
import { isolated } from './isolated';

const NOW = 1_800_000_000_000;
const hero = (flags = [...features]) => {
  const h = freshHero('An');
  Object.assign(h, { linked: true, xp: 20315, rootKnown: true });
  unlock(h, flags, 0);
  return h;
};
const shelf = () => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  };
};
/** Each device has storages of its own. */
const device = () => {
  const local = shelf(),
    tab = shelf();
  return () => {
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', tab);
  };
};
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW);
  device()();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('writes a road as one short line and reads nothing else', () => {
  const full: Road = { at: NOW, shore: 'forge', lake: 'shrine', length: '20', task: 'hunt' };
  expect(parseRoad(roadLine(full), NOW)).toEqual(full);
  expect(parseRoad(roadLine({ at: 5 }), NOW)).toEqual({ at: 5 });
  expect(roadLine(full).length).toBeLessThanOrEqual(80);
  for (const area of ['shore', 'lake'] as const)
    for (const id of Object.keys(marks(area)))
      expect(parseRoad(roadLine({ at: 1, [area]: id }), NOW), area + ' ' + id).toEqual({ at: 1, [area]: id });
  // Every step of the plan can be held.
  const kinds = new Set<string>();
  for (const xp of [0, 3000, 20315, 58000, 120000])
    for (const s of agenda(Object.assign(hero(), { xp }), 1)) kinds.add(s.kind);
  for (const task of kinds) expect(parseRoad(roadLine({ at: 1, task }), NOW), task).toEqual({ at: 1, task });
  for (const length of lengths) expect(parseRoad(roadLine({ at: 1, length }), NOW)!.length).toBe(length);
  for (const bad of [
    'goal:road',
    'goal:road:1:20:forge:0',
    'goal:road:1:20:forge:0:0:0',
    'goal:road:-1:20:forge:0:0',
    'goal:road:1e9:20:forge:0:0',
    'goal:road:1:30:forge:0:0',
    'goal:road:1:20:nowhere:0:0',
    'goal:road:1:20:0:forge:0',
    'goal:road:1:20:valueof:0:0',
    'goal:road:1:0:0:0:Hunt',
    'goal:road:1:0:0:0:' + 'a'.repeat(11),
    'goal:road:1:0:0:0:0\n',
    'goal:road:' + '9'.repeat(15) + ':0:0:0:0',
  ])
    expect(parseRoad(bad, NOW), bad).toBeUndefined();
  // A clock years ahead may not win for years.
  expect(parseRoad(roadLine({ at: NOW * 2 }), NOW)!.at).toBe(NOW + 5000);
  expect(later({ at: 2 }, { at: 1 })).toBe(true);
  expect(later({ at: 1 }, { at: 1 })).toBe(false);
  expect(later({ at: 1 })).toBe(true);
  expect(later()).toBe(false);
  // It is a hint of the map: it never locks a page as a saved command does.
  expect(isSaved(roadLine(full))).toBe(false);
});
it('takes the pin, the length and the task along to another device, and the newer change wins', () => {
  const phone = device(),
    desk = device(),
    h = hero();
  // What the gateway does with a line.
  const send = (line: string) => {
    const road = parseRoad(line, Date.now());
    if (road && later(road, h.journey!.road)) h.journey!.road = road;
  };
  phone();
  // Two changes of one tap fall in the same millisecond, and both arrive.
  carry('a', h, { task: 'job' }, send);
  carry('a', h, { shore: 'forge', length: '40' }, send);
  expect(h.journey!.road).toMatchObject({ shore: 'forge', length: '40', task: 'job' });
  desk();
  expect(settle('a', h, send)).toBe(true);
  expect([pinOf('shore', 'a'), pinOf('lake', 'a')]).toEqual(['forge', '']);
  expect([heldLength('a'), heldTask('a')]).toEqual(['40', 'job']);
  // Nothing is taken over twice, and nothing goes back that is already there.
  const quiet = vi.fn();
  expect(settle('a', h, quiet)).toBe(false);
  expect(quiet).not.toHaveBeenCalled();
  vi.mocked(Date.now).mockReturnValue(NOW + 60000);
  carry('a', h, { shore: '', task: '' }, send);
  expect(h.journey!.road).toEqual({ at: NOW + 60000, length: '40' });
  phone();
  // A change made without a connection is older here, so the later one of the other device wins.
  expect(pinOf('shore', 'a')).toBe('forge');
  expect(settle('a', h, send)).toBe(true);
  expect([pinOf('shore', 'a'), heldTask('a')]).toEqual(['', '']);
  // The other way round: what never arrived is sent again after the next welcome.
  vi.mocked(Date.now).mockReturnValue(NOW + 120000);
  carry('a', h, { lake: 'shrine' }, () => {});
  expect(settle('a', h, send)).toBe(false);
  expect(h.journey!.road).toMatchObject({ lake: 'shrine' });
  // Somebody else who plays in this browser sees none of it, and saves none of it as their own.
  expect([pinOf('lake', 'b'), heldTask('b'), heldLength('b')]).toEqual(['', '', undefined]);
  const line = vi.fn();
  carry('b', hero(), { shore: 'forge' }, line);
  expect(parseRoad(line.mock.calls[0][0], Date.now())).toEqual({ at: NOW + 120000, shore: 'forge' });
});
it('keeps the pins of this browser and sends nothing while the realm is closed', () => {
  const send = vi.fn();
  for (const h of [undefined, freshHero('An'), hero([])]) {
    carry('a', h, { shore: 'forge' }, send);
    expect(pinOf('shore', 'a')).toBe('forge');
    if (h) expect(settle('a', h, send)).toBe(false);
    remember('pin-shore', '');
  }
  expect(send).not.toHaveBeenCalled();
  expect(recall('road-at')).toBeUndefined();
});
it('keeps the task in hand on top of the plan, also on a day that would leave it out', () => {
  const h = hero(),
    send = vi.fn();
  const now = Date.now(),
    left = agenda(h, now).find((s) => !sitting(h, 10, now).some((x) => x.kind === s.kind))!;
  expect(left).toBeDefined();
  carry('a', undefined, { length: '10' }, () => {});
  const draw = () =>
    html(
      createElement(WorldPlan, {
        ...{ hero: h, send, track: () => {}, open: () => {} },
        frame: { area: 'shore', camps: [0, 1], gate: { phase: 'rest' } } as unknown as Frame,
        self: { ...places.dock, id: 'a' } as unknown as Pose,
      }),
    );
  expect(draw()).not.toContain('Đang làm');
  carry('a', h, { task: left.kind }, send);
  const page = draw();
  expect(page.indexOf('Đang làm')).toBeGreaterThan(0);
  expect(page).toContain('Để sau');
  // It comes before everything the plan of the day names.
  const [first] = sitting(h, 10, now);
  expect(page.indexOf(left.title)).toBeLessThan(page.indexOf(first.title));
  // A step that is done names nothing any more.
  remember('task', 'a nothing');
  expect(draw()).not.toContain('Đang làm');
});
it('still knows the length of a sitting that was chosen before it was kept with a name', () => {
  remember('sitting', '40');
  expect(heldLength('')).toBeUndefined();
  expect(recall('sitting')).toBe('40');
  expect(heldLength('a')).toBe('40');
  expect([recall('sitting'), heldLength('b')]).toEqual(['a 40', undefined]);
  const line = vi.fn();
  carry('a', hero(), { shore: 'forge' }, line);
  expect(parseRoad(line.mock.calls[0][0], Date.now())).toMatchObject({ length: '40' });
  carry('a', hero(), { length: '60' }, () => {});
  expect([recall('sitting'), heldLength('a'), heldLength('b')]).toEqual(['a 60', '60', undefined]);
  remember('sitting', '45');
  expect(heldLength('a')).toBeUndefined();
  expect(recall('sitting')).toBe('45');
});
it('tells no time for a task in hand that is longer than the whole sitting', () => {
  const h = freshHero('An');
  Object.assign(h, { linked: true, xp: 1500, ash: 400, rootKnown: true, owned: ['link'] });
  h.quests.push('shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden');
  unlock(h, ['realm', 'classes'], 0);
  const page = (length: string) => {
    carry('a', undefined, { length, task: 'hunt' }, () => {});
    return html(
      createElement(WorldPlan, {
        ...{ hero: h, send: () => {}, track: () => {}, open: () => {} },
        frame: { area: 'shore', camps: [0, 1], gate: { phase: 'rest' } } as unknown as Frame,
        self: { ...places.dock, id: 'a' } as unknown as Pose,
      }),
    );
  };
  const whole = agenda(h, Date.now()).find((s) => s.kind === 'hunt')!;
  expect(whole.minutes).toBeGreaterThan(60);
  for (const length of lengths) {
    const [, held] = page(length).split('Đang làm</p>');
    expect(held, length).toMatch(new RegExp('^<h3[^>]*>' + voiceOf(h)(whole.title)));
    const times = [...page(length).matchAll(/khoảng (\d+) phút/g)].map(([, n]) => Number(n));
    expect(times.length, length).toBeGreaterThan(0);
    expect(Math.max(...times), length).toBeLessThanOrEqual(Number(length));
  }
  // The part of the way that fits says how long it takes.
  expect(page('60').split('Đang làm</p>')[1]).toMatch(/^[^]*?<p>Tích khoảng [^<]* · khoảng \d+ phút<\/p>/);
});

it('keeps the ten-minute hunt fixed to the first plan using only committed tu vi', () => {
  const initial = hero(['realm']);
  initial.xp = 1500;
  const first = { hero: initial, at: NOW };
  const after = structuredClone(initial);
  const plan = sitting(initial, 10, NOW);
  const target = huntTarget(initial, plan);
  expect(target).toBeGreaterThan(0);
  expect(target).toBeLessThanOrEqual(150);
  expect(huntTarget(initial, plan.filter(s => s.kind !== 'hunt'))).toBe(0);
  after.xp += target - 1;
  expect(visitHunt(first, after)).toMatchObject({ earned: target - 1, target, done: false });
  after.xp++;
  expect(visitHunt(first, after)).toMatchObject({ earned: target, target, done: true });
  const snapshot = structuredClone(after);
  const page = (length: string) => {
    carry('a', undefined, { length }, () => {});
    return html(createElement(WorldPlan, {
      first, hero: after, send: vi.fn(), track: vi.fn(), open: vi.fn(),
      frame: { area: 'shore', camps: [0, 1], gate: { phase: 'rest' } } as unknown as Frame,
      self: { ...places.dock, id: 'a' } as unknown as Pose,
    }));
  };
  expect(page('10')).toContain('Đã xong · Tích ' + target + ' tu vi theo kế hoạch 10 phút');
  expect(page('20')).not.toContain('kế hoạch 10 phút');
  expect(after).toEqual(snapshot);
  expect(visitHunt(undefined, after)).toBeUndefined();
  expect(visitHunt(first, hero([]))).toBeUndefined();
  expect(visitHunt(first, { ...after, xp: initial.xp - 1 })).toBeUndefined();
  vi.stubGlobal('sessionStorage', shelf());
  begin('a', initial, NOW);
  const resumed = begin('a', after, NOW + 60000);
  expect(visitHunt(resumed, after)).toMatchObject({ earned: target, target, done: true });
  expect(visitHunt(begin('b', after, NOW + 60001), after)?.earned ?? 0).toBe(0);
  sessionStorage.setItem('hk-world-visit', JSON.stringify({ owner: 'a', at: String(NOW), hero: initial }));
  expect(begin('a', after, NOW + 70000)).toEqual({ hero: after, at: NOW + 70000 });
});

it('goes on with a trip after a reload, not for somebody else, after a break or with the flags off', () => {
  const before = hero(),
    after = structuredClone(before);
  after.xp += 900;
  const minute = 60000;
  expect(begin('a', before, NOW)).toEqual({ hero: before, at: NOW });
  const again = begin('a', after, NOW + 5 * minute);
  expect(again).toEqual({ hero: before, at: NOW });
  expect(() => finished(again.hero, after)).not.toThrow();
  // The page is left after 20 minutes and opened again 25 minutes later.
  sessionStorage.setItem('hk-world-visit-left', String(NOW + 20 * minute));
  expect(begin('a', after, NOW + 45 * minute).at).toBe(NOW);
  expect(begin('b', after, NOW + 46 * minute)).toEqual({ hero: after, at: NOW + 46 * minute });
  expect(begin('a', after, NOW + 47 * minute).at).toBe(NOW + 47 * minute);
  expect(begin('a', after, NOW + 80 * minute).at).toBe(NOW + 80 * minute);
  // What another release or a hand wrote there does not stop anybody from playing.
  const mine = '{"owner":"a","at":' + NOW;
  for (const odd of ['{', '7', mine + '}', mine + ',"hero":{"journey":{}}}']) {
    sessionStorage.setItem('hk-world-visit', odd);
    sessionStorage.setItem('hk-world-visit-left', String(NOW));
    expect(begin('a', after, NOW + 1), odd).toEqual({ hero: after, at: NOW + 1 });
  }
  const refuse = () => {
    throw Error('blocked');
  };
  vi.stubGlobal('sessionStorage', { getItem: refuse, setItem: refuse });
  expect(begin('a', after, NOW)).toEqual({ hero: after, at: NOW });
  const tab = shelf();
  vi.stubGlobal('sessionStorage', tab);
  expect(begin('a', hero([]), NOW).at).toBe(NOW);
  expect(tab.kept.size).toBe(0);
});

/** A gateway whose database only counts what it is asked to keep. */
async function gateway() {
  const keepRoad = vi.fn(async (_: string, __: Road) => {});
  const store = {
    ...{ restore: async () => null, restoreGate: async () => null, persist: async () => [], keepRoad },
    ...{ save: async () => {}, close: async () => {}, pending: 0, oldest: 0 },
  };
  const fail = vi.fn();
  const game = new WorldGame(store as unknown as WorldStore, fail, 8, async (boot, emit) => {
    const r = new Region(boot, emit);
    return { send: (m) => r.handle(m), ask: async (q) => r.ask(q), dispose: () => {} };
  });
  await game.open();
  const join = (h: Hero, take = false) => {
    const replies: Reply[] = [];
    const ws = Object.assign(new EventEmitter(), {
      ...{ readyState: WebSocket.OPEN as number, bufferedAmount: 0, close: vi.fn(), terminate: vi.fn() },
      send: (m: string | Uint8Array) => typeof m === 'string' && replies.push(JSON.parse(m)),
    });
    game.join(ws as unknown as WebSocket, { id: 'a', hero: h, place: initial(), receipt: '' }, take, '');
    const welcome = replies.find((r) => r.op === 'welcome')!;
    let seq = 0;
    const act = (arg: string) => {
      const { epoch } = welcome;
      ws.emit('message', JSON.stringify({ op: 'action', epoch, seq: ++seq, version: 0, id: 'k' + seq, arg }));
    };
    return { ws, replies, welcome, act };
  };
  const at = (ms: number) => vi.mocked(Date.now).mockReturnValue(NOW + ms);
  return { game, keepRoad, fail, join, at };
}
it('saves at most once in five seconds, tells the next device the newest road and saves the last one', async () => {
  const { game, keepRoad, fail, join, at } = await gateway();
  const first = join(hero());
  const pin = (ms: number, shore: string) => {
    at(ms);
    first.act(roadLine({ at: NOW + ms, shore }));
  };
  pin(0, 'forge');
  game.tick();
  expect(keepRoad.mock.calls).toEqual([['a', { at: NOW, shore: 'forge' }]]);
  for (let ms = 100; ms < 5000; ms += 100) {
    pin(ms, ms % 200 ? 'gate' : 'dock');
    game.tick();
  }
  expect(keepRoad).toHaveBeenCalledTimes(1);
  at(5000);
  game.tick();
  expect(keepRoad.mock.calls.slice(1)).toEqual([['a', { at: NOW + 4900, shore: 'gate' }]]);
  game.tick();
  expect(keepRoad).toHaveBeenCalledTimes(2);
  // An older change that arrives late and one that is not a road leave it as it is.
  first.act(roadLine({ at: NOW + 10, shore: 'dock' }));
  first.act('goal:road:' + (NOW + 9000) + ':20:nowhere:0:0');
  at(20000);
  game.tick();
  expect(keepRoad).toHaveBeenCalledTimes(2);
  // It is no command: no answer, no receipt, no word on the screen.
  expect(first.replies.some((r) => r.op === 'notice')).toBe(false);
  // The next device reads the last change, also one the database has not seen yet.
  pin(21000, 'shrine');
  const second = join(hero(), true);
  expect(second.welcome.hero.journey!.road).toMatchObject({ shore: 'shrine' });
  second.act(roadLine({ at: NOW + 21500, shore: 'dock' }));
  await game.stop();
  expect(keepRoad.mock.calls.at(-1)).toEqual(['a', { at: NOW + 21500, shore: 'dock' }]);
  expect(fail).not.toHaveBeenCalled();
});
it('keeps no road for a swordsman whose realm is closed', async () => {
  const { game, keepRoad, join } = await gateway();
  const p = join(freshHero('An'));
  p.act(roadLine({ at: NOW, shore: 'forge' }));
  game.tick();
  await game.stop();
  expect(keepRoad).not.toHaveBeenCalled();
});

it.skipIf(!process.env.WORLD_TEST_DB)('keeps a newer road in the book, without a receipt or a new version', () =>
  isolated(async (current, reopen, admin) => {
    vi.restoreAllMocks();
    const token = await current().create('An'),
      { id, hero: h } = await current().lookup(token);
    const receipts = async () => (await admin.query('SELECT count(*)::int n FROM world_receipt')).rows[0].n;
    const before = await receipts();
    await current().keepRoad(id, { at: 20, shore: 'forge', task: 'job' });
    await current().keepRoad(id, { at: 10, shore: 'dock' });
    await reopen();
    const read = (await current().lookup(token)).hero;
    expect(read.journey!.road).toEqual({ at: 20, shore: 'forge', task: 'job' });
    expect(read.version).toBe(h.version);
    expect(await receipts()).toBe(before);
    await current().keepRoad(id, { at: 30 });
    expect((await current().lookup(token)).hero.journey!.road).toEqual({ at: 30 });
    // A fighter from before the journey stays as he was written.
    await admin.query("UPDATE world_character SET hero=hero-'journey' WHERE id=$1", [id]);
    await current().keepRoad(id, { at: 40 });
    const { rows } = await admin.query("SELECT hero ? 'journey' AS has FROM world_character WHERE id=$1", [id]);
    expect(rows[0].has).toBe(false);
  }),
);
