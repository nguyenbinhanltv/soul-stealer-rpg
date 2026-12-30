/** Trận sư in the Tower: her three strokes and her four skills, what her circle meets, pays for and refuses, her gifts, and a tape of all that. */
import { describe, expect, it } from 'vitest';
import { constrain } from '../src/game/arena';
import { CALLINGS } from '../src/game/callings';
import { ARENA, BIOME_ORDER, BLESSING_ORDER, BONDS, CALLING_ORDER, GIANT, LAST, MAX_BLESSING, OATH_ORDER, PLAYER, TICK } from '../src/game/config';
import { isHittable } from '../src/game/enemies/common';
import { SPINE } from '../src/game/enemies/giant';
import { outcomeOf, replay } from '../src/game/replay';
import { landing, standFast } from '../src/game/seal';
import { SEAL, STAGES } from '../src/game/sealTable';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { BlessingId, EnemyKind, GameEvent, PlayerInput, SealSkill } from '../src/game/types';
import { strikePlayer } from '../src/game/vitals';
import type { Enemy, World } from '../src/game/world';
import { array, moves, stroke } from '../src/world/callings';
import { frameData } from '../src/world/moves';
import { full, gain, glide, grand, more, reach, skills, stages, unseal } from '../src/world/crafts/seal';
import { findViolation, IDLE, SealBot } from './bot';
import { Field, only } from './field';

/** A fight of hers in which nothing happens by itself: she does not strike either. */
function ring(...gifts: BlessingId[]): Field {
  const field = new Field();
  field.sim.startRun({ seed: 1, biome: 'spring', calling: 'seal' });
  field.state.wave.timer = Number.MAX_SAFE_INTEGER;
  for (const id of gifts) field.sim.debug.bless(id);
  field.sheathe();
  Object.assign(field.state.player, { x: 0, z: 0, px: 0, pz: 0, facing: 0 });
  field.sim.drainEvents();
  return field;
}
const has = (field: Field) => field.state.seal!;
const frames = (field: Field, count: number, input: Partial<PlayerInput> = {}) => field.run(count * TICK, input);
/** With a circle of hers that has just closed. */
function drawn(...gifts: BlessingId[]): Field {
  const field = ring(...gifts);
  field.tap({ volley: true });
  frames(field, 30);
  expect(has(field).circle).not.toBeNull();
  return field;
}
type Told = [stage: number, frame: number];
/** In which frame after the press each stage of a skill is told. */
function told(field: Field, input: Partial<PlayerInput>, skill: SealSkill, count: number): Told[] {
  const all: Told[] = [];
  for (let frame = 0; frame < count; frame++) for (const { stage } of only(field.tap(frame === 0 ? input : {}), 'act').filter((e) => e.skill === skill)) all.push([stage, frame]);
  return all;
}
/** As much of the world as a blow from outside asks for. */
const worldOf = (field: Field, events: GameEvent[] = []) => ({ state: field.state, events, lastId: 9e5 + field.state.projectiles.length }) as unknown as World;
const refusals = (events: readonly GameEvent[]) => only(events, 'refused').map(({ slot, reason }) => `${slot} ${reason}`);
const struck = (field: Field) => strikePlayer(worldOf(field), 'husk', 12, 0, -1);
const lost = ({ hp, maxHp }: Enemy) => maxHp - hp;
/** Nobody she could stand in. They jostle each other by a hair after she has come out. */
const isClear = ({ state }: Field, { x, z }: { x: number; z: number }) =>
  Math.hypot(x, z) <= ARENA.radius && state.enemies.every((enemy) => enemy.anim === 'death' || Math.hypot(enemy.x - x, enemy.z - z) >= enemy.radius + PLAYER.radius - 0.02);

describe('the master of seals', () => {
  it('has the lengths, the frames and the reaches of the open world', () => {
    const { blow, circle, shift, grand: wide, unseal: burst } = SEAL;
    const lasts = ({ startup, active, recovery }: { startup: number; active: number; recovery: number }) => startup + active + recovery;
    const { slash_1, slash_2, slash_3 } = frameData.seal;
    const cuts = [slash_1, slash_2, slash_3];
    expect([...blow.lasts]).toEqual(cuts.map(lasts));
    expect([...blow.lands]).toEqual(cuts.map(({ startup }) => startup));
    expect([blow.starts, blow.reach, blow.narrow, blow.half, blow.burst]).toEqual([moves.seal.start, moves.seal.reach, moves.seal.thrust, stroke.half, stroke.burst]);
    expect([circle.lasts, circle.closes, circle.every]).toEqual([lasts(skills.inscribe), skills.inscribe.startup, skills.inscribe.echo]);
    // The only one that differs. In the open she may draw a second sooner, where she earned a tenth less than the other two.
    expect([circle.rests, skills.inscribe.cooldown]).toEqual([480, 420]);
    expect(array).toMatchObject({ radius: circle.radius, before: circle.before, ahead: circle.ahead, beats: circle.beats, cracks: circle.cracks });
    expect(circle.looks).toBe(moves.seal.cast);
    expect([shift.lasts, shift.leaves, shift.arrives, shift.frees, shift.rests]).toEqual([lasts(skills.shift), glide.from, glide.to, skills.shift.cancelFrom, skills.shift.cooldown]);
    expect([wide.lasts, wide.strikes, wide.frees, wide.radius, wide.least, wide.beats]).toEqual([lasts(skills.grand), skills.grand.startup, skills.grand.cancelFrom, grand.radius, grand.least, grand.beats]);
    expect([0, ...wide.drums, wide.strikes]).toEqual(skills.grand.marks.sound.map(({ at }) => at));
    expect([burst.lasts, burst.gathers, burst.bursts, burst.frees, burst.power, burst.strokes]).toEqual([lasts(skills.unseal), skills.unseal.marks.sound[0].at, skills.unseal.startup, skills.unseal.cancelFrom, unseal.power, unseal.strokes]);
    expect([SEAL.reach, SEAL.full, SEAL.gains.beat, SEAL.gains.more]).toEqual([reach, full, gain, more]);
    const { inscribe: _, ...rest } = STAGES;
    expect(rest).toEqual(stages);
  });

  it('has nothing of a blade, and nobody else has any of hers', () => {
    const { state } = ring();
    expect(state).toMatchObject({ calling: 'seal', blades: [], seal: { charge: 0, force: 0, circle: null, drawing: null } });
    expect(state.player).toMatchObject({ hp: SEAL.health, maxHp: SEAL.health });
    expect('seal' in new Field().state).toBe(false);
    const sim = createSim();
    sim.startRun({ seed: 1, calling: 'seal' });
    sim.startRun({ seed: 1, calling: 'fist' });
    expect('seal' in sim.state).toBe(false);
  });

  it('writes three strokes of 24, 24 and 31 frames, which land in the 8th, the 8th and the 11th', () => {
    const field = ring();
    field.tap({ toggleAuto: true });
    const foe = field.dummy('gate', 0, 6);
    const began: number[] = [], landed: number[] = [];
    let was = '';
    // Heat would quicken her.
    for (let tick = 0; began.length < 4; tick++) {
      field.state.soul.fervor = 0;
      const events = field.tap();
      const { action, combo } = field.state.player;
      if (action === 'slash' && was !== `slash${combo}`) began.push(tick);
      was = action + (action === 'slash' ? combo : '');
      if (only(events, 'hit').length > 0) landed.push(tick);
    }
    expect(began.slice(1).map((tick, i) => tick - began[i])).toEqual([24, 24, 31]);
    expect(landed.slice(0, 3).map((tick, i) => tick - began[i])).toEqual([8, 8, 11]);
    // She does it from where she stands.
    expect(field.state.player.z).toBeCloseTo(0, 5);
    expect(lost(foe)).toBeGreaterThan(0);
  });

  it('meets the first one in the way, and the third on the way in meets the whole line', () => {
    const met = (combo: number, moveZ = 0) => {
      const field = ring();
      const foes = [3, 4.6, 6.2].map((z) => field.dummy('husk', 0, z));
      field.tap({ toggleAuto: true });
      const landed = () => field.state.player.action === 'slash' && field.state.player.combo === combo && field.state.player.slashLanded;
      let events: GameEvent[] = [];
      for (let i = 0; i < 400 && !landed(); i++) {
        for (const foe of foes) foe.hp = foe.maxHp;
        Object.assign(field.state.player, { x: 0, z: 0, vx: 0, vz: 0 });
        events = field.tap({ moveZ });
      }
      expect(only(events, 'stroke')).toMatchObject([{ combo, count: foes.filter((foe) => lost(foe) > 0).length }]);
      return foes.map((foe) => lost(foe) > 0);
    };
    expect(met(0)).toEqual([true, false, false]);
    expect(met(1)).toEqual([true, false, false]);
    expect(met(2, 1)).toEqual([true, true, true]);
    const { forms } = CALLINGS.seal;
    expect([forms!.thrust.range, forms!.whirl.bursts, forms!.rise.lifts]).toEqual([SEAL.blow.narrow, SEAL.blow.burst, true]);
  });
});

describe('Bày Trận', () => {
  it('closes in the 24th frame and beats eight times, once a second', () => {
    const field = ring();
    const beats = Array.from({ length: 7 }, (_, i): Told => [STAGES.inscribe.beats, 24 + 60 * (i + 1)]);
    expect(told(field, { volley: true }, 'inscribe', 520)).toEqual([[0, 0], [1, 24], ...beats, [STAGES.inscribe.gone, 24 + 480]]);
    expect(has(field).circle).toBeNull();
    // By then she may draw the next one.
    expect(has(field).drawLeft).toBe(0);
  });

  it('lies in front of her for whoever comes, where he stands for whoever stands, and ahead of her for nobody', () => {
    const at = (kind?: EnemyKind, z = 0) => {
      const field = ring();
      if (kind) Object.assign(field.dummy(kind, 0, z), { anim: kind === 'husk' ? 'move' : 'windup', animDuration: 99 });
      const [{ toX, toZ }] = only(field.tap({ volley: true }), 'act');
      return [toX, toZ].map((v) => Math.round(v * 10) / 10);
    };
    expect(at()).toEqual([0, SEAL.circle.ahead]);
    expect(at('husk', 7)).toEqual([0, SEAL.circle.before]);
    expect(at('brute', 7)).toEqual([0, 7]);
    // Out of her sight.
    expect(at('brute', 14)).toEqual([0, SEAL.circle.ahead]);
  });

  it('takes the way that undoes whoever it is for', () => {
    const by = (kind: EnemyKind) => {
      const field = ring();
      field.dummy(kind, 0, 4);
      field.tap({ volley: true });
      return has(field).drawing!.family;
    };
    expect([by('husk'), by('wisp'), by('brute')]).toEqual(['slash', 'pierce', 'crush']);
  });

  it('is one at a time: the first goes when the next one closes', () => {
    const field = drawn();
    const { id } = has(field).circle!;
    has(field).drawLeft = 0;
    field.tap({ volley: true });
    frames(field, 23);
    expect(has(field).circle).toMatchObject({ id });
    const events = field.tap();
    expect(only(events, 'act').map(({ skill, stage }) => [skill, stage])).toEqual([['inscribe', STAGES.inscribe.gone], ['inscribe', STAGES.inscribe.closes]]);
    expect(has(field).circle!.id).not.toBe(id);
  });

  it('is none when a blow or a dash comes in between, and rests half as long', () => {
    for (const stop of [(field: Field) => struck(field), (field: Field) => field.tap({ dash: true, moveX: 1 })]) {
      const field = ring();
      field.tap({ volley: true });
      frames(field, 10);
      stop(field);
      frames(field, 2);
      expect(has(field)).toMatchObject({ circle: null, drawing: null });
      expect(has(field).drawLeft).toBeLessThanOrEqual((SEAL.circle.rests / 2) * TICK);
      expect(has(field).drawLeft).toBeGreaterThan((SEAL.circle.rests / 2 - 5) * TICK);
    }
  });

  it('takes hold of no more than so many at once, lords first', () => {
    const field = ring();
    const lord = field.dummy('warden', 2, 5);
    const crowd = Array.from({ length: 14 }, (_, i) => field.dummy('husk', Math.sin(i) * (0.4 + i * 0.12), 5 + Math.cos(i) * (0.4 + i * 0.12)));
    field.state.player.facing = 0;
    const events: GameEvent[] = [];
    // Whoever she draws it for stands in the middle of them.
    field.tap({ volley: true });
    Object.assign(has(field).drawing!, { x: 0, z: 5 });
    events.push(...frames(field, 25));
    const [closes] = only(events, 'act').filter(({ stage }) => stage === STAGES.inscribe.closes);
    expect(closes.count).toBe(SEAL.circle.most);
    expect(crowd.filter((foe) => lost(foe) > 0)).toHaveLength(SEAL.circle.most - 1);
    expect(lost(lord)).toBeGreaterThan(0);
  });

  it('gathers for Đại Trận with every beat that meets somebody, and with none that does not', () => {
    const field = drawn();
    expect(has(field).charge).toBe(0);
    const one = has(field).circle!;
    field.dummy('gate', one.x, one.z);
    frames(field, 60);
    expect(has(field).charge).toBe(SEAL.gains.beat);
    field.dummy('gate', one.x + 1.5, one.z);
    frames(field, 60);
    expect(has(field).charge).toBeCloseTo(SEAL.gains.beat * (2 + SEAL.gains.more), 6);
  });

  it('breaks a shut gate with every fourth beat only', () => {
    const field = ring();
    const gate = field.dummy('gate', 0, 5);
    const at: number[] = [];
    let was = gate.hp;
    field.tap({ volley: true });
    const { family } = has(field).drawing!;
    for (let beat = 0; beat < 8; beat++) {
      frames(field, beat === 0 ? 24 : 60);
      at.push(was - gate.hp);
      was = gate.hp;
    }
    expect(family).toBe('crush');
    expect(at.every((dealt) => dealt > 0)).toBe(true);
    // The first and the fifth are what undoes it.
    expect(at[4]).toBeGreaterThan(at[3]);
  });
});

describe('Di Trận', () => {
  it('changes places with the circle in the 8th frame, and stands there in the 16th', () => {
    const field = drawn();
    const { x, z } = has(field).circle!;
    const { beat, next, id } = has(field).circle!;
    expect(told(field, { thrust: true }, 'shift', 17)).toEqual([[0, 0], [1, SEAL.shift.leaves], [2, SEAL.shift.arrives]]);
    expect([field.state.player.x, field.state.player.z]).toEqual([expect.closeTo(x, 5), expect.closeTo(z, 5)]);
    // It keeps what is left of it.
    expect(has(field).circle).toMatchObject({ id, x: 0, z: 0, beat });
    expect(has(field).circle!.next).toBe(next - 17);
    expect(has(field).shiftLeft).toBeCloseTo((SEAL.shift.rests - 16) * TICK, 5);
  });

  it('arrives, and strikes there, however little time the circle still has', () => {
    for (let next = 1; next <= 20; next++) {
      const field = drawn('gather', 'gather', 'eye', 'eye');
      const circle = has(field).circle!;
      const { x, z } = circle;
      const there = field.dummy('gate', x + 2, z);
      Object.assign(circle, { beat: SEAL.circle.beats, next });
      expect(told(field, { thrust: true }, 'shift', SEAL.shift.arrives + 1), `${next} ticks`).toEqual([[0, 0], [1, SEAL.shift.leaves], [2, SEAL.shift.arrives]]);
      expect([field.state.player.x, field.state.player.z]).toEqual([expect.closeTo(x, 5), expect.closeTo(z, 5)]);
      expect(lost(there), `${next} ticks`).toBeGreaterThan(0);
      // And then it goes out.
      frames(field, 4);
      expect(has(field).circle, `${next} ticks`).toBeNull();
    }
  });

  it('is where nothing reaches her from the 8th frame on', () => {
    const felt = (frame: number) => {
      const field = drawn();
      field.tap({ thrust: true });
      frames(field, frame);
      return struck(field);
    };
    expect([felt(4), felt(SEAL.shift.leaves), felt(SEAL.shift.arrives)]).toEqual([true, false, false]);
  });

  it('says why it does not come, and costs nothing then', () => {
    const none = ring();
    expect(refusals(none.tap({ thrust: true }))).toEqual(['q circle']);
    const far = drawn();
    far.state.player.z = -SEAL.reach + has(far).circle!.z - 0.5;
    expect(refusals(far.tap({ thrust: true }))).toEqual(['q away']);
    const shut = drawn();
    const { x, z } = has(shut).circle!;
    Object.assign(shut.dummy('brute', x, z), { radius: 5 });
    shut.state.player.z = -4;
    expect(refusals(shut.tap({ thrust: true }))).toEqual(['q shut']);
    for (const field of [none, far, shut]) expect([has(field).shiftLeft, field.state.player.action]).toEqual([0, 'idle']);
  });

  it('never leaves the pond and never ends in anybody, wherever they stand', () => {
    for (let round = 0; round < 60; round++) {
      const field = drawn();
      const turn = round * 2.4;
      const off = (round % 10) * 1.9;
      Object.assign(field.state.player, { x: Math.sin(turn) * off, z: Math.cos(turn) * off });
      constrain(field.state.player, PLAYER.radius);
      const circle = has(field).circle!;
      const away = 3 + (round % 4) * 2.5;
      Object.assign(circle, { x: field.state.player.x + Math.sin(turn * 1.7) * away, z: field.state.player.z + Math.cos(turn * 1.7) * away });
      const spot = { x: circle.x, z: circle.z, vx: 0, vz: 0 };
      constrain(spot, PLAYER.radius);
      Object.assign(circle, { x: spot.x, z: spot.z });
      for (let i = 0; i < 6; i++) field.dummy(i % 2 ? 'brute' : 'husk', circle.x + Math.sin(i + round) * (i * 0.45), circle.z + Math.cos(i + round) * (i * 0.45));
      const events = field.tap({ thrust: true });
      const at = { x: circle.x, z: circle.z };
      if (refusals(events).length > 0) expect(landing(field, at, circle.radius)).toBeNull();
      else {
        frames(field, SEAL.shift.arrives);
        const { player } = field.state;
        expect(isClear(field, player), `round ${round}`).toBe(true);
        expect(Math.hypot(player.x - at.x, player.z - at.z)).toBeLessThanOrEqual(circle.radius + 0.6);
      }
    }
  });

  it.each(['giant', 'dragon'] as const)('works beside a %s, and says so where there is no room', (kind) => {
    const field = ring();
    field.sim.debug.gotoWave(10);
    field.state.enemies.length = 0;
    field.sim.debug.spawn(kind, 0, -8);
    field.until(() => field.state.enemies.some(isHittable), 12);
    let came = 0;
    let shut = 0;
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const out = 2 + (i % 5) * 3;
      const spot = { x: Math.sin(angle) * out, z: Math.cos(angle) * out };
      const at = landing(field, spot, SEAL.circle.radius);
      if (!at) {
        shut++;
        continue;
      }
      came++;
      expect(isClear(field, at)).toBe(true);
      if (kind === 'giant') expect(Math.hypot(at.x - GIANT.home.x, at.z - GIANT.home.z)).toBeGreaterThanOrEqual(SPINE + PLAYER.radius);
    }
    expect(came).toBeGreaterThan(30);
    expect(came + shut).toBe(48);
  });

  it('is broken off when somebody big gets there before her, and rests half as long', () => {
    const field = drawn();
    const { x, z } = has(field).circle!;
    field.tap({ thrust: true });
    frames(field, 4);
    Object.assign(field.dummy('brute', x, z), { radius: 4.5 });
    field.state.player.z = -4;
    expect(refusals(frames(field, 6))).toEqual(['q shut']);
    expect(has(field)).toMatchObject({ way: null, circle: { x, z } });
    expect(has(field).shiftLeft).toBeLessThanOrEqual((SEAL.shift.rests / 2) * TICK);
  });
});

describe('Đại Trận', () => {
  const ready = (...gifts: BlessingId[]) => {
    const field = drawn(...gifts);
    has(field).charge = SEAL.full;
    return field;
  };
  it('takes the whole charge, drums four times and strikes in the 32nd frame', () => {
    const field = ready();
    const foe = field.dummy('brute', 0, has(field).circle!.z + 4.5);
    expect(told(field, { wheel: true }, 'grand', 60)).toEqual([[0, 0], [1, 12], [2, 17], [3, 21], [4, 24], [5, 32]]);
    expect(lost(foe)).toBeGreaterThan(0);
    expect(has(field)).toMatchObject({ circle: { radius: SEAL.grand.radius } });
  });

  it('says what it lacks', () => {
    expect(refusals(ring().tap({ wheel: true }))).toEqual(['r circle']);
    expect(refusals(drawn().tap({ wheel: true }))).toEqual(['r beats']);
    const far = ready();
    far.state.player.z = -SEAL.reach;
    expect(refusals(far.tap({ wheel: true }))).toEqual(['r away']);
  });

  it('leaves the circle as it was when somebody breaks it off, and half the charge', () => {
    const field = ready();
    field.tap({ wheel: true });
    frames(field, 20);
    expect(struck(field)).toBe(true);
    frames(field, 3);
    expect(has(field)).toMatchObject({ charge: SEAL.full / 2, circle: { radius: SEAL.circle.radius } });
  });

  it('leaves two beats at least, which are worth more and charge nothing', () => {
    const field = ready();
    const circle = has(field).circle!;
    const foe = field.dummy('gate', circle.x, circle.z);
    circle.beat = SEAL.circle.beats;
    circle.next = 20;
    field.tap({ wheel: true });
    frames(field, 32);
    expect(SEAL.circle.beats - has(field).circle!.beat).toBe(SEAL.grand.least);
    const was = foe.hp;
    const events = frames(field, 185);
    expect(only(events, 'act').filter(({ skill, stage }) => skill === 'inscribe' && stage === STAGES.inscribe.beats)).toHaveLength(2);
    expect(foe.hp).toBeLessThan(was);
    expect(has(field)).toMatchObject({ charge: 0, circle: null });
  });

  it('comes from the general as well, before whom she has not stirred', () => {
    const field = ring();
    standFast(worldOf(field, [{ type: 'armyBow', x: 0, z: 0 }]), 0);
    expect(has(field).charge).toBe(SEAL.gains.bow);
  });
});

describe('Khai Trận', () => {
  it('bursts in the 14th frame with everything that is left, and the circle is gone', () => {
    const dealt = (beats: number) => {
      const field = drawn();
      const circle = has(field).circle!;
      const foe = field.dummy('brute', circle.x, circle.z);
      Object.assign(circle, { beat: beats, next: 60 });
      expect(told(field, { chain: true }, 'unseal', 40)).toEqual([[0, 0], [1, 6], [2, 14]]);
      expect(has(field).circle).toBeNull();
      return lost(foe);
    };
    const [many, few] = [dealt(1), dealt(7)];
    expect(few).toBeGreaterThan(0);
    expect(many).toBeGreaterThan(few * 3);
  });

  it('leaves the circle alone if she is broken off before', () => {
    const field = drawn();
    field.tap({ chain: true });
    frames(field, 10);
    struck(field);
    frames(field, 10);
    expect(has(field).circle).not.toBeNull();
  });

  it('says what it lacks', () => {
    expect(refusals(ring().tap({ chain: true }))).toEqual(['f circle']);
    const far = drawn();
    far.state.player.z = -SEAL.reach;
    expect(refusals(far.tap({ chain: true }))).toEqual(['f away']);
  });

  it('is her last stroke as well: a whole circle opens under a lord on his knees', () => {
    const field = ring();
    const lord = field.enemy('warden', 0, 7);
    Object.assign(lord, { kneels: 4, maxHp: 5000, hp: 1 });
    const events = frames(field, 40, { chain: true });
    expect(only(events, 'lastStroke')).toHaveLength(1);
    expect(field.state.player.z).toBeCloseTo(0, 5);
    expect(LAST.reach).toBeGreaterThan(7);
  });
});

describe('a circle and what comes together with it', () => {
  it('goes out when its last beat falls into a skill that ends without it', () => {
    for (const [input, break_] of [
      [{ thrust: true }, 4],
      [{ wheel: true }, 20],
      [{ chain: true }, 8],
    ] as const) {
      const field = drawn();
      const circle = has(field).circle!;
      has(field).charge = SEAL.full;
      Object.assign(circle, { beat: SEAL.circle.beats - 1, next: 2 });
      field.tap(input);
      frames(field, break_);
      // Its last beat is over and it waits for her, who is broken off.
      circle.next = 1;
      struck(field);
      frames(field, 62);
      expect(has(field).circle, Object.keys(input)[0]).toBeNull();
    }
  });

  it('goes with her when she falls, and nothing of a skill stays on her', () => {
    const field = drawn();
    has(field).charge = SEAL.full;
    field.tap({ wheel: true });
    frames(field, 5);
    field.state.player.hp = 1;
    strikePlayer(worldOf(field), 'husk', 1e4, 0, -1);
    frames(field, 5);
    expect(has(field)).toMatchObject({ circle: null, drawing: null, way: null, charge: 0 });
  });

  it('goes on where it was when a run is taken up again, down to the tick', () => {
    const sim = createSim();
    sim.startRun({ seed: 5, biome: 'summer', calling: 'seal' });
    const bot = new SealBot(5);
    const step = (input: PlayerInput) => {
      sim.step(input);
      sim.drainEvents();
      return JSON.stringify([sim.state.seal, sim.state.player.x, sim.state.enemies.map(({ hp }) => hp)]);
    };
    // In the middle of a circle that beats.
    for (let i = 0; i < 60 * 60 && !(i > 60 * 20 && sim.state.seal!.circle?.beat === 3 && sim.state.seal!.circle.next === 31); i++) step(bot.decide(sim.state));
    expect(sim.state.seal!.circle).toMatchObject({ beat: 3, next: 31 });
    const back = sim.capture();
    const inputs = Array.from({ length: 600 }, (_, i): PlayerInput => ({ ...IDLE, moveX: Math.sin(i / 40), moveZ: Math.cos(i / 40), volley: i % 97 === 0, thrust: i % 151 === 60, chain: i % 211 === 0 }));
    const once = inputs.map(step);
    back();
    expect(inputs.map(step)).toEqual(once);
  });
});

describe('what others have in their blades', () => {
  it('souls give her: a full gauge makes every beat stronger, and her sturdier', () => {
    const field = ring();
    const { soul } = field.state;
    const before = field.state.player.damageMul;
    soul.gauge = soul.need - 1;
    field.enemy('husk', 0, 3).hp = 1;
    field.tap({ toggleAuto: true });
    const events = field.until(() => has(field).force > 0, 6);
    expect(only(events, 'bladeGained')).toHaveLength(0);
    expect(field.state).toMatchObject({ blades: [], player: { maxHp: SEAL.health + SEAL.force.health } });
    field.until(() => soul.fervor === 0, 60, {});
    field.sheathe();
    field.tap();
    expect(field.state.player.damageMul / before).toBeCloseTo(1 + SEAL.force.gains, 1);
  });

  it('nothing flies for her, and no gift or bond of hers speaks of a blade', () => {
    const { gifts } = CALLINGS.seal;
    expect(gifts).toHaveLength(BLESSING_ORDER.length);
    expect(gifts.filter((id) => !BLESSING_ORDER.includes(id))).toEqual(['gather', 'eye']);
    for (const id of gifts) if (BLESSING_ORDER.includes(id)) expect(gifts.indexOf(id)).toBe(BLESSING_ORDER.indexOf(id));
    const bonds = Object.entries(BONDS).filter(([, { pair }]) => pair.every((id) => gifts.includes(id)));
    expect(bonds.map(([id]) => id)).toEqual(['storm', 'tide', 'mail', 'crossing']);
  });
});

describe('her own gifts', () => {
  it('draw those in her circle to the middle, and no more of them than it strikes', () => {
    const drawnIn = (...gifts: BlessingId[]) => {
      const field = drawn(...gifts);
      const { x, z } = has(field).circle!;
      const foe = Object.assign(field.dummy('husk', x + 2.4, z), { maxHp: 1e6 });
      frames(field, 70);
      return Math.hypot(foe.x - x, foe.z - z);
    };
    expect(drawnIn('gather')).toBeLessThan(drawnIn() - 0.3);
  });

  it('make her faster and harder to hurt within it, and only there', () => {
    const hurt = (inside: boolean, ...gifts: BlessingId[]) => {
      const field = drawn(...gifts);
      if (inside) Object.assign(field.state.player, { x: has(field).circle!.x, z: has(field).circle!.z });
      const { hp } = field.state.player;
      struck(field);
      return hp - field.state.player.hp;
    };
    expect(hurt(true, 'eye')).toBeLessThan(hurt(true));
    expect(hurt(false, 'eye')).toBe(hurt(false));
  });

  it('let Di Trận strike at both ends when she has both in full bloom, at no cost', () => {
    const crossed = (...gifts: BlessingId[]) => {
      const field = drawn(...gifts);
      const { x, z, beat } = has(field).circle!;
      const here = field.dummy('gate', 2, 0), there = field.dummy('gate', x + 2, z);
      field.tap({ thrust: true });
      frames(field, SEAL.shift.arrives);
      return [lost(here) > 0, lost(there) > 0, has(field).circle!.beat - beat, has(field).charge];
    };
    expect(crossed('gather', 'gather', 'eye')).toEqual([false, false, 0, 0]);
    expect(crossed('gather', 'gather', 'eye', 'eye')).toEqual([true, true, 0, 0]);
  });
});

describe('every gift and every oath', () => {
  it('hold in all combinations', () => {
    const { gifts } = CALLINGS.seal;
    for (let set = 0; set < 1 << gifts.length; set++) {
      const chosen = gifts.filter((_, i) => set & (1 << i));
      const oath = [undefined, ...OATH_ORDER][set % (OATH_ORDER.length + 1)];
      const sim = createSim();
      sim.startRun({ seed: set, biome: BIOME_ORDER[set % BIOME_ORDER.length], calling: 'seal' });
      sim.debug.gotoWave(6 + (set % 9));
      for (const id of chosen) for (let level = 0; level <= set % MAX_BLESSING; level++) sim.debug.bless(id);
      if (oath) sim.debug.swear(oath);
      const bot = new SealBot(set);
      for (let i = 0; i < 20 / TICK && sim.state.phase === 'playing'; i++) {
        sim.step(bot.decide(sim.state));
        sim.drainEvents();
        const wrong = i % 5 === 0 ? findViolation(sim.state) : null;
        if (wrong) expect.fail(`${chosen.join(' ')} ${oath ?? ''}: ${wrong}`);
      }
    }
    // 256 fights: on a machine that is busy they take longer than the usual five seconds.
  }, 120_000);
});

describe('a tape of hers', () => {
  /** As the page plays it. */
  function play(seed: number, seconds: number) {
    const sim = recorded(createSim());
    sim.startRun({ seed, biome: 'winter', calling: 'seal' });
    const bot = new SealBot(seed);
    for (let i = 0; i < seconds / TICK && sim.state.phase === 'playing'; i++) {
      sim.step(bot.decide(sim.state));
      sim.drainEvents();
    }
    for (let i = 0; i < 3; i++) sim.step(IDLE);
    return { outcome: outcomeOf(sim.state), tape: sim.takeTape()! };
  }

  it('says whose it is, and comes to the same again', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { outcome, tape } = play(seed, 90);
      expect(tape[0]).toBe(128 + CALLING_ORDER.indexOf('seal'));
      expect(outcome.details).toMatchObject({ calling: 'seal', blades: [] });
      expect(replay(tape, seed, 1e9)).toEqual(outcome);
    }
  });
});
