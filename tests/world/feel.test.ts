/** How a blow is felt, with the flag `feel`: what stands in the table of moves, how a pose is kept and made good for, whom a blow
 * meets by the page's own reckoning, and that nothing of it reaches the region. */
import { Group, Quaternion, Scene } from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error A script of its own, which runs in a page as well.
import { gather, modules, Stage } from '../../scripts/verify/world-motion-stage.mjs';
import type { Settings } from '../../src/engine/settings';
import { silent, worldCue } from '../../src/audio/worldCues';
import { lying, WorldActor, WorldCast } from '../../src/render/worldActor';
import { WorldEffects } from '../../src/render/worldEffects';
import { Falls, WorldFeel, type Told } from '../../src/render/worldFeel';
import { shine, Traces } from '../../src/render/worldTraces';
import { Pool } from '../../src/render/vfx/pool';
import { numbers, withArts } from '../../src/world/bouts';
import { current, freshHero, type Hero } from '../../src/world/build';
import { callings, type Calling } from '../../src/world/callings';
import { aimOf, Blow, feltIn, formOf, heldBy, reaches, within } from '../../src/world/feel';
import { unlock } from '../../src/world/journey';
import { combos, downs, frameData, moveOf, type Move } from '../../src/world/moves';
import { LocalMotion } from '../../src/world/prediction';
import { blowOf, HZ, key, slotKeys, type Effect, type Frame, type Pose } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { WorldLink } from '../../src/net/world';
import { assetsOf, FIGURES } from '../figures';
import { former } from './former';

const me = { id: 'me', kind: 'ronin', x: 0, z: 0, hp: 100, max: 100, face: 0, anim: 'idle', until: 0, name: '', style: '', warn: 0, radius: 0 } as Pose;
const felt = callings.flatMap((calling) =>
  Object.entries(frameData[calling] as Record<string, Move>).flatMap(([anim, move]) => (move.feel && !move.planned ? [{ calling, anim, name: calling + ' ' + anim, move: feltIn({ calling, anim })! }] : [])),
);

describe('the table', () => {
  it('has something to be felt by for every blow, and nothing for what strikes nobody', () => {
    for (const calling of callings)
      for (const [anim, move] of Object.entries(frameData[calling] as Record<string, Move>))
        if (!move.planned) expect(!!move.feel, calling + ' ' + anim).toBe(move.marks.hits.length > 0);
  });
  it.each(felt)('$name keeps within what its weight allows', ({ anim, move }) => {
    const { feel, marks, total } = move,
      combo = blowOf(anim),
      heavy = move.button === 'r' || move.button === 'f' || ['wheel', 'myriad', 'quake', 'grand'].includes(anim),
      last = feel.holds.at(-1)!;
    expect(feel.holds).toHaveLength(marks.hits.length);
    if (combo === 1 || combo === 2) expect(last).toBeGreaterThanOrEqual(2), expect(last).toBeLessThanOrEqual(3);
    else if (heavy) expect(last).toBeGreaterThanOrEqual(6), expect(last).toBeLessThanOrEqual(8);
    else expect(last).toBeGreaterThanOrEqual(4), expect(last).toBeLessThanOrEqual(5);
    feel.holds.forEach((n, i) => {
      expect(Number.isInteger(n) && n >= 0 && n <= 8).toBe(true);
      // There is time to make good for it before the next one lands, and for nearly all of it before he is through.
      if (!feel.flies) expect(marks.hits[i] + 2 * n).toBeLessThanOrEqual(marks.hits[i + 1] ?? total + 3);
    });
    // A light blow leaves the view alone. The low sound is heard with the blow, and the weapon from the first frame on.
    if (combo === 1 || combo === 2) expect(marks.shake ?? feel.push ?? feel.low).toBeUndefined();
    if (combo === 3) expect([marks.shake!.at, feel.low!.at]).toEqual([move.startup, move.startup]);
    if (combo) expect(feel.swing!.at).toBe(0);
    if (feel.push) expect(marks.shake).toBeUndefined();
  });
});

describe('a blow', () => {
  const frames = (move: ReturnType<typeof feltIn>, pace = 1, meets = () => true) => {
    const blow = new Blow(move!);
    return Array.from({ length: Math.ceil(move!.total / pace) + 1 }, (_, i) => [i * pace, i * pace + blow.to(i * pace, pace, meets)] as const);
  };
  it.each(felt.filter(({ move }) => !move.feel.flies))('$name stands still as long as the table says, and is in step again at its end', ({ move }) => {
    const seen = frames(move);
    seen.reduce(([, before], [frame, shown]) => {
      // Never back, and never more than twice as fast.
      expect(shown, 'at ' + frame).toBeGreaterThanOrEqual(before - 1e-9);
      expect(shown - before).toBeLessThanOrEqual(2 + 1e-9);
      return [frame, shown] as const;
    });
    move.marks.hits.forEach((at, i) => {
      const n = move.feel.holds[i];
      expect(new Set(seen.slice(at, at + n + 1).map(([, shown]) => shown.toFixed(6))).size, 'blow ' + i).toBe(1);
    });
    expect(seen.at(-1)![1]).toBeLessThanOrEqual(move.total + 1e-9);
    expect(seen.at(-1)![1]).toBeGreaterThanOrEqual(move.total - 3);
  });
  it('goes on if there is nobody', () => {
    for (const { move } of felt) for (const [frame, shown] of frames(move, 1, () => false)) expect(Math.abs(shown - frame)).toBeLessThanOrEqual(1);
  });
  it('is held for as many ticks of the region when he strikes faster', () => {
    const { move } = felt.find(({ name }) => name === 'sword slash_3')!,
      seen = frames(move, 1.25);
    const still = seen.filter(([, shown], i) => i && Math.abs(shown - seen[i - 1][1]) < 1e-9);
    expect(still.length).toBeGreaterThanOrEqual(move.feel.holds[0] - 1);
    expect(still.length).toBeLessThanOrEqual(move.feel.holds[0]);
  });
  it('says so once, and nothing of one he was already through with when he came into sight', () => {
    const { move } = felt.find(({ name }) => name === 'fist chain_push')!,
      told: number[] = [],
      blow = new Blow(move);
    for (const frame of [move.marks.hits[1] + 6, move.marks.hits[1] + 7, move.marks.hits[2], move.marks.hits[2] + 1]) blow.to(frame, 1, (nth) => !!told.push(nth));
    expect(told).toEqual([2]);
  });
});

describe('whom it meets', () => {
  const scene = (calling: Calling, [x, z]: readonly [number, number], form?: 'narrow' | 'wide') => {
    const hero = freshHero('An', calling);
    unlock(hero, former, 0);
    if (form) hero.owned.push('form'), (hero.presets[hero.active].sweep = form === 'wide');
    const zone = new Zone('shore', 'feel', true),
      p = zone.join('me', hero, { x: 0, z: 40 });
    zone.mobs.clear();
    Object.assign(p, { auto: false, face: 0 });
    const m = Object.assign(zone.spawn('husk', { x, z: 40 + z }), { hp: 9999, max: 9999, next: Infinity });
    return { zone, p, m };
  };
  const spots = Array.from({ length: 60 }, (_, i) => [((i * 37) % 60) / 60 * 2 * Math.PI, 0.6 + ((i * 23) % 60) / 60 * 4.4] as const).map(([a, r]) => [Math.sin(a) * r, Math.cos(a) * r] as const);
  // The brush looks for the nearest one in front of her by itself, so hers is only true of whoever is as near as she reaches.
  it.each([
    ['sword', undefined], ['sword', 'narrow'], ['sword', 'wide'], ['fist', undefined], ['fist', 'narrow'], ['fist', 'wide'],
  ] as const)('%s, %s: the page says of a cut what the region says', (calling, form) => {
    let met = 0;
    for (const spot of spots) {
      const { zone, p, m } = scene(calling, spot, form);
      if (form) Object.assign(p, { combo: 2, comboUntil: Infinity });
      p.input = { x: 0, z: 0, keys: key.slash };
      p.lastInput = Infinity;
      let struck = false;
      let guess = false;
      for (let i = 0; i < 24; i++) {
        const stood = { x: m.x, z: m.z };
        zone.step();
        p.input.keys = 0;
        struck ||= zone.events.some((e) => e.type === 'hit' && !e.hurt);
        // Both go on in the same tick, so it counts where they were.
        const swing = zone.events.find((e) => e.type === 'swing');
        if (swing) guess = reaches({ anim: p.anim, calling, face: p.attackFace }, 0, swing)!(stood);
        zone.events.length = 0;
      }
      expect(guess, spot.join()).toBe(struck);
      met += Number(struck);
    }
    expect(met).toBeGreaterThan(5);
    expect(met).toBeLessThan(spots.length);
  });
  it('knows of a circle where it was written, and of what is called down where it falls', () => {
    const circle = aimOf({ type: 'cast', by: 'seal', x: 0, z: 0, to: { x: 4, z: 0 }, radius: 2 })!;
    expect([within(circle.at!, { x: 5.9, z: 0 }), within(circle.at!, { x: 6.1, z: 0 })]).toEqual([true, false]);
    expect(within(circle.at!, { x: 7.5, z: 0, kind: 'gate' })).toBe(true);
    expect(aimOf({ type: 'act', skill: 'myriad', amount: 3, x: 0, z: 0, to: { x: 1, z: 1 } })).toMatchObject({ skill: 'myriad', at: { x: 1, z: 1 } });
    expect(aimOf({ type: 'cast', x: 0, z: 0, to: { x: 1, z: 1 } })).toBeUndefined();
    expect(aimOf({ type: 'act', by: 'seal', skill: 'grand', amount: 2, x: 0, z: 0 })).toBeUndefined();
  });
  it('holds whoever is hit for the heaviest blow that reaches him', () => {
    const swing: Effect = { type: 'swing', amount: 1, x: 0, z: 0, to: { x: 0, z: 1.9 } },
      quake: Effect = { type: 'act', by: 'fist', skill: 'quake', amount: 1, x: 0, z: 0 };
    expect(heldBy({ x: 0, z: 1.5 }, [swing])).toBe(combos.sword[0].feel!.holds[0]);
    expect(heldBy({ x: 0, z: 1.5 }, [swing, quake])).toBe(frameData.fist.quake.feel.holds[0]);
    expect(heldBy({ x: 0, z: 9 }, [swing, quake])).toBeUndefined();
    // What a circle goes on burning holds nobody.
    expect(heldBy({ x: 0, z: 1 }, [{ type: 'pulse', by: 'seal', x: 0, z: 0, radius: 2.5 }])).toBe(0);
  });
});

describe('a trace', () => {
  it('is at its brightest when the blow lands', () => {
    const at = Array.from({ length: 30 }, (_, i) => shine((i - 10) / HZ));
    expect(at.indexOf(Math.max(...at))).toBe(10);
    expect(at.slice(0, 11)).toEqual(at.slice(0, 11).sort((a, b) => a - b));
    expect(at.slice(10)).toEqual(at.slice(10).sort((a, b) => b - a));
  });
  it('stands still while the weapon does, and lets go of a piece that somebody else has taken', () => {
    const pool = new Pool(1, () => ({ born: 0, life: 1, power: 1 })),
      traces = new Traces();
    traces.add('a', true, 10, 10.05, () => (pool.take(10, 1).power = 2));
    const [piece] = pool.items;
    traces.stop('a', 10 + 2 / HZ, 10.15);
    let now = 10;
    for (let i = 0; i < 9; i++) traces.draw((now += 1 / HZ), 1 / HZ);
    // It goes on up to the hit, and not until the weapon does.
    expect(now - piece.born).toBeCloseTo(2 / HZ);
    expect(piece.power).toBeCloseTo(2 * shine(now - 10.05));
    pool.take(now, 1).power = 7;
    for (let i = 0; i < 9; i++) traces.draw((now += 1 / HZ), 1 / HZ);
    expect(piece.power).toBe(7);
  });
  it('goes along when the blow lands earlier than his page took it to', () => {
    const pool = new Pool(1, () => ({ born: 0, life: 1, power: 1 })),
      traces = new Traces();
    traces.add('a', true, 10, 10.05, () => (pool.take(10.03, 1).power = 2));
    traces.lands('b', 10.01);
    traces.lands('a', 10.051);
    expect(pool.items[0].born).toBe(10.03);
    traces.lands('a', 10.02);
    expect(pool.items[0].born).toBeCloseTo(10);
    traces.draw(10.02, 1 / HZ);
    expect(pool.items[0].power).toBeCloseTo(2 * shine(0));
  });
});

/** A view that only notes what it is told. */
function told() {
  const list: (Effect | string)[] = [],
    lands: number[] = [];
  const tell: Told = {
    trace: (e) => list.push({ ...e, told: 'ahead' }), fails: (whose) => list.push(whose + ' fails'), lands: (_, seconds) => lands.push(seconds * HZ), stops: (whose, seconds) => list.push(`${whose} stops ${Math.round(seconds * HZ)}`),
    hear: (e) => list.push(e), shake: ({ push }) => list.push('shake ' + push),
  };
  return { list, lands, feel: new WorldFeel(tell) };
}
let clock = 0;
beforeEach(() => void vi.spyOn(performance, 'now').mockImplementation(() => clock));
afterEach(() => void vi.restoreAllMocks());

describe('the page', () => {
  const foe = { ...me, id: 'm1', kind: 'husk', z: 1.5 } as Pose;
  const frame = (events: Effect[] = [], more: Partial<Frame> = {}) => ({ events, tick: 0, ...more }) as Frame;
  /** Somebody goes through one cut, a tick at a time. */
  const cut = (feel: WorldFeel, a: Pose, all: Pose[], f = frame()) => {
    const { total } = moveOf(a)!;
    return Array.from({ length: total + 1 }, (_, i) => {
      clock = 1000 + (i * 1000) / HZ;
      return feel.follow(a, a, 'me', f, i, all)(i / total, total / HZ, i === 0);
    });
  };
  it('hears the weapon as it is swung, shows its trace early and pushes the view when his own third cut lands', () => {
    const { feel, list } = told(),
      a = { ...me, anim: 'slash_3', until: 30 };
    cut(feel, a, [a, foe]);
    expect(list.map((x) => (typeof x === 'string' ? x : x.told ? 'trace' : x.heard!.name))).toEqual(['slash', 'trace', 'me stops 5', 'shake 0.085']);
    // The region's word is no news any more. The hit is, and with it comes the low sound.
    const swing: Effect = { type: 'swing', amount: 3, x: 0, z: 0, to: { x: 0, z: 1.9 } },
      hit: Effect = { type: 'hit', amount: 9, x: 0, z: 1.5 };
    list.length = 0;
    expect(feel.receive(frame([swing, hit]), a, [a, foe])).toEqual([hit]);
    expect(list).toMatchObject([{ heard: { name: 'stomp' } }]);
    expect(feel.receive(frame([swing]), a, [a, foe])).toEqual([swing]);
  });
  it('says in how many ticks a trace lands until it does', () => {
    const { feel, lands } = told(),
      a = { ...me, anim: 'slash_1', until: 24 };
    cut(feel, a, [a, foe]);
    expect(lands.map(Math.round)).toEqual([3, 2, 1, 0]);
  });
  it('leaves nothing in the air of a cut that he breaks off, and hears one in another form only once', () => {
    const { feel, list } = told(),
      a = { ...me, anim: 'slash_3', until: 30 },
      { total, startup } = moveOf(a)!;
    const at = (b: Pose, i: number, begins = false) => feel.follow(b, b, 'me', frame(), i, [b])(i / total, total / HZ, begins);
    const seen = () => list.splice(0).map((x) => (typeof x === 'string' ? x : x.told ? (x.form ?? 'plain') : x.heard!.name));
    for (let i = 0; i < startup; i++) at(a, i, !i);
    expect(seen()).toEqual(['slash', 'plain']);
    for (let i = 1; i < startup; i++) at({ ...a, anim: 'slash_3w' }, i, i === 1);
    expect(seen()).toEqual(['me fails', 'wide']);
    at({ ...a, anim: 'dash' }, 0, true);
    expect(seen()).toEqual(['me fails']);
    // The region's word on one that was not seen to its end is shown.
    const swing: Effect = { type: 'swing', amount: 3, x: 0, z: 0, to: { x: 0, z: 1.9 }, form: 'wide' };
    expect(feel.receive(frame([swing]), a, [a])).toEqual([swing]);
    // One that has landed goes on.
    for (let i = 0; i <= startup; i++) at(a, i, !i);
    at({ ...a, anim: 'dash' }, 0, true);
    expect(seen()).toEqual(['slash', 'plain']);
  });
  it('never moves the view for the blow of somebody else', () => {
    const { feel, list } = told(),
      a = { ...me, id: 'p1', anim: 'slash_3', until: 30 };
    cut(feel, a, [me, a, foe]);
    expect(list.filter((x) => typeof x === 'string')).toEqual(['p1 stops 5']);
    expect(list.filter((x) => typeof x !== 'string')).toMatchObject([{ remote: true }, { remote: true, told: 'ahead' }]);
  });
  it('stands still for nothing where he himself is hit', () => {
    const duel = { opponents: ['p1'] } as unknown as Frame['duel'],
      a = { ...me, id: 'p1', z: 1.5, face: Math.PI, anim: 'slash_3', until: 30 },
      { feel, list } = told();
    const late = cut(feel, a, [me, a], frame([], { duel }));
    expect(Math.min(...late)).toBeGreaterThanOrEqual(0);
    expect(list.filter((x) => typeof x === 'string')).toEqual([]);
    feel.receive(frame([{ type: 'swing', amount: 3, x: 0, z: 1.5, to: me, remote: true, hostile: true }, { type: 'hit', amount: 9, hurt: true, x: 0, z: 0 }], { duel }), me, [me, a]);
    expect(feel.still(me, 0)).toBe(false);
  });
  it('holds whoever is struck, but nobody who is about to strike or does something else', () => {
    const { feel } = told(),
      hurt = { ...foe, anim: 'hurt', until: 20 } as Pose,
      events: Effect[] = [{ type: 'swing', amount: 3, x: 0, z: 0, to: { x: 0, z: 1.9 } }, { type: 'hit', amount: 9, x: 0, z: 1.5 }];
    clock = 5000;
    feel.receive(frame(events), me, [me, hurt]);
    expect(feel.still(hurt, 10)).toBe(true);
    expect(feel.still({ ...hurt, warn: 30 }, 10)).toBe(false);
    expect(feel.still({ ...hurt, anim: 'fall' }, 10)).toBe(false);
    clock += (5 * 1000) / HZ + 1;
    expect(feel.still(hurt, 10)).toBe(false);
  });
  it('lets a crowd strike at one without nailing him down', () => {
    const { feel } = told(),
      hurt = { ...foe, anim: 'hurt', until: 9999 } as Pose;
    let still = 0;
    for (let i = 0; i < 600; i++) {
      clock = 10000 + (i * 1000) / HZ;
      if (i % 4 === 0) feel.receive(frame([{ type: 'swing', amount: 1, x: 0, z: 0, to: { x: 0, z: 1.9 }, remote: true }, { type: 'hit', amount: 9, x: 0, z: 1.5, remote: true }]), me, [me, hurt]);
      still += Number(feel.still(hurt, 0));
    }
    expect(still / 600).toBeLessThan(0.34);
  });
  it('gives a cut nothing more that the region has told of before his picture came to it', () => {
    const { feel, list } = told(),
      swing: Effect = { type: 'swing', amount: 1, x: 0, z: 0, to: { x: 0, z: 1.9 } },
      seen = () => list.splice(0).map((x) => (typeof x === 'string' ? x : x.told ? 'trace' : x.heard!.name)),
      go = (a: Pose, frames: number[], tick = 0) => frames.forEach((i) => feel.follow(a, a, 'me', frame(), tick + i, [a, foe])(i / 24, 24 / HZ, i === frames[0]));
    clock = 20000;
    // He is seen on his way with it: then it lands now, and he has been heard already.
    const late = { ...me, anim: 'slash_1', until: 24 };
    go(late, [0, 1, 2]);
    expect(feel.receive(frame([swing]), late, [late, foe])).toEqual([]);
    expect(seen()).toEqual(['slash', 'trace']);
    go({ ...late }, [3, 4, 5, 6, 7, 8, 9]);
    // Nobody has been seen in it yet: then it goes on as it is, and he only keeps his pose for it.
    feel.reset();
    list.length = 0;
    expect(feel.receive(frame([swing]), late, [late, foe])).toEqual([swing]);
    go(late, [0, 3, 6, 9, 12], 12);
    expect(seen()).toEqual(['me stops 3']);
    // His next cut has nothing to do with that word.
    expect(feel.receive(frame([{ ...swing, amount: 2 }]), late, [late, foe])).toHaveLength(1);
    go({ ...late, anim: 'slash_2', until: 80 }, [0, 3, 6, 9], 56);
    expect(seen()).toEqual(['slash', 'trace', 'me stops 3']);
  });
  it('shows his own cut once when the region is so far away that his page has been through with it', () => {
    const { feel, list } = told(),
      region = { ...me, anim: 'slash_3', until: 60 } as Pose,
      own = { ...region, until: 30 };
    const go = (a: Pose, all: Pose[], from: number) => {
      for (let i = 0; i < 14; i++) {
        clock = from + (i * 1000) / HZ;
        feel.follow(a, a, 'me', frame(), i, all)(i / 30, 30 / HZ, i === 0);
      }
    };
    go(own, [region, foe], 30000);
    expect(list.splice(0)).toHaveLength(4);
    feel.follow({ ...me }, me, 'me', frame(), 15, [region])(0, 1, true);
    go(region, [region, foe], 30300);
    expect(list).toEqual([]);
    expect(feel.receive(frame([{ type: 'swing', amount: 3, x: 0, z: 0, to: { x: 0, z: 1.9 } }]), region, [region, foe])).toEqual([]);
    // The same cut a while later is another one.
    feel.follow({ ...me }, me, 'me', frame(), 15, [region])(0, 1, true);
    go(region, [region, foe], 31500);
    expect(list).toHaveLength(4);
  });
  it('is heard by what the table says', () => {
    expect(worldCue({ type: 'swing', x: 0, z: 0, heard: { at: 0, name: 'stomp', rate: 0.7, gain: 0.4 } })).toEqual({ sound: 'stomp', rate: 0.7, gain: 0.4 });
    expect(silent({ type: 'swing', x: 0, z: 0, told: 'echo' })).toBe(true);
    expect(silent({ type: 'swing', x: 0, z: 0 })).toBe(false);
  });
});

describe('the stroke of ink', () => {
  /** What draws it, without a picture. */
  const inked = () => {
    const stroke = { cut: vi.fn(), lands: vi.fn() },
      nothing = { hit() {}, add: () => ({}), burst() {} };
    const effects = Object.create(WorldEffects.prototype) as WorldEffects;
    Object.assign(effects, { kit: { now: 5 }, light: { flash: 1 }, pure: true, ink: nothing, stroke, cut() {}, traces: new Traces() });
    const third: Effect = { type: 'swing', amount: 3, x: 0, z: 0, to: { x: 0, z: 2 }, chained: true };
    return { stroke, effects, third };
  };
  it('is drawn once, and not again when the region says that the cut came out of a dash', () => {
    const { stroke, effects, third } = inked();
    effects.trace({ ...third, lands: 0.05 }, me, 'me');
    effects.receive([{ ...third, told: 'echo' }], me);
    expect(stroke.cut).toHaveBeenCalledTimes(1);
  });
  it('comes when the cut lands, and not at all if that is broken off', () => {
    const { stroke, effects, third } = inked();
    effects.trace({ ...third, lands: 0.05 }, me, 'me');
    effects.lands('p1', 0.01);
    effects.fails('p1');
    expect(stroke.lands).not.toHaveBeenCalled();
    effects.lands('me', 0.02);
    expect(stroke.lands).toHaveBeenLastCalledWith(5.02);
    effects.fails('me');
    expect(stroke.lands).toHaveBeenLastCalledWith(-Infinity);
    // The next cut leaves none, and what is said of it is nothing to the one before.
    effects.trace({ ...third, amount: 1, lands: 0.05 }, me, 'me');
    effects.fails('me');
    expect(stroke.lands).toHaveBeenCalledTimes(2);
  });
});

describe('falling', () => {
  it('is told of once, as he touches the ground, and not of whoever lay there already', () => {
    const falls = new Falls(),
      a = { ...me, anim: 'fall', until: 100 + downs.fall.total };
    const at = Array.from({ length: downs.fall.total }, (_, i) => falls.touches(a, 100 + i));
    expect(at.flatMap((is, i) => (is ? [i] : []))).toEqual([downs.fall.touches]);
    expect(new Falls().touches(a, 100 + downs.fall.touches + 6)).toBe(false);
  });
  it('lays the small foes down and gets them up again the same way', () => {
    const [down, flat] = lying({ anim: 'fall', until: 132 }, 0.6, 42),
      [up] = lying({ anim: 'get_up', until: 172 }, 0.6, 42);
    expect([down.from, down.until, flat.until]).toEqual([0, 100 + downs.fall.touches, 132]);
    expect([flat.from, up.from, up.to]).toEqual([flat.to, flat.to, 0]);
    expect(flat.from).toBeCloseTo(25.2);
  });
});

let assets: Awaited<ReturnType<typeof assetsOf>>, M: Record<string, unknown>;
beforeAll(async () => {
  vi.stubGlobal('window', new EventTarget());
  assets = await assetsOf(...FIGURES, 'husk');
  M = await gather((file: string) => import(/* @vite-ignore */ '../..' + file), modules);
});
afterAll(() => void vi.unstubAllGlobals());
type Link = { frame: Frame; actors: Map<string, Pose> };
/** Hair and cloth hang after him and swing on while he stands still. */
const HANGS = /^(tail|lock|hair|fringe|hem|knee|sash|sleeve|tassel|scarf)_/;
/** Degrees by which the bone of somebody has turned that has turned most since he was last asked about. */
function turning() {
  let before: Quaternion[] = [];
  return ({ body }: WorldActor) => {
    const now: Quaternion[] = [];
    body.model.traverse((o) => void ((o as { isBone?: boolean }).isBone && !HANGS.test(o.name) && now.push(o.quaternion.clone().normalize())));
    const most = Math.max(0, ...now.map((q, k) => (before[k] ? (q.angleTo(before[k]) * 180) / Math.PI : 0)));
    before = now;
    return most;
  };
}
/** Everybody whom a page draws, without a picture. */
function bodies() {
  const cast = Object.assign(new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings), { footwork: false }),
    actors = new Map<string, WorldActor>();
  return (a: Pose) => {
    let actor = actors.get(a.id);
    if (!actor) {
      actors.set(a.id, (actor = new WorldActor(cast, a, a.id === 'me')));
      new Group().add(actor.body.model);
    }
    return actor;
  };
}

describe('whoever has been struck', () => {
  /** Picture by picture, of a foe who is hit and keeps his pose for so many of them. */
  const turned = (held: number, anim: string, ticks: number) => {
    const actor = bodies()({ ...me, id: 'm1', kind: 'husk' }),
      most = turning();
    return Array.from({ length: 60 }, (_, i) => {
      const hit = i >= 20 && i < 20 + ticks,
        pose = { ...me, id: 'm1', kind: 'husk', anim: hit ? anim : 'idle', until: hit ? 20 + ticks : 0 } as Pose;
      actor.pose(pose, 1 / HZ, i, 0, 0, 0, 3, { still: i >= 20 && i < 20 + held });
      return most(actor);
    });
  };
  it.each([['hurt', 10, 3], ['hurt', 10, 5], ['stagger', 14, 5], ['stagger', 14, 7]])('goes into %s no more suddenly than if he had not kept his pose', (anim, ticks, held) => {
    const plain = turned(0, anim, ticks),
      felt = turned(held, anim, ticks);
    expect(Math.max(...felt.slice(20, 20 + held))).toBeLessThan(0.01);
    expect(Math.max(...felt)).toBeLessThanOrEqual(Math.max(...plain) * 1.05);
    // And he is still seen to flinch.
    expect(Math.max(...felt)).toBeGreaterThan(Math.max(...plain) * 0.6);
  });
});

describe('over any line', () => {
  /** How often the cuts of both are shown and heard, next to how often the region tells of them. */
  const count = (calling: Calling, line: { delay: number; jitter: number }, fps: number, every: number) => {
    const motion = new LocalMotion(),
      body = bodies(),
      n = { region: [0, 0], swings: [0, 0], traces: [0, 0], left: [0, 0] };
    const add = (list: number[], other?: boolean) => list[Number(!!other)]++;
    const feel = new WorldFeel({
      ...{ trace: (e) => add(n.traces, e.remote), hear: (e) => e.heard!.name === 'slash' && add(n.swings, e.remote) },
      ...{ fails() {}, lands: (_, seconds) => expect(seconds).toBeGreaterThanOrEqual(-1 / HZ - 1e-9), stops() {}, shake() {} },
    });
    let stamp = 0;
    const page = {
      receive(link: Link, now: number) {
        clock = stamp = now;
        const self = link.actors.get('me')!;
        motion.receive(link.frame, self, now);
        for (const e of link.frame.events) if (e.type === 'swing') add(n.region, e.remote);
        for (const e of feel.receive(link.frame, self, [...link.actors.values()])) if (e.type === 'swing' && !e.told) add(n.left, e.remote);
      },
      press: (seq: number, data: never, now: number, link: Link) => motion.press(seq, data, now, link.frame, link.actors.get('me')!, link.actors.values()),
      draw(link: Link, dt: number, stick: { x: number; z: number }, now: number) {
        clock = now;
        const self = link.actors.get('me')!,
          local = motion.advance(dt, now, stick, link.frame, self),
          all = [...link.actors.values()],
          tick = link.frame.tick + Math.min(4, Math.max(0, ((now - stamp) * HZ) / 1000));
        for (const a of all) {
          if (a.kind !== 'ronin') continue;
          const pose = a === self ? local : a;
          body(a).pose(pose, dt, tick, 0, 0, 0, 3, { preview: pose !== a, late: feel.follow(pose, pose, 'me', link.frame, tick, all) });
        }
      },
    };
    const stage = new Stage({ ...M, unlock: (hero: never) => unlock(hero, former, 0) } as never, page as never, {
      ...{ callings: [calling, calling], home: { x: 0, z: 40 }, ...line },
      script: (t: number) => ({ x: 0, z: 0, keys: t > 0.5 && t < 11 && t % every < 0.05 ? key.slash : 0 }),
    } as never);
    Object.assign(stage, { now: 1e6 });
    clock = stamp = 1e6;
    for (let i = 0; i < 12 * fps; i++) stage.step(1 / fps);
    stage.close();
    return n;
  };
  it.each([
    ['fist', { delay: 30, jitter: 0 }, 30, 0.25],
    ['fist', { delay: 30, jitter: 50 }, 60, 0.25],
    ['sword', { delay: 30, jitter: 25 }, 20, 0.25],
    ['sword', { delay: 110, jitter: 10 }, 60, 1.4],
    ['seal', { delay: 150, jitter: 10 }, 60, 1.4],
  ] as const)('%s, %o, %d pictures a second: each cut is shown and heard once', { timeout: 60_000 }, (calling, line, fps, every) => {
    vi.spyOn(Math, 'random').mockImplementation(((state) => () => (state = (state * 16807) % 2147483647) / 2147483647)(12345));
    const { region, swings, traces, left } = count(calling, line, fps, every);
    for (const who of [0, 1]) {
      expect(region[who]).toBeGreaterThan(5);
      // Told by the region, if it was first, or shown by the page.
      expect([swings[who] + left[who], traces[who] + left[who]]).toEqual([region[who], region[who]]);
      expect(left[who]).toBeLessThanOrEqual(1);
    }
  });
});

describe('in a match', () => {
  /** Both strike in turn. What the region says, and what the page makes of it. */
  const bout = (calling: Calling, delay: number, arts = false) => {
    const skilled = arts && { arts, numbers: withArts(numbers(calling), calling) },
      spar = new Spar('s', ['me', 'p1'].map((id) => ({ id, name: id, blade: 'slash', auto: false, session: 'of ' + id, calling, falls: true, ...skilled })) as never, 0),
      { z } = spar,
      [mine, theirs] = [...z.people.values()],
      link = new WorldLink(() => {}, () => {}),
      interest = new Interest(),
      motion = new LocalMotion(),
      body = bodies();
    link.take({ op: 'welcome', me: 'me', epoch: 'e', hero: freshHero('An', calling), receipt: '' } as never);
    const n = { region: [0, 0], swings: [0, 0], traces: [0, 0] },
      lands: number[] = [],
      holds: number[] = [];
    let stamp = 0,
      seq = 0,
      ack = 0,
      since = 0;
    const most = turning();
    const feel = new WorldFeel({
      ...{ trace: (e) => n.traces[Number(!!e.remote)]++, hear: (e) => e.heard!.name === 'slash' && n.swings[Number(!!e.remote)]++ },
      ...{ fails: () => expect.fail('Nobody breaks anything off'), lands: (_, seconds) => lands.push(seconds * HZ), stops: () => holds.push(0), shake() {} },
    });
    const up: { at: number; seq: number; keys: number }[] = [],
      down: { at: number; f: Frame }[] = [];
    clock = 1e6;
    for (let i = 0; i < 15 * HZ; i++) {
      clock += 1000 / HZ;
      for (; up[0]?.at <= clock; up.shift()) {
        mine.input = { x: 0, z: 0, keys: up[0].keys | mine.input.keys };
        ack = up[0].seq;
      }
      theirs.input = { x: 0, z: 0, keys: i > 5 * HZ && i % 180 === 30 ? key.slash : 0 };
      if (i === 5) Object.assign(mine, { x: theirs.x - 1.8, z: theirs.z });
      for (const p of [mine, theirs]) Object.assign(p, { lastInput: z.t, hp: p.max });
      spar.step();
      const early = z.t % 4 !== 0;
      if (!early || z.urgent.has('me')) {
        const f = interest.frame(z, mine, ack, true, early, true) as Frame;
        f.duel = spar.view('me') as Frame['duel'];
        for (const e of f.events) if (e.type === 'swing') n.region[Number(!!e.remote)]++;
        down.push({ at: clock + delay, f: structuredClone(f) });
        if (!early) z.events.length = 0;
      }
      for (; down[0]?.at <= clock; down.shift()) {
        link.take(down[0].f as never);
        stamp = clock;
        motion.receive(link.frame!, link.actors.get('me')!, clock);
        feel.receive(link.frame!, link.actors.get('me')!, [...link.actors.values()]);
      }
      const { frame } = link,
        self = link.actors.get('me');
      if (!frame || !self) continue;
      const keys = i > 5 * HZ && i % 180 === 120 ? key.slash : 0;
      if (keys || i % 3 === 0) {
        up.push({ at: clock + delay, seq: ++seq, keys });
        motion.press(seq, { x: 0, z: 0, keys } as never, clock, frame, self, link.actors.values());
      }
      const local = motion.advance(1 / HZ, clock, { x: 0, z: 0 }, frame, self),
        all = [...link.actors.values()],
        tick = frame.tick + Math.min(4, Math.max(0, ((clock - stamp) * HZ) / 1000));
      for (const a of all) {
        const pose = a === self ? local : a,
          actor = body(a);
        actor.pose(pose, 1 / HZ, tick, 0, 0, 0, 1, { preview: pose !== a, still: feel.still(pose, tick), late: feel.follow(pose, pose, 'me', frame, tick, all) });
        if (a !== self) continue;
        // How many pictures in a row are the same as the one of the hit.
        const turn = most(actor);
        if (since < holds.length) turn < 0.05 ? holds[holds.length - 1]++ : (since = holds.length);
      }
    }
    link.dispose();
    return { ...n, lands, holds };
  };
  // With all skills his own page has him wind up at once, before the region has said when he strikes.
  it.each([['sword', 30], ['fist', 30], ['seal', 30], ['sword', 75], ['sword', 30, true], ['fist', 30, true], ['seal', 30, true], ['sword', 75, true]] as const)('%s, %d ms: a blow is swung once, for the time that it is announced for, and held as the table says', { timeout: 60_000 }, (calling, delay, arts?: true) => {
    const { region, swings, traces, lands, holds } = bout(calling, delay, arts);
    expect(region[0]).toBeGreaterThan(2);
    expect(region[1]).toBeGreaterThan(2);
    // Not at the press as well, and not again when the region has struck.
    expect([swings, traces]).toEqual([region, region]);
    expect(Math.min(...lands)).toBeGreaterThanOrEqual(-1 - 1e-9);
    expect(Math.max(...lands)).toBeLessThanOrEqual(4);
    expect(holds).toEqual(region.slice(0, 1).flatMap((times) => Array<number>(times).fill(combos[calling][0].feel!.holds[0])));
  });
});

/** The same fight with the flag and without it, on a page that draws bodies but no picture. */
describe('a recorded fight', () => {
  const fight = async (calling: Calling, on: boolean) => {
    const cast = Object.assign(new WorldCast(assets, new Scene(), { flashes: 'full' } as Settings), { footwork: false }),
      motion = new LocalMotion(),
      actors = new Map<string, WorldActor>(),
      { feel, list } = told();
    let stamp = 0;
    let behind = 0;
    const page = {
      receive(link: Link, now: number) {
        clock = stamp = now;
        motion.receive(link.frame, link.actors.get('me')!, now);
        if (on) feel.receive(link.frame, link.actors.get('me')!, [...link.actors.values()]);
      },
      press: (seq: number, data: never, now: number, link: Link) => motion.press(seq, data, now, link.frame, link.actors.get('me')!, link.actors.values()),
      draw(link: Link, dt: number, stick: { x: number; z: number }, now: number) {
        clock = now;
        const self = link.actors.get('me')!,
          local = motion.advance(dt, now, stick, link.frame, self),
          all = [...link.actors.values()],
          tick = link.frame.tick + Math.min(4, ((now - stamp) * HZ) / 1000);
        // Which form his third cut has is known to his page a little sooner.
        places.push([local.x, local.z, local.anim.replace(/^(slash_3)./, '$1')].join());
        for (const a of all) {
          if (!['ronin', 'husk'].includes(a.kind)) continue;
          let actor = actors.get(a.id);
          if (!actor) {
            actors.set(a.id, (actor = new WorldActor(cast, a, a.id === 'me')));
            new Group().add(actor.body.model);
          }
          const pose = a.id === 'me' ? local : a;
          actor.pose(pose, dt, tick, 0, 0, 0, 3, on ? { still: feel.still(pose, tick), ...(a.kind === 'ronin' && { late: feel.follow(pose, pose, 'me', link.frame, tick, all) }) } : {});
          behind = Math.max(behind, Number(on && feel.still(pose, tick)));
        }
      },
    };
    const places: string[] = [];
    const presses = [slotKeys.q, slotKeys.e, slotKeys.r, slotKeys.f];
    const stage = new Stage({ ...M, unlock: (hero: never) => unlock(hero, former, 0) } as never, page as never, {
      callings: [calling, callings[(callings.indexOf(calling) + 1) % 3]],
      home: { x: 0, z: 40 },
      script: (t: number, i: number) => ({ x: Math.sin(t * 1.3 + i) * 0.5, z: Math.cos(t + i) * 0.5, keys: (t % 2 > 0.4 ? key.slash : 0) | (t % 1.5 < 0.05 ? presses[Math.floor(t / 1.5 + i) % 4] : 0) | (t % 3.1 < 0.03 ? key.dash : 0) }),
      setup: (zone: Zone) => [-1, 0, 1].forEach((x) => Object.assign(zone.spawn('husk', { x, z: 42 }), { hp: 900, max: 900 })),
    } as never);
    // Every fight at the same time of the same clock, or what the page measures is rounded otherwise.
    Object.assign(stage, { now: 1e6 });
    clock = stamp = 1e6;
    const { hero } = (stage as unknown as { people: { hero: Hero }[] }).people[0];
    hero.owned.push('form');
    current(hero).sweep = calling !== 'seal';
    if (on) motion.form = formOf(hero);
    const region: string[] = [];
    let state = 12345;
    vi.spyOn(Math, 'random').mockImplementation(() => (state = (state * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 12 * HZ; i++) {
      stage.step(1 / 60);
      const { people, zone } = stage as unknown as { people: Pose[]; zone: Zone };
      region.push([...people, ...zone.mobs.values()].map((a) => [a.id, a.x, a.z, a.face, a.hp, a.anim, a.until, a.warn].join()).join(';'));
    }
    stage.close();
    return { region, places, list, behind, form: formOf(hero) };
  };
  it.each(callings.map((calling) => [calling]))('%s: comes to the same end to the last tick, and nobody stands elsewhere', { timeout: 120_000 }, async (calling) => {
    const without = await fight(calling, false),
      felt = await fight(calling, true);
    expect(without.list).toEqual([]);
    expect(felt.list.length).toBeGreaterThan(20);
    expect(felt.behind).toBe(1);
    expect(felt.region).toEqual(without.region);
    expect(felt.places).toEqual(without.places);
    // What his page takes his third cut for is what the region makes of it.
    expect(new Set(felt.region.flatMap((r) => r.split(';')[0].match(/slash_3./) ?? []))).toEqual(new Set(['slash_3' + felt.form]));
    expect(new Set(felt.region.map((r) => r.split(';').at(-1)!.split(',')[4])).size).toBeGreaterThan(3);
  });
});
