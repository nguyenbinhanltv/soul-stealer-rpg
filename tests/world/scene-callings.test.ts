import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { isolated } from './isolated';
import { closed, equippedArt, tried, walkArt, wantsShown, type Art } from '../../src/world/arts';
import { freshHero, type Hero } from '../../src/world/build';
import { changeCalling, craftsmen, moves, wear, type Calling } from '../../src/world/callings';
import { features, unlock } from '../../src/world/journey';
import { HZ, key, neutral } from '../../src/world/protocol';
import { camps, distance, offset, places, pt, toward, type Point } from '../../src/world/shore';
import { threatened } from '../../src/world/telegraph';
import { depthFor } from '../../server/world/depth';
import { Region, type RegionEvent } from '../../server/world/region';
import { sceneFor, type Scene } from '../../server/world/scenes';
import { initial } from '../../server/world/store';
import type { Mob } from '../../src/world/zone';
import { type Word, textOf } from '../../src/world/say';
import { spoken } from './spoken';

type Keys = { x?: number; z?: number; keys?: number };
type How = (s: Scene) => Keys | undefined | void;
const meadow = pt(-30, -10),
  bridge = pt(places.bridge.x, places.bridge.z);
/** Somebody at the end of the road, in a calling of his own. */
function master(calling: Calling, change: (h: Hero) => void = () => {}) {
  const h = freshHero('Bạch', calling);
  Object.assign(h, { xp: 108000, rootKnown: true });
  unlock(h, [...features], h.xp);
  h.mastery = { slash: 240, pierce: 240, crush: 240 };
  h.journey!.book.passed = 3;
  Object.assign(h.journey!.arts!, { lessons: { body: 3, breath: 5, ward: 3 } });
  h.journey!.story.choices = [0, 0, 0];
  change(h);
  return h;
}
const day = 86400000;
type TestStore = Parameters<Parameters<typeof isolated>[0]>[0];
async function pupilInStore(current: TestStore, calling: Calling) {
  const token = await current().create('Bạch', '', calling);
  const { id } = await current().lookup(token);
  const read = async () => (await current().lookup(token)).hero;
  const command = async (op: string, apply: (h: Hero) => Word) =>
    current().command(id, randomUUID(), op, (await read()).version, apply);
  await command('seed', (h) => {
    Object.assign(h, master(calling), { version: h.version });
    h.quests.push('test-slash');
    return '';
  });
  const act = (op: string) => command('path:art:' + op, (h) => walkArt(h, { ...places.forge, area: 'shore' }, op));
  const change = (to: Calling, days: number) =>
    command('path:class:' + to, (h) => changeCalling(h, to, days * day));
  return { id, command, read, act, change };
}

it.skipIf(!process.env.WORLD_TEST_DB)('credits the vow only to the calling that can bind it, across reconnect and replay', () =>
  isolated(async (current, reopen) => {
    const { id, read, act, change } = await pupilInStore(current, 'sword');
    await act('vow:slash');
    await change('fist', 1);
    const kill = (source: string) => current().persist(
      [{ grants: { [id]: { kind: 'mob', family: 'slash', source } } }], 1, []);
    await kill('fist');
    await reopen();
    await kill('fist');
    const h = await read();
    expect(h.mastery.slash).toBe(1);
    expect(h.journey!.arts!.met).toBe(false);
    await change('sword', 32);
    await expect(act('bind:slash')).rejects.toThrow('chuyến săn');
    await kill('sword');
    await reopen();
    await act('bind:slash');
    expect((await read()).journey!.arts!.bonds).toEqual(['slash']);
  }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('keeps independent trials on the same numbered set of two callings', () =>
  isolated(async (current, reopen) => {
    const { command, read, act, change } = await pupilInStore(current, 'fist');
    await act('set:body:0');
    expect(tried(await read())).toBe('body');
    await change('seal', 1);
    expect(tried(await read())).toBeUndefined();
    await command('learn', (h) => {
      h.mastery.slash = 240;
      return '';
    });
    await act('set:ward:0');
    expect(tried(await read())).toBe('ward');
    await change('fist', 32);
    await reopen();
    expect(tried(await read())).toBe('body');
    await act('set:none:0');
    await change('seal', 63);
    await reopen();
    expect(tried(await read())).toBe('ward');
    await change('fist', 94);
    expect(tried(await read())).toBeUndefined();
  }),
);

it('keeps a legacy trial, a second trial and a saved bond through class and realm toggles', () => {
  const h = master('fist');
  const book = h.journey!.arts!;
  // A save predating the per-calling slots has just the active trial.
  book.trial = { art: 'body', set: 0 };
  const equip = (calling: Calling) => {
    h.calling = calling;
    unlock(h, [...features], h.xp);
    h.mastery.slash = 240;
  };
  const at = { ...places.forge, area: 'shore' as const };
  equip('seal');
  expect(tried(h)).toBeUndefined();
  walkArt(h, at, 'set:ward:0');
  expect(tried(h)).toBe('ward');
  equip('sword');
  h.quests.push('test-slash');
  book.bonds = ['slash'];
  book.kits[0].bond = 'slash';
  walkArt(h, at, 'set:breath:0');
  expect(equippedArt(h)?.art).toBe('breath');
  equip('fist');
  expect(tried(h)).toBe('body');
  unlock(h, [], h.xp);
  unlock(h, [], h.xp);
  equip('seal');
  expect(tried(h)).toBe('ward');
  unlock(h, features.filter((f) => f !== 'classes'), h.xp);
  expect(tried(h)).toBeUndefined();
  expect(equippedArt(h)?.art).toBe('breath');
  equip('fist');
  expect(tried(h)).toBe('body');
  equip('seal');
  expect(tried(h)).toBe('ward');
  equip('sword');
  expect(equippedArt(h)?.art).toBe('breath');
});

const entry = (choice: string, h: Hero) => (sceneFor(choice) ?? depthFor(choice, h))!;
const enter = (calling: Calling, choice: string, start = 600) =>
  entry(choice, master(calling)).open({ id: 'u', name: 'Bạch', latency: 0, auto: false, calling }, start);
const foes = (s: Scene) => [...s.z.mobs.values()].filter((m) => m.hp > 0);
const brute = (s: Scene) => foes(s).find((m) => m.kind === 'brute')!;
const nearest = (s: Scene, to: Point = s.p) => foes(s).sort((a, b) => distance(a, to) - distance(b, to))[0];
const blow = (s: Scene): Mob | undefined =>
  foes(s)
    .filter((m) => m.warn > s.z.t && threatened(m, s.p, m.target === s.p.id))
    .sort((a, b) => a.warn - b.warn)[0];
const due = (s: Scene) => (blow(s)?.warn ?? Infinity) - s.z.t - 1;
const go = (s: Scene, to: Point, stop = 0.3): Keys => {
  const angle = toward(s.p, to);
  return distance(s.p, to) > stop ? { x: Math.sin(angle), z: Math.cos(angle) } : {};
};
function play(s: Scene, how: How, seconds = 90) {
  const told: string[] = [];
  let solved: boolean | undefined;
  for (let i = 0; i < seconds * HZ && solved === undefined && !s.late; i++) {
    s.p.input = { ...neutral(), ...how(s) };
    s.p.lastInput = s.z.t;
    solved = s.advance();
    told.push(...s.told.splice(0).map(textOf));
    s.z.events.length = 0;
  }
  return { solved, told };
}
const act = (s: Scene, name: string) => {
  const [cmd] = s.view().scene!.acts.find(([, label]) => label.includes(name)) ?? [];
  if (cmd) s.act(cmd.slice('study:do:'.length));
};
const guard: How = (s) => (due(s) === 3 ? { keys: key.slash } : undefined);
const three = (third: Keys = {}): How => (s) => {
  const { p, z } = s;
  if (p.artState.turn < z.t) return guard(s);
  if (p.until > z.t + 1) return;
  return p.combo === 2 && z.t < p.comboUntil ? { ...third, keys: key.slash } : { keys: key.slash };
};
const reach = (s: Scene) => moves[s.p.calling].hold - 0.2;
/** On the way to the far bank: whoever is nearest, by hand and with the second button. */
const fight = (s: Scene, m: Mob | undefined, lane = false): Keys => {
  if (!m) return {};
  const to = go(s, m, reach(s));
  if (lane) to.z = 0;
  if (due(s) === 3) return { ...to, keys: key.slash };
  return { ...to, keys: blow(s) ? key.cast : key.cast | key.slash };
};
const escort: How = (s) => {
  act(s, 'Đặt Trấn Lộ');
  return fight(s, nearest(s, s.z.people.get('lantern')!));
};
const road: How = (s) => {
  const m = nearest(s);
  return m ? fight(s, m, !!s.view().scene!.lane) : go(s, s.view().scene!.marks[0], 0.5);
};
const south = offset(bridge, 0, 3.2);
const chase: How = (s) => {
  const m = blow(s);
  if (s.p.artState.chase > s.z.t) return { keys: key.cast };
  if (due(s) !== 2 || !m) return;
  const angle = toward(s.p, m);
  return { x: Math.sin(angle), z: Math.cos(angle), keys: key.dash };
};
const ways: Record<string, How> = {
  'art:breath:0': chase,
  'art:breath:1': chase,
  'art:body:0': (s) => guard(s) ?? go(s, meadow),
  'art:body:1': three({ x: -1 }),
  'art:body:2': (s) => {
    const m = foes(s)[0],
      side = toward(m, s.p),
      turn = Math.atan2(Math.sin(Math.PI / 2 - side), Math.cos(Math.PI / 2 - side));
    if (m.warn) return { x: 1 };
    return go(s, Math.abs(turn) > 0.5 ? offset(m, side + Math.sign(turn) * 0.5, 4.2) : offset(m, Math.PI / 2, 2.4));
  },
  'art:ward:0': (s) => {
    act(s, 'Trấn Lộ');
    return guard(s);
  },
  'art:ward:1': escort,
  'art:ward:2': (s) => guard(s) ?? { ...go(s, camps[6], 2), keys: key.cast },
  'reverse:body': (s) => {
    const { p, z } = s;
    // Fists have to step in after the guard.
    if (p.artState.turn >= z.t) return { ...go(s, brute(s), 2.2), ...three()(s) };
    return p.until <= z.t && p.z < south.z - 0.4 && !brute(s).warn ? go(s, south) : guard(s);
  },
  'reverse:ward': (s) => {
    const { label } = s.view().scene!.marks[0];
    act(s, label);
    const near = foes(s).every((m) => distance(m, s.p) < moves.seal.cast - 0.5);
    const spot = offset(bridge, label === 'Đầu bắc' ? Math.PI : 0, 5);
    if (s.p.artState.ward) return near ? { keys: key.cast } : go(s, spot);
  },
  'lantern:body': escort,
  'lantern:breath': escort,
  'lantern:ward': escort,
  'lantern:none': escort,
  'way:0': road,
  'way:2': road,
  ferry: (s) => guard(s) ?? go(s, offset(meadow, Math.PI / 2, 1.5)),
};
const owners = { body: 'fist', breath: 'sword', ward: 'seal' } as const;
const about = (choice: string) => /body|breath|ward/.exec(choice)?.[0] as Art | undefined;
const played = (Object.keys(craftsmen) as Calling[]).flatMap((calling) =>
  Object.keys(ways)
    .filter((choice) => !about(choice) || owners[about(choice)!] === calling)
    .map((choice) => [calling, choice] as const),
);

it.each(played)('lets a %s do %s with what he fights with', (calling, choice) => {
  for (const start of [600, 601]) {
    const s = enter(calling, choice, start),
      { p } = s;
    expect(entry(choice, master(calling)).why?.(master(calling))).toBeUndefined();
    const before = { id: 'u', name: '', latency: 0, auto: false },
      plain = sceneFor('lantern:' + (about(choice) ?? 'none'))!.open(before, 0).p;
    expect(p.calling).toBe(calling);
    expect(p.max - plain.max).toBe(craftsmen[calling].health - craftsmen.sword.health);
    expect(equippedArt(p.hero)?.art).toBe(about(choice));
    const { solved, told } = play(s, ways[choice]);
    expect(told).toEqual([]);
    expect(solved).toBe(true);
    expect(s.z.settlements).toEqual([]);
  }
});

it.each(['way:0', 'way:2'])('lets a seal keep his distance on %s, and no enemy forgets him and heals', (choice) => {
  for (const start of [600, 601]) {
    const s = enter('seal', choice, start),
      { from } = s.view().scene!.lane ?? { from: { x: s.p.x, z: s.p.z } },
      before = new Map(foes(s).map((m) => [m, m.hp]));
    const { solved, told } = play(s, (s) => {
      for (const [m, hp] of before) {
        expect(m.hp).toBeLessThanOrEqual(hp);
        before.set(m, m.hp);
      }
      const m = nearest(s);
      if (!m) return road(s);
      const keys = key.cast | key.slash;
      // Ten metres behind the start he is still in the lesson, and farther than 23 from where the last of them began.
      if (distance(s.p, m) < 6 && s.p.x < from.x + 10) return { x: 1, keys };
      return distance(s.p, m) > 6.5 ? { ...go(s, m), ...(s.view().scene!.lane && { z: 0 }), keys } : { keys };
    });
    expect([told, solved]).toEqual([[], true]);
  }
});

it('refuses every scene of an art that belongs to somebody else, and keeps what was learnt of it', () => {
  for (const calling of Object.keys(craftsmen) as Calling[])
    for (const art of ['body', 'breath', 'ward'] as const) {
      const h = master(calling, (h) => (h.journey!.arts!.situations = { body: 0, breath: 0, ward: 0 })),
        b = h.journey!.arts!,
        mine = owners[art] === calling,
        why = mine ? undefined : 'Sở trường của ' + craftsmen[owners[art]].name;
      for (const kind of ['art:*:0', 'lantern:*', 'reverse:*', 'saved:*', 'with:art:*:0']) {
        const choice = kind.replace('*', art);
        const e = entry(choice, h);
        expect(spoken((e.why ?? ((h) => closed(h, e.art, e.step)))(h)), calling + ' ' + choice).toBe(why);
      }
      b.lessons[art] = 1;
      expect(wantsShown(h, { id: 'u', attempt: 'x', art, step: 1 })).toBe(mine);
      const at = (cmd: string) => ({ ...places[cmd.startsWith('study') ? 'dummy' : 'forge'], area: 'shore' as const });
      const say = (cmd: string) => () => walkArt(h, at(cmd), cmd);
      const cmds = ['study:' + art + ':1:0', 'save:' + art + ':0'].concat(art === 'breath' ? ['vow:slash'] : []);
      if (!mine) for (const cmd of cmds) expect(say(cmd), cmd).toThrow(why!);
      // Nothing of it is gone, and his own calling takes it up where it was.
      expect(b.lessons[art]).toBe(1);
      h.calling = owners[art];
      wear(h);
      expect(closed(h, art, 1)).toBeUndefined();
    }
});
it('puts the pupil of the region into the scene as he is', () => {
  for (const [calling, art, other] of [
    ['fist', 'body', 'ward'],
    ['seal', 'ward', 'body'],
  ] as const) {
    const events: RegionEvent[] = [];
    const r = new Region({ area: 'shore', limit: 4, saved: null }, (e) => events.push(e));
    const place = { ...initial(), x: places.dummy.x, z: places.dummy.z };
    r.handle({
      op: 'join',
      seats: [{ id: 'u', hero: master(calling), receipt: '', place, epoch: 'u', connected: true }],
    });
    const act = (arg: string) => {
      r.handle({ op: 'action', id: 'u', request: { op: 'action', id: 'x', arg, version: 0, seq: 1, epoch: 'u' } });
      return events.splice(0).flatMap((e) => (e.op === 'notice' ? [e.message] : []));
    };
    expect(act('study:art:' + other + ':0')).toEqual(['Sở trường của ' + craftsmen[owners[other]].name]);
    expect(act('study:lantern:' + other)).toEqual(['Sở trường của ' + craftsmen[owners[other]].name]);
    expect(act('study:lantern:' + art)).toEqual([]);
    const s = r.dojo.active('u') as Scene;
    expect([s.p.calling, s.p.hero.calling]).toEqual([calling, calling]);
    // Whoever carries the lantern stays who he is.
    expect(s.z.people.get('lantern')!.calling).toBe('sword');
  }
});
