/** What no event announces is heard by what is drawn on the ground for it. */
import { describe, expect, it } from 'vitest';
import { cueFor, cueForMark } from '../src/audio/cues';
import { STRUCK } from '../src/audio/sounds';
import { BIOME_ORDER } from '../src/game/config';
import type { CallingId, SimState, TelegraphState } from '../src/game/types';
import { playRun } from './bot';

const mark = (ownerId: number, more: Partial<TelegraphState> = {}): TelegraphState => ({ id: 9, ownerId, shape: 'circle', x: 0, z: 0, facing: 0, radius: 2, halfAngle: 1, width: 1, time: 0, duration: 1.15, ...more });
const fight = { omen: { id: 'storm', ownerId: 1 }, ordeal: { ownerId: 2 }, army: { id: 3 }, player: { x: 0, z: 0 }, enemies: [{ id: 4, attack: 'art' }, { id: 5, attack: 'claw' }, { id: 6, attack: 'slam' }] } as unknown as SimState;

describe('a mark on the ground', () => {
  it('hums for lightning, of a storm and of heaven, and grinds for a spear', () => {
    expect([1, 2, 3].map((id) => cueForMark(mark(id), fight)?.sound)).toEqual(['charge', 'charge', 'quake']);
    expect(cueForMark(mark(1), { ...fight, omen: { ...fight.omen!, id: 'eclipse' } })).toBeNull();
  });

  it('is softer if it does not lie around him', () => {
    expect(cueForMark(mark(1), fight)?.gain).toBe(1);
    expect(cueForMark(mark(1, { x: 5 }), fight)?.gain).toBeLessThan(0.6);
  });

  it('tells the figures of a lord by their shape', () => {
    expect((['circle', 'line', 'sector'] as const).map((shape) => cueForMark(mark(4, { shape }), fight)?.sound)).toEqual(['quake', 'draft', 'steel']);
  });

  it('says nothing for a light blow, and nothing twice for one whose wind-up is heard', () => {
    expect([5, 6, 7].map((id) => cueForMark(mark(id), fight))).toEqual([null, null, null]);
    expect(cueFor({ type: 'artDraw', season: 'spring', round: 1, enemyId: 4, x: 0, z: 0 })).toBeNull();
  });

  it('is loudest when a leap lands, not when it starts', () => {
    const { sound, rate } = cueFor({ type: 'enemyWindup', enemyId: 1, attack: 'pounce', x: 0, z: 0, duration: 0.8 }, false, 'sword', 1.35)!;
    expect(sound).toBe('quake');
    expect(STRUCK / rate!).toBeCloseTo(1.35, 1);
  });

  it('is heard in time in a real fight, whoever draws it, unless the blow is a light one', () => {
    const HEAVY = /storm|ordeal|army|core|art|pounce|leap|jets/, silent = new Map<string, number>();
    let heavy = 0;
    for (const [i, calling] of (['sword', 'fist', 'seal'] as CallingId[]).entries()) {
      let newest = 0;
      playRun({
        seed: 94200 + i, calling, skill: { reaction: 0.26, awareness: 0.8 }, biome: BIOME_ORDER[i], maxSeconds: 1200, inspect: false,
        onTick({ state }, events) {
          const fresh = state.telegraphs.filter(({ id }) => id > newest);
          newest = Math.max(newest, ...fresh.map(({ id }) => id));
          for (const drawn of fresh) {
            const foe = state.enemies.find(({ id }) => id === drawn.ownerId);
            const whose = foe ? foe.attack ?? '' : drawn.ownerId === state.ordeal?.ownerId ? 'ordeal' : drawn.ownerId === state.omen?.ownerId ? 'storm' : drawn.ownerId === state.army?.id ? 'army' : state.cores.some(({ id }) => id === drawn.ownerId) ? 'core' : '';
            if (!HEAVY.test(whose)) continue;
            heavy++;
            const told = events.flatMap((event) => (event.type === 'enemyWindup' && event.enemyId === drawn.ownerId ? [cueFor(event, false, calling, drawn.duration)] : event.type === 'core' ? [cueFor(event)] : []));
            const heard = [cueForMark(drawn, state), ...told].some((cue) => cue && cue.sound !== 'warn' && Math.abs((cue.after ?? 0) + STRUCK / (cue.rate ?? 1) - drawn.duration + drawn.time) < 0.1);
            if (!heard) silent.set(`${whose} ${drawn.duration.toFixed(2)} ${drawn.time.toFixed(2)}`, (silent.get(whose) ?? 0) + 1);
          }
        },
      });
    }
    expect(heavy).toBeGreaterThan(50);
    expect([...silent]).toEqual([]);
  }, 60_000);
});
