/** The four slots of a fighter: which one was pressed, why nothing came of it, and what is left of a skill that is broken off. */
import { describe, expect, it } from 'vitest';
import { Dojo } from '../../server/world/dojo';
import { Interest } from '../../server/world/interest';
import { SLOTS } from '../../src/slots';
import { freshHero } from '../../src/world/build';
import { array, callings, type Calling } from '../../src/world/callings';
import { frameData } from '../../src/world/moves';
import { LocalMotion } from '../../src/world/prediction';
import { FORMER, HZ, heldKeys, key, mostKeys, neutral, slotKeys, unpack, VERSION, type Effect, type Frame, type Input, type Pose } from '../../src/world/protocol';
import { homeOf, pressed, refusal, refusedFor, single, skillIn, slotsOf } from '../../src/world/skills';
import { distance, places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { features, unlock } from '../../src/world/journey';
import { field, fighter } from './arena';

const former = features.filter((f) => f !== 'skills');
/** Somebody on open ground, with a husk so many metres away. */
function ground(calling: Calling, away = 4, four = true) {
  const f = field(fighter(calling, ['slash', 'crush'], false, four), ['husk', 0, away]);
  f.p.immune = 0;
  const eyes = new Interest();
  const press = (keys: number, ticks = 1) => {
    f.tick(keys);
    for (let i = 1; i < ticks; i++) f.tick();
  };
  /** Everything that he is told until so many ticks are over. */
  const watch = (keys: number, ticks: number) => {
    const events: Effect[] = [];
    for (let i = 0; i < ticks; i++) {
      f.tick(i ? 0 : keys);
      events.push(...eyes.frame(f.z, f.p, 0).events);
      f.z.events.length = 0;
    }
    return events;
  };
  const frame = () => new Interest().frame(f.z, f.p, 0);
  return { ...f, press, watch, frame, mob: f.mobs[0] };
}
const skillOf = (calling: Calling) => skillIn(calling, homeOf(calling))!;

describe('a slot', () => {
  it('has only what a calling can do today', () => {
    expect(callings.map((c) => [c, slotsOf(c), skillOf(c).id])).toEqual([
      ['sword', ['e'], 'cast'],
      ['fist', ['q'], 'rush'],
      ['seal', ['e'], 'inscribe'],
    ]);
  });

  it('uses its skill, and an empty one does nothing at all', () => {
    for (const calling of callings)
      for (const slot of SLOTS) {
        const g = ground(calling);
        g.press(slotKeys[slot]);
        const { p } = g;
        if (slot === homeOf(calling)) expect([p.anim, p.cast], calling).toEqual([skillOf(calling).id, g.z.t + skillOf(calling).move.cooldown]);
        else expect([p.anim, p.cast, p.refused, p.castUntil], calling + slot).toEqual(['idle', 0, undefined, -1]);
      }
  });

  it('is told apart from the one button of the older version, which finds the same skill', () => {
    for (const calling of callings) {
      const [a, b] = [ground(calling), ground(calling)];
      a.press(slotKeys[homeOf(calling)], 40);
      b.press(key.cast, 40);
      expect([a.p.x, a.p.z, a.p.cast, a.mob.hp]).toEqual([b.p.x, b.p.z, b.p.cast, b.mob.hp]);
      expect(pressed(key.cast, calling)).toBe(homeOf(calling));
    }
    const data: Input = { x: 0.5, z: 0, keys: slotKeys.q | key.dash, held: heldKeys.q };
    expect([single(data), single({ ...neutral(), keys: key.auto })]).toEqual([{ x: 0.5, z: 0, keys: key.cast | key.dash }, { ...neutral(), keys: key.auto }]);
    expect([mostKeys(FORMER), mostKeys(VERSION)]).toEqual([{ keys: 15, held: 0 }, { keys: Object.values<number>({ ...key, ...slotKeys }).reduce((a, b) => a + b), held: 15 }]);
  });

  it('takes a rider off and casts in the same press', () => {
    const g = ground('sword');
    g.p.mounted = true;
    g.press(slotKeys.e);
    expect([g.p.mounted, g.p.anim]).toEqual([false, 'cast']);
  });

  it('waits for its turn as long as ever', () => {
    const g = ground('sword'),
      { cooldown, buffer } = skillOf('sword').move;
    g.press(slotKeys.e, cooldown - buffer);
    // Thirty ticks before the end is early enough.
    g.press(slotKeys.e, buffer);
    expect(g.p.refused).toBeUndefined();
    expect(g.p.cast).toBe(g.z.t + 1);
    g.press(0);
    expect(g.p.cast).toBe(g.z.t + cooldown);
  });
});

describe('a refusal', () => {
  it('says why, for as long as somebody needs to read it', () => {
    const far = ground('sword', 25);
    far.press(slotKeys.e);
    expect(far.frame().refused).toEqual(['e', 'far']);
    far.press(0, refusedFor - 1);
    expect(far.frame().refused).toEqual(['e', 'far']);
    far.press(0);
    expect(far.frame()).not.toHaveProperty('refused');

    const fist = ground('fist', 25);
    fist.press(slotKeys.q);
    expect(fist.frame().refused).toEqual(['q', 'far']);
    // A circle needs nobody.
    const seal = ground('seal', 25);
    seal.press(slotKeys.e);
    expect([seal.p.anim, seal.frame().refused]).toEqual(['inscribe', undefined]);
  });

  it('names the rest, but not to the same finger once more nor to one who only comes a little early', () => {
    for (const calling of callings) {
      const slot = homeOf(calling),
        { cooldown, buffer } = skillOf(calling).move;
      const after = (ticks: number) => {
        const g = ground(calling);
        g.press(slotKeys[slot], ticks);
        g.press(slotKeys[slot]);
        return g.frame();
      };
      expect(after(8).refused, calling).toBeUndefined();
      expect(after(buffer + 5).refused, calling).toEqual([slot, 'rest']);
      expect(after(buffer + 5).rests, calling).toEqual({ [slot]: cooldown - buffer - 5 });
      expect(after(cooldown - buffer + 1).refused, calling).toBeUndefined();
    }
  });

  it('is gone as soon as the skill is used', () => {
    const g = ground('sword', 25);
    g.press(slotKeys.e);
    g.press(0, 5);
    g.p.z = g.mob.z - 5;
    g.press(slotKeys.e);
    expect([g.p.anim, g.frame().refused]).toEqual(['cast', undefined]);
  });

  it('knows of the circle that some skills will need', () => {
    const { shift, unseal } = frameData.seal,
      has = { rest: 0, foe: false, circle: false };
    for (const move of [shift, unseal]) {
      expect(refusal({ id: 'x', move }, has)).toBe('circle');
      expect(refusal({ id: 'x', move }, { ...has, circle: true })).toBeUndefined();
    }
    expect(refusal({ id: 'x', move: shift }, { ...has, rest: 100 })).toBe('rest');
    const g = ground('seal');
    expect(g.frame()).not.toHaveProperty('rings');
    g.press(slotKeys.e);
    expect(g.frame().rings).toEqual([g.z.rings[0].id]);
  });

  it('comes to those who fight with a borrowed set as well, also after they have changed it', () => {
    const lent = (choice: string, calling: Calling, four: boolean) => {
      const h = freshHero('Lam', calling);
      h.xp = 20315;
      unlock(h, four ? [...features] : former, h.xp);
      h.journey!.arts!.lessons.breath = 4;
      const z = new Zone('shore', 'lent'),
        own = z.join('me', h, places.dummy),
        seat = { p: own, interest: new Interest() };
      own.session = true;
      const dojo = new Dojo(z, new Map([['me', seat]]), () => {});
      dojo.start('me', choice);
      expect(seat.p, choice).not.toBe(own);
      return { dojo, seat };
    };
    for (const four of [true, false]) {
      expect(lent('0', 'fist', four).seat.p.skilled).toBe(four);
      const { dojo, seat } = lent('art:breath:4', 'sword', four);
      expect(seat.p.skilled).toBe(four);
      const { pair } = seat.p.hero.presets[0];
      dojo.act('me', 'pair');
      expect(seat.p.hero.presets[0].pair).not.toEqual(pair);
      expect(seat.p.skilled).toBe(four);
    }
  });
});

describe('a skill that is broken off', () => {
  /** What is left of its rest right after a dash so many ticks into it, or after a blow. */
  function broken(calling: Calling, at: number, by: 'dash' | 'blow' | 'guard', four = true, poise = 0) {
    const g = ground(calling, 4, four),
      { p, z } = g;
    g.press(key.cast, at);
    const events: Effect[] = [];
    z.events.length = 0;
    if (by === 'blow') {
      p.poise = poise;
      (z as unknown as { hurt(p: object, n: number): void }).hurt(p, 5);
    } else if (by === 'guard') {
      g.mob.warn = z.t + 6;
      g.mob.radius = 9;
    }
    const eyes = new Interest();
    if (by === 'dash') g.press(key.dash);
    events.push(...z.effectsFor(p, undefined, eyes['slots']));
    return { g, rest: p.cast - z.t, events, named: events.filter((e) => e.type === 'broken') };
  }

  it('gives back half of its rest, and nothing of it happens', () => {
    for (const calling of ['fist', 'seal'] as const) {
      const { id, move } = skillOf(calling);
      for (const by of ['dash', 'blow'] as const) {
        const { g, rest, named } = broken(calling, 5, by);
        expect(rest, calling + by).toBe(move.cooldown / 2 - (by === 'dash' ? 5 : 4));
        expect(named, calling + by).toEqual([expect.objectContaining({ skill: id, began: expect.any(Number) })]);
        const hp = g.mob.hp;
        expect(g.z.rings).toEqual([]);
        g.press(0, 40);
        expect(g.mob.hp, calling + by).toBe(hp);
      }
    }
  });

  it('keeps all of it once it has done something', () => {
    for (const calling of callings) {
      const { cooldown, startup } = skillOf(calling).move;
      const { rest, named } = broken(calling, startup + 2, 'dash');
      expect([rest, named], calling).toEqual([cooldown - startup - 2, []]);
    }
  });

  it('is not broken off while he has the poise to go on with a rush', () => {
    const { rest, named } = broken('fist', 5, 'blow', true, 30);
    expect([rest, named]).toEqual([skillOf('fist').move.cooldown - 4, []]);
  });

  it('was never broken off before there were four, and its circle came all the same', () => {
    const { g, rest, named } = broken('seal', 5, 'dash', false);
    expect([rest, named, g.z.rings.length]).toEqual([skillOf('seal').move.cooldown - 5, [], 1]);
  });
});

describe('an event', () => {
  it('names its skill, who used it and when he began', () => {
    for (const calling of callings) {
      const g = ground(calling),
        { id } = skillOf(calling),
        began = g.z.t + 1,
        events = g.watch(slotKeys[homeOf(calling)], 100).filter((e) => ['cast', 'rush', 'palm', 'pulse'].includes(e.type));
      expect(events.length, calling).toBeGreaterThan(1);
      for (const e of events) expect(e, calling + e.type).toMatchObject({ skill: id, began, who: expect.any(Number) });
    }
  });

  it('gives each circle a number of its own and its width', () => {
    const g = ground('seal'),
      first = g.watch(slotKeys.e, 90),
      ring = first.find((e) => e.type === 'cast')!.ring!;
    expect(ring).toBeGreaterThan(0);
    for (const e of first.filter((x) => ['cast', 'pulse'].includes(x.type))) expect([e.ring, e.radius]).toEqual([ring, array.radius]);
    g.p.cast = 0;
    const second = g.watch(slotKeys.e, 60);
    expect(second.find((e) => e.type === 'fade')).toMatchObject({ ring, radius: array.radius });
    expect(second.find((e) => e.type === 'cast')!.ring).not.toBe(ring);
  });

  it('gives two circles of one use two numbers', () => {
    const h = fighter('seal', ['slash', 'crush']);
    h.presets[0].spread = true;
    h.mastery = { slash: 960, pierce: 960, crush: 960 };
    const g = field(h, ['husk', 5, 0], ['husk', -5, 0]);
    g.tick(slotKeys.e);
    const casts = new Interest().frame(g.z, g.p, 0).events.filter((e) => e.type === 'cast');
    expect(g.z.rings).toHaveLength(2);
    expect(casts.map((e) => e.ring)).toEqual(g.z.rings.map((r) => r.id));
    expect(new Set(casts.map((e) => e.ring)).size).toBe(2);
  });

  it('is what it was for a page of the older version, which hears of nothing new', () => {
    const g = ground('seal');
    unlock(g.p.hero, former, 0);
    const eyes = new Interest();
    g.tick(key.cast);
    const cast = eyes.frame(g.z, g.p, 0);
    for (const word of ['rests', 'refused', 'rings']) expect(cast).not.toHaveProperty(word);
    expect(cast.events.length).toBeGreaterThan(0);
    for (const e of cast.events) for (const word of ['skill', 'who', 'began', 'ring', 'radius']) expect(e).not.toHaveProperty(word);
    // His circle can still be broken off by the rules of the one he stands beside, and he only sees it go.
    g.z.events.length = 0;
    g.p.skilled = true;
    g.p.doing = { skill: 'inscribe', slot: 'e', began: g.z.t, until: g.z.t + 24 };
    g.tick(key.dash);
    expect(eyes.frame(g.z, g.p, 0).events.map((e) => e.type)).toEqual(expect.arrayContaining(['fade', 'dash']));
    expect(eyes.frame(g.z, g.p, 0).events.map((e) => e.type)).not.toContain('broken');
  });
});

/** The page and the region, so many ticks apart in either direction. */
function online(calling: Calling, away: number, late: number, presses: Record<number, number>, ticks = 7 * HZ) {
  const g = ground(calling, away),
    { z, p } = g,
    eyes = new Interest(),
    motion = new LocalMotion();
  p.latency = late;
  const up: [due: number, seq: number, data: Input][] = [],
    down: [due: number, frame: Frame][] = [];
  let seq = 0,
    ack = 0,
    frame: Frame | undefined,
    self: Pose | undefined;
  const actors = new Map<string, Pose>();
  /** What the page said right after each press and what the region said once it had heard of it, if anything. */
  const said: { at: number; page?: string; pose: string; region?: string; did: string }[] = [];
  const shown: (string | undefined)[] = [],
    gaps: number[] = [];
  for (let i = 0; i < ticks; i++) {
    const now = 1000 + (i * 1000) / HZ;
    for (const [due, f] of down)
      if (due === i) {
        frame = f;
        actors.clear();
        for (const row of f.actors) actors.set(row[0], unpack(row));
        self = actors.get('me')!;
        motion.receive(f, self, now);
      }
    if (frame && self) {
      const keys = presses[i] ?? 0;
      if (keys || i % 3 === 0) {
        const data = { ...neutral(), keys };
        up.push([i + late, ++seq, data]);
        motion.press(seq, data, now, frame, self, actors.values());
        if (keys) said.push({ at: i, page: motion.refusal(frame, now)?.join(), pose: motion.advance(0, now, { x: 0, z: 0 }, frame, self).anim, did: '' });
      }
      motion.advance(1 / HZ, now, { x: 0, z: 0 }, frame, self);
      shown.push(motion.refusal(frame, now)?.join());
    }
    let keys = 0,
      heard: (typeof said)[0] | undefined;
    for (const [due, n, data] of up)
      if (due === i) {
        ack = n;
        keys |= data.keys;
        if (data.keys) heard = said.find((s) => s.at === i - late);
      }
    if (heard) p.refused = undefined;
    g.tick(keys);
    if (heard) Object.assign(heard, { region: p.refused && [p.refused.slot, p.refused.why].join(), did: p.anim });
    if (i % 4 === 0) {
      eyes.clear();
      down.push([i + Math.max(1, late), eyes.frame(z, p, ack)]);
    }
    if (frame) gaps.push(distance(motion.position, p));
  }
  return { said, shown, gaps };
}

/** Of 0, 50, 100, 150 and 200 milliseconds there and back. */
const lags = [0, 2, 3, 5, 6];
describe('a page that is late', () => {
  for (const late of lags)
    it(`answers a press at once as the region will, ${Math.round((late * 2000) / HZ)} ms there and back`, () => {
      for (const calling of callings) {
        const slot = homeOf(calling),
          { id, move } = skillOf(calling),
          first = 60,
          // Used, the same finger again, while it rests, and when it has rested.
          again = [first + 6, first + 60, first + 120, first + move.cooldown + 20];
        const { said } = online(calling, 4, late, Object.fromEntries([first, ...again].map((at) => [at, slotKeys[slot]])), 12 * HZ);
        expect(said, calling).toHaveLength(5);
        for (const { page, region, at } of said) expect(page, calling + ' ' + (at - first)).toBe(region);
        const rest = slot + ',rest';
        expect(said.map((s) => s.page), calling).toEqual([undefined, undefined, rest, rest, undefined]);
        expect([said[0].pose, said[0].did, said[4].pose, said[4].did], calling).toEqual([id, id, id, id]);
        // Nobody within reach: nothing is shown but the reason.
        const nobody = online(calling, 25, late, { [first]: slotKeys[slot] }).said[0];
        const lone = calling === 'seal' ? [undefined, undefined, id] : [slot + ',far', slot + ',far', 'idle'];
        expect([nobody.page, nobody.region, nobody.pose], calling).toEqual(lone);
      }
    });

  it('goes on saying it without a gap until the region has said it long enough', () => {
    for (const late of lags) {
      const { shown } = online('sword', 25, late, { 60: slotKeys.e }),
        from = shown.indexOf('e,far'),
        to = shown.lastIndexOf('e,far');
      expect(shown.slice(from, to + 1).every((s) => s === 'e,far'), String(late)).toBe(true);
      expect(to - from).toBeGreaterThanOrEqual(refusedFor - 4);
      expect(to - from).toBeLessThanOrEqual(refusedFor + 2 * late + 8);
    }
  });

  it('says nothing that the older version does not know', () => {
    const g = ground('sword', 25, false),
      motion = new LocalMotion(),
      f = g.frame();
    motion.receive(f, g.p, 1000);
    motion.press(1, { ...neutral(), keys: key.cast }, 1010, f, g.p, g.z.mobs.values());
    expect(motion.refusal(f, 1011)).toBeUndefined();
  });

  it('ends a rush of its own where the region ends it', () => {
    for (const late of lags) {
      const { gaps } = online('fist', 4.5, late, { 60: slotKeys.q }, 60 + 2 * HZ);
      // It sets off that much earlier, and never has to be called back.
      expect(Math.max(...gaps), String(late)).toBeLessThan(3.3);
      expect(gaps.at(-1), String(late)).toBeLessThan(0.05);
    }
  });
});
