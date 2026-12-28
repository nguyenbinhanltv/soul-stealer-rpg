import type { GateInfo } from './protocol';

/** The two rows fit inside the centre of a landscape HUD. The map keeps the state for the whole rest. */
export const outsideCall = (g: GateInfo) => g.phase === 'calling' ||
  (g.phase === 'fight' && g.left > 228) || (g.phase === 'rest' && !!g.result && g.left > 230);

export function gateReport(g: GateInfo, unit = 'XP') {
  if (!g.share || g.share === 'missed') return 'Lỡ cổng · Còn ' + g.left + 's';
  const amount = g.share === 'full' ? '60 ' + unit + ' · 12 tro' : '20 ' + unit + ' · 4 tro';
  return (g.share === 'effort' ? 'Giữ cổng · ' : g.share === 'late' ? 'Đến muộn · ' : '') + amount;
}
export function gateAdvice(g: GateInfo) {
  if (g.open) return 'Mở · Đánh vào lõi';
  if (g.layer === 1) return 'Đánh sau đòn quét';
  if (g.layer === 2) return 'Đỡ đòn quái giữ cổng';
  return 'Phá Sơn mở khóa';
}
export const layerName = (g: GateInfo) => 'Ấn ' + ['I', 'II', 'III'][g.layer - 1];
