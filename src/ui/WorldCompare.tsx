import type { Hero } from '../world/build';
import { compareGear, gearLabel } from '../world/compare';
import { voiceOf } from '../world/voice';
import { Mark } from './parts/Mark';

const format = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
const delta = (a: number, b: number) => (
  <>
    {format(a)} <Mark of="next" says="thành" /> {format(b)} ({b > a ? '+' : '−'}{format(Math.abs(b - a))})
  </>
);

export function WorldCompare({ before, after, workshop }: { before: Hero; after: Hero; workshop?: boolean }) {
  const { changes, effects, cost } = compareGear(before, after);
  const v = voiceOf(before);
  return (
    <section className="world-compare" aria-label="So trang bị">
      <div>
        <span><b>Đang đeo</b>{v(gearLabel(before))}</span>
        <span><b>Dự tính</b>{v(gearLabel(after))}</span>
      </div>
      {changes.map(([label, a, b]) => (
        <p key={label} data-loss={b < a}><b>{label}</b> {delta(a, b)}</p>
      ))}
      {!changes.length && !effects.includes('Chỉ đổi hình') && <p>Chỉ số đang dùng không đổi</p>}
      {effects.map(text => <p key={text}>{v(text)}</p>)}
      {!workshop && <p><b>Chi phí</b> {cost.join(' · ') || 'Miễn phí'}</p>}
    </section>
  );
}
