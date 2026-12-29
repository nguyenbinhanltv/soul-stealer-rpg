import { strict as assert } from 'node:assert';
import { camps, distance, places } from '../../src/world/shore.ts';
import { key, unpack } from '../../src/world/protocol.ts';
export const radius = (point, angle, r) => ({ x: point.x + r * Math.cos(angle), z: point.z + r * Math.sin(angle) });
export function read(bot, m) {
  if (m.op === 'welcome') {
    bot.slots = new Map();
    bot.hits = 0;
    bot.combat = 0;
  }
  if (m.op !== 'frame') return;
  if (m.full) bot.slots.clear();
  for (const slot of m.removed) bot.slots.delete(slot);
  m.actors.forEach((a, i) => bot.slots.set(m.slots[i], unpack(a)));
  for (const [id, x, z, face, hp, anim, until, warn, radius] of m.motion) {
    const p = bot.slots.get(id);
    assert(p, 'Delta without a base');
    Object.assign(p, { x: x / 100, z: z / 100, face: face / 100, hp, anim, until, warn, radius });
  }
  bot.mePose = [...bot.slots.values()].find((p) => p.id === bot.me);
  if (m.combat) bot.combat++;
  bot.hits += m.events.filter((e) => e.type === 'hit').length;
}
export function drive(bot, index, site) {
  const me = bot.mePose,
    f = bot.frame;
  if (!me || !f) return;
  if (f.dead) {
    if (f.dead === 1 && (!bot.revived || bot.revived + 60 <= f.tick)) {
      bot.act('revive');
      bot.revived = f.tick;
    }
    bot.send({ op: 'input', data: { x: 0, z: 0, keys: 0 } });
    return;
  }
  const gate = site === 'gate';
  const targets = [...bot.slots.values()]
    .filter((p) => p.kind !== 'ronin' && p.kind !== 'dummy' && p.hp && distance(p, me) < 12)
    .sort((a, b) => distance(a, me) - distance(b, me));
  const warning = targets.some((p) => p.warn >= f.tick && p.warn - f.tick < 12);
  // No sword turns the sweep of the gate aside. He gets out of it with a dash, along the way he is going round it.
  const swept = targets.some((p) => p.kind === 'gate' && p.warn >= f.tick && p.warn - f.tick < 12);
  let goal = gate ? places.gate : camps[bot.camp];
  const target = gate ? targets.find((p) => p.kind === 'gate') || targets[0] : targets[0];
  if (!gate && !target && distance(me, goal) < 6) {
    bot.camp = (bot.camp + 1) % camps.length;
    goal = camps[bot.camp];
  }
  const phase = index * 2.4 + f.tick / 47;
  const point = target ? radius(target, phase, 1.35) : gate ? radius(goal, phase, 4.2) : goal;
  const d = Math.max(0.5, distance(me, point));
  const keys = swept && !f.dash ? key.dash : warning ? key.slash : target ? (!f.cast ? key.cast : key.slash) : !f.dash ? key.dash : 0;
  const unit = (v) => Math.round((1000 * v) / d) / 1000;
  bot.send({ op: 'input', data: { x: unit(point.x - me.x), z: unit(point.z - me.z), keys } });
}
