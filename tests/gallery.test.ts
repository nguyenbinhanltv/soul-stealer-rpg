import { describe, expect, it } from 'vitest';
import { FIRST_MET, GATE, MADA, isBossWave } from '../src/game/config';
import { Rng } from '../src/game/rng';
import { lordOf } from '../src/game/signs';
import { createSim } from '../src/game/sim';
import type { EnemyKind, Exhibit, GameEvent, Sim } from '../src/game/types';
import { composeWave } from '../src/game/waves';
import { IDLE } from './bot';

const KINDS = Object.keys(FIRST_MET) as EnemyKind[];
const foe = (kind: EnemyKind): Exhibit => ({ sort: 'foe', kind });

function run(sim: Sim, seconds: number, each: () => void = () => {}): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    sim.step(IDLE);
    events.push(...sim.drainEvents());
    each();
  }
  return events;
}

describe('the record of ten thousand souls', () => {
  it('knows which wave brings whom', () => {
    for (const kind of KINDS) {
      // The seed decides which of the lords comes first.
      const brings = (wave: number) => (isBossWave(wave) ? [0, 1, 2, 3].some((seed) => lordOf(seed, wave) === kind) : composeWave(wave, new Rng(7)).flat().some((recruit) => recruit.kind === kind));
      const first = Array.from({ length: 20 }, (_, i) => i + 1).find(brings);
      expect(first, kind).toBe(FIRST_MET[kind]);
    }
    expect(FIRST_MET.mada).toBe(MADA.first);
    expect(FIRST_MET.gate).toBe(GATE.step);
  });

  it('shows one foe that rises and then stays where it is', () => {
    for (const kind of KINDS) {
      const sim = createSim();
      sim.show(foe(kind), false);
      run(sim, 3);
      const { enemies, telegraphs, player } = sim.state;
      const [{ x, z }] = enemies;
      run(sim, 4);
      expect(enemies.map((enemy) => enemy.kind), kind).toEqual([kind]);
      expect(Math.hypot(enemies[0].x - x, enemies[0].z - z), kind).toBeLessThan(0.01);
      expect(enemies[0].anim, kind).toBe(kind === 'mada' ? 'attack' : 'idle');
      expect(telegraphs, kind).toHaveLength(0);
      expect(player.action, kind).toBe('idle');
    }
  });

  it('lets it show what it can do, and nobody comes to harm', () => {
    for (const kind of KINDS) {
      const sim = createSim();
      sim.show(foe(kind), true);
      let most = 0;
      let farthest = 0;
      const events = run(sim, 30, () => {
        most = Math.max(most, sim.state.enemies.length);
        farthest = Math.max(farthest, Math.hypot(sim.state.player.x, sim.state.player.z));
      });
      const { enemies, player, phase } = sim.state;
      expect(phase, kind).toBe('gallery');
      expect(new Set(events.flatMap((e) => (e.type === 'enemyAttack' ? [e.attack] : []))).size, kind).toBeGreaterThan(0);
      expect(events.some(({ type }) => type === 'playerHit' || type === 'drain' || type === 'playerDeath' || type === 'hit' || type === 'slash' || type === 'issen'), kind).toBe(false);
      expect(player.hp, kind).toBe(player.maxHp);
      expect(enemies.some((enemy) => enemy.kind === kind && enemy.anim !== 'death'), kind).toBe(true);
      expect(most, kind).toBeLessThan(14);
      expect(farthest, kind).toBeLessThan(13);
    }
  });

  it('shows a boss at its worst after a while', () => {
    for (const kind of ['warden', 'rival', 'dragon', 'giant', 'fox'] as const) {
      const sim = createSim();
      sim.show(foe(kind), true);
      expect(run(sim, 20).some(({ type }) => type === 'bossPhase'), kind).toBe(true);
    }
  });

  it('gives a toad souls to steal, and a ghost somebody to hold on to', () => {
    const toad = createSim();
    toad.show(foe('toad'), true);
    expect(run(toad, 25).some(({ type }) => type === 'swallow')).toBe(true);
    const ghost = createSim();
    ghost.show(foe('mada'), true);
    const events = run(ghost, 15);
    expect(events.some(({ type }) => type === 'seized')).toBe(true);
    expect(events.some((e) => e.type === 'freed' && e.torn)).toBe(true);
  });

  it('holds up any blade, alone', () => {
    const sim = createSim();
    sim.show({ sort: 'blade', archetype: 'crush', tier: 4 }, true);
    run(sim, 2);
    const { blades, enemies, gallery } = sim.state;
    expect(gallery.acting).toBe(false);
    expect(enemies).toHaveLength(0);
    expect(blades.map(({ archetype, tier }) => [archetype, tier])).toEqual([['crush', 4]]);
    expect(Math.hypot(blades[0].dx, blades[0].dy, blades[0].dz)).toBeCloseTo(1);
    expect(blades[0].dy).toBeGreaterThan(0.9);
  });

  it('leaves no trace in the run that follows', () => {
    const fresh = createSim();
    fresh.startRun({ seed: 5 });
    const after = createSim();
    after.show(foe('dragon'), true);
    run(after, 14);
    after.toTitle();
    expect(after.state.phase).toBe('title');
    expect(after.state.gallery).toEqual({ exhibit: null, acting: false });
    after.show(foe('kasa'), true);
    run(after, 3);
    after.startRun({ seed: 5 });
    run(fresh, 12);
    run(after, 12);
    // Ids are never used twice, so whom he last struck has another one.
    const outline = ({ state }: Sim) => ({ player: { ...state.player, slashTarget: 0 }, stats: state.stats, foes: state.enemies.map(({ kind, x, z, hp }) => ({ kind, x, z, hp })) });
    expect(outline(after)).toEqual(outline(fresh));
  });
});
