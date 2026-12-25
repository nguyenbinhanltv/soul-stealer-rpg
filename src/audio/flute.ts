/**
 * Sáo trúc, a bamboo flute. Every other instrument is worked out while the loading screen is up. This one is blown while it
 * sounds, because what makes it a flute lies between the notes: it slides into a pitch, swells, and begins to tremble when it
 * is held.
 */
import type { Breath } from './music';
import { ROOT } from './sounds';

/** Share of each overtone in its voice, from the ground tone up. */
const VOICE = [0, 1, 0.24, 0.13, 0.03, 0.02];
const LEVEL = 0.05;
/** Share of breath beside the tone, and how much of it there is as a note begins. */
const HISS = 1.3;
const CHIFF = 2.6;
/** Seconds to slide, to reach full level, and to let go. */
const SLIDE = 0.11;
const ATTACK = 0.07;
const RELEASE = 0.16;
/** The trembling: times a second, how wide in cents, and after how many seconds of one note it sets in. */
const TREMOR = { rate: 5.1, width: 22, after: 0.32 };
const ECHO = 0.6;

export interface Flute {
  blow(breath: Breath, at: number): void;
}

/** `air`: noise without end, for its breath. */
export function createFlute(context: BaseAudioContext, air: AudioNode, dry: AudioNode, wet: AudioNode): Flute {
  const wave = context.createPeriodicWave(new Float32Array(VOICE.length), new Float32Array(VOICE), { disableNormalization: true });
  const tremor = new OscillatorNode(context, { frequency: TREMOR.rate });
  tremor.start();
  const out = new GainNode(context, { gain: LEVEL });
  out.connect(dry);
  out.connect(new GainNode(context, { gain: ECHO })).connect(wet);

  return {
    blow({ rate, from, seconds, gain }, at) {
      const pitch = ROOT * rate;
      const end = at + seconds;
      const tone = new OscillatorNode(context, { periodicWave: wave, frequency: pitch });
      if (from !== undefined) {
        tone.frequency.setValueAtTime(ROOT * from, at);
        tone.frequency.exponentialRampToValueAtTime(pitch, at + SLIDE);
      }
      const width = new GainNode(context, { gain: 0 });
      width.gain.setValueAtTime(0, at + TREMOR.after);
      width.gain.linearRampToValueAtTime(TREMOR.width, at + TREMOR.after + 0.5);
      tremor.connect(width).connect(tone.detune);

      // It swells a little for as long as it is held, and ends a breath before the next one.
      const level = new GainNode(context, { gain: 0 });
      const stop = Math.max(at + ATTACK * 2, end - RELEASE * 0.6);
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(gain * 0.8, at + ATTACK);
      level.gain.linearRampToValueAtTime(gain, stop);
      level.gain.setTargetAtTime(0, stop, RELEASE / 3);

      const band = new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch * 1.02, Q: 5 });
      const hiss = new GainNode(context, { gain: 0 });
      hiss.gain.setValueAtTime(HISS * CHIFF, at);
      hiss.gain.setTargetAtTime(HISS, at + 0.02, 0.05);
      air.connect(band).connect(hiss).connect(level);
      tone.connect(level).connect(out);

      tone.onended = () => {
        air.disconnect(band);
        tremor.disconnect(width);
        for (const node of [tone, width, level, band, hiss]) node.disconnect();
      };
      tone.start(at);
      tone.stop(stop + RELEASE * 2);
    },
  };
}
