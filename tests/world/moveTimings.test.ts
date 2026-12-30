import { Color, Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { WorldApp } from '../../src/engine/WorldApp';
import { WorldEffects } from '../../src/render/worldEffects';
import type { Calling } from '../../src/world/callings';
import { kick, SwingLead } from '../../src/world/hand';
import { actor } from '../../src/world/hits';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, type Effect, type Frame, type Pose } from '../../src/world/protocol';
import { offset, pt } from '../../src/world/shore';
import { telegraph } from '../../src/world/telegraph';
import { Zone } from '../../src/world/zone';
import { field, fighter } from './arena';

/** What a press sets off, tick by tick, in plain numbers. They were written down before the moves had a table of their own,
 * so whatever shifts one of today's moves by a single tick shows here first. */
const callings: Calling[] = ['sword', 'fist', 'seal'];
const each = <T>(of: (c: Calling) => T) => Object.fromEntries(callings.map((c) => [c, of(c)])) as Record<Calling, T>;
afterEach(() => vi.unstubAllGlobals());

type Field = ReturnType<typeof field>;
/** Next to somebody who takes any number of blows and never strikes back. */
const facing = (calling: Calling) => {
  const f = field(fighter(calling), ['brute', 0, 2]);
  Object.assign(f.mobs[0], { hp: 9999, max: 9999 });
  return f;
};
/** Everything there is to see after a press: poses with the tick they end, events, and blows that land. */
function film({ z, p, mobs, tick }: Field, press: number, ticks: number, held = 0) {
  const seen: string[] = [];
  let { anim, until } = p,
    { hp } = mobs[0];
  tick(press);
  const from = z.t;
  for (let i = 0; i <= ticks; i++) {
    if (i) tick(held);
    if (p.anim !== anim || (p.until !== until && p.until > z.t)) seen.push(i + ' ' + p.anim + (p.until > z.t ? ' to ' + (p.until - from) : ''));
    for (const e of z.events.splice(0)) if (e.type !== 'hit') seen.push(i + ' ' + e.type);
    if (mobs[0].hp < hp) seen.push(i + ' lands');
    ({ anim, until } = p);
    ({ hp } = mobs[0]);
  }
  return seen;
}

it('times the three cuts', () => {
  const sword = ['0 slash_1 to 24', '8 swing', '8 lands', '24 slash_2 to 48', '32 swing', '32 lands', '48 slash_3 to 79', '59 swing', '59 lands', '79 slash_1 to 103'];
  expect(each((c) => film(facing(c), key.slash, 80, key.slash))).toEqual({
    sword,
    fist: ['0 slash_1 to 22', '7 swing', '7 lands', '22 slash_2 to 44', '29 swing', '29 lands', '44 slash_3 to 74', '54 swing', '54 lands', '74 slash_1 to 96'],
    seal: sword,
  });
});

it('times a dash and the second button', () => {
  expect(each((c) => film(facing(c), key.dash, 30))).toEqual(each(() => ['0 dash to 12', '0 dash', '12 idle']));
  expect(each((c) => film(facing(c), key.cast, 510))).toEqual({
    sword: ['0 cast to 18', '0 cast', '0 cast', '4 lands', '5 lands', '18 idle'],
    fist: ['0 rush to 30', '0 rush', '12 palm', '12 lands', '22 palm', '22 lands', '30 idle'],
    seal: [
      ...['0 inscribe to 30', '0 cast', '0 cast', '24 pulse', '24 pulse', '24 lands', '30 idle'],
      ...[84, 144, 204, 264, 324, 384, 444].flatMap((t) => [t + ' pulse', t + ' pulse', t + ' lands']),
      '504 fade',
    ],
  });
});

it('rounds every pace to the same tick', () => {
  const paced = (c: Calling) =>
    [85, 90, 95, 100, 104, 108, 112, 120, 133].map((tempo) => {
      const { z, p, tick } = facing(c);
      p.stats = { ...p.stats, tempo };
      p.comboUntil = Infinity;
      const row = [1, 2, 3].map(() => {
        p.until = z.t;
        tick(key.slash);
        p.comboUntil = Infinity;
        return p.until - z.t + '/' + (p.hitAt - z.t);
      });
      return tempo + ': ' + row.join(' ');
    });
  const sword = [
    '85: 28/10 28/10 37/13',
    '90: 27/9 27/9 35/12',
    '95: 25/9 25/9 33/11',
    '100: 24/8 24/8 31/11',
    '104: 23/8 23/8 30/10',
    '108: 22/7 22/7 29/10',
    '112: 21/7 21/7 28/10',
    '120: 20/7 20/7 26/9',
    '133: 18/6 18/6 23/8',
  ];
  expect(each(paced)).toEqual({
    sword,
    fist: [
      '85: 25/9 25/9 35/12',
      '90: 24/8 24/8 33/11',
      '95: 23/8 23/8 32/11',
      '100: 22/7 22/7 30/10',
      '104: 21/7 21/7 29/10',
      '108: 20/7 20/7 28/10',
      '112: 19/6 19/6 27/9',
      '120: 18/6 18/6 25/9',
      '133: 16/5 16/5 23/8',
    ],
    seal: sword,
  });
});

it('waits as long for the next dash and the next second button', () => {
  const waits = (c: Calling, light = false) => {
    const a = facing(c),
      b = facing(c);
    a.tick(key.cast);
    b.p.lightStep = b.p.stats.gear.light = light;
    b.tick(key.dash);
    return { cast: a.p.cast - a.z.t, dash: b.p.dash - b.z.t, way: b.p.endDash - b.z.t, immune: b.p.immune - b.z.t };
  };
  expect(each(waits)).toEqual({
    sword: { cast: 210, dash: 51, way: 12, immune: 18 },
    fist: { cast: 210, dash: 51, way: 12, immune: 18 },
    seal: { cast: 420, dash: 51, way: 12, immune: 18 },
  });
  expect(waits('fist', true).dash).toBe(42);
});

it('takes a dash for a perfect dodge up to the same tick', () => {
  /** What becomes of a blow that lands `n` ticks after the press. */
  const met = (c: Calling, n: number) => {
    const { z, p, mobs, tick } = facing(c),
      { hp } = p;
    for (let i = 0; i < n; i++) tick(i ? 0 : key.dash);
    // He is some way off by now, so it comes from right in front of him.
    Object.assign(mobs[0], offset(p, p.face, 1), { face: p.face + Math.PI, target: p.id, warn: z.t + 1, radius: 3 });
    Object.assign(p, { input: { ...neutral(), keys: n ? 0 : key.dash }, lastInput: z.t });
    z.step();
    return p.hp < hp ? 'hit' : p.still > z.t ? 'perfect' : 'missed';
  };
  expect(each((c) => [...Array(20).keys()].map((n) => met(c, n)))).toEqual(
    each(() => [...Array(12).fill('perfect'), ...Array(6).fill('missed'), 'hit', 'hit']),
  );
});

/** Whether a press is still remembered `early` ticks before it can be answered. */
function remembered(calling: Calling, press: number, early: number, preview: boolean) {
  const z = new Zone('lake', 'early', preview),
    p = z.join('me', fighter(calling), pt(0, 0));
  z.mobs.clear();
  const foe = z.spawn('brute', pt(0, 2)),
    at = z.t + 1 + early;
  p.auto = false;
  if (press === key.dash) p.dash = at;
  else if (press === key.cast) p.cast = at;
  else Object.assign(p, { until: at, anim: 'hurt' });
  p.input = { ...neutral(), keys: press };
  while (z.t < at) {
    p.lastInput = z.t;
    Object.assign(foe, pt(0, 2), { next: z.t + HZ, warn: 0 });
    z.step();
  }
  return p.anim !== 'idle';
}
it('remembers a press for as long', () => {
  const longest = (c: Calling, press: number, preview = false) => {
    let n = 0;
    while (remembered(c, press, n + 1, preview)) n++;
    return n;
  };
  expect(each((c) => [longest(c, key.slash), longest(c, key.cast), longest(c, key.dash), longest(c, key.dash, true)])).toEqual(
    each(() => [12, 30, 0, 6]),
  );
});

it('lets a dash end any of them from its first tick, and nothing else', () => {
  for (const c of callings)
    for (const press of [key.slash, key.cast])
      for (let i = 1; i < 18; i++) {
        const [dash, other] = [facing(c), facing(c)];
        for (const f of [dash, other]) {
          f.tick(press);
          for (let k = 1; k < i; k++) f.tick();
        }
        const { anim } = other.p;
        dash.tick(key.dash);
        other.tick(key.slash | key.cast);
        expect([dash.p.anim, other.p.anim], c + ' ' + i).toEqual(['dash', anim]);
      }
});

it('makes a cut straight out of a dash, or soon after another, the next of the chain', () => {
  const after = (pursuit: boolean, i: number) => {
    const { p, tick } = facing('sword');
    if (pursuit) p.stats = { ...p.stats, skills: ['pursuit'] };
    tick(key.dash);
    for (let k = 1; k < 12 + i; k++) tick();
    tick(key.slash);
    return p.anim;
  };
  const last = (pursuit: boolean) => [...Array(20).keys()].findLast((i) => after(pursuit, i) === 'slash_3');
  expect([last(false), last(true)]).toEqual([6, 12]);
  expect(
    each((c) => {
      const chained = (i: number) => {
        const { z, p, tick } = facing(c);
        tick(key.slash);
        const end = p.until;
        while (z.t < end + i - 1) tick();
        tick(key.slash);
        return p.anim === 'slash_2';
      };
      return [...Array(40).keys()].findLast(chained);
    }),
  ).toEqual({ sword: 29, fist: 29, seal: 29 });
});

const duel = (calling: Calling) => {
  const r = new Spar(
    'm',
    ['a', 'b'].map((id) => ({ id, name: id, blade: 'slash', calling, auto: false, session: true })),
    0,
  );
  while (r.z.t < r.begins) r.step();
  const [p, foe] = ['a', 'b'].map((id) => r.z.people.get(id)!);
  Object.assign(foe, offset(p, p.face, 2.2));
  const tick = (keys = 0) => {
    for (const x of [p, foe]) Object.assign(x, { input: neutral(), lastInput: r.z.t });
    p.input.keys = keys;
    r.step();
  };
  return { z: r.z, p, foe, tick };
};
it('gives the same warning in a match', () => {
  const fight = (c: Calling, press: number) => {
    const { z, p, foe, tick } = duel(c),
      seen: string[] = [];
    tick(press);
    const from = z.t;
    seen.push(`warns ${p.warn - from}, to ${p.until - from}, again ${Math.max(0, p.cast - from)}`);
    let { anim } = p,
      { hp } = foe;
    for (let i = 0; i <= 80; i++) {
      if (i) tick();
      if (p.anim !== anim) seen.push(i + ' ' + p.anim);
      for (const e of z.events.splice(0)) if (e.type !== 'hit') seen.push(i + ' ' + e.type);
      if (foe.hp < hp) seen.push(i + ' lands');
      ({ anim } = p);
      ({ hp } = foe);
    }
    return seen;
  };
  expect(each((c) => fight(c, key.slash))).toEqual(each(() => ['warns 40, to 59, again 0', '40 swing', '40 lands', '59 idle']));
  expect(each((c) => fight(c, key.cast))).toEqual({
    sword: ['warns 40, to 59, again 240', '40 cast', '40 lands', '59 idle'],
    fist: ['warns 40, to 59, again 240', '28 rush', '28 rush', '40 palm', '40 lands', '59 idle'],
    seal: ['warns 40, to 59, again 240', '14 inscribe', '14 cast', '40 pulse', '40 lands', '59 idle', '70 fade'],
  });
  const { z, p, tick } = duel('fist');
  tick(key.dash);
  expect([p.until - z.t, p.immune - z.t, p.dash - z.t]).toEqual([11, 15, 180]);
});
it('fills a warning on the ground in the same time', () => {
  const shown = (over: Partial<Pose>) => {
    const { duration, time } = telegraph({ ...actor('m1', 'ronin', pt(0, 0), 100), warn: 100, radius: 3, ...over }, pt(0, 1), 30, true)!;
    return [Math.round(duration * HZ), Math.round(time * HZ)];
  };
  expect(
    each((c) => ['slash_1', 'cast', 'rush', 'inscribe'].map((anim) => shown({ kind: 'ronin', calling: c, anim }).join('/')).join(' ')),
  ).toEqual(each(() => '40/10 40/10 40/10 40/10'));
  expect((['husk', 'brute', 'wisp', 'gate', 'warden'] as const).map((kind) => shown({ kind })[0])).toEqual([40, 40, 50, 60, 40]);
});

it('leads the page by as much', () => {
  const lead = (c: Calling, keys: number, combo = 0) => {
    const z = new Zone('lake', 'page'),
      p = z.join('me', fighter(c)),
      foe = actor('m1', 'brute', offset(p, 0, 2), 100);
    z.step();
    const f: Frame = new Interest().frame(z, p, 0),
      motion = new LocalMotion();
    if (combo) motion.receive({ ...f, tick: f.tick - 1 }, { ...p, anim: 'slash_' + combo, until: f.tick - 1 }, 990);
    motion.receive(f, p, 1000);
    motion.press(1, { ...neutral(), keys }, 1000, f, p, [foe]);
    const { anim, until } = motion.advance(1 / 60, 1000, pt(0, 0), f, p),
      way = Math.round(motion['dashEnd'] - 1000);
    return anim + ' ' + (until - f.tick) + (way > 0 ? ' way ' + way : '');
  };
  const cuts = (c: Calling) => [lead(c, key.slash), lead(c, key.slash, 1), lead(c, key.slash, 2)];
  expect(each((c) => [lead(c, key.dash), lead(c, key.cast), ...cuts(c)])).toEqual({
    sword: ['dash 12 way 200', 'cast 18', 'slash_1 24', 'slash_2 24', 'slash_3 31'],
    fist: ['dash 12 way 200', 'rush 30 way 200', 'slash_1 22', 'slash_2 22', 'slash_3 30'],
    seal: ['dash 12 way 200', 'inscribe 30', 'slash_1 24', 'slash_2 24', 'slash_3 31'],
  });
});

it('draws his own arc and pushes the view at the same moment', () => {
  const p = { ...actor('me', 'ronin', pt(0, 0), 100), anim: 'slash_1', until: 24 };
  const lead = new SwingLead();
  expect([0.3399999, 0.34].map((progress) => !!lead.draw(p, p, progress, 1000))).toEqual([false, true]);
  const pushed = (shake: 'full' | 'soft') => [...Array(10).keys()].map((i) => +kick(i / HZ, shake, true).toFixed(6));
  expect(pushed('full')).toEqual([0, 0.030614, 0.054537, 0.066814, 0.065542, 0.052445, 0.03255, 0.012986, 0.001178, 0]);
  expect(pushed('soft')).toEqual([0, 0.013686, 0.024381, 0.02987, 0.029301, 0.023446, 0.014552, 0.005806, 0.000527, 0]);
});

it('sweeps the arc of a cut in the same time', () => {
  const swept = [1, 2, 3].map((amount) => {
    const add = vi.fn(() => ({ at: new Vector3(), tint: new Color(), power: 1 }));
    const effects = Object.assign(Object.create(WorldEffects.prototype), { kit: { arcs: { add }, now: 10 }, light: { flash: 1 }, ink: { hit() {} } }) as WorldEffects;
    effects.receive([{ type: 'swing', amount, x: 0, z: 0, to: pt(0, 2.8) }], pt(0, 0));
    return add.mock.calls[0];
  });
  expect(swept).toEqual([
    [9.98, 0.10800000000000001, 0.21],
    [9.976, 0.11200000000000002, 0.21],
    [9.9532, 0.1092, 0.26],
  ]);
});

/** What is heard of each event, with its rate. */
it('answers every event with the same sound', () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  const app = new WorldApp(new EventTarget() as HTMLElement, () => {}, () => {}, () => {});
  const played = vi.spyOn(app['sound'], 'effect').mockImplementation(() => {});
  const heard = (e: Partial<Effect>) => {
    played.mockClear();
    app['feedback'](pt(0, 0), [{ x: 0, z: 0, type: 'swing', ...e } as Effect], false);
    return played.mock.calls.map(([{ sound, rate }]) => sound + ' ' + rate).join();
  };
  const by = (c: Calling) => (c === 'sword' ? undefined : c);
  // Here the palm is the second one of its rush. The first is held by moves.test.ts.
  const others = ['palm stomp 1', 'pulse cleave 1', 'pulse bolt 1', 'pulse cleave 1', 'fade ash 1'];
  const types = ['swing', 'dash', 'cast', 'rush', 'palm', 'pulse', 'fade'] as const;
  expect(
    each((c) =>
      types.flatMap((type) =>
        (['slash', 'pierce', 'crush'] as const).map((family) => type + ' ' + heard({ type, family, by: by(c), chained: true })),
      ).filter((line, i, all) => line !== all[i - 1]),
    ),
  ).toEqual({
    sword: ['swing slash 1', 'dash dash 1', 'cast volley 1', 'rush dash 1', ...others],
    fist: ['swing slash 1', 'dash dash 1', 'cast volley 1', 'rush dash 1', ...others],
    seal: ['swing slash 1.45', 'dash dash 1', 'cast slash 0.72', 'rush dash 1', ...others],
  });
  expect(heard({ type: 'pulse', by: 'seal' })).toBe('');
});
