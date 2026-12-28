import { HZ, wardenLimit, type Pose } from './protocol';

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
  fan: { radius: 5, ticks: 59, anim: 'field_sweep', tip: 'Quét rộng · Lướt qua mép quạt' },
  ring: { radius: 4, ticks: 68, anim: 'field_quake', tip: 'Chấn địa · Ra ngoài vòng' },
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

export function fellTo(m: Pose) {
  switch (m.kind) {
    case 'warden': return quake(m) ? attacks.ring.tip : attacks.fan.tip;
    case 'gate': return 'Quỷ Môn quét dọc · Lướt ngang qua mép';
    case 'wisp': return 'Đạn hồn · Lướt lúc vòng khép';
    case 'brute': return 'Nện đất · Ra sau lưng';
    case 'husk': return 'Cào · Đỡ khi quạt khép';
  }
}
