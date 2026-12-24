/** Luận Kiếm: a foe out of the book, alone and against the clock. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { countMarks, enter, judge, marksOf, readDuels, writeDuels, type DuelRecord } from '../src/engine/duels';
import { DUEL, FIRST_MET, isBoss } from '../src/game/config';
import { createSim } from '../src/game/sim';
import type { EnemyKind, GameEvent } from '../src/game/types';
import type { State } from '../src/game/world';
import { stopwatch } from '../src/ui/format';
import { Bot, IDLE } from './bot';
import { only } from './field';

const KINDS = Object.keys(FIRST_MET) as EnemyKind[];

/** Fights it out with a bot of a certain skill. */
function fight(kind: EnemyKind, seed: number, skill?: { reaction: number; awareness: number }) {
  const sim = createSim();
  const { state } = sim;
  sim.startDuel(kind, seed);
  const bot = new Bot(seed, skill);
  const events: GameEvent[] = [];
  for (let i = 0; i < 60 * 180 && state.phase === 'playing' && !state.duel?.won; i++) {
    sim.step(bot.decide(state));
    events.push(...sim.drainEvents());
  }
  return { sim, state: state as State, events };
}

describe('a duel', () => {
  it.each(KINDS)('calls out as many as it says, and nobody else comes: %s', (kind) => {
    const sim = createSim();
    sim.startDuel(kind, 3);
    const { duel, enemies, blades, player } = sim.state;
    const { count } = DUEL.foes[kind];
    expect(duel).toEqual({ kind, time: 0, won: false });
    expect(enemies.map((enemy) => enemy.kind)).toEqual(Array(count).fill(kind));
    expect(blades.map(({ archetype, tier }) => [archetype, tier])).toEqual(DUEL.blades);
    for (const { x, z } of enemies) expect(Math.hypot(x - player.x, z - player.z)).toBeGreaterThan(4);
    sim.debug.setInvulnerable(true);
    for (let i = 0; i < 60 * 20; i++) sim.step(IDLE);
    expect(sim.state.wave.phase).toBe(isBoss({ kind }) ? 'boss' : 'fighting');
    expect(sim.state.enemies.filter((enemy) => enemy.kind === kind && enemy.bornOf === 0).length).toBeLessThanOrEqual(count);
  });

  it('starts the clock when they stand on the water, and stops it when the last one falls', () => {
    const sim = createSim();
    sim.startDuel('husk', 1);
    const rising = () => sim.state.enemies.some(({ anim }) => anim === 'spawn');
    while (rising()) {
      expect(sim.state.duel?.time).toBe(0);
      sim.step(IDLE);
    }
    for (let i = 0; i < 60; i++) sim.step(IDLE);
    expect(sim.state.duel?.time).toBeCloseTo(1, 1);
    const { state, events } = fight('husk', 11, { reaction: 0.16, awareness: 0.97 });
    const won = only(events, 'duelWon');
    expect(won).toHaveLength(1);
    expect(won[0]).toMatchObject({ kind: 'husk', time: state.duel?.time, unscathed: state.stats.damageTaken === 0 });
    expect(only(events, 'kill')).toHaveLength(DUEL.foes.husk.count);
  });

  it('leaves nothing behind that could still hurt him, and no wave follows', () => {
    const { sim, state } = fight('warden', 4, { reaction: 0.16, awareness: 0.97 });
    expect(state.duel?.won).toBe(true);
    const { hp } = state.player;
    const { time } = state.duel!;
    const events: GameEvent[] = [];
    for (let i = 0; i < 60 * 8; i++) {
      sim.step(IDLE);
      events.push(...sim.drainEvents());
    }
    expect(state.player.hp).toBeGreaterThanOrEqual(hp);
    expect(state.duel?.time).toBe(time);
    expect(only(events, 'waveStart')).toHaveLength(0);
    expect(only(events, 'craneCome')).toHaveLength(0);
    expect(state.enemies).toHaveLength(0);
  });

  it('earns him no points, and is over with the next run', () => {
    const { sim, state } = fight('brute', 5, { reaction: 0.16, awareness: 0.97 });
    expect(state.rank).toMatchObject({ points: 0, index: 0, tempered: 0 });
    sim.startRun({ seed: 1 });
    expect(state.duel).toBeNull();
    expect(state.wave).toMatchObject({ number: 1, phase: 'intermission' });
  });

  it('can be won by somebody who knows the game, and lost by somebody who only stands there', () => {
    for (const kind of KINDS) {
      const won = [1, 2, 3, 4, 5, 6].filter((seed) => fight(kind, seed).state.duel?.won).length;
      expect(won, kind).toBeGreaterThanOrEqual(3);
      const sim = createSim();
      sim.startDuel(kind, 2);
      for (let i = 0; i < 60 * 150 && sim.state.phase === 'playing' && !sim.state.duel?.won; i++) sim.step(i === 0 ? { ...IDLE, toggleAuto: true } : IDLE);
      // A gate alone lets the drowned come to him, who strike as well.
      expect(sim.state.phase, kind).toBe('dead');
    }
  }, 60_000);

  it('goes the same way from the same seed', () => {
    const [a, b] = [fight('rival', 9), fight('rival', 9)];
    expect(a.state.duel).toEqual(b.state.duel);
    expect(a.state.player.hp).toBe(b.state.player.hp);
  });
});

describe('the marks of a duel', () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
  });
  const { par } = DUEL.foes.toad;

  it('are three, and each is kept once earned', () => {
    let record: DuelRecord = {};
    expect(countMarks(marksOf(record, 'toad'))).toBe(0);
    record = enter(record, judge(record, 'toad', par + 5, { unscathed: true }));
    expect(marksOf(record, 'toad')).toEqual({ won: true, swift: false, unscathed: true });
    const second = judge(record, 'toad', par - 1, { unscathed: false });
    expect(second).toMatchObject({ best: par + 5, before: { won: true, swift: false, unscathed: true }, marks: { won: true, swift: true, unscathed: false } });
    record = enter(record, second);
    expect(marksOf(record, 'toad')).toEqual({ won: true, swift: true, unscathed: true });
    // A slower duel takes nothing away.
    record = enter(record, judge(record, 'toad', par + 40, { unscathed: false }));
    expect(record.toad).toEqual({ time: par - 1, unscathed: true });
  });

  it('are not given to whoever falls', () => {
    const record: DuelRecord = { husk: { time: 9, unscathed: false } };
    const verdict = judge(record, 'husk', 3, null);
    expect(countMarks(verdict.marks)).toBe(0);
    expect(enter(record, verdict)).toBe(record);
  });

  it('are the same after a reload, and survive nonsense', () => {
    const record: DuelRecord = { dragon: { time: 41.27, unscathed: true } };
    writeDuels(record);
    expect(readDuels()).toEqual(record);
    kept.set('hon-kiem.duels', '{"husk":{"time":"fast"},"toad":null,"wisp":{"time":-3},"nobody":{"time":1},"brute":{"time":6}}');
    expect(readDuels()).toEqual({ brute: { time: 6, unscathed: false } });
    kept.set('hon-kiem.duels', 'not json');
    expect(readDuels()).toEqual({});
  });

  it('have their times told to a tenth', () => {
    expect([0, 12.34, 12.4, 59.99, 60, 65.3, 125.08].map(stopwatch)).toEqual(['0.0 s', '12.3 s', '12.4 s', '59.9 s', '1:00.0', '1:05.3', '2:05.0']);
  });
});
