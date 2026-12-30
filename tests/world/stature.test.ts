import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { resolveBuild, starter, type Skill } from '../../src/game/schoolBuild';
import { Forge } from '../../src/ui/WorldPanels';
import { Training } from '../../src/ui/WorldTraining';
import { WorldCompare } from '../../src/ui/WorldCompare';
import {
  ceiling,
  craft,
  freshHero,
  might,
  recipes,
  resolveHero,
  sources,
  strength,
  type Hero,
  type Weapon,
} from '../../src/world/build';
import { callings, craftsmen, moves, type Calling } from '../../src/world/callings';
import { compareGear, losses } from '../../src/world/compare';
import { player } from '../../src/world/hits';
import { features, unlock, type Feature } from '../../src/world/journey';
import { answered, confirmDoor, doors, gift, profile, reached, realms, weight, weights } from '../../src/world/progression';
import { HZ, key } from '../../src/world/protocol';
import { lords } from '../../src/world/relics';
import { offset, places, pt } from '../../src/world/shore';
import { applied } from '../../src/world/workshop';
import { equip, Zone } from '../../src/world/zone';
import { Encounter } from '../../server/world/encounter';
import { shown, spoken } from './spoken';

const before = features.filter((f) => f !== 'stature');
type Wear = {
  calling?: Calling;
  weapon?: Weapon;
  charm?: 'cord' | 'coal' | 'pearl';
  /** The level of the weapon and of the charm. */
  levels?: [number, number];
  light?: boolean;
  skills?: readonly string[];
  realm?: number;
  flags?: readonly Feature[];
};
/** Somebody who stands in a realm with its doors passed and wears this. */
function grown({ calling = 'sword', weapon = 'reed', charm = 'cord', levels = [0, 0], light, skills = [], realm = 0, flags = features }: Wear = {}) {
  const h = freshHero('An', calling);
  unlock(h, ['realm', 'classes', 'gear'], 0);
  h.xp = realms[realm][1];
  h.owned = [...new Set([weapon, charm, ...skills])].filter((id) => Object.hasOwn(recipes, id)) as Hero['owned'];
  h.rootKnown = skills.length > 0;
  Object.assign(h.presets[0], { weapon, charm });
  unlock(h, [...flags], 0);
  h.journey!.book.passed = doors.filter((d) => h.xp >= d.xp).length;
  for (const item of h.journey!.bench!.items) {
    item.level = item.model === weapon ? levels[0] : item.model === charm ? levels[1] : 0;
    if (light && item.model === charm) item.lines[h.journey!.bench!.refs[0].charm!.line] = 'light';
  }
  return h;
}
/** The numbers as they were before realms weighed anything, written out once more. */
function plain(h: Hero) {
  const p = h.presets[h.active],
    skills: Skill[] = [];
  if (h.rootKnown) skills.push(p.root);
  if (h.owned.includes('link')) skills.push(p.root === 'focus' ? 'riposte' : 'flow');
  if (h.owned.includes('anchor')) skills.push('anchor');
  const s = resolveBuild({ ...starter(), weapon: p.weapon, charm: p.charm, skills }),
    gear = applied(h);
  return {
    power: s.power * (1 + gear.weapon * 0.005),
    max: Math.round((craftsmen[h.calling ?? 'sword'].health + s.health) * (1 + gear.charm * 0.01)) - (gear.light ? 5 : 0),
  };
}
const best = { weapon: 'sun', charm: 'coal', levels: [9, 9] as [number, number], skills: ['link', 'anchor'], realm: 9 } as const;

it('gives nothing at the first realm and the same step at each of the nine others, in one table', () => {
  expect(weights).toHaveLength(realms.length);
  expect(weights[0]).toEqual({ power: 0, health: 0 });
  expect(weights[9]).toEqual({ power: 9, health: 13.5 });
  for (let i = 1; i < weights.length; i++) {
    expect(weights[i].power - weights[i - 1].power).toBe(1);
    expect(weights[i].health - weights[i - 1].health).toBe(1.5);
  }
  for (const calling of callings)
    for (let realm = 0; realm < realms.length; realm++) {
      const now = resolveHero(grown({ calling, realm }));
      expect(now.power).toBe(100 + realm);
      expect(now.max).toBe(Math.round(craftsmen[calling].health * (1 + (realm * 1.5) / 100)));
    }
});

it('follows the realm that was entered, and a closed door holds it back until it is passed', () => {
  const h = grown({ realm: 2 });
  h.xp = 40000;
  expect(profile(h)).toMatchObject({ rank: 2, waiting: true });
  expect(weight(h)).toBe(weights[2]);
  const held = resolveHero(h);
  expect(held.power).toBe(102);
  h.journey!.book.trials.bamboo.steps = ['field'];
  // Everything behind the door has been earned, up to the next door.
  expect(spoken(confirmDoor(h, 'bamboo', 5))).toBe('Đã vào ' + realms[5][0] + ' · Giữ đủ 40.000 tu vi · +3% lực, +4,5% HP tối đa');
  expect(weight(h)).toBe(weights[5]);
  expect(resolveHero(h)).toMatchObject({ power: 105, max: Math.round(120 * 1.075) });
  // A fighter who is out in the field gets it at once, and no blow heals him.
  const p = player('u', grown({ realm: 2 })),
    hp = p.hp;
  equip(p, h);
  expect([p.max, p.hp, p.stats.power]).toEqual([129, hp, 105]);
});

it('says in one line what a new realm gave, and nothing more while it stays', () => {
  const h = grown({ realm: 1 }),
    after = structuredClone(h);
  after.xp = realms[2][1];
  expect(spoken(reached(h, after))).toBe('Đã tới Thông Mạch · Sơ kỳ · +1% lực, +1,5% HP tối đa');
  const step = structuredClone(h);
  step.xp = realms[1][2];
  expect(spoken(reached(h, step))).toBe('Đã tới Luyện Cốt · Trung kỳ');
  for (const x of [h, after]) unlock(x, before, 0);
  expect(spoken(reached(h, after))).toBe('Đã tới Thông Mạch · Sơ kỳ');
  expect(spoken(gift(weights[9]))).toBe('+9% lực, +13,5% HP tối đa');
});

it('changes no number, no blow and no page while the switch is off or a hero has no journey', () => {
  const cut = (h: Hero) => {
    const z = new Zone('shore', 'cut');
    z.mobs.clear();
    const p = z.join('u', h, pt(-30, -10)),
      m = z.spawn('brute', offset(p, 0, 2)),
      lost: number[] = [];
    Object.assign(p, { auto: false });
    for (let i = 0; i < 6 * HZ; i++) {
      Object.assign(m, offset(p, p.face, 2), { next: Infinity, warn: 0 });
      Object.assign(p.input, { keys: i % 14 ? 0 : key.slash });
      p.lastInput = z.t;
      const { hp } = m;
      z.step();
      if (m.hp < hp) lost.push(hp - m.hp);
      m.hp = m.max;
    }
    expect(lost.length).toBeGreaterThan(8);
    return lost;
  };
  const old = freshHero('Cũ');
  Object.assign(old, { xp: 108000, rootKnown: true, owned: Object.keys(recipes) });
  Object.assign(old.presets[0], { weapon: 'sun', charm: 'coal' });
  delete old.journey;
  const asleep = grown(best);
  unlock(asleep, [], 0);
  const forgotten = grown({ ...best, flags: before });
  for (const h of [old, asleep, forgotten]) {
    h.ash = 5000;
    expect(resolveHero(h)).toMatchObject(plain(h));
    expect(weight(h)).toBe(weights[0]);
    const { plain: power, power: same } = resolveHero(h);
    expect(power).toBe(same);
    const page = stats(h);
    expect(page).not.toContain('Lực chiến');
    expect(page).toContain('Lực · ' + number(resolveHero(h).power));
    const other = structuredClone(h);
    craft(other, 'mist');
    expect(compareGear(h, other).changes.map(([label]) => label)).not.toContain('Lực chiến');
    // The blow is rounded from the same number as ever, so nothing waits for the next one.
    const each = cut(h),
      { power: strong } = plain(h);
    expect(each.slice(0, 3)).toEqual([1, 1.1, 1.65].map((k) => Math.round((15 * k * strong) / 100)));
  }
});

/** What a brute loses to each blow of so many chains of three, and to a perfect guard after each when `turned`. */
function blows(h: Hero, { chains = 40, still = false, turned = false } = {}) {
  const z = new Zone('shore', 'many');
  z.mobs.clear();
  const p = z.join('u', h, pt(-30, -10)),
    m = z.spawn('brute', offset(p, 0, 2)),
    lost: number[] = [];
  Object.assign(p, { auto: false, focus: false });
  const press = () => {
    p.input.keys = key.slash;
    p.lastInput = p.lastActive = z.t;
  };
  for (let i = 0; lost.length < chains * (turned ? 4 : 3) && i < chains * 6 * HZ; i++) {
    Object.assign(m, offset(p, p.face, 2), { next: Infinity });
    // As after a perfect dodge.
    if (still) p.still = Infinity;
    p.input.keys = 0;
    const due = turned && lost.length % 4 === 3;
    if (!due) i % 14 || press();
    else if (!m.warn && p.until < z.t - 30) m.warn = z.t + 8;
    else if (m.warn === z.t + 4) press();
    const { hp } = m;
    z.step();
    if (m.hp < hp) lost.push(hp - m.hp);
    m.hp = m.max;
  }
  expect(lost).toHaveLength(chains * (turned ? 4 : 3));
  return lost;
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
it('adds the share of a realm in full to the blow as it was, so no realm and no forge step makes one weaker', () => {
  for (const [calling, weapon, charm, still] of [
    ['sword', 'reed', 'cord', false],
    ['sword', 'mist', 'pearl', false],
    ['sword', 'sun', 'coal', false],
    ['seal', 'sun', 'pearl', true],
    ['seal', 'mist', 'coal', true],
  ] as const) {
    const top: number[] = [];
    for (let level = 0; level <= (weapon === 'reed' ? 0 : 9); level++) {
      const wear = { calling, weapon, charm, levels: [level, 0] as [number, number] },
        old = blows(grown({ ...wear, flags: before }), { still });
      let last = 0;
      for (let realm = 0; realm < realms.length; realm++) {
        const h = grown({ ...wear, realm }),
          now = blows(h, { still }),
          { power, plain: bare } = resolveHero(h),
          name = [calling, weapon, charm, '+' + level, 'realm', realm].join(' ');
        // Each blow is the old one and whole points of the share on top.
        if (!realm) expect(now, name).toEqual(old);
        else expect(now.every((n, i) => n >= old[i]), name).toBe(true);
        const full = 15 * (1 + 1.1 + 1.65) * (still ? 1.25 : 1) * moves[calling].force,
          due = (40 * full * (power - bare)) / 100;
        expect(Math.abs(sum(now) - sum(old) - due), name).toBeLessThan(1.001);
        expect(sum(now), name).toBeGreaterThan(last);
        last = sum(now);
        expect(last, name + ' after the step').toBeGreaterThanOrEqual(top[realm] ?? 0);
        top[realm] = last;
      }
    }
  }
}, 60000);
it('gives the blow of a perfect guard its share of the realm too', () => {
  for (const wear of [{}, { weapon: 'mist', charm: 'pearl', levels: [3, 0] }, best] as Wear[]) {
    const old = blows(grown({ ...wear, flags: before }), { turned: true, chains: 12 }),
      h = grown({ ...wear, realm: 6 }),
      now = blows(h, { turned: true, chains: 12 }),
      { power, plain: bare } = resolveHero(h);
    // The heaviest of the four, so the guard was perfect.
    expect(old[3]).toBe(Math.round(((36 * bare) / 100) * 1.35));
    expect(now.every((n, i) => n >= old[i])).toBe(true);
    const due = (12 * (15 * 3.75 + 36 * 1.35) * (power - bare)) / 100;
    expect(Math.abs(sum(now) - sum(old) - due)).toBeLessThan(1.001);
  }
});

it('starts every calling at a thousand and adds the parts up to the number itself', () => {
  for (const calling of callings) expect(strength(grown({ calling })).total).toBe(1000);
  for (const calling of callings)
    for (const wear of [
      { realm: 3 },
      { weapon: 'mist', charm: 'pearl', levels: [5, 7], light: true, skills: ['link', 'anchor'], realm: 6 },
      { weapon: 'sun', charm: 'pearl', levels: [9, 0], realm: 1 },
      best,
    ] as Wear[]) {
      const h = grown({ ...wear, calling }),
        { total, health, parts } = strength(h),
        now = resolveHero(h);
      expect(parts.map((p) => p.source)).toEqual([...sources]);
      expect(health).toBe(craftsmen[calling].health);
      expect(total).toBe(might(health, now.max, now.power));
      expect(1000 + parts.reduce((sum, p) => sum + p.worth, 0)).toBe(total);
      expect(100 + parts.reduce((sum, p) => sum + p.power, 0)).toBeCloseTo(now.power, 9);
      expect(health + parts.reduce((sum, p) => sum + p.max, 0)).toBe(now.max);
      expect(parts.find((p) => p.source === 'realm')!.worth).toBeGreaterThan(0);
      expect(parts.find((p) => p.source === 'line')!.max).toBe(wear.light ? -5 : 0);
    }
});

it('lets no gear, forge step, skill or realm of today come near the ceiling', () => {
  let most = 0,
    count = 0;
  for (const calling of callings)
    for (const weapon of ['reed', 'sun', 'mist'] as const)
      for (const charm of ['cord', 'coal', 'pearl'] as const)
        for (const [skills, third, light] of [
          [[], false, false],
          [['link'], false, false],
          [['link', 'anchor'], true, false],
          [['link', 'anchor'], false, true],
          [['link', 'anchor'], false, false],
        ] as [string[], boolean, boolean][]) {
          const h = grown({ calling, weapon, charm, skills, light }),
            items = h.journey!.bench!.items,
            [blade, amulet] = [items.find((i) => i.model === weapon), items.find((i) => i.model === charm)];
          h.presets[0].third = third;
          for (let realm = 0; realm < realms.length; realm++) {
            h.xp = realms[realm][1];
            h.journey!.book.passed = doors.filter((d) => h.xp >= d.xp).length;
            for (let a = 0; a <= (blade ? 9 : 0); a++)
              for (let b = 0; b <= (amulet ? 9 : 0); b++) {
                if (blade) blade.level = a;
                if (amulet) amulet.level = b;
                const { total } = strength(h),
                  now = resolveHero(h);
                // The guard has left the numbers alone.
                expect(Math.abs(now.power - plain(h).power * (1 + realm / 100))).toBeLessThan(0.0051);
                expect(total).toBe(might(craftsmen[calling].health, now.max, now.power));
                most = Math.max(most, total);
                count++;
              }
          }
        }
  expect(count).toBe(3 * 5 * 10 * (1 + 2 * 10 + 2 * 10 + 4 * 100));
  expect(most).toBeLessThan(ceiling * 0.9);
  expect(most).toBe(strength(grown({ ...best, calling: 'seal' })).total);
}, 60000);

it('stays below the ceiling with the soul of every lord on top of the best there is', () => {
  const totals = callings.map((calling) => {
    const h = grown({ ...best, calling });
    const taken = Array.from({ length: lords }, (_, lord) => lord);
    Object.assign(h.journey!.relics!, { won: taken, taken });
    return strength(h).total;
  });
  // The guard would hold a sum above it at exactly this number, so that being below is what has to be shown.
  expect(Math.max(...totals)).toBeLessThan(ceiling - 20);
  expect(Math.max(...totals)).toBeGreaterThan(1877);
});

it('holds a source that does not exist yet at the ceiling, in the blow as well as in the number', () => {
  for (const calling of callings) {
    const h = grown({ ...best, calling });
    for (const item of h.journey!.bench!.items) item.level = 90;
    const { total, parts } = strength(h),
      p = player('u', h);
    expect(total).toBeLessThanOrEqual(ceiling);
    expect(total).toBeGreaterThan(ceiling * 0.98);
    expect(might(craftsmen[calling].health, p.max, p.stats.power)).toBe(total);
    expect(p.max / craftsmen[calling].health).toBeCloseTo(p.stats.power / 100, 0);
    expect(1000 + parts.reduce((sum, x) => sum + x.worth, 0)).toBe(total);
  }
});

it('lets the guardians of a dungeon answer the realms of the whole party once, so that a run pays what it did', () => {
  const guardian = (...party: Hero[]) => {
    const members = party.map((_, i) => 'p' + i),
      r = new Encounter({ id: 'a', v: 1, kind: 'palace', step: 1, hard: false, seed: 1, members, expires: Infinity }, 0);
    party.forEach((h, i) => r.zone.join(members[i], h, offset(places.gate, i, 1)));
    for (let i = 0; i < 3; i++) r.zone.step();
    expect(r.enemies).toHaveLength(2);
    for (const m of r.enemies) expect(m.hp).toBe(m.max);
    return r.enemies[0].max;
  };
  const alone = guardian(grown()),
    two = guardian(grown(), grown());
  expect(guardian(grown(best))).toBe(Math.round(alone * (1 + (9 * answered) / 100)));
  expect(guardian(grown(best), grown())).toBe(Math.round(two * (1 + (4.5 * answered) / 100)));
  expect(guardian(grown({ ...best, flags: before }))).toBe(alone);
});

const number = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const frame = { area: 'shore', combat: false, dead: 0 };
const text = (html: string) => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
function stats(hero: Hero) {
  const self = { ...places.forge, calling: hero.calling ?? 'sword' };
  return text(renderToStaticMarkup(createElement(Training, { hero, frame, self, page: 'stats', open() {}, track() {} } as never)));
}
it('writes on the page the numbers that the server fights with, and where they come from', () => {
  for (const calling of callings) {
    const h = grown({ ...best, levels: [3, 4], realm: 4, calling, light: true }),
      { stats: real, max } = player('u', h),
      { total, parts } = strength(h),
      page = stats(h);
    expect(page).toContain('HP tối đa · ' + max);
    expect(page).toContain('Lực · ' + number(real.power));
    expect(page).toContain('Lực chiến |' + number(total) + '|');
    expect(Number(real.power.toFixed(2))).toBe(real.power);
    const worths = [...page.matchAll(/\|([+−])([\d.]+)\|/g)].map(([, sign, n]) => (sign === '+' ? 1 : -1) * Number(n.replace('.', '')));
    expect(worths.reduce((a, b) => a + b, 1000)).toBe(total);
    expect(worths).toHaveLength(parts.filter((p) => p.worth).length);
    expect(page).toContain('Cường hóa · Vũ khí +3 · Bùa +4');
    expect(page).toContain('Nét khắc · Nhẹ chân|−5 HP');
    expect(page).toContain('Cảnh sau · +1% lực, +1,5% HP tối đa');
  }
  // The public server has neither forge steps nor arts beside it.
  const short = grown({ ...best, levels: [0, 0] });
  unlock(short, ['realm', 'classes', 'stature'], 0);
  short.journey!.bench = undefined;
  expect(stats(short)).toContain('Lực chiến |' + number(strength(short).total) + '|');
  expect(stats(short)).not.toContain('Cường hóa');
  // Tu vi goes on while somebody waits, and the door then gives every realm that it covers.
  for (const [realm, id, xp, share] of [
    [2, 'bamboo', 12000, '+1% lực, +1,5% HP tối đa'],
    [2, 'bamboo', 20315, '+2% lực, +3% HP tối đa'],
    [2, 'bamboo', 40000, '+3% lực, +4,5% HP tối đa'],
    [5, 'rhythm', 80000, '+3% lực, +4,5% HP tối đa'],
    [8, 'return', 500000, '+1% lực, +1,5% HP tối đa'],
  ] as const) {
    const waiting = grown({ realm });
    waiting.xp = xp;
    expect(stats(waiting)).toContain('Phá cảnh · ' + share + '|');
    waiting.journey!.book.trials[id].steps = doors.find((d) => d.id === id)!.hints.map(() => 'field');
    expect(spoken(confirmDoor(waiting, id, 5))).toMatch(new RegExp(' · ' + share.replaceAll('+', '\\+') + '$'));
  }
  expect(stats(grown({ realm: 9 }))).not.toMatch(/Cảnh sau|Phá cảnh/);
  expect(stats(grown())).toMatch(/Võ cảnh · Cảm Khí\|Chưa cộng\|0/);
});

it('compares gear by Lực chiến and names what is lost', () => {
  const h = grown({ weapon: 'sun', charm: 'coal', levels: [3, 2], realm: 4 });
  h.owned.push('mist', 'pearl');
  h.ash = 5000;
  const other = structuredClone(h);
  craft(other, 'mist');
  const [a, b] = [h, other].map((x) => strength(x).total);
  expect(compareGear(h, other).changes[0]).toEqual(['glossary.power', a, b]);
  const less = number(Number((resolveHero(h).power - resolveHero(other).power).toFixed(4)));
  expect(losses(h, other).map((x) => shown(x))).toEqual([less + ' lực', 'bộ Bình Minh']);
  expect(losses(h, h)).toEqual([]);
  const card = text(renderToStaticMarkup(createElement(WorldCompare, { before: h, after: other })));
  expect(card).toContain('Lực chiến| ' + number(a) + '  ' + number(b) + ' (−' + number(a - b) + ')');
  const table = (hero: Hero) =>
    text(
      renderToStaticMarkup(
        createElement(Forge, { hero, frame, self: places.forge, send() {}, open() {}, tab: 'gear', setTab() {} } as never),
      ),
    );
  expect(table(h)).toContain('Lực chiến|' + number(a) + '|' + number(b) + '|−' + number(a - b));
  expect(table(h)).toContain('Mất ' + less + ' lực · bộ Bình Minh');
  // One way to write a number, now that Lực chiến has thousands beside it.
  const { power } = resolveHero(h);
  expect(table(h)).toContain('Lực ' + number(power) + ' · Tốc 100 · HP ');
  unlock(h, before, 0);
  expect(table(h)).toContain('Lực ' + resolveHero(h).power.toFixed(1) + ' · Tốc 100.0 · HP ');
  expect(table(h)).toContain('|HP tối đa|');
  expect(table(h)).not.toMatch(/Lực chiến|Mất /);
});
