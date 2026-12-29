/** Falls and staggers: what brings them about, how long they last, and that nobody can be kept on the ground. */
import { afterEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Encounter } from '../../server/world/encounter';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { Versus } from '../../server/world/versus';
import { ENEMIES, PLAYER } from '../../src/game/config';
import { arena, bouts, numbers, terms } from '../../src/world/bouts';
import { callings, craftsmen, type Calling } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { dashIn, downs, frameData, heavies, isDown, lordly, outOf, second, steadied, type Move } from '../../src/world/moves';
import { LocalMotion } from '../../src/world/prediction';
import { HZ, key, neutral, pack, unpack, type Frame, type Input, type Kind, type Pose } from '../../src/world/protocol';
import { camps, distance, offset, places, pt, toward, type Point } from '../../src/world/shore';
import { ringCenter, type Banner } from '../../src/world/versus';
import { expeditions, stageOf, type Dungeon } from '../../src/world/runs';
import { dashFrom, emptyGate, Zone, type Mob } from '../../src/world/zone';
import { fighter } from './arena';
import { dice } from './duels';

/** How long somebody is out of it after a fall, if he does not dash. */
const DOWN = downs.fall.total + downs.get_up.total;
const c = camps[0];

/** Somebody in a camp of the shore, and one foe beside him who strikes only when he is told to. */
function open(
  calling: Calling,
  { falls = true, skills = true, kind = 'warden', at = pt(0, 2) }: { falls?: boolean; skills?: boolean; kind?: Kind; at?: Point } = {},
) {
  const h = fighter(calling);
  h.journey!.features = h.journey!.features.filter((f) => (falls || f !== 'falls') && (skills || f !== 'skills'));
  const z = new Zone('shore', 'downs', true);
  z.mobs.clear();
  z.activeCamps = [0];
  const p = z.join('me', h, pt(c.x, c.z));
  p.auto = false;
  const foe = z.spawn(kind as Mob['kind'], pt(c.x + at.x, c.z + at.z));
  const tick = (keys = 0, x = 0, dz = 0) => {
    p.input = { x, z: dz, keys };
    p.lastInput = z.t;
    if (foe.warn <= z.t) Object.assign(foe, pt(c.x + at.x, c.z + at.z), { next: Infinity, warn: 0 });
    z.step();
    return p.anim;
  };
  /** A blow of this kind lands on the next tick, wherever he is. */
  const blow = (anim: string, keys = 0, x = 0) => {
    Object.assign(foe, pt(p.x + at.x, p.z + at.z), { anim, warn: z.t + 1, radius: 30, target: 'me' });
    foe.face = toward(foe, p);
    return tick(keys, x);
  };
  return { z, p, foe, tick, blow };
}
/** Ticks until his pose is this one. */
function until(anim: string, tick: () => string, most = 400) {
  for (let i = 1; i <= most; i++) if (tick() === anim) return i;
  throw Error('He is never seen in ' + anim);
}

describe('in the open', () => {
  it('has a boss throw him down or shake him with a heavy blow, and with no other', () => {
    for (const calling of callings) {
      const seen = (anim: string, kind: Kind = 'warden') => open(calling, { kind }).blow(anim);
      expect(['field_quake', 'field_sweep', 'cleave_windup'].map((anim) => seen(anim))).toEqual(['fall', 'stagger', 'hurt']);
      // A brute that leads nobody has the same fist, and it only hurts.
      expect(seen('slam_windup', 'brute')).toBe(craftsmen[calling].poise > 22 ? 'hurt' : 'stagger');
      expect(seen('claw_windup', 'husk')).toBe('hurt');
    }
    expect([heavies, lordly].map(Object.keys)).toEqual([['gate', 'field_sweep', 'field_quake'], ['slam_windup', 'cleave_windup']]);
  });

  it('counts the sweep of the gate among them', () => {
    const z = new Zone('shore', 'gate', true),
      p = z.join('me', fighter('sword'), offset(places.gate, 0, 4));
    z.restoreGate({ ...emptyGate(), phase: 'fight', end: 999, breath: 3, hp: 500, max: 500 });
    p.input = neutral();
    while (z.t < 3) z.step();
    expect(p.anim).toBe('stagger');
  });

  it('counts what every guardian of a dungeon does among them, the last one no less than the first', () => {
    const seen = (kind: Dungeon, step: number) => {
      const { zone, enemies } = new Encounter({ id: randomUUID(), seed: 4, v: 1, kind, step, hard: false, members: ['me'], expires: Date.now() + 1e8 }, 0, [], true),
        p = zone.join('me', fighter('sword'), offset(enemies[0], 0, 2)),
        found = new Set<string>();
      p.auto = false;
      while (zone.t < 30 * HZ) {
        // Neither beaten, nor out of posture, nor spared, so that what is seen comes from the blow alone.
        Object.assign(p, { hp: p.max, poise: p.stats.poise, steady: 0 });
        zone.step();
        if (isDown(p.anim) && p.anim !== 'get_up') found.add(p.anim);
      }
      return [...found].sort();
    };
    const all = (['kiln', 'palace'] as const).flatMap((kind) => expeditions[kind].bosses.map((name, step) => [name, stageOf(kind, step), seen(kind, step)]));
    expect(all).toEqual([
      ['Thợ giữ than', 0, ['fall']],
      ['Bóng lò', 1, ['stagger']],
      ['Người đưa đò', 2, ['stagger']],
      ['Đôi hộ đăng', 3, ['fall', 'stagger']],
      ['Chủ chuông', 4, ['stagger']],
    ]);
  });

  it('breaks his posture, which shakes him once, and not again before it has mended', () => {
    const { p, z, blow, tick } = open('sword'),
      { poise } = p;
    let blows = 0;
    while (p.anim !== 'stagger') {
      expect(p.poise).toBeGreaterThan(0);
      blow('cleave_windup');
      blows++;
      if (p.anim !== 'stagger') while (p.immune > z.t) tick();
    }
    expect(blows).toBe(Math.ceil(poise / ENEMIES.warden.damage));
    expect(p.poise).toBe(0);
    while (p.steady > z.t) tick();
    // Hit on without a pause, he has no posture to lose.
    Object.assign(p, { poise: 0, recoverAt: z.t + 10 });
    p.hp = p.max;
    expect(blow('cleave_windup')).toBe('hurt');
  });

  it('changes nothing while it is off', () => {
    for (const anim of ['field_quake', 'field_sweep', 'cleave_windup']) {
      const { p, z, blow, tick } = open('sword', { falls: false });
      p.poise = 1;
      expect(blow(anim)).toBe('hurt');
      expect([p.until - z.t, p.immune - z.t, p.steady]).toEqual([18, 42, 0]);
      // He may walk and dash out of it at once, as ever.
      const at = pt(p.x, p.z);
      tick(0, 1);
      expect(distance(p, at)).toBeGreaterThan(0.1);
      expect(tick(key.dash, 1)).toBe('dash');
    }
  });

  it('lets him lie, get up and stand again in the frames of the table, and hurts him in none of them once he is down', () => {
    const { p, z, foe, blow } = open('fist');
    blow('field_quake');
    const start = z.t,
      { hp } = p,
      at = pt(p.x, p.z);
    expect(p.face).toBeCloseTo(toward(p, foe), 5);
    const poses: string[] = [];
    // Everything but the dash is pressed for as long as nothing of it can wait until he is up, and every tick somebody strikes at him.
    for (let i = 1; i < DOWN; i++) poses.push(blow('field_quake', i < DOWN - second.fist.buffer ? key.slash | key.cast : 0), String(p.hp === hp));
    expect(poses).toEqual(
      Array.from({ length: DOWN - 1 }, (_, i) => [i + 1 < downs.fall.total ? 'fall' : 'get_up', 'true']).flat(),
    );
    expect(pt(p.x, p.z)).toEqual(at);
    expect(z.t - start).toBe(DOWN - 1);
    // On the next one he is up, and can be hurt, but not thrown down.
    expect(blow('field_quake')).toBe('hurt');
    expect(p.hp).toBeLessThan(hp);
  });

  it('lets him stagger for as long as the table says, on the spot and without a dash', () => {
    const { p, z, blow, tick } = open('seal');
    blow('field_sweep');
    const start = z.t,
      at = pt(p.x, p.z);
    for (let i = 1; i < downs.stagger.total; i++) expect(tick(key.dash | key.slash, 1), 'tick ' + i).toBe('stagger');
    expect(pt(p.x, p.z)).toEqual(at);
    expect(tick(key.dash, 1)).toBe('dash');
    expect(z.t - start).toBe(downs.stagger.total);
  });

  it('lets him dash away from frame 24 of getting up, and protects him no longer than that dash', () => {
    const { p, z, blow, tick } = open('sword');
    blow('field_quake');
    const start = z.t;
    until('dash', () => tick(key.dash, 1));
    expect(z.t - start).toBe(downs.fall.total + downs.get_up.out);
    expect(p.immune - z.t).toBe(frameData.sword.dash.immune);
    // Too early by a moment, the press waits for its turn, as it does behind another dash.
    const early = open('sword');
    early.blow('field_quake');
    const lies = early.z.t;
    while (early.z.t - lies < downs.fall.total + downs.get_up.out - 4) early.tick();
    early.tick(key.dash, 1);
    until('dash', () => early.tick());
    expect(early.z.t - lies).toBe(downs.fall.total + downs.get_up.out);
  });

  it('spares him both for three seconds after he stands again', () => {
    for (const [heavy, lasts] of [['field_quake', DOWN], ['field_sweep', downs.stagger.total]] as const) {
      const { p, z, blow, tick } = open('sword');
      blow(heavy);
      const start = z.t;
      while (z.t < start + lasts) tick();
      const seen = new Set<string>();
      while (z.t < start + lasts + steadied.open - 1) {
        p.hp = p.max;
        p.poise = 1;
        seen.add(blow(z.t % 2 ? 'field_quake' : 'field_sweep'));
      }
      expect(seen).toEqual(new Set(['hurt', 'idle']));
      p.immune = 0;
      expect(blow('field_quake')).toBe('fall');
    }
  });

  it('leaves whoever has posture left in the last cut or a rush where he is, as with any blow', () => {
    const rushes = open('fist');
    rushes.tick(key.cast);
    expect(rushes.p.anim).toBe('rush');
    expect(rushes.blow('field_quake')).toBe('rush');
    expect(rushes.p.poise).toBeGreaterThan(0);
    // Without any left, the second blow is lost with it.
    rushes.p.immune = 0;
    rushes.p.poise = 1;
    expect(rushes.blow('field_quake')).toBe('fall');
    expect(rushes.p.palms).toHaveLength(0);
  });

  it('takes a circle from her that is not closed yet, with half of its rest, and leaves one that is', () => {
    const { startup, cooldown } = second.seal;
    // With four slots a skill that is broken off has a rule of its own, and she gets no more back for being thrown down.
    for (const [after, circles, skills] of [[startup - 1, 0, true], [startup, 1, true], [startup - 1, 0, false], [startup, 1, false]] as const) {
      const { p, z, blow, tick } = open('seal', { skills });
      expect(p.skilled).toBe(skills);
      p.hero.presets[0].spread = false;
      tick(key.cast);
      const drawn = z.t,
        rest = p.cast;
      expect(z.rings).toHaveLength(1);
      while (z.t < drawn + after - 1) tick();
      blow('field_quake');
      expect(z.rings.length, 'after ' + after + ', skills ' + skills).toBe(circles);
      expect(rest - p.cast).toBe(circles ? 0 : cooldown / 2);
    }
    // Blades that have left his hand fly on.
    const thrown = open('sword', { at: pt(0, 6) });
    thrown.tick(key.cast);
    expect(thrown.z.flying.length).toBeGreaterThan(0);
    const rest = thrown.p.cast;
    thrown.blow('field_quake');
    expect(thrown.z.flying.length).toBeGreaterThan(0);
    expect(thrown.p.cast).toBe(rest);
  });
});

/** Writes down when somebody was down, and what happened to him meanwhile. */
function watch(p: Fighter) {
  const falls: { from: number; to: number; what: string }[] = [];
  let hurtDown = 0,
    ready = 0,
    ticks = 0,
    seen = p.anim,
    touched = 0;
  return {
    falls,
    look(t: number, struck: boolean) {
      ticks++;
      const down = isDown(p.anim),
        last = falls.at(-1);
      if (down && !isDown(seen)) falls.push({ from: t, to: t, what: p.anim });
      // Shaken again in the same moment in which he had got over it.
      else if (down && seen === 'get_up' && p.anim !== 'get_up') falls.push({ from: t, to: t, what: p.anim });
      if (p.anim === 'fall' && seen !== 'fall') touched = t + downs.fall.touches;
      if (down && last && falls.at(-1) === last) last.to = t;
      if (struck && down && p.anim !== 'stagger' && t >= touched) hurtDown++;
      if (t >= outOf(p)) ready++;
      seen = p.anim;
    },
    /** Nobody is down for longer than one fall takes, nor again within `spared` ticks, nor hurt while he lies there. */
    fair(spared: number, label: string) {
      expect(hurtDown, label).toBe(0);
      for (const [i, { from, to, what }] of falls.entries()) {
        const most = what === 'fall' ? DOWN : downs.stagger.total;
        expect(to - from, label).toBeLessThan(most);
        if (i) expect(from - falls[i - 1].from, label).toBeGreaterThanOrEqual(spared + (falls[i - 1].what === 'fall' ? downs.fall.total + downs.get_up.out : downs.stagger.total));
      }
      return { falls: falls.length, ready: ready / ticks };
    },
  };
}

describe('somebody who tries to keep him down', () => {
  /** More than any boss can do: a blow of any kind on every tick, wherever he runs. */
  const everything = ['field_quake', 'field_sweep', 'slam_windup', 'cleave_windup', 'claw_windup'];

  it('cannot, however many strike at him in the open, whether he only stands there, fights, or gets away', () => {
    for (const calling of callings)
      for (const [does, keys] of [['nothing', 0], ['cuts', key.cast], ['dashes', key.dash]] as const)
        for (const seed of [1, 2, 3]) {
          const { z, p, blow } = open(calling);
          p.auto = does === 'cuts';
          const roll = dice(seed),
            seen = watch(p);
          let cuts = 0;
          const label = [calling, does, seed].join(' ');
          for (let i = 0; i < 60 * HZ; i++) {
            p.hp = p.max;
            z.events.length = 0;
            // Up and down, or he would soon be at home.
            blow(everything[Math.floor(roll() * everything.length)], keys, does === 'dashes' ? (i % 120 < 60 ? 1 : -1) : 0);
            cuts += z.events.filter((e) => e.type === 'swing').length;
            seen.look(z.t, p.hp < p.max);
          }
          const { falls, ready } = seen.fair(steadied.open, label);
          // They do throw him down about as often as they may. It is all they can do.
          expect(falls, label).toBeGreaterThan(9);
          expect(ready, label).toBeGreaterThan(0.7);
          if (p.auto) expect(cuts, label).toBeGreaterThan(40);
        }
  }, 30_000);

  it('cannot either when he waits for the very moment in which the last blow may be repeated', () => {
    for (const calling of callings) {
      const { z, p, blow, tick } = open(calling);
      const seen = watch(p);
      for (let i = 0; i < 60 * HZ; i++) {
        p.hp = p.max;
        // He sees everything the region knows.
        if (z.t + 1 >= p.steady && z.t + 1 >= p.immune) blow('field_quake');
        else if (!isDown(p.anim) && z.t + 1 >= p.immune) blow('cleave_windup');
        else tick();
        seen.look(z.t, p.hp < p.max);
      }
      const { falls, ready } = seen.fair(steadied.open, calling);
      expect(falls).toBeGreaterThan(12);
      expect(ready).toBeGreaterThan(0.75);
    }
  });

  it('loses sight of him: in the time in which nothing throws him down he is out of reach of any boss', () => {
    const { z, p, foe, blow, tick } = open('fist');
    blow('field_quake');
    const start = z.t;
    until('dash', () => tick(key.dash, 0, -1));
    let out = 0;
    while (z.t < start + DOWN + steadied.open && !out) {
      tick(0, 0, -1);
      // The boss comes after him as fast as one can.
      if (distance(foe, p) - ((z.t - start) * 2.6) / HZ > 5) out = z.t - start;
    }
    expect(out).toBeGreaterThan(0);
    expect(out).toBeLessThan(DOWN + steadied.open / 2);
  });
});

/** Moves that throw somebody down in a match are still to come, so for a while those of today do. */
const table = Object.values(frameData).flatMap((moves) => Object.values<Move>(moves)).filter((move) => !move.planned && !move.fells);
const lend = (what: Move['fells']) => table.forEach((move) => (what ? Object.assign(move, { fells: what }) : delete move.fells));
afterEach(() => lend(undefined));

/** A match in which nobody can lose: the first side against the one who is to be kept down. */
function match(who: Calling[], falls = true, room = false) {
  const war = who.length > 2;
  const banner = war ? ({ id: randomUUID(), at: 0, confirmed: true, names: ['A', 'B'], guilds: ['a', 'b'], squads: [['p0', 'p1'], ['p2', 'p3']] } as unknown as Banner) : undefined;
  const r = new Spar('m', who.map((calling, i) => ({ id: 'p' + i, name: '', blade: 'slash', calling, auto: false, session: true, falls, ...(room && { numbers: numbers(calling) }) })), 0, banner, true);
  while (r.z.t < r.begins) r.step();
  const p = who.map((_, i) => r.z.people.get('p' + i)!);
  const tick = (...inputs: Partial<Input>[]) => {
    p.forEach((x, i) => {
      x.input = { ...neutral(), ...inputs[i] };
      x.lastInput = r.z.t;
    });
    r.z.events.length = 0;
    r.step();
  };
  return { r, p, tick };
}
const at = (x: number, z = 0) => pt(ringCenter.x + x, ringCenter.z + z);

describe('in a match', () => {
  it('throws nobody down as long as no move does, and none while it is off', () => {
    expect(Object.values(frameData).flatMap((moves) => Object.entries<Move>(moves)).filter(([, move]) => move.fells).map(([name, { fells, planned }]) => [name, fells, planned])).toEqual([
      ['wheel', 'close', undefined],
      ['myriad', 'last', undefined],
      ['quake', 'all', undefined],
    ]);
    // All of them belong to the open world. Here neither a swordsman nor a fist fighter has any.
    expect(match(['sword', 'fist']).p.map((p) => p.craft)).toEqual([undefined, undefined]);
    lend('all');
    const off = match(['sword', 'fist'], false);
    Object.assign(off.p[0], at(-1));
    Object.assign(off.p[1], at(1));
    for (let i = 0; i < 90; i++) {
      off.tick({ keys: key.slash });
      expect(isDown(off.p[1].anim)).toBe(false);
    }
    expect(off.p[1].hp).toBeLessThan(300);
    expect([off.p[1].poise, off.p[1].stats.poise]).toEqual([30, 30]);
  });

  it('lets a blow through until he touches the ground, and none from there until he stands', () => {
    lend('all');
    const { r, p: [a, b], tick } = match(['sword', 'fist']);
    Object.assign(a, at(-1));
    Object.assign(b, at(1));
    while (b.anim !== 'fall') tick({ keys: key.slash });
    const start = r.z.t;
    expect(b.face).toBeCloseTo(toward(b, a), 5);
    const hits: number[] = [];
    for (let i = 1; i <= DOWN; i++) {
      // A blow that lands now, whatever he was doing.
      Object.assign(a, { warn: r.z.t + 1, anim: 'slash_1', radius: 5, face: toward(a, b) });
      const before = b.hp;
      tick({}, i < DOWN ? { x: 1, keys: key.slash | key.cast } : {});
      if (b.hp < before) hits.push(i);
      if (i < DOWN) expect(b.anim, 'tick ' + i).toBe(i < downs.fall.total ? 'fall' : 'get_up');
    }
    expect(hits).toEqual([...Array.from({ length: downs.fall.touches - 1 }, (_, i) => i + 1), DOWN]);
    expect(distance(b, at(1))).toBe(0);
    expect(b.steady - start).toBe(DOWN + steadied.match);
  });

  it('lets him dash away from frame 24 of getting up, and his page with him', () => {
    lend('all');
    const { r, p: [a, b], tick } = match(['sword', 'seal']);
    Object.assign(a, at(-1));
    Object.assign(b, at(1));
    while (b.anim !== 'fall') tick({ keys: key.slash });
    const start = r.z.t;
    until('dash', () => (tick({}, { keys: key.dash, x: 1 }), b.anim));
    expect(r.z.t - start).toBe(downs.fall.total + downs.get_up.out);
    expect(b.immune - r.z.t).toBe(terms.dash.immune);
  });

  it('takes from him what he was about to do, and gives back half its rest', () => {
    lend('all');
    const { r, p: [a, b], tick } = match(['sword', 'seal']);
    Object.assign(a, at(-1));
    Object.assign(b, at(1));
    tick({ keys: key.slash });
    for (let i = 0; i < 19; i++) tick();
    tick({}, { keys: key.cast });
    const rest = b.cast;
    expect(b.warn).toBeGreaterThan(r.z.t);
    while (b.anim !== 'fall') tick();
    expect([b.warn, rest - b.cast]).toEqual([0, terms.rest / 2]);
    const { hp } = a;
    for (let i = 0; i < 60; i++) tick();
    expect(a.hp).toBe(hp);
  });

  it('breaks the posture of whoever is hit again and again, by what his calling has of it', () => {
    for (const [calling, room] of callings.flatMap((c) => [[c, false], [c, true]] as const)) {
      const { r, p: [a, b], tick } = match(['fist', calling], true, room);
      Object.assign(a, at(-1));
      Object.assign(b, at(1));
      expect(b.poise).toBe(craftsmen[calling].poise);
      let blows = 0;
      while (b.anim !== 'stagger') {
        const { hp } = b;
        tick({ keys: key.slash });
        if (b.hp < hp) blows++;
      }
      expect(blows).toBe(Math.ceil(craftsmen[calling].poise / (room ? arena : bouts).fist.power));
      expect(b.until - r.z.t).toBe(downs.stagger.total);
      expect(b.steady - b.until).toBe(steadied.match);
    }
  });

  /** Who knows every number of the region and only wants to see him on the ground. */
  function hunt(a: Fighter, b: Fighter): Partial<Input> {
    const to = toward(a, b),
      stays = distance(a, b) < 1.6;
    return { keys: key.slash | key.cast | (distance(a, b) > 4 ? key.dash : 0), x: stays ? 0 : Math.sin(to), z: stays ? 0 : Math.cos(to) };
  }
  it('has nobody kept on the ground, by one or by two at once, though every blow throws him down', () => {
    lend('all');
    for (const victim of callings)
      for (const hunters of [['sword'], ['fist'], ['seal'], ['sword', 'fist'], ['seal', 'seal']] as Calling[][])
        for (const flees of [false, true]) {
          const { r, p, tick } = match(hunters.length > 1 ? [...hunters, victim, 'sword'] : [...hunters, victim]);
          const b = p[hunters.length],
            foes = p.slice(0, hunters.length);
          if (hunters.length > 1) Object.assign(r.z.people.get('p3')!, { session: false });
          const seen = watch(b),
            label = [victim, 'against', ...hunters, flees ? 'fleeing' : ''].join(' ');
          let free = 0,
            ticks = 0;
          while (!r.result && !r.aborted && !r.resting && ticks < 100 * HZ) {
            for (const x of p) x.hp = x.max;
            const from = foes.reduce((near, x) => (distance(x, b) < distance(near, b) ? x : near));
            const way = distance(b, r.center) > 5 ? toward(b, r.center) : toward(from, b);
            tick(...foes.map((x) => hunt(x, b)), flees ? { keys: key.dash, x: Math.sin(way), z: Math.cos(way) } : {}, {});
            seen.look(r.z.t, b.hp < b.max);
            ticks++;
            if (!isDown(b.anim)) free++;
          }
          const { falls } = seen.fair(steadied.match, label);
          expect(ticks, label).toBeGreaterThan(30 * HZ);
          if (!flees) expect(falls, label).toBeGreaterThan(3);
          expect(free / ticks, label).toBeGreaterThan(0.8);
        }
  }, 60_000);

  it('does without it from the break on, for all of them, if somebody comes in who does not know it', () => {
    for (const falls of [true, false]) {
      const { r, p: [a, , c], tick } = match(['fist', 'sword', 'sword', 'sword']);
      while (!r.resting) r.step();
      expect(r.relieve({ id: 'e', name: '', blade: 'slash', auto: false, session: true, falls }, 0, 'p1')).toBe(true);
      while (r.resting) r.step();
      let shaken = 0;
      for (let i = 0; i < 12 * HZ; i++) {
        Object.assign(a, offset(r.center, 0, -1));
        Object.assign(c, offset(r.center, 0, 1));
        tick({ keys: key.slash });
        if (c.anim === 'stagger') shaken++;
      }
      expect(c.hp).toBeLessThan(c.max / 2);
      expect(shaken > 0, String(falls)).toBe(falls);
      if (!falls) expect(c.poise).toBe(c.stats.poise);
    }
  });

  it('goes by what the two who meet have open', () => {
    const start = (...falls: boolean[]) => {
      const z = new Zone('lake', 'ring', true);
      const seats = new Map(
        falls.map((on, i) => {
          const h = fighter('sword');
          h.linked = true;
          if (!on) h.journey!.features = h.journey!.features.filter((f) => f !== 'falls');
          const p = z.join('ab'[i], h, ringCenter);
          return ['ab'[i], { p, parked: undefined as Fighter | undefined, interest: new Interest(), frozen: '' }];
        }),
      );
      const vs = new Versus(z, seats, () => {});
      vs.action('a', 'vs:open:slash', []);
      vs.action('b', 'vs:open:crush', []);
      return (seats.get('a')!.p, (vs as unknown as { fights: Set<{ falls: boolean }> }).fights.values().next().value!.falls);
    };
    expect([start(true, true), start(true, false), start(false, false)]).toEqual([true, false, false]);
  });
});

describe('the page of somebody who falls', () => {
  it('shows on the button when he can dash again, however short the rest of the dash itself is', () => {
    for (const heavy of ['field_quake', 'field_sweep']) {
      const { z, p, blow, tick } = open('sword'),
        interest = new Interest();
      const shown = () => {
        const frame = interest.frame(z, p, 0);
        expect(dashIn(frame, unpack(pack(p))), `${p.anim} ${z.t}`).toBe(Math.max(0, dashFrom(p) - z.t));
        return dashIn(frame, unpack(pack(p)));
      };
      expect(shown()).toBe(0);
      blow(heavy);
      expect(shown()).toBe(heavy === 'field_quake' ? downs.fall.total + downs.get_up.out : downs.stagger.total);
      while (shown() > 1) tick();
      // The next press is the first one that is heard.
      expect(tick(key.dash, 1)).toBe('dash');
      while (shown()) tick();
    }
  });

  /** What he does on his page, and what the region and the page make of it, `late` ticks apart either way. */
  function online(late: number, hand: (t: number, self: Pose) => Partial<Input>, seconds = 4) {
    const { z, p, foe } = open('sword'),
      interest = new Interest(),
      page = new LocalMotion();
    page.turnsAtOnce = true;
    p.latency = late;
    const up: [due: number, seq: number, data: Input][] = [],
      down: [due: number, frame: Frame, self: Pose][] = [];
    let seen: [Frame, Pose] | undefined,
      seq = 0,
      ack = 0;
    const rows: { t: number; page: string; region: string; told: string; gap: number; step: number; self: Pose }[] = [];
    for (let t = 0; t < seconds * HZ; t++) {
      const now = 1000 + (t * 1000) / HZ;
      while (down[0]?.[0] <= t) {
        const [, f, self] = down.shift()!;
        seen = [{ ...f, transit: late }, self];
        page.receive(...seen, now);
      }
      const input = { ...neutral(), ...(seen ? hand(t, seen[1]) : {}) };
      const before = { ...page.position };
      let shown = '';
      if (seen) {
        if (input.keys || t % 3 === 0) {
          up.push([t + late, ++seq, input]);
          page.press(seq, input, now, ...seen, [unpack(pack(foe))]);
        }
        shown = page.advance(1 / HZ, now, input, ...seen).anim;
      }
      while (up[0]?.[0] <= t) {
        const [, n, data] = up.shift()!;
        ack = n;
        p.input = { ...data, keys: p.input.keys | data.keys };
        p.lastInput = z.t;
      }
      p.hp = p.max;
      Object.assign(foe, { next: Infinity });
      if (t === 60) Object.assign(foe, { anim: 'field_quake', warn: z.t + 1, radius: 40, target: 'me' });
      z.step();
      if (t % 3 === 0) down.push([t + late, interest.frame(z, p, ack), unpack(pack(p))]);
      rows.push({ t, page: shown, region: p.anim, told: seen?.[1].anim ?? '', gap: distance(page.position, p), step: distance(page.position, before), self: seen?.[1] ?? p });
    }
    return rows;
  }
  const RUN = { x: 0, z: -1 };

  it('shows him fall as soon as it is told, and nothing else until he is up, whatever is pressed', () => {
    for (const late of [2, 6, 9]) {
      const rows = online(late, (t) => ({ ...RUN, keys: t % 2 ? key.slash | key.cast : 0 }));
      const start = rows.findIndex((r) => r.region === 'fall');
      expect(start).toBe(60);
      const told = rows.filter((r) => isDown(r.told));
      // A frame every third tick, so at most two more until it is known.
      expect(told[0].t - start).toBeLessThanOrEqual(late + 3);
      // On the very tick in which he is up he may strike, before he has been told that he is.
      expect(told.filter((r) => r.page !== r.told && !(r.told === 'get_up' && r.t >= r.self.until))).toEqual([]);
      // He lies where the region has him, and does not walk on his own.
      for (const r of told.filter((r) => r.t > told[0].t + 30 && isDown(r.region))) expect(Math.max(r.gap, r.step), `${late} ${r.t}`).toBeLessThan(0.01);
      expect(told.length).toBeGreaterThanOrEqual(DOWN - 3);
    }
  });

  it('dashes off with him in the same frame of his getting up, and is not called back', () => {
    for (const late of [2, 6, 9]) {
      const rows = online(late, (t) => ({ x: 1, z: 0, keys: t > 90 ? key.dash : 0 }), 3.2);
      const away = rows.findIndex((r) => r.t > 62 && r.region === 'dash');
      expect(rows[away].t - 60).toBe(downs.fall.total + downs.get_up.out);
      const shown = rows.find((r) => r.t > 62 + late && r.page === 'dash')!;
      // Not before he may, by the clock of the region.
      expect(shown.t - 60, String(late)).toBeGreaterThanOrEqual(downs.fall.total + downs.get_up.out);
      expect(shown.t - rows[away].t, String(late)).toBeLessThanOrEqual(late + 3);
      // Neither a jump nor a way back: no single picture moves him by more than a dash and what a frame sets right.
      const after = rows.filter((r) => r.t >= 120 && r.t < shown.t + 40);
      expect(Math.max(...after.map((r) => r.step)), String(late)).toBeLessThan((PLAYER.dashSpeed / HZ) * 2.5);
      expect(rows.at(-1)!.gap, String(late)).toBeLessThan(1.3);
    }
  });

  it('has the same rule in a match, where it hears of him in the same way', () => {
    lend('all');
    const { r, p: [a, b], tick } = match(['sword', 'fist']);
    Object.assign(a, at(-1));
    Object.assign(b, at(1));
    const page = new LocalMotion(),
      interest = new Interest();
    while (b.anim !== 'fall') tick({ keys: key.slash });
    const f = { ...interest.frame(r.z, b, 0), duel: r.view('p1') };
    page.receive(f, unpack(pack(b)), 1000);
    page.press(1, { ...neutral(), x: 1, keys: key.dash | key.slash }, 1001, f, unpack(pack(b)), []);
    expect(page.advance(1 / HZ, 1002, pt(1, 0), f, unpack(pack(b))).anim).toBe('fall');
    expect(distance(page.position, b)).toBeLessThan(0.01);
  });
});
