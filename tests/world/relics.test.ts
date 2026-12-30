import { randomUUID } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import english from '../../src/i18n/en/relics';
import vietnamese from '../../src/i18n/vi/relics';
import { speakers } from '../../src/i18n';
import { Forge } from '../../src/ui/WorldPanels';
import { WorldCompare } from '../../src/ui/WorldCompare';
import { response } from '../../src/ui/worldHud';
import { WorldMerits } from '../../src/ui/WorldMerits';
import { SoulScene, takenBetween, wonBetween, WorldRelics } from '../../src/ui/WorldRelics';
import { Training } from '../../src/ui/WorldTraining';
import { WorldWorkshop } from '../../src/ui/WorldWorkshop';
import { ceiling, craft, freshHero, grant, recipes, resolveHero, strength, type Hero } from '../../src/world/build';
import { callings, changeCalling, type Calling } from '../../src/world/callings';
import { changedChoices, changedRelics, compareGear, gearLabel, losses, previewCraft, previewOf, previewRelic } from '../../src/world/compare';
import { player, type Fighter } from '../../src/world/hits';
import { features, journeyCommand, unlock } from '../../src/world/journey';
import { jadeOf, lookOf, looks, robeOf } from '../../src/world/looks';
import { frameData } from '../../src/world/moves';
import { meritCommand } from '../../src/world/merits';
import { doors, realms } from '../../src/world/progression';
import { HZ, key, type Frame } from '../../src/world/protocol';
import {
  applyRelic,
  breath,
  deedDone,
  deeds,
  embers,
  firstSet,
  forestNeed,
  isRelic,
  jades,
  lordNumber,
  lordOf,
  lordSaid,
  lords,
  owned,
  picks,
  relicIds,
  relics,
  robes,
  treasureOf,
  underWater,
  waitingSouls,
  wornRelics,
  type Jade,
  type Relic,
  type Robe,
} from '../../src/world/relics';
import { lordKinds } from '../../src/world/lords';
import { passage, type Dungeon, type Passage } from '../../src/world/runs';
import { say } from '../../src/world/say';
import { offset, places, pt } from '../../src/world/shore';
import { add, work } from '../../src/world/workshop';
import { equip, Zone, type Mob } from '../../src/world/zone';
import { isolated } from './isolated';
import { stage as setUp } from './stage';
import { shown, spoken } from './spoken';

const before = features.filter((f) => f !== 'relics');
const forge = { ...places.forge, area: 'shore' as const };
const far = { x: 0, z: -30, area: 'shore' as const };
function hero(calling: Calling = 'sword', flags: readonly (typeof features)[number][] = features) {
  const h = freshHero('An', calling);
  unlock(h, [...flags], 0);
  return h;
}
const everyLord = Array.from({ length: lords }, (_, lord) => lord);
/** Somebody who has beaten every lord and picked the whole first set. */
function rich(calling: Calling = 'sword', worn: { robe?: Robe; jade?: Jade } = {}) {
  const h = hero(calling);
  h.quests.push('gate', 'kiln', 'palace', 'warden');
  Object.assign(h.journey!.relics!, { won: everyLord, own: [...firstSet], forest: forestNeed });
  Object.assign(h.presets[0], worn);
  return h;
}
const win = (kind: Dungeon, step: number, id = 'a', guests: string[] = []): Passage => ({
  ticket: { id: randomUUID(), v: 1, kind, step, hard: false, seed: 1, members: [id], expires: Date.now() + 1e8 },
  won: true,
  earned: [id],
  guests,
});

it('has two places with one sentence for each piece, the same one on the page and in every receipt', () => {
  expect(Object.keys(robes)).toHaveLength(6);
  expect(Object.keys(jades)).toHaveLength(6);
  expect(firstSet.map((id) => relics[id].place).sort()).toEqual(['jade', 'jade', 'robe', 'robe']);
  expect(everyLord.map(treasureOf)).toEqual(['ember', 'shade', 'ferry', 'twin', 'bell', 'tide', 'bone', 'veil']);
  for (const id of relicIds) {
    expect(!!relics[id].takes, id).toBe(`${id}Takes` in vietnamese);
    for (const said of [vietnamese[`${id}Rule`], english[`${id}Rule`]]) expect(said.match(/[.!?]/g), said).toEqual(['.']);
    expect(english[id]).toMatch(new RegExp('^' + vietnamese[id] + ' \\([A-Z][\\w ]+\\)$'));
  }
});

it('opens nothing and changes no number, page or blow while the feature is off, also for whoever owned it all', () => {
  for (const calling of callings) {
    const plain = hero(calling, before),
      asleep = rich(calling, { robe: 'shade', jade: 'calm' });
    asleep.journey!.relics!.taken = [0, 1, 2, 3, 4];
    asleep.quests = [];
    unlock(asleep, before, 0);
    expect(plain.journey).not.toHaveProperty('relics');
    expect(plain.presets[0]).not.toHaveProperty('robe');
    expect(resolveHero(asleep)).toEqual(resolveHero(plain));
    expect([owned(asleep), waitingSouls(asleep), wornRelics(asleep), lookOf(asleep)]).toEqual([[], [], {}, 0]);
    expect(player('a', asleep).worn).toEqual({});
    expect(gearLabel(asleep)).toEqual(gearLabel(plain));
    for (const command of ['relic:soul:0', 'relic:take:leaf', 'relic:wear:ember'])
      expect(() => journeyCommand(asleep, forge, command, 0)).toThrow('Thao tác không hợp lệ');
    for (const h of [plain, asleep]) {
      for (const tab of ['skills', 'gear']) expect(page(Forge, h, { tab, setTab() {} })).not.toContain('Áo và ngọc');
      expect(page(Training, h, { page: 'stats' })).not.toContain('Hồn thủ lĩnh');
      h.ash = 500;
      h.xp = 500;
      const { before: a, after: b } = previewCraft(h, 'sun');
      expect(card(a, b)).not.toMatch(/Mất|Áo/);
      h.quests.push('warden');
      expect(spoken(passage(h, 'a', win('kiln', 0)))).toMatch(/Đã lưu ải 2$/);
    }
  }
});

it('lets one person alone pick the whole first set, on either way of hunting and in either dungeon', () => {
  const h = hero();
  expect([picks(h), owned(h)]).toEqual([0, []]);
  expect(() => applyRelic(h, 'take:leaf')).toThrow('Chưa có lượt chọn');
  const kill = (camp: number, also: object = {}) =>
    grant(h, { kind: 'mob', source: randomUUID(), camp, ...also }, () => 0.9);
  // The clearings by the bell are another way, and an automatic trip does not count.
  kill(7);
  expect(h.journey!.relics!.forest).toBe(0);
  for (let i = 0; i < forestNeed + 5; i++) kill(i % 6);
  expect(h.journey!.relics!.forest).toBe(forestNeed);
  expect(picks(h)).toBe(1);
  expect(spoken(applyRelic(h, 'take:leaf'))).toBe('Đã nhận và mặc Áo Lá Trúc');
  expect([picks(h), wornRelics(h)]).toEqual([0, { robe: 'leaf', jade: undefined }]);
  expect(() => applyRelic(h, 'take:cloud')).toThrow('Chưa có lượt chọn');
  // Two lamps stand in for the gate, for whoever has nobody to break it with.
  h.quests.push('bamboo');
  for (const watch of ['east', 'north'] as const) for (let i = 0; i < 4; i++) kill(6, { watch });
  expect(deedDone(h, 'gate')).toBe(true);
  h.quests.push('warden');
  passage(h, 'a', win('kiln', 0));
  expect(picks(h)).toBe(1);
  passage(h, 'a', win('kiln', 1));
  for (let step = 0; step < 3; step++) passage(h, 'a', win('palace', step));
  expect(deeds.every((d) => deedDone(h, d))).toBe(true);
  for (const id of ['cloud', 'drop', 'calm']) applyRelic(h, 'take:' + id);
  expect(picks(h)).toBe(0);
  // The lords of the Tower come after these, each behind a door of his own.
  for (const kind of lordKinds) passage(h, 'a', win(kind, 0));
  expect(owned(h).sort()).toEqual([...relicIds].sort());
  for (const id of firstSet) expect(() => applyRelic(h, 'take:' + id)).toThrow('Không chọn được món này');
  expect(() => applyRelic(h, 'take:ember')).toThrow('Không chọn được món này');
});

it('gives the treasure and the soul of a lord with the first victory and never again, also to a helper', () => {
  const h = hero();
  h.quests.push('warden');
  expect(spoken(passage(h, 'a', win('kiln', 0)))).toBe(
    'Thợ giữ than · +20 tu vi · +5 tro · Đã lưu ải 2 · Nhận Áo Giữ Than và Hồn Thợ giữ than',
  );
  expect([owned(h), waitingSouls(h)]).toEqual([['ember'], [0]]);
  expect(spoken(passage(h, 'a', win('kiln', 0)))).not.toContain('Nhận');
  expect(spoken(passage(h, 'a', win('kiln', 1, 'a', ['a'])))).toContain('Đã giúp đồng đội · Nhận Áo Bóng Lò và Hồn Bóng lò');
  // Whoever did too little gets nothing, and so does nobody for a fight that was lost.
  h.quests.push('kiln');
  expect(spoken(passage(h, 'a', { ...win('palace', 0), earned: [] }))).toContain('Chưa đủ công');
  passage(h, 'a', { ...win('palace', 0), won: false });
  expect(h.journey!.relics!.won).toEqual([0, 1]);
  // Opening the book again and again finds the same.
  for (let i = 0; i < 3; i++) unlock(h, [...features], 0);
  expect(h.journey!.relics!.won).toEqual([0, 1]);
});

it('remembers the lords who fell before there was a book', () => {
  const h = hero('fist', before);
  h.quests.push('warden', 'kiln');
  h.journey!.runs!.tickets.palace = { ...win('palace', 2).ticket, step: 2 };
  const old = structuredClone(h);
  unlock(h, before, 0);
  expect(h).toEqual(old);
  unlock(h, [...features], 0);
  expect(h.journey!.relics).toEqual({ won: [0, 1, 2, 3], taken: [], own: [], forest: 0 });
  expect(owned(h)).toEqual(['ember', 'shade', 'ferry', 'twin']);
  expect(picks(h)).toBe(1);
  h.quests.push('palace');
  unlock(h, [...features], 0);
  expect(h.journey!.relics!.won).toEqual([0, 1, 2, 3, 4]);
});

it('reads the numbers of the old books, whatever the fights are called now', () => {
  expect(lordNumber).toMatchObject({ keeper: 0, shade: 1, ferryman: 2, twins: 3, bell: 4 });
  expect(new Set(Object.values(lordNumber)).size).toBe(lords);
  expect([0, 1, 2, 3, 4].map((lord) => [lordOf(lord), shown(lordSaid(lordOf(lord)!)), treasureOf(lord)])).toEqual([
    ['keeper', 'Thợ giữ than', 'ember'],
    ['shade', 'Bóng lò', 'shade'],
    ['ferryman', 'Người đưa đò', 'ferry'],
    ['twins', 'Đôi hộ đăng', 'twin'],
    ['bell', 'Chủ chuông', 'bell'],
  ]);
  expect([lordOf(-1), lordOf(99), treasureOf(99)]).toEqual([undefined, undefined, undefined]);
  // A book as it was saved before the fights had names.
  const h = hero();
  h.journey!.relics = JSON.parse('{"won":[1,3],"taken":[3],"own":["leaf"],"forest":12}');
  unlock(h, [...features], 0);
  expect(h.journey!.relics).toEqual({ won: [1, 3], taken: [3], own: ['leaf'], forest: 12 });
  expect([owned(h), waitingSouls(h)]).toEqual([['leaf', 'shade', 'twin'], [1]]);
});

it('takes a soul in once, anywhere out of a fight, for one percent of health each and for every calling', () => {
  for (const calling of callings) {
    const h = rich(calling),
      { max, power, poise, tempo } = resolveHero(h);
    for (let lord = 0; lord < lords; lord++) {
      expect(spoken(journeyCommand(h, far, 'relic:soul:' + lord, 0))).toBe('Đã hấp thụ Hồn ' + shown(lordSaid(lordOf(lord)!)) + ' · +1% HP tối đa');
      expect(resolveHero(h)).toMatchObject({ max: Math.round(max * (1 + (lord + 1) / 100)), power, poise, tempo });
      expect(() => journeyCommand(h, far, 'relic:soul:' + lord, 0)).toThrow('Đã hấp thụ hồn này');
    }
    for (const bad of [String(lords), '-1', '', '1.0', '00', 'x']) expect(() => applyRelic(h, 'soul:' + bad)).toThrow('Chưa có hồn này');
    // Another calling is still the same person.
    const next = callings.find((c) => c !== calling)!;
    changeCalling(h, next, 0);
    unlock(h, [...features], 0);
    expect(waitingSouls(h)).toEqual([]);
    expect(resolveHero(h).max).toBe(Math.round(resolveHero(hero(next)).max * (1 + lords / 100)));
    const { parts } = strength(h);
    expect(parts.at(-1)).toMatchObject({ source: 'soul', power: 0, tempo: 0, poise: 0 });
  }
  const h = hero();
  expect(() => applyRelic(h, 'soul:0')).toThrow('Chưa có hồn này');
});

it('keeps all sources together under the ceiling without holding anybody back', () => {
  let most = 0;
  for (const calling of callings)
    for (const weapon of ['sun', 'mist', 'reed'] as const)
      for (const charm of ['coal', 'pearl', 'cord'] as const) {
        const h = rich(calling);
        h.xp = realms[9][1];
        h.rootKnown = true;
        h.owned = Object.keys(recipes) as Hero['owned'];
        Object.assign(h.presets[0], { weapon, charm });
        unlock(h, [...features], 0);
        h.journey!.book.passed = doors.length;
        for (const item of h.journey!.bench!.items) item.level = 9;
        const bare = strength(h).total;
        h.journey!.relics!.taken = [...everyLord];
        for (const robe of [undefined, ...Object.keys(robes)] as (Robe | undefined)[])
          for (const jade of [undefined, ...Object.keys(jades)] as (Jade | undefined)[]) {
            Object.assign(h.presets[0], { robe, jade });
            const { total, parts } = strength(h);
            expect(1000 + parts.reduce((sum, p) => sum + p.worth, 0)).toBe(total);
            expect(total / bare).toBeCloseTo(1 + lords / 100, 2);
            most = Math.max(most, total);
          }
      }
  expect(most).toBe(1929);
  expect(most).toBeLessThan(ceiling);
});

it('changes robe and jade only at the forge, set by set, and brings them along to another calling', () => {
  const h = rich();
  h.xp = 6000;
  expect(() => journeyCommand(h, far, 'relic:wear:ember', 0)).toThrow('Trở về lò rèn');
  expect(spoken(journeyCommand(h, forge, 'relic:wear:ember', 0))).toBe('Đang dùng Áo Giữ Than');
  journeyCommand(h, forge, 'relic:wear:bell', 0);
  craft(h, 'preset-1');
  expect(wornRelics(h)).toEqual({});
  journeyCommand(h, forge, 'relic:wear:leaf', 0);
  craft(h, 'preset-0');
  expect(wornRelics(h)).toEqual({ robe: 'ember', jade: 'bell' });
  h.xp = 100;
  changeCalling(h, 'seal', 0);
  expect(wornRelics(h)).toEqual({ robe: 'ember', jade: 'bell' });
  journeyCommand(h, forge, 'relic:off:robe', 0);
  expect(h.presets[0]).not.toHaveProperty('robe');
  expect(() => journeyCommand(h, forge, 'relic:off:robe', 0)).toThrow('Chỗ này đang trống');
  changeCalling(h, 'sword', 0);
  expect(wornRelics(h)).toEqual({ robe: 'ember', jade: 'bell' });
  for (const bad of ['relic:wear:sun', 'relic:wear:', 'relic:wear', 'relic:melt:leaf', 'relic:off:weapon', 'relic:', 'relic:wear:constructor'])
    expect(() => journeyCommand(h, forge, bad, 0), bad).toThrow();
  const poor = hero();
  expect(() => journeyCommand(poor, forge, 'relic:wear:ember', 0)).toThrow('Chưa có món này');
});

/* One rule for each piece. Everything else about the fight stays as it was. */
type Stage = { z: Zone; p: Fighter; m: Mob; step: (keys?: number, x?: number, z?: number) => void };
function stage(worn: { robe?: Robe; jade?: Jade }, calling: Calling = 'sword', kind: 'husk' | 'brute' = 'brute'): Stage {
  const z = new Zone('shore', 'relics');
  z.mobs.clear();
  const p = z.join('u', rich(calling, worn), pt(-30, -10)),
    m = z.spawn(kind, offset(p, 0, 2));
  Object.assign(p, { auto: false, hp: 100 });
  m.next = Infinity;
  const step = (keys = 0, x = 0, zz = 0) => {
    p.input = { x, z: zz, keys };
    p.lastInput = p.lastActive = z.t;
    z.step();
  };
  step();
  return { z, p, m, step };
}
const hurt = ({ z, p, m }: Stage, damage: number, cause: Mob | undefined = m) => {
  p.immune = 0;
  (z as unknown as { hurt(p: Fighter, n: number, cause?: Mob): void }).hurt(p, damage, cause);
};
const threaten = ({ z, p }: Stage, ticks: number, ...mobs: Mob[]) => {
  for (const m of mobs) Object.assign(m, { warn: z.t + ticks, target: 'u', radius: 3.5, face: Math.atan2(p.x - m.x, p.z - m.z) });
};
/** A guard on the beat, against everybody who strikes then. */
function guard(s: Stage, ...others: Mob[]) {
  const { m, step } = s;
  threaten(s, 8, m, ...others);
  for (let i = 0; i < 4; i++) step();
  step(key.slash);
  while (m.warn) step();
}
for (const calling of callings) {
  const at = (worn: { robe?: Robe; jade?: Jade }) => stage(worn, calling);
  it('Áo Lá Trúc keeps the field quiet until the first blow · ' + calling, () => {
    const seen = (worn: { robe?: Robe }) => {
      const s = at(worn);
      Object.assign(s.m, offset(s.p, 0, 6), { home: offset(s.p, 0, 6) });
      for (let i = 0; i < 2 * HZ; i++) s.step();
      return { ...s, was: s.m.target };
    };
    expect(seen({}).was).toBe('u');
    const s = seen({ robe: 'leaf' });
    expect(s.was).toBe('');
    // Whoever strikes first is noticed, by the one he hit and by the others.
    const other = s.z.spawn('husk', offset(s.p, 3, 7));
    Object.assign(s.m, offset(s.p, 0, 1));
    s.step(key.slash);
    for (let i = 0; i < 2 * HZ; i++) s.step();
    expect([s.m.target, other.target]).toEqual(['u', 'u']);
    // The gate sends its children after everybody.
    const gate = at({ robe: 'leaf' }),
      child = gate.z.spawn('husk', offset(gate.p, 0, 6), true);
    for (let i = 0; i < HZ; i++) gate.step();
    expect(child.target).toBe('u');
  });
  it('Ngọc Hồ Ly shakes off with a dash whoever is after him, once he has struck nobody for four seconds · ' + calling, () => {
    const flees = (jade?: Jade) => {
      const s = at({ jade }),
        { m, p } = s;
      Object.assign(m, offset(p, 0, 5), { home: offset(p, 0, 5) });
      for (let i = 0; i < HZ; i++) s.step();
      expect(m.target).toBe('u');
      s.step(key.dash, 0, -1);
      for (let i = 0; i < 2 * HZ; i++) s.step();
      return { ...s, was: m.target };
    };
    expect(flees().was).toBe('u');
    const s = flees('veil');
    expect(s.was).toBe('');
    // It never finds him again by itself, however near he stands, and it does as soon as he has struck it.
    const comes = () => Object.assign(s.m, offset(s.p, s.p.face, 1.2));
    comes();
    for (let i = 0; i < HZ; i++) s.step();
    expect(s.m.target).toBe('');
    comes();
    s.step(key.slash);
    for (let i = 0; i < 2 * HZ; i++) s.step();
    expect(s.m.target).toBe('u');
    // Whoever is about to strike does not lose him either.
    const other = at({ jade: 'veil' });
    Object.assign(other.m, offset(other.p, 0, 2), { home: offset(other.p, 0, 2), next: 0 });
    for (let i = 0; i < 5 * HZ && !other.m.warn; i++) other.step();
    expect(other.m.warn).toBeGreaterThan(0);
    other.step(key.dash, 0, -1);
    for (let i = 0; i < 2 * HZ; i++) other.step();
    expect(other.m.target).toBe('u');
    // It goes after him while he fights, however often he dashes, and so does one that he has not struck himself.
    const flee = () => {
      for (const m of [s.m, late]) Object.assign(m, { warn: 0, next: s.z.t + 5 * HZ });
      s.p.dash = 0;
      s.step(key.dash, 0, -1);
      for (let i = 0; i < HZ / 2; i++) s.step();
      return [s.m.target, late.target];
    };
    const late = s.z.spawn('husk', offset(s.p, 0, 6));
    Object.assign(s.m, { hp: s.m.max, warn: 0, next: s.z.t + 5 * HZ });
    comes();
    s.step(key.slash);
    for (let i = 0; i < HZ; i++) s.step();
    expect(flee()).toEqual(['u', 'u']);
    // Once he has let everybody be, the next dash rids him of both.
    for (let i = 0; i < 4 * HZ; i++) s.step();
    expect(flee()).toEqual(['', '']);
  });
  it('Áo Mây Trôi gives the dash back with a perfect guard, and only that · ' + calling, () => {
    for (const [robe, free] of [[undefined, false], ['cloud', true]] as const) {
      const s = at({ robe });
      s.p.dash = s.z.t + 1000;
      guard(s);
      expect(s.p.anim).toBe('parry_1');
      expect(s.p.dash <= s.z.t).toBe(free);
    }
  });
  it('Áo Giữ Than lets a blow land under a blow while there is poise left, once in half a minute · ' + calling, () => {
    for (const [robe, combo, poise, lands] of [
      [undefined, 2, 30, true],
      [undefined, 1, 30, false],
      [undefined, 0, 30, false],
      ['ember', 1, 30, true],
      ['ember', 0, 30, true],
      ['ember', 0, 3, false],
      ['ember', 2, 3, false],
    ] as const) {
      const s = at({ robe });
      Object.assign(s.p, { combo, comboUntil: s.z.t + 60 });
      s.step(key.slash);
      s.p.poise = poise;
      const { hp } = s.m;
      hurt(s, 5);
      for (let i = 0; i < HZ; i++) s.step();
      expect(s.m.hp < hp, `${robe} after blow ${combo} with ${poise}`).toBe(lands);
    }
    const s = at({ robe: 'ember' });
    s.m.hp = s.m.max = 10000;
    /** Whether his cut lands although he is struck in it. */
    const through = (combo: number) => {
      while (s.p.until > s.z.t) s.step();
      Object.assign(s.p, { combo, comboUntil: s.z.t + 60, hp: 100 });
      s.step(key.slash);
      s.p.poise = 30;
      const { hp } = s.m;
      hurt(s, 5);
      for (let i = 0; i < HZ; i++) s.step();
      return s.m.hp < hp;
    };
    // The third cut never needed the robe, and leaves it as it is.
    expect([through(2), s.p.glows]).toEqual([true, 0]);
    const began = s.z.t;
    expect([through(0), through(1), through(2)]).toEqual([true, false, true]);
    expect(s.p.glows - began).toBeGreaterThanOrEqual(embers);
    while (s.z.t < s.p.glows) s.step();
    expect([through(1), through(0)]).toEqual([true, false]);
  });
  it('Áo Bóng Lò lets a second dash follow the first, and that one only evades · ' + calling, () => {
    const { total, cooldown } = frameData[calling].dash;
    /** On which ticks somebody dashes who presses all the time, or not before `wait` ticks after the first. */
    const dashes = (robe?: Robe, wait = 0) => {
      const s = at({ robe }),
        out: number[] = [];
      for (let i = 0, end = s.p.endDash; i < 3 * cooldown; i++) {
        s.step(i && i < wait ? 0 : key.dash);
        if (s.p.endDash !== end) out.push(i);
        end = s.p.endDash;
      }
      return out;
    };
    expect(dashes()).toEqual([0, cooldown, 2 * cooldown]);
    // The second one puts nothing off: the next whole dash comes when it came before.
    expect(dashes('shade')).toEqual([0, 1, 2].flatMap((n) => [n * cooldown, n * cooldown + total]));
    // It waits for him until the next whole dash is there.
    expect(dashes('shade', cooldown - 1).slice(0, 3)).toEqual([0, cooldown - 1, cooldown - 1 + total]);
    // Both turn a blow aside. Only the first is followed by the breath after a dodge and by the cut out of a dash.
    for (const nth of [1, 2]) {
      const s = at({ robe: 'shade' });
      for (let i = 1; i <= nth; i++) {
        while (s.p.endDash > s.z.t) s.step();
        Object.assign(s.m, offset(s.p, s.p.face, 2));
        if (i === nth) threaten(s, 3, s.m);
        s.step(key.dash);
      }
      while (s.m.warn) s.step();
      s.m.next = Infinity;
      expect([s.p.hp, s.p.still > s.z.t]).toEqual([100, nth === 1]);
      while (s.p.endDash > s.z.t) s.step();
      s.step(key.slash);
      expect(s.p.branch).toBe(nth === 1);
    }
  });
  it('Áo Đưa Đò lets no more than two enemies of the field strike at a time · ' + calling, () => {
    const most = (robe: Robe | undefined, child: boolean) => {
      const s = at({ robe }),
        crowd = [0.8, 1.7, 2.6, 3.5].map((turn, i) => s.z.spawn(i === 3 ? 'wisp' : 'husk', offset(s.p, turn, i === 3 ? 6 : 1.6), child)),
        struck = new Set<string>();
      s.m.hp = 0;
      let together = 0;
      for (let i = 0; i < 20 * HZ; i++) {
        s.p.hp = s.p.max;
        s.step();
        const now = crowd.filter((m) => m.warn && m.target === 'u');
        together = Math.max(together, now.length);
        for (const m of now) struck.add(m.id);
      }
      // They take turns, and the one who comes last may find no gap.
      expect(struck.size).toBeGreaterThan(2);
      return together;
    };
    expect(most(undefined, false)).toBeGreaterThan(2);
    expect(most('ferry', false)).toBe(2);
    // The gate sends its children all together.
    expect(most('ferry', true)).toBeGreaterThan(2);
  });
  it('Ngọc Giọt Sương gives the dash back with each soul · ' + calling, () => {
    for (const [jade, free] of [[undefined, false], ['drop', true]] as const) {
      const s = at({ jade });
      s.m.hp = s.m.max = 1;
      s.p.dash = s.z.t + 1000;
      s.step(key.slash);
      for (let i = 0; i < HZ && s.m.hp; i++) s.step();
      expect(s.m.hp).toBe(0);
      expect(s.p.dash <= s.z.t).toBe(free);
    }
  });
  it('Ngọc Lặng keeps the breath for one blow, however long that takes · ' + calling, () => {
    const after = (jade: Jade | undefined, wait: number) => {
      const s = at({ jade });
      threaten(s, 3, s.m);
      s.step(key.dash);
      while (s.m.warn || s.p.endDash >= s.z.t) s.step();
      s.m.next = Infinity;
      for (let i = 0; i < wait; i++) s.step();
      Object.assign(s.m, offset(s.p, s.p.face, 2));
      const strong: boolean[] = [];
      for (let n = 0; n < 2; n++) {
        const held = s.p.still > s.z.t + 1;
        s.step(key.slash);
        strong.push(held);
        while (s.p.until > s.z.t) s.step();
      }
      return strong;
    };
    expect(after(undefined, 0)).toEqual([true, true]);
    expect(after(undefined, 2 * HZ)).toEqual([false, false]);
    expect(after('calm', 0)).toEqual([true, false]);
    expect(after('calm', 60 * HZ)).toEqual([true, false]);
    // Neither another set nor a new life begins with it.
    for (const end of [(s: Stage) => equip(s.p, rich(calling)), (s: Stage) => hurt(s, 1000)]) {
      const s = at({ jade: 'calm' });
      threaten(s, 3, s.m);
      s.step(key.dash);
      while (s.m.warn) s.step();
      expect(s.p.still).toBeGreaterThan(s.z.t);
      end(s);
      expect(s.p.still).toBeLessThanOrEqual(s.z.t);
    }
  });
  it('Ngọc Song Đăng keeps his health, though not his blow, for a second and a half after a perfect guard · ' + calling, () => {
    for (const [jade, safe] of [[undefined, false], ['twin', true]] as const) {
      const s = at({ jade }),
        other = s.z.spawn('husk', offset(s.p, 0.6, 1.5));
      const { hp } = s.p;
      guard(s, other);
      expect(s.p.hp === hp).toBe(safe);
      if (!safe) continue;
      // Nothing of this makes a guard count for less, and a late one is no beginning.
      s.m.next = other.next = Infinity;
      expect(s.p.anim).toBe('hurt');
      while (Math.max(s.p.until, s.p.immune) > s.z.t) s.step();
      guard(s);
      expect(s.p.anim).toBe('parry_1');
      for (const [wait, hurts] of [[1.4 * HZ, false], [0.2 * HZ, true]] as const) {
        for (let i = 0; i < wait; i++) s.step();
        Object.assign(s.p, { combo: 0, comboUntil: 0 });
        s.step(key.slash);
        expect(s.p.anim).toMatch(/^slash_1/);
        const { poise } = s.p;
        s.z.events.length = 0;
        hurt(s, 5);
        expect([s.p.hp < hp, s.p.poise < poise, s.p.anim]).toEqual([hurts, hurts, 'hurt']);
        // He is told of a hit, and never of a guard that he did not raise.
        expect(s.z.events.map((e) => [e.type, e.hurt, e.amount])).toEqual([['hit', true, hurts ? 5 : 0]]);
        while (s.p.until > s.z.t) s.step();
      }
    }
  });
  it('Ngọc Vọng Chuông returns a third of what the one who hurt him took, within two seconds · ' + calling, () => {
    const back = (jade: Jade | undefined, wait: number, other = false) => {
      const s = at({ jade });
      hurt(s, 21, other ? s.z.spawn('husk', offset(s.p, 3, 20)) : s.m);
      const { hp } = s.p;
      for (let i = 0; i < wait; i++) s.step();
      Object.assign(s.m, offset(s.p, s.p.face, 2));
      s.step(key.slash);
      for (let i = 0; i < HZ; i++) s.step();
      return s.p.hp - hp;
    };
    expect(back('bell', HZ / 2)).toBe(7);
    expect(back('bell', 2 * HZ)).toBe(0);
    expect(back('bell', HZ / 2, true)).toBe(0);
    expect(back(undefined, HZ / 2)).toBe(0);
  });
}
it('never holds more life, poise or safety than the limits allow, with any robe beside any jade', () => {
  for (const robe of Object.keys(robes) as Robe[])
    for (const jade of Object.keys(jades) as Jade[])
      for (const calling of callings) {
        const s = stage({ robe, jade }, calling),
          { dash } = frameData[calling];
        const other = s.z.spawn('husk', offset(s.p, 1, 2)),
          deaths = s.z.deaths;
        let safe = 0,
          dashes = 0;
        const seconds = 20;
        for (let i = 0, end = s.p.endDash; i < seconds * HZ; i++) {
          s.step((i % 9 ? 0 : key.slash) | (i % 5 ? 0 : key.dash) | (i % 31 ? 0 : key.cast), Math.sin(i / 40), Math.cos(i / 40));
          if (s.p.endDash !== end) dashes++;
          end = s.p.endDash;
          expect(s.p.hp).toBeLessThanOrEqual(s.p.max);
          expect(s.p.poise).toBeLessThanOrEqual(s.p.stats.poise);
          expect(s.p.max).toBe(s.p.stats.max);
          safe += +(s.p.immune > s.z.t && s.p.endDash - dash.total + dash.immune === s.p.immune);
          if (s.m.hp < 100) s.m.hp = s.m.max;
          s.m.next = Math.min(s.m.next, s.z.t + 30);
          other.hp = other.max;
          if (s.p.hp < 40) s.p.hp = 100;
        }
        expect(s.z.deaths).toBe(deaths);
        // A guard or a dodge on the beat gives one dash back at most every so often, as it did before.
        const most = (seconds * HZ) / dash.cooldown + seconds / 2;
        expect(dashes, robe + ' ' + jade).toBeLessThan(robe === 'shade' ? 2 * most : most);
        expect(safe / (seconds * HZ)).toBeLessThan(0.75);
      }
}, 30_000);
it('takes the rules on in the middle of a fight and forgets them with the set', () => {
  const s = stage({ robe: 'ferry' });
  expect(s.p.worn.robe).toBe('ferry');
  const h = structuredClone(s.p.hero);
  applyRelic(h, 'wear:shade');
  equip(s.p, h);
  expect(s.p.worn.robe).toBe('shade');
});

const page = (part: unknown, h: Hero, more: object = {}) => {
  const self = { ...places.forge, calling: h.calling ?? 'sword' };
  const frame = { area: 'shore', combat: false, dead: 0 };
  return text(
    renderToStaticMarkup(createElement(part as never, { hero: h, frame, self, send() {}, open() {}, track() {}, ...more } as never)),
  );
};
const rule = (id: Relic) => shown(say(`relics.${id}Rule`));
const text = (html: string) => html.replace(/<svg.*?<\/svg>/g, '→').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const card = (a: Hero, b: Hero, workshop = false) =>
  text(renderToStaticMarkup(createElement(WorldCompare, { before: a, after: b, workshop })));
it('says on the card what every change takes away, in numbers, sets, engravings and rules', () => {
  const h = rich('sword', { robe: 'leaf' });
  Object.assign(h, { xp: 6000, ash: 5000, owned: ['sun', 'coal', 'mist', 'link'] });
  Object.assign(h.presets[0], { weapon: 'sun', charm: 'coal' });
  unlock(h, [...features], 0);
  const wear = previewRelic(h, 'wear:ember');
  expect(changedRelics(wear.before, wear.after)).toEqual([{ place: 'robe', old: 'leaf', now: 'ember' }]);
  expect(losses(wear.before, wear.after)).toEqual([]);
  expect(compareGear(wear.before, wear.after).changes).toEqual([]);
  const said = card(wear.before, wear.after);
  expect(said).toContain('|Áo Lá Trúc → Áo Giữ Than|');
  expect(said).toContain(rule('ember'));
  expect(said).toContain('Không còn: ' + rule('leaf'));
  // A robe that is taken off is not gone. The card says which rule goes with it, and never that nothing does.
  expect(said).not.toMatch(/Mất|Không mất gì/);
  expect(card(h, previewRelic(h, 'wear:drop').after)).toContain('Không mất gì.');
  expect(card(h, previewRelic(h, 'off:robe').after)).toMatch(/\|Áo Lá Trúc → Để trống\|Không còn: [^|]+\|(?!.*Không mất gì)/);
  // One jade takes something away by itself.
  const calm = card(h, previewRelic(h, 'wear:calm').after);
  expect(calm).toContain('|Không còn: Tĩnh Thủy tăng mọi đòn trong 1,7 giây.|');
  expect(calm).not.toContain('Không mất gì');
  const blade = previewCraft(h, 'mist');
  expect(card(blade.before, blade.after)).toMatch(/Mất [\d,]+ lực · bộ Bình Minh/);
  // Another set has nothing in the two places yet.
  const set = previewCraft(h, 'preset-1');
  expect(card(set.before, set.after)).toContain('Không còn: ' + rule('leaf'));
  const other = structuredClone(h);
  changeCalling(other, 'seal', 0);
  expect(card(h, other)).toMatch(/Mất .*HP.* · lối đánh của Kiếm Sĩ/);
  // The preview has changed nothing.
  expect(wornRelics(h)).toEqual({ robe: 'leaf', jade: undefined });
});
it('never says that nothing is lost when a set only fights in another way, a piece is melted or a price is paid', () => {
  const h = rich();
  Object.assign(h, { xp: 60000, ash: 5000, rootKnown: true, owned: ['link', 'sun'] });
  Object.assign(h.presets[0], { weapon: 'sun', root: 'focus', pair: ['pierce', 'crush'], third: true, sweep: true });
  Object.assign(h.presets[1], structuredClone(h.presets[0]), { root: 'pursuit', pair: ['pierce', 'slash'], third: false, sweep: false });
  unlock(h, [...features], 0);
  const set = previewCraft(h, 'preset-1');
  expect(losses(set.before, set.after)).toEqual([]);
  expect(changedChoices(set.before, set.after).map(({ of }) => of)).toEqual(['root', 'pair', 'third', 'sweep']);
  const said = card(set.before, set.after);
  expect(said).toContain('|Gốc kiếm| Phản Kiếm → Lướt Kiếm|');
  expect(said).toContain('|Cặp kiếm| Kinh Lôi và Phá Sơn → Kinh Lôi và Nguyệt Đao|');
  expect(said).toMatch(/\|Không còn: Phản Kiếm · Phá Sơn · Nhánh phụ · Quét\|/);
  expect(said).not.toContain('Không mất gì');
  // A melted piece is gone with everything that was put into it, worn or not.
  const b = h.journey!.bench!;
  b.items.push({ ...b.items[0], id: 'r9', level: 7, lines: ['wide', 'plain'] });
  const bench = (command: string) => previewOf(h, (copy) => work(copy, forge, command, 0));
  const melt = bench('melt:r9:' + b.items.at(-1)!.revision);
  expect(card(melt.before, melt.after)).toMatch(/\|Mất Nhật kiếm \+7 có nét Lưỡi rộng\|/);
  expect(card(melt.before, melt.after)).not.toContain('Không mất gì');
  // Without the feature the forge says what it always said, also about a piece that is melted.
  for (const flags of [features, before]) {
    const on = flags === features,
      old = structuredClone(h);
    old.journey!.features = [...flags];
    const sword = (x: Hero) => x.journey!.bench!.items.find(({ id }) => id === x.journey!.bench!.refs[0].weapon!.id)!;
    sword(old).level = 3;
    const cut = structuredClone(old);
    sword(cut).lines[0] = 'wide';
    expect(losses(cut, old).map((x) => shown(x))).toEqual([on ? 'nét Lưỡi rộng của Nhật kiếm +3' : 'nét Lưỡi rộng']);
    const less = previewOf(old, (copy) => work(copy, forge, 'melt:r9:' + b.items.at(-1)!.revision, 0));
    expect(losses(less.before, less.after).map((x) => shown(x))).toEqual(on ? ['Nhật kiếm +7 có nét Lưỡi rộng'] : []);
  }
  // What is only paid is said as a price.
  add(b, 'blank', 5, true);
  const made = bench('copy:r9:' + b.items.at(-1)!.revision);
  expect(card(made.before, made.after)).toContain('Ngoài chi phí thì không mất gì.');
});
it('takes the card of a set away with whoever leaves the forge, and the page stays', async () => {
  const h = rich('sword', { robe: 'leaf' });
  Object.assign(h, { xp: 60000, rootKnown: true, owned: ['link', 'sun'] });
  unlock(h, [...features], 0);
  meritCommand(h, forge, 'spare:save', 0);
  applyRelic(h, 'wear:ember');
  let self: object = { ...places.forge, calling: 'sword' };
  const frame = { area: 'shore', combat: false, dead: 0 };
  const seen = await setUp(() =>
    createElement(WorldMerits as never, { hero: h, frame, self, send() {}, open() {}, track() {} } as never),
  );
  await seen.press('Tự luyện');
  await seen.press('Đổi với bộ 1');
  expect(seen.text()).toMatch(/Áo Giữ Than\s+Áo Lá Trúc/);
  self = { ...far, calling: 'sword' };
  await seen.again();
  expect(seen.button('Ghim lò rèn')).toBeTruthy();
  expect(seen.text()).not.toContain('Áo Lá Trúc');
  self = { ...places.forge, calling: 'sword' };
  await seen.again();
  // The question does not come back by itself.
  expect(seen.button('Lưu bộ 1')).toBeTruthy();
  await seen.leave();
  vi.unstubAllGlobals();
});
it('tells whoever may pick a piece, once with the deed and at the forge until it is done', () => {
  const h = hero();
  h.quests.push('bamboo', 'warden');
  const said = grant(h, { kind: 'gate', source: randomUUID() }, () => 0.9);
  expect(spoken(said)).toContain(' · Được chọn một áo hoặc ngọc');
  expect(spoken(grant(h, { kind: 'gate', source: randomUUID() }, () => 0.9))).not.toContain('Được chọn');
  const at = (tab: string) => page(Forge, h, { tab, setTab() {} });
  expect(at('gear')).toContain('|Áo và ngọc · 1 món đang chờ bạn.|');
  applyRelic(h, 'take:leaf');
  expect(at('gear')).not.toContain('đang chờ bạn');
  expect(spoken(passage(h, 'a', win('kiln', 1)))).toMatch(/Hoàn tất .* · Được chọn một áo hoặc ngọc$/);
  // Both the pick of the dungeon and the soul of its lord wait now.
  expect(at('skills')).toContain('|Áo và ngọc · 2 món đang chờ bạn.|');
});
it('keeps picture, music and guard clear while the breath only waits for its blow', () => {
  const h = hero(),
    self = { x: 0, z: 0 };
  const seen = (still: number, combat: boolean, guard = true) => {
    const f = { still, combat, guard } as unknown as Frame;
    const word = response(h, f, self);
    return [underWater(f), word && speakers.vi(word)];
  };
  // The usual breath, from its beginning to its end, in a fight or out of it.
  for (const combat of [true, false]) {
    expect(seen(breath.lasts, combat)).toEqual([true, 'Tĩnh Thủy']);
    expect(seen(1, combat)).toEqual([true, 'Tĩnh Thủy']);
    expect(seen(0, combat)).toEqual([false, 'Đỡ']);
    expect(seen(breath.kept, combat)).toEqual([true, 'Tĩnh Thủy']);
  }
  const later = breath.kept - 60 * HZ;
  expect(seen(later, false)).toEqual([false, 'Đỡ']);
  expect(seen(later, false, false)).toEqual([false, 'Tĩnh Thủy']);
  expect(seen(later, true)).toEqual([true, 'Đỡ']);
});
it('shows the card wherever gear changes, and the way to each piece on its page', () => {
  const h = rich('fist', { robe: 'ferry' });
  h.journey!.relics!.taken = [1];
  const all = page(WorldRelics, h);
  for (const id of relicIds) expect(all).toContain(shown(say(`relics.${id}`)) + '|');
  for (const id of relicIds) expect(all).toContain(rule(id));
  expect(all).toContain('Đã hấp thụ 1/' + lords);
  expect(all.match(/\|Hấp thụ\|/g)).toHaveLength(lords - 1);
  const poor = page(WorldRelics, hero());
  for (let lord = 0; lord < lords; lord++) expect(poor).toContain('Thắng ' + shown(lordSaid(lordOf(lord)!)));
  expect(poor).not.toMatch(/\|(Hấp thụ|Mang vào|Chọn)\|/);
  expect(page(Forge, h, { tab: 'gear', setTab() {} })).toContain('|Áo và ngọc|');
  const left = page(WorldRelics, h, { tab: 'lord:3' });
  expect(left).toContain('Đôi hộ đăng để lại cho bạn');
  expect(left).toContain('|Ngọc · Để trống → Ngọc Song Đăng|');
  // A piece from the shelf of the forge comes with the card as well.
  Object.assign(h, { xp: 6000, owned: ['link', 'sun'] });
  unlock(h, [...features], 0);
  h.journey!.bench!.waiting.push({ ...h.journey!.bench!.items[0], id: 'r9' });
  expect(page(WorldWorkshop, h)).toContain('Nhận vào kho');
  h.journey!.relics!.taken = [0, 1];
  expect(page(Training, h, { page: 'stats' })).toContain('Hồn thủ lĩnh · Đã hấp thụ 2/' + lords + '|+3 HP');
});
it('plays the scene of a soul once, with the health before and after, and a way out of it', () => {
  const h = rich(),
    next = structuredClone(h);
  applyRelic(next, 'soul:2');
  const taken = takenBetween(h, next)!;
  expect(taken).toEqual({ lord: 2, from: 120, to: 121 });
  expect([takenBetween(undefined, next), takenBetween(next, next), takenBetween(hero('sword', before), next)]).toEqual([undefined, undefined, undefined]);
  const scene = text(renderToStaticMarkup(createElement(SoulScene, { taken, close() {} })));
  expect(scene).toContain('Hồn Người đưa đò|');
  expect(scene).toContain('HP tối đa từ 120 lên 121');
  expect(scene).toContain('Bỏ qua');
  const won = hero();
  won.quests.push('warden');
  const later = structuredClone(won);
  passage(later, 'a', win('kiln', 0));
  expect([wonBetween(won, later), wonBetween(later, later), wonBetween(undefined, later)]).toEqual([0, undefined, undefined]);
});
it('shows the robe and the jade to others in the look, beside everything that was there', () => {
  for (const robe of [undefined, ...Object.keys(robes)] as (Robe | undefined)[])
    for (const jade of [undefined, ...Object.keys(jades)] as (Jade | undefined)[]) {
      const look = lookOf(rich('seal', { robe, jade })) | looks.bellHard | looks.seat;
      expect([robeOf(look), jadeOf(look), look & looks.bellHard, look & looks.seat]).toEqual([robe, jade, looks.bellHard, looks.seat]);
    }
  expect([robeOf(0xff), jadeOf(0xff)]).toEqual([undefined, undefined]);
});
it('cannot be melted, and the forge says why', () => {
  const h = rich();
  Object.assign(h, { xp: 6000, owned: ['link', 'sun'] });
  unlock(h, [...features], 0);
  for (const id of ['leaf', 'bell'])
    expect(() => journeyCommand(h, forge, 'shop:melt:' + id + ':0@1', 0)).toThrow('Áo, ngọc và hồn thủ lĩnh không bán, gửi, trao đổi hay tháo lấy phôi được');
  expect(isRelic('sun')).toBe(false);
});

const url = process.env.WORLD_TEST_DB;
it.skipIf(!url)('takes a soul in once in two tabs, after a lost answer and through a change of calling, and the books agree', () =>
  isolated(async (store, reopen, admin) => {
    const token = await store().create('Hồn'),
      { id } = await store().lookup(token),
      read = async () => (await store().lookup(token)).hero;
    const act = (request: string, version: number, arg: string) =>
      store().command(id, request, 'path:' + arg, version, (h) => journeyCommand(h, forge, arg, 0));
    const { checkWallets } = await import('../../server/world/books');
    const audit = async () => {
      const { relicBooks, wrongRelics, unexplainedRelics, unbalanced } = await checkWallets(admin);
      return [relicBooks, wrongRelics, unexplainedRelics, unbalanced];
    };
    expect(await audit()).toEqual([1, 0, 0, false]);
    await store().command(id, 's', 'seed', 0, (h) => {
      h.quests.push('warden');
      return 'fixture';
    });
    // The same victory settles twice, as after a crash before the answer.
    const first = win('kiln', 0, id);
    for (let i = 0; i < 2; i++) await store().settle({ grants: {}, passage: first }, i);
    await reopen();
    await store().settle({ grants: {}, passage: win('kiln', 0, id) }, 3);
    let h = await read();
    expect(h.journey!.relics).toEqual({ won: [0], taken: [], own: [], forest: 0 });
    // Two tabs ask at the same time with the same version. One is told that something has changed.
    const both = await Promise.allSettled([act('t1', h.version, 'relic:soul:0'), act('t2', h.version, 'relic:soul:0')]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const won = both.findIndex((r) => r.status === 'fulfilled');
    await reopen();
    // The answer was lost, and the page asks once more.
    const again = await act('t' + (won + 1), h.version, 'relic:soul:0');
    expect(again.message).toBe('Đã hấp thụ Hồn Thợ giữ than · +1% HP tối đa');
    h = await read();
    expect(h.journey!.relics!.taken).toEqual([0]);
    await expect(act('t3', h.version, 'relic:soul:0')).rejects.toThrow('Đã hấp thụ hồn này');
    await act('c', h.version, 'relic:wear:ember');
    await store().command(id, 'k', 'path:class:fist', h.version + 1, (x) => changeCalling(x, 'fist', 0));
    h = await read();
    expect([h.journey!.relics!.taken, waitingSouls(h), wornRelics(h).robe, resolveHero(h).max]).toEqual([[0], [], 'ember', 141]);
    expect(await audit()).toEqual([1, 0, 0, false]);
    // Whatever was put there without a receipt is found.
    const put = (path: string, value: unknown) =>
      admin.query('UPDATE world_character SET hero=jsonb_set(hero,$1,$2) WHERE id=$3', [`{journey,relics,${path}}`, JSON.stringify(value), id]);
    for (const [path, value, good, wrong, changed] of [
      ['taken', [0, 0], [0], 1, 1],
      ['taken', [0, 3], [0], 1, 1],
      ['won', [0, 1], [0], 0, 1],
      ['won', [0, 7], [0], 0, 1],
      // A number that belongs to nobody.
      ['won', [0, lords], [0], 1, 1],
      ['own', ['leaf'], [], 1, 1],
      ['own', ['ember'], [], 1, 1],
      ['forest', 200, 0, 0, 0],
    ] as const) {
      await put(path, value);
      expect(await audit(), path).toEqual([1, wrong, changed, !!(wrong || changed)]);
      await put(path, good);
    }
    expect(await audit()).toEqual([1, 0, 0, false]);
    // A hero from before the feature opens as he was.
    const { rows } = await admin.query("SELECT command,inventory->'relics' AS r FROM world_receipt WHERE inventory?'relics' ORDER BY revision");
    expect(rows.at(-1).r).toEqual({ won: [0], taken: [0], own: [], forest: 0 });
  }),
);
export type { Relic };
