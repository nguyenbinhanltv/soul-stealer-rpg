/** Võ phu in the Tower: his three blows and his four skills, what they gather, open and refuse, his gifts, and a tape of all that. */
import { describe, expect, it } from 'vitest';
import { CALLINGS } from '../src/game/callings';
import { BIOME_ORDER, BLESSING_ORDER, BONDS, CALLING_ORDER, LAST, MAX_BLESSING, OATH_ORDER, SOUL, TICK } from '../src/game/config';
import { interrupt } from '../src/game/enemies/common';
import { fireBolt } from '../src/game/hazards';
import { standFast } from '../src/game/fist';
import { FIST, STAGES } from '../src/game/fistTable';
import { outcomeOf, replay } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { BlessingId, FistSkill, GameEvent, PlayerInput } from '../src/game/types';
import { strikePlayer } from '../src/game/vitals';
import type { World } from '../src/game/world';
import { chain, full, lastsFor, more, out, quake, skills, stages, thunder, ward } from '../src/world/crafts/fist';
import { findViolation, FistBot, IDLE } from './bot';
import { Field, only } from './field';

/** A fight of his in which nothing happens by itself: he does not strike either. */
function ring(...gifts: BlessingId[]): Field {
  const field = new Field();
  field.sim.startRun({ seed: 1, biome: 'spring', calling: 'fist' });
  field.state.wave.timer = Number.MAX_SAFE_INTEGER;
  for (const id of gifts) field.sim.debug.bless(id);
  field.sheathe();
  Object.assign(field.state.player, { x: 0, z: 0, px: 0, pz: 0, facing: 0 });
  field.sim.drainEvents();
  return field;
}
const has = (field: Field) => field.state.fist!;
const frames = (field: Field, count: number, input: Partial<PlayerInput> = {}) => field.run(count * TICK, input);
/** In which frame after the press each stage of a skill is told. */
function told(field: Field, input: Partial<PlayerInput>, skill: FistSkill, count: number): [stage: number, frame: number][] {
  const all: [number, number][] = [];
  for (let frame = 0; frame < count; frame++) for (const { stage } of only(field.tap(frame === 0 ? input : {}), 'act').filter((e) => e.skill === skill)) all.push([stage, frame]);
  return all;
}
/** As much of the world as a blow or a bolt from outside asks for. */
const worldOf = (field: Field, events: GameEvent[] = []) => ({ state: field.state, events, lastId: 9e5 + field.state.projectiles.length }) as unknown as World;
const refusals = (events: readonly GameEvent[]) => only(events, 'refused').map(({ slot, reason }) => `${slot} ${reason}`);

describe('the fist fighter', () => {
  it('has the lengths, the frames and the reaches of the open world', () => {
    const { thunder: blow, ward: arms, out: letGo, quake: ground, chain: links } = FIST;
    const lasts = ({ startup, active, recovery }: { startup: number; active: number; recovery: number }) => startup + active + recovery;
    expect([blow.lasts, [blow.strikes], blow.echo, blow.rests]).toEqual([lasts(skills.thunder), skills.thunder.marks.hits, skills.thunder.echo, skills.thunder.cooldown]);
    expect([blow.reach, blow.half, blow.radius]).toEqual([thunder.reach, thunder.half, thunder.radius]);
    expect([arms.stands, arms.rests, arms.keeps, arms.longest, arms.more, arms.most]).toEqual([skills.ward.startup, skills.ward.cooldown, skills.ward.lasts, skills.ward.holds[1], ward.more, ward.most]);
    expect([letGo.lasts, letGo.lands, letGo.frees, letGo.reach, letGo.half]).toEqual([lasts(skills.ward_out), skills.ward_out.startup, skills.ward_out.cancelFrom, out.reach, out.half]);
    expect([ground.lasts, ground.lands, ground.frees, ground.answers, ground.reach, ground.again]).toEqual([lasts(skills.quake), skills.quake.startup, skills.quake.cancelFrom, skills.quake.echo, quake.reach, quake.again]);
    expect([...ground.beats, ground.answers]).toEqual(skills.quake.after.map(({ at }) => at - skills.quake.startup));
    for (const id of ['chain_thrust', 'chain_push', 'chain_whirl'] as const) expect([links.lasts, links.hits, links.frees]).toEqual([lasts(skills[id]), skills[id].marks.hits, skills[id].cancelFrom]);
    expect([links.window, links.low.arc.range, links.low.arc.halfAngle]).toEqual([chain.window, chain.blow.reach, chain.blow.half]);
    expect(links.ends).toMatchObject({
      chain_thrust: { arc: { range: chain.thrust.reach, halfWidth: chain.thrust.half } },
      chain_push: { arc: { range: chain.push.reach, halfAngle: chain.push.half } },
      chain_whirl: { arc: { range: chain.whirl.reach } },
    });
    expect([FIST.full, FIST.gains.more]).toEqual([full, more]);
    for (const notches of [0, 1, 2, 3]) expect(lastsFor(notches)).toBe(arms.stands + Math.min(arms.longest, arms.keeps + arms.more * notches));
  });

  it('tells how far a skill has come by the numbers of the open world', () => {
    const { ward: arms, ward_out, quake: ground, chain: links } = STAGES;
    expect(stages.ward).toMatchObject(arms);
    expect(stages.ward_out).toMatchObject(ward_out);
    expect([ground.begins, ground.strikes, ground.first, ground.answers, ground.gone]).toEqual([stages.quake.begins, stages.quake.strikes, stages.quake.first, stages.quake.answers, stages.quake.gone]);
    expect(stages.chain_thrust).toEqual(links);
  });

  it('starts with bare hands, and nobody else has any of it', () => {
    const { state } = ring();
    expect(state).toMatchObject({ calling: 'fist', blades: [], fist: { blows: 0, force: 0, ward: null, link: null, quakes: [] } });
    expect(state.player).toMatchObject({ hp: FIST.health, maxHp: FIST.health });
    expect('fist' in new Field().state).toBe(false);
    // And it is gone with the run.
    const sim = createSim();
    sim.startRun({ seed: 1, calling: 'fist' });
    sim.startRun({ seed: 1 });
    expect('fist' in sim.state).toBe(false);
    expect(sim.state.blades.length).toBeGreaterThan(0);
  });

  it('strikes three blows of 22, 22 and 30 frames, which land in the 7th, the 7th and the 10th', () => {
    const field = ring();
    field.tap({ toggleAuto: true });
    field.dummy('gate', 0, 1.6);
    const began: number[] = [], landed: number[] = [];
    let was = '';
    // Heat would quicken him.
    for (let tick = 0; began.length < 4; tick++) {
      field.state.soul.fervor = 0;
      const events = field.tap();
      const { action, combo } = field.state.player;
      if (action === 'slash' && was !== `slash${combo}`) began.push(tick);
      was = action + (action === 'slash' ? combo : '');
      if (only(events, 'hit').length > 0) landed.push(tick);
    }
    expect(began.slice(1).map((tick, i) => tick - began[i])).toEqual([22, 22, 30]);
    expect(landed.slice(0, 3).map((tick, i) => tick - began[i])).toEqual([7, 7, 10]);
  });

  it('ends them straight ahead, all round or from below, by the way he goes', () => {
    const { forms, blows } = CALLINGS.fist;
    expect([forms!.thrust.range, forms!.thrust.halfAngle, forms!.whirl.range]).toEqual([FIST.blow.narrow, 0, FIST.blow.wide]);
    expect(forms!.whirl.halfAngle).toBeGreaterThan(Math.PI);
    expect(Object.values(forms!).filter(({ lifts }) => lifts)).toEqual([forms!.rise]);
    expect(blows.map(({ range }) => range)).toEqual([2.4, 2.4, 2.4]);
  });
});

describe('Thốn Lôi', () => {
  it('goes through everybody in the line in the 12th frame, and it thunders on the first of them 30 later, wherever that one is by then', () => {
    const field = ring();
    const [first, second, aside, later] = [field.dummy('brute', 0, 2), field.dummy('brute', 0, 3.8), field.dummy('brute', 2.6, 2), field.dummy('brute', -5, 2)];
    const struck = () => [first, second, aside, later].map(({ hp, maxHp }) => hp < maxHp);
    expect(told(field, { thrust: true }, 'thunder', 13)).toEqual([[0, 0], [1, 12]]);
    expect(struck()).toEqual([true, true, false, false]);
    expect([field.state.player.x, field.state.player.z]).toEqual([0, 0]);
    expect(has(field)).toMatchObject({ link: { by: 'thunder' }, rolls: [{ foe: first.id, age: 0 }] });
    Object.assign(first, { x: -4, z: 2, px: -4, pz: 2 });
    const { hp } = second;
    expect(told(field, {}, 'thunder', 40)).toEqual([[2, 29]]);
    expect(struck()).toEqual([true, true, false, true]);
    expect(second.hp).toBe(hp);
    expect(has(field).rolls).toEqual([]);
  });

  it('goes for the one he has picked, and for nobody he steers away from', () => {
    const field = ring();
    const near = field.dummy('husk', 0, 2.5), far = field.dummy('husk', 0, -4);
    frames(field, 30, { thrust: true, moveZ: -1 });
    expect([near.hp < near.maxHp, far.hp < far.maxHp]).toEqual([false, true]);
  });

  it('rests for three and a half seconds, and comes down where its line ends if nobody is there', () => {
    const field = ring();
    const events = field.tap({ thrust: true });
    expect(has(field).thunderLeft).toBeCloseTo(FIST.thunder.rests * TICK, 6);
    events.push(...frames(field, 45));
    expect(only(events, 'act').map(({ stage, toX, toZ }) => [stage, toX, toZ])).toEqual([0, 1, 2].map((stage) => [stage, expect.closeTo(0), expect.closeTo(FIST.thunder.reach)]));
    expect(has(field).link).toBeNull();
    frames(field, 150);
    expect(field.state.player.action).not.toBe('thunder');
    expect(only(field.tap({ thrust: true }), 'act')).toHaveLength(0);
    frames(field, 20);
    expect(only(field.tap({ thrust: true }), 'act')).toMatchObject([{ skill: 'thunder', stage: 0 }]);
  });
});

describe('Hộ Thể', () => {
  it('stands from the 8th frame on for two seconds, and is gone by itself', () => {
    const field = ring();
    expect(told(field, { volley: true }, 'ward', 200)).toEqual([[0, 0], [1, FIST.ward.stands], [STAGES.ward.gone, FIST.ward.stands + FIST.ward.keeps]]);
    expect(has(field)).toMatchObject({ ward: null });
    expect(has(field).wardLeft).toBeCloseTo((FIST.ward.rests - 199) * TICK, 5);
  });

  it('goes out with the second press, in the 8th frame of that, and opens Liên Hoàn if it meets somebody', () => {
    const field = ring();
    const foe = field.dummy('brute', 0, 2.4);
    field.tap({ volley: true });
    frames(field, 20);
    expect(told(field, { volley: true }, 'ward_out', 30)).toEqual([[0, 0], [1, FIST.out.lands]]);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(has(field)).toMatchObject({ link: { by: 'ward_out' }, ward: null });
  });

  it('keeps a press that comes too early', () => {
    const field = ring();
    field.tap({ volley: true });
    field.tap({ volley: true });
    expect(field.state.player.action).toBe('ward');
    frames(field, FIST.ward.stands);
    expect(field.state.player.action).toBe('ward_out');
  });

  it('stops what comes from in front of him, and nothing from behind', () => {
    const blow = (dirZ: 1 | -1) => {
      const field = ring();
      field.tap({ volley: true });
      frames(field, 10);
      const events: GameEvent[] = [];
      const felt = strikePlayer(worldOf(field, events), 'husk', 12, 0, dirZ);
      return { field, felt, notches: has(field).ward?.notches };
    };
    // He looks along +z, so whatever goes the other way meets his arms.
    expect(blow(-1)).toMatchObject({ felt: false, notches: 1 });
    const { felt, field, notches } = blow(1);
    expect([felt, notches, field.state.player.action, field.state.player.hp < field.state.player.maxHp]).toEqual([true, undefined, 'hurt', true]);
  });

  it('lets go of three blows by itself, and each makes what goes out stronger', () => {
    const dealt = [0, 1, 2, 3].map((blows) => {
      const field = ring();
      const foe = field.dummy('brute', 0, 2.4);
      field.tap({ volley: true });
      frames(field, 10);
      for (let i = 0; i < blows; i++) {
        strikePlayer(worldOf(field), 'husk', 12, 0, -1);
        if (i < 2) frames(field, FIST.ward.cover + 1);
      }
      expect(has(field).ward).toMatchObject({ notches: blows, over: blows === FIST.ward.most });
      field.tap({ volley: blows < FIST.ward.most });
      expect(field.state.player.action).toBe('ward_out');
      frames(field, 12);
      return foe.maxHp - foe.hp;
    });
    expect(dealt.every((n) => n > 0)).toBe(true);
    expect(dealt[3]).toBeGreaterThan(dealt[0] * 2);
  });

  it('takes a bolt, shakes a lord whose blow it stops, and makes the next blow wait', () => {
    const field = ring();
    field.tap({ volley: true });
    frames(field, 10);
    fireBolt(worldOf(field), { id: 1 }, 'wisp', 0, 1.15, 2, Math.PI, 12, 0.28, 9);
    const events = frames(field, 20);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(has(field).ward?.notches).toBe(1);
    // It gathers wind as well.
    expect(has(field).blows).toBe(FIST.ward.gains);
  });

  it('keeps him from every other skill, and says so', () => {
    const field = ring();
    has(field).blows = FIST.full;
    has(field).link = { by: 'thunder', left: 200 };
    field.tap({ volley: true });
    expect([{ thrust: true }, { wheel: true }, { chain: true }].map((input) => refusals(field.tap(input)))).toEqual([['q held'], ['r held'], ['f held']]);
    expect(field.state.player.action).toBe('ward');
  });
});

describe('Địa Chấn', () => {
  it('waits for a full wind, says so, and takes all of it', () => {
    const field = ring();
    const foe = field.dummy('brute', 0, 2);
    expect(refusals(field.tap({ wheel: true }))).toEqual(['r blows']);
    // The press before is forgotten.
    frames(field, 30);
    has(field).blows = FIST.full;
    expect(told(field, { wheel: true }, 'quake', 140)).toEqual([[0, 0], [1, 24], ...FIST.quake.beats.map((beat, i): [number, number] => [2 + i, 24 + beat]), [6, 24 + FIST.quake.answers]]);
    expect(has(field)).toMatchObject({ blows: 0, quakes: [], link: { by: 'quake' } });
    expect(foe.hp).toBeLessThan(foe.maxHp);
  });

  it('answers where he struck, whether he is still there or not', () => {
    const field = ring();
    has(field).blows = FIST.full;
    field.tap({ wheel: true });
    frames(field, 60);
    const foe = field.dummy('brute', 0, 3);
    field.state.player.x = 12;
    const events = frames(field, 70);
    expect(only(events, 'hit').map(({ enemyId }) => enemyId)).toEqual([foe.id]);
  });

  it('comes from the general as well, before whom he has not stirred', () => {
    const field = ring();
    standFast(worldOf(field, [{ type: 'armyBow', x: 0, z: 0 }]), 0);
    expect(has(field).blows).toBe(FIST.gains.bow);
    standFast(worldOf(field, [{ type: 'armyBow', x: 0, z: 0 }]), 1);
    expect(has(field).blows).toBe(FIST.gains.bow);
  });

  it('is gathered by hits, less by each one that the same blow meets', () => {
    const one = ring(), three = ring();
    one.dummy('husk', 0, 1.6);
    for (const x of [-0.6, 0, 0.6]) three.dummy('husk', x, 1.6);
    for (const field of [one, three]) {
      field.tap({ toggleAuto: true });
      field.until(() => has(field).blows > 0, 2);
    }
    expect(has(one).blows).toBe(FIST.gains.cut);
    expect(has(three).blows).toBeCloseTo(FIST.gains.cut * (1 + 2 * FIST.gains.more), 6);
  });
});

describe('Liên Hoàn', () => {
  it('follows nothing but a hit, and says so', () => {
    const field = ring();
    field.dummy('brute', 0, 2);
    expect(refusals(field.tap({ chain: true }))).toEqual(['f hit']);
    expect(field.state.player.action).toBe('idle');
  });

  it.each([
    ['thunder', 'chain_thrust'],
    ['ward_out', 'chain_push'],
    ['quake', 'chain_whirl'],
  ] as const)('ends after %s with %s, in the 10th, the 18th and the 26th frame', (by, skill) => {
    const field = ring();
    const foe = field.dummy('brute', 0, 2);
    has(field).link = { by, left: 60 };
    expect(told(field, { chain: true }, skill, 45)).toEqual([[0, 0], [1, 10], [2, 18], [3, 26]]);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(has(field).link).toBeNull();
    expect(only(field.tap({ chain: true }), 'refused')).toHaveLength(1);
  });

  it('is open for four seconds', () => {
    const field = ring();
    has(field).link = { by: 'thunder', left: FIST.chain.window };
    frames(field, FIST.chain.window - 1);
    expect(has(field).link).not.toBeNull();
    field.tap();
    expect(has(field).link).toBeNull();
  });

  it('is his last stroke as well: he goes to a lord on his knees, and no other blow of his ends it', () => {
    const field = ring();
    const lord = field.enemy('warden', 0, 7);
    Object.assign(lord, { kneels: 4, maxHp: 5000, hp: 1 });
    field.state.player.x = 0;
    const events = frames(field, 40, { chain: true });
    expect(field.state.player.z).toBeGreaterThan(7 - lord.radius - FIST.chain.gap - 0.1);
    expect(only(events, 'lastStroke')).toHaveLength(1);
    expect(LAST.reach).toBeGreaterThan(7);
  });
});

describe('what others have in their blades', () => {
  it('souls give him: a full gauge makes every blow stronger, and him sturdier', () => {
    const field = ring();
    const { soul } = field.state;
    const before = field.state.player.damageMul;
    soul.gauge = soul.need - 1;
    field.enemy('husk', 0, 1.6).hp = 1;
    field.tap({ toggleAuto: true });
    const events = field.until(() => has(field).force > 0, 6);
    expect(only(events, 'bladeGained')).toHaveLength(0);
    expect(field.state).toMatchObject({ blades: [], player: { maxHp: FIST.health + FIST.force.health } });
    field.until(() => soul.fervor === 0, 60, {});
    field.sheathe();
    field.tap();
    expect(field.state.player.damageMul / before).toBeCloseTo(1 + FIST.force.gains, 1);
    expect(soul.need).toBeGreaterThan(SOUL.baseNeed);
  });

  it('a dash at somebody who reels stays a dash', () => {
    const field = ring();
    const foe = field.dummy('brute', 0, 3);
    interrupt(worldOf(field), foe, 'stagger', 1);
    const events = field.tap({ dash: true, moveZ: 1 });
    expect(only(events, 'issen')).toHaveLength(0);
    expect(only(events, 'dash')).toHaveLength(1);
  });

  it('nothing flies for him, and no gift or bond of his speaks of a blade', () => {
    const { gifts } = CALLINGS.fist;
    expect(gifts).toHaveLength(BLESSING_ORDER.length);
    expect(gifts.filter((id) => !BLESSING_ORDER.includes(id))).toEqual(['aftershock', 'twinforce']);
    for (const id of gifts) if (BLESSING_ORDER.includes(id)) expect(gifts.indexOf(id)).toBe(BLESSING_ORDER.indexOf(id));
    const bonds = Object.entries(BONDS).filter(([, { pair }]) => pair.every((id) => gifts.includes(id)));
    expect(bonds.map(([id]) => id)).toEqual(['storm', 'tide', 'mail', 'upheaval']);
  });
});

describe('his own gifts', () => {
  const quaked = (...gifts: BlessingId[]) => {
    const field = ring(...gifts);
    field.dummy('gate', 0, 2);
    has(field).blows = FIST.full;
    field.tap({ wheel: true });
    return only(frames(field, 260), 'act').filter(({ skill, stage }) => skill === 'quake' && stage === STAGES.quake.answers).length;
  };
  it('make the ground answer more often', () => {
    expect([quaked(), quaked('aftershock'), quaked('aftershock', 'aftershock')]).toEqual([1, 2, 3]);
  });

  it('give Thốn Lôi back at once when it fells somebody', () => {
    const rests = (hp: number, ...gifts: BlessingId[]) => {
      const field = ring(...gifts);
      Object.assign(field.dummy('husk', 0, 3), { hp });
      field.tap({ thrust: true });
      frames(field, 23);
      return has(field).thunderLeft > 0;
    };
    expect([rests(1), rests(1, 'twinforce'), rests(1e6, 'twinforce')]).toEqual([true, false, true]);
  });

  it('break the ground where the thunder comes down when he has both in full bloom, at no cost', () => {
    const palmed = (...gifts: BlessingId[]) => {
      const field = ring(...gifts);
      field.dummy('gate', 0, 3);
      const beside = field.dummy('gate', 3, 3);
      const events = frames(field, 50, { thrust: true });
      return [only(events, 'groundImpact').length, beside.hp < beside.maxHp, has(field).blows];
    };
    expect(palmed('aftershock', 'aftershock', 'twinforce')).toEqual([0, false, 2 * FIST.gains.skill]);
    expect(palmed('aftershock', 'aftershock', 'twinforce', 'twinforce')).toEqual([1, true, 2 * FIST.gains.skill]);
  });
});

describe('every gift and every oath', () => {
  it('hold in all combinations', () => {
    const { gifts } = CALLINGS.fist;
    for (let set = 0; set < 1 << gifts.length; set++) {
      const chosen = gifts.filter((_, i) => set & (1 << i));
      const oath = [undefined, ...OATH_ORDER][set % (OATH_ORDER.length + 1)];
      const sim = createSim();
      sim.startRun({ seed: set, biome: BIOME_ORDER[set % BIOME_ORDER.length], calling: 'fist' });
      sim.debug.gotoWave(6 + (set % 9));
      for (const id of chosen) for (let level = 0; level <= set % MAX_BLESSING; level++) sim.debug.bless(id);
      if (oath) sim.debug.swear(oath);
      const bot = new FistBot(set);
      for (let i = 0; i < 20 / TICK && sim.state.phase === 'playing'; i++) {
        sim.step(bot.decide(sim.state));
        sim.drainEvents();
        const wrong = i % 5 === 0 ? findViolation(sim.state) : null;
        if (wrong) expect.fail(`${chosen.join(' ')} ${oath ?? ''}: ${wrong}`);
      }
    }
    // As many fights as hers in seal.test.ts, and as long on a machine that is busy.
  }, 120_000);
});

describe('a tape of his', () => {
  /** As the page plays it. */
  function play(seed: number, seconds: number) {
    const sim = recorded(createSim());
    sim.startRun({ seed, biome: 'winter', calling: 'fist' });
    const bot = new FistBot(seed);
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
      expect(tape[0]).toBe(128 + CALLING_ORDER.indexOf('fist'));
      expect(outcome.details).toMatchObject({ calling: 'fist', blades: [] });
      expect(replay(tape, seed, 1e9)).toEqual(outcome);
    }
  });
});
