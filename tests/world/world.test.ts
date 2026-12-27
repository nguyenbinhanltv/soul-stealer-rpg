import { describe, it, expect } from 'vitest';
import { craft, current, freshHero, grant, level, resolveHero } from '../../src/world/build';
import { gateRank, player, recordBeat, resolveHits, type Marks, type Hit } from '../../src/world/hits';
import { guardAt, perfect, follow } from '../../src/world/timing';
import { key, neutral, pack, unpack } from '../../src/world/protocol';
import { origin, places, pt, trees } from '../../src/world/shore';
import { emptyGate, Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import { Parties } from '../../server/world/party';
import { recorded } from '../../src/game/tape';
import { createSim } from '../../src/game/sim';
import { outcomeOf, replay } from '../../src/game/replay';
import { Bot } from '../bot';

function train() {
  const z = new Zone('shore', 'test');
  const h = freshHero('An');
  const p = z.join('A', h);
  p.auto = false;
  return { z, p, h };
}
function steps(z: Zone, n: number) {
  for (let i = 0; i < n; i++) z.step();
}
describe('world combat boundaries', () => {
  it('keeps ordinary inputs replayable in between visits', () => {
    const sim = recorded(createSim()),
      bot = new Bot(12345);
    sim.startRun({ seed: 12345 });
    for (let i = 0; i < 3600 && sim.state.phase === 'playing'; i++) {
      sim.step(bot.decide(sim.state));
      sim.drainEvents();
    }
    const bytes = sim.takeTape()!;
    const before = outcomeOf(sim.state);
    const { z } = train();
    steps(z, 120);
    expect(replay(bytes, 12345, 4000)).toEqual(before);
  });
  it('resolves simultaneous hits without making last hit the owner', () => {
    const a = player('A', freshHero('A')),
      b = player('B', freshHero('B'));
    a.lastActive = b.lastActive = 1;
    const hits: Hit[] = [
      { from: a, power: 20 },
      { from: b, power: 20 },
    ];
    for (let i = 0; i < 100; i++) {
      const credits = {};
      expect(resolveHits(1, hits.reverse(), credits, 5)).toBe(1);
      expect(Object.keys(credits).sort()).toEqual(['A', 'B']);
    }
  });
  it('shows each contributor their own damage and distinguishes an observer at the same position', () => {
    const { z, p } = train(),
      b = z.join('B', freshHero('B')),
      c = z.join('C', freshHero('C'));
    const m = [...z.mobs.values()][0];
    m.hp = m.max = 900;
    b.stats.power = 200;
    for (const who of [p, b, c]) {
      who.x = m.x;
      who.z = m.z + 1;
      who.auto = false;
      if (who !== c) who.input.keys = key.slash;
      who.lastInput = z.t;
    }
    steps(z, 20);
    const hit = (id: typeof p) => z.effectsFor(id).find((e) => e.type === 'hit' && !e.remote);
    expect(hit(p)?.amount).toBeGreaterThan(0);
    expect(hit(b)?.amount).toEqual(hit(p)!.amount! * 2);
    expect(hit(c)).toBeUndefined();
    expect(z.effectsFor(c).find((e) => e.type === 'hit')?.amount).toEqual(m.max - m.hp);
    expect(z.effectsFor(b).filter((e) => e.type === 'swing' && !e.remote)).toHaveLength(1);
  });
  it('two real slashes kill one spawn exactly once for two contributors', () => {
    const { z, p } = train();
    const m = [...z.mobs.values()][0];
    m.hp = 1;
    const b = z.join('B', freshHero('B'));
    b.auto = false;
    for (const who of [p, b]) {
      who.x = m.x;
      who.z = m.z + 1;
      who.input.keys = key.slash;
      who.lastInput = z.t;
    }
    steps(z, 30);
    expect(z.settlements).toHaveLength(1);
    const r = z.settlements[0].grants;
    expect(r.A.source).toBe(r.B.source);
    expect(m.hp).toBe(0);
    Object.assign(p, origin);
    Object.assign(b, origin);
    steps(z, 4600);
    expect(m.hp).toBe(m.max);
    expect(m.born).toBeGreaterThan(0);
  });
  it('validates guard edges including 100 ms RTT and rejects late inputs', () => {
    expect(guardAt(597, 600, 3, 0, 0)).toBe(594);
    expect(guardAt(601, 600, 3, 0, 0)).toBeNull();
    expect(guardAt(594, 600, 300, 0, 0)).toBe(588);
    expect(guardAt(599, 600, 3, 0, 595)).toBeNull();
    for (const valid of [false, true]) {
      const g = valid ? 9 : 7,
        d = valid ? 12 : 6;
      expect([perfect(g, valid), perfect(g + 1, valid), follow(d, valid), follow(d + 1, valid)]).toEqual([
        true,
        false,
        true,
        false,
      ]);
    }
  });
  it('dodging on one client never stops the other or the zone clock', () => {
    const { p, z } = train();
    const b = z.join('B', freshHero('B'));
    const m = [...z.mobs.values()][0];
    p.x = m.x;
    p.z = m.z + 1;
    m.warn = 1;
    m.face = 0;
    m.radius = 3;
    p.input.keys = key.dash;
    p.lastInput = 0;
    b.input.x = 1;
    b.lastInput = 0;
    steps(z, 4);
    expect(p.still).toBeGreaterThan(z.t);
    expect(b.still).toBe(0);
    expect(b.x).toBeGreaterThan(origin.x);
    expect(z.t).toBe(4);
  });
  it('deduplicates a felled stalk and permits personal respawn at a lit stone', () => {
    const { z, p } = train();
    const b = z.join('B', freshHero('B'));
    for (const a of [p, b]) {
      a.x = trees[0].x;
      a.z = trees[0].z + 1;
      a.auto = false;
      a.input.keys = key.slash;
      a.lastInput = z.t;
    }
    steps(z, 85);
    expect(z.events.filter((e) => e.type === 'fall' && e.x === trees[0].x)).toHaveLength(1);
    p.hero.quests.push('shrine');
    p.dead = 90;
    p.hp = 0;
    expect(z.respawn(p, true)).toBe(false);
    steps(z, 5);
    expect(z.respawn(p, true)).toBe(true);
    expect(p.x).toBe(places.shrine.x);
  });
  it('sends a full snapshot and then only changed or disappearing entities', () => {
    const { p, z } = train();
    const view = new Interest();
    expect(view.frame(z, p, 0).full).toBe(true);
    steps(z, 4);
    const f = view.frame(z, p, 1);
    expect(f.full).toBe(false);
    expect(f.actors).toHaveLength(0);
    const m = z.join('B', freshHero('B'));
    expect(unpack(pack(m)).hp).toBe(120);
    const first = view.frame(z, p, 2);
    expect(first.actors.map((row) => row[0])).toEqual(['B']);
    m.x += 0.1;
    expect(view.frame(z, p, 3).motion[0][0]).toBe(first.slots[0]);
    z.remove('B');
    expect(view.frame(z, p, 4).removed).toEqual(first.slots);
  });
});
describe('persistent rewards and loadouts', () => {
  it('matches 60 trips, unlock timings and the worst-case drop guarantee', () => {
    for (const route of ['forest', 'gate']) {
      const h = freshHero('An');
      for (let trip = 1; trip <= 60; trip++) {
        for (let i = 0; i < (route === 'forest' ? 240 : 180); i++) grant(h, { kind: 'mob', source: '' }, () => 1);
        if (route === 'gate') grant(h, { kind: 'gate', source: '' }, () => 1);
        expect(h.xp).toBe(240 * trip);
        expect(h.ash).toBe(48 * trip);
        expect(h.seals).toBe(Math.floor(trip / 3));
        if (trip === 50) expect(level(h.xp)).toBe(8);
      }
    }
  });
  it('charges 36 once, respecs without losing the link, computes resonance once', () => {
    const h = freshHero('An');
    expect(() => craft(h, 'link')).toThrow();
    h.xp = 240;
    h.ash = 57;
    craft(h, 'focus');
    craft(h, 'link');
    expect(h.ash).toBe(21);
    expect(() => craft(h, 'link')).toThrow();
    craft(h, 'pursuit');
    expect(resolveHero(h).skills).toEqual(['pursuit', 'flow']);
    expect(() => craft(h, 'preset-2')).toThrow();
    expect(() => craft(h, 'pair-crush-crush')).toThrow();
    h.ash = 500;
    h.xp = 1800;
    craft(h, 'sun');
    craft(h, 'coal');
    expect(resolveHero(h).power).toBeCloseTo(120.14);
    craft(h, 'preset-1');
    expect(current(h).weapon).toBe('reed');
    craft(h, 'mist');
    craft(h, 'pearl');
    expect(resolveHero(h).tempo).toBeCloseTo(113.32);
  });
  it('uses distinct 10s intervals and the final 45s for gate support', () => {
    const marks: Record<string, Marks> = {};
    for (const t of [1, 2, 3, 602, 1202]) recordBeat(marks, 'helper', t);
    recordBeat(marks, 'late', 1800);
    expect(gateRank(marks.helper, 2000)).toBe('gate');
    expect(gateRank(marks.late, 2000)).toBe('late');
    expect(gateRank(marks.none, 2000)).toBeUndefined();
    expect(gateRank(marks.helper, 4000)).toBeUndefined();
  });
  it('assigns gate settlement to one generation and never rewards its children', () => {
    const { z, p } = train();
    z.restoreGate({
      ...emptyGate(),
      phase: 'fight',
      end: 3000,
      id: 'gate/42',
      hp: 1,
      max: 1000,
      layer: 3,
      broken: true,
      breath: 0,
    });
    Object.assign(p, { x: places.gate.x, z: places.gate.z + 2 });
    p.input.keys = key.slash;
    p.lastInput = 0;
    for (const t of [-1300, -610, 0]) recordBeat(z.gate.marks, p.id, t);
    steps(z, 20);
    expect(z.gate.phase).toBe('rest');
    expect(z.settlements).toHaveLength(1);
    expect(z.settlements[0].grants.A).toMatchObject({ kind: 'gate', source: 'gate/42' });
    p.input = neutral();
    z.t = z.gate.end;
    z.step();
    expect(z.gate.id).not.toBe('gate/42');
  });
  it('inherits leadership without carrying invitations over to strangers', () => {
    const party = new Parties();
    for (const id of ['A', 'B', 'C'])
      party.add(id, { info: () => ({ id, ...pt(0, 0), area: 'shore', name: id, hp: 1, max: 1, goal: 'gate' }), send: () => {} });
    for (const id of ['B', 'C']) {
      party.action('A', 'invite-' + id);
      party.action(id, 'accept');
    }
    party.remove('A');
    expect(party.ids('C')).toEqual(['B', 'C']);
    party.leave('B');
    expect(party.ids('C')).toEqual(['C']);
  });
});
