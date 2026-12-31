/** Which clips each fighter has. A man and a woman of one calling share how they move, see the notes in each file for where they part. */
import { transuBearing } from '../transu/bearing.mjs';
import { sealClips } from '../transu/clips.mjs';
import { filmedClips } from './filmed.mjs';
import { swordClips } from './sword.mjs';

const OF = {
  sword: () => swordClips(),
  fist: () => filmedClips(),
  seal: () => ({ ...sealClips(), ...transuBearing() }),
};
export const clipsOf = (name) => OF[name.split('-')[0]]();
