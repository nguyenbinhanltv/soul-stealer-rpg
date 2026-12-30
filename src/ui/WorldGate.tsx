import { gateAdvice, gateReport, layerName, outsideCall } from '../world/gate';
import { distance, places, toward, type Point } from '../world/shore';
import type { GateInfo } from '../world/protocol';
import { joined, say, thing, type Word } from '../world/say';
import { useT } from '../i18n/useT';
import { Meter } from './parts/Meter';
import { Mark } from './parts/Mark';

export function WorldGate({ gate: g, self, read, cultivates, breaker }: {
  gate: GateInfo;
  self: Point;
  read: (said: Word) => string;
  cultivates: boolean;
  breaker: boolean;
}) {
  const t = useT('world');
  const d = distance(self, places.gate);
  const nearby = d < 25;
  if (!nearby && !outsideCall(g)) return null;
  const fight = nearby && g.phase === 'fight';
  const done = g.phase === 'rest' && g.result;
  const title = done
    ? t(g.result === 'won' ? 'field.gateBroken' : 'field.gateStands')
    : read(joined(thing('gate'), fight && layerName(g)));
  return (
    <section className="boss world-gate" data-phase={g.phase} data-layer={g.layer}>
      <h2 className="boss__name display">{title}</h2>
      {fight && (
        <div className="boss__health">
          <Meter label={t('things.gate')} className="meter--boss" value={g.hp / g.max} text={String(g.hp)} trail />
          <span aria-hidden="true">{[1,2,3].map(i => <i key={i}><Mark of={i <= g.layer ? 'full' : 'hollow'} /></i>)}</span>
        </div>
      )}
      <p className="boss__line">
        {done ? read(gateReport(g, say(cultivates ? 'plan.cultivation' : 'plan.experience'))) : fight ? (
          <>
            {g.left}s · {g.open ? t('field.gateOpen') : t('field.lockAt', { n: g.cracks })} ·{' '}
            {g.creditLeft === 0 ? t('field.shareOver') + ' ' : g.recorded ? <><Mark of="done" says={t('field.shareNoted')} /> </> : t('field.share') + ' '}
            {Math.min(g.credit,3)}/3
            <br />{read(gateAdvice(g, breaker))}
          </>
        ) : g.phase === 'calling' || g.phase === 'fight' ? (
          <>
            {g.phase === 'calling' ? t('field.gateCalls') : t('field.gateBegan')} · {g.left}s
            {d > 22 && (
              <span className="world-gate__walk">
                <i style={{transform:'rotate(' + (-toward(self,places.gate)+Math.PI) + 'rad)'}}><Mark of="up" says={t('field.toGate')} /></i>
                {t('field.walk', { metres: Math.ceil(d) })}
              </span>
            )}
          </>
        ) : g.phase === 'rest' ? t('field.gateRests') + ' · ' + g.left + 's' : t('field.gateReady')}
      </p>
    </section>
  );
}
