import { expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { Region, mutation, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { Parties } from '../../server/world/party';
import { freshHero } from '../../src/world/build';
import { Zone } from '../../src/world/zone';
import { campStatus, direction, hunt, nextRecipe, progressHint, quest } from '../../src/world/route';
import { boarding, boardingRadius, camps, distance, lakePlaces, marks, places, origin, pt } from '../../src/world/shore';
import { HZ, type Reply, type Signal } from '../../src/world/protocol';
import { shown, spoken } from './spoken';

function trip() {
  const h = freshHero('Liễu');
  const z = new Zone('shore', 'test'),
    p = z.join('me', h);
  z.step();
  const f = new Interest().frame(z, p, 0);
  return { z, p, h, f };
}

it('reports the first return in a cleared camp and waits if the player is on the spawn point', () => {
  const { z, p, f } = trip();
  const index = 1; // Has hidden reserve packs. They cannot count as active while the base pack is dead.
  expect(f.campWait).toBeUndefined();
  const pack = [...z.mobs.values()].filter((m) => !m.extras && distance(m.home, camps[index]) < 8);
  expect(pack).toHaveLength(4);
  pack.forEach((m, k) => Object.assign(m, { hp: 0, respawn: z.t + (3 + 10 * k) * HZ }));
  const step = (seconds = 1) => {
    for (let i = 0; i < seconds * HZ; i++) z.step();
    return new Interest().frame(z, p, 0);
  };
  const down = step();
  expect(down.camps).not.toContain(index);
  expect(shown(campStatus(down, index))).toBe('Hồi sau khoảng 2 giây');
  Object.assign(p, pack[0].home);
  expect(step(3).campWait?.[index]).toBe(1);
  expect(pack[0].hp).toBe(0);
  Object.assign(p, origin);
  const back = step(2);
  expect(back.campWait).toBeUndefined();
  expect(shown(campStatus(back, index))).toBe('Còn quái');
});

it('keeps each stage of the first hunt and three-lantern trail pointed at a real landmark', () => {
  const { h, p, f } = trip();
  const check = (id: string) => {
    const [key, title] = quest(h, f, p);
    expect(key).toBe(id);
    expect(shown(title).length).toBeGreaterThan(3);
    expect(marks(f.area)[key]).toBeDefined();
  };
  check('shrine');
  h.quests.push('shrine');
  check('camp0');
  f.camps = [7, 6];
  check('camp6');
  expect(hunt({ camps: [] }, origin)).toBe('');
  h.xp = 40;
  check('forge');
  Object.assign(p, places.shrine);
  check('shrine');
  h.rootKnown = true;
  h.xp = 180;
  h.ash = 35;
  check('camp6');
  h.ash = 36;
  check('forge');
  h.owned.push('link');
  check('bridge');
  h.quests.push('bridge');
  check('grove');
  h.quests.push('bamboo');
  check('gate');
  f.gate.phase = 'rest';
  check('camp6');
  for (let i = 0; i < 4; i++) h.quests.push('watch-east' + i);
  check('camp7');
  h.quests.push('gate');
  check('ferry');
  h.quests.push('ferry', 'lake');
  check('boss');
  h.quests.push('warden');
  expect(shown(progressHint(h))).toContain('300 XP');
  h.xp = 480;
  h.ash = 60;
  check('forge');
  h.owned.push('mist');
  h.presets[0].weapon = 'mist';
  expect(nextRecipe(h)).toBe('pearl');
});

it('routes past the correct bank of the seasonal path on both legs', () => {
  const { h, f } = trip();
  f.area = 'lake';
  const south = pt(-35, -9),
    north = pt(-35, -21);
  for (const winter of [false, true]) {
    f.winter = winter;
    h.quests = [];
    const pass = winter ? 'ice' : 'crossing';
    f.iceOpen = !winter;
    expect(quest(h, f, south)[0]).toBe(pass);
    if (winter) expect(direction(f, pass, south)).toBe(lakePlaces.ice);
    if (winter) expect(direction(f, 'shrine', south)).toBe(lakePlaces.ice);
    f.iceOpen = true;
    expect(direction(f, pass, south).z).toBeLessThan(north.z);
    expect(quest(h, f, north)[0]).toBe('shrine');
    h.quests.push('lake');
    expect(quest(h, f, north)[0]).toBe(pass);
    expect(direction(f, pass, north).z).toBeGreaterThan(south.z);
    expect(direction(f, 'ferry', north)).toEqual({ ...lakePlaces[pass], z: -8 });
    expect(direction(f, 'shrine', south)).toEqual({ ...lakePlaces[pass], z: -22 });
    expect(direction(f, 'ferry', south)).toBe(lakePlaces.ferry);
    expect(direction(f, 'shrine', north)).toBe(lakePlaces.shrine);
    expect(quest(h, f, south)[0]).toBe('ferry');
  }
});

it('uses the ferry on each map for the party check, including its exact boarding boundary', () => {
  for (const area of ['lake', 'shore'] as const) {
    const ferry = marks(area).ferry;
    expect(boarding({ ...origin, hp: 1 }, area, true, false)).toBe('away');
    const at = { x: ferry.x + boardingRadius, z: ferry.z, hp: 1 };
    expect(boarding(at, area, true, false)).toBe('ready');
    expect(boarding({ ...at, x: at.x + 0.1 }, area, true, false)).toBe('away');
    expect(boarding({ ...at, hp: 0 }, area, true, false)).toBe('fallen');
    expect(boarding(at, area, true, true)).toBe('fighting');
    expect(boarding(at, area, false, false)).toBe('unlit');
  }
});

it('separates the checkpoint from the decorative lantern recipe and charges exactly once', () => {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', limit: 3, saved: null }, (m) => events.push(m));
  const h = freshHero('An');
  h.ash = 300;
  region.handle({
    op: 'join',
    seats: [{ id: 'a', hero: h, receipt: '', place: { ...initial(), ...places.shrine }, epoch: '1', connected: true }],
  });
  function use(arg: string) {
    region.handle({
      op: 'action',
      id: 'a',
      request: { op: 'action', epoch: '1', arg, seq: 1, id: 'act-' + arg, version: h.version },
    });
    const event = events.pop();
    if (event?.op === 'command') return mutation(arg, event.quest)(h);
    return event?.op === 'notice' ? event.message : '';
  }
  expect(use('lantern')).toContain('lò rèn');
  expect(spoken(use('shrine'))).toContain('bia');
  expect(h.ash).toBe(300);
  Object.assign(region.zone.people.get('a')!, places.forge);
  use('lantern');
  expect(h.ash).toBe(0);
  expect(h.owned).toContain('shrine');
  expect(h.quests).toContain('shrine');
  expect(() => use('lantern')).toThrow();
});

it('excludes disconnected characters from the online count while their recovery grace period runs', () => {
  const { z, p } = trip();
  const q = z.join('second', freshHero('Mai'));
  const view = new Interest();
  expect(view.frame(z, p, 0).online).toBe(2);
  q.session = false;
  expect(view.frame(z, p, 0).online).toBe(1);
  expect(z.people.size).toBe(2);
});

it('transfers leadership, rejects stale invitations and delivers each rally signal once', () => {
  const party = new Parties();
  const signals: Signal[] = [];
  let moving = false;
  for (const id of ['A', 'B', 'C', 'D']) {
    party.add(id, {
      info: () => ({ id, name: id, area: 'shore', goal: 'gate', ...places.forge, hp: 110, max: 120 }),
      send: (message: Reply) => {
        if (message.op === 'team' && message.ping) signals.push(message.ping);
      },
      locked: () => moving && id === 'B',
    });
  }
  party.action('A', 'invite-B');
  party.action('B', 'decline');
  expect(() => party.action('B', 'accept')).toThrow();
  party.action('A', 'invite-B');
  party.action('B', 'accept');
  party.action('A', 'invite-C');
  moving = true;
  expect(() => party.action('A', 'lead-B')).toThrow();
  moving = false;
  expect(() => party.action('B', 'lead-A')).toThrow();
  expect(() => party.action('A', 'lead-D')).toThrow();
  party.action('A', 'lead-B');
  expect(party.ids('A')).toEqual(['B', 'A']);
  expect(() => party.action('C', 'accept')).toThrow();
  party.action('B', 'Đến đây');
  expect(signals).toHaveLength(2);
  expect(signals[0]).toMatchObject({ text: 'B · Đến đây', x: places.forge.x });
  expect(() => party.action('B', 'Đến đây')).toThrow();
  party.action('B', 'invite-D');
  party.action('B', 'leave');
  expect(() => party.action('D', 'accept')).toThrow();
  expect(party.ids('A')).toEqual(['A']);
});

it('can lead to a much nearer camp returning on the way without waiting on its spawn', () => {
  const {f, h, p} = trip();
  h.quests.push('shrine');
  f.camps = [5];
  f.campWait = [5, 0, 0, 0, 0, 0, 0, 0, 0];
  expect(hunt(f, p)).toBe('camp5');
  f.areaPreview = true;
  expect(hunt(f, p)).toBe('camp0');
  expect(shown(quest(h, f, p)[1])).toContain('hồi');
  expect(hunt(f, camps[0])).toBe('camp5');
  f.campWait[0] = 30;
  expect(hunt(f, p)).toBe('camp5');
  f.campWait[0] = 2;
  f.camps.push(6);
  // A live pack within fifteen seconds beats a quicker but uncertain return.
  expect(hunt(f, p)).toBe('camp6');
  expect(hunt(f, camps[6])).toBe('camp6');
});

it('stays on an empty trail only if the next distant return is due by the time we arrive', () => {
  const { f, p, h } = trip();
  h.quests.push('shrine');
  f.camps = [];
  f.campWait = [12, 12];
  // From the dock the second clearing takes over 12 seconds. The first is closer
  // but still empty on arrival. An estimate must not displace a live camp.
  expect(hunt(f, p)).toBe('');
  f.areaPreview = true;
  expect(hunt(f, p)).toBe('camp1');
  expect(shown(quest(h, f, p)[1])).toContain('12 giây');
  expect(hunt(f, camps[0])).toBe('');
  f.camps = [5];
  expect(hunt(f, p)).toBe('camp5');
});
