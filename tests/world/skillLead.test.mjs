/** What the page of a player shows before the region has said a word, over a line that takes its time. */
import { expect, it, vi } from 'vitest';
import { gather, modules, Stage } from '../../scripts/verify/world-motion-stage.mjs';
import { silent, worldCue } from '../../src/audio/worldCues';
import { tables } from '../../src/world/crafts/craft';
import { chain, full as whole, lastsFor, skills as fists, stages as steps } from '../../src/world/crafts/fist';
import { full as beats, glide, skills as works, stages as marks } from '../../src/world/crafts/seal';
import { flash, full, pass, skills, stages } from '../../src/world/crafts/sword';
import { PLAYER } from '../../src/game/config';
import { SkillLead } from '../../src/world/hand';
import { unlock } from '../../src/world/journey';
import { moveOf } from '../../src/world/moves';
import { LocalMotion } from '../../src/world/prediction';
import { key, slotKeys } from '../../src/world/protocol';
import { distance } from '../../src/world/shore';
import { former } from './former';

const M = await gather((file) => import(/* @vite-ignore */ new URL('../..' + file, import.meta.url).href), modules);
vi.stubGlobal('window', new EventTarget());
const HOME = { x: 0, z: 40 };
const START = 0.5;
/** A press of `keys` at START with an enemy three metres away, the region `delay` milliseconds off. `presses` says in which seconds
 * from then on he presses what instead, and `meanwhile` is asked on every tick of the region. */
function play(skill, keys, delay, { open = false, foes = [[0, 3]], presses = [[0, keys]], jitter = 0, fps = 60, lots = 77, calling = 'sword', stick = 0, meanwhile = () => {} } = {}) {
  const motion = new LocalMotion(),
    lead = new SkillLead(),
    ways = [],
    ahead = [],
    region = [],
    // What is drawn and heard, wherever it comes from.
    shown = [];
  let last = { anim: '', until: 0, ahead: false },
    since = 0;
  const page = {
    receive(link, now) {
      motion.receive(link.frame, link.actors.get('me'), now);
      const events = lead.receive(link.frame.events).filter((e) => e.type === 'act');
      region.push(...events);
      shown.push(...events.filter((e) => e.told !== 'echo'));
    },
    press: (seq, data, now, link) => motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
    draw(link, dt, stick, now) {
      const self = link.actors.get('me'),
        a = motion.advance(dt, now, stick, link.frame, self),
        move = moveOf(a);
      // As WorldActor has it: what the region confirms goes on.
      const goesOn = a.anim === last.anim && (a.until === last.until || (last.ahead && a === self));
      if (!goesOn) since = now;
      last = { anim: a.anim, until: a.until, ahead: a !== self };
      const events = move ? lead.draw(a, motion.lead, Math.min(1, ((now - since) * 0.06) / move.total)) : [];
      ahead.push(...events);
      shown.push(...events);
      if (stage.second >= START) ways.push(distance(HOME, motion.position));
    },
  };
  let mobs;
  const stage = new Stage({ ...M, unlock: (hero) => unlock(hero, former, 0) }, page, {
    callings: [calling],
    home: HOME,
    delay,
    jitter,
    script: (t) => ({ keys: presses.find(([at]) => t >= START + at && t < START + at + 0.05)?.[1] ?? 0, z: t > START ? stick : 0 }),
    setup: (zone) => (mobs = foes.map(([x, z]) => Object.assign(zone.spawn('husk', { x: HOME.x + x, z: HOME.z + z }), { hp: 1e6, max: 1e6 }))),
    turned(zone, p, second) {
      p.immune = zone.t + 9;
      p.face = p.anim === 'idle' ? 0 : p.face;
      mobs.forEach((m, i) => Object.assign(m, second < START + 0.05 && { x: HOME.x + foes[i][0], z: HOME.z + foes[i][1] }, { next: zone.t + 999, warn: 0 }));
      if (skill === 'myriad' && second < START) p.craft.intent = full;
      if (open && second > 0.1 && !zone.stances.open(mobs[0], zone.t)) zone.stances.wear(mobs[0], Infinity, false, zone.t);
      meanwhile(zone, p, second - START);
    },
  });
  stage.lots = lots;
  while (stage.second < START + 5) stage.step(1 / fps);
  stage.close();
  return { ahead, region, shown, ways };
}

const lines = [40, 100];
it.each(lines.flatMap((ms) => [['thrust', slotKeys.q, ms, pass.length], ['issen', slotKeys.f, ms, 3 + flash.beyond]]))('carries him through a %s and never back (keys %i, %i ms away)', (skill, keys, ms, metres) => {
  const { ways } = play(skill, keys, ms, { open: skill === 'issen' });
  const [, last] = skills[skill].marks.trail;
  expect(ways[last + 1]).toBeCloseTo(metres, 1);
  let far = 0;
  for (const d of ways) {
    expect(d).toBeGreaterThan(far - 0.05);
    far = Math.max(far, d);
  }
  expect(ways.at(-1)).toBeCloseTo(metres, 1);
});

it.each(lines)('shows and sounds every stage it is sure of once, and leaves the rest to the region, %i ms away', (ms) => {
  const sure = { thrust: ['begins', 'leaves'], issen: ['begins', 'leaves', 'opens'], myriad: ['begins'] };
  for (const [skill, keys] of [['thrust', slotKeys.q], ['issen', slotKeys.f], ['myriad', slotKeys.r]]) {
    const { ahead, region } = play(skill, keys, ms, { open: skill === 'issen' }),
      names = Object.keys(stages[skill]);
    expect(ahead.map((e) => names[e.amount]), skill).toEqual(sure[skill]);
    const [echoes, news] = [true, false].map((echo) => region.filter((e) => (e.told === 'echo') === echo).map((e) => names[e.amount]));
    expect(echoes, skill).toEqual(sure[skill]);
    expect(news, skill).toEqual(names.filter((name) => !sure[skill].includes(name)));
    // The region sends a number, and the link says who that is.
    expect(region.every((e) => e.actor === 'me'), skill).toBe(true);
    // What is heard is heard once.
    expect(region.filter((e) => e.told === 'echo').every(silent)).toBe(true);
    for (const e of ahead.filter((e) => !silent(e))) expect(worldCue(e).sound).toBeTruthy();
    // It is where the region has it.
    for (const e of region.filter((e) => e.told === 'echo' && e.to)) {
      const mine = ahead.find((a) => a.amount === e.amount);
      expect(distance(mine, e), skill + ' ' + names[e.amount]).toBeLessThan(0.7);
      expect(distance(mine.to, e.to), skill + ' ' + names[e.amount]).toBeLessThan(1.5);
    }
  }
});

it('does not open a cut that never came', () => {
  // He is dead before the guard clicks home.
  const { ahead } = play('issen', slotKeys.f, 40, { open: true, meanwhile: (zone, p, t) => t > 0.2 && Object.assign(p, { hp: 0, dead: zone.t + 600 }) });
  expect(ahead.map((e) => e.amount)).not.toContain(stages.issen.opens);
});

/** What there is to see and hear of every use, against what the region did: each of its stages once, and where that was. */
function matches({ region, shown }, skill, said, calling = 'sword') {
  const names = Object.keys(tables[calling].stages[skill]),
    uses = [...new Set(region.map((e) => e.began))];
  for (const name of names) {
    const did = region.filter((e) => names[e.amount] === name),
      saw = shown.filter((e) => names[e.amount] === name);
    expect(saw.length, said + ' ' + name).toBe(did.length);
    for (const [i, e] of did.entries()) {
      expect(distance(saw[i], e), said + ' ' + name).toBeLessThan(1);
      if (e.to) expect(distance(saw[i].to, e.to), said + ' ' + name).toBeLessThan(1.5);
    }
  }
  return uses.length;
}

it.each(lines)('shows a second cut within the same second like the first one, %i ms away', (ms) => {
  // Somebody stands open for longer than one of them takes, and he presses again right after it.
  const presses = [[0, slotKeys.f], [0.6 + ms / 1000, slotKeys.f]],
    seen = play('issen', slotKeys.f, ms, { presses, meanwhile: ({ stances }) => (stances.open = () => 30) });
  expect(matches(seen, 'issen', 'twice')).toBe(2);
  expect(seen.shown.filter((e) => !silent(e))).toHaveLength(4);
  // His page has not waited for either of them.
  expect(seen.ahead.map((e) => e.amount)).toEqual([0, 1, 3, 0, 1, 3]);
});

it.each([['thrust', slotKeys.q], ['issen', slotKeys.f]])('shows a %s that waits for the end of a cut where he does it, however uneven the line is', (skill, keys) => {
  for (const fps of [60, 144])
    for (const [jitter, lots] of [[0, 77], [12, 5], [12, 901], [30, 77], [30, 5], [30, 901], [30, 4242]])
      for (const at of [0.1, 0.2, 0.3]) {
        const said = [fps, 'fps', jitter, 'ms', lots, at].join(' ');
        const seen = play(skill, keys, 40, { presses: [[0, key.slash], [at, keys]], open: skill === 'issen', jitter, fps, lots });
        expect(matches(seen, skill, said), said).toBe(1);
      }
});

/** A fist fighter who has gathered all he needs, and has just hit with this one. */
const fist = (by = 'rush') => ({
  calling: 'fist',
  meanwhile: (_zone, { craft }, t) => t < 0.05 && Object.assign(craft, { blows: whole, link: { by, until: Infinity, family: 'crush' } }),
});
/** Which of its stages his page is sure of, and what else he does. */
const uses = [
  ['ward', slotKeys.e, ['begins', 'stands']],
  ['ward_out', slotKeys.e, ['begins', 'opens'], { presses: [[0, slotKeys.e], [0.8, slotKeys.e]] }],
  ['quake', slotKeys.r, ['begins', 'strikes']],
  ['chain_thrust', slotKeys.f, ['begins', 'left', 'right', 'ends']],
  ['chain_push', slotKeys.f, ['begins', 'left', 'right', 'ends'], fist('ward_out')],
  ['chain_whirl', slotKeys.f, ['begins', 'left', 'right', 'ends'], fist('quake')],
];
it.each(lines.flatMap((ms) => uses.map(([skill, keys, sure, more]) => [skill, ms, keys, sure, more])))('shows and sounds every stage of %s that a fist fighter is sure of once, %i ms away', (skill, ms, keys, sure, more) => {
  const all = play(skill, keys, ms, { ...fist(), ...more }),
    of = (list) => list.filter((e) => e.skill === skill),
    seen = { region: of(all.region), shown: of(all.shown) },
    ahead = of(all.ahead),
    names = Object.keys(steps[skill]);
  expect(ahead.map((e) => names[e.amount])).toEqual(sure);
  expect(matches(seen, skill, skill, 'fist')).toBe(1);
  for (const e of ahead) {
    const echo = seen.region.find((r) => r.amount === e.amount);
    expect(echo).toMatchObject({ told: 'echo', actor: 'me', by: 'fist' });
    if (skill.startsWith('chain')) expect([e.family, echo.family]).toEqual(['crush', 'crush']);
  }
  expect(seen.region.filter((e) => e.told === 'echo').every(silent)).toBe(true);
});

it.each(lines)('shows a second use of a fist fighter within the same second like the first one, %i ms away', (ms) => {
  // He has at once again what he needs, and turns to whoever is in front of him.
  const again = (_zone, { craft }) => Object.assign(craft, { blows: whole, link: { by: 'rush', until: Infinity, family: 'crush' } });
  for (const [skill, keys] of [['quake', slotKeys.r], ['chain_thrust', slotKeys.f]]) {
    const wait = fists[skill].total / 60 + ms / 1000 + 0.05;
    const seen = play(skill, keys, ms, { ...fist(), meanwhile: again, presses: [[0, keys], [wait, keys]] });
    expect(matches(seen, skill, skill, 'fist')).toBe(2);
    expect(seen.ahead).toHaveLength(2 * (skill === 'quake' ? 2 : 4));
  }
  expect(chain.window).toBeGreaterThan(60);
});

it.each([['ward', slotKeys.e], ['quake', slotKeys.r], ['chain_thrust', slotKeys.f]])('shows a %s that waits for the end of a cut where he does it', (skill, keys) => {
  for (const [jitter, lots] of [[0, 77], [12, 5], [30, 77], [30, 901]])
    for (const at of [0.1, 0.2, 0.3]) {
      const said = [jitter, 'ms', lots, at].join(' '),
        seen = play(skill, keys, 40, { ...fist(), presses: [[0, key.slash], [at, keys]], jitter, lots });
      expect(matches(seen, skill, said, 'fist'), said).toBe(1);
    }
});

it('does not open what a fist fighter was kept from', () => {
  const dies = (after) => (_zone, p, t) => {
    if (t < 0.05) Object.assign(p.craft, { blows: whole, link: { by: 'rush', until: Infinity, family: 'crush' } });
    if (t > after) Object.assign(p, { hp: 0, dead: 1e9 });
  };
  const amounts = (skill, keys, after) => play(skill, keys, 40, { calling: 'fist', meanwhile: dies(after) }).ahead.map((e) => e.amount);
  expect(amounts('quake', slotKeys.r, 0.2)).not.toContain(steps.quake.strikes);
  expect(amounts('chain_thrust', slotKeys.f, 0.2)).not.toContain(steps.chain_thrust.ends);
});

/** A master of seals whose circles stand at these places from here, with all she needs. */
const seals = (places = [[0, 5]], one = false, more = () => {}) => ({
  calling: 'seal',
  meanwhile(zone, p, t) {
    if (t < 0 && !zone.rings.length)
      places.forEach(([x, z], i) =>
        zone.rings.push({
          ...{ x: HOME.x + x, z: HOME.z + z, id: 40 + i, owner: 'me', radius: 3, began: zone.t, beats: 8, beat: 2, next: zone.t + 1e6 },
          systems: [{ family: 'slash', power: 20 }, { family: 'crush', power: 34 }].slice(one ? i : 0, one ? i + 1 : 2),
        }),
      );
    if (t < 0.05) p.craft.charge = beats;
    more(zone, p, t);
  },
});
const written = [['shift', slotKeys.q], ['grand', slotKeys.r], ['unseal', slotKeys.f]];
/** Every word of the region on a skill, by its stage, its circle and its system, and the same of what his page has shown. */
const told = (list, skill) => list.filter((e) => e.skill === skill).map((e) => [Object.keys(marks[skill])[e.amount], e.ring, e.family].join(' ')).sort();

it.each(lines.flatMap((ms) => written.map(([skill, keys]) => [skill, ms, keys])))('shows and sounds every stage of %s for each circle once, %i ms away', (skill, ms, keys) => {
  for (const [places, one, words] of [[[[0, 5]], false, skill === 'unseal' ? 2 : 1], [[[0, 5], [1, -4]], true, skill === 'shift' ? 1 : 2]]) {
    const { ahead, region, shown } = play(skill, keys, ms, seals(places, one)),
      echoes = region.filter((e) => e.told === 'echo');
    // She is sure of all of them.
    expect(told(ahead, skill)).toHaveLength(words * Object.keys(marks[skill]).length);
    expect(told(ahead, skill)).toEqual(told(echoes, skill));
    expect(told(shown, skill)).toEqual(told(ahead, skill));
    expect(region).toHaveLength(echoes.length);
    expect(echoes.every(silent)).toBe(true);
    for (const e of ahead) {
      const theirs = echoes.find((r) => r.amount === e.amount && r.ring === e.ring && r.family === e.family);
      expect(theirs).toMatchObject({ actor: 'me', by: 'seal' });
      expect(distance(e, theirs)).toBeLessThan(0.1);
      expect(distance(e.to, theirs.to)).toBeLessThan(0.1);
      if (skill !== 'grand' || theirs.amount !== marks.grand.strikes) expect(e.radius).toBe(theirs.radius);
    }
  }
});

it.each(lines)('carries her through the ink to where the circle was, and never back, %i ms away', (ms) => {
  for (const [x, z] of [[0, 5], [6, 8], [-11, 2]]) {
    const { ways } = play('shift', slotKeys.q, ms, { ...seals([[x, z]]), foes: [[0, 30]] }),
      far = Math.hypot(x, z);
    expect(ways[glide.from - 1]).toBeCloseTo(0, 1);
    expect(ways[glide.to + 2]).toBeCloseTo(far, 1);
    let most = 0;
    for (const d of ways) {
      expect(d).toBeGreaterThan(most - 0.05);
      most = Math.max(most, d);
    }
    expect(ways.at(-1)).toBeCloseTo(far, 1);
  }
});

it.each(lines)('shows a second use of a skill for a circle within the same second like the first one, %i ms away', (ms) => {
  for (const [skill, keys] of written) {
    const wait = works[skill].total / 60 + (2 * ms) / 1000 + 0.05,
      again = (zone, p) => {
        p.craft.charge = beats;
        p.rests = {};
      },
      seen = play(skill, keys, ms, { ...seals([[0, 5]], false, again), presses: [[0, keys], [wait, keys]] });
    // The circle is gone with the first of these.
    const uses = skill === 'unseal' ? 1 : 2;
    expect(new Set(seen.region.map((e) => e.began)).size, skill).toBe(uses);
    expect(told(seen.shown, skill), skill).toEqual(told(seen.region, skill));
    expect(told(seen.ahead, skill), skill).toEqual(told(seen.region, skill));
  }
});

it.each(written)('shows a %s that waits for the end of a stroke where she does it', (skill, keys) => {
  for (const [jitter, lots] of [[0, 77], [12, 5], [30, 77], [30, 901]])
    for (const at of [0.1, 0.2, 0.3]) {
      const said = [jitter, 'ms', lots, at].join(' '),
        seen = play(skill, keys, 40, { ...seals(), presses: [[0, key.slash], [at, keys]], jitter, lots });
      expect(told(seen.shown, skill), said).toEqual(told(seen.region, skill));
      expect(seen.region.length, said).toBeGreaterThan(0);
    }
});

it('shows neither a new place nor a burst that she was kept from, and stays where she is', () => {
  // Struck so many frames after she has begun.
  const struck = (skill, keys, after) =>
      play(skill, keys, 40, seals([[0, 5]], false, (zone, p) => {
        if (p.anim !== skill || p.until - zone.t !== works[skill].total - after) return;
        zone.breakOff(p);
        zone.animate(p, 'hurt', 18);
      })),
    names = ({ ahead }, skill) => ahead.map((e) => Object.keys(marks[skill])[e.amount]);
  expect(names(struck('grand', slotKeys.r, 20), 'grand')).not.toContain('strikes');
  expect(names(struck('unseal', slotKeys.f, 5), 'unseal')).not.toContain('bursts');
  const { ways } = struck('shift', slotKeys.q, 3);
  expect(ways.at(-1)).toBeCloseTo(0, 1);
});

it('walks behind a ward as slowly on his page as in the region, which pulls him back no more than for a cut', () => {
  const walk = (keys) => play('ward', keys, 40, { ...fist(), foes: [[0, 30]], stick: 1 }).ways,
    pulled = (ways) => Math.max(...ways.slice(1).map((d, i) => ways[i] - d)),
    ways = walk(slotKeys.e);
  // From where it stands to where it ends.
  const from = 60 * 0.3,
    to = lastsFor(0) - 6;
  expect((ways[to] - ways[from]) / ((to - from) / 60) / PLAYER.speed).toBeCloseTo(0.6, 1);
  expect(pulled(ways)).toBeLessThan(pulled(walk(key.slash)) + 0.01);
  expect(pulled(ways.slice(from))).toBeLessThan(0.005);
});
