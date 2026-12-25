/** Độ Kiếp and Dẫn Lôi: when heaven tries him, what each bolt can do to him, and what becomes of one that he takes with his sword. */
import { describe, expect, it } from 'vitest';
import { foeDamage, INTERMISSION, LEVIN, ORDEAL, PARRY, PLAYER, rankFrom, RANKS, STORM, SWORN, TEMPER, TICK } from '../src/game/config';
import { SKY } from '../src/game/parry';
import { isTried } from '../src/game/progression';
import type { GameEvent, PlayerInput } from '../src/game/types';
import { Bot, findViolation, type Skill } from './bot';
import { Field, only } from './field';

/** Heaven tries him for this rank, and nothing else is on the pond. */
function tried(rank = 1, seed = 1) {
  const field = new Field({ seed });
  const { state } = field;
  field.sim.debug.ordeal(rank);
  field.sim.drainEvents();
  const ordeal = state.ordeal!;
  return { field, state, player: state.player, ordeal };
}

/** Plays it to its end; `how` says what he does on every tick. */
function through({ field, state }: ReturnType<typeof tried>, how: () => Partial<PlayerInput> = () => ({})): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 40 / TICK && state.ordeal; i++) {
    events.push(...field.tap(how()));
    expect(findViolation(state)).toBeNull();
  }
  expect(state.ordeal).toBeNull();
  return events;
}

/** Presses once as each bolt is about to come down on him. */
const catching = ({ state }: ReturnType<typeof tried>, at = PARRY.notice / 2) => () => ({ slash: state.player.threatId === SKY && state.player.threatIn <= at });

describe('an ordeal', () => {
  it('waits for the end of the wave in which he has risen, and the next wave waits for it', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    field.sim.debug.setInvulnerable(true);
    field.until(() => state.wave.phase === 'fighting');
    state.rank.points = rankFrom(1) - 1;
    field.until(() => state.rank.index === 1, 40);
    expect(state.ordeal).toBeNull();
    const cleared = field.until(() => state.wave.phase === 'intermission', 90);
    expect(only(cleared, 'ordeal')).toMatchObject([{ rank: state.rank.index, bolts: ORDEAL.bolts.first + state.rank.index - 1 }]);
    const events = field.until(() => state.ordeal === null, 40);
    expect(only(events, 'waveStart')).toHaveLength(0);
    expect(only(events, 'ordealPassed')).toHaveLength(1);
    const after = field.run(0.1);
    if (state.offer) {
      field.enter();
      after.push(...field.until(() => state.offer === null));
    }
    after.push(...field.run(INTERMISSION + 0.2));
    expect(only(after, 'ordeal')).toHaveLength(0);
    expect(only(after, 'waveStart')).toHaveLength(1);
  });

  it('comes for every rank with a name of its own, and for one in three beyond', () => {
    const named = RANKS.length - 1;
    const ranks = Array.from({ length: named + 9 }, (_, i) => i + 1);
    expect(ranks.filter(isTried)).toEqual([...ranks.slice(0, named), named + 3, named + 6, named + 9]);
  });

  it('comes before the lotuses open', () => {
    const field = new Field({ waves: true });
    const { state } = field;
    field.sim.debug.setInvulnerable(true);
    field.sim.debug.gotoWave(5);
    field.until(() => state.boss !== null);
    field.run(1);
    field.sim.debug.hurtBoss(1);
    field.until(() => state.ordeal !== null, 20);
    expect(state.wave.number).toBe(6);
    expect(state.offer).toBeNull();
    field.until(() => state.ordeal === null, 40);
    field.run(0.1);
    expect(state.offer).not.toBeNull();
  });

  it('brings one bolt more for every rank, up to a limit, and the last is the great one', () => {
    for (const [rank, bolts] of [[1, 3], [2, 4], [6, 8], [7, 9], [20, 9]] as const) {
      const scene = tried(rank);
      expect(scene.ordeal.bolts).toBe(bolts);
      const radii: number[] = [];
      const seen = new Set<number>();
      for (const event of through(scene, () => {
        for (const { id, radius } of scene.state.telegraphs) if (!seen.has(id)) seen.add(id), radii.push(radius);
        return {};
      })) if (event.type === 'ordealPassed') expect(event.bolts).toBe(bolts);
      expect(radii.at(-1)).toBe(ORDEAL.great.radius);
      expect(radii.filter((radius) => radius === ORDEAL.great.radius)).toHaveLength(1);
      expect(radii.length >= bolts).toBe(true);
      expect(scene.ordeal.fates).toHaveLength(bolts);
    }
  });

  it('strikes whoever only stands there with every bolt, but leaves him his last breath', () => {
    const scene = tried(7);
    const { state, player } = scene;
    state.wave.number = 30;
    const { tempered } = state.rank;
    const events = through(scene);
    expect(scene.ordeal.fates.filter((fate) => fate === 'struck').length).toBeGreaterThan(4);
    expect(state.phase).toBe('playing');
    // At the end it gives back most of what it has taken.
    expect(player.hp).toBeCloseTo(1 + (player.maxHp - 1) * ORDEAL.mends, 3);
    expect(only(events, 'playerHeal')).toHaveLength(1);
    expect(only(events, 'playerHit').every(({ by }) => by === 'sky')).toBe(true);
    expect(only(events, 'ordealPassed')).toMatchObject([{ flawless: false, caught: 0 }]);
    expect(state.rank.tempered).toBe(tempered);
  });

  it('spares him also with the oath under which wounds are deeper', () => {
    const scene = tried(7);
    scene.field.sim.debug.swear('hunted');
    scene.state.wave.number = 40;
    expect(SWORN.hunted.wounds).toBeGreaterThan(1);
    through(scene);
    expect(scene.state.phase).toBe('playing');
    expect(scene.player.hp).toBeGreaterThanOrEqual(1);
  });

  it('cannot reach somebody who keeps running, except with the great bolt', () => {
    const scene = tried(1);
    const { player, ordeal } = scene;
    through(scene, () => {
      const angle = Math.atan2(player.x, player.z) + 1.25;
      return { moveX: Math.sin(angle), moveZ: Math.cos(angle) };
    });
    expect(ordeal.fates).toEqual(['missed', 'missed', 'struck']);
  });

  it('can be dodged with a dash as it falls', () => {
    const scene = tried(3);
    const { state } = scene;
    const { tempered } = state.rank;
    const events = through(scene, () => ({ moveX: 1, dash: state.player.threatId === SKY && state.player.threatIn < 0.15 }));
    expect(scene.ordeal.fates).not.toContain('struck');
    expect(only(events, 'ordealPassed')).toMatchObject([{ flawless: true }]);
    expect(state.rank.tempered).toBe(tempered + 1);
  });

  it('leaves nothing behind when he gives up or begins again', () => {
    for (const leave of [(field: Field) => field.sim.toTitle(), (field: Field) => field.sim.startRun({ seed: 2 })]) {
      const { field, state } = tried(5);
      field.until(() => state.telegraphs.length > 0);
      state.laden = 5;
      leave(field);
      expect(state).toMatchObject({ ordeal: null, telegraphs: [], laden: 0 });
    }
  });

  it('is the same for the same seed', () => {
    const play = (seed: number) => {
      const scene = tried(6, seed);
      const bot = new Bot(3);
      return JSON.stringify(through(scene, () => bot.decide(scene.state)).filter(({ type }) => type === 'skyfall' || type === 'boltCaught'));
    };
    expect(play(4)).toBe(play(4));
    expect(play(4)).not.toBe(play(5));
  });
});

describe('a bolt that he takes with his sword', () => {
  it('does him no harm, goes into his blades, and tempers him if none has touched him', () => {
    const scene = tried(4);
    const { state, player } = scene;
    const { maxHp } = player;
    const { tempered } = state.rank;
    const events = through(scene, catching(scene));
    expect(scene.ordeal.fates).toEqual(scene.ordeal.fates.map(() => 'caught'));
    const bolts = scene.ordeal.bolts - 1;
    expect(only(events, 'boltCaught').map(({ laden }) => laden)).toEqual([...Array.from({ length: bolts }, (_, i) => LEVIN.bolt * (i + 1)), Math.min(LEVIN.most, LEVIN.bolt * bolts + LEVIN.great)]);
    expect(only(events, 'boltCaught').at(-1)).toMatchObject({ great: true });
    expect(only(events, 'ordealPassed')).toMatchObject([{ caught: bolts + 1, flawless: true }]);
    expect(only(events, 'playerHit')).toHaveLength(0);
    expect(state.rank.tempered).toBe(tempered + 1);
    expect(player.maxHp).toBe(maxHp + TEMPER.hp);
  });

  it('has to be met at the right moment, with a single press', () => {
    for (const [press, fate] of [[PARRY.notice + 0.08, 'struck'], [PARRY.notice - 0.02, 'caught'], [0.03, 'caught']] as const) {
      const scene = tried(1);
      scene.field.sheathe();
      const { state } = scene;
      scene.field.until(() => state.player.threatId === SKY && state.player.threatIn <= press);
      scene.field.tap({ slash: true });
      scene.field.until(() => scene.ordeal.fates.length === 1);
      expect(scene.ordeal.fates[0], `${press} s before`).toBe(fate);
    }
    const scene = tried(1);
    let beat = 0;
    through(scene, () => ({ slash: beat++ % 8 < 4 }));
    expect(scene.ordeal.fates).not.toContain('caught');
  });

  it('may come out of a storm as well', () => {
    const field = new Field();
    const { state } = field;
    field.sheathe();
    field.dummy('husk', 0, -13);
    Object.assign(state.wave, { number: 11, phase: 'fighting' });
    field.sim.debug.omen('storm');
    field.until(() => state.player.threatId === SKY && state.player.threatIn < PARRY.notice / 2);
    const events = [...field.tap({ slash: true }), ...field.run(0.4)];
    expect(only(events, 'boltCaught')).toMatchObject([{ great: false, laden: LEVIN.bolt }]);
    expect(only(events, 'skyfall')).toHaveLength(0);
    expect(state.player.hp).toBe(state.player.maxHp);
    // Without the press it is an ordinary bolt.
    const struck = field.until(() => state.player.hp < state.player.maxHp);
    expect(only(struck, 'playerHit')).toMatchObject([{ by: 'sky', damage: Math.round(STORM.harm * foeDamage(11)) }]);
  });

  it('leaps from whomever a flying blade strikes to those beside him, once for every blow', () => {
    const field = new Field();
    const { state } = field;
    field.sheathe();
    field.arm(['pierce', 1], ['slash', 1]);
    Object.assign(state.player, { x: 0, z: 6 });
    const near = [field.dummy('brute', 0, -1), field.dummy('brute', 2.4, -1), field.dummy('brute', 4.8, -1)];
    const far = field.dummy('brute', -9, 4);
    state.laden = 2;
    const events = [...field.tap({ volley: true }), ...field.run(2.5)];
    const sparks = only(events, 'hit').filter(({ source }) => source === 'levin');
    const blows = only(events, 'hit').filter(({ source }) => source === 'pierce' || source === 'slash' || source === 'recall');
    expect(blows.length).toBeGreaterThanOrEqual(2);
    expect(state.laden).toBe(0);
    expect(sparks).toHaveLength(2 * (1 + LEVIN.leaps));
    for (const { id } of near) expect(sparks.filter(({ enemyId }) => enemyId === id)).toHaveLength(2);
    expect(sparks.some(({ enemyId }) => enemyId === far.id)).toBe(false);
    expect(only(events, 'thunder')).toHaveLength(sparks.length);
  });

  it('stays in his blades until the next wave, but his katana does not spend it', () => {
    const field = new Field();
    const { state } = field;
    state.laden = 6;
    field.dummy('brute', 0, 1.6);
    const events = field.run(3);
    expect(only(events, 'hit').filter(({ source }) => source === 'katana').length).toBeGreaterThan(2);
    expect(state.laden).toBe(6);
  });
});

describe('everybody', () => {
  it('gets through it in the end, and the better he is the less it costs him', () => {
    const skills: Record<'beginner' | 'expert', Skill> = { beginner: { reaction: 0.42, awareness: 0.5 }, expert: { reaction: 0.16, awareness: 0.97 } };
    const cost = { beginner: 0, expert: 0 };
    for (const skill of ['beginner', 'expert'] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        const scene = tried(5, seed);
        const bot = new Bot(seed, skills[skill]);
        through(scene, () => bot.decide(scene.state));
        cost[skill] += PLAYER.maxHp - Math.min(PLAYER.maxHp, scene.player.hp);
      }
    }
    expect(cost.expert).toBeLessThan(cost.beginner);
  });
});
