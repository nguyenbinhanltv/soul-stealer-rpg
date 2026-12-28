import type { Effect } from '../world/protocol';
import { voice } from '../world/voice';
import { HOSTILE_COLOR, SLASH_COLOR, SOUL_COLOR } from './palette';

export function flashColor(e: Effect, preview = false) {
  if (e.type !== 'hit') return SOUL_COLOR;
  return preview && !e.hurt ? SLASH_COLOR : HOSTILE_COLOR;
}

export function answerText(e: Effect, preview = false) {
  if (e.type === 'shield') return preview ? 'KHIÊN' : '';
  if (e.type !== 'parry') return '';
  if (preview && e.amount === undefined) return e.evaded ? 'NÉ' : '';
  return e.amount ? voice(e.by ?? 'sword')('Phản Kiếm').toLocaleUpperCase('vi') : 'ĐỠ';
}

/** Match the pond's low-health treatment, leaving HUD and warning labels at full color. */
export function healthDrain(hp: number, max: number, dead: boolean, preview = false) {
  if (dead) return 0.85;
  if (!preview || max <= 0) return 0;
  return 1.4 * Math.max(0, 0.3 - Math.max(0, hp) / max);
}
