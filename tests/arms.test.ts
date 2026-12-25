/** What he sets out with, and which of it he may choose. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { marksIn, nextAfter, openWith, readArms, writeArms } from '../src/engine/arms';
import type { DuelRecord } from '../src/engine/duels';
import { ARMS, ARMS_ORDER, DUEL, PLAYER } from '../src/game/config';
import { replay } from '../src/game/replay';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { ArmsId } from '../src/game/types';
import { IDLE } from './bot';
import { only } from './field';

const all: DuelRecord = Object.fromEntries(Object.keys(DUEL.foes).map((kind) => [kind, { time: 1, unscathed: true }]));

function setOut(arms?: ArmsId) {
  const sim = createSim();
  sim.startRun({ seed: 5, biome: 'spring', arms });
  return sim;
}

describe('a run', () => {
  it.each(ARMS_ORDER)('begins with what %s is made of', (arms) => {
    const { state } = setOut(arms);
    const { blades, health, intent } = ARMS[arms];
    expect(state.arms).toBe(arms);
    expect(state.blades.map(({ archetype, tier }) => [archetype, tier])).toEqual(blades);
    expect(state.player).toMatchObject({ hp: PLAYER.maxHp + health, maxHp: PLAYER.maxHp + health });
    expect(state.intent).toEqual({ charge: intent, ready: intent === 1 });
  });

  it('begins as ever if nobody chooses', () => {
    expect(setOut().state.blades.map(({ archetype }) => archetype)).toEqual(['slash', 'pierce']);
  });

  it('does not hand its arms on to a duel, or to the next run', () => {
    const sim = setOut('trinity');
    sim.startDuel('husk', 3);
    expect(sim.state).toMatchObject({ arms: 'pair', player: { maxHp: PLAYER.maxHp } });
    sim.startRun({ seed: 6 });
    expect(sim.state).toMatchObject({ arms: 'pair', player: { maxHp: PLAYER.maxHp } });
    expect(sim.state.blades).toHaveLength(2);
  });

  it('without a blade can still call ten thousand', () => {
    const sim = setOut('empty');
    expect(only(sim.drainEvents(), 'intentReady')).toHaveLength(1);
    for (let i = 0; i < 30; i++) sim.step(IDLE);
    sim.step({ ...IDLE, volley: true });
    sim.step({ ...IDLE, myriad: true });
    expect(sim.state.myriad.active).toBe(true);
  });

  it('is played again by the board with the same arms', () => {
    const outcomes = ARMS_ORDER.map((arms) => {
      const sim = recorded(createSim());
      sim.startRun({ seed: 11, biome: 'autumn', arms });
      let ticks = 0;
      while (sim.state.phase === 'playing' && ticks < 60 * 100) {
        sim.step({ ...IDLE, moveX: Math.sin(ticks / 90), moveZ: Math.cos(ticks / 70), volley: ticks % 200 === 0 });
        ticks++;
      }
      const { kills } = sim.state.stats;
      const { points } = sim.state.rank;
      const tape = sim.takeTape();
      expect(tape && replay(tape, 11, ticks)).toMatchObject({ kills, points });
      return points;
    });
    expect(new Set(outcomes).size).toBeGreaterThan(2);
  });
});

describe('marks from duels', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('open one set of arms after the other', () => {
    expect(marksIn({})).toBe(0);
    expect(openWith(0)).toEqual(['pair']);
    expect(nextAfter(0)).toBe('moon');
    expect(marksIn({ husk: { time: 1, unscathed: true }, wisp: { time: 999, unscathed: false } })).toBe(4);
    expect(openWith(4)).toEqual(['pair', 'moon']);
    expect(openWith(marksIn(all))).toEqual(ARMS_ORDER);
    expect(nextAfter(marksIn(all))).toBeNull();
  });

  it('keep the choice, but only as long as it is open, and without storage it is as ever', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    writeArms('trinity');
    expect(readArms(all)).toBe('trinity');
    expect(readArms({})).toBe('pair');
    kept.set('hon-kiem.arms', 'rubbish');
    expect(readArms(all)).toBe('pair');
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    expect(() => writeArms('moon')).not.toThrow();
    expect(readArms(all)).toBe('pair');
  });
});
