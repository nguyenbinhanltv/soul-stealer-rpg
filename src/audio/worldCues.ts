import { combos, frameData, type Heard } from '../world/moves';
import type { Calling } from '../world/callings';
import { tables } from '../world/crafts/craft';
import type { Effect } from '../world/protocol';
import type { Cue } from './cues';

/** What a move is heard by at this event. A circle has one sound for the beginning and one for the blow, a rush one for each of
 * its two blows: they come so close together that the same one would not be played twice. */
function struck({ type, by = 'sword', amount = 1, chained, skill = '', family, heard }: Effect): Heard | undefined {
  if (heard) return heard;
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
      return fist.rush.marks.sound[chained ? 2 : 1];
    case 'pulse':
      return seal.inscribe.marks.sound[1];
    case 'act':
      return tables[by].heard(skill, amount, family);
  }
}

/** A stage of a skill that is only seen, or one that has been heard already. */
export const silent = (e: Effect) => e.told === 'echo' || (e.type === 'act' && !struck(e));
/** What is heard of an event of the open world. The moves bring their own sounds, the rest are here. `own` is the calling of
 * whoever listens: his own fists land like fists. In a match the event says itself what has struck, for there the blow belongs
 * to the one who takes it. */
export function worldCue(e: Effect, preview = false, own?: Calling): Required<Pick<Cue, 'sound' | 'rate'>> & Pick<Cue, 'gain'> {
  const move = struck(e);
  // Lightning cracks where wind and stone come down.
  if (move) return { sound: e.type === 'pulse' && e.family === 'pierce' ? 'bolt' : move.name, rate: move.rate ?? 1, ...(move.gain && { gain: move.gain }) };
  switch (e.type) {
    case 'parry':
      return preview && e.evaded ? { sound: 'dodge', rate: 1 } : { sound: 'catch', rate: e.amount ? 2.55 : 2.05 };
    case 'hit':
      if (e.hurt && !e.remote) return { sound: 'hurt', rate: 1 };
      return { sound: (e.by ?? (e.remote ? undefined : own)) === 'fist' ? 'fist' : 'cut', rate: 1 };
    case 'heal':
      return { sound: 'gain', rate: 1 };
    case 'soul':
      return { sound: 'soul', rate: 1 };
    case 'death':
    case 'fade':
      return { sound: 'ash', rate: 1 };
    case 'broken':
      return { sound: 'ash', rate: 1.3 };
    case 'fall':
      return { sound: 'cleave', rate: 1 };
    default:
      return { sound: 'bolt', rate: 1 };
  }
}
