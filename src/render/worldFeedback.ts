import type { Say } from '../i18n';
import { linesFor } from '../ui/words';
import type { Effect } from '../world/protocol';
import { HOSTILE_COLOR, SLASH_COLOR, SOUL_COLOR } from './palette';

/** The light that an event throws on whoever stands around. Only what hurts him is warm. */
export function flashColor(e: Effect) {
  if (e.type !== 'hit') return SOUL_COLOR;
  return e.hurt ? HOSTILE_COLOR : SLASH_COLOR;
}

export function answerText(t: Say, e: Effect, preview = false, led = preview) {
  if (e.type === 'shield') return led ? t('field.shielded') : '';
  // It struck him, and something he wears kept his health.
  if (e.type === 'hit') return e.hurt && e.amount === 0 ? t('field.spared') : '';
  if (e.type !== 'parry') return '';
  if (preview && e.amount === undefined) return e.evaded ? t('field.dodged') : '';
  return e.amount ? linesFor(t, e.by)('field.struckBack') : t('field.parried');
}

/** Match the pond's low-health treatment, leaving HUD and warning labels at full color. */
export function healthDrain(hp: number, max: number, dead: boolean, preview = false) {
  if (dead) return 0.85;
  if (!preview || max <= 0) return 0;
  return 1.4 * Math.max(0, 0.3 - Math.max(0, hp) / max);
}
