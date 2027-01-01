import { describe, expect, it } from 'vitest';
import { Ledger } from '../src/engine/ledger';
import { ReplayIndex } from '../src/engine/replayIndex';
import { DAILY_MARK } from '../src/game/daily';
import { deepen as deepenFist, freshFist } from '../src/game/fist';
import { outcomeOf, replay } from '../src/game/replay';
import { deepen as deepenSeal, freshSeal } from '../src/game/seal';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import { startWave } from '../src/game/waves';
import { createWorld } from '../src/game/world';
import { openFloor } from '../src/game/workshops/route';
import { ashFor } from '../src/tower/rewards';
import { climb, journeys } from './towerClimb';

describe('Four Crafts on the ordinary Tower ticket', () => {
  it.each(journeys)(
    'replays and seeks through $site as $calling, including a mid-cast checkpoint',
    (trip) => {
      const { tape, site, entered, at, resumed, outcome, tick } = climb(trip);
      expect(resumed).toBe(true);
      expect(site).toBe(trip.site);
      expect(at).toBeGreaterThanOrEqual(entered[8]);
      expect(outcome).toMatchObject({ wave: 11, details: { calling: trip.calling, bosses: 2 } });
      expect(ashFor(outcome)).toBe(30);
      expect(replay(tape, trip.seed, tick)).toEqual(outcome);

      const viewer = createSim();
      const index = new ReplayIndex(viewer, tape, trip.seed);
      const seek = (target: number) => {
        index.seek(target);
        while (viewer.state.tick < target) {
          if (!index.next()) throw Error('unexpected end of tape');
          viewer.drainEvents();
          index.remember();
        }
        return viewer.state.workshop;
      };
      expect(seek(entered[6])?.site).toBe(site);
      expect(seek(entered[6] - 1)).toBeUndefined();
      expect(seek(at)?.casts.length).toBeGreaterThan(0);
      expect(seek(tick)?.site).toBeNull();
      expect(outcomeOf(viewer.state)).toEqual(outcome);
      expect(seek(entered[10])?.site).toBe(site);
      seek(tick);
      expect(outcomeOf(viewer.state)).toEqual(outcome);
    },
    90000,
  );

  it('keeps the trial, sworn runs, old pond tapes and local practice outside the standard route', () => {
    const sim = recorded(createSim());
    const seed = 321;
    for (const options of [{ seed, pondOnly: true }, { seed: (DAILY_MARK << 16) >>> 0 }, { seed, vows: ['hunted'] as const }]) {
      sim.startRun(options);
      sim.debug.gotoWave(6);
      expect(sim.state.workshop).toBeUndefined();
      expect(sim.takeTape()).toBeNull();
    }
    sim.startRun({ seed });
    sim.debug.gotoWave(6);
    expect(sim.state.workshop?.site).toBe('drum');
    sim.debug.gotoWave(1);
    expect(sim.state.workshop).toBeUndefined();
    expect(sim.takeTape()).toBeNull();
    for (const options of [
      { pondOnly: true },
      { workshop: { site: null, step: 1 } },
      { workshop: { site: 'drum', step: 5 } },
      { workshop: { site: 'paper', step: 3, demo: true } },
    ] as const) {
      sim.startRun({ seed, ...options });
      const snapshot = sim.snapshotTape()!;
      expect(snapshot).toBeTruthy();
      expect(sim.takeTape()).toBeNull();
      sim.resumeTape(snapshot, seed, 'workshop' in options ? options.workshop : 'pond');
      expect(sim.takeTape()).toBeNull();
    }
  });

  it('keeps the original encounters and order on the ten lake visits over two rotations', () => {
    const open = (number: number, mainTower: boolean) => {
      const w = createWorld();
      const { state, director } = w;
      w.mainTower = mainTower;
      state.seed = 100368;
      state.wave.number = number;
      startWave(w);
      return {
        ferry: state.ferry?.side,
        bamboo: state.grove.stalks.length > 0,
        army: state.army?.heading,
        gate: director.groups.some((group) => group.some((recruit) => recruit.kind === 'gate')),
        lord: state.boss && state.enemies.find((foe) => foe.id === state.boss?.enemyId)?.kind,
      };
    };
    for (const [i, first] of [1, 11, 21, 31, 41, 46, 56, 66, 76, 86].entries()) {
      for (let step = 0; step < 5; step++) {
        const current = open(first + step, true);
        expect(current).toEqual(open(1 + i * 5 + step, false));
        if (step === 1 || step === 3) expect(current.bamboo).toBe(true);
        if (step === 3) expect(current.gate).toBe(true);
        if (step === 4) expect(current.lord).toBeTruthy();
        if (i && step === 0) expect(current.ferry).toBeDefined();
        if (i && step === 2) expect(current.army).toBeDefined();
      }
    }
  });

  it('separates the pond, boss and elite in the death report, including a seek', () => {
    const ledger = new Ledger();
    const hit = { type: 'playerHit', by: 'warden', damage: 15, dirX: 0, dirZ: 1 } as const;
    ledger.onEvent(hit);
    ledger.onEvent({ ...hit, workshopFoe: 'painter', damage: 25 });
    const restore = ledger.capture();
    ledger.onEvent({ ...hit, by: 'husk', workshopFoe: 'drumElite', damage: 10 });
    expect(ledger.downfall).toEqual({ by: 'husk', byCraft: 'drumElite', worst: 'warden', worstCraft: 'painter', share: 0.5 });
    restore();
    expect(ledger.downfall).toMatchObject({ byCraft: 'painter', worstCraft: 'painter', share: 25 / 40 });
    ledger.onEvent({ type: 'runStart' });
    expect(ledger.downfall).toBeNull();
  });

  it.each([
    ['fist', 37, 40, deepenFist],
    ['seal', 9, 18, deepenSeal],
  ] as const)('adjusts %s health only past the opening zone of a new regular run', (calling, base, tower, deepen) => {
    const world = createWorld();
    const { state } = world;
    state.calling = calling;
    if (calling === 'fist') state.fist = freshFist();
    else state.seal = freshSeal();
    const strength = () => {
      const hp = state.player.maxHp;
      deepen(world);
      return state.player.maxHp - hp;
    };
    world.mainTower = true;
    expect(strength()).toBe(base);
    for (const wave of [6, 10, 11, 15, 16]) {
      state.wave.number = wave;
      state.workshop = openFloor({ site: null, step: 1 }, 321, wave);
      expect(strength()).toBe(tower);
    }
    world.mainTower = false;
    expect(strength()).toBe(base);
  });
});
