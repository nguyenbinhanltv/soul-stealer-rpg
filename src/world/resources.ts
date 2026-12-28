import type { Art } from './arts';
import { bladeTier } from './build';
import { HZ, type Frame } from './protocol';

// One tenth of a second on a deliberate hit, no more than three hits per cast.
export const rebate = Math.round(0.1 * HZ);
export const rebateCap = 3 * rebate;

export function nextSoul(souls: number) {
  const at = 12 * (1 + Math.floor(souls / 12));
  if (at > 48) return '';
  return (bladeTier(at, 0) > bladeTier(souls, 0) ? 'I' : 'II') + ' · ' + at;
}

/** One opportunity, in the existing soul row. The server checks the actual locked target. */
export function actionTip(frame: Frame, art?: Art | 'none') {
  if (!frame.areaPreview || frame.dead || frame.duel) return '';
  if (frame.noTarget) return 'Cần mục tiêu';
  if (art === 'body' && frame.turn) return 'Tá Lực · ' + Math.ceil(frame.turn / HZ) + 's';
  if (art === 'breath' && frame.chase && frame.cast < frame.chase)
    return 'Truy Ảnh · ' + Math.ceil(frame.chase / HZ) + 's';
  if (frame.still) return 'Tĩnh Thủy';
  if (frame.refund) return 'Bớt ' + (frame.refund / HZ).toFixed(1).replace('.', ',') + 's';
  return '';
}
