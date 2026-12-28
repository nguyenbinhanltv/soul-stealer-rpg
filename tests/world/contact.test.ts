import { expect, it } from 'vitest';
import { Encounter } from '../../server/world/encounter';
import { Interest } from '../../server/world/interest';
import { freshHero } from '../../src/world/build';
import { HZ, key } from '../../src/world/protocol';
import { court } from '../../src/world/runs';
import { places } from '../../src/world/shore';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { Zone } from '../../src/world/zone';

const delivered = (zone: Zone, id: string) => {
  const p = zone.people.get(id)!;
  const bytes = encodeFrame(new Interest().frame(zone, p, 0));
  if (typeof bytes === 'string') throw Error('Expected the binary format');
  return decodeFrame(bytes).events;
};

it.each([false, true])('distinguishes a perfect dodge from breaking ice without changing practice scoring (%s)', (preview) => {
  const z = new Zone('shore', 'test', preview);
  const m = [...z.mobs.values()].find((a) => a.kind === 'dummy')!;
  const p = z.join('me', freshHero('An'), { ...places.dummy, z: m.z + 1.2 });
  Object.assign(p, { train: 100, lastInput: 0, auto: false });
  Object.assign(m, { warn: 1, radius: 2.65, face: 0, target: p.id });
  p.input.keys = key.dash;
  z.step();
  expect(p.still).toBeGreaterThan(z.t);
  const answer = z.events.find((e) => e.type === 'parry')!;
  expect(answer.amount).toBeUndefined();
  // A brute cracking the lake ice uses the very same amount-less event, without an owner.
  z.emit('parry', m);
  const replies = delivered(z, p.id).filter((e) => e.type === 'parry');
  expect(replies).toHaveLength(2);
  expect(replies[0].evaded).toBe(preview || undefined);
  expect(replies[1].evaded).toBeUndefined();
});

function twins(preview = true) {
  const r = new Encounter(
    { id: 'trial', v: 1, kind: 'palace', step: 1, seed: 1, members: ['a', 'b', 'c', 'd'], hard: false, expires: 1e12 },
    2000, [], preview,
  );
  const group = r.ticket.members.map((id) => {
    const p = r.zone.join(id, freshHero(id), court);
    p.lastActive = r.zone.t;
    p.auto = false;
    return p;
  });
  return { r, z: r.zone, group };
}

it.each([false, true])('only answers living, active attackers once each when both blades meet a shield (%s)', (preview) => {
  const { r, z, group: [a, b, c, d] } = twins(preview);
  const m = r.enemies[0];
  c.lastActive -= 15 * HZ + 1;
  d.session = false;
  const hits = [a, b, a, c, d].map((from) => ({ from, power: 20 }));
  expect(r.damage(m, hits)).toBe(0);
  expect(m.hp).toBe(m.max);
  expect(r.view().shield).toBe(true);
  for (const p of [a, b, c, d]) {
    const blocked = delivered(z, p.id).filter((e) => e.type === 'shield');
    expect(blocked).toHaveLength(preview && (p === a || p === b) ? 1 : 0);
    if (blocked.length) {
      expect(blocked[0]).toMatchObject({ x: m.x, z: m.z });
      expect(blocked[0].amount).toBeUndefined();
    }
  }
  z.events.length = 0;
  m.hp = 0;
  expect(r.damage(m, hits)).toBe(0);
  expect(z.events).toHaveLength(0);
});

it('groups near-simultaneous blades per attacker and guardian, including at full cast range', () => {
  const { r, z, group: [a, b] } = twins();
  const [west, east] = r.enemies;
  Object.assign(a, { x: west.x, z: west.z + 17 });
  const hit = (from: typeof a) => ({ from, power: 20 });
  r.damage(west, [hit(a)]);
  z.t += 4; // Faster and slower blades in the same volley can arrive in different packets.
  r.damage(west, [hit(a), hit(b)]);
  r.damage(east, [hit(a)]);
  const shields = (id: string) => delivered(z, id).filter((e) => e.type === 'shield');
  expect(shields(a.id).map((e) => e.x)).toEqual([west.x, east.x]);
  expect(shields(b.id)).toHaveLength(1);
  z.t += 6; // Song Kình lands twice, ten ticks apart.
  r.damage(west, [hit(a)]);
  expect(shields(a.id)).toHaveLength(3);
  expect(r.credit.size).toBe(0);
});

it('answers the protected twin when the shared shield is down, without awarding a hit', () => {
  const { r, z, group: [a, b] } = twins();
  const [west, east] = r.enemies;
  const [one, two] = r.view().marks;
  Object.assign(a, { x: one.x, z: one.z });
  Object.assign(b, { x: two.x, z: two.z });
  r.step(z);
  east.target = a.id;
  a.immune = a.endDash = z.t + 1;
  r.strike(east);
  expect(r.view().shield).toBe(false);
  r.step(z);
  const hit = [{ from: a, power: 18 }];
  const target = r.view().hint.includes(east.name) ? east : west;
  const other = target === east ? west : east;
  expect(r.damage(target, hit)).toBe(18);
  expect(r.damage(other, hit)).toBe(0);
  const shields = delivered(z, a.id).filter((e) => e.type === 'shield');
  expect(shields).toHaveLength(1);
  expect(shields[0]).toMatchObject({ x: other.x, z: other.z });
  expect(delivered(z, b.id).some((e) => e.type === 'shield')).toBe(false);
});
