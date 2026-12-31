import { HZ, wardenLimit, type Pose } from './protocol';
import { say, thing, type PlainCode, type Saying } from './say';

export type Pattern = {
  entrants: number;
  phase: 1 | 2;
  sweeps: number;
  move: 'fan' | 'ring';
  rest: number;
};

/** Locked at the opening bell. Only the public-field summon uses this scale and these animations. */
export const fieldHP = (n: number) => 4600 + 4100 * (Math.max(1, Math.min(wardenLimit, n)) - 1);
export const attacks = {
  fan: { radius: 5, ticks: 59, anim: 'field_sweep', tip: 'tidings.fellSweep' },
  ring: { radius: 4, ticks: 68, anim: 'field_quake', tip: 'tidings.fellQuake' },
} as const;
export function beginMove(plan: Pattern, hp: number, max: number) {
  if (hp <= max / 2 && plan.sweeps >= 2) plan.phase = 2;
  plan.move = plan.phase === 2 && plan.move === 'fan' ? 'ring' : 'fan';
  return attacks[plan.move];
}
export function endMove(plan: Pattern, t: number) {
  if (plan.move === 'fan') plan.sweeps++;
  else plan.rest = t + Math.round(3.3 * HZ);
}
export const quake = (p: Pose) => p.kind === 'warden' && p.anim === attacks.ring.anim;

/** What somebody fell to: whose blow it was, which one, and the way out of it. */
export function fellTo(m: Pose): Saying | undefined {
  const { kind } = m,
    of = (who: 'warden' | 'wisp' | 'brute' | 'husk', how: PlainCode) => say('tidings.fellBy', { who: thing(who), how: say(how) });
  switch (kind) {
    case 'warden': return of(kind, quake(m) ? attacks.ring.tip : attacks.fan.tip);
    // Its line has the name in it.
    case 'gate': return say('tidings.fellGate');
    case 'wisp': return of(kind, 'tidings.fellWisp');
    case 'brute': return of(kind, 'tidings.fellBrute');
    case 'husk': return of(kind, 'tidings.fellHusk');
  }
}
