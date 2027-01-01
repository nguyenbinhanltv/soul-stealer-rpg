/**
 * Plays the game's sounds and music through Web Audio.
 *
 * Browsers only allow sound after the player has touched the page, so nothing
 * exists until then. Later calls are safe at any time, with or without sound.
 */
import type { BiomeId, GameEvent, SimState } from '../game/types';
import { flags } from '../flags';
import { cueFor, cueForMark, pitchOf, type Cue } from './cues';
import { noiseSource, RATE } from './dsp';
import { Foils, type Foil } from '../engine/foils';
import type { Flute } from './flute';
import { Composer, sceneOf, type Scene } from './music';
import { voiceLimit, type VoicePriority } from './voices';
import type { SoundName } from './sounds';

export type OutputProfile = 'flat' | 'phone' | 'headphones';
// Small speakers lose the bottom octave. Cut bass before the limiter to leave
// headroom for attack cues. On headphones soften sharp transients above 4 kHz.
const EQ = {
  flat: [0, 0, 0],
  phone: [-5, 1.5, 0],
  headphones: [0, 0, -2],
} as const;

export type SoundLevel = 'off' | 'soft' | 'full';

const MASTER: Record<SoundLevel, number> = { off: 0, soft: 0.32, full: 1 };
const MUSIC = 0.75;
/** The music hears still water from below: highest pitch that gets through, in hertz, then when he hardly hears it himself, and with nothing in the way. */
const BELOW = 340;
const DIM = 2100;
const ABOVE = 20000;
/** Share of the music left while the game is paused, and while something is heard that matters more. */
const PAUSED = 0.4;
const ASIDE = 0.55;
/** For so many seconds the music steps aside for these. */
const MATTERS: Partial<Record<SoundName, number>> = { warn: 0.6, quake: 1, draft: 1, steel: 1, embers: 1, chimes: 0.8, roar: 1.2, gong: 2.4, triumph: 3, death: 3, gain: 1.2, merge: 1.6, dodge: 0.5 };
/** Effects playing at once before the less important ones are dropped. */
const CROWD = 24;
/** Notes are handed to the audio clock this many seconds early, so a slow frame does not break the beat. */
const AHEAD = 0.25;
/** Seconds without a soul before their scale starts again from the bottom. */
const SOUL_CHAIN = 0.9;
const SOUL_TOP = 12;

/** A mark that has been there for longer than this many seconds was drawn before anybody listened. */
const FRESH = 0.2;
/** A blow that breaks an attack off cuts higher, and one that does not falls dull. Both are further off than chance takes a cut. */
const MET: Record<Foil, number> = { foiled: 1.26, stands: 0.7 };

/** Milliseconds of work before the page gets a turn. */
const STINT = 12;

/** Level and centre pitch of the wind in each season. */
const WIND: Record<BiomeId, readonly [level: number, pitch: number]> = {
  spring: [0.02, 520],
  summer: [0.026, 700],
  autumn: [0.034, 420],
  winter: [0.055, 640],
};

/** Level of the rain in a storm. */
const RAIN = 0.05;

// A sluice, fired clay, a wooden clapper and the bronze drum. All use the
// existing effects bus so turning music down never silences these actions.
type WorkshopEffect = NonNullable<NonNullable<SimState['workshop']>['effect']>;
const WORKSHOP_CUES: Record<WorkshopEffect['type'], Cue> = {
  wash: { sound: 'dash', rate: 0.67, gain: 0.82 },
  break: { sound: 'frost', rate: 1.38, gain: 0.76 },
  turn: { sound: 'rim', rate: 0.83, gain: 1.2 },
  ring: { sound: 'taiko', rate: 1.12, gain: 1.1 },
  hit: { sound: 'stomp', rate: 1.36, gain: 0.64 },
  stamp: { sound: 'bell', rate: 1.41, gain: 1.2 },
};

/** Loudest point of the wind, and how long it blows, when a season passes at the end of a zone or is only switched. */
const GUST = [0.34, 3.3] as const;
const BREATH = [0.14, 2.2] as const;
/** How loud the wind of autumn is at its strongest. */
const GALE = 0.24;

/** Anything a player does that browsers may count as consent to sound. */
const GESTURES = ['pointerup', 'touchend', 'keydown', 'click'] as const;

/** A fader for the sound itself and one for what it sends to the reverb. */
interface Bus {
  dry: GainNode;
  wet: GainNode;
}

/** The nodes that live as long as the audio context. */
interface Mixer {
  context: AudioContext;
  output: GainNode;
  eq: BiquadFilterNode[];
  effects: Bus;
  music: Bus;
  /** Lies over the music and all that sounds with it. */
  veil: BiquadFilterNode;
  flute: Flute;
  wind: { gain: GainNode; band: BiquadFilterNode };
  drone: { gain: GainNode; tone: BiquadFilterNode };
  rain: GainNode;
}

export class Soundscape {
  private readonly samples = new Map<SoundName, Float32Array<ArrayBuffer>>();
  private readonly buffers = new Map<SoundName, AudioBuffer>();
  private readonly lastPlayed = new Map<string, number>();
  private readonly composer = new Composer();
  private readonly abort = new AbortController();
  /** Null until the first touch. The automated check listens in here. */
  private mixer: Mixer | null = null;
  private profile: OutputProfile = 'flat';

  setOutput(profile: OutputProfile): void {
    if (this.profile === profile) return;
    this.profile = profile;
    const mixer = this.mixer;
    if (!mixer) return;
    mixer.eq.forEach((node, i) => node.gain.setTargetAtTime(EQ[profile][i], mixer.context.currentTime, 0.025));
  }
  private bank: typeof import('./bank') | null = null;
  private playing = 0;
  private nextStep = 0;
  private biome: BiomeId | null = null;
  private tense: boolean | null = null;
  private raining = false;
  private heardTo = ABOVE;
  private paused = false;
  /** What the player wants of each, 0..1. */
  private readonly volumes = { music: 1, effects: 1 };
  private loudness = MUSIC;
  private asideUntil = 0;
  private asleep = false;
  private soulStep = 0;
  private lastSoul = 0;
  /** The last mark on the ground that it has looked at, and the moment of the run it did. */
  private mark = 0;
  private readonly foils = new Foils();
  private tick = 0;
  private workshopCue = 0;

  constructor(private volume: SoundLevel = 'full') {
    for (const type of GESTURES) window.addEventListener(type, this.wake, { signal: this.abort.signal, passive: true });
  }

  /** Makes every sound, in small steps so the loading screen keeps moving. */
  async prepare(): Promise<void> {
    // Some WebKit builds have WebGL but no Web Audio. Without a bank,
    // wake() stays inert on every gesture and the game can run silently.
    if (typeof AudioContext !== 'function') return;
    const bank = await import('./bank');
    const { SOUND_NAMES, soundOf } = bank;
    let pause = performance.now() + STINT;
    for (const name of SOUND_NAMES) {
      if (this.abort.signal.aborted) return;
      this.samples.set(name, soundOf(name).build());
      if (performance.now() < pause) continue;
      await new Promise((done) => setTimeout(done));
      pause = performance.now() + STINT;
    }
    if (!this.abort.signal.aborted) this.bank = bank;
  }

  get level(): SoundLevel {
    return this.volume;
  }

  setLevel(level: SoundLevel): void {
    this.volume = level;
    this.wake();
    const { mixer } = this;
    if (mixer) mixer.output.gain.setTargetAtTime(MASTER[level], mixer.context.currentTime, 0.05);
    this.settle();
  }

  /** How loud the music is, with wind and rain, and how loud all that happens in the fight: 0..1 each. */
  setVolumes(music: number, effects: number): void {
    Object.assign(this.volumes, { music, effects });
    const { mixer } = this;
    // The music follows with the next frame.
    if (mixer) for (const { gain } of [mixer.effects.dry, mixer.effects.wet]) gain.setTargetAtTime(effects, mixer.context.currentTime, 0.05);
  }

  /** Falls silent while the page is hidden. */
  sleep(on: boolean): void {
    this.asleep = on;
    this.settle();
  }

  setPaused(on: boolean): void {
    this.paused = on;
  }

  /** `unseen`: it happens beyond the edge of the picture. */
  onEvent(event: GameEvent, sim: Readonly<SimState>, unseen = false, delay = 0): void {
    const { mixer } = this;
    if (!mixer || mixer.context.state !== 'running') return;
    if (event.type === 'biome') this.gust(mixer, event.biome, event.passage, mixer.context.currentTime + delay);
    if (event.type === 'windRise' || event.type === 'windBlow') this.blow(mixer, sim.biome, event.type === 'windBlow', event.duration, mixer.context.currentTime + delay);
    const lands = flags.overhead && event.type === 'enemyWindup' ? sim.telegraphs.findLast(({ ownerId, time }) => ownerId === event.enemyId && time < FRESH)?.duration : undefined;
    const cue = cueFor(event, unseen, sim.calling, lands);
    const foil = flags.foils ? this.foils.read(event, sim.enemies) : null;
    if (cue && foil && event.type === 'hit' && !event.warded) cue.rate = (cue.rate ?? 1) * MET[foil];
    if (cue) this.effect(cue, sim.player.x, sim.biome, delay);
  }

  /** Spatial combat feedback is independent of which simulation produced the hit. */
  effect(cue: Cue, listenerX: number, biome: BiomeId, delay = 0, priority?: VoicePriority): void {
    const { mixer } = this;
    if (!mixer || mixer.context.state !== 'running') return;
    const now = mixer.context.currentTime + delay;
    const { sound } = cue;
    const { soundOf } = this.bank!;
    const key = priority ? priority + '/' + sound : sound;
    // Warnings are already deduplicated by attacker and impact tick. A shared
    // sample cooldown would silence a second attack coming from the other side.
    if (priority !== 'danger' && now - (this.lastPlayed.get(key) ?? -1) < soundOf(sound).rest) return;
    if (priority ? this.playing >= voiceLimit(priority) : this.playing >= CROWD && !soundOf(sound).vital) return;
    this.lastPlayed.set(key, now);
    this.asideUntil = Math.max(this.asideUntil, now + (MATTERS[sound] ?? 0));
    if (sound === 'soul') {
      this.soulStep = now - this.lastSoul < SOUL_CHAIN ? Math.min(SOUL_TOP, this.soulStep + 1) : 0;
      this.lastSoul = now;
      cue.rate = pitchOf(biome, this.soulStep);
    }
    this.play(mixer, mixer.effects, cue, now, cue.x === undefined ? 0 : cue.x - listenerX);
  }

  /** Once per frame: lays down the next notes and follows the season. */
  update(sim: Readonly<SimState>): void {
    // The effect stays visible for several ticks. Consume its number even
    // while sound is muted, so it can never repeat on the next frame.
    const shop = sim.workshop;
    const cue = shop?.cue ?? 0;
    if (cue !== this.workshopCue) {
      this.workshopCue = cue;
      const impact = shop?.effect;
      if (shop && impact && impact.until > shop.clock && !this.paused && !this.asleep && this.volume !== 'off') {
        this.effect({ ...WORKSHOP_CUES[impact.type], x: impact.x }, sim.player.x, sim.biome);
      }
    }
    const { mixer } = this;
    if (!mixer || mixer.context.state !== 'running') return;
    if (flags.overhead) this.listen(sim);
    if (flags.foils) this.foils.look(sim.enemies);
    const scene = sceneOf(sim);
    if (this.paused) Object.assign(scene, { mood: 'calm', ending: null });
    this.playScene(mixer, scene, sim.omen?.id === 'storm', sim.still.left > 0);
  }

  /** Lightning, spears and the figures of a lord are announced by nothing but what is drawn on the ground. */
  private listen(sim: Readonly<SimState>): void {
    const { telegraphs, tick, phase } = sim;
    // Another run counts from the start.
    const seen = tick < this.tick ? 0 : this.mark;
    this.tick = tick;
    this.mark = seen;
    for (const mark of telegraphs) {
      if (mark.id <= seen) continue;
      this.mark = Math.max(this.mark, mark.id);
      const cue = phase === 'playing' && mark.time < FRESH ? cueForMark(mark, sim) : null;
      if (cue) this.effect(cue, sim.player.x, sim.biome, cue.after);
    }
  }

  /** The open world shares the existing composer, context and effects bus.
   * A rest stops scheduling and fades both music sends, including wind. */
  updateField(scene?: Scene, volume = 0, still = false): void {
    this.volumes.music = scene ? volume : 0;
    const { mixer } = this;
    if (!mixer) return;
    if (!scene || !volume) {
      if (this.loudness) {
        for (const { gain } of [mixer.music.dry, mixer.music.wet])
          gain.setTargetAtTime(0, mixer.context.currentTime, 0.025);
        this.loudness = 0;
      }
      return;
    }
    if (mixer.context.state === 'running' && !this.asleep && this.volume !== 'off')
      this.playScene(mixer, scene, false, still);
  }

  private playScene(mixer: Mixer, scene: Scene, storm: boolean, still: boolean): void {
    const now = mixer.context.currentTime;
    this.follow(mixer, scene.biome, scene.mood === 'boss' || scene.mood === 'hush', now);
    this.pour(mixer, storm, now);
    this.hear(mixer, still ? BELOW : scene.faint && !this.paused ? DIM : ABOVE, now);
    this.stepAside(mixer, now);
    // After a long stop, carry on from here instead of catching up.
    if (this.nextStep < now) this.nextStep = now + 0.06;
    while (this.nextStep < now + AHEAD) {
      const { breaths, length, notes } = this.composer.next(scene);
      for (const note of notes) this.play(mixer, mixer.music, note, this.nextStep + note.delay, 0, note.held);
      for (const breath of breaths) mixer.flute.blow(breath, this.nextStep + breath.delay);
      this.nextStep += length;
    }
  }

  dispose(): void {
    this.abort.abort();
    // Closing rejects only when it is closed already.
    this.mixer?.context.close().catch(() => {});
    this.mixer = null;
    this.bank = null;
    this.buffers.clear();
    this.samples.clear();
  }

  /** On any touch of the page: browsers let nothing sound before. */
  readonly wake = (): void => {
    if (this.volume === 'off' || !this.bank || navigator.userActivation?.hasBeenActive === false) return;
    this.mixer ??= this.createMixer();
    // A phone call or another app can also stop the context, so every touch checks.
    this.settle();
  };

  /** Runs the context only while someone can hear it. */
  private settle(): void {
    const context = this.mixer?.context;
    if (!context || context.state === 'closed') return;
    const wanted = this.volume !== 'off' && !this.asleep;
    if (wanted === (context.state === 'running')) return;
    (wanted ? context.resume() : context.suspend()).catch(() => {});
  }

  private play(mixer: Mixer, bus: Bus, { sound, rate = 1, gain = 1 }: Cue, at: number, offset: number, held?: number): void {
    const { context } = mixer;
    const settings = this.bank!.soundOf(sound);
    const source = context.createBufferSource();
    source.buffer = this.bufferOf(context, sound);
    source.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * settings.vary);
    // Far off is quieter, and to one side; never only in one ear.
    const level = context.createGain();
    level.gain.value = (settings.gain * gain) / (1 + Math.abs(offset) * 0.05);
    const pan = context.createStereoPanner();
    pan.pan.value = Math.max(-0.7, Math.min(0.7, offset / 13));
    const send = context.createGain();
    send.gain.value = settings.echo;
    source.connect(level).connect(pan).connect(bus.dry);
    pan.connect(send).connect(bus.wet);
    const crowds = bus === mixer.effects;
    if (crowds) this.playing++;
    source.onended = () => {
      if (crowds) this.playing--;
      for (const node of [source, level, pan, send]) node.disconnect();
    };
    source.start(at);
    if (held !== undefined) {
      // A hand laid on the string.
      level.gain.setTargetAtTime(0, at + held, 0.05);
      source.stop(at + held + 0.4);
    }
  }

  private bufferOf(context: AudioContext, sound: SoundName): AudioBuffer {
    let buffer = this.buffers.get(sound);
    if (!buffer) {
      const samples = this.samples.get(sound)!;
      buffer = context.createBuffer(1, samples.length, RATE);
      buffer.copyToChannel(samples, 0);
      this.buffers.set(sound, buffer);
      this.samples.delete(sound);
    }
    return buffer;
  }

  /** A new season comes with a gust that rises, passes over and dies away. */
  private gust({ wind }: Mixer, biome: BiomeId, hard: boolean, now: number): void {
    const [level, pitch] = WIND[biome];
    const [peak, seconds] = hard ? GUST : BREATH;
    wind.gain.gain.cancelScheduledValues(now);
    wind.gain.gain.setTargetAtTime(peak, now, seconds * 0.18);
    wind.gain.gain.setTargetAtTime(level, now + seconds * 0.45, seconds * 0.3);
    wind.band.frequency.cancelScheduledValues(now);
    wind.band.frequency.setTargetAtTime(pitch * 1.9, now, seconds * 0.2);
    wind.band.frequency.setTargetAtTime(pitch, now + seconds * 0.45, seconds * 0.35);
    this.biome = biome;
  }

  /** The wind of autumn rises with the leaves, blows, and lies down again. */
  private blow({ wind }: Mixer, biome: BiomeId, hard: boolean, seconds: number, now: number): void {
    const [level, pitch] = WIND[biome];
    const swells = seconds * (hard ? 0.09 : 0.45);
    const { gain } = wind.gain;
    const { frequency } = wind.band;
    for (const [param, peak, calm] of [[gain, hard ? GALE : GALE * 0.4, level], [frequency, pitch * (hard ? 2 : 1.35), pitch]] as const) {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(peak, now, swells);
      // Should nothing follow, it lies down by itself.
      param.setTargetAtTime(calm, now + seconds * (hard ? 0.8 : 1.3), 0.5);
    }
  }

  /** Wind and drone change with the season, and darken for a boss. */
  private follow({ wind, drone }: Mixer, biome: BiomeId, tense: boolean, now: number): void {
    if (biome === this.biome && tense === this.tense) return;
    this.biome = biome;
    this.tense = tense;
    const [level, pitch] = WIND[biome];
    wind.gain.gain.setTargetAtTime(level, now, 1.5);
    wind.band.frequency.setTargetAtTime(pitch, now, 1.5);
    drone.gain.gain.setTargetAtTime(tense ? 0.075 : 0.045, now, 1);
    drone.tone.frequency.setTargetAtTime(tense ? 760 : 380, now, 1);
  }

  /** Rain sets in with the front of its season, and takes a while to stop. */
  private pour({ rain }: Mixer, on: boolean, now: number): void {
    if (on === this.raining) return;
    this.raining = on;
    rain.gain.setTargetAtTime(on ? RAIN : 0, now, 0.9);
  }

  /** In still water the music comes from far below, and rises with the pond. With little life left it is muffled. */
  private hear({ veil }: Mixer, highest: number, now: number): void {
    if (highest === this.heardTo) return;
    veil.frequency.setTargetAtTime(highest, now, highest === BELOW ? 0.03 : highest === DIM ? 0.5 : 0.16);
    this.heardTo = highest;
  }

  /** The music makes room for what matters more, and comes back slowly. */
  private stepAside({ music }: Mixer, now: number): void {
    const aside = now < this.asideUntil;
    const loudness = MUSIC * this.volumes.music * (this.paused ? PAUSED : 1) * (aside ? ASIDE : 1);
    if (loudness === this.loudness) return;
    for (const { gain } of [music.dry, music.wet]) gain.setTargetAtTime(loudness, now, aside ? 0.06 : 0.3);
    this.loudness = loudness;
  }

  private createMixer(): Mixer {
    const { ROOT, createFlute } = this.bank!;
    const context = new AudioContext({ latencyHint: 'interactive' });
    const output = new GainNode(context, { gain: MASTER[this.volume] });
    // Catches the moments when everything strikes at once.
    const limiter = new DynamicsCompressorNode(context, { threshold: -10, knee: 8, ratio: 12, attack: 0.002, release: 0.18 });
    const [bass, presence, treble] = EQ[this.profile];
    const eq = [
      new BiquadFilterNode(context, { type: 'lowshelf', frequency: 220, gain: bass }),
      new BiquadFilterNode(context, { type: 'peaking', frequency: 1800, Q: 0.8, gain: presence }),
      new BiquadFilterNode(context, { type: 'highshelf', frequency: 4000, gain: treble }),
    ];
    output.connect(eq[0]).connect(eq[1]).connect(eq[2]).connect(limiter).connect(context.destination);

    const echo = new ConvolverNode(context, { buffer: hall(context) });
    echo.connect(new GainNode(context, { gain: 0.5 })).connect(output);
    const veil = new BiquadFilterNode(context, { type: 'lowpass', frequency: ABOVE, Q: 0.5 });
    veil.connect(output);
    const bus = (gain: number, out: AudioNode): Bus => {
      const faders = { dry: new GainNode(context, { gain }), wet: new GainNode(context, { gain }) };
      faders.dry.connect(out);
      faders.wet.connect(echo);
      return faders;
    };
    const effects = bus(this.volumes.effects, output);
    const music = bus(MUSIC * this.volumes.music, veil);

    // Wind: endless noise through a band that slowly wanders.
    const air = new AudioBufferSourceNode(context, { buffer: noiseLoop(context), loop: true });
    const band = new BiquadFilterNode(context, { type: 'bandpass', frequency: 500, Q: 0.7 });
    const windGain = new GainNode(context, { gain: 0 });
    const gust = new OscillatorNode(context, { frequency: 0.07 });
    gust.connect(new GainNode(context, { gain: 170 })).connect(band.frequency);
    air.connect(band).connect(windGain).connect(music.dry);

    // Rain is the same noise with only its hiss left.
    const hiss = new BiquadFilterNode(context, { type: 'highpass', frequency: 1900, Q: 0.3 });
    const rain = new GainNode(context, { gain: 0 });
    air.connect(hiss).connect(rain).connect(music.dry);

    // Drone: root and fifth, each doubled slightly out of tune so they breathe.
    const low = new BiquadFilterNode(context, { type: 'lowpass', frequency: 380, Q: 0.4 });
    const droneGain = new GainNode(context, { gain: 0 });
    const voices = [ROOT / 4, ROOT / 4 + 0.21, (ROOT / 4) * 1.5, (ROOT / 4) * 1.5 + 0.17, ROOT / 2].map(
      (frequency, i) => new OscillatorNode(context, { type: i % 2 ? 'triangle' : 'sawtooth', frequency }),
    );
    for (const voice of voices) voice.connect(low);
    low.connect(droneGain).connect(music.dry);
    for (const source of [air, gust, ...voices]) source.start();

    // Everything set before belongs to the old silence.
    this.biome = null;
    this.heardTo = ABOVE;
    this.loudness = MUSIC * this.volumes.music;
    this.asideUntil = 0;
    this.raining = false;
    this.nextStep = 0;
    const flute = createFlute(context, air, music.dry, music.wet);
    return { context, output, eq, effects, music, veil, flute, rain, wind: { gain: windGain, band }, drone: { gain: droneGain, tone: low } };
  }
}

/** The room the pond lies in: two seconds of fading noise, different in each ear. */
function hall(context: AudioContext): AudioBuffer {
  const length = Math.round(context.sampleRate * 2);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const noise = noiseSource(81 + channel);
    const data = buffer.getChannelData(channel);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // High notes fade first, as they do over water.
      soft += (noise() - soft) * (0.55 - 0.42 * t);
      data[i] = soft * (1 - t) * Math.exp(-4.2 * t);
    }
  }
  return buffer;
}

/** Four seconds of noise whose end runs into its beginning. */
function noiseLoop(context: AudioContext): AudioBuffer {
  const length = context.sampleRate * 4;
  const overlap = Math.round(context.sampleRate * 0.25);
  const noise = noiseSource(91);
  const raw = Float32Array.from({ length: length + overlap }, noise);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const mix = i < overlap ? i / overlap : 1;
    data[i] = raw[i] * Math.sqrt(mix) + (i < overlap ? raw[length + i] * Math.sqrt(1 - mix) : 0);
  }
  return buffer;
}
