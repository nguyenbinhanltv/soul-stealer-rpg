/** Writes the score step by step. It knows nothing of audio, so it can be tested. */
import type { BiomeId, LordKind, SimState } from '../game/types';
import { lordOf } from '../game/signs';
import { pitchOf, type Cue } from './cues';
import { FIGHT, HOMECOMING, LAMENT, PULSE, SEASONS, THEMES, type Air, type Beat, type Phrase } from './themes';

/** `hush`: a lord is on his knees, or the clouds close over him, and everything waits for the stroke. */
export type Mood = 'calm' | 'fight' | 'boss' | 'hush';

/** What the music hears of the game. */
export interface Scene {
  biome: BiomeId;
  mood: Mood;
  /** Whose theme it is, for as long as the mood is `boss`. */
  lord: LordKind;
  /** The lord has lost half his strength. */
  late: boolean;
  /** 0 with a few foes about, 1 with a crowd, 2 with a crowd all round him. */
  heat: number;
  /** There is little life left in him. */
  faint: boolean;
  /** What has just ended: a wave that he has won, or his life. */
  ending: 'won' | 'lost' | null;
}

/** Metres within which a foe counts in full, and what it counts further off. */
const NEAR = 7;
const FAR = 0.4;
/** What an elite counts for, somebody heavy, and a fervor that burns high. */
const ELITE = 2;
const HEAVY = 1.8;
const FERVOR = 4;
/** From here on it is a crowd, and from here on it is all round him. */
const HEATS = [4, 9] as const;
const FAINT = 0.3;

export function heatOf({ enemies, player, soul }: Pick<SimState, 'enemies' | 'player' | 'soul'>): number {
  let crowd = soul.fervor * FERVOR;
  for (const { x, z, hp, kind, trait } of enemies) {
    if (hp <= 0) continue;
    const weight = (trait ? ELITE : 1) * (kind === 'brute' || kind === 'gate' ? HEAVY : 1);
    crowd += weight * (Math.hypot(x - player.x, z - player.z) < NEAR ? 1 : FAR);
  }
  return HEATS.filter((from) => crowd >= from).length;
}

export function sceneOf(state: Readonly<SimState>): Scene {
  const { biome, boss, enemies, myriad, phase, player, seed, wave } = state;
  const lord = boss ? enemies.find(({ id }) => id === boss.enemyId) : undefined;
  const playing = phase === 'playing';
  const { ordeal } = state;
  const mood = !playing ? 'calm' : ordeal ? (ordeal.phase === 'falls' ? 'fight' : ordeal.phase === 'gathers' ? 'hush' : 'calm') : lord && lord.kneels > 0 ? 'hush' : wave.phase === 'boss' ? 'boss' : wave.phase === 'fighting' ? 'fight' : 'calm';
  return {
    biome,
    mood,
    // The drums know who is coming before he stands on the water.
    lord: lord && lord.kind in THEMES ? (lord.kind as LordKind) : lordOf(seed, wave.number),
    late: boss?.phase === 2,
    heat: myriad.active ? HEATS.length : ordeal ? 1 : heatOf(state),
    faint: playing && player.hp > 0 && player.hp < player.maxHp * FAINT,
    ending: phase === 'dead' ? 'lost' : playing && wave.phase === 'cleared' ? 'won' : null,
  };
}

export interface Note extends Cue {
  /** Seconds after the step. */
  delay: number;
  /** Seconds until the note is damped; left out, it rings on. */
  held?: number;
}

/** A note of the flute. */
export interface Breath {
  /** Pitch, and the one it slides in from. Relative to the root. */
  rate: number;
  from?: number;
  seconds: number;
  gain: number;
  delay: number;
}

export interface Step {
  notes: Note[];
  breaths: Breath[];
  /** Seconds until the next one. */
  length: number;
}

const STEPS = 16;
/** Bars of two that a fight has to stay cooler before the music believes it. */
const COOLS = 2;
/** Everything on the flute sounds this much softer below its middle, where it has less breath. */
const LOW = 0.8;
/** Seconds between two beats of his heart when nothing else gives a measure, and between those of a lord on his knees. */
const HUSH = 0.32;

export class Composer {
  private step = 0;
  private phrase: Phrase | null = null;
  private air: Air | null = null;
  private mood: Mood = 'calm';
  private lord: LordKind | null = null;
  private heat = 0;
  private cooler = 0;
  private last = -1;
  private turn = 0;
  /** What the season has given him last: a string, the flute, or nothing. */
  private spoke: 'string' | 'flute' | null = null;

  constructor(private readonly random: () => number = Math.random) {}

  next(scene: Scene): Step {
    const { biome, mood } = scene;
    const lord = mood === 'boss' ? scene.lord : null;
    const before = this.mood;
    const turns = mood !== before || lord !== this.lord;
    if (turns) {
      // A fight does not wait for the bar to end.
      this.mood = mood;
      this.lord = lord;
      this.step = 0;
      this.turn = 0;
      this.heat = scene.heat;
      this.phrase = this.air = null;
      if (mood === 'calm' && scene.ending === 'lost') this.air = LAMENT;
      else if (scene.ending === 'won' && (before === 'boss' || before === 'hush')) this.air = HOMECOMING;
    }
    const step = this.step;
    this.step = (step + 1) % STEPS;
    switch (mood) {
      case 'boss':
        return this.playLord(scene, step);
      case 'hush':
        return this.playHush(biome, step);
      default:
        return this.playSeason(scene, step, turns && this.air !== null);
    }
  }

  // --- The seasons ------------------------------------------------------------------

  /** `written`: what the flute plays in these two bars has been settled by what has just happened. */
  private playSeason({ biome, mood, heat, faint }: Scene, step: number, written: boolean): Step {
    const season = SEASONS[biome];
    const fight = mood === 'fight';
    if (step === 0) {
      if (fight) this.follow(heat);
      if (!written) this.choose(season, fight);
    }
    const out: Step = { notes: [], breaths: [], length: season.pace };
    if (fight) {
      const { drums, bass } = FIGHT[this.heat];
      this.drum(out, drums, step, 0.62 + this.heat * 0.12, 1);
      this.bass(out, biome, bass[step], 0.75, this.heat > 0 ? season.pace * 1.4 : undefined);
    } else if (step === 0 || step === 8) this.bass(out, biome, step === 0 ? 0 : -2, 0.7);
    if (faint) this.pulse(out, step);
    const degree = this.phrase?.[step] ?? null;
    if (degree !== null) {
      const rate = pitchOf(biome, degree + season.octave);
      this.pluck(out, season.voice, rate, 0.7);
      // Where it is hottest every note is struck again at once, as on a lute.
      if (fight && this.heat === 2) this.pluck(out, season.voice, rate, 0.42, season.pace / 2);
    }
    this.blow(out, biome, step, fight ? 0.8 : 1);
    return out;
  }

  /** The music heats up with the next bar, and cools down only when it has been quieter for a while. */
  private follow(heat: number): void {
    this.cooler = heat < this.heat ? this.cooler + 1 : 0;
    if (heat > this.heat) this.heat = heat;
    else if (this.cooler >= COOLS) {
      this.heat--;
      this.cooler = 0;
    }
  }

  /** The string or the flute, never the same tune twice in a row, and now and then neither of them. */
  private choose({ airs, phrases }: (typeof SEASONS)[BiomeId], fight: boolean): void {
    this.phrase = this.air = null;
    const dice = this.random();
    const rests = fight ? 0 : 0.3;
    if (this.spoke !== null && dice < rests) {
      this.spoke = null;
      return;
    }
    this.spoke = this.spoke === 'string' && dice > (fight ? 0.75 : 0.5) ? 'flute' : 'string';
    const from: readonly unknown[] = this.spoke === 'flute' ? airs : phrases;
    let pick = Math.floor(this.random() * from.length);
    if (pick === this.last) pick = (pick + 1) % from.length;
    this.last = pick;
    if (this.spoke === 'flute') this.air = airs[pick];
    else this.phrase = phrases[pick];
  }

  // --- The lords ---------------------------------------------------------------------

  private playLord({ biome, lord, late, faint }: Scene, step: number): Step {
    const theme = THEMES[lord];
    const half = late ? 1 : 0;
    const { airs, damp, mirror, octave, tune, voice, waits } = theme;
    if (step === 0) {
      this.air = waits && !late ? null : this.turn % 2 === 1 || !waits ? airs[Math.floor(this.turn / 2) % airs.length] : null;
      this.phrase = tune[this.turn % tune.length];
      this.turn++;
    }
    const pace = theme.pace[half];
    const out: Step = { notes: [], breaths: [], length: pace };
    this.drum(out, theme.drums[half], step, 0.95, theme.skin);
    this.bass(out, biome, theme.bass[half][step], 0.9, pace * 1.5);
    if (faint) this.pulse(out, step);
    const { phrase } = this;
    if (phrase && !faint) {
      // A short phrase comes twice where it is answered while it still sounds.
      const said = mirror ? (step < phrase.length || late ? phrase[step % phrase.length] : null) : phrase[step];
      if (said !== null) this.pluck(out, voice, pitchOf(biome, said + octave), damp ? 0.5 : 0.8, 0, damp && damp * pace);
      if (mirror && step >= mirror.after[half]) {
        const answer = phrase[(step - mirror.after[half]) % phrase.length];
        if (answer !== null) this.pluck(out, voice, pitchOf(biome, mirror.axis - answer - 5), 0.75);
      }
    }
    this.blow(out, biome, step, 1);
    return out;
  }

  /** Nothing but the heart of a lord who is about to die, and one long breath above it. */
  private playHush(biome: BiomeId, step: number): Step {
    const out: Step = { notes: [], breaths: [], length: HUSH };
    if (step % 5 === 0) out.notes.push({ sound: 'taiko', rate: 0.62, gain: 0.9, delay: 0 });
    if (step % 5 === 1) out.notes.push({ sound: 'taiko', rate: 0.56, gain: 0.55, delay: 0 });
    if (step === 2) out.breaths.push({ rate: pitchOf(biome, 5), from: pitchOf(biome, 6), seconds: HUSH * 12, gain: 0.55, delay: 0 });
    return out;
  }

  // --- The instruments ---------------------------------------------------------------

  /** Nobody strikes on the dot. */
  private human(): number {
    return this.random() * 0.018;
  }

  private drum({ notes, length }: Step, beat: Beat, step: number, gain: number, skin: number): void {
    for (const half of [0, 1]) {
      const stroke = beat[step * 2 + half];
      const delay = (half * length) / 2 + this.human();
      if (stroke === 'O') notes.push({ sound: 'taiko', rate: skin, gain: gain * (step === 0 ? 1.1 : 0.9), delay });
      else if (stroke === 'o') notes.push({ sound: 'taiko', rate: skin * 1.12, gain: gain * 0.5, delay });
      else if (stroke === 'x') notes.push({ sound: 'rim', gain: 0.6 + this.random() * 0.4, delay });
    }
  }

  private pulse({ notes, length }: Step, step: number): void {
    if (step % 8 !== 0) return;
    PULSE.forEach((at, i) => notes.push({ sound: 'taiko', rate: 0.6, gain: i ? 0.5 : 0.8, delay: Math.min(0.3, at * length) }));
  }

  private bass({ notes }: Step, biome: BiomeId, degree: number | null, gain: number, held?: number): void {
    if (degree !== null) notes.push({ sound: 'bassString', rate: pitchOf(biome, degree), gain, delay: this.human(), held });
  }

  private pluck({ notes }: Step, sound: 'string' | 'bell', rate: number, gain: number, delay = 0, held?: number): void {
    notes.push({ sound, rate, gain: gain + this.random() * 0.25, delay: delay + this.human(), held });
  }

  private blow({ breaths, length }: Step, biome: BiomeId, step: number, gain: number): void {
    for (const [at, degree, steps, from] of this.air ?? []) {
      if (at !== step) continue;
      breaths.push({
        rate: pitchOf(biome, degree),
        from: from === undefined ? undefined : pitchOf(biome, from),
        seconds: steps * length,
        gain: gain * (degree < 5 ? LOW : 1),
        delay: this.human(),
      });
    }
  }
}
