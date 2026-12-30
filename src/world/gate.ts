import type { GateInfo } from './protocol';
import { joined, say, type Said, type Saying } from './say';

/** The two rows fit inside the centre of a landscape HUD. The map keeps the state for the whole rest. */
export const outsideCall = (g: GateInfo) => g.phase === 'calling' ||
  (g.phase === 'fight' && g.left > 228) || (g.phase === 'rest' && !!g.result && g.left > 230);

/** `unit`: whether cultivation is gathered here, or experience. */
export function gateReport(g: GateInfo, unit: Saying): Said {
  if (!g.share || g.share === 'missed') return say('field.gateMissed', { left: g.left });
  const full = g.share === 'full';
  return joined(
    g.share === 'effort' && say('field.gateHeld'),
    g.share === 'late' && say('field.gateLate'),
    say('field.gatePay', { xp: full ? 60 : 20, unit, ash: full ? 12 : 4 }),
  );
}
/** The centre tells the party what to do. The side line describes only this person's credit. */
export function gateContribution(g: GateInfo): Saying {
  if (!g.credit) return say('field.shareNone');
  if (g.creditLeft === 0) return say('plan.shareAgain');
  if (g.creditLeft !== undefined && g.creditLeft <= 10) return say('field.shareEnds', { left: g.creditLeft });
  return g.recorded ? say('field.shareDone') : say('field.shareOpen');
}
export function gateAdvice(g: GateInfo, breaker = true): Saying {
  if (g.open) return say('field.strikeCore');
  if (g.layer === 1) return say('field.afterSweep');
  if (g.layer === 2) return say('field.parryKeepers');
  return breaker ? say('craft.lockOpens') : say('field.waitOpen');
}
export const layerName = (g: GateInfo) => say('field.seal', { number: ['I', 'II', 'III'][g.layer - 1] });
