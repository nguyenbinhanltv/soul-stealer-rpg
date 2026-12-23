import { describe, expect, it } from 'vitest';
import { cueFor, pitchOf, SCALES } from '../src/audio/cues';
import { RATE } from '../src/audio/dsp';
import { BOSS_BASS, Composer, DRUMS, SEASONS, type Mood } from '../src/audio/music';
import { SOUND_NAMES, SOUNDS, soundOf } from '../src/audio/sounds';
import { BIOME_ORDER } from '../src/game/config';
import { Field } from './field';

const rendered = new Map(SOUND_NAMES.map((name) => [name, soundOf(name).build()]));

describe('sounds', () => {
  it.each(SOUND_NAMES)('%s is clean: audible, never clipped, no click at either end', (name) => {
    const samples = rendered.get(name)!;
    let peak = 0;
    let sum = 0;
    for (const value of samples) {
      peak = Math.max(peak, Math.abs(value));
      sum += value;
    }
    expect(peak).toBeGreaterThan(0.6); // also fails for NaN
    expect(peak).toBeLessThanOrEqual(0.9001);
    expect(Math.abs(samples[0])).toBeLessThan(0.001);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
    expect(Math.abs(sum / samples.length)).toBeLessThan(0.02);
    // What the fade at the end cuts off has already died away.
    const tail = samples.subarray(samples.length - Math.round(0.05 * RATE));
    expect(Math.max(...tail.map(Math.abs))).toBeLessThan(0.12);
  });

  it('stay small enough for a phone', () => {
    const seconds = [...rendered.values()].reduce((sum, samples) => sum + samples.length / RATE, 0);
    expect(seconds).toBeLessThan(60);
  });

  it('the strings are in tune', () => {
    for (const [name, pitch] of [['string', 293.66], ['bassString', 146.83]] as const) {
      const samples = rendered.get(name)!;
      // The lag at which the string best repeats itself, refined between samples.
      const from = Math.round(0.3 * RATE);
      const likeness = (lag: number) => {
        let sum = 0;
        for (let i = from; i < from + 8000; i++) sum += samples[i] * samples[i + lag];
        return sum;
      };
      const guess = Math.round(RATE / pitch);
      let best = guess;
      for (let lag = guess - 6; lag <= guess + 6; lag++) if (likeness(lag) > likeness(best)) best = lag;
      const [a, b, c] = [likeness(best - 1), likeness(best), likeness(best + 1)];
      const period = best + (a - c) / (2 * (a - 2 * b + c));
      expect(Math.abs(1200 * Math.log2(RATE / period / pitch))).toBeLessThan(8); // cents
    }
  });
});

describe('cues', () => {
  it('every season has the root and the fifth that fanfares are built on', () => {
    for (const biome of BIOME_ORDER) expect(SCALES[biome]).toEqual(expect.arrayContaining([0, 7]));
  });

  it('steps climb without gaps, below the root as well', () => {
    for (const biome of BIOME_ORDER) {
      for (let step = -6; step < 14; step++) expect(pitchOf(biome, step + 1)).toBeGreaterThan(pitchOf(biome, step));
      expect(pitchOf(biome, 5)).toBeCloseTo(2);
      expect(pitchOf(biome, -5)).toBeCloseTo(0.5);
    }
  });

  it('a heavy attack is heard before it lands, a light one is not', () => {
    const windup = (attack: 'slam' | 'claw') => cueFor({ type: 'enemyWindup', enemyId: 1, attack, x: 3, z: 0, duration: 1 });
    expect(windup('slam')).toMatchObject({ sound: 'warn', x: 3 });
    expect(windup('claw')).toBeNull();
  });

  it('a real fight produces only known sounds at sane pitches', () => {
    const field = new Field({ waves: true });
    const heard = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      for (const event of field.tap()) {
        const cue = cueFor(event);
        if (!cue) continue;
        heard.add(cue.sound);
        expect(SOUNDS).toHaveProperty(cue.sound);
        expect(cue.rate ?? 1).toBeGreaterThan(0.4);
        expect(cue.rate ?? 1).toBeLessThan(2.1);
      }
    }
    expect(heard.size).toBeGreaterThan(4);
  });
});

describe('music', () => {
  it('every pattern fills its two bars', () => {
    for (const { phrases } of Object.values(SEASONS)) for (const phrase of phrases) expect(phrase).toHaveLength(16);
    expect(BOSS_BASS).toHaveLength(16);
    expect(DRUMS.fight).toHaveLength(16);
    expect(DRUMS.boss).toHaveLength(16);
  });

  const play = (mood: Mood, steps = 16 * 40) => {
    let seed = 7;
    const composer = new Composer(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    return BIOME_ORDER.map((biome) => Array.from({ length: steps }, () => composer.next(biome, mood)));
  };

  it('drums only when there is a fight', () => {
    const drums = (mood: Mood) => play(mood).flat().flatMap(({ notes }) => notes).filter(({ sound }) => sound === 'taiko').length;
    expect(drums('calm')).toBe(0);
    expect(drums('fight')).toBeGreaterThan(0);
    expect(drums('boss')).toBeGreaterThan(drums('fight'));
  });

  it('leaves silence between the notes and keeps them in reach of the instruments', () => {
    for (const season of play('calm')) {
      const melody = season.flatMap(({ notes }) => notes).filter(({ sound }) => sound === 'string' || sound === 'bell');
      expect(melody.length).toBeGreaterThan(season.length * 0.08);
      expect(melody.length).toBeLessThan(season.length * 0.4);
      for (const { rate = 1 } of melody) {
        expect(rate).toBeGreaterThanOrEqual(0.5);
        expect(rate).toBeLessThanOrEqual(4);
      }
    }
  });
});
