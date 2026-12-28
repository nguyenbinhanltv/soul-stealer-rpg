import { Fragment } from 'react';
import type { Hero } from '../world/build';
import { changedRelics, compareGear, gearLabel, losses } from '../world/compare';
import { enabled } from '../world/journey';
import { voiceOf } from '../world/voice';
import { useT } from '../i18n/useT';
import { Mark } from './parts/Mark';

const next = <Mark of="next" says="thành" />;
const format = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 4 });
const delta = (a: number, b: number) => (
  <>
    {format(a)} {next} {format(b)} ({b > a ? '+' : '−'}{format(Math.abs(b - a))})
  </>
);

/** What the robe and the jade change, and in one line everything that is given up. */
function Given({ before, after }: { before: Hero; after: Hero }) {
  const t = useT('world'),
    v = voiceOf(before),
    lost = losses(before, after);
  return (
    <>
      {changedRelics(before, after).map(({ place, old, now }) => (
        <Fragment key={place}>
          <p>
            {!old && t(`relics.${place}`) + ' · '}{t(`relics.${old ?? 'none'}`)} {next} {t(`relics.${now ?? 'none'}`)}
          </p>
          {now && <p>{t(`relics.${now}Rule`)}</p>}
          {old && <p data-loss="true">{t('relics.without', { rule: t(`relics.${old}Rule`) })}</p>}
        </Fragment>
      ))}
      {lost.length ? (
        <p className="world-alert">
          {t('relics.lost')} {v(lost.join(' · '))}
        </p>
      ) : (
        <p>{t('relics.lostNothing')}</p>
      )}
    </>
  );
}
export function WorldCompare({ before, after, workshop }: { before: Hero; after: Hero; workshop?: boolean }) {
  const { changes, effects, cost } = compareGear(before, after);
  const v = voiceOf(before);
  return (
    <section className="world-compare" aria-label="So trang bị">
      <div>
        <span><b>Đang đeo</b>{v(gearLabel(before))}</span>
        <span><b>Dự tính</b>{voiceOf(after)(gearLabel(after))}</span>
      </div>
      {changes.map(([label, a, b]) => (
        <p key={label} data-loss={b < a}><b>{label}</b> {delta(a, b)}</p>
      ))}
      {!changes.length && !effects.includes('Chỉ đổi hình') && <p>Chỉ số đang dùng không đổi</p>}
      {effects.map(text => <p key={text}>{v(text)}</p>)}
      {enabled(after, 'relics') && <Given before={before} after={after} />}
      {!workshop && <p><b>Chi phí</b> {cost.join(' · ') || 'Miễn phí'}</p>}
    </section>
  );
}
