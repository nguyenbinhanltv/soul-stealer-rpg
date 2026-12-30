/** The skills of a master of seals in the open world: what each does, what breaks it off, and what happens when nobody is there. */
import { describe, expect, it } from 'vitest';
import { Interest } from '../../server/world/interest';
import { array, burnt } from '../../src/world/callings';
import { fresh } from '../../src/world/crafts/craft';
import { full, gain, glide, grand, landing, more, reach, skills, stages, strokesOf, unseal, type Circle } from '../../src/world/crafts/seal';
import { HZ, key, slotKeys } from '../../src/world/protocol';
import { distance, edgeX, lakePlaces, offset, pt, stones } from '../../src/world/shore';
import { slotsOf } from '../../src/world/skills';
import { equip, Zone, type Mob } from '../../src/world/zone';
import { field, fighter, stand, type Spot } from './arena';

const ground = (...foes: Spot[]) => stand('seal', ['slash', 'crush'], foes);
type Ground = ReturnType<typeof ground>;
const { q, e, r, f } = slotKeys;
const tough = (g: Ground) => void g.mobs.forEach((m) => Object.assign(m, { hp: 9999, max: 9999 }));
const lost = (m: Mob) => m.max - m.hp;
const { inscribe, shift, grand: great, unseal: opened } = skills;
/** Her circle stands, and has just beaten for the first time. */
function drawn(...foes: Spot[]) {
  const g = ground(...foes);
  tough(g);
  g.run(inscribe.total, e);
  expect(g.z.rings).toHaveLength(foes.length > 1 && g.p.hero.presets[0].spread ? 2 : 1);
  g.told.length = 0;
  return { ...g, ring: g.z.rings[0], first: g.mobs.map(lost) };
}
/** Two of them, one in front of her and one behind. */
function two() {
  const g = drawn(['brute', 0, 5]),
    { ring, z, p } = g;
  ring.systems = [ring.systems[0]];
  const other = { ...ring, id: ring.id + 1, ...offset(p, Math.PI, 5), systems: [{ family: 'crush' as const, power: 34 }] };
  z.rings.push(other);
  return { ...g, other };
}
/** What a circle does with so many of its beats, from one system on. */
const beats = (power: number, n: number) => power * (burnt(array.beats, array.beats) - burnt(array.beats - n, array.beats));

it('has four slots with the feature, and one without it, whose page is told nothing new', () => {
  const g = ground(['husk', 0, 3]);
  expect(slotsOf('seal', g.p.craft)).toEqual(['q', 'e', 'r', 'f']);
  expect(g.frame().craft).toEqual({ charge: 0 });
  const old = field(fighter('seal'), ['husk', 0, 30]);
  expect([slotsOf('seal', old.p.craft), old.p.craft]).toEqual([['e'], undefined]);
  for (const keys of [q, r, f]) old.tick(keys);
  expect(old.p.anim).toBe('idle');
  old.tick(e);
  for (let i = 0; i < 40; i++) old.tick([q, r, f][i % 3]);
  expect([old.p.anim, old.z.rings.length]).toEqual(['idle', 1]);
  expect(new Interest().frame(old.z, old.p, 0)).not.toHaveProperty('craft');
  expect(old.z.events.some((x) => x.type === 'act')).toBe(false);
});

it('takes a rider off and uses the skill in the same press', () => {
  for (const [keys, anim] of [[q, 'shift'], [e, 'inscribe'], [r, 'grand'], [f, 'unseal']] as const) {
    const g = drawn(['brute', 0, 4]);
    g.craft.charge = full;
    Object.assign(g.p, { mounted: true, cast: 0 });
    g.run(1, keys);
    expect([g.p.mounted, g.p.anim]).toEqual([false, anim]);
  }
});

it('needs a circle that stands, within reach, and says what is missing without any rest', () => {
  for (const [keys, slot] of [[q, 'q'], [r, 'r'], [f, 'f']] as const) {
    const none = ground(['brute', 0, 4]);
    none.craft.charge = full;
    none.run(1, keys);
    expect([none.p.anim, none.frame().refused, none.p.rests]).toEqual(['idle', [slot, 'circle'], {}]);
    // While she is still drawing it there is none, and the press waits until there is.
    const early = ground(['brute', 0, 4]);
    early.craft.charge = full;
    early.run(inscribe.startup - 1, e);
    expect(early.frame().craft).toEqual({ charge: full });
    early.run(1, keys);
    early.run(inscribe.total);
    expect(early.p.anim, slot).toBe({ q: 'shift', r: 'grand', f: 'unseal' }[slot]);
    const far = drawn(['brute', 0, 4]);
    far.craft.charge = full;
    Object.assign(far.p, offset(far.ring, 1, reach + 0.5));
    far.run(1, keys);
    expect([far.p.anim, far.frame().refused, far.p.rests, far.z.rings.length]).toEqual(['idle', [slot, 'away'], {}, 1]);
    Object.assign(far.p, offset(far.ring, 1, reach - 0.5));
    far.run(1, keys);
    expect(far.p.until).toBeGreaterThan(far.z.t);
  }
});

/** What can become of a skill that she has pressed. */
const ends: Record<string, (g: Ground) => void> = {
  blow: (g) => g.hurt(),
  // Her posture breaks, or a boss throws her down.
  stagger: (g) => (Object.assign(g.p, { poise: 1 }), g.hurt()),
  fall: (g) => g.hurt(5, { ...g.mob, anim: 'field_quake' }),
  dash: (g) => g.run(1, key.dash),
  death: (g) => g.hurt(999),
  // For a lesson, a dungeon or a match, and back again.
  leaving: (g) => {
    g.z.remove(g.p.id);
    g.run(30);
    g.z.people.set(g.p.id, g.p);
    g.run(1);
  },
};
const every = [[q, shift, 'shift'], [r, great, 'grand'], [f, opened, 'unseal']] as const;

it('never makes a circle beat more often than it may, nor stay for ever, in whichever of its last ticks a skill comes and however that ends', () => {
  // Each of them does what it is called after.
  const poses = Object.entries(ends).map(([how, end]) => {
    const g = drawn(['brute', 0, 5]);
    end(g);
    return [how, g.p.dead > 0 ? 'dead' : g.p.anim];
  });
  expect(poses).toEqual([['blow', 'hurt'], ['stagger', 'stagger'], ['fall', 'fall'], ['dash', 'dash'], ['death', 'dead'], ['leaving', 'idle']]);
  const one = beats(20 + 34, 1) + 1;
  for (const [keys, { startup }, skill] of every)
    for (let before = 0; before <= HZ + startup; before++)
      for (const [how, end] of [['finished', undefined], ...Object.entries(ends)] as const)
        for (const at of end ? [startup - 1, startup] : [0]) {
          const g = drawn(['brute', 0, 5]),
            { ring, z, craft } = g,
            said = [skill, before, how, at].join(' ');
          // Seven of its beats have gone by, and in so many ticks it is over.
          Object.assign(ring, { beat: array.beats - 1, next: z.t + 1 });
          if (before < HZ) g.run(HZ - before);
          else ring.next += before - HZ;
          const had = lost(g.mob),
            left = array.beats - ring.beat;
          craft.charge = full;
          g.run(at + 1, keys);
          end?.(g);
          for (let i = 0; i < 4 * HZ && z.rings.length; i++) {
            g.run(1);
            if (ring.beat > ring.beats) break;
          }
          expect(ring.beat, said).toBeLessThanOrEqual(ring.beats);
          expect(z.rings, said).toEqual([]);
          // What it may still do: its last beat, and what the skill makes of that.
          const more = skill === 'grand' ? grand.power * 54 + grand.least * grand.beats * one : skill === 'unseal' ? unseal.power * one : 0;
          expect(lost(g.mob) - had, said).toBeLessThanOrEqual(left * one + more + 2);
        }
}, 60_000);

it('keeps nothing of a skill in which she was taken out of the world: she strikes, staggers and uses it again', () => {
  for (const [keys, { total }, skill] of every)
    for (let at = 1; at <= total; at++) {
      const g = drawn(['brute', 0, 3]),
        { p, z, craft } = g,
        said = skill + ' ' + at;
      craft.charge = full;
      g.run(at, keys);
      expect(p.anim, said).toBe(skill);
      z.remove(p.id);
      g.run(2 * HZ);
      z.people.set(p.id, p);
      g.run(1);
      expect([craft.swap, craft.work, z.rings], said).toEqual([undefined, undefined, []]);
      Object.assign(p, g.start, { face: 0 });
      const had = lost(g.mob);
      g.run(30, key.slash);
      expect(lost(g.mob), said).toBeGreaterThan(had);
      g.run(HZ);
      g.hurt();
      expect(p.anim, said).toBe('hurt');
    }
});

describe('Di Trận', () => {
  const s = stages.shift;
  it('changes places with her circle, which burns on where she stood for as long as it would have', () => {
    const g = drawn(['brute', 0, 5]),
      { ring, p, start, z } = g,
      there = { x: ring.x, z: ring.z },
      { next, beat, id } = ring;
    g.run(glide.from, q);
    expect([g.gone(), distance(ring, there)]).toEqual([0, 0]);
    g.run(1);
    expect(distance(ring, start)).toBe(0);
    expect(g.gone()).toBeGreaterThan(0);
    g.run(glide.to - glide.from);
    expect(distance(p, there)).toBeCloseTo(0);
    expect(g.came('shift')).toEqual([[s.begins, 0], [s.leaves, glide.from], [s.arrives, glide.to]]);
    expect([ring.id, ring.next, ring.beat]).toEqual([id, next, beat]);
    const { hp } = g.mob;
    g.run(next - z.t);
    // Nobody stands in it any more.
    expect([ring.beat, g.mob.hp]).toEqual([beat + 1, hp]);
    g.run((array.beats - beat) * HZ);
    expect(z.rings).toEqual([]);
    expect(z.t).toBeLessThanOrEqual(next + (array.beats - beat) * HZ);
    expect(p.rests.q).toBeGreaterThan(0);
  });

  it('takes the circle that lies nearest to where she looks or steers', () => {
    for (const [face, z] of [[0, 5], [Math.PI, -5]] as const) {
      const g = two();
      g.p.face = face;
      g.run(shift.total, q);
      expect(g.p.z - g.start.z).toBeCloseTo(z);
      const steered = two();
      steered.p.face = face;
      steered.run(shift.total, q, 0, -z);
      expect(steered.p.z - steered.start.z).toBeLessThan(z > 0 ? -4.9 : 6);
      expect(Math.sign(steered.p.z - steered.start.z)).toBe(-Math.sign(z));
    }
  });

  it('leaves both where they are if she is struck before she sets off, and then nothing stops her', () => {
    for (const at of [1, glide.from - 1, glide.from, glide.from + 1, glide.to - 1]) {
      const g = drawn(['brute', 0, 5]),
        there = { x: g.ring.x, z: g.ring.z },
        goes = at >= glide.from;
      g.run(at + 1, q);
      const { hp } = g.p;
      g.hurt();
      expect(g.p.hp, String(at)).toBeLessThan(hp);
      g.run(shift.total);
      expect([distance(g.p, there) < 0.01, distance(g.ring, g.start) < 0.01], String(at)).toEqual([goes, goes]);
      expect([distance(g.p, g.start) < 0.01, distance(g.ring, there) < 0.01], String(at)).toEqual([!goes, !goes]);
      // Half of the rest comes back.
      expect(g.p.rests.q! - (g.z.t - shift.total - at), String(at)).toBe(goes ? shift.cooldown : shift.cooldown / 2);
      expect(g.told.some((x) => x.type === 'broken')).toBe(!goes);
    }
  });

  it('does nobody any harm, and does not save her from any', () => {
    const g = drawn(['brute', 0, 5]);
    g.ring.next = Infinity;
    g.run(shift.total, q);
    expect(lost(g.mob)).toBe(g.first[0]);
    expect(g.p.immune).toBeLessThanOrEqual(g.z.t);
  });

  it('comes out on ground one can walk on, and refuses where there is none', () => {
    const lake = ['lake', true, false] as const,
      open = ['lake', true, true] as const,
      crossing = lakePlaces.ice.x,
      circle = (x: number, z: number): Circle => ({ ...pt(x, z), id: 1, radius: array.radius, left: 8, of: ['slash'] });
    // At the foot of a stone, but not on it.
    const [rock] = stones,
      beside = landing(offset(rock, 0, 8), circle(rock.x + 0.5, rock.z), ['shore', false, true])!;
    expect(distance(beside, rock)).toBeCloseTo(2.1);
    expect(landing(pt(edgeX - 1, 50), circle(edgeX - 4, 50), ['shore', false, true])).toEqual(pt(edgeX - 4, 50));
    // Neither onto closed ice nor over it, and freely where it has opened.
    expect(landing(pt(0, -5), circle(0, -15.5), lake)).toBeUndefined();
    expect(landing(pt(0, -8), circle(0, -22), lake)).toBeUndefined();
    expect(landing(pt(crossing, -8), circle(crossing, -22), lake)).toBeUndefined();
    expect(landing(pt(crossing, -8), circle(crossing, -22), open)).toEqual(pt(crossing, -22));
    expect(landing(pt(0, -8), circle(0, -22), open)).toBeUndefined();
    expect(landing(pt(0, -5), circle(6, -10), lake)).toEqual(pt(6, -9));
    // The same as the region does it, which says why.
    const z = new Zone('lake', 'shut');
    z.mobs.clear();
    const p = z.join('me', fighter('seal', ['slash', 'crush'], false, true, true), pt(0, -8.9));
    Object.assign(p, { face: Math.PI, x: 0, z: -8.9 });
    const press = (keys = 0) => {
      p.input = { x: 0, z: 0, keys };
      p.lastInput = z.t;
      z.step();
    };
    for (let i = 0; i < 40; i++) press(i ? 0 : e);
    z.rings[0].z = -20;
    expect(z.iceOpen).toBe(false);
    press(q);
    expect([p.anim, p.refused?.why, p.rests, p.z]).toEqual(['idle', 'shut', {}, -8.9]);
    // The other two do not go there themselves.
    press(f);
    expect(p.anim).toBe('unseal');
  });
});

describe('Đại Trận', () => {
  const s = stages.grand;
  it('is charged by the beats that strike somebody, less by each more of the same moment, and by nothing else', () => {
    const g = ground(['brute', 0, 4]);
    tough(g);
    g.run(inscribe.startup, e);
    expect(g.craft.charge).toBe(0);
    g.run(1);
    // Both systems strike him.
    expect(g.craft.charge).toBeCloseTo(gain * (1 + more));
    g.run(HZ);
    expect(g.craft.charge).toBeCloseTo(2 * gain * (1 + more));
    expect(g.frame().craft).toMatchObject({ charge: Math.floor(2 * gain * (1 + more)) });
    // Nobody in it, or a cut.
    const none = drawn();
    none.run(3 * HZ);
    expect(none.craft.charge).toBe(0);
    const cuts = ground(['brute', 0, 3]);
    tough(cuts);
    cuts.run(120, key.slash);
    expect([cuts.craft.charge, lost(cuts.mob) > 0]).toEqual([0, true]);
  });

  it('keeps its charge from one fight to the next, and loses it with her life', () => {
    const g = drawn(['brute', 0, 4]);
    g.craft.charge = 40;
    g.run(20 * HZ);
    expect(g.craft.charge).toBeGreaterThanOrEqual(40);
    g.hurt(999);
    expect([g.craft.charge, g.p.dead > 0]).toEqual([0, true]);
  });

  it('opens a wider ring that strikes everybody in it once, and beats harder for as long as the circle would have lasted', () => {
    const g = drawn(['brute', 0, 5], ['brute', 0, 9.2], ['brute', 0, 10.8]),
      { ring, craft, z } = g,
      out = ring.next + (array.beats - ring.beat) * HZ;
    craft.charge = full;
    ring.next = Infinity;
    const before = g.mobs.map(lost);
    g.run(great.startup, r);
    expect([ring.radius, craft.charge, g.mobs.map(lost)]).toEqual([array.radius, full, before]);
    g.run(1);
    expect([ring.radius, craft.charge]).toEqual([grand.radius, 0]);
    const [inside, onTheBand, beyond] = g.mobs.map((m, i) => lost(m) - before[i]);
    expect(inside).toBe(Math.round(20 * grand.power) + Math.round(34 * grand.power));
    expect([onTheBand, beyond]).toEqual([inside, 0]);
    expect(g.came('grand')).toEqual([[s.begins, 0], [s.first, 12], [s.second, 17], [s.third, 21], [s.opens, 24], [s.strikes, great.startup]]);
    ring.next = z.t + 1;
    const had = g.mobs.map(lost),
      left = array.beats - ring.beat;
    g.run(1);
    const [a, b, c] = g.mobs.map((m, i) => lost(m) - had[i]);
    expect([b, c]).toEqual([a, 0]);
    expect(a).toBeGreaterThan((beats(20 + 34, 1) * 1.05));
    // What it has charged does not charge it again.
    expect(craft.charge).toBe(0);
    g.run((left + 1) * HZ);
    expect(z.rings).toEqual([]);
    expect(z.t).toBeLessThan(out + 3 * HZ);
  });

  it('has the circle wait for it, and leaves it two beats however late it comes', () => {
    const g = drawn(['brute', 0, 5]),
      { ring, z, craft } = g;
    craft.charge = full;
    g.run(ring.next - z.t + (array.beats - 2) * HZ);
    expect([ring.beat, z.rings.length]).toEqual([array.beats, 1]);
    // It would go out while she is still drawing.
    g.run(HZ - 10);
    g.run(great.startup, r);
    expect([z.rings.length, ring.radius]).toEqual([1, array.radius]);
    const had = lost(g.mob);
    g.run(1);
    expect([ring.radius, ring.beats - ring.beat]).toEqual([grand.radius, grand.least]);
    g.run(3 * HZ);
    expect(z.rings).toEqual([]);
    expect(lost(g.mob)).toBeGreaterThan(had + 54);
  });

  it('leaves the circle as it is and keeps half of the charge if she is struck before it opens', () => {
    for (const [at, opens] of [[1, false], [great.startup - 1, false], [great.startup, true]] as const) {
      const g = drawn(['brute', 0, 5]);
      g.craft.charge = full;
      g.run(at + 1, r);
      g.hurt();
      const gone = lost(g.mob);
      expect([g.ring.radius, g.craft.charge, g.z.rings.length], String(at)).toEqual(opens ? [grand.radius, 0, 1] : [array.radius, full / 2, 1]);
      g.run(great.total);
      expect(g.ring.radius).toBe(opens ? grand.radius : array.radius);
      expect(g.ring.held === undefined || opens).toBe(true);
      expect(lost(g.mob) - gone).toBeLessThan(54);
      expect(g.told.some((x) => x.type === 'broken')).toBe(!opens);
    }
  });

  it('widens both circles, works with nobody there, and waits for a full charge', () => {
    const g = two();
    g.craft.charge = full - 1;
    g.run(1, r);
    expect([g.p.anim, g.frame().refused]).toEqual(['idle', ['r', 'beats']]);
    g.craft.charge = full;
    g.run(great.startup + 1, r);
    expect(g.z.rings.map(({ radius }) => radius)).toEqual([grand.radius, grand.radius]);
    const alone = drawn();
    alone.craft.charge = full;
    alone.run(great.total, r);
    expect(alone.ring.radius).toBe(grand.radius);
  });
});

describe('Khai Trận', () => {
  const s = stages.unseal;
  it('does at once what the beats that are left would have done, so more the sooner it comes', () => {
    const done = [0, 3, 6].map((wait) => {
      const g = drawn(['brute', 0, 5]),
        { ring, z } = g;
      g.run(wait * HZ);
      ring.next = Infinity;
      const had = lost(g.mob),
        left = array.beats - ring.beat;
      g.told.length = 0;
      g.run(opened.startup, f);
      expect([lost(g.mob), z.rings.length]).toEqual([had, 1]);
      g.run(1);
      expect(z.rings).toEqual([]);
      const dealt = lost(g.mob) - had;
      expect(Math.abs(dealt - beats(54, left) * unseal.power)).toBeLessThanOrEqual(1);
      expect(g.came('unseal')).toEqual([[s.begins, 0], [s.begins, 0], [s.gathers, 6], [s.gathers, 6], [s.bursts, 14], [s.bursts, 14]]);
      return dealt;
    });
    expect(done).toEqual([...done].sort((a, b) => b - a));
    expect(new Set(done).size).toBe(3);
    // Neither does it charge anything.
    const g = drawn(['brute', 0, 5]);
    g.craft.charge = 0;
    g.ring.next = Infinity;
    g.run(opened.total, f);
    expect(g.craft.charge).toBe(0);
  });

  it('shows a stroke for every beat, from eight down to one', () => {
    expect([8, 7, 4, 1, 0].map((left) => strokesOf(left, array.beats))).toEqual([8, 7, 4, 1, 1]);
    expect([12, 11, 6, 1, 0].map((left) => strokesOf(left, array.warded))).toEqual([8, 8, 4, 1, 1]);
    const g = drawn(['brute', 0, 5]);
    expect(g.frame().craft).toEqual({
      charge: Math.floor(g.craft.charge),
      circles: [{ id: g.ring.id, x: expect.closeTo(g.ring.x, 2), z: expect.closeTo(g.ring.z, 2), radius: array.radius, left: 7, of: ['slash', 'crush'] }],
    });
  });

  it('leaves the circle whole if she is struck before it bursts', () => {
    for (const [at, bursts] of [[1, false], [opened.startup - 1, false], [opened.startup, true]] as const) {
      const g = drawn(['brute', 0, 5]);
      g.run(at + 1, f);
      g.hurt();
      g.run(20);
      expect([g.z.rings.length, g.told.some((x) => x.type === 'broken')], String(at)).toEqual(bursts ? [0, false] : [1, true]);
      if (!bursts) expect([g.ring.beat, g.ring.held]).toEqual([1, undefined]);
    }
  });

  it('bursts both circles, each by its own system, a wide one as far as it goes, and with nobody there', () => {
    const g = two();
    g.craft.charge = full;
    g.run(great.total, r);
    const had = lost(g.mob);
    Object.assign(g.ring, { next: Infinity });
    Object.assign(g.other, { next: Infinity });
    g.told.length = 0;
    g.run(opened.startup + 1, f);
    expect(g.z.rings).toEqual([]);
    expect(g.came('unseal').filter(([stage]) => stage === s.bursts)).toHaveLength(2);
    expect(lost(g.mob) - had).toBeGreaterThan(beats(20, 6) * unseal.power * 1.05);
    const alone = drawn();
    alone.run(opened.total, f);
    expect([alone.z.rings, alone.p.refused]).toEqual([[], undefined]);
  });

  it('cracks a locked gate only as often as the beats that it takes the place of', () => {
    const cracks = (wait: number) => {
      const { z, p, tick } = field(fighter('seal', ['crush', 'slash'], false, true, true)),
        gate = z.spawn('gate', offset(p, 0, 6)),
        seen: number[] = [],
        land = z.hit.bind(z);
      z.hit = (m, by, power, family, ...rest) => {
        if (m === gate && family) seen.push(z.t);
        return land(m, by, power, family, ...rest);
      };
      gate.hp = gate.max = 1e6;
      p.face = 0;
      const wake = () => Object.assign(gate, { next: z.t + HZ, warn: 0 });
      for (let i = 0; i < 12 * HZ; i++) {
        wake();
        tick(i === 0 ? e : i === wait ? f : 0);
      }
      return seen.length;
    };
    const whole = cracks(-1);
    expect(whole).toBe(4);
    for (const wait of [40, 150, 300, 400]) expect(cracks(wait), String(wait)).toBeLessThanOrEqual(whole);
  });
});

it('lets a dash end each of them only from its own frame on', () => {
  for (const [keys, move, anim] of [[q, shift, 'shift'], [r, great, 'grand'], [f, opened, 'unseal']] as const)
    for (const at of [move.cancelFrom - 1, move.cancelFrom]) {
      const g = drawn(['brute', 0, 5]);
      g.craft.charge = full;
      g.run(at, keys);
      expect(g.p.anim).toBe(anim);
      g.run(1, key.dash);
      expect(g.p.anim === 'dash', anim + ' ' + at).toBe(at === move.cancelFrom);
    }
});

it('takes no gear into what her circles do, and wears a stance with it as fast in any', () => {
  const worn = (grown: boolean) =>
    [r, f].map((keys) => {
      const g = field(fighter('seal', ['slash', 'crush'], grown, true, true), ['brute', 0, 5]);
      Object.assign(g.mobs[0], { hp: 99999, max: 99999 });
      for (let i = 0; i < inscribe.total; i++) g.tick(i ? 0 : e);
      g.z.rings[0].next = Infinity;
      g.p.craft!.charge = full;
      let much = 0;
      const wear = g.z.stances.wear.bind(g.z.stances);
      g.z.stances.wear = (m, amount, ...rest) => {
        much += amount;
        return wear(m, amount, ...rest);
      };
      for (let i = 0; i < 40; i++) g.tick(i ? 0 : keys);
      return much;
    });
  const [plain, grown] = [worn(false), worn(true)];
  for (const [i, much] of plain.entries()) {
    expect(much).toBeGreaterThan(30);
    expect(grown[i]).toBeCloseTo(much, 0);
  }
});

it('has no skill that does as much as the ordinary strokes when she uses nothing else, and none that makes them far better', () => {
  const dealt = (foes: Spot[], each: (g: Ground) => number) => {
    const g = ground(...foes),
      { mobs, p, start, z } = g;
    let sum = 0;
    for (let i = 0; i < 60 * HZ; i++) {
      for (const m of mobs) m.hp = m.max = 1e6;
      if (p.until <= z.t) Object.assign(p, start, { face: 0 });
      g.tick(each(g));
      for (const m of mobs) sum += 1e6 - m.hp;
    }
    return sum;
  };
  const alone: Spot[] = [['brute', 0, 4]],
    crowd: Spot[] = [...alone, ['brute', 1.4, 3.8], ['brute', -1.4, 3.8]];
  /** She draws whenever she can, and then uses this as soon as she has what it needs. */
  const drawing = (other: number, ...skills: number[]) => (g: Ground) => {
    if (g.p.cast <= g.z.t) return e;
    const { charge, circles } = g.craft,
      ready = (k: number) => circles.length && (k === r ? charge >= full : k === q ? (g.p.rests.q ?? 0) <= g.z.t : true);
    return skills.find(ready) ?? other;
  };
  const strokes = dealt(alone, () => key.slash);
  for (const skills of [[], [q], [r], [f], [r, f], [r, q, f]]) {
    const much = dealt(alone, drawing(0, ...skills));
    expect(much, String(skills)).toBeGreaterThan(strokes / 8);
    // The circle and its burst come nearest, since she may draw every seven seconds instead of eight.
    expect(much, String(skills)).toBeLessThan(0.8 * strokes);
  }
  // And together with her strokes, against what she had with the one skill.
  for (const [foes, most] of [[alone, 1.1], [crowd, 1.35]] as const) {
    const before = dealt(foes, drawing(key.slash));
    for (const skills of [[r], [f], [r, f]]) expect(dealt(foes, drawing(key.slash, ...skills)) / before, String(skills)).toBeLessThan(most);
    // Whoever only runs back and forth with it loses by it.
    expect(dealt(foes, drawing(key.slash, q))).toBeLessThan(before);
  }
});

it('keeps what she has gathered when she changes her gear, but not as somebody else', () => {
  const g = drawn(['brute', 0, 5]);
  g.craft.charge = 60;
  const h = structuredClone(g.p.hero);
  h.presets[0].pair = ['pierce', 'crush'];
  equip(g.p, h);
  expect(g.p.craft).toBe(g.craft);
  expect(g.craft.charge).toBe(60);
  const other = structuredClone(h);
  other.calling = 'fist';
  equip(g.p, other);
  expect(g.p.craft).toEqual(fresh());
});
