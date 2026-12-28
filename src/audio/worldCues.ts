import { combos, frameData, type Heard } from '../world/moves';
import type { Effect } from '../world/protocol';
import type { Cue } from './cues';

/** What a move is heard by at this event. A rush and a circle have one sound for the beginning and one for the blow. */
function struck({ type, by = 'sword', amount = 1 }: Effect): Heard | undefined {
  const { sword, fist, seal } = frameData;
  switch (type) {
    case 'swing':
      return (combos[by][amount - 1] ?? combos[by][0]).marks.sound?.[0];
    case 'dash':
      return frameData[by].dash.marks.sound?.[0];
    case 'cast':
      return (by === 'seal' ? seal.inscribe : sword.cast).marks.sound[0];
    case 'rush':
      return fist.rush.marks.sound[0];
    case 'palm':
      return fist.rush.marks.sound[1];
    case 'pulse':
      return seal.inscribe.marks.sound[1];
  }
}

/** What is heard of an event of the open world. The moves bring their own sounds, the rest are here. */
export function worldCue(e: Effect, preview = false): Required<Pick<Cue, 'sound' | 'rate'>> {
  const move = struck(e);
  // Lightning cracks where wind and stone come down.
  if (move) return { sound: e.type === 'pulse' && e.family === 'pierce' ? 'bolt' : move.name, rate: move.rate ?? 1 };
  switch (e.type) {
    case 'parry':
      return preview && e.evaded ? { sound: 'dodge', rate: 1 } : { sound: 'catch', rate: e.amount ? 2.55 : 2.05 };
    case 'hit':
      return { sound: e.hurt && !e.remote ? 'hurt' : 'cut', rate: 1 };
    case 'heal':
      return { sound: 'gain', rate: 1 };
    case 'soul':
      return { sound: 'soul', rate: 1 };
    case 'death':
    case 'fade':
      return { sound: 'ash', rate: 1 };
    case 'fall':
      return { sound: 'cleave', rate: 1 };
    default:
      return { sound: 'bolt', rate: 1 };
  }
}
