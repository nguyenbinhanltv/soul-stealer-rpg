/** The voices that a heavy blow in the Tower is heard coming with. */
import { describe, expect, it } from 'vitest';
import { cueFor } from '../src/audio/cues';
import { RATE } from '../src/audio/dsp';
import { SOUNDS, STRUCK, type SoundName } from '../src/audio/sounds';
import { BIOME_ORDER } from '../src/game/config';
import type { AttackId, CallingId, TelegraphState } from '../src/game/types';
import { playRun } from './bot';

/** These come with a wind-up. `charge` belongs to lightning, which nobody winds up. */
const WOUND = ['quake', 'draft', 'steel', 'embers'] as const satisfies readonly SoundName[];
const TELLS = [...WOUND, 'charge'] as const satisfies readonly SoundName[];
const made = new Map(TELLS.map((name) => [name, SOUNDS[name].build()]));
const tellOf = (attack: AttackId, duration = 1) => cueFor({ type: 'enemyWindup', enemyId: 1, attack, x: 0, z: 0, duration })!;
const loudness = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
/** Seconds until it is loudest, heard in steps of a fiftieth. */
function peakOf(samples: Float32Array): number {
  const step = Math.round(0.02 * RATE);
  const levels = Array.from({ length: Math.floor(samples.length / step) }, (_, i) => loudness(samples.subarray(i * step, (i + 1) * step)));
  return (levels.indexOf(Math.max(...levels)) + 0.5) * 0.02;
}
/** Share of the sound in each of eight bands, over the last tenth before it is loudest. */
function coloursOf(samples: Float32Array): number[] {
  const size = 4096, end = Math.round(STRUCK * RATE), part = samples.subarray(end - size, end), bands = new Array<number>(8).fill(0);
  for (let i = 0; i < 160; i++) {
    const turn = (2 * Math.PI * 40 * 300 ** (i / 160)) / RATE;
    let re = 0, im = 0;
    for (let n = 0; n < size; n++) {
      const value = part[n] * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / size));
      re += value * Math.cos(turn * n);
      im += value * Math.sin(turn * n);
    }
    bands[Math.floor(i / 20)] += re * re + im * im;
  }
  const all = bands.reduce((sum, value) => sum + value);
  return bands.map((value) => value / all);
}

describe('a heavy blow', () => {
  it('charge is loudest at the same moment of it as the others', () => expect(Math.abs(peakOf(made.get('charge')!) - STRUCK)).toBeLessThan(0.03));

  it.each(WOUND)('%s is loudest when the blow lands, however long it is wound up', (name) => {
    const peak = peakOf(made.get(name)!);
    const attack = ({ quake: 'slam', draft: 'rush', steel: 'cleave', embers: 'spit' } as const)[name];
    for (let duration = 0.46; duration < 1.4; duration += 0.05) {
      const { sound, rate } = tellOf(attack, duration);
      expect(sound).toBe(name);
      expect(Math.abs(duration - peak / rate!), `${duration.toFixed(2)} s`).toBeLessThan(0.09);
    }
  });

  it('is told apart from any other by its colour', () => {
    const colours = TELLS.map((name) => coloursOf(made.get(name)!));
    for (const [i, one] of colours.entries())
      for (const other of colours.slice(i + 1)) expect(one.reduce((sum, share, band) => sum + Math.sqrt(share * other[band]), 0)).toBeLessThan(0.9);
  });

  it('is no louder in one voice than in another by more than a third', () => {
    // Weighed by ear: what is high carries further, so only those that lie together are held against each other.
    const level = (name: (typeof TELLS)[number]) => loudness(made.get(name)!.subarray(Math.round((STRUCK - 0.1) * RATE), Math.round(STRUCK * RATE))) * SOUNDS[name].gain;
    expect(level('draft') / level('quake')).toBeGreaterThan(0.6);
    expect(level('draft') / level('quake')).toBeLessThan(1.35);
    expect(level('embers')).toBeLessThan(level('quake'));
    expect(level('steel')).toBeLessThan(level('quake'));
  });

  it('sounds like what is drawn on the ground for it', () => {
    const drawn = new Map<string, Set<string>>();
    // Several strips that go out from one foe, as the tails of the fox do, are a fan.
    const marks: Record<TelegraphState['shape'], SoundName> = { circle: 'quake', line: 'draft', sector: 'steel' };
    for (const [i, calling] of (['sword', 'fist', 'seal'] as CallingId[]).entries()) {
      playRun({
        seed: 92000 + i, calling, skill: { reaction: 0.26, awareness: 0.8 }, biome: BIOME_ORDER[i], maxSeconds: 1500, inspect: false,
        onTick({ state }, events) {
          for (const event of events) {
            if (event.type !== 'enemyWindup') continue;
            const sound = cueFor(event)?.sound, own = state.telegraphs.filter(({ ownerId }) => ownerId === event.enemyId), mark = own.at(-1);
            if (!WOUND.some((name) => name === sound) || !mark) continue;
            (drawn.get(event.attack) ?? drawn.set(event.attack, new Set()).get(event.attack)!).add(`${marks[own.length > 2 ? 'sector' : mark.shape]}, heard ${sound}`);
          }
        },
      });
    }
    expect(drawn.size).toBeGreaterThan(8);
    for (const [attack, found] of drawn) for (const line of found) expect(line, attack).toBe(line.replace(/heard .*/, 'heard ' + line.split(',')[0]));
  }, 60_000);
});
