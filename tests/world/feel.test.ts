/** How a blow is felt, with the flag `feel`: what stands in the table of moves, how a pose is kept and made good for, whom a blow
 * meets by the page's own reckoning, and that nothing of it reaches the region. */
import { Group, Scene } from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error A script of its own, which runs in a page as well.
import { gather, modules, Stage } from '../../scripts/verify/world-motion-stage.mjs';
import type { Settings } from '../../src/engine/settings';
import { silent, worldCue } from '../../src/audio/worldCues';
import { lying, WorldActor, WorldCast } from '../../src/render/worldActor';
import { Falls, WorldFeel, type Told } from '../../src/render/worldFeel';
import { shine, Traces } from '../../src/render/worldTraces';
import { Pool } from '../../src/render/vfx/pool';
import { current, freshHero, type Hero } from '../../src/world/build';
import { callings, type Calling } from '../../src/world/callings';
import { aimOf, Blow, feltIn, formOf, heldBy, reaches, within } from '../../src/world/feel';
import { features, unlock } from '../../src/world/journey';
import { combos, downs, frameData, moveOf, type Move } from '../../src/world/moves';
import { blowOf, HZ, key, slotKeys, type Effect, type Frame, type Pose } from '../../src/world/protocol';
import { Zone } from '../../src/world/zone';
import { assetsOf } from '../figures';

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
    unlock(hero, [...features], 0);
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
  it('is heard by what the table says', () => {
    expect(worldCue({ type: 'swing', x: 0, z: 0, heard: { at: 0, name: 'stomp', rate: 0.7, gain: 0.4 } })).toEqual({ sound: 'stomp', rate: 0.7, gain: 0.4 });
    expect(silent({ type: 'swing', x: 0, z: 0, told: 'echo' })).toBe(true);
    expect(silent({ type: 'swing', x: 0, z: 0 })).toBe(false);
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

/** The same fight with the flag and without it, on a page that draws bodies but no picture. */
describe('a recorded fight', () => {
  let assets: Awaited<ReturnType<typeof assetsOf>>, M: Record<string, unknown>;
  beforeAll(async () => {
    vi.stubGlobal('window', new EventTarget());
    assets = await assetsOf('ronin', 'vophu', 'transu', 'husk');
    M = await gather((file: string) => import(/* @vite-ignore */ '../..' + file), modules);
  });
  afterAll(() => void vi.unstubAllGlobals());
  type Link = { frame: Frame; actors: Map<string, Pose> };
  const fight = async (calling: Calling, on: boolean) => {
    const { LocalMotion } = await import('../../src/world/prediction');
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
    const stage = new Stage({ ...M, unlock: (hero: never) => unlock(hero, [...features], 0) } as never, page as never, {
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
