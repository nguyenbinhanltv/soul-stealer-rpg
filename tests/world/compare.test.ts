import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Object3D, Scene } from 'three';
import { Marks } from '../../src/render/worldFinery';
import { looks } from '../../src/world/looks';
import { Interest } from '../../server/world/interest';
import { WorldCompare } from '../../src/ui/WorldCompare';
import { craft, freshHero, resolveHero } from '../../src/world/build';
import { changeCalling } from '../../src/world/callings';
import { compareGear, previewCraft, previewOf } from '../../src/world/compare';
import { features, unlock } from '../../src/world/journey';
import { HZ, key, unpack } from '../../src/world/protocol';
import { Spar } from '../../server/world/spar';
import { ringCenter } from '../../src/world/versus';
import { field, fighter } from './arena';
import { say } from '../../src/world/say';
import { places } from '../../src/world/shore';
import { syncBench, work } from '../../src/world/workshop';
import { Zone } from '../../src/world/zone';
import { shown } from './spoken';

const readable = (html: string) =>
  html.replace(/<svg[^>]+data-of="next"[^>]+aria-label="thành"[^>]*>.*?<\/svg>/g, '→');

const effectsOf = (diff: ReturnType<typeof compareGear>) => diff.effects.map((x) => shown(typeof x === 'string' ? say(x) : x));
const ready = () => ({ ...freshHero('Minh'), ash: 600, xp: 6000 });
it('previews actual forge prices and resonance without changing either set or paying twice', () => {
  const h = ready();
  craft(h, 'mist');
  const original = structuredClone(h);
  const { before, after } = previewCraft(h, 'pearl');
  const diff = compareGear(before, after);
  expect(before).not.toBe(h);
  expect(before.presets).not.toBe(after.presets);
  expect(h).toEqual(original);
  expect(diff.cost.map((x) => shown(x))).toEqual(['120 tro']);
  expect(diff.changes).toEqual([
    ['loadout.tempo', 108, 113.32], ['loadout.max', 120, 134], ['field.poise', 30, 33],
  ]);
  expect(effectsOf(diff)).toContain('Ghép bộ Sương Mai');
  expect(effectsOf(diff).join(' ')).toContain('Tốc đã giảm phần vượt ngưỡng');
  const card = renderToStaticMarkup(createElement(WorldCompare, { before, after }));
  expect(card).toContain('data-of="next"');
  expect(readable(card)).toContain('30 → 33 (+3)');
  craft(h, 'pearl');
  expect(after).toEqual(h);
  expect(compareGear(h, previewCraft(h, 'pearl').after).cost).toEqual([]);
});
it('names the gear of another class in the words of that class before somebody changes to it', () => {
  const h = freshHero('Minh', 'fist');
  unlock(h, [...features], 0);
  const card = (to: 'sword' | 'seal') => {
    const shown = previewOf(h, (copy) => changeCalling(copy, to, 0));
    expect(shown.after.calling).toBe(to);
    return renderToStaticMarkup(createElement(WorldCompare, shown));
  };
  expect(card('sword')).toMatch(/Quấn vải.*Kiếm trúc/);
  expect(card('seal')).toMatch(/Quấn vải.*Bút trúc/);
});
it('keeps all losses, broken set and gains visible together and labels an appearance-only change', () => {
  const h = ready();
  craft(h, 'mist');
  craft(h, 'pearl');
  const { after } = previewCraft(h, 'coal');
  const diff = compareGear(h, after);
  expect(effectsOf(diff)).toContain('Vỡ bộ Sương Mai');
  expect(diff.changes).toEqual([
    ['loadout.power', 100, 106], ['loadout.tempo', 113.32, 108], ['loadout.max', 134, 120], ['field.poise', 33, 30],
  ]);
  const card = renderToStaticMarkup(createElement(WorldCompare, { before:h, after }));
  expect(readable(card)).toContain('134 → 120 (−14)');
  expect(readable(card)).toContain('113,32 → 108 (−5,32)');
  expect(readable(card)).toContain('100 → 106 (+6)');
  const dyed = previewCraft(h, 'dye').after;
  expect(resolveHero(dyed)).toEqual(resolveHero(h));
  expect(effectsOf(compareGear(h, dyed))).toContain('Chỉ đổi hình');
  expect(previewCraft(h, 'preset-1').after.active).toBe(1);
  expect(h.active).toBe(0);
});
it('does not spend when one ash short and includes inactive engraving conditions for the same workshop preview', () => {
  const h = ready();
  h.ash = 59;
  expect(() => previewCraft(h, 'sun')).toThrow();
  expect(h.ash).toBe(59);
  unlock(h, [...features], 0);
  h.ash = 1000;
  craft(h, 'focus');
  craft(h, 'link');
  craft(h, 'sun');
  syncBench(h);
  const item = h.journey!.bench!.items.find(x => x.model === 'sun')!;
  item.level = 3;
  const next = structuredClone(h);
  const cmd = 'line:sun:' + item.revision + ':0:wide';
  work(next, { ...places.forge, area:'shore' }, cmd, 200);
  const diff = compareGear(h, next);
  expect(effectsOf(diff).join(' ')).toContain('Lưỡi rộng');
  expect(effectsOf(diff).join(' ')).toContain('chưa có tác dụng');
  work(h, { ...places.forge, area:'shore' }, cmd, 200);
  expect(resolveHero(next)).toEqual(resolveHero(h));
  // Its own words name the sweep, so nothing stands behind them once he has one.
  const [plain, wide] = [h, next].map((x) => structuredClone(x));
  plain.journey!.bench!.items.find((x) => x.model === 'sun')!.lines[0] = 'plain';
  for (const x of [plain, wide]) {
    x.owned.push('form');
    x.presets[x.active].sweep = true;
  }
  expect(effectsOf(compareGear(plain, wide))).toEqual([shown(say('craft.wideGives'))]);
});
it('shows equipment to neighbours on a preview shore only and immediately clears a shortened row', () => {
  for (const on of [true, false]) {
    const z = new Zone('shore', 'test', on);
    const h = ready();
    craft(h, 'sun');
    craft(h, 'coal');
    const self = z.join('a', freshHero('Lan'));
    const other = z.join('b', h);
    const stream = new Interest();
    const read = () => stream.frame(z, self, 0).actors.find(a => a[0] === other.id);
    const row = read()!;
    expect(row.length).toBe(on ? 17 : 13);
    if (on) {
      // A numeric appearance at slot 15 is not a charm. An old preview row
      // could instead have the charm itself there, before the extension.
      expect(row.slice(15)).toEqual([0, 'coal']);
      const appearance = [...row.slice(0, 15), 3];
      const legacy = [...row.slice(0, 15), 'pearl'];
      expect(unpack(appearance as typeof row).charm).toBeUndefined();
      expect(unpack(legacy as typeof row).charm).toBe('pearl');
    }
    expect(unpack(row).weapon).toBe(on ? 'sun' : undefined);
    expect(unpack(row).charm).toBe(on ? 'coal' : undefined);
    expect(read()).toBeUndefined();
    other.weapon = 'reed';
    h.active = 1;
    expect(read()?.length).toBe(on ? 13 : undefined);
  }
});

it('sends earned markings and a trial charm in different fields, including to a neighbour', () => {
  for (const trial of [false, true]) {
    const z = new Zone('shore', 'test', trial);
    const h = ready();
    unlock(h, [...features], 0);
    craft(h, 'mist');
    craft(h, 'pearl');
    h.journey!.bench!.pattern = 2;
    const self = z.join('a', freshHero('Lan'));
    z.join('b', h);
    const row = new Interest().frame(z, self, 0).actors.find(a => a[0] === 'b')!;
    const pose = unpack(row);
    expect(pose.look).toBe(2 * looks.etch);
    expect(pose.charm).toBe(trial ? 'pearl' : undefined);
    expect(row.length).toBe(trial ? 17 : 16);
  }
});

it('batches charms with scabbard medals, bamboo and engravings, including belts on the two other models', () => {
  const scene = new Scene(), marks = new Marks(scene);
  const hand = new Object3D(), sheath = new Object3D(), belt = new Object3D();
  const all = 255 - looks.etch;
  marks.add(hand, sheath, all, true);
  const base = marks.mesh.count;
  marks.begin();
  for (let i = 0; i < Marks.people; i++) marks.add(hand, sheath, all, true, { weapon: 'mist', charm: 'coal' });
  marks.flush();
  expect(marks.mesh.count).toBe((base + 3) * Marks.people);
  expect(marks.mesh.count).toBeLessThanOrEqual(marks.mesh.instanceMatrix.count);
  marks.begin();
  marks.add(hand, sheath, 0, false, { weapon: 'sun' });
  expect(marks.mesh.count).toBe(6);
  marks.belt(belt, 'pearl');
  expect(marks.mesh.count).toBe(9);
  marks.flush();
  expect(scene.children).toEqual([marks.mesh]);
  marks.dispose();
  expect(scene.children).toHaveLength(0);
});

it('measures the time saved by +9 on equal stationary opponents and no advantage in Spar', () => {
  function time(rank: number, target: 'husk' | 'wisp' | 'brute' | 'warden' | 'duel') {
    const h = fighter('sword', undefined, true);
    syncBench(h);
    for (const it of h.journey!.bench!.items) it.level = rank;
    expect(resolveHero(h).gear.weapon).toBe(rank);
    if (target === 'duel') {
      const match = new Spar('equal', ['a','b'].map(id => ({
        id, name:id, blade:'slash', calling:'sword', auto:false, session:true,
        weapon: id === 'a' ? 'sun' : 'reed',
      })), 0);
      const a = match.z.people.get('a')!, b = match.z.people.get('b')!;
      while (match.z.t < match.begins) match.step();
      Object.assign(a, ringCenter, { hero:h });
      Object.assign(b, ringCenter, { x:ringCenter.x + 2 });
      expect(a.max).toBe(300);
      while (b.hp > 0 && match.z.t < match.end) {
        a.input = {x:0,z:0,keys:key.slash};
        a.lastInput = match.z.t;
        match.step();
      }
      expect(b.hp).toBeLessThanOrEqual(0);
      return (match.z.t - match.begins) / HZ;
    }
    const { z, p, tick, mobs:[m] } = field(h, [target, 0, 2]);
    p.face = 0;
    while (m.hp > 0 && z.t < 120 * HZ) tick(key.slash);
    expect(m.hp, target).toBeLessThanOrEqual(0);
    return z.t / HZ;
  }
  for (const target of ['husk', 'wisp', 'brute', 'warden', 'duel'] as const) {
    const low = time(0, target), high = time(9, target);
    const savings = 1 - high / low;
    console.log(target, low.toFixed(3), high.toFixed(3), (100 * savings).toFixed(2) + '%');
    expect(savings).toBeGreaterThanOrEqual(0);
    expect(savings, target).toBeLessThanOrEqual(target === 'duel' ? 0 : target === 'warden' ? 0.1 : 0.12);
  }
});
