import { gateAdvice, gateReport, layerName, outsideCall } from '../world/gate';
import { distance, places, toward, type Point } from '../world/shore';
import type { GateInfo } from '../world/protocol';
import { Meter } from './parts/Meter';
import { Mark } from './parts/Mark';

export function WorldGate({ gate: g, self, v, unit, breaker }: {
  gate: GateInfo;
  self: Point;
  v: (line: string) => string;
  unit: string;
  breaker: boolean;
}) {
  const d = distance(self, places.gate);
  const nearby = d < 25;
  if (!nearby && !outsideCall(g)) return null;
  const fight = nearby && g.phase === 'fight';
  const done = g.phase === 'rest' && g.result;
  const title = done ? (g.result === 'won' ? 'Đã phá cổng' : 'Cổng còn trụ') :
    fight ? 'Quỷ Môn · ' + layerName(g) : 'Quỷ Môn';
  return (
    <section className="boss world-gate" data-phase={g.phase} data-layer={g.layer}>
      <h2 className="boss__name display">{title}</h2>
      {fight && (
        <div className="boss__health">
          <Meter label="Quỷ Môn" className="meter--boss" value={g.hp / g.max} text={String(g.hp)} trail />
          <span aria-hidden="true">{[1,2,3].map(i => <i key={i}><Mark of={i <= g.layer ? 'full' : 'hollow'} /></i>)}</span>
        </div>
      )}
      <p className="boss__line">
        {done ? gateReport(g, unit) : fight ? (
          <>
            {g.left}s · {g.open ? 'Mở' : 'Khóa ' + g.cracks + '/4'} · {g.creditLeft === 0 ? 'Hết hạn ' : g.recorded ? <><Mark of="done" says="Đã ghi" /> </> : 'Công '}
            {Math.min(g.credit,3)}/3
            <br />{v(gateAdvice(g, breaker))}
          </>
        ) : g.phase === 'calling' || g.phase === 'fight' ? (
          <>
            {g.phase === 'calling' ? 'Tập hợp' : 'Đã mở'} · {g.left}s
            {d > 22 && (
              <span className="world-gate__walk">
                <i style={{transform:'rotate(' + (-toward(self,places.gate)+Math.PI) + 'rad)'}}><Mark of="up" says="Hướng tới cổng" /></i>
                Đi bộ {Math.ceil(d)} m
              </span>
            )}
          </>
        ) : g.phase === 'rest' ? 'Hồi cổng · ' + g.left + 's' : 'Sẵn sàng'}
      </p>
    </section>
  );
}
