/** Vạn Cốt: a giant who never leaves his place, what he lays down in front of the ronin's sword, and the prison he has the ground build. */
import { describe, expect, it } from 'vitest';
import { strikeEnemy } from '../src/game/combat';
import { ARENA, ENEMIES, GIANT, GUARD, ISSEN, LAST, OBSTACLES, PLAYER, TICK } from '../src/game/config';
import { isAtGap, pin, sweepsBy, type GiantMind } from '../src/game/enemies/giant';
import { covers } from '../src/game/hazards';
import { pondLord } from '../src/game/workshops/route';
import type { AttackId, CageState, GameEvent } from '../src/game/types';
import type { Enemy, World } from '../src/game/world';
import { Finale } from '../src/render/finale';
import { Bot, findViolation } from './bot';
import { Field, only } from './field';

const { home, cage: CAGE, parts, sweep: SWEEP } = GIANT;
const CHOICES = ['palm', 'dig', 'sweep', 'clap', 'gnaw', 'spit'] as const;

interface Meeting {
  field: Field;
  giant: Enemy;
  mind: GiantMind;
}

/** Before him, for as long as nobody strikes. */
function meet(x = 0, z = -2, seed = 3): Meeting {
  const field = new Field({ seed });
  field.sheathe();
  const giant = field.enemy('giant', 0, 0);
  const { mind } = giant;
  if (mind?.who !== 'giant') expect.fail('he has the mind of somebody else');
  mind.rest = 1e9;
  Object.assign(field.state.player, { x, z, facing: Math.PI });
  return { field, giant, mind };
}

/** Lets him choose until he does the one thing asked for. */
function provoke({ field, giant, mind }: Meeting, attack: AttackId): GameEvent[] {
  for (let i = 0; i < 80; i++) {
    if (attack === 'art') Object.assign(mind, { phase: 2, artRest: 0 });
    else mind.waited = CHOICES.map((choice) => (choice === attack ? 4 : 0));
    mind.rest = 0;
    const events = field.tap();
    if (giant.anim === 'windup' && giant.attack === attack) return events;
  }
  expect.fail(`he does not ${attack}`);
}

const worldOf = ({ field }: Meeting) => ({ state: field.state, events: [], rng: { next: () => 0.5 } }) as unknown as World;
const shown = ({ field }: Meeting) => field.state.giant!;
const cut = (meeting: Meeting) => {
  const before = meeting.giant.hp;
  expect(strikeEnemy(worldOf(meeting), meeting.giant, { damage: 100, dirX: 0, dirZ: -1, push: 0, stagger: 0, poise: 0, crit: false, source: 'katana' })).toBe(true);
  return before - meeting.giant.hp;
};

describe('Vạn Cốt', () => {
  it('rises in his own place, whatever the seed has thought of, and takes the head of the wave', () => {
    const seed = [1, 2, 3, 4, 5, 6].find((candidate) => pondLord(candidate, 15) === 'giant')!;
    const field = new Field({ waves: true, seed });
    field.sim.debug.gotoWave(15);
    const [giant] = field.state.enemies;
    expect(giant).toMatchObject({ kind: 'giant', ...home });
    expect(field.state.boss?.name).toBe(GIANT.name);
    expect(field.state.giant).toMatchObject({ enemyId: giant.id, part: 'breast', cage: null });
    field.sim.debug.hurtBoss(1);
    field.run(5);
    expect(field.state.enemies.some(({ kind }) => kind === 'giant')).toBe(false);
    expect(field.state.giant).toBeNull();
    expect(field.state.telegraphs).toHaveLength(0);
  });

  it('never leaves it, however he is pushed, and nobody gets through his spine', () => {
    const { field, giant } = meet(0, home.z + 4);
    Object.assign(giant, { pushX: 30, pushZ: 20 });
    field.run(2, { moveZ: -1 });
    expect(giant).toMatchObject(home);
    expect(Math.hypot(field.state.player.x - home.x, field.state.player.z - home.z)).toBeGreaterThan(1.2);
  });

  it('has ribs that take half of every blow, and nothing of the kind before his hand or his head', () => {
    const plain = (() => {
      const field = new Field();
      const husk = field.dummy('husk', 0, 5);
      const before = husk.hp;
      strikeEnemy({ state: field.state, events: [], rng: { next: () => 0.5 } } as never, husk, { damage: 100, dirX: 0, dirZ: 1, push: 0, stagger: 0, poise: 0, crit: false, source: 'katana' });
      return before - husk.hp;
    })();
    const breast = meet();
    expect(cut(breast)).toBeCloseTo(plain * GIANT.through, 5);
    for (const attack of ['palm', 'dig', 'clap', 'gnaw'] as const) {
      const meeting = meet(0, -5);
      provoke(meeting, attack);
      meeting.field.until(() => meeting.giant.anim === 'attack');
      expect(shown(meeting).part).not.toBe('breast');
      expect(cut(meeting), attack).toBeCloseTo(plain, 5);
    }
  });

  it('strikes only where he has painted, long enough before, and lies open there afterwards', () => {
    for (const [attack, part] of [['palm', 'hand'], ['dig', 'hand'], ['clap', 'palms'], ['gnaw', 'head']] as const) {
      for (const leaves of [false, true]) {
        const meeting = meet(1.2, -5);
        const { field, giant } = meeting;
        const { player } = field.state;
        provoke(meeting, attack);
        const { duration } = giant.warning!;
        expect(duration, attack).toBeGreaterThan(0.85);
        field.until(() => giant.animTime > giant.animDuration - 0.15);
        const [mark] = field.state.telegraphs;
        expect(covers(worldOf(meeting), mark), attack).toBe(true);
        if (leaves) Object.assign(player, { x: 9, z: 9 });
        const events = field.until(() => giant.anim === 'recover');
        expect(only(events, 'playerHit'), attack).toHaveLength(leaves ? 0 : 1);
        const { x, z } = shown(meeting);
        expect(giant).toMatchObject({ x, z, y: 0, ...parts[part] });
        expect(giant.animDuration, attack).toBeGreaterThan(1.3);
        expect(cut(meeting), attack).toBeGreaterThan(100);
        field.until(() => giant.anim === 'idle');
        // The hand is drawn back over everybody's head.
        field.tap();
        expect(giant.y).toBeGreaterThan(2.5);
        field.until(() => shown(meeting).part === 'breast', 1);
        expect(giant).toMatchObject({ ...home, y: 0 });
      }
    }
  });

  it('sends a ring over the water where his hand comes down', () => {
    const meeting = meet();
    provoke(meeting, 'palm');
    meeting.field.until(() => meeting.giant.anim === 'attack');
    const { x, z } = shown(meeting);
    expect(meeting.field.state.shockwaves).toMatchObject([{ x, z, hostile: true }]);
  });

  it('claps across the way of whoever stands before him, so that a step to or fro is enough', () => {
    const meeting = meet(4, -5);
    const { field, giant } = meeting;
    provoke(meeting, 'clap');
    field.until(() => giant.animTime > giant.animDuration * 0.9);
    const { player, telegraphs: [strip] } = field.state;
    const way = Math.atan2(player.x - home.x, player.z - home.z);
    expect(Math.abs(Math.cos(strip.facing - way))).toBeLessThan(0.01);
    expect(covers(worldOf(meeting), strip)).toBe(true);
    player.x += Math.sin(way) * 2;
    player.z += Math.cos(way) * 2;
    expect(covers(worldOf(meeting), strip)).toBe(false);
  });
});

describe('his arm', () => {
  /** Seconds after it has set off at which it strikes the ronin, or null. */
  function strikesAt(x: number, z: number, from: 1 | -1): number | null {
    const meeting = meet(0, -3);
    const { field, giant, mind } = meeting;
    provoke(meeting, 'sweep');
    Object.assign(field.state.player, { x, z });
    mind.from = from;
    shown(meeting).bearing = from * SWEEP.halfAngle;
    field.until(() => giant.anim === 'attack');
    const foretold = sweepsBy(worldOf(meeting), giant);
    for (let t = 0; giant.anim === 'attack'; t += TICK) {
      if (only(field.tap(), 'playerHit').length === 0) continue;
      // Whoever raises his sword to it has to know when it comes.
      expect(Math.abs(t - foretold)).toBeLessThan(0.05);
      return t;
    }
    return null;
  }

  it('comes round like the hand of a clock, and strikes the one side before the other', () => {
    const near = strikesAt(4.5, -3, 1)!;
    const middle = strikesAt(0, -3, 1)!;
    const far = strikesAt(-4.5, -3, 1)!;
    expect(near).toBeLessThan(middle);
    expect(middle).toBeLessThan(far);
    expect(strikesAt(4.5, -3, -1)!).toBeCloseTo(far, 1);
    expect(strikesAt(0, 2.8, 1)).toBeNull();
  });

  it('is gone through in a dash', () => {
    const meeting = meet(0, -3);
    const { field, giant } = meeting;
    provoke(meeting, 'sweep');
    field.until(() => giant.anim === 'attack');
    field.until(() => sweepsBy(worldOf(meeting), giant) < 0.06);
    const events = [...field.tap({ dash: true, moveX: meeting.mind.from }), ...field.run(0.4)];
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(only(events, 'dodge')).toHaveLength(1);
  });

  it('is stopped by a sword that is raised in time, and lies where it was stopped', () => {
    const meeting = meet(0, -3);
    const { field, giant } = meeting;
    provoke(meeting, 'sweep');
    field.until(() => giant.anim === 'attack');
    field.until(() => sweepsBy(worldOf(meeting), giant) < 0.09);
    const events = [...field.tap({ slash: true }), ...field.run(0.2)];
    expect(only(events, 'parry')).toHaveLength(1);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(giant.anim).not.toBe('attack');
    expect(shown(meeting).part).toBe('hand');
    expect(field.state.telegraphs).toHaveLength(0);
    expect(Math.hypot(giant.x - field.state.player.x, giant.z - field.state.player.z)).toBeLessThan(2.5);
  });
});

describe('burning skulls', () => {
  it('come one after the other, and a cut sends them back', () => {
    const meeting = meet(0, 1);
    const { field, giant } = meeting;
    provoke(meeting, 'spit');
    const events = field.until(() => giant.anim === 'recover');
    expect(only(events, 'shoot').map(({ kind }) => kind)).toEqual(['skull', 'skull', 'skull']);
    const again = meet(0, 1);
    provoke(again, 'spit');
    again.field.until(() => again.field.state.projectiles.some(({ x, z }) => Math.hypot(x, z - 1) < 3), 6);
    expect(only([...again.field.tap({ slash: true }), ...again.field.run(0.25)], 'boltTurned').length).toBeGreaterThan(0);
  });
});

describe('Bạch Cốt Lao', () => {
  /** The first cage stands, and he is in the middle of it. */
  function caught(x: number, z: number, seed = 3): Meeting & { cage: CageState } {
    const meeting = meet(x, z, seed);
    provoke(meeting, 'art');
    meeting.field.until(() => shown(meeting).cage !== null);
    return { ...meeting, cage: shown(meeting).cage! };
  }

  it('closes on whoever stays, and lets go of whoever runs for the gap at once', () => {
    for (let seed = 1; seed <= 24; seed++) {
      const angle = (seed / 24) * Math.PI * 2;
      const away = (seed % 5) * 3.2;
      const place = { x: Math.sin(angle) * away, z: Math.cos(angle) * away };
      // Not where he would be put aside: in a lantern, or in the giant's own bones.
      if (Math.hypot(place.x - home.x, place.z - home.z) < 3 || OBSTACLES.some((stone) => Math.hypot(stone.x - place.x, stone.z - place.z) < stone.radius + PLAYER.radius)) continue;
      const stays = caught(place.x, place.z, seed);
      expect(only(stays.field.until(() => shown(stays).cage?.id !== stays.cage.id, 3), 'playerHit')).toHaveLength(1);
      const runs = caught(place.x, place.z, seed);
      const { gap, id } = runs.cage;
      // Half a second goes by before he has seen where to.
      const events = runs.field.run(0.5);
      events.push(...runs.field.until(() => shown(runs).cage?.id !== id, 3, { moveX: Math.sin(gap), moveZ: Math.cos(gap) }));
      expect(only(events, 'playerHit'), `seed ${seed}`).toHaveLength(0);
      expect(only(events, 'cageShut')).toMatchObject([{ caught: false }]);
    }
  });

  it('has a gap that leads somewhere, wherever he is caught', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const angle = seed * 2.39996;
      const away = Math.sqrt(seed / 60) * (ARENA.radius - 1);
      const { cage } = caught(Math.sin(angle) * away, Math.cos(angle) * away, seed);
      const out = { x: cage.x + Math.sin(cage.gap) * (cage.radius + 1), z: cage.z + Math.cos(cage.gap) * (cage.radius + 1) };
      expect(Math.hypot(out.x, out.z)).toBeLessThan(ARENA.radius);
      for (const stone of OBSTACLES) expect(Math.hypot(out.x - stone.x, out.z - stone.z)).toBeGreaterThan(stone.radius + PLAYER.radius);
    }
  });

  it('holds him back everywhere else, but a dash slips between the ribs', () => {
    const { field, cage } = caught(0, 2);
    const { player } = field.state;
    const away = cage.gap + Math.PI;
    const push = { moveX: Math.sin(away), moveZ: Math.cos(away) };
    field.run(CAGE.closes - 0.25, push);
    expect(Math.hypot(player.x - cage.x, player.z - cage.z)).toBeLessThan(cage.radius - PLAYER.radius);
    expect(isAtGap(cage, Math.atan2(player.x - cage.x, player.z - cage.z))).toBe(false);
    field.tap({ ...push, dash: true });
    field.run(0.2, push);
    expect(Math.hypot(player.x - cage.x, player.z - cage.z)).toBeGreaterThan(cage.radius);
  });

  it('is raised three times, and then he lies there with his chin on the stone', () => {
    const meeting = meet();
    const { field, giant } = meeting;
    field.sim.debug.setInvulnerable(true);
    provoke(meeting, 'art');
    const events = field.until(() => giant.anim === 'recover');
    expect(only(events, 'cageRise')).toHaveLength(CAGE.count);
    expect(only(events, 'cageShut')).toHaveLength(CAGE.count);
    expect(field.state.telegraphs).toHaveLength(0);
    expect(shown(meeting)).toMatchObject({ part: 'head', cage: null });
    expect(giant.z).toBe(GIANT.bows.z);
    expect(giant.animDuration).toBeGreaterThan(1.5);
  });

  it('falls over if he loses his balance', () => {
    const meeting = caught(0, 2);
    const { field, giant } = meeting;
    Object.assign(giant, { anim: 'stagger', animTime: 0, animDuration: 1.6 });
    const events = field.tap();
    expect(only(events, 'cageFall')).toHaveLength(1);
    expect(field.state.telegraphs).toHaveLength(0);
    expect(shown(meeting)).toMatchObject({ part: 'head', cage: null });
    expect(only(field.run(1.5), 'playerHit')).toHaveLength(0);
  });
});

describe('his strength', () => {
  it('gives way at half, and from then on one blow brings the next', () => {
    const meeting = meet();
    const { field, giant, mind } = meeting;
    field.sim.debug.setInvulnerable(true);
    giant.hp = giant.maxHp * 0.49;
    const events = field.until(() => giant.attack === 'roar');
    expect(only(events, 'bossPhase')).toHaveLength(1);
    field.until(() => giant.anim === 'idle');
    mind.artRest = 99;
    provoke(meeting, 'dig');
    mind.rest = 1e9;
    const digs = [...field.until(() => giant.anim === 'recover')];
    expect(only(digs, 'enemyAttack').filter(({ attack }) => attack === 'dig')).toHaveLength(3);
  });

  it('leaves his head on the rim of the stone, where the last stroke can reach it', () => {
    const { field, giant } = meet(0, 0);
    const { player } = field.state;
    giant.hp = 1;
    field.sim.debug.setInvulnerable(true);
    // Not a word from him: a single cut into his breast is the end.
    Object.assign(player, { x: 0, z: home.z + parts.breast.radius + 1.2 });
    const events = field.until(() => giant.kneels > 0, 4, { slash: true });
    expect(only(events, 'kneel')).toMatchObject([{ kind: 'giant', z: GIANT.bows.z }]);
    expect(giant).toMatchObject(parts.head);
    field.until(() => player.action === 'idle');
    Object.assign(player, { x: giant.x, z: giant.z + 6, vx: 0, vz: 0 });
    expect(only(field.tap({ dash: true, moveZ: -1 }), 'issen')).toHaveLength(1);
    const end = field.run(ISSEN.lands + TICK * 3);
    expect(only(end, 'lastStroke')).toMatchObject([{ kind: 'giant' }]);
    // He does not come to a stand in the neck of the one he has felled.
    expect(Math.hypot(player.x - giant.x, player.z - giant.z)).toBeGreaterThan(giant.radius);
    expect(giant.kneels).toBeLessThan(LAST.waits);
  });

  it('is seen from the stones as the last stroke goes through it, and no forearm crosses its face', () => {
    const blank = { distance: 0, pitch: 0, yaw: 0, lift: 0, aside: 0, fov: 0 };
    for (const x of [-2, -1, 0, 1, 2]) {
      const { field, giant } = meet(0, 0);
      const { player } = field.state;
      giant.hp = 1;
      field.sim.debug.setInvulnerable(true);
      Object.assign(player, { x, z: home.z + parts.breast.radius + 1.2 });
      field.until(() => giant.kneels > 0, 4, { slash: true });
      field.until(() => player.action === 'idle');
      Object.assign(player, { x, z: -1.6, vx: 0, vz: 0 });
      const [cut] = only(field.tap({ dash: true, moveZ: -1 }), 'issen');
      const finale = new Finale(giant, { x: cut.toX, z: cut.toZ }, 1.05, 0);
      const { distance, yaw } = finale.stage(blank);
      const eye = { x: finale.x + Math.sin(yaw) * distance, z: finale.z + Math.cos(yaw) * distance };
      expect(eye.z, `from ${x}`).toBeGreaterThan(-4);
      expect(Math.hypot(eye.x, eye.z), `from ${x}`).toBeLessThan(9);
      for (const side of [-1, 1]) {
        for (let up = 0; up <= 1; up += 0.1) {
          const bone = { x: side * (4.7 + 2.1 * up), z: -6.3 - 1.8 * up };
          const share = ((bone.x - eye.x) * (giant.x - eye.x) + (bone.z - eye.z) * (giant.z - eye.z)) / ((giant.x - eye.x) ** 2 + (giant.z - eye.z) ** 2);
          if (share <= 0 || share >= 1) continue;
          const off = Math.hypot(eye.x + (giant.x - eye.x) * share - bone.x, eye.z + (giant.z - eye.z) * share - bone.z);
          expect(off, `from ${x}`).toBeGreaterThan(1.2);
        }
      }
    }
  });

  it('is held longer where it lies by a moon sabre, once', () => {
    const meeting = meet(0, -5);
    const { field, giant } = meeting;
    field.sim.debug.setInvulnerable(true);
    const world = worldOf(meeting);
    const sabre = () => strikeEnemy(world, giant, { damage: 10, dirX: 0, dirZ: -1, push: 0, stagger: 0, poise: 0, crit: false, source: 'slash', family: 'slash' });
    expect(pin(world, giant)).toBe(false);
    provoke(meeting, 'palm');
    field.until(() => giant.anim === 'recover');
    const { animDuration } = giant;
    sabre();
    expect(giant.animDuration).toBeCloseTo(animDuration + GIANT.pinned);
    sabre();
    expect(giant.animDuration).toBeCloseTo(animDuration + GIANT.pinned);
  });
});

describe('Hợp Chưởng', () => {
  it('meets where they stand closest, and draws them in between his palms', () => {
    const field = new Field();
    field.sheathe();
    field.sim.debug.setInvulnerable(true);
    field.sim.debug.takeLord('giant');
    field.state.toll.charge = 0;
    const stands = 5.6;
    const crowd = [[-0.8, 0], [0.8, 0.4], [0, 1.4], [1.4, 1.2]].map(([x, z]) => Object.assign(field.dummy('brute', 3 + x, stands + 3 + z), { attack: null }));
    const loner = field.dummy('brute', -5, stands + 1);
    const marked = Object.assign(field.dummy('brute', 0, 3), { anim: 'stagger', animDuration: 1 });
    const events = [...field.tap({ dash: true, moveZ: 1 }), ...field.run(ISSEN.lands)];
    expect(only(events, 'issen')).toMatchObject([{ enemyIds: [marked.id] }]);
    expect(only(events, 'guardRise')).toMatchObject([{ kind: 'giant' }]);
    events.push(...field.until(() => field.state.guard.guardian === null, 6));
    const [{ x, z, count }] = only(events, 'guardStrike');
    expect(count).toBe(crowd.length);
    expect(Math.hypot(x - 3.35, z - stands - 3.75)).toBeLessThan(GUARD.giant.radius);
    const struck = only(events, 'hit').filter(({ source }) => source === 'guard');
    expect(new Set(struck.map(({ enemyId }) => enemyId))).toEqual(new Set(crowd.map(({ id }) => id)));
    expect(struck.some(({ enemyId }) => enemyId === loner.id)).toBe(false);
    for (const { enemyId, dirX, dirZ } of struck) {
      const brute = crowd.find(({ id }) => id === enemyId)!;
      expect(brute.hp).toBeLessThanOrEqual(brute.maxHp * (1 - GUARD.giant.share.brute) + 1e-6);
      expect(Math.hypot(dirX, dirZ)).toBeCloseTo(1);
    }
  });
});

it('keeps every rule for as long as anyone can last with the giant', () => {
  const seen = new Set<string>();
  for (const seed of [1, 2, 3]) {
    const field = new Field({ seed });
    field.sim.debug.spawn('giant', 0, 0);
    const bot = new Bot(seed);
    field.sim.debug.setInvulnerable(true);
    for (let i = 0; i < 200 / TICK && field.state.giant; i++) {
      field.tap(bot.decide(field.state));
      if (i === 40 / TICK) field.sim.debug.hurtBoss(0.45);
      const giant = field.state.enemies.find(({ kind }) => kind === 'giant');
      if (giant?.attack) seen.add(giant.attack);
      expect(findViolation(field.state)).toBeNull();
    }
  }
  expect([...seen].sort()).toEqual(['art', 'clap', 'dig', 'gnaw', 'palm', 'roar', 'spit', 'sweep']);
  expect(ENEMIES.giant.speed).toBe(0);
});
