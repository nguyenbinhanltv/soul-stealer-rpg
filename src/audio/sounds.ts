/** Every sound of the game: how it is made and how it is played. */
import { air, BELL, buffer, finish, GONG, METAL, pluck, ring, tone } from './dsp';

/** The root of everything pitched, D4. Music, souls and fanfares share it, so they never clash. */
export const ROOT = 293.66;

type Buffer = Float32Array<ArrayBuffer>;

function make(seconds: number, ...layers: ((out: Buffer) => void)[]): Buffer {
  const out = buffer(seconds);
  for (const layer of layers) layer(out);
  return finish(out);
}

/** Bells climbing the notes that every season's scale has in common: root, fifth, octave. */
const climb = (out: Buffer, start: number, step: number, notes: readonly number[], decay: number) =>
  notes.forEach((semitones, i) => ring(out, { at: start + i * step, gain: 0.5, decay, pitch: ROOT * 2 ** (semitones / 12), partials: BELL }));

/** Seconds until the warnings that rise with a blow are at their loudest. */
export const STRUCK = 0.9;

interface Sound {
  build(): Buffer;
  /** Playback level. */
  gain: number;
  /** Shortest time between two of them, in seconds, so a crowd does not become a wall of noise. */
  rest: number;
  /** Random change of pitch, as a fraction, so repeats do not sound mechanical. */
  vary: number;
  /** Share sent to the reverb. */
  echo: number;
  /** Heard even when many sounds already play. */
  vital?: boolean;
}

export const SOUNDS = {
  // --- Katana -------------------------------------------------------------------
  slash: {
    build: () => make(0.3, (o) => air(o, { seed: 11, gain: 1, attack: 0.05, decay: 0.05, from: 700, via: 3400, to: 1100, sweep: 0.22, focus: 1.3 })),
    gain: 0.2, rest: 0.08, vary: 0.07, echo: 0.08,
  },
  heavySlash: {
    build: () => make(0.42, (o) => air(o, { seed: 12, gain: 1, attack: 0.07, decay: 0.08, from: 420, via: 2600, to: 500, sweep: 0.3, focus: 1.1 }), (o) => tone(o, { gain: 0.3, attack: 0.05, decay: 0.08, from: 210, to: 90, glide: 0.1 })),
    gain: 0.28, rest: 0.08, vary: 0.05, echo: 0.12,
  },
  cut: {
    build: () => make(0.16, (o) => air(o, { seed: 13, gain: 1, attack: 0.001, decay: 0.022, from: 3200, to: 900, sweep: 0.07, focus: 0.8 }), (o) => tone(o, { gain: 0.7, attack: 0.001, decay: 0.035, from: 240, to: 95, glide: 0.02, grit: 0.4 })),
    gain: 0.3, rest: 0.045, vary: 0.1, echo: 0.06,
  },
  crit: {
    build: () => make(0.6, (o) => air(o, { seed: 14, gain: 0.8, attack: 0.001, decay: 0.03, from: 5200, to: 1200, sweep: 0.08 }), (o) => ring(o, { gain: 0.8, decay: 0.14, pitch: 1730, partials: METAL }), (o) => tone(o, { gain: 0.7, attack: 0.001, decay: 0.06, from: 200, to: 70, glide: 0.03, grit: 0.5 })),
    gain: 0.34, rest: 0.09, vary: 0.05, echo: 0.2,
  },
  /** Souls have reached the point of the katana. */
  brim: {
    build: () => make(0.7, (o) => ring(o, { gain: 0.8, attack: 0.03, decay: 0.16, pitch: 1175, partials: METAL }), (o) => climb(o, 0.02, 0.05, [19, 24], 0.2), (o) => air(o, { seed: 15, gain: 0.25, attack: 0.12, decay: 0.1, from: 2400, to: 6400, sweep: 0.24, focus: 3 })),
    gain: 0.2, rest: 0.5, vary: 0, echo: 0.45, vital: true,
  },
  /** They all leave it at once. */
  crescent: {
    build: () => make(0.85, (o) => air(o, { seed: 16, gain: 1, attack: 0.02, decay: 0.16, from: 620, via: 4400, to: 380, sweep: 0.5, focus: 1.2 }), (o) => tone(o, { gain: 0.8, attack: 0.003, decay: 0.2, from: 230, to: 58, glide: 0.07, grit: 0.35 }), (o) => climb(o, 0.03, 0.05, [12, 7, 0], 0.2)),
    gain: 0.44, rest: 0.2, vary: 0.03, echo: 0.4, vital: true,
  },
  // --- Flying blades --------------------------------------------------------------
  volley: {
    build: () => make(0.75, (o) => air(o, { seed: 21, gain: 1, attack: 0.16, decay: 0.12, from: 320, via: 1500, to: 3600, sweep: 0.4, focus: 1.6 }), (o) => ring(o, { at: 0.16, gain: 0.35, decay: 0.16, pitch: 1175, partials: METAL })),
    gain: 0.34, rest: 0.2, vary: 0.03, echo: 0.25, vital: true,
  },
  launch: {
    build: () => make(0.34, (o) => air(o, { seed: 22, gain: 1, attack: 0.012, decay: 0.06, from: 5200, via: 3000, to: 1000, sweep: 0.2, focus: 2.4 }), (o) => ring(o, { gain: 0.3, decay: 0.07, pitch: 2350, partials: METAL })),
    gain: 0.2, rest: 0.035, vary: 0.12, echo: 0.15,
  },
  pierce: {
    build: () => make(0.4, (o) => air(o, { seed: 23, gain: 0.9, attack: 0.001, decay: 0.02, from: 6000, to: 1800, sweep: 0.05 }), (o) => tone(o, { gain: 0.9, attack: 0.001, decay: 0.07, from: 420, to: 110, glide: 0.02, grit: 0.5 }), (o) => ring(o, { gain: 0.3, decay: 0.09, pitch: 1960, partials: METAL })),
    gain: 0.3, rest: 0.05, vary: 0.08, echo: 0.15,
  },
  boom: {
    build: () => make(0.93, (o) => tone(o, { gain: 1, attack: 0.002, decay: 0.2, from: 150, to: 44, glide: 0.05, grit: 0.5 }), (o) => air(o, { seed: 24, gain: 0.8, attack: 0.002, decay: 0.09, from: 1600, to: 160, sweep: 0.25, focus: 0.6 })),
    gain: 0.5, rest: 0.07, vary: 0.06, echo: 0.22,
  },
  recall: {
    build: () => make(0.6, (o) => air(o, { seed: 25, gain: 1, attack: 0.36, decay: 0.05, from: 3800, via: 1500, to: 2600, sweep: 0.42, focus: 2 })),
    gain: 0.26, rest: 0.2, vary: 0.03, echo: 0.2,
  },
  catch: {
    build: () => make(0.22, (o) => ring(o, { gain: 1, decay: 0.045, pitch: 1480, partials: METAL }), (o) => air(o, { seed: 26, gain: 0.4, attack: 0.001, decay: 0.01, from: 4200, to: 2400, sweep: 0.03 })),
    gain: 0.12, rest: 0.05, vary: 0.1, echo: 0.1,
  },
  cleave: {
    build: () => make(1.08, (o) => air(o, { seed: 27, gain: 1, attack: 0.03, decay: 0.13, from: 900, via: 3800, to: 500, sweep: 0.36, focus: 1.1 }), (o) => tone(o, { gain: 0.9, attack: 0.004, decay: 0.2, from: 180, to: 52, glide: 0.06, grit: 0.4 }), (o) => ring(o, { gain: 0.35, decay: 0.3, pitch: 1175, partials: METAL })),
    gain: 0.46, rest: 0.2, vary: 0.03, echo: 0.3, vital: true,
  },
  /** Enough fervor for the blade wheel. */
  kindled: {
    build: () => make(1.3, (o) => climb(o, 0, 0.07, [12, 19], 0.32), (o) => air(o, { seed: 28, gain: 0.2, attack: 0.1, decay: 0.12, from: 1800, to: 5200, sweep: 0.3, focus: 2.6 })),
    gain: 0.2, rest: 1, vary: 0, echo: 0.55, vital: true,
  },
  wheel: {
    build: () => make(1.7, (o) => ring(o, { gain: 0.7, decay: 0.45, pitch: ROOT / 2, partials: GONG }), (o) => air(o, { seed: 29, gain: 1, attack: 0.3, decay: 0.17, from: 260, via: 1300, to: 2900, sweep: 0.6, focus: 1.5 }), (o) => ring(o, { at: 0.12, gain: 0.3, decay: 0.25, pitch: 1175, partials: METAL })),
    gain: 0.42, rest: 0.4, vary: 0, echo: 0.35, vital: true,
  },
  /** Half a turn of the wheel. */
  whirl: {
    build: () => make(0.5, (o) => air(o, { seed: 30, gain: 1, attack: 0.13, decay: 0.07, from: 480, via: 1900, to: 560, sweep: 0.34, focus: 1.5 })),
    gain: 0.2, rest: 0.12, vary: 0.05, echo: 0.12,
  },
  lock: {
    build: () => make(0.09, (o) => ring(o, { gain: 1, decay: 0.014, pitch: ROOT * 6, partials: BELL })),
    gain: 0.05, rest: 0.25, vary: 0, echo: 0.1,
  },
  // --- Bare hands ---------------------------------------------------------------------
  /** A fist that meets a body: knuckles, cloth, and nothing that rings. */
  fist: {
    build: () => make(0.19, (o) => tone(o, { gain: 1, attack: 0.001, decay: 0.036, from: 210, to: 74, glide: 0.018, grit: 0.5 }), (o) => air(o, { seed: 37, gain: 0.7, attack: 0.001, decay: 0.022, from: 1700, to: 420, sweep: 0.06, focus: 0.8 }), (o) => air(o, { seed: 38, gain: 0.3, attack: 0.012, decay: 0.03, from: 520, via: 1500, to: 600, sweep: 0.1, focus: 0.7 })),
    gain: 0.42, rest: 0.08, vary: 0.06, echo: 0.08, vital: true,
  },
  /** The ground that is struck, and the grit that falls back on it. */
  stomp: {
    build: () => make(0.46, (o) => tone(o, { gain: 1, attack: 0.002, decay: 0.1, from: 118, to: 44, glide: 0.035, grit: 0.4 }), (o) => air(o, { seed: 39, gain: 0.8, attack: 0.002, decay: 0.05, from: 820, to: 130, sweep: 0.14, focus: 0.7 }), (o) => air(o, { at: 0.04, seed: 40, gain: 0.16, attack: 0.02, decay: 0.08, from: 2400, to: 700, sweep: 0.4, focus: 0.6 })),
    gain: 0.44, rest: 0.12, vary: 0.04, echo: 0.2, vital: true,
  },
  // --- Ronin ------------------------------------------------------------------------
  dash: {
    build: () => make(0.36, (o) => air(o, { seed: 31, gain: 1, attack: 0.03, decay: 0.08, from: 380, via: 1300, to: 420, sweep: 0.28, focus: 0.8 })),
    gain: 0.34, rest: 0.1, vary: 0.05, echo: 0.1, vital: true,
  },
  dodge: {
    build: () => make(0.9, (o) => ring(o, { gain: 1, attack: 0.004, decay: 0.24, pitch: ROOT * 6, partials: BELL }), (o) => air(o, { seed: 32, gain: 0.25, attack: 0.02, decay: 0.12, from: 6000, to: 3000, sweep: 0.3, focus: 2 })),
    gain: 0.2, rest: 0.2, vary: 0, echo: 0.5, vital: true,
  },
  /** The pond holds its breath: everything sinks, and one bell stays. */
  still: {
    build: () => make(2, (o) => tone(o, { gain: 0.8, attack: 0.004, decay: 0.42, from: ROOT * 0.75, to: ROOT / 4, glide: 0.16 }), (o) => air(o, { seed: 36, gain: 0.55, attack: 0.03, decay: 0.3, from: 4800, via: 1100, to: 240, sweep: 0.7, focus: 1.5 }), (o) => ring(o, { at: 0.03, gain: 0.5, attack: 0.02, decay: 0.6, pitch: ROOT * 3, partials: BELL })),
    gain: 0.4, rest: 0.5, vary: 0, echo: 0.55, vital: true,
  },
  hurt: {
    build: () => make(0.55, (o) => tone(o, { gain: 1, attack: 0.002, decay: 0.11, from: 230, to: 62, glide: 0.04, grit: 0.8 }), (o) => air(o, { seed: 33, gain: 0.8, attack: 0.001, decay: 0.05, from: 1900, to: 300, sweep: 0.14, focus: 0.7 }), (o) => tone(o, { gain: 0.3, attack: 0.002, decay: 0.08, from: 330, to: 247, glide: 0.05, grit: 0.5 })),
    gain: 0.56, rest: 0.15, vary: 0.04, echo: 0.12, vital: true,
  },
  death: {
    build: () => make(3.6, (o) => ring(o, { gain: 1, attack: 0.01, decay: 1.2, pitch: ROOT / 4, partials: GONG }), (o) => air(o, { seed: 34, gain: 0.35, attack: 0.5, decay: 0.6, from: 900, to: 140, sweep: 2, focus: 0.8 }), (o) => tone(o, { gain: 0.5, attack: 0.01, decay: 0.7, from: ROOT, to: ROOT / 2, glide: 0.8 })),
    gain: 0.6, rest: 1, vary: 0, echo: 0.5, vital: true,
  },
  // --- Enemies -----------------------------------------------------------------------
  ash: {
    build: () => make(0.7, (o) => air(o, { seed: 41, gain: 1, attack: 0.008, decay: 0.13, from: 2600, to: 260, sweep: 0.45, focus: 0.8 }), (o) => tone(o, { gain: 0.22, attack: 0.03, decay: 0.14, from: 610, to: 205, glide: 0.16 }), (o) => tone(o, { gain: 0.18, attack: 0.03, decay: 0.14, from: 646, to: 214, glide: 0.18 })),
    gain: 0.27, rest: 0.05, vary: 0.12, echo: 0.3,
  },
  bolt: {
    build: () => make(0.32, (o) => tone(o, { gain: 1, attack: 0.004, decay: 0.06, from: 1050, to: 380, glide: 0.05, grit: 0.15 }), (o) => air(o, { seed: 42, gain: 0.4, attack: 0.004, decay: 0.05, from: 2600, to: 900, sweep: 0.15 })),
    gain: 0.13, rest: 0.06, vary: 0.08, echo: 0.2,
  },
  /** Rises, as every warning of a heavy attack does. */
  warn: {
    build: () => make(0.62, (o) => tone(o, { gain: 1, attack: 0.3, decay: 0.08, from: 92, to: 165, glide: 0.25, grit: 0.7 }), (o) => air(o, { seed: 43, gain: 0.5, attack: 0.34, decay: 0.06, from: 300, to: 1500, sweep: 0.5, focus: 1.6 })),
    gain: 0.3, rest: 0.12, vary: 0.04, echo: 0.15, vital: true,
  },
  // Five that say what is drawn on the ground. Each is loudest at `STRUCK` seconds, which is when the blow lands.
  /** A ring to get out of: stone that grinds its way up. The grinding is for small speakers, which leave out the rest. */
  quake: {
    build: () => make(1.08, (o) => tone(o, { gain: 0.4, attack: STRUCK, decay: 0.035, from: 58, to: 118, glide: 0.8, grit: 0.9 }), (o) => tone(o, { at: 0.45, gain: 0.35, attack: STRUCK - 0.45, decay: 0.035, from: 174, to: 330, glide: 0.4, grit: 0.8 }), (o) => air(o, { seed: 47, gain: 5, attack: STRUCK, decay: 0.035, from: 200, to: 560, sweep: STRUCK, focus: 1.4 })),
    gain: 0.5, rest: 0.12, vary: 0.02, echo: 0.12, vital: true,
  },
  /** A strip to step off: wind that whistles through a crack. */
  draft: {
    build: () => make(1.08, (o) => air(o, { seed: 48, gain: 1, attack: STRUCK, decay: 0.035, from: 260, to: 1250, sweep: STRUCK, focus: 6 }), (o) => air(o, { seed: 49, at: 0.45, gain: 0.5, attack: STRUCK - 0.45, decay: 0.035, from: 480, to: 1500, sweep: STRUCK - 0.45, focus: 4 }), (o) => tone(o, { gain: 0.07, attack: STRUCK, decay: 0.035, from: 260, to: 1000, glide: 0.75 })),
    gain: 0.5, rest: 0.12, vary: 0.02, echo: 0.2, vital: true,
  },
  /** A fan to go round: steel that is drawn slowly. */
  steel: {
    build: () => make(1.08, (o) => ring(o, { gain: 0.8, attack: STRUCK, decay: 0.035, pitch: 1480, partials: METAL }), (o) => ring(o, { at: 0.4, gain: 0.6, attack: STRUCK - 0.4, decay: 0.035, pitch: 2217, partials: METAL }), (o) => air(o, { seed: 50, gain: 0.6, attack: STRUCK, decay: 0.035, from: 3400, to: 8200, sweep: STRUCK, focus: 2.5 })),
    gain: 0.38, rest: 0.12, vary: 0.02, echo: 0.2, vital: true,
  },
  /** Shots to slip through: embers that crackle closer and closer together. */
  embers: {
    build: () => make(1.08, (o) => tone(o, { gain: 0.03, attack: STRUCK, decay: 0.035, from: 240, to: 460, glide: 0.8, grit: 0.25 }), ...Array.from({ length: 34 }, (_, i) => (o: Buffer) => air(o, { seed: 60 + i, at: STRUCK * (1 - (1 - (i + 1) / 34) ** 1.7), gain: 0.3 + (0.7 * i) / 33, attack: 0.001, decay: 0.012, from: 1900 + (i % 3) * 1300, to: 900, sweep: 0.05, focus: 0.9 }))),
    gain: 0.7, rest: 0.12, vary: 0.02, echo: 0.12, vital: true,
  },
  /** A ring that lightning will come down in: the air hums, two notes that rub against each other, and hisses. */
  charge: {
    build: () => make(1.08, (o) => tone(o, { gain: 0.5, attack: STRUCK, decay: 0.035, from: 190, to: 760, glide: 0.7, grit: 0.8 }), (o) => tone(o, { gain: 0.5, attack: STRUCK, decay: 0.035, from: 203, to: 777, glide: 0.7, grit: 0.8 }), (o) => air(o, { seed: 51, gain: 0.9, attack: STRUCK, decay: 0.035, from: 5200, to: 9000, sweep: STRUCK, focus: 1.6 })),
    gain: 0.24, rest: 0.12, vary: 0.02, echo: 0.2, vital: true,
  },
  roar: {
    build: () =>
      make(1.7, (o) => tone(o, { gain: 0.8, attack: 0.16, decay: 0.42, from: 74, to: 52, glide: 0.5, grit: 1 }), (o) => tone(o, { gain: 0.6, attack: 0.16, decay: 0.4, from: 79, to: 54, glide: 0.5, grit: 1 }), (o) => air(o, { seed: 44, gain: 1, attack: 0.18, decay: 0.34, from: 260, via: 900, to: 220, sweep: 1.2, focus: 1.4 })),
    gain: 0.46, rest: 0.6, vary: 0.03, echo: 0.4, vital: true,
  },
  /** Blossoms as big as carts bursting open all at once. */
  bloom: {
    build: () => make(1.1, (o) => tone(o, { gain: 0.9, attack: 0.004, decay: 0.16, from: 170, to: 58, glide: 0.05, grit: 0.3 }), (o) => air(o, { seed: 45, gain: 0.8, attack: 0.02, decay: 0.12, from: 700, via: 2600, to: 500, sweep: 0.34, focus: 0.9 }), (o) => climb(o, 0.03, 0.045, [7, 12, 19], 0.28)),
    gain: 0.42, rest: 0.2, vary: 0.04, echo: 0.4, vital: true,
  },
  /** Several long cuts, close together. */
  flurry: {
    build: () => make(0.72, ...[0, 0.045, 0.1].map((at, i) => (o: Buffer) => ring(o, { at: at + 0.02, gain: 0.35, decay: 0.12, pitch: 1175 * (1 + i * 0.19), partials: METAL })), (o) => air(o, { seed: 46, gain: 1, attack: 0.03, decay: 0.1, from: 600, via: 4200, to: 700, sweep: 0.26, focus: 1.2 }), (o) => tone(o, { gain: 0.5, attack: 0.01, decay: 0.12, from: 190, to: 60, glide: 0.06, grit: 0.4 })),
    gain: 0.42, rest: 0.2, vary: 0.04, echo: 0.3, vital: true,
  },
  /** Ice shooting up and cracking. */
  frost: {
    build: () => make(0.86, (o) => air(o, { seed: 47, gain: 1, attack: 0.002, decay: 0.06, from: 6400, via: 3000, to: 1400, sweep: 0.16, focus: 1.4 }), (o) => tone(o, { gain: 0.8, attack: 0.002, decay: 0.12, from: 210, to: 64, glide: 0.04, grit: 0.5 }), ...[0.02, 0.07, 0.13].map((at, i) => (o: Buffer) => ring(o, { at, gain: 0.3, decay: 0.16, pitch: ROOT * [9, 12, 7][i], partials: BELL }))),
    gain: 0.4, rest: 0.2, vary: 0.05, echo: 0.35, vital: true,
  },
  // --- Souls and blades ---------------------------------------------------------------
  soul: {
    build: () => make(0.8, (o) => ring(o, { gain: 1, attack: 0.006, decay: 0.2, pitch: ROOT * 2, partials: BELL })),
    gain: 0.13, rest: 0.055, vary: 0, echo: 0.45,
  },
  /** Health that comes back: two low bells that open softly, and a breath drawn in. The air of the place carries them on. */
  mend: {
    build: () => make(0.68, (o) => ring(o, { gain: 0.7, attack: 0.04, decay: 0.15, pitch: ROOT, partials: BELL }), (o) => ring(o, { at: 0.1, gain: 0.8, attack: 0.04, decay: 0.15, pitch: ROOT * 1.5, partials: BELL }), (o) => air(o, { seed: 53, gain: 0.3, attack: 0.12, decay: 0.08, from: 500, to: 1700, sweep: 0.24, focus: 2 })),
    gain: 0.28, rest: 0.3, vary: 0, echo: 0.7,
  },
  gain: {
    build: () => make(2.2, (o) => climb(o, 0.06, 0.09, [0, 7, 12, 19], 0.5), (o) => air(o, { seed: 51, gain: 0.35, attack: 0.02, decay: 0.12, from: 2600, to: 6200, sweep: 0.2, focus: 3 }), (o) => ring(o, { gain: 0.35, decay: 0.3, pitch: 1175, partials: METAL })),
    gain: 0.34, rest: 0.4, vary: 0, echo: 0.5, vital: true,
  },
  merge: {
    build: () => make(3, (o) => ring(o, { gain: 0.9, decay: 0.8, pitch: ROOT / 2, partials: GONG }), (o) => air(o, { seed: 52, gain: 0.4, attack: 0.18, decay: 0.12, from: 700, to: 5200, sweep: 0.32, focus: 2.4 }), (o) => climb(o, 0.2, 0.07, [12, 19, 24], 0.6)),
    gain: 0.42, rest: 0.4, vary: 0, echo: 0.5, vital: true,
  },
  // --- Milestones -------------------------------------------------------------------------
  wave: {
    build: () => make(1.34, (o) => drum(o, 0, 1), (o) => drum(o, 0.2, 0.55), (o) => drum(o, 0.4, 1)),
    gain: 0.42, rest: 0.5, vary: 0, echo: 0.35, vital: true,
  },
  clear: {
    build: () => make(1.8, (o) => climb(o, 0, 0.14, [7, 12], 0.5)),
    gain: 0.22, rest: 0.5, vary: 0, echo: 0.5, vital: true,
  },
  gong: {
    build: () => make(5, (o) => ring(o, { gain: 1, attack: 0.006, decay: 1.5, pitch: ROOT / 4, partials: GONG }), (o) => air(o, { seed: 61, gain: 0.3, attack: 0.002, decay: 0.12, from: 1400, to: 200, sweep: 0.3, focus: 0.6 })),
    gain: 0.6, rest: 0.8, vary: 0, echo: 0.5, vital: true,
  },
  triumph: {
    build: () => make(5, (o) => ring(o, { gain: 0.8, attack: 0.006, decay: 1.4, pitch: ROOT / 2, partials: GONG }), (o) => climb(o, 0.35, 0.16, [0, 7, 12, 19, 24], 0.9)),
    gain: 0.5, rest: 1, vary: 0, echo: 0.55, vital: true,
  },
  rank: {
    build: () => make(2.3, (o) => [0, 7, 12, 19].forEach((semitones, i) => pluck(o, { at: i * 0.11, gain: 0.8, pitch: ROOT * 2 ** (semitones / 12), seed: 62 + i, brightness: 0.7 }))),
    gain: 0.34, rest: 0.5, vary: 0, echo: 0.5, vital: true,
  },
  chimes: {
    build: () => make(2.45, (o) => [24, 12, 31, 19, 24, 36].forEach((semitones, i) => ring(o, { at: [0, 0.11, 0.19, 0.36, 0.44, 0.66][i], gain: 0.5, decay: 0.4, pitch: ROOT * 2 ** (semitones / 12), partials: BELL }))),
    gain: 0.16, rest: 0.4, vary: 0, echo: 0.6, vital: true,
  },
  toggle: {
    build: () => make(0.14, (o) => ring(o, { gain: 1, decay: 0.022, pitch: ROOT * 4, partials: BELL })),
    gain: 0.14, rest: 0.03, vary: 0, echo: 0.1, vital: true,
  },
  // --- Instruments of the music --------------------------------------------------------------
  string: {
    build: () => make(3.2, (o) => pluck(o, { gain: 1, pitch: ROOT, seed: 71, sustain: 0.997, brightness: 0.45 })),
    gain: 0.3, rest: 0, vary: 0, echo: 0.45,
  },
  bassString: {
    build: () => make(3.6, (o) => pluck(o, { gain: 1, pitch: ROOT / 2, seed: 72, sustain: 0.998, brightness: 0.35 })),
    gain: 0.34, rest: 0, vary: 0, echo: 0.25,
  },
  bell: {
    build: () => make(3, (o) => ring(o, { gain: 1, attack: 0.004, decay: 0.8, pitch: ROOT * 2, partials: BELL })),
    gain: 0.17, rest: 0, vary: 0, echo: 0.7,
  },
  taiko: {
    build: () => make(0.9, (o) => drum(o, 0, 1)),
    gain: 0.34, rest: 0, vary: 0.02, echo: 0.25,
  },
  rim: {
    build: () => make(0.16, (o) => air(o, { seed: 74, gain: 1, attack: 0.001, decay: 0.014, from: 2300, to: 1500, sweep: 0.03, focus: 2.5 }), (o) => tone(o, { gain: 0.6, attack: 0.001, decay: 0.02, from: 760, to: 620 })),
    gain: 0.09, rest: 0, vary: 0.04, echo: 0.2,
  },
} satisfies Record<string, Sound>;

/** One stroke on a large drum. */
function drum(out: Buffer, at: number, strength: number): void {
  tone(out, { at, gain: strength, attack: 0.002, decay: 0.17, from: 128, to: 66, glide: 0.03, grit: 0.35 });
  air(out, { at, seed: 75, gain: strength * 0.5, attack: 0.001, decay: 0.02, from: 900, to: 300, sweep: 0.06, focus: 0.7 });
}

export type SoundName = keyof typeof SOUNDS;
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];
export const soundOf = (name: SoundName): Sound => SOUNDS[name];
