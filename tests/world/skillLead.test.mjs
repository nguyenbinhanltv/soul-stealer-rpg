/** What the page of a swordsman shows before the region has said a word, over a line that takes its time. */
import { expect, it, vi } from 'vitest';
import { gather, modules, Stage } from '../../scripts/verify/world-motion-stage.mjs';
import { silent, worldCue } from '../../src/audio/worldCues';
import { flash, full, pass, skills, stages } from '../../src/world/crafts/sword';
import { SkillLead } from '../../src/world/hand';
import { features, unlock } from '../../src/world/journey';
import { moveOf } from '../../src/world/moves';
import { LocalMotion } from '../../src/world/prediction';
import { slotKeys } from '../../src/world/protocol';
import { distance } from '../../src/world/shore';

const M = await gather((file) => import(/* @vite-ignore */ new URL('../..' + file, import.meta.url).href), modules);
vi.stubGlobal('window', new EventTarget());
const HOME = { x: 0, z: 40 };
const START = 0.5;
/** One press of a skill at START with an enemy three metres away, the region `delay` milliseconds off. `meanwhile` is
 * asked on every tick of the region. */
function play(skill, keys, delay, { open = false, foes = [[0, 3]], meanwhile = () => {} } = {}) {
  const motion = new LocalMotion(),
    lead = new SkillLead(),
    ways = [],
    ahead = [],
    region = [];
  let pose = '',
    since = 0;
  const page = {
    receive(link, now) {
      motion.receive(link.frame, link.actors.get('me'), now);
      region.push(...lead.receive(link.frame.events, now).filter((e) => e.type === 'act'));
    },
    press: (seq, data, now, link) => motion.press(seq, data, now, link.frame, link.actors.get('me'), link.actors.values()),
    draw(link, dt, stick, now) {
      const a = motion.advance(dt, now, stick, link.frame, link.actors.get('me')),
        move = moveOf(a);
      if (a.anim !== pose) [pose, since] = [a.anim, now];
      if (move) ahead.push(...lead.draw(a, motion.way, Math.min(1, ((now - since) * 0.06) / move.total), now));
      if (stage.second >= START) ways.push(distance(HOME, motion.position));
    },
  };
  let mobs;
  const stage = new Stage({ ...M, unlock: (hero) => unlock(hero, features, 0) }, page, {
    callings: ['sword'],
    home: HOME,
    delay,
    script: (t) => ({ keys: t >= START && t < START + 0.05 ? keys : 0 }),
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
  while (stage.second < START + 5) stage.step(1 / 60);
  stage.close();
  return { ahead, region, ways };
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
