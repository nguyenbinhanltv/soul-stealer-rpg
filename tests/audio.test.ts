import { describe, expect, it } from 'vitest';
import { cueFor, pitchOf, SCALES } from '../src/audio/cues';
import { RATE } from '../src/audio/dsp';
import { Composer, heatOf, sceneOf, type Scene, type Step } from '../src/audio/music';
import { SOUND_NAMES, SOUNDS, soundOf } from '../src/audio/sounds';
import { FIGHT, HOMECOMING, LAMENT, SEASONS, THEMES } from '../src/audio/themes';
import { BIOME_ORDER } from '../src/game/config';
import type { LordKind } from '../src/game/types';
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
    expect(seconds).toBeLessThan(66);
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
    expect(windup('slam')).toMatchObject({ sound: 'quake', x: 3 });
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

const LORDS = Object.keys(THEMES) as LordKind[];
const CALM: Scene = { biome: 'spring', mood: 'calm', lord: 'warden', late: false, heat: 0, faint: false, ending: null };
const composer = (seed = 7) => new Composer(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
/** So many bars of two, from a composer of its own unless one is given. */
const play = (scene: Partial<Scene>, rounds = 1, by = composer()): Step[] => Array.from({ length: 16 * rounds }, () => by.next({ ...CALM, ...scene }));
const notesOf = (steps: readonly Step[], ...sounds: string[]) => steps.flatMap(({ notes }) => notes).filter(({ sound }) => sounds.includes(sound));
const breathsOf = (steps: readonly Step[]) => steps.flatMap(({ breaths }) => breaths);

describe('the score', () => {
  it('every pattern fills its two bars, and every phrase of the reflection half of them', () => {
    const phrases = [...Object.values(SEASONS).flatMap((season) => season.phrases), ...FIGHT.map(({ bass }) => bass), ...LORDS.flatMap((lord) => [...THEMES[lord].bass, ...(THEMES[lord].mirror ? [] : THEMES[lord].tune)])];
    for (const phrase of phrases) expect(phrase).toHaveLength(16);
    for (const phrase of THEMES.rival.tune) expect(phrase).toHaveLength(8);
    for (const beat of [...FIGHT.map(({ drums }) => drums), ...LORDS.flatMap((lord) => THEMES[lord].drums)]) expect(beat).toMatch(/^[Oox.]{32}$/);
  });

  it('no tune asks for two breaths at once', () => {
    const airs = [HOMECOMING, LAMENT, ...Object.values(SEASONS).flatMap((season) => season.airs), ...LORDS.flatMap((lord) => THEMES[lord].airs)];
    for (const air of airs) air.forEach(([at, , steps], i) => expect(at + steps, JSON.stringify(air)).toBeLessThanOrEqual(i + 1 < air.length ? air[i + 1][0] : 16));
  });

  it('stays in reach of every instrument, whoever is there and whatever the season', () => {
    for (const biome of BIOME_ORDER) {
      const scenes: Partial<Scene>[] = [{}, ...[0, 1, 2].map((heat) => ({ mood: 'fight', heat }) as const), { mood: 'hush' }, ...LORDS.flatMap((lord) => [false, true].map((late) => ({ mood: 'boss', lord, late }) as const))];
      for (const scene of scenes) {
        const steps = play({ biome, faint: scene.late, ...scene }, 24);
        for (const { rate = 1, gain = 1, delay } of steps.flatMap(({ notes }) => notes)) {
          expect(rate).toBeGreaterThanOrEqual(0.4);
          expect(rate).toBeLessThanOrEqual(4.5);
          expect(gain).toBeLessThanOrEqual(1.25);
          expect(delay).toBeGreaterThanOrEqual(0);
        }
        // A flute as long as an arm has nothing below D4, and only squeaks far above D7.
        for (const { rate, seconds } of breathsOf(steps)) {
          expect(rate).toBeGreaterThanOrEqual(1);
          expect(rate).toBeLessThanOrEqual(8);
          expect(seconds).toBeGreaterThan(0.15);
        }
      }
    }
  });
});

describe('the seasons', () => {
  it('leave silence between the notes, and the string and the flute take turns', () => {
    for (const biome of BIOME_ORDER) {
      const steps = play({ biome }, 60);
      const melody = notesOf(steps, 'string', 'bell');
      expect(melody.length).toBeGreaterThan(steps.length * 0.05);
      expect(melody.length + breathsOf(steps).length).toBeLessThan(steps.length * 0.4);
      expect(breathsOf(steps).length).toBeGreaterThan(steps.length * 0.02);
      // Never both at once.
      for (let bar = 0; bar < steps.length; bar += 16) {
        const round = steps.slice(bar, bar + 16);
        expect(Math.min(notesOf(round, 'string', 'bell').length, breathsOf(round).length)).toBe(0);
      }
      expect(notesOf(steps, 'taiko', 'rim')).toHaveLength(0);
    }
  });

  it('drum in a fight, harder as it gets hotter', () => {
    const strokes = [0, 1, 2].map((heat) => notesOf(play({ mood: 'fight', heat }, 8), 'taiko', 'rim').length);
    expect(strokes[0]).toBeGreaterThan(0);
    expect(strokes[1]).toBeGreaterThan(strokes[0] * 1.4);
    expect(strokes[2]).toBeGreaterThan(strokes[1] * 1.3);
  });

  it('heat up with the next bar, and cool down only after a while', () => {
    const by = composer();
    const bars = (heat: number, rounds: number) => Array.from({ length: rounds }, () => notesOf(play({ mood: 'fight', heat }, 1, by), 'taiko').length);
    const [quiet] = bars(0, 1);
    const [hot] = bars(2, 1);
    expect(hot).toBeGreaterThan(quiet * 2);
    // One bar with fewer foes about changes nothing.
    expect(bars(0, 1)).toEqual([hot]);
    const cooling = bars(0, 5);
    expect(cooling[0]).toBeLessThan(hot);
    expect(cooling.at(-1)).toBe(quiet);
  });

  it('a fight does not wait for the bar to end', () => {
    const by = composer();
    for (let i = 0; i < 5; i++) by.next(CALM);
    expect(notesOf([by.next({ ...CALM, mood: 'fight' })], 'taiko')).toHaveLength(1);
  });

  it('his pulse is heard when there is little life left in him', () => {
    const steps = (faint: boolean) => notesOf(play({ mood: 'fight', faint }, 4), 'taiko');
    expect(steps(true).length - steps(false).length).toBe(4 * 4);
  });
});

describe('the lords', () => {
  it('each has a theme of its own, and drives harder once he has lost half his strength', () => {
    const themes = LORDS.map((lord) => play({ mood: 'boss', lord }, 6));
    const print = (steps: readonly Step[]) => JSON.stringify(steps.map(({ notes, length }) => [length, notes.filter(({ sound }) => sound !== 'rim').map(({ sound, rate }) => [sound, rate])]));
    expect(new Set(themes.map(print)).size).toBe(LORDS.length);
    LORDS.forEach((lord, i) => {
      const late = play({ mood: 'boss', lord, late: true }, 6);
      expect(late[0].length, lord).toBeLessThan(themes[i][0].length);
      expect(notesOf(late, 'taiko', 'rim').length, lord).toBeGreaterThan(notesOf(themes[i], 'taiko', 'rim').length * 1.2);
    });
  });

  it('the reflection answers with the same tune upside down', () => {
    const degrees = (steps: readonly Step[]) => steps.map(({ notes }) => notes.filter(({ sound }) => sound === 'string').map(({ rate = 1 }) => Array.from({ length: 30 }, (_, i) => i - 10).find((degree) => Math.abs(pitchOf('spring', degree) - rate) < 1e-6)!));
    const early = degrees(play({ mood: 'boss', lord: 'rival' }));
    for (let step = 0; step < 8; step++) {
      expect(early[step + 8]).toHaveLength(early[step].length);
      // As far below the middle as he was above it, and an octave lower.
      if (early[step].length) expect(early[step + 8][0]).toBe(5 - early[step][0]);
    }
    // Later it does not let him finish.
    const late = degrees(play({ mood: 'boss', lord: 'rival', late: true }));
    expect(late.some((notes) => notes.length === 2)).toBe(true);
  });

  it('on his knees there is only a heart that beats, and one long breath', () => {
    const steps = play({ mood: 'hush' });
    expect(notesOf(steps, 'string', 'bell', 'bassString', 'rim')).toHaveLength(0);
    expect(notesOf(steps, 'taiko').length).toBeGreaterThan(4);
    expect(breathsOf(steps)).toHaveLength(1);
    expect(breathsOf(steps)[0].seconds).toBeGreaterThan(3);
  });

  it('the tune comes home once when he is down, and there is a lament for the ronin', () => {
    const after = (before: Partial<Scene>, then: Partial<Scene>) => {
      const by = composer();
      play(before, 1, by);
      return breathsOf(play(then, 1, by));
    };
    const home = after({ mood: 'hush' }, { ending: 'won' });
    expect(home).toHaveLength(HOMECOMING.length);
    expect(home.at(-1)!.rate).toBeCloseTo(2);
    expect(after({ mood: 'boss' }, { ending: 'lost' })).toHaveLength(LAMENT.length);
    // Neither when the game is only paused, nor again two bars later.
    expect(after({ mood: 'boss' }, {})).not.toHaveLength(HOMECOMING.length);
    const by = composer();
    play({ mood: 'boss' }, 1, by);
    const rounds = Array.from({ length: 8 }, () => JSON.stringify(breathsOf(play({ ending: 'won' }, 1, by)).map(({ rate }) => rate)));
    expect(rounds.filter((round) => round === rounds[0])).toHaveLength(1);
  });
});

describe('what the music hears', () => {
  it('counts who is close, who is an elite, and how high his fervor burns', () => {
    const field = new Field();
    const heat = () => heatOf(field.state);
    expect(heat()).toBe(0);
    for (let i = 0; i < 4; i++) field.dummy('husk', 11, i - 2);
    // Four of them, but far away.
    expect(heat()).toBe(0);
    for (let i = 0; i < 4; i++) field.dummy('husk', 2, i - 2);
    expect(heat()).toBe(1);
    field.state.soul.fervor = 1;
    expect(heat()).toBe(2);
    field.state.enemies.forEach((enemy) => (enemy.hp = 0));
    field.state.soul.fervor = 0;
    expect(heat()).toBe(0);
  });

  it('knows whose turn it is, his second half, his knees, and how the ronin is', () => {
    const field = new Field();
    const { sim, state } = field;
    expect(sceneOf(state)).toMatchObject({ mood: 'calm', faint: false, ending: null });
    state.seed = 0;
    // The five pond themes still play in the same order, interleaved with the four workshop bosses.
    for (const [wave, lord] of [[5, 'warden'], [15, 'rival'], [25, 'dragon'], [35, 'giant'], [45, 'fox']] as const) {
      sim.debug.gotoWave(wave);
      field.until(() => state.boss !== null);
      expect(sceneOf(state)).toMatchObject({ mood: 'boss', lord, late: false });
    }
    state.boss!.phase = 2;
    expect(sceneOf(state).late).toBe(true);
    state.enemies.find(({ id }) => id === state.boss!.enemyId)!.kneels = 3;
    expect(sceneOf(state).mood).toBe('hush');
    state.player.hp = state.player.maxHp * 0.2;
    expect(sceneOf(state).faint).toBe(true);
    state.phase = 'dead';
    expect(sceneOf(state)).toMatchObject({ mood: 'calm', faint: false, ending: 'lost' });
  });
});
