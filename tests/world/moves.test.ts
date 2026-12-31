import { Color, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Spar } from '../../server/world/spar';
import { cueFor } from '../../src/audio/cues';
import { SOUNDS } from '../../src/audio/sounds';
import { silent, worldCue } from '../../src/audio/worldCues';
import { ISSEN, MYRIAD, PLAYER, SLASH, WHEEL } from '../../src/game/config';
import type { GameEvent } from '../../src/game/types';
import { SWINGS } from '../../src/render/vfx/swings';
import { WorldFists } from '../../src/render/worldFists';
import type { WorldKit } from '../../src/render/worldKit';
import { WorldSeals } from '../../src/render/worldSeals';
import { callings, type Calling } from '../../src/world/callings';
import { tables } from '../../src/world/crafts/craft';
import { combos, downs, frameData, moveOf, notice, outOf, second, steadied, warning, type Cut, type Live, type Move } from '../../src/world/moves';
import { HZ, key, neutral, slotKeys, type Effect } from '../../src/world/protocol';
import { offset, pt } from '../../src/world/shore';
import { SLOTS } from '../../src/slots';
import { dice } from './duels';
import { field, fighter } from './arena';

const table = callings.flatMap((calling) =>
  Object.entries<Move>(frameData[calling]).map(([pose, move]) => ({ calling, pose, move, name: calling + ' ' + pose })),
);
const live = table.filter(({ move }) => !move.planned),
  planned = table.filter(({ move }) => move.planned);
const frames = (seconds: number) => Math.round(seconds * HZ);

it('has the numbers of the plan for every move', () => {
  const row = ({ startup, active, recovery, total, cancelFrom, cooldown }: Move) => [startup, active, recovery, total, cancelFrom, cooldown];
  const rows = (c: Calling) => Object.fromEntries(table.filter((x) => x.calling === c).map(({ pose, move }) => [pose, row(move)]));
  const dash = [0, 12, 0, 12, null, 51];
  const cuts = (short: number[], long: number[]) => ({ slash_1: short, slash_2: short, slash_3: long, slash_3n: long, slash_3w: long });
  expect(rows('sword')).toEqual({
    ...cuts([8, 0, 16, 24, 0, 0], [11, 0, 20, 31, 0, 0]),
    dash,
    cast: [0, 0, 18, 18, 0, 210],
    thrust: [10, 5, 16, 31, 18, 330],
    wheel: [0, 420, 0, 420, null, 0],
    myriad: [207, 0, 36, 243, null, 0],
    issen: [22, 0, 9, 31, 26, 0],
    moon: [16, 0, 12, 28, 0, 330],
    moon_shut: [12, 0, 8, 20, 0, 0],
  });
  expect(rows('fist')).toEqual({
    ...cuts([7, 0, 15, 22, 0, 0], [10, 0, 20, 30, 0, 0]),
    dash,
    rush: [12, 10, 8, 30, 0, 210],
    thunder: [12, 0, 12, 24, 0, 210],
    ward: [8, 0, 16, 24, 12, 600],
    ward_hold: [0, 240, 0, 240, null, 0],
    ward_hit: [0, 0, 14, 14, 0, 0],
    ward_out: [8, 0, 16, 24, 12, 0],
    quake: [24, 4, 26, 54, 40, 0],
    chain_thrust: [10, 16, 14, 40, 30, 0],
    chain_push: [10, 16, 14, 40, 30, 0],
    chain_whirl: [10, 16, 14, 40, 30, 0],
  });
  expect(rows('seal')).toEqual({
    ...cuts([8, 0, 16, 24, 0, 0], [11, 0, 20, 31, 0, 0]),
    dash,
    inscribe: [24, 0, 6, 30, 0, 420],
    shift: [8, 8, 12, 28, 18, 360],
    star: [18, 0, 12, 30, 0, 360],
    grand: [32, 6, 22, 60, 46, 0],
    unseal: [14, 4, 16, 34, 22, 0],
  });
});

it('has the numbers of the plan for falls, staggers and moves that are broken off', () => {
  expect(downs).toEqual({ fall: { total: 32, touches: 18 }, get_up: { total: 40, out: 24 }, stagger: { total: 36, out: 36 } });
  expect(steadied).toEqual({ open: 180, match: 360 });
  expect(table.flatMap(({ name, move }) => (move.sure === undefined ? [] : [name + ' ' + move.sure]))).toEqual(['sword thrust 8', 'sword myriad 45', 'sword issen 4']);
  for (const { name, move } of table) {
    if (move.sure !== undefined) expect(move.sure, name).toBeLessThan(move.startup);
    if (move.fells) expect(move.marks.hits.length, name).toBeGreaterThan(0);
  }
  // From which tick on he can dash out of it, by what is sent of him.
  const out = (anim: string, until: number) => outOf({ anim, until });
  expect([out('fall', 132), out('get_up', 172), out('stagger', 136), out('hurt', 118), out('idle', 0)]).toEqual([156, 156, 136, 0, 0]);
  // And out of a skill, all of which began on 100. A hand on the wheel holds nobody.
  expect([out('thrust', 131), out('issen', 131), out('myriad', 343), out('wheel', 541), out('cast', 118), out('slash_1', 124)]).toEqual([118, 126, 343, 0, 0, 0]);
});

it('keeps every window and every mark inside its move', () => {
  const longest = (c: Calling) => Math.max(...live.filter((x) => x.calling === c).map(({ move }) => move.total));
  for (const { calling, name, move } of table) {
    const { startup, active, recovery, total, cancelFrom, buffer, cooldown, echo = 0, after, holds, lasts, marks } = move;
    const { hits, trail = [0, 0], sparks = [], sound = [], shake } = marks;
    expect(startup + active + recovery, name).toBe(total);
    for (const n of [startup, active, recovery, buffer, cooldown, cancelFrom ?? 0, ...hits, ...trail, ...sparks, ...sound.map((s) => s.at)])
      expect(Number.isInteger(n) && n >= 0, name + ' ' + n).toBe(true);
    // A press may wait for the move under way, but never for longer than one lasts.
    expect(buffer, name).toBeLessThanOrEqual(longest(calling));
    for (const n of [cancelFrom ?? 0, ...hits, ...trail, ...sparks, ...sound.map((s) => s.at)]) expect(n, name).toBeLessThanOrEqual(total);
    if (shake) expect(shake.at + shake.seconds * HZ, name).toBeLessThanOrEqual(total);
    expect(trail[0], name).toBeLessThanOrEqual(trail[1]);
    if (holds) expect(holds[0], name).toBeLessThan(holds[1]);
    if (lasts) expect(lasts > holds![0] && lasts < holds![1], name).toBe(true);
    // What is heard once he is free again leads up to the second blow and ends with it.
    if (after) {
      expect(after[0].at, name).toBeGreaterThan(total);
      expect(after.map((s) => s.at), name).toEqual(after.map((s) => s.at).sort((a, b) => a - b));
      expect(after.at(-1)!.at, name).toBe(startup + echo);
    }
    if (!hits.length) continue;
    expect(hits, name).toContain(startup);
    expect(Math.max(...hits), name).toBeLessThanOrEqual(startup + active);
  }
});

it('agrees with the tower wherever both mean the same move', () => {
  const { sword, seal } = frameData;
  for (const cuts of [combos.sword, combos.seal]) {
    expect(cuts.map((c) => c.seconds)).toEqual(SLASH.duration);
    expect(cuts.map((c) => c.lands)).toEqual([SLASH.hitAt, SLASH.hitAt, SLASH.hitAt]);
  }
  expect(sword.slash_1.marks.trail).not.toEqual(seal.slash_1.marks.trail);
  // The light of a blade keeps pace with the steel: whole frames in which it is on its way.
  expect(combos.sword.map((c) => c.marks.trail)).toEqual(
    SWINGS.map(({ start, travel }, i) => [Math.round(start * SLASH.duration[i] * HZ), Math.floor((start + travel) * SLASH.duration[i] * HZ)]),
  );
  for (const c of callings) {
    const { total, immune, cooldown } = frameData[c].dash;
    expect([total, immune, cooldown].map((n) => n / HZ)).toEqual([PLAYER.dashDuration, PLAYER.dashInvuln, PLAYER.dashCooldown]);
  }
  expect([sword.issen.startup, sword.issen.total]).toEqual([ISSEN.lands, ISSEN.lasts].map(frames));
  expect([sword.myriad.startup, sword.myriad.total]).toEqual([MYRIAD.falls, MYRIAD.ends].map(frames));
  expect(sword.myriad.marks.hits).toEqual([69, 81, 93, 105, 117, 129, 141, 153, 207]);
  expect(sword.wheel.holds).toEqual([WHEEL.shortest, WHEEL.longest].map(frames));

  const cue = (event: object) => {
    const { sound, rate } = cueFor(event as GameEvent)!;
    return { name: sound, rate };
  };
  expect(sword.thrust.marks.sound[1]).toMatchObject(cue({ type: 'slash', combo: 2, form: 'thrust' }));
  expect(sword.wheel.marks.sound[0]).toMatchObject({ name: cue({ type: 'wheelForm' }).name });
  expect(sword.issen.marks.sound).toMatchObject([cue({ type: 'issen' }), cue({ type: 'issenLand' })]);
  expect(sword.myriad.marks.sound).toMatchObject(['myriad', 'myriadRise', 'myriadGather', 'myriadFall'].map((type) => cue({ type })));
});

it('shows every blow for 40 ticks or more in a match, and nothing that does no harm', () => {
  for (const { name, move } of table) expect(warning(move), name).toBe(move.marks.hits.length ? Math.max(40, move.startup) : 0);
  expect(notice).toBe(40);
  for (const c of callings) expect([warning(combos[c][0]), warning(second[c]), warning(frameData[c].dash)]).toEqual([40, 40, 0]);
  expect(warning({ ...frameData.fist.quake, startup: 55 })).toBe(55);
  // Whoever changes places with a circle does nobody harm.
  expect(['shift', 'grand', 'unseal'].map((pose) => warning(moveOf({ calling: 'seal', anim: pose })!))).toEqual([0, 40, 40]);
  // The ward itself does nobody harm. Letting go of it does.
  expect([warning(frameData.fist.ward), warning(frameData.fist.ward_out)]).toEqual([0, 40]);
});

it('has a sound for every planned move', () => {
  expect(planned.filter(({ move }) => !move.marks.sound).map((x) => x.name)).toEqual([]);
});

it('hears both blows of a rush, and a fist where his own hands land', () => {
  const blow: Effect = { type: 'palm', x: 0, z: 0, by: 'fist' },
    [, first, second] = frameData.fist.rush.marks.sound;
  expect([worldCue(blow).sound, worldCue({ ...blow, chained: true }).sound]).toEqual([first.name, second.name]);
  // Two of the same kind, or two that close together, would be one: that is how the second was lost.
  expect(first.name).not.toBe(second.name);
  for (const { name } of [first, second]) expect(SOUNDS[name].rest).toBeLessThan((second.at - first.at) / HZ);
  const hit: Effect = { type: 'hit', x: 0, z: 0, amount: 3 };
  expect(callings.map((c) => worldCue(hit, false, c).sound)).toEqual(['cut', 'fist', 'cut']);
  expect([worldCue({ ...hit, hurt: true }, false, 'fist').sound, worldCue({ ...hit, remote: true }, false, 'fist').sound]).toEqual(['hurt', 'cut']);
  // In a match a hit belongs to the one who takes it, so it says itself what struck him: nobody's fists cut there.
  for (const calling of callings)
    for (const press of [key.slash, key.cast]) {
      const r = new Spar('m', [calling, 'seal'].map((c, i) => ({ id: 'ab'[i], name: '', blade: 'slash', calling: c as Calling, auto: false, session: true })), 0);
      while (r.z.t < r.begins) r.step();
      const [p, foe] = ['a', 'b'].map((id) => r.z.people.get(id)!),
        hits = (who: typeof p) => r.z.effectsFor(who).filter((e) => e.type === 'hit').map((e) => worldCue(e, false, who.calling).sound);
      Object.assign(foe, offset(p, p.face, 2.2));
      for (let i = 0; i < 90 && foe.hp === foe.max; i++) {
        r.z.events.length = 0;
        for (const x of [p, foe]) Object.assign(x, { input: { ...neutral(), keys: x === p && !i ? press : 0 }, lastInput: r.z.t });
        r.step();
      }
      expect([hits(p), hits(foe)], calling).toEqual([[calling === 'fist' ? 'fist' : 'cut'], ['hurt']]);
    }
  // And the region says which one it is.
  const { p, z, mobs, tick } = field(fighter('fist'), ['brute', 0, 2]),
    said: (boolean | undefined)[] = [];
  Object.assign(mobs[0], { hp: 9999, max: 9999 });
  for (let i = 0; i < frameData.fist.rush.total; i++) {
    tick(i ? 0 : key.cast);
    said.push(...z.events.splice(0).filter((e) => e.type === 'palm').map((e) => e.chained));
  }
  expect([said, p.palms]).toEqual([[undefined, true], []]);
});

it('never hands out a move that is only planned', () => {
  // Nothing is left on paper. The next one that is stays out of the game until it is built.
  expect(planned.map((x) => x.name)).toEqual([]);
  for (const { calling, pose } of planned) expect(moveOf({ calling, anim: pose })).toBeUndefined();
  for (const { calling, pose, move } of live) expect(moveOf({ calling, anim: pose })).toBe(move);
  for (const { planned } of Object.values(combos).flat().concat(Object.values(second) as Cut[])) expect(planned).toBeUndefined();
  expect(moveOf({ anim: 'cast' })).toBe(second.sword);
  for (const calling of callings)
    expect(['slash_3', 'slash_3n', 'slash_3w'].map((anim) => moveOf({ calling, anim })?.clip)).toEqual(['slash_3', 'thrust', 'whirl']);
  expect(moveOf({ calling: 'fist', anim: 'idle' })).toBeUndefined();
  // @ts-expect-error A planned move does not fit where one is used.
  const wrong: Live = { ...frameData.seal.grand, planned: true };
  expect(wrong).toHaveProperty('planned');
});

/** Whatever is pressed, on open ground and in a match, in every form a cut can take. */
it('is never seen in a planned move, however it is played', () => {
  const seen = Object.fromEntries(callings.map((c) => [c, new Set<string>()])) as Record<Calling, Set<string>>;
  for (const c of callings) {
    // At last with the Q that keeps his feet where they are.
    for (const [seed, [sweep, still]] of ([[false], [true], [undefined], [false, true]] as [boolean?, boolean?][]).entries()) {
      const roll = dice(seed + 1),
        h = fighter(c, undefined, sweep !== undefined, true, sweep || still, still);
      h.presets[0].sweep = !!sweep;
      const { z, p, mobs, tick } = field(h, ['brute', 0, 2], ['husk', 1, 3]);
      // The great sword would take either of them at once.
      for (const m of mobs) m.max = 9999;
      for (let i = 0; i < 1500; i++) {
        for (const m of mobs) m.hp = m.max;
        p.hp = p.max;
        // Every other time he has all there is for the great skills of a swordsman and of a master of seals, and has just hit with
        // one of a fist fighter's.
        const rich = p.craft && i % 700 > 350,
          keys = Math.floor(roll() * 256);
        if (rich) {
          const by = (['rush', 'ward_out', 'quake'] as const)[i % 3];
          Object.assign(p.craft!, { heat: 100, blows: 100, charge: 100, intent: i > 900 ? 100 : 0, link: { by, until: z.t + 9, family: 'slash' } });
        }
        // Of several slots at once only the first one counts, so then they come one by one.
        tick((rich ? slotKeys[SLOTS[keys % 4]] : keys) * +(roll() < 0.2), roll() - 0.5, roll() - 0.5);
        seen[c].add(p.anim);
        if (p.craft?.wheel) seen[c].add('wheel');
        if (p.craft?.shut) seen[c].add('moon_shut');
        // Nobody strikes here, so what a blow does to it belongs to fistSkills.test.ts.
        if (p.craft?.ward) for (const pose of ['ward_hold', 'ward_hit']) seen[c].add(pose);
      }
      // Somebody whose stance is broken stands there too seldom to be met by chance.
      p.auto = false;
      for (let i = 0; i < 800; i++) tick();
      Object.assign(p, offset(mobs[0], 0, 2));
      z.stances.wear(mobs[0], Infinity, false, z.t);
      tick(slotKeys.f);
      seen[c].add(p.anim);
    }
    const r = new Spar('m', ['a', 'b'].map((id) => ({ id, name: id, blade: 'slash', calling: c, auto: false, session: true })), 0),
      roll = dice(9);
    const [p, foe] = ['a', 'b'].map((id) => r.z.people.get(id)!);
    for (let i = 0; i < 2500; i++) {
      Object.assign(foe, offset(p, p.face, 2.2), { hp: foe.max, input: neutral(), lastInput: r.z.t });
      Object.assign(p, r.center, { lastInput: r.z.t, input: { ...neutral(), keys: Math.floor(roll() * 8) * +(roll() < 0.1) } });
      r.step();
      seen[c].add(p.anim);
    }
    expect(r.result).toBeUndefined();
  }
  for (const { calling, pose, name } of planned) expect(seen[calling].has(pose), name).toBe(false);
  // And everything that can be used has been, or the first half would not say much.
  for (const { calling, pose, name } of live) expect(seen[calling].has(pose), name).toBe(true);
});

/** What the zone does when a move is used, against what the table says about it. */
it('is played as it is written: sounds, the push of the view and the first frame a dash can end it', () => {
  const start = (c: Calling, pose: string) => {
    const { button, needs, stays } = moveOf({ calling: c, anim: pose })!,
      f = field(fighter(c, undefined, false, true, true, stays), ['brute', 0, 2]);
    Object.assign(f.mobs[0], { hp: 9999, max: 9999 });
    // All that a skill needs.
    Object.assign(f.p.craft!, { intent: 100, blows: 100, charge: 100, link: { by: { chain_push: 'ward_out', chain_whirl: 'quake' }[pose] ?? 'rush', until: Infinity, family: 'slash' } });
    f.z.stances.wear(f.mobs[0], Infinity, false, f.z.t);
    // A circle that lies there and keeps still.
    if (needs === 'circle') {
      f.tick(slotKeys.e);
      for (let i = 0; i < frameData.seal.inscribe.total; i++) f.tick();
      f.z.rings[0].next = Infinity;
    }
    // It has to stand before he can let go of it.
    if (pose === 'ward_out') {
      f.tick(slotKeys.e);
      for (let i = 0; i < frameData.fist.ward.total; i++) f.tick();
    }
    const combo = Number(pose[6]);
    if (pose.startsWith('slash')) Object.assign(f.p, { combo: combo - 1, comboUntil: Infinity });
    return { ...f, press: () => f.tick(pose === 'dash' ? key.dash : combo ? key.slash : slotKeys[button!]) };
  };
  for (const { calling, pose, name, move } of live) {
    // A cut in another shape is the same one, and a wheel is seen in his hand alone: sword.test.ts. Nobody asks for how he stands
    // behind a ward: fistSkills.test.ts.
    if (pose === 'slash_3n' || pose === 'slash_3w' || move.aloft || pose === 'ward_hold' || pose === 'ward_hit') continue;
    const { z, p, tick, press } = start(calling, pose);
    const heard: string[] = [];
    let pushed: number | undefined;
    z.events.length = 0;
    press();
    expect([p.anim, p.until - z.t], name).toEqual([pose, move.total]);
    for (let i = 0; i <= move.total; i++) {
      if (i) tick();
      const told = z.effectsFor(p, undefined, new Map());
      z.events.length = 0;
      for (const e of told) {
        // worldView.ts pushes the view on the event of the third cut and of the second blow of a rush, and worldSword.ts,
        // worldFists.ts and worldSealSkills.ts on that stage of a skill. What a second burst does is no part of the move.
        if ((e.type === 'swing' && e.amount === 3) || (e.type === 'palm' && e.chained) || (e.type === 'act' && tables[calling].felt(e.skill!, e.amount!))) pushed = i;
        // A flying blade is heard again when it lands, whenever that is.
        if (e.type !== 'hit' && e.type !== 'fade' && !silent(e)) heard.push(i + ' ' + worldCue(e).sound + ' ' + worldCue(e).rate);
      }
    }
    expect(move.marks.shake?.at, name).toBe(pushed);
    expect([...new Set(heard)], name).toEqual(move.marks.sound!.map((s) => s.at + ' ' + s.name + ' ' + (s.rate ?? 1)));
    if (move.cancelFrom === null) continue;
    for (let i = 1; i < move.total; i++) {
      const other = start(calling, pose);
      other.press();
      for (let k = 1; k < i; k++) other.tick();
      other.tick(key.dash);
      expect(other.p.anim === 'dash', name + ' ' + i).toBe(i >= move.cancelFrom);
    }
  }
});

type Draws = [at: number, on: 'strike' | 'rush' | 'palm' | 'place' | 'pulse', e?: Partial<Effect>];
/** From when to when a comet is in the air, and when sparks fly, while a fist or a brush draws all of this. */
function drawn(calling: 'fist' | 'seal', draws: Draws[]) {
  const lit: number[] = [],
    sparks: number[] = [];
  let at = 0;
  const thing = () => ({ at: new Vector3(), to: new Vector3(), tint: new Color() });
  const lights = {
    add(kind: string, born: number, life: number) {
      if (kind === 'comet') lit.push(born * HZ, (born + life) * HZ);
      return thing();
    },
  };
  const kit = { arcs: { add: thing }, lights, sparks: { burst: () => sparks.push(at) }, marks: { add: thing }, dangers: { add: thing } };
  const hands = new { fist: WorldFists, seal: WorldSeals }[calling](kit as unknown as WorldKit, { flash: 1 });
  for (const [frame, on, e] of draws) {
    at = frame;
    const event: Effect = { type: 'swing', x: 0, z: 0, to: pt(0, 3), family: 'crush', ...e };
    (hands as unknown as Record<typeof on, (e: Effect, now: number, share: number) => void>)[on](event, at / HZ, 1);
  }
  // A comet may be gone in the middle of a frame. The last whole one counts.
  return { trail: [Math.round(Math.min(...lit)), Math.floor(Math.max(...lit) + 1e-6)], sparks: [...new Set(sparks)] };
}
it('says when the light and the sparks of a blow are in the air', () => {
  const told = ({ marks: { trail, sparks } }: Move) => ({ trail, sparks });
  for (const c of ['fist', 'seal'] as const)
    combos[c].forEach((cut, i) => expect(drawn(c, [[cut.startup, 'strike', { amount: i + 1 }]]), c + ' ' + i).toEqual(told(cut)));
  const { rush } = frameData.fist,
    { inscribe } = frameData.seal;
  expect(drawn('fist', [[0, 'rush'], ...rush.marks.hits.map((at): Draws => [at, 'palm'])])).toEqual(told(rush));
  expect(drawn('seal', [[0, 'place'], [inscribe.startup, 'pulse', { chained: true, amount: 7 }]])).toEqual(told(inscribe));
});
